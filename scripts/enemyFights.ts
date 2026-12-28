// The fights behind `npm run enemies` (scripts/enemies.ts): how hard the wild creatures and the boss are, and how well
// they play. It works with whatever skills, tables and boss the content folder holds, so it can be run again for any set.
//
// A wild creature is played exactly as the game plays it. The player is played by `thoughtfulMove`, which knows nothing
// about how wild creatures think, so a change to them never changes the player they are measured against.
import { BODY_PARTS, type BodyPart, type Creature, type CreatureClass, type CreatureSkill, type Region } from "../packages/contracts/src/index.ts";
import {
  costOf,
  fighterOf,
  legalMoves,
  PLAIN_ATTACK_ID,
  playMove,
  REST_ID,
  STARTING_BATTLE_RULES,
  startBattleWithEvents,
  type Battle,
  type BattleCreature,
  type BattleRules,
  type Move,
} from "../packages/game-rules/src/battle/battle";
import { REGION_FAVOUR_PERCENT, rulesForWildFight } from "../packages/game-rules/src/battle/region-modifier";
import { pickWildMove, type WildStyle } from "../packages/game-rules/src/battle/wild-picker";
import { classAndStats, STARTING_CREATURE_STAT_SETTINGS } from "../packages/game-rules/src/creature/class-and-stats";
import { bossGroup, bossPlace, classesForBoss, type BossEncounter } from "../packages/game-rules/src/encounter/boss-encounter";
import { makeWildGroup, STARTING_WILD_GROUP_SETTINGS, type EncounterTable, type WildCreature } from "../packages/game-rules/src/encounter/wild-group";
import { randomIndex, seededRandom, shuffled, type Random } from "../packages/game-rules/src/random";
import { drawStarter } from "../packages/game-rules/src/starter";
import { EFFECT_GROUPS } from "../packages/game-rules/src/skills";

export interface World {
  classes: CreatureClass[];
  tables: EncounterTable[];
  bosses: BossEncounter[];
  regions: Region[];
}
export type PickMove = typeof pickWildMove;

/** One question: these fights, `from` up to but not including `to`. */
export interface Question {
  name: string;
  /** An encounter table's id, or a boss's. */
  against: string;
  /** A first creature of one class, or three creatures of three classes with common and uncommon skills. */
  team: { starter: string } | "good";
  /** How many wild creatures, when it is not left to the table. */
  size?: 1 | 2 | 3;
  /** Every wild creature fights in this style instead of its own. */
  style?: WildStyle;
  sharpness?: number;
  from: number;
  to: number;
}

/** Counts, added up over fights. */
export type Count = Record<string, number>;
export const addTo = (all: Count, more: Count) => {
  for (const [name, value] of Object.entries(more)) all[name] = (all[name] ?? 0) + value;
};

type Genes = Creature["genes"];
const genesOf = (idOf: (part: BodyPart) => string): Genes =>
  Object.fromEntries(BODY_PARTS.map((part) => [part, { skillId: idOf(part), ex: false, exPoints: 0 }])) as Genes;

/** How far the player thinks: for each move it could make, this many tries of this many turns. */
const TRIES = 9;
const TURNS_ON = 20;

const allMoves = (battle: Battle, rules: BattleRules): Move[] =>
  legalMoves(battle, rules).flatMap(({ skillId, targets }): Move[] => (targets ? targets.map((targetId) => ({ skillId, targetId })) : [{ skillId }]));

/** How far ahead one side is: everybody who stands, and the Health they have left. */
const aheadBy = (battle: Battle, side: string): number =>
  battle.fighters.reduce((sum, one) => sum + (one.defeated ? 0 : 0.35 + one.health / one.stats.health) * (one.side === side ? 1 : -1), 0);

/**
 * How a good player is played (docs/design/battle.md section 3.5): it tries each move it could make, and Rest, plays a
 * few turns on, and takes the one that leaves its side best off. The turns after its move are played at random.
 */
export function thoughtfulMove(battle: Battle, rules: BattleRules, mind: Random): Move {
  const { side, mana } = fighterOf(battle, battle.actorId!);
  const moves = allMoves(battle, rules);
  if (mana < rules.settings.mana.full) moves.push({ skillId: REST_ID });
  let best = moves[0];
  let most = -Infinity;
  for (const move of moves) {
    let total = 0;
    for (let one = 0; one < TRIES; one += 1) {
      let { battle: now } = playMove(battle, move, rules, mind);
      for (let turn = 0; turn < TURNS_ON && now.winner === null; turn += 1) {
        const options = legalMoves(now, rules);
        const { skillId, targets } = options[randomIndex(mind, options.length)];
        now = playMove(now, targets ? { skillId, targetId: targets[randomIndex(mind, targets.length)] } : { skillId }, rules, mind).battle;
      }
      total += aheadBy(now, side);
    }
    if (total > most) [best, most] = [move, total];
  }
  return best;
}

/** What kind of move a wild creature made, by the first thing its skill does. */
function kindOf(skill: CreatureSkill | undefined, move: Move): string {
  if (move.skillId === REST_ID) return "rests";
  if (move.skillId === PLAIN_ATTACK_ID || !skill) return "plain attack";
  if (skill.effects.some(({ effect }) => effect === "stun" || effect === "speed")) return "stuns, slows or speeds up";
  if (skill.target === "oneAlly" || skill.target === "allAllies" || skill.target === "self") return "helps its side";
  return skill.effects.some(({ effect }) => EFFECT_GROUPS[effect] === "damage" || EFFECT_GROUPS[effect] === "lingering") ? "attacks" : "helps its side";
}

