// Fights the computer plays to measure a world (#518). Nothing here says anything about a world: it hands back counts.
//
// A wild creature is played exactly as the game plays it. In most fights a player is played by `carefulMove`: it tries
// every move it may make, Rest too, and takes the one that leaves its side best off. It is far quicker than thinking many
// turns ahead, so thousands of fights fit in a minute, and unlike "always hit the weakest" it does use heals, shields and
// slows. Against a boss a player thinks ahead (`thoughtfulMove`), as docs/design/battle.md section 3.5 asks.
import { BODY_PARTS, type BodyPart, type Creature, type CreatureClass, type CreatureSkill } from "../../packages/contracts/src/index.ts";
import {
  legalMoves,
  playMove,
  REST_ID,
  startBattleWithEvents,
  type Battle,
  type BattleCreature,
  type BattleEvent,
  type BattleRules,
  type Fighter,
  type Move,
} from "../../packages/game-rules/src/battle/battle";
import { pickWildMove, type WildStyle } from "../../packages/game-rules/src/battle/wild-picker";
import { classAndStats, STARTING_CREATURE_STAT_SETTINGS } from "../../packages/game-rules/src/creature/class-and-stats";
import type { Random } from "../../packages/game-rules/src/random";
import { thoughtfulMove } from "../enemyFights";

/** What an ordinary hit takes, as a share of a creature's Health. The other values are told in ordinary hits. */
const HIT = 0.3;

/**
 * What one mana is worth, as a share of a creature's Health. A skill is worth 5 points more for each mana it costs
 * (content/classes/README.md), and an ordinary hit is 30 points.
 */
const MANA = (5 / 30) * HIT;

/** How well off one creature is, in shares of its full Health. */
function worth(fighter: Fighter): number {
  if (fighter.defeated) return 0;
  const full = fighter.stats.health;
  let health = fighter.health;
  let extra = 0;
  for (const { kind, size, turnsLeft } of fighter.effects) {
    const turns = turnsLeft ?? 1;
    if (kind === "burn" || kind === "poison" || kind === "damageOverTime") health -= size * turns * 0.9;
    else if (kind === "recovery") health += Math.min(size * turns * 0.8, full - fighter.health);
    else if (kind === "shield") extra += (Math.min(size, 0.6 * full) / full) * 0.8;
    else if (kind === "empower") extra += (size / 100) * HIT * Math.min(turns, 3) * 0.7;
    else if (kind === "expose") extra -= (size / 100) * HIT * Math.min(turns, 3) * 1.1;
    else if (kind === "speedUp") extra += (size / 100) * HIT * turns * 0.6;
    else if (kind === "speedDown") extra -= (size / 100) * HIT * turns * 0.6;
    else if (kind === "stun") extra -= HIT;
    else if (kind === "invisible") extra += 0.12;
    else if (kind === "provoke") extra += 0.04;
  }
  return 0.35 + Math.max(0.02, health / full) + extra + fighter.mana * MANA;
}

const standing = (battle: Battle, side: string) =>
  battle.fighters.reduce((sum, fighter) => sum + (fighter.side === side ? worth(fighter) : -worth(fighter)), 0);

/** Every move the creature whose turn it is may make, each with one target, and Rest. */
export function everyMove(battle: Battle, rules: BattleRules): Move[] {
  const moves = legalMoves(battle, rules).flatMap(({ skillId, targets }): Move[] =>
    targets === null ? [{ skillId }] : targets.map((targetId) => ({ skillId, targetId })),
  );
  return [...moves, { skillId: REST_ID }];
}

/** The move that leaves the mover's side best off, judged by trying each one once. */
export function carefulMove(battle: Battle, rules: BattleRules, mind: Random): Move {
  const side = battle.fighters.find(({ id }) => id === battle.actorId)!.side;
  let best: Move | null = null;
  let most = -Infinity;
  for (const move of everyMove(battle, rules)) {
    const value = standing(playMove(battle, move, rules, mind).battle, side);
    if (value > most) [best, most] = [move, value];
  }
  return best!;
}
export type Genes = Creature["genes"];
export type Skills = ReadonlyMap<string, CreatureSkill>;

export const genesOf = (skills: Record<BodyPart, { id: string }>, ex: (part: BodyPart) => boolean = () => false): Genes =>
  Object.fromEntries(BODY_PARTS.map((part) => [part, { skillId: skills[part].id, ex: ex(part), exPoints: 0 }])) as Genes;

/** A creature ready for a battle, the way the server builds one. `classes` holds the skills it may have. */
export function battler(id: string, side: string, genes: Genes, classes: readonly CreatureClass[], skills: Skills): BattleCreature {
  return {
    id,
    side,
    ...classAndStats(genes, classes, STARTING_CREATURE_STAT_SETTINGS),
    skills: BODY_PARTS.map((part) => skills.get(genes[part].skillId)!),
    exSkillIds: BODY_PARTS.filter((part) => genes[part].ex).map((part) => genes[part].skillId),
  };
}

/** How the creatures of one side choose: carefully, thinking ahead, or as the game plays wild creatures. */
export type Mind = { kind: "careful" } | { kind: "thoughtful" } | { kind: "wild"; sharpness: number; styles: Record<string, WildStyle> };

/** Plays one fight to its end and says which side won. `uses` counts how often each creature used each of its skills. */
export function fight(creatures: BattleCreature[], minds: Record<string, Mind>, rules: BattleRules, random: Random, mind: Random): { winner: string; turns: number; uses: Map<string, number> } {
  let { battle, events }: { battle: Battle; events: BattleEvent[] } = startBattleWithEvents(creatures, rules, random);
  const wild = Object.values(minds).some(({ kind }) => kind === "wild");
  const uses = new Map<string, number>();
  let turns = 0;
  while (battle.winner === null) {
    const actor = battle.fighters.find(({ id }) => id === battle.actorId)!;
    const how = minds[actor.side];
    const move =
      how.kind === "wild"
        ? pickWildMove(battle, rules, { style: how.styles[actor.id], sharpness: how.sharpness }, random, { eventsSoFar: events })
        : (how.kind === "thoughtful" ? thoughtfulMove : carefulMove)(battle, rules, mind);
    const use = `${actor.id} ${move.skillId}`;
    uses.set(use, (uses.get(use) ?? 0) + 1);
    const played = playMove(battle, move, rules, random);
    battle = played.battle;
    if (wild) events = [...events, ...played.events];
    turns += 1;
  }
  return { winner: battle.winner, turns, uses };
}
