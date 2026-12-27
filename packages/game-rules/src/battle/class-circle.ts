// Class strengths and weaknesses: the class circle (#268).
//
// Each class is strong against the next class in the circle, and the last is strong against the
// first. A creature of the strong class deals more damage to a creature of the weak class, and
// the weak class deals less damage back.
//
// The circle and both numbers are Jason's (#181). His decision,
// docs/decisions/2026-12-27-class-circle.md, is STILL IN REVIEW, so they may change before it is
// merged. They are settings: change them in `STARTING_CLASS_CIRCLE_SETTINGS` and nowhere else.
//
// It is one damage adjustment (`damage.ts`). It reads the class of the creature that attacks and
// the class of the creature that is hit, and never the class of the skill. The battle rules have
// one set of starting rules for every fight, so it is the same against wild creatures and
// against other players.
import { WANDERYN_CLASS_ID } from "../creature/class-and-stats";
import type { DamageAdjustment } from "./damage";

// The class id of a Wanderyn, a creature of none of the six classes. It is never strong or weak.
// The id has one home: creature/class-and-stats.ts, where a creature's class is worked out. It is
// passed on here for the battle rules.
export { WANDERYN_CLASS_ID };

/** With fewer than three classes, a class would be strong and weak against the same class. */
export const SMALLEST_CLASS_CIRCLE = 3;

/** Neither share may be above this. At 1 the strong class deals double, or the weak class deals nothing. */
export const LARGEST_CLASS_CIRCLE_SHARE = 1;

export interface ClassCircleSettings {
  /**
   * Owner: Jason (#181). The class ids, in order. Each class is strong against the one after it,
   * and the last is strong against the first.
   */
  circle: readonly string[];
  /** Owner: Jason (#181). The share of damage a strong class adds against the class it beats: 0.15 is 15% more. */
  strongClassAdds: number;
  /** Owner: Jason (#181). The share of damage a weak class loses against the class that beats it: 0.13 is 13% less. */
  weakClassLoses: number;
}

/** Jason's starting circle and numbers (#181), to be tuned after playing (#138). His decision is still in review. */
export const STARTING_CLASS_CIRCLE_SETTINGS: ClassCircleSettings = {
  circle: ["thalune", "emberoth", "briaroth", "gravorn", "zephyrn", "noctharn"],
  strongClassAdds: 0.15,
  weakClassLoses: 0.13,
};

/** Refuses a circle that makes no sense, with a message that says what is wrong. */
export function checkClassCircleSettings(settings: ClassCircleSettings): void {
  const { circle, strongClassAdds, weakClassLoses } = settings;
  if (circle.length < SMALLEST_CLASS_CIRCLE) {
    throw new Error(`The class circle needs at least ${SMALLEST_CLASS_CIRCLE} classes.`);
  }
  for (const classId of circle) {
    if (typeof classId !== "string" || classId === "") throw new Error("Every class in the class circle needs an id.");
  }
  const twice = circle.find((classId, place) => circle.indexOf(classId) !== place);
  if (twice !== undefined) throw new Error(`The class ${twice} is in the class circle twice.`);
  if (circle.includes(WANDERYN_CLASS_ID)) {
    throw new Error("A Wanderyn is never strong or weak, so it cannot be in the class circle.");
  }
  const shareMakesSense = (share: number) => Number.isFinite(share) && share >= 0 && share <= LARGEST_CLASS_CIRCLE_SHARE;
  if (!shareMakesSense(strongClassAdds)) {
    throw new Error(`The share a strong class adds must be from 0 to ${LARGEST_CLASS_CIRCLE_SHARE}.`);
  }
  if (!shareMakesSense(weakClassLoses)) {
    throw new Error(`The share a weak class loses must be from 0 to ${LARGEST_CLASS_CIRCLE_SHARE}.`);
  }
}

/** How the attacker's class stands against the target's class. */
export type ClassMatchUp =
  /** The attacker's class is strong against the target's class. */
  | "strong"
  /** The attacker's class is weak against the target's class. */
  | "weak"
  /** Neither. */
  | "even";

/** The match-up in a circle that has already been checked. */
function matchUpIn(
  circle: readonly string[],
  attackerClassId: string | undefined,
  targetClassId: string | undefined,
): ClassMatchUp {
  if (attackerClassId === undefined || targetClassId === undefined) return "even";
  const attackerPlace = circle.indexOf(attackerClassId);
  const targetPlace = circle.indexOf(targetClassId);
  // A Wanderyn, or any class that is not in the circle, is never strong or weak.
  if (attackerPlace === -1 || targetPlace === -1) return "even";
  if ((attackerPlace + 1) % circle.length === targetPlace) return "strong";
  if ((targetPlace + 1) % circle.length === attackerPlace) return "weak";
  return "even";
}

/**
 * How one class stands against another. It is "even" for the same class, for two classes that are
 * not next to each other in the circle, for a Wanderyn, for a class that is not in the circle, and
 * for a creature with no class.
 */
export function classMatchUp(
  attackerClassId: string | undefined,
  targetClassId: string | undefined,
  settings: ClassCircleSettings = STARTING_CLASS_CIRCLE_SETTINGS,
): ClassMatchUp {
  checkClassCircleSettings(settings);
  return matchUpIn(settings.circle, attackerClassId, targetClassId);
}

/**
 * The class circle as a damage adjustment. A strong class adds its share, a weak class loses its
 * share, and every other hit is unchanged. It reads `classId` on the two creatures and never looks
 * at the skill. The settings are checked once, here.
 */
export function classCircleAdjustment(settings: ClassCircleSettings): DamageAdjustment {
  checkClassCircleSettings(settings);
  const circle = [...settings.circle];
  const { strongClassAdds, weakClassLoses } = settings;
  return ({ attacker, target }) => {
    const matchUp = matchUpIn(circle, attacker.classId, target.classId);
    if (matchUp === "strong") return strongClassAdds;
    if (matchUp === "weak") return -weakClassLoses;
    return 0;
  };
}