export function fightsIn(world: World, pick: PickMove = pickWildMove) {
  const { classes, tables, bosses, regions } = world;

  const battler = (id: string, side: string, genes: Genes, from: readonly CreatureClass[]): BattleCreature => {
    const skills = new Map(from.flatMap((one) => one.skills).map((skill) => [skill.id, skill]));
    return {
      id,
      side,
      ...classAndStats(genes, from, STARTING_CREATURE_STAT_SETTINGS),
      skills: BODY_PARTS.map((part) => skills.get(genes[part].skillId)!),
      exSkillIds: BODY_PARTS.filter((part) => genes[part].ex).map((part) => genes[part].skillId),
    };
  };

  const teamOf = (team: Question["team"], random: Random): Genes[] => {
    if (team !== "good") {
      const starter = drawStarter(classes.find(({ id }) => id === team.starter)!, random);
      return [genesOf((part) => starter[part].id)];
    }
    return shuffled(classes, random)
      .slice(0, 3)
      .map((one) =>
        genesOf((part) => {
          const known = one.skills.filter((skill) => skill.part === part && !skill.rare && skill.tier <= 2);
          return known[randomIndex(random, known.length)].id;
        }),
      );
  };

  /** The wild side of a fight, and the region it is in. */
  const wildSide = (question: Question, random: Random) => {
    const boss = bosses.find(({ id }) => id === question.against);
    const table = tables.find(({ id }) => id === question.against);
    const regionId = boss ? regions.find(({ maps }) => maps.some((map) => map.boss?.bossRef === boss.id))!.id : table!.regionId;
    const favoured = tables.find((one) => one.regionId === regionId && one.favouredClassId)?.favouredClassId;
    const rules = rulesForWildFight(STARTING_BATTLE_RULES, favoured ? { classId: favoured, damagePercent: REGION_FAVOUR_PERCENT } : undefined);
    let group: WildCreature[];
    if (boss) group = bossGroup(boss);
    else {
      const asked = question.size ? { ...table!, groupSizes: [{ size: question.size, weight: 1 }] } : table!;
      group = makeWildGroup(asked, classes, STARTING_WILD_GROUP_SETTINGS, random);
    }
    const creatures = group.map(({ genes }, place): BattleCreature => {
      const isBoss = boss !== undefined && place === bossPlace(boss);
      const made = battler(`wild-${place}`, "wild", genes, isBoss ? classesForBoss(classes, boss) : classes);
      return isBoss && boss.manaGain !== undefined ? { ...made, manaGain: boss.manaGain } : made;
    });
    const styles = new Map(group.map(({ style }, place) => [`wild-${place}`, question.style ?? style]));
    return { rules, creatures, styles, sharpness: question.sharpness ?? (boss ?? table!).sharpness };
  };

  /** Plays one fight to its end. The same question and number always give the same fight. */
  const play = (question: Question, number: number): Count => {
    const random = seededRandom(number + 1);
    const mind = seededRandom(number + 500_000_000);
    const team = teamOf(question.team, seededRandom(number + 900_000_000));
    const { rules, creatures, styles, sharpness } = wildSide(question, random);
    const count: Count = { fights: 1 };
    const add = (name: string, value = 1) => addTo(count, { [name]: value });
    let { battle, events } = startBattleWithEvents([...team.map((genes, i) => battler(`player-${i}`, "player", genes, classes)), ...creatures], rules, random);
    while (battle.winner === null) {
      const actor = fighterOf(battle, battle.actorId!);
      const style = styles.get(actor.id);
      let move: Move;
      if (style === undefined) move = thoughtfulMove(battle, rules, mind);
      else {
        const started = performance.now();
        move = pick(battle, rules, { style, sharpness }, random, { eventsSoFar: events });
        add("milliseconds", performance.now() - started);
        const skill = actor.skills.find(({ id }) => id === move.skillId);
        add("wild moves");
        add(`move: ${kindOf(skill, move)}`);
        if (skill) add("mana spent", costOf(skill, rules.settings));
        if (actor.mana >= rules.settings.mana.full && !skill) add("full bar not used");
      }
      const played = playMove(battle, move, rules, random);
      if (style !== undefined) {
        const own = played.events.slice(0, played.events.findIndex((event) => "creatureId" in event || event.type === "damageOverTime") >>> 0);
        const did = own.filter((event) => event.type === "effectApplied" || event.type === "effectRefreshed" || event.type === "damage" || event.type === "heal" || event.type === "manaGained");
        if (move.skillId !== REST_ID && did.length === 0) add("wasted moves");
        add("overkill", own.reduce((sum, event) => sum + (event.type === "damage" && event.defeated ? event.amount - event.absorbed - event.healthLost : 0), 0));
        add("damage", own.reduce((sum, event) => sum + (event.type === "damage" ? event.healthLost : 0), 0));
      }
      battle = played.battle;
      events = [...events, ...played.events];
    }
    add("won", +(battle.winner === "player"));
    add("turns", battle.movesPlayed);
    add("still standing", battle.fighters.filter((one) => one.side === "player" && !one.defeated).length);
    return count;
  };

  return (question: Question): Count => {
    const all: Count = {};
    for (let number = question.from; number < question.to; number += 1) addTo(all, play(question, number));
    return all;
  };
}
