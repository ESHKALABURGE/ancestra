// The public limits a boss is written within, and the automatic check that an entry fits them (card #115).
//
// docs/design/battle.md section 3.5: nobody reads a boss before fighting it, so no person writes or reviews
// one. It is written once, inside public limits that Justin keeps here in the repo: how strong the group may
// be in total, how many escorts it has, which styles and sharpness are allowed, and which effects its skills
// may use. An automatic check confirms that the sealed boss fits them, and reports pass or fail and nothing else.
//
// `checkBossEncounter` is that check. It prints nothing: it hands back whether the entry passes and, if not,
// why in plain words. Whoever runs it on a sealed boss says only whether it passed.
//
// EVERY NUMBER IN `STARTING_BOSS_LIMITS` IS A STAND-IN for Justin to set. None of them is a decision.
//
// How "strong" is measured. The game has no creature levels (D-25), so strength is counted from numbers it
// already has, in TIER POINTS:
// - every gene of every creature in the group adds the tier of its skill. A skill's tier is the number the game
//   already carries for how uncommon a skill is, 1 being the most common;
// - a gene that is EX adds `exGenePoints` more;
// - a gene that carries one of the boss's own skills adds `ownSkillPoints` in place of a tier, because the
//   tier of an own skill is written by whoever wrote the boss and so measures nothing.
// The total may not pass `mostGroupStrength`.
//
// The boss's own skills are the one part of the group that is not made of skills Jason wrote, so tier points
// alone would let one hide any number. Each number on an own skill (a strength, a number of turns, a number of
// hits) is therefore held against the largest number any player skill has for the same effect, EX versions
// included: it may be at most `ownSkillNumberTimes` times that.
//
// What the measure leaves out, on purpose: stats. A creature's stats come only from its class and how many of
// its parts match (docs/design/creatures.md section 3.4), so a boss cannot be given more Health or Attack
// than a player's creature of the same class and purity could have.
import { BODY_PARTS, type CreatureClass, type CreatureSkill, type SkillEffect } from "../../../contracts/src/index.ts";
import { WILD_STYLES, type WildStyle } from "../battle/wild-picker";
import { EFFECT_GROUPS, type EffectName } from "../skills";
import { bossEncounterProblems, type BossEncounter } from "./boss-encounter";
import { MOST_WILD_CREATURES } from "./wild-group";

export interface BossLimits {
  /** The fewest and the most escorts a boss may have. The boss and its escorts are never more than three creatures (3.1). */
  fewestEscorts: number;
  mostEscorts: number;
  /** The behaviour styles a creature of the group may have (battle.md 2.3). */
  allowedStyles: readonly WildStyle[];
  /** The lowest and the highest sharpness the group may have, each from 0 to 1 (battle.md 2.1). */
  leastSharpness: number;
  mostSharpness: number;
  /** The most the whole group may be worth, in tier points. See the top of this file for how they are counted. */
  mostGroupStrength: number;
  /** The tier points an EX gene adds on top of its skill's tier. */
  exGenePoints: number;
  /** The tier points a gene adds when it carries one of the boss's own skills, in place of that skill's tier. */
  ownSkillPoints: number;
  /** The effects from the menu (battle.md 7.1) that the boss's own skills may use. */
  allowedOwnSkillEffects: readonly EffectName[];
  /**
   * How many times the largest number any player skill has for the same effect a number on one of the boss's
   * own skills may be. At 1 an own skill can be no stronger than the strongest player skill with that effect.
   */
  ownSkillNumberTimes: number;
  /**
   * The most EX a win against the boss may give (docs/design/breeding-ex.md section 2.2). Not one of the four
   * limits battle.md 3.5 names: it is here because the entry carries the number and nobody reads a sealed entry.
   */
  mostExValue: number;
  /**
   * The lowest and the highest capture modifier the escorts may have (docs/design/capture.md section 2).
   * Here for the same reason as `mostExValue`.
   */
  leastCaptureModifier: number;
  mostCaptureModifier: number;
}

/**
 * STAND-IN, every number: Justin sets the real limits before the boss is written (battle.md 3.5). These are
 * only somewhere to start, and each says where it came from.
 */
export const STARTING_BOSS_LIMITS: BossLimits = {
  // STAND-IN. At least one escort, because the escorts are how players get boss genes (3.2). At most two,
  // which is all the room three creatures a side leaves.
  fewestEscorts: 1,
  mostEscorts: MOST_WILD_CREATURES - 1,
  // STAND-IN. Every launch style.
  allowedStyles: WILD_STYLES,
  // STAND-IN. A boss makes its smart choice at least half the time.
  leastSharpness: 0.5,
  mostSharpness: 1,
  // STAND-IN. Three creatures with every gene worth 4 points: 3 creatures x 5 genes x 4. On the made-up
  // placeholder skills, whose tiers go from 1 to 3, that is every gene at the top tier and EX. Jason's real
  // tiers are not settled (#136), so this number means nothing until they are.
  mostGroupStrength: 60,
  // STAND-IN. An EX gene counts one tier higher.
  exGenePoints: 1,
  // STAND-IN. An own skill counts as much as a top placeholder tier that is also EX.
  ownSkillPoints: 4,
  // STAND-IN. The whole menu.
  allowedOwnSkillEffects: Object.keys(EFFECT_GROUPS) as EffectName[],
  // STAND-IN. An own skill may be up to twice as strong as the strongest player skill with the same effect.
  ownSkillNumberTimes: 2,
  // STAND-IN. Twice the starting region's EX value of 5 (packages/game-rules/src/ex/ex-progress.ts).
  mostExValue: 10,
  // STAND-IN. Neutral: version 1 uses the capture modifier only to make the starting maps easier (capture.md 2).
  leastCaptureModifier: 0,
  mostCaptureModifier: 0,
};

