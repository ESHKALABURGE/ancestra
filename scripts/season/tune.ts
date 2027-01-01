import type { CreatureClass, CreatureSkill, SkillEffect } from "../../packages/contracts/src/index.ts";
import { allSkills, type Candidate } from "./candidate";
import type { Play } from "./cores";
import { exGain, share } from "./fightRules";
import { FIGHTS, LIMITS, LUCK, type Range } from "./limits";
import { kindOf } from "./effectsHappen";
import { CIRCLE, type Job, type Tally } from "./measure";
import { mostGrown } from "./skillRules";
import { STARTING_BATTLE_SETTINGS } from "../../packages/game-rules/src/battle/settings";

// Repairs how strong things are, so the secret session does not have to guess hundreds of numbers (#518). It changes
// only the `strength` of effects: never what a skill does, whom it hits, for how many turns, or any word.
//
// It begins with a few quick steps, in which every skill moves towards the middle of its level. That costs seconds and
// repairs most of a new world. What is left, above all the class circle, it repairs in rounds. First whole classes: it tries what happens when, say, every heal of one class is a bit bigger,
// and then changes all of those together so that the classes come out even and the class circle right. Then single
// skills: each one that is far off moves towards the middle of its level, and an EX that is too strong gets smaller.
// It stops as soon as everything is inside its limits, and otherwise hands back the best it found.
//
// It never moves a number far from the one that was written. Without that it once made the classes even by letting
// a class of healers heal 2 points: a world can be even and no fun. If it cannot get there, a skill has to do something else.
// Tuning again counts from the same written numbers (`asWritten`), so ten tunings move a number no further than one.

/** The kinds of numbers that are changed together for a whole class. */
const FAMILIES = [["strike", "sweep", "flurry"], ["damageOverTime"], ["heal", "recovery"], ["shield"], ["speed", "empowerExpose"]];
const familyOf = ({ effect }: SkillEffect) => FAMILIES.findIndex((family) => family.includes(effect));
const middle = ([least, most]: Range) => (least + most) / 2;
const clamp = (value: number, most: number) => Math.max(-most, Math.min(most, value));
/** Wins out of 100 on a scale without ends, so that 90 to 95 counts as a bigger change than 50 to 55. */
const scale = (wins: number) => Math.log(Math.max(0.5, Math.min(99.5, wins)) / (100 - Math.max(0.5, Math.min(99.5, wins))));

/** Effects in percent stay below these. A creature is never slower than half (docs/design/creatures.md section 3.3). */
const mostPercent = (effect: SkillEffect, ex: boolean) => {
  if (effect.effect === "speed" && effect.direction === "down") return ex ? 50 : 42;
  return effect.effect === "speed" || effect.effect === "empowerExpose" ? (ex ? 90 : 75) : Infinity;
};
/** How many times bigger or smaller than it was written a number may become, over all tunings together. */
export const MOST_TIMES = 1.7;
/** In the quick steps, which look at each skill alone, even less. A skill that needs more than this needs another cost. */
const MOST_TIMES_QUICKLY = 1.35;

/** Multiplies the numbers of a skill, and keeps its EX version bigger wherever it was bigger. */
function multiply(classes: CreatureClass[], timesFor: (classId: string, skillId: string, family: number) => number): CreatureClass[] {
  const changed = (effect: SkillEffect, times: number, ex = false): SkillEffect =>
    "strength" in effect ? { ...effect, strength: Math.max(1, Math.min(mostPercent(effect, ex), Math.round(effect.strength * times))) } : effect;
  return classes.map((one) => ({
    ...one,
    skills: one.skills.map((skill) => {
      const times = (effect: SkillEffect) => (familyOf(effect) < 0 ? 1 : timesFor(one.id, skill.id, familyOf(effect)));
      const effects = skill.effects.map((effect) => changed(effect, times(effect)));
      const exEffects = skill.exEffects.map((ex) => {
        const now = changed(ex, times(ex), true);
        const place = skill.effects.findIndex((effect) => kindOf(effect) === kindOf(ex));
        const [before, after] = [skill.effects[place], effects[place]];
        if (!before || !("strength" in before) || !("strength" in ex) || !("strength" in now) || !("strength" in after)) return now;
        if (ex.strength === before.strength) return { ...now, strength: after.strength };
        return now.strength > after.strength ? now : { ...now, strength: after.strength + 1 };
      });
      return keepExSmall({ ...skill, effects: effects as CreatureSkill["effects"], exEffects: exEffects as CreatureSkill["exEffects"] });
    }),
  }));
}

