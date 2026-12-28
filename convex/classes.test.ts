import { describe, expect, test } from "vitest";
import { BODY_PARTS, type Creature, type CreatureClass, type CreatureSkill, type SkillEffect } from "../packages/contracts/src/index.ts";
import {
  legalMoves,
  playMove,
  startBattle,
  STARTING_BATTLE_RULES as RULES,
  type Battle,
  type BattleCreature,
  type BattleEvent,
} from "../packages/game-rules/src/battle/battle.ts";
import { STARTING_CLASS_CIRCLE_SETTINGS } from "../packages/game-rules/src/battle/class-circle.ts";
import { STARTING_CLASS_EFFECTS } from "../packages/game-rules/src/battle/class-effects.ts";
import {
  classAndStats,
  STARTING_CLASS_BONUSES,
  STARTING_CLASS_STARTS,
  STARTING_CREATURE_STAT_SETTINGS,
  STARTING_PLAIN_STATS,
  statsFor,
  WANDERYN_CLASS_ID,
} from "../packages/game-rules/src/creature/class-and-stats.ts";
import { seededRandom } from "../packages/game-rules/src/random.ts";
import { CLASSES } from "./classes";

// Jason's real class files (card #109), run through the real battle rules. If a skill in a file ever does
// something the rules cannot do, a test here says which skill and what.

const ids = CLASSES.map((creatureClass) => creatureClass.id).sort();

test("the six classes are loaded, each with a skill on every part, and no skill is in two of them", () => {
  expect(ids).toEqual(["briaroth", "emberoth", "gravorn", "noctharn", "thalune", "zephyrn"]);
  const skills = CLASSES.flatMap((creatureClass) => creatureClass.skills);
  expect(new Set(skills.map((skill) => skill.id)).size).toBe(skills.length);
  for (const creatureClass of CLASSES) {
    for (const part of BODY_PARTS) expect(creatureClass.skills.some((skill) => skill.part === part)).toBe(true);
    for (const skill of creatureClass.skills) expect(skill.classId).toBe(creatureClass.id);
  }
});

test("the battle rules know every class: its starting stats, its bonus, its own effect and its place in the circle", () => {
  for (const known of [STARTING_CLASS_STARTS, STARTING_CLASS_BONUSES, STARTING_CLASS_EFFECTS]) expect(Object.keys(known).sort()).toEqual(ids);
  expect([...STARTING_CLASS_CIRCLE_SETTINGS.circle].sort()).toEqual(ids);
});

test("the bonus in each class file is the one the rules use with 3 matching parts", () => {
  for (const { id, bonus } of CLASSES) {
    const { stats, teamHealingShare } = statsFor(id, 3, STARTING_CREATURE_STAT_SETTINGS);
    const start = { ...STARTING_CREATURE_STAT_SETTINGS.plainStats, ...STARTING_CLASS_STARTS[id] };
    for (const [stat, percent] of Object.entries(bonus as Record<string, number>)) {
      if (stat === "teamHealing") expect(teamHealingShare * 100).toBeCloseTo(percent);
      else if (stat === "luck") expect((stats.luck - STARTING_CREATURE_STAT_SETTINGS.plainLuckyHitChance) * 100).toBeCloseTo(percent);
      else expect((stats[stat as "health"] / start[stat as "health"] - 1) * 100).toBeCloseTo(percent);
    }
  }
});

/** The name an effect on a skill has in a battle's events, once it is on a creature. */
const kindOf = (effect: SkillEffect) => {
  if (effect.effect === "speed") return effect.direction === "up" ? "speedUp" : "speedDown";
  if (effect.effect === "damageOverTime") return effect.kind ?? effect.effect;
  return effect.effect === "empowerExpose" ? effect.kind : effect.effect;
};
/** True when an event shows this effect of the skill really happening. */
const shows = (event: BattleEvent, effect: SkillEffect) => {
  if (event.type === "damage") return ["strike", "sweep", "flurry"].includes(effect.effect);
  if (event.type === "heal") return effect.effect === "heal";
  if (event.type === "effectRemoved") return effect.effect === "cleanse";
  if (event.type === "manaGained") return effect.effect === "mana";
  return (event.type === "effectApplied" || event.type === "effectRefreshed") && event.effect === kindOf(effect);
};
const oneOfEach = (creatureClass: CreatureClass) => BODY_PARTS.map((part) => creatureClass.skills.find((skill) => skill.part === part)!);
const fighter = (id: string, side: string, creatureClass: CreatureClass, skills: CreatureSkill[], exSkillIds: string[] = []): BattleCreature => ({
  id,
  side,
  classId: creatureClass.id,
  matchingParts: 5,
  ...statsFor(creatureClass.id, 5, STARTING_CREATURE_STAT_SETTINGS),
  skills,
  exSkillIds,
});

/**
 * Plays two against two with "user" using the skill whenever it can, on the most hurt creature allowed, and
 * returns the effects of it that were never seen to happen in any of several fights.
 */
