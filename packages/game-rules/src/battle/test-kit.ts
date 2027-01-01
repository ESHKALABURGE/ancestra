// Helpers shared by the battle tests. Every creature, skill and stat they build is a placeholder.
// Nothing here is used by the game itself.
import type { CreatureSkill } from "../../../contracts/src/index.ts";
import { PLACEHOLDER_SKILLS } from "../placeholders/placeholder-classes";
import { PLACEHOLDER_STATS } from "../placeholders/placeholder-creatures";
import { seededRandom, type Random } from "../random";
import {
  legalMoves,
  PLAIN_ATTACK_ID,
  playMove,
  startBattle,
  STARTING_BATTLE_RULES,
  type Battle,
  type BattleCreature,
  type BattleEvent,
  type BattleRules,
  type BattleSettings,
  type Fighter,
  type MoveResult,
} from "./battle";
import type { Stats } from "./damage";

/**
 * The starting rules, but a hit never moves up or down at random, so a test can say exactly what it does. The
 * random part has its own tests (damage.test.ts).
 */
export const rules: BattleRules = { ...STARTING_BATTLE_RULES, settings: { ...STARTING_BATTLE_RULES.settings, damageSpread: 0 } };

/** The starting rules with some settings changed. */
export function rulesWith(settings: Partial<BattleSettings>): BattleRules {
  return { ...rules, settings: { ...rules.settings, ...settings } };
}

/** The starting rules, but every creature has a full mana bar on every turn. For tests that are about something else. */
export const plentyOfMana: BattleRules = rulesWith({ mana: { ...rules.settings.mana, start: 10, eachTurn: 10 } });

/** The starting rules, but sudden death never starts. For tests that need a long battle. */
export const noSuddenDeath: BattleRules = rulesWith({
  suddenDeath: { ...rules.settings.suddenDeath, startsAfterRound: Number.POSITIVE_INFINITY },
});

/** A placeholder skill by its id. */
export function placeholderSkill(id: string): CreatureSkill {
  const skill = PLACEHOLDER_SKILLS.find((candidate) => candidate.id === id);
  if (!skill) throw new Error(`No placeholder skill ${id}.`);
  return skill;
}

/** A made-up skill for one test. Its EX version is the same unless the test gives one. */
export function testSkill(
  id: string,
  details: Pick<CreatureSkill, "target" | "effects"> & Partial<Pick<CreatureSkill, "tier" | "rare" | "cost" | "exEffects" | "strongerIf">>,
): CreatureSkill {
  return {
    id,
    classId: "placeholder-red",
    part: "arms",
    name: `Test ${id}`,
    tier: details.tier ?? 1,
    rare: details.rare ?? false,
    ...(details.cost !== undefined && { cost: details.cost }),
    target: details.target,
    effects: details.effects,
    exEffects: details.exEffects ?? details.effects,
    ...(details.strongerIf && { strongerIf: details.strongerIf }),
  };
}

/**
 * A creature with the given skills (placeholder skill ids, or made-up skills) and the placeholder
 * stats: 100 Health, Attack and Defense equal, Speed 20, no lucky hits.
 */
export function creature(
  id: string,
  side: string,
  skills: readonly (string | CreatureSkill)[],
  stats: Partial<Stats> = {},
  more: Partial<BattleCreature> = {},
): BattleCreature {
  return {
    id,
    side,
    stats: { ...PLACEHOLDER_STATS, ...stats },
    skills: skills.map((skill) => (typeof skill === "string" ? placeholderSkill(skill) : skill)),
    ...more,
  };
}

export const start = (...creatures: BattleCreature[]): Battle => startBattle(creatures, rules, seededRandom(1));

/** Plays one move for the creature whose turn it is. */
export function play(
  battle: Battle,
  skillId: string,
  targetId?: string,
  withRules: BattleRules = rules,
  random: Random = seededRandom(1),
): MoveResult {
  return playMove(battle, targetId === undefined ? { skillId } : { skillId, targetId }, withRules, random);
}

/**
 * The creature whose turn it is takes a real turn that changes nothing: a plain attack that does
 * no damage. Everything that happens around the turn still happens.
 */
export function rest(battle: Battle, withRules: BattleRules = rules): MoveResult {
  const harmless: BattleRules = { ...withRules, damage: () => 0 };
  const targets = legalMoves(battle, harmless).find((move) => move.skillId === PLAIN_ATTACK_ID)!.targets!;
  return playMove(battle, { skillId: PLAIN_ATTACK_ID, targetId: targets[0] }, harmless, seededRandom(1));
}

/** Rests until it is this creature's turn. Returns the battle then, and everything that happened on the way. */
export function restUntil(battle: Battle, id: string, withRules: BattleRules = rules): MoveResult {
  let current = battle;
  const events: BattleEvent[] = [];
  for (let turns = 0; current.actorId !== id; turns += 1) {
    if (turns > 20 || current.actorId === null) throw new Error(`It never became the turn of ${id}.`);
    const result = rest(current, withRules);
    current = result.battle;
    events.push(...result.events);
  }
  return { battle: current, events };
}

/** Rests until the round being played is over, or the battle is. Returns the battle then, and everything that happened on the way. */
export function endRound(battle: Battle, withRules: BattleRules = rules): MoveResult {
  let current = battle;
  const events: BattleEvent[] = [];
  while (current.winner === null && current.round === battle.round) {
    const result = rest(current, withRules);
    current = result.battle;
    events.push(...result.events);
  }
  return { battle: current, events };
}

export const of = (battle: Battle, id: string): Fighter => battle.fighters.find((fighter) => fighter.id === id)!;

/** The kinds of effect on a creature right now. */
export const effectsOn = (battle: Battle, id: string): string[] => of(battle, id).effects.map((effect) => effect.kind);

/** The creature's Speed right now, after any effects. */
export const speedOf = (battle: Battle, id: string): number =>
  battle.turnOrder.combatants.find((combatant) => combatant.id === id)!.speed;

/** The events of one type. */
export function eventsOf<T extends BattleEvent["type"]>(
  events: readonly BattleEvent[],
  type: T,
): Extract<BattleEvent, { type: T }>[] {
  return events.filter((event): event is Extract<BattleEvent, { type: T }> => event.type === type);
}

/** Freezes a battle all the way down, so a test fails if anything tries to change it. */
export function frozen<T>(value: T): T {
  if (value !== null && typeof value === "object" && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const inner of Object.values(value)) frozen(inner);
  }
  return value;
}