/** On a common or uncommon skill EX makes a number only a little bigger, however the numbers were changed. */
function keepExSmall(skill: CreatureSkill): CreatureSkill {
  if (skill.rare) return skill;
  const normal = new Map(skill.effects.map((effect) => [kindOf(effect), effect]));
  const exEffects = skill.exEffects.map((ex) => {
    if (!("strength" in ex)) return ex;
    const before = normal.get(kindOf(ex));
    if (before && "strength" in before) return { ...ex, strength: Math.max(before.strength, Math.min(mostGrown(before.strength), ex.strength)) };
    // An effect that only EX has is its one small extra.
    return ex.effect === "speed" || ex.effect === "empowerExpose" ? { ...ex, strength: Math.min(LIMITS.exSmallExtra.percent, ex.strength) } : ex;
  });
  return { ...skill, exEffects: exEffects as CreatureSkill["exEffects"] };
}

/** A skill that hits one enemy stays stronger than the plain attack, which is free (docs/design/creatures.md section 4.3). */
const LEAST_HIT = STARTING_BATTLE_SETTINGS.plainAttackStrength + 2;

/** Brings every number back that has moved too far from the one that was written. */
function keepNear(written: CreatureClass[], classes: CreatureClass[], most = MOST_TIMES): CreatureClass[] {
  const was = new Map(allSkills({ classes: written }).map((skill) => [skill.id, skill]));
  const near = (now: readonly SkillEffect[], before: readonly SkillEffect[], target: CreatureSkill["target"]) =>
    now.map((effect) => {
      const first = before.find((one) => kindOf(one) === kindOf(effect));
      if (!first || !("strength" in first) || !("strength" in effect)) return effect;
      const least = target === "oneEnemy" && familyOf(effect) === 0 ? Math.min(first.strength, LEAST_HIT) : 1;
      return { ...effect, strength: Math.max(least, Math.ceil(first.strength / most), Math.min(Math.floor(first.strength * most), effect.strength)) };
    });
  return classes.map((one) => ({
    ...one,
    skills: one.skills.map((skill) => {
      const before = was.get(skill.id)!;
      const effects = near(skill.effects, before.effects, skill.target);
      // The normal number and the EX one can stop at the same bound. Where EX was written bigger, it stays bigger.
      const exEffects = near(skill.exEffects, before.exEffects, skill.target).map((ex) => {
        const [normal, normalBefore, exBefore] = [effects, before.effects, before.exEffects].map((list) => list.find((effect) => kindOf(effect) === kindOf(ex)));
        if (![ex, normal, normalBefore, exBefore].every((effect) => effect && "strength" in effect)) return ex;
        const strength = (effect?: SkillEffect) => (effect as { strength: number }).strength;
        return strength(exBefore) > strength(normalBefore) && strength(ex) <= strength(normal) ? { ...ex, strength: strength(normal) + 1 } : ex;
      });
      return keepExSmall({ ...skill, effects: effects as CreatureSkill["effects"], exEffects: exEffects as CreatureSkill["exEffects"] });
    }),
  }));
}

/** Every strength a tuning has changed, by skill and effect: the number somebody wrote, and what the tuning made of it. */
export type TunedNumbers = Record<string, { written: number; tuned: number }>;

/** Goes through every strength of every skill, and puts there what `next` gives. */
function eachStrength(classes: CreatureClass[], next: (name: string, strength: number) => number): CreatureClass[] {
  const through = (effects: readonly SkillEffect[], id: string, version: string) =>
    effects.map((effect) => ("strength" in effect ? { ...effect, strength: next(`${id} ${version} ${kindOf(effect)}`, effect.strength) } : effect));
  return classes.map((one) => ({
    ...one,
    skills: one.skills.map((skill) => ({
      ...skill,
      effects: through(skill.effects, skill.id, "normal") as CreatureSkill["effects"],
      exEffects: through(skill.exEffects, skill.id, "ex") as CreatureSkill["exEffects"],
    })),
  }));
}

/**
 * The classes with the strengths that somebody wrote, before any tuning. A strength that is no longer what the last
 * tuning made of it was changed by hand since, so that one counts as written now.
 */
export const asWritten = (classes: CreatureClass[], last: TunedNumbers): CreatureClass[] =>
  eachStrength(classes, (name, strength) => (last[name]?.tuned === strength ? last[name].written : strength));