function neverHappened(creatureClass: CreatureClass, skill: CreatureSkill, ex: boolean): SkillEffect[] {
  const skills = oneOfEach(creatureClass).map((other) => (other.part === skill.part ? skill : other));
  let missing: SkillEffect[] = [...(ex ? skill.exEffects : skill.effects)];
  // Noctharns, because their poison gives a Cleanse something to remove.
  const foe = CLASSES.find((other) => other.id === "noctharn")!;
  for (let seed = 1; seed <= 12 && missing.length > 0; seed += 1) {
    const random = seededRandom(seed);
    let battle: Battle = startBattle(
      [
        fighter("user", "left", creatureClass, skills, ex ? [skill.id] : []),
        fighter("friend", "left", creatureClass, oneOfEach(creatureClass)),
        fighter("foe-1", "right", foe, oneOfEach(foe)),
        fighter("foe-2", "right", foe, oneOfEach(foe)),
      ],
      RULES,
      random,
    );
    for (let turn = 0; turn < 80 && battle.actorId !== null && missing.length > 0; turn += 1) {
      const moves = legalMoves(battle, RULES);
      const move = (battle.actorId === "user" && moves.find(({ skillId }) => skillId === skill.id)) || moves[Math.floor(random() * moves.length)];
      const healthOf = (id: string) => battle.fighters.find((one) => one.id === id)!.health;
      const targetId = move.targets && [...move.targets].sort((a, b) => healthOf(a) - healthOf(b))[0];
      const { battle: after, events } = playMove(battle, targetId ? { skillId: move.skillId, targetId } : { skillId: move.skillId }, RULES, random);
      const own = events.filter((event) => "skillId" in event && event.skillId === skill.id && "byId" in event && event.byId === "user");
      missing = missing.filter((effect) => !own.some((event) => shows(event, effect)));
      battle = after;
    }
  }
  return missing;
}

test("every damage over time in Emberoth's file is burn and in Noctharn's is poison, and Briaroth's thorns have no label", () => {
  const labels = (id: string) => [
    ...new Set(
      CLASSES.find((creatureClass) => creatureClass.id === id)!
        .skills.flatMap((skill) => [...skill.effects, ...skill.exEffects])
        .flatMap((effect) => (effect.effect === "damageOverTime" ? [effect.kind] : [])),
    ),
  ];
  expect(labels("emberoth")).toEqual(["burn"]);
  expect(labels("noctharn")).toEqual(["poison"]);
  expect(labels("briaroth")).toEqual([undefined]);
});

test("every combo in the class files can really be set off by something in the same class", () => {
  const combos = CLASSES.flatMap((creatureClass) => creatureClass.skills.flatMap((skill) => (skill.strongerIf ? [{ creatureClass, skill }] : [])));
  expect(combos.length).toBeGreaterThan(0);
  const nothingSetsOff = combos.filter(({ creatureClass, skill }) => {
    const others = creatureClass.skills.filter((other) => other.id !== skill.id && other.part !== skill.part);
    return !others.some((other) => other.effects.some((effect) => kindOf(effect) === skill.strongerIf!.has));
  });
  expect(nothingSetsOff.map(({ skill }) => skill.id)).toEqual([]);
});

describe.each(CLASSES.map((creatureClass) => [creatureClass.name, creatureClass] as const))("%s", (_name, creatureClass) => {
  test("every skill works in a battle, and every effect on it really happens, in both versions", () => {
    const broken = creatureClass.skills.flatMap((skill) =>
      [false, true].flatMap((ex) => neverHappened(creatureClass, skill, ex).map((effect) => `${skill.id}${ex ? " EX" : ""}: ${kindOf(effect)}`)),
    );
    expect(broken).toEqual([]);
  });
});

test("a creature mixed from real parts is a Wanderyn: its own starting stats, no bonus, and it fights with whatever its parts bring", () => {
  // One part from each of five classes, so none has the three it needs.
  const skills = BODY_PARTS.map((part, index) => CLASSES[index].skills.find((skill) => skill.part === part)!);
  const genes = Object.fromEntries(skills.map((skill) => [skill.part, { skillId: skill.id, ex: false, exPoints: 0 }])) as Creature["genes"];
  const mixed = classAndStats(genes, CLASSES, STARTING_CREATURE_STAT_SETTINGS);
  expect(mixed).toMatchObject({ classId: WANDERYN_CLASS_ID, matchingParts: 0, stats: { ...STARTING_PLAIN_STATS, luck: 0.1 }, teamHealingShare: 0 });

  const random = seededRandom(3);
  const other = CLASSES[1];
  let battle: Battle = startBattle([{ id: "mixed", side: "left", ...mixed, skills }, fighter("foe", "right", other, oneOfEach(other))], RULES, random);
  const used = new Set<string>();
  for (let turn = 0; turn < 200 && battle.actorId !== null; turn += 1) {
    const moves = legalMoves(battle, RULES);
    const move = moves[Math.floor(random() * moves.length)];
    if (battle.actorId === "mixed") used.add(move.skillId);
    const result = playMove(battle, move.targets ? { skillId: move.skillId, targetId: move.targets[0] } : { skillId: move.skillId }, RULES, random);
    // A Wanderyn has no effect of its own (creatures.md 3.4).
    expect(result.events.some((event) => event.type === "builtInEffect" && event.byId === "mixed")).toBe(false);
    battle = result.battle;
  }
  expect(battle.winner).not.toBeNull();
  expect(skills.filter((skill) => used.has(skill.id)).length).toBeGreaterThan(2);
});
