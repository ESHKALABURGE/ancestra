// Region modifiers (card #198). The rules are in docs/design/battle.md section 6 (`D-76`).
// Section numbers below point there.
//
// A region may carry one modifier (6.1). It makes creatures of one class deal more or less damage
// in that region, and it changes nothing else: no stat, so Speed and turn order are the same
// everywhere (6.2). In a fight that is one more damage adjustment, added to the end of
// `BattleRules.damageAdjustments`. How it combines with the other adjustments on a hit is the
// engine's setting, `combineAdjustments` in `settings.ts` (6.2, "With other bonuses").
//
// Which class, and by how much, come from the region file (`content/regions/`). No number here
// is this file's own.
//
// The server calls one of two functions when a fight starts:
//   `rulesForWildFight`  a fight on the map, against wild creatures or a boss
//   `rulesForPvpFight`   a fight between two players, which never has a modifier
import type { Region } from "../../../contracts/src/index.ts";
import { WANDERYN_CLASS_ID } from "./class-circle";
import type { DamageAdjustment, HitToAdjust } from "./damage";
import type { BattleRules } from "./state";

/** How much more damage the class a region favours deals there, in percent (battle.md 6.2). To be tuned after playing. */
export const REGION_FAVOUR_PERCENT = 10;

/**
 * A region's modifier, as the region file holds it: the class it changes, and how many percent
 * more damage that class deals there. A negative amount means less damage.
 */
export type RegionModifier = NonNullable<Region["modifier"]>;

// The Wanderyn's id has one home, creature/class-and-stats.ts. The battle rules read it through class-circle.ts.
export { WANDERYN_CLASS_ID };

/** Every adjustment this file has built, so a region modifier can be told apart from the other adjustments. */
const builtHere = new WeakSet<DamageAdjustment>();

/** True when this damage adjustment is a region modifier. */
export function isRegionModifierAdjustment(adjustment: DamageAdjustment): boolean {
  return builtHere.has(adjustment);
}

/**
 * Checks a region's modifier. Returns what is wrong with it in plain words, or an empty list when
 * it is fine. A region with no modifier is fine.
 *
 * Section 6 sets no largest or smallest amount, and neither does the shared shape, so none is
 * checked here. What is refused is a modifier that could never do what 6.1 says a modifier does,
 * which is make one class stronger or weaker.
 */
export function regionModifierProblems(modifier: RegionModifier | undefined): string[] {
  if (modifier === undefined) return [];
  const problems: string[] = [];
  const { classId, damagePercent } = modifier;
  if (typeof classId !== "string" || classId.trim() === "") {
    problems.push("it names no class");
  } else if (classId === WANDERYN_CLASS_ID) {
    problems.push("it names the Wanderyn, which belongs to no class");
  }
  if (typeof damagePercent !== "number" || !Number.isFinite(damagePercent)) {
    problems.push("its amount is not a number");
  } else if (damagePercent === 0) {
    problems.push("its amount is 0, which changes nothing (a plain region leaves the modifier out)");
  }
  return problems;
}

/**
 * Turns a region's modifier into what a fight needs: one damage adjustment, or nothing when the
 * region has none. A modifier that makes no sense is refused.
 *
 * The adjustment reads only the class of the creature that is hitting (6.2: damage dealt, and
 * nothing else). It never reads which side that creature is on, so it applies to wild creatures,
 * bosses, escorts and the player's own alike (6.1), and a boost to wild creatures alone cannot be
 * written (6.3). A creature with no class, or a Wanderyn, matches no modifier and is never changed.
 */
export function regionModifierAdjustment(modifier: RegionModifier | undefined): DamageAdjustment | null {
  if (modifier === undefined) return null;
  const problems = regionModifierProblems(modifier);
  if (problems.length > 0) throw new Error(`This region modifier makes no sense: ${problems.join("; ")}.`);
  // Copied out, so changing the region's data later cannot change a fight that has started.
  const { classId } = modifier;
  const share = modifier.damagePercent / 100;
  const adjustment: DamageAdjustment = Object.assign(({ attacker }: HitToAdjust) => (attacker.classId === classId ? share : 0), {
    cause: () => ({ kind: "region" as const }),
  });
  builtHere.add(adjustment);
  return adjustment;
}

/**
 * The rules for a fight on the map, against wild creatures or a boss: the rules it is given, with
 * the region's modifier added. When the region has none, the same rules come back.
 *
 * It takes no side. The modifier goes on every creature of the class in the fight (6.1, 6.3).
 */
export function rulesForWildFight(rules: BattleRules, modifier: RegionModifier | undefined): BattleRules {
  if (rules.damageAdjustments.some(isRegionModifierAdjustment)) {
    throw new Error("These rules already carry a region modifier. A fight is in one region, and a region has one modifier.");
  }
  const adjustment = regionModifierAdjustment(modifier);
  if (adjustment === null) return rules;
  return { ...rules, damageAdjustments: [...rules.damageAdjustments, adjustment] };
}

/**
 * The rules for a fight between two players. PvP has no location, so a modifier never applies (6.1).
 *
 * It takes no region and no modifier, so there is nothing to pass one in with. If the rules it is
 * given were built for a region, that region's modifier is taken out again. Rules with no modifier
 * come back as they are.
 */
export function rulesForPvpFight(rules: BattleRules): BattleRules {
  if (!rules.damageAdjustments.some(isRegionModifierAdjustment)) return rules;
  return {
    ...rules,
    damageAdjustments: rules.damageAdjustments.filter((adjustment) => !isRegionModifierAdjustment(adjustment)),
  };
}