/** What the next tuning has to remember of this one. */
export function rememberTuning(written: CreatureClass[], tuned: CreatureClass[]): TunedNumbers {
  const numbers: TunedNumbers = {};
  eachStrength(written, (name, strength) => (numbers[name] = { written: strength, tuned: strength }).written);
  eachStrength(tuned, (name, strength) => (numbers[name].tuned = strength));
  return numbers;
}

/** Solves for the small changes that bring every miss closest to nothing without changing much. */
function smallestStep(slopes: number[][], misses: number[], alreadyChanged: number[]): number[] {
  const [keepNearStart, keepStepSmall] = [0.1, 1.2];
  const n = slopes.length;
  const dot = (a: number[], b: number[]) => a.reduce((sum, value, i) => sum + value * b[i], 0);
  const rows = slopes.map((row, a) => [
    ...slopes.map((other, b) => dot(row, other) + (a === b ? keepNearStart + keepStepSmall : 0)),
    -dot(row, misses) - keepNearStart * alreadyChanged[a],
  ]);
  for (let a = 0; a < n; a += 1) {
    const pivot = rows.slice(a).reduce((best, row, i) => (Math.abs(row[a]) > Math.abs(rows[best][a]) ? a + i : best), a);
    [rows[a], rows[pivot]] = [rows[pivot], rows[a]];
    rows.forEach((row, b) => {
      if (b === a) return;
      const times = row[a] / rows[a][a];
      rows[b] = row.map((value, c) => value - times * rows[a][c]);
    });
  }
  return rows.map((row, a) => row[n] / row[a]);
}

const QUICK_STEPS = 6;
const MOST_ROUNDS = 5;
/** Fights played to look at a world, and only to feel which way a change goes. */
const MANY_MIXED = 8_000;
const FEW_MIXED = 1_800;
/** How often one round changes whole classes before it tries again what each change does. */
const STEPS_A_ROUND = 3;

/** `written` is the world's classes as somebody wrote them. No number ever ends up far from those (`asWritten`). */
export async function tune(world: Candidate, play: Play, tell: (done: number, of: number, best: Candidate) => void, written = world.classes): Promise<Candidate> {
  const ids = world.classes.map(({ id }) => id);
  const knobs = ids.flatMap((classId) => FAMILIES.map((_, family) => ({ classId, family })));
  const fights = (mixed: number, circle: number): Job[] => [
    { kind: "mixed", from: 0, to: mixed },
    ...CIRCLE.map((pair): Job => ({ kind: "circle", ...pair, from: 0, to: circle })),
  ];
  const MANY = fights(MANY_MIXED, 400);
  const FEW = fights(FEW_MIXED, 200);

  /** How far every class and every pair of the circle is from the middle of its limit. */
  const missesOf = (tally: Tally) => [
    ...CIRCLE.map(({ strong }) => scale(share(tally, `circle ${strong}`).wins) - scale(middle(LIMITS.strongClassWins))),
    // The classes count more, because their limit is the tightest.
    ...ids.map((id) => 5 * (scale(share(tally, `class ${id}`).wins) - scale(middle(LIMITS.classWins)))),
  ];
  /** How far everything together is outside its limits, a little inside them included. 0 is good. */
  const outside = (wins: number, [least, most]: Range, spare: number) => Math.max(0, least + spare - wins, wins - most + spare);
  const troubleOf = (tally: Tally) =>
    ids.reduce((sum, id) => sum + 2 * outside(share(tally, `class ${id}`).wins, LIMITS.classWins, 1), 0) +
    CIRCLE.reduce((sum, { strong }) => sum + outside(share(tally, `circle ${strong}`).wins, LIMITS.strongClassWins, 2), 0) +
    // One skill is in far fewer fights, so what may be luck does not count. The check plays more of them, and is stricter.
    allSkills(world).reduce((sum, { id }) => sum + outside(share(tally, `skill ${id}`).wins, LIMITS.skillWins, -LUCK * share(tally, `skill ${id}`).luck * Math.sqrt(MANY_MIXED / FIGHTS.mixed)), 0);

  const changedSoFar = knobs.map(() => 0);
  const withChange = (from: Candidate, change: number[]): Candidate => ({
    ...from,
    classes: multiply(from.classes, (classId, _skill, family) => Math.exp(change[knobs.findIndex((knob) => knob.classId === classId && knob.family === family)])),
  });
  /** What each change does to every miss. Each round adds to it, because one round alone is partly luck. */
  const slopes = knobs.map(() => missesOf({}).map(() => 0));
  let now = world;
  let tally = await play(now, MANY);
  let best = { world: now, trouble: troubleOf(tally) };
  const look = async (next: Candidate, most?: number) => {
    now = { ...next, classes: keepNear(written, next.classes, most) };
    tally = await play(now, MANY);
    const trouble = troubleOf(tally);
    if (trouble < best.trouble) best = { world: now, trouble };
  };

  for (let step = 0; step < QUICK_STEPS && best.trouble > 0; step += 1) await look({ ...now, classes: changeSkills(now, tally, true) }, MOST_TIMES_QUICKLY);
  for (let round = 0; round < MOST_ROUNDS && best.trouble > 0; round += 1) {
    tell(round, MOST_ROUNDS, best.world);
    const nudge = 0.3;
    const before = missesOf(await play(now, FEW));
    for (const [knob, slope] of slopes.entries()) {
      const after = missesOf(await play(withChange(now, knobs.map((_, i) => (i === knob ? nudge : 0))), FEW));
      after.forEach((miss, i) => (slope[i] += ((miss - before[i]) / nudge - slope[i]) / (round + 1)));
    }
    const changeClasses = async () => {
      const step = smallestStep(slopes, missesOf(tally), changedSoFar).map((size) => clamp(size, 0.3));
      step.forEach((size, i) => (changedSoFar[i] += size));
      await look(withChange(now, step));
    };
    for (let step = 0; step < STEPS_A_ROUND && best.trouble > 0; step += 1) await changeClasses();
    if (best.trouble === 0) break;
    await look({ ...now, classes: changeSkills(now, tally) });
    if (best.trouble > 0) await changeClasses();
  }
  tell(MOST_ROUNDS, MOST_ROUNDS, best.world);
  return best.world;
}