/** The numbers an effect can carry, and what each is called in a sentence. */
const EFFECT_NUMBERS = [
  ["strength", "strength"],
  ["turns", "number of turns"],
  ["hits", "number of hits"],
] as const;
type EffectNumber = (typeof EFFECT_NUMBERS)[number][0];

const numberOn = (effect: SkillEffect, name: EffectNumber): number | undefined =>
  name in effect ? (effect as unknown as Record<EffectNumber, number>)[name] : undefined;

/** Both versions of a skill's effects: the plain one and the EX one. */
const everyEffectOf = (skill: Pick<CreatureSkill, "effects" | "exEffects">): SkillEffect[] => [...skill.effects, ...skill.exEffects];

/**
 * How strong a boss group is, in tier points. The top of this file says how they are counted.
 * `boss` must be an entry that can be used with these classes (`bossEncounterProblems` found nothing).
 */
export function bossGroupStrength(
  boss: Pick<BossEncounter, "creatures" | "ownSkills">,
  classes: readonly Pick<CreatureClass, "skills">[],
  limits: Pick<BossLimits, "exGenePoints" | "ownSkillPoints">,
): number {
  const tierOf = new Map(classes.flatMap((creatureClass) => creatureClass.skills).map((skill) => [skill.id, skill.tier]));
  const own = new Set(boss.ownSkills.map((skill) => skill.id));
  let points = 0;
  for (const creature of boss.creatures) {
    for (const part of BODY_PARTS) {
      const { skillId, ex } = creature.genes[part];
      const tier = tierOf.get(skillId);
      if (!own.has(skillId) && tier === undefined) throw new Error(`There is no skill called ${skillId}.`);
      points += (own.has(skillId) ? limits.ownSkillPoints : tier!) + (ex ? limits.exGenePoints : 0);
    }
  }
  return points;
}

/**
 * Says every way a boss entry is outside the limits, each as one plain sentence. An empty list means it fits.
 * `boss` must be an entry that can be used with these classes (`bossEncounterProblems` found nothing): use
 * `checkBossEncounter` for an entry that has not been looked at yet.
 */
export function bossLimitProblems(
  boss: BossEncounter,
  classes: readonly Pick<CreatureClass, "skills">[],
  limits: BossLimits = STARTING_BOSS_LIMITS,
): string[] {
  checkLimits(limits);
  const problems: string[] = [];
  const range = (least: number, most: number) => (least === most ? `must be ${least}` : `is from ${least} to ${most}`);

  // How many escorts it has.
  const escorts = boss.creatures.filter((creature) => creature.role === "escort").length;
  if (escorts < limits.fewestEscorts || escorts > limits.mostEscorts) {
    const allowed =
      limits.fewestEscorts === limits.mostEscorts ? `exactly ${limits.fewestEscorts}` : `from ${limits.fewestEscorts} to ${limits.mostEscorts}`;
    problems.push(`The boss has ${escorts} ${escorts === 1 ? "escort" : "escorts"}. A boss has ${allowed}.`);
  }

  // Which styles are allowed.
  boss.creatures.forEach((creature, index) => {
    if (!limits.allowedStyles.includes(creature.style)) {
      problems.push(
        `Creature number ${index + 1} of the boss group has the style ${creature.style}. ` +
          `A boss group may use only: ${limits.allowedStyles.join(", ")}.`,
      );
    }
  });

  // Which sharpness is allowed.
  if (boss.sharpness < limits.leastSharpness || boss.sharpness > limits.mostSharpness) {
    problems.push(`The group's sharpness is ${boss.sharpness}. A boss's sharpness ${range(limits.leastSharpness, limits.mostSharpness)}.`);
  }

  // How strong the group may be in total.
  const strength = bossGroupStrength(boss, classes, limits);
  if (strength > limits.mostGroupStrength) {
    problems.push(
      `The group is worth ${strength} tier points. A boss group may be worth ${limits.mostGroupStrength} at most. ` +
        `Every gene counts its skill's tier, ${limits.exGenePoints} more when it is EX, ` +
        `and ${limits.ownSkillPoints} in place of the tier for one of the boss's own skills.`,
    );
  }

  // Which effects its own skills may use, and how big their numbers may be.
  const largest = new Map<string, number>();
  for (const skill of classes.flatMap((creatureClass) => creatureClass.skills)) {
    for (const effect of everyEffectOf(skill)) {
      for (const [name] of EFFECT_NUMBERS) {
        const size = numberOn(effect, name);
        if (size !== undefined) largest.set(`${effect.effect} ${name}`, Math.max(size, largest.get(`${effect.effect} ${name}`) ?? 0));
      }
    }
  }
  for (const skill of boss.ownSkills) {
    const name = `The boss's own skill ${skill.id}`;
    const said = new Set<string>();
    const say = (problem: string) => {
      // The plain and the EX version of a skill often break the same limit. It is said once.
      if (!said.has(problem)) problems.push(problem);
      said.add(problem);
    };
    for (const effect of everyEffectOf(skill)) {
      if (!limits.allowedOwnSkillEffects.includes(effect.effect)) {
        say(`${name} uses the effect ${effect.effect}. A boss's own skills may use only: ${limits.allowedOwnSkillEffects.join(", ")}.`);
        continue;
      }
      for (const [number, words] of EFFECT_NUMBERS) {
        const size = numberOn(effect, number);
        if (size === undefined) continue;
        const strongest = largest.get(`${effect.effect} ${number}`);
        if (strongest === undefined) {
          say(`${name} uses the effect ${effect.effect}, which no player skill uses, so there is nothing to measure its ${words} against.`);
          continue;
        }
        const most = strongest * limits.ownSkillNumberTimes;
        if (size > most) {
          say(
            `${name} has a ${effect.effect} with a ${words} of ${size}. The largest any player skill has is ${strongest}, ` +
              `and a boss's own skill may have ${limits.ownSkillNumberTimes} times that at most: ${most}.`,
          );
        }
      }
    }
  }

  // What the entry gives, which nobody reads either.
  if (boss.exValue > limits.mostExValue) {
    problems.push(`The EX value is ${boss.exValue}. A win against a boss may give ${limits.mostExValue} at most.`);
  }
  if (boss.captureModifier < limits.leastCaptureModifier || boss.captureModifier > limits.mostCaptureModifier) {
    problems.push(
      `The capture modifier is ${boss.captureModifier}. A boss's capture modifier ${range(limits.leastCaptureModifier, limits.mostCaptureModifier)}.`,
    );
  }
  return problems;
}

/** What the automatic check says about one boss entry. */
export interface BossCheck {
  /** True when the entry can be used with the classes and fits the limits. This is all that is said about a sealed boss. */
  passes: boolean;
  /** Why it does not pass, each as one plain sentence. Empty when it passes. For whoever is writing the boss, not for print. */
  problems: string[];
}

/**
 * The automatic check of battle.md 3.5: can this entry be used with these classes, and does it fit the limits?
 * `entry` may be anything at all, such as a file that has just been unsealed. Nothing is printed.
 *
 * An entry that cannot be used at all is not measured against the limits: its own problems are the answer.
 */
export function checkBossEncounter(
  entry: unknown,
  classes: readonly CreatureClass[],
  limits: BossLimits = STARTING_BOSS_LIMITS,
): BossCheck {
  const unusable = bossEncounterProblems(entry, classes);
  const problems = unusable.length > 0 ? unusable : bossLimitProblems(entry as BossEncounter, classes, limits);
  return { passes: problems.length === 0, problems };
}

/** Refuses limits that make no sense, with a message that says what is wrong. */
function checkLimits(limits: BossLimits): void {
  const mostEscorts = MOST_WILD_CREATURES - 1;
  const whole = (count: number) => Number.isInteger(count) && count >= 0;
  if (!whole(limits.fewestEscorts) || !whole(limits.mostEscorts) || limits.fewestEscorts > limits.mostEscorts || limits.mostEscorts > mostEscorts) {
    throw new Error(`The escort limits must be whole numbers from 0 to ${mostEscorts}, the fewest no more than the most.`);
  }
  if (limits.allowedStyles.length === 0 || limits.allowedStyles.some((style) => !WILD_STYLES.includes(style))) {
    throw new Error("The boss limits must allow at least one style, and only styles that exist.");
  }
  if (!(limits.leastSharpness >= 0 && limits.leastSharpness <= limits.mostSharpness && limits.mostSharpness <= 1)) {
    throw new Error("The sharpness limits must be from 0 to 1, the least no more than the most.");
  }
  const amounts = [limits.mostGroupStrength, limits.exGenePoints, limits.ownSkillPoints, limits.ownSkillNumberTimes, limits.mostExValue];
  if (amounts.some((amount) => !(amount >= 0 && Number.isFinite(amount)))) {
    throw new Error("The strength, EX and own-skill limits must each be a number of 0 or more.");
  }
  if (limits.allowedOwnSkillEffects.some((effect) => !Object.hasOwn(EFFECT_GROUPS, effect))) {
    throw new Error("The boss limits may allow only effects that are on the menu.");
  }
  if (!(limits.leastCaptureModifier <= limits.mostCaptureModifier)) {
    throw new Error("The capture modifier limits must be numbers, the least no more than the most.");
  }
}