/**
 * Moves single skills towards the middle of their level, and makes an EX that is too strong smaller. With `classesToo` a
 * class that wins too much or too little moves along with its skills.
 */
function changeSkills(world: Candidate, tally: Tally, classesToo = false): CreatureClass[] {
  // About ten in 100 stronger numbers win about one more fight in 100. A skill that is close is left alone: that is luck.
  const wish = (id: string, tier: number, classId: string) => {
    const off = middle(LIMITS.levelWins[tier]) + (classesToo ? 0 : share(tally, `class ${classId}`).wins - 50) - share(tally, `skill ${id}`).wins;
    return Math.abs(off) < 2 ? 0 : clamp(off * 0.05, 0.3);
  };
  const wishes = allSkills(world).flatMap(({ id, tier, classId, effects }) =>
    [...new Set(effects.map(familyOf))].map((family) => ({ id, group: `${classId} ${family}`, by: wish(id, tier, classId) })),
  );
  // All heals of a class together, say, stay as strong as the class steps made them. Only the skills move among themselves.
  const average = (group: string) => {
    if (classesToo) return 0;
    const all = wishes.filter((one) => one.group === group);
    return all.reduce((sum, { by }) => sum + by, 0) / all.length;
  };
  const change = new Map(wishes.map(({ id, group, by }) => [`${id} ${group}`, by - average(group)]));
  const classes = multiply(world.classes, (classId, skillId, family) => Math.exp(change.get(`${skillId} ${classId} ${family}`) ?? 0));

  const tooMuch = ({ id, tier }: CreatureSkill) => {
    const { gain, luck } = exGain(tally, [id]);
    return gain - 2 * luck > LIMITS.exWinsMore[tier][1];
  };
  return classes.map((one) => ({ ...one, skills: one.skills.map((skill) => (tooMuch(skill) ? { ...skill, exEffects: smallerExtension(skill) } : skill)) }));
}

/** Halves what EX adds: the extra strength of an effect the skill already has, or the strength of an extra effect. */
function smallerExtension({ effects, exEffects }: CreatureSkill): CreatureSkill["exEffects"] {
  const normal = new Map(effects.map((effect) => [kindOf(effect), effect]));
  return exEffects.map((ex) => {
    const before = normal.get(kindOf(ex));
    if (!("strength" in ex) || (before && JSON.stringify(before) === JSON.stringify(ex))) return ex;
    const from = before && "strength" in before ? before.strength : 0;
    if (ex.strength === from) return ex;
    return { ...ex, strength: Math.max(from + 1, Math.round((from + ex.strength) / 2)) };
  }) as CreatureSkill["exEffects"];
}
