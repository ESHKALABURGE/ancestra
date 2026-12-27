// How a hit becomes damage.
//
// One hit is worked out in this order:
//   1. The damage formula gives the base damage.
//   2. The damage adjustments make it bigger or smaller.
//   3. A lucky hit multiplies it.
//   4. It is rounded to a whole number.
// A shield then absorbs what it can. That last step is in `effects.ts`, with the shield.
//
// The base formula is a STAND-IN for card #28 (the damage formula, Jason) and card #18 (the stat
// list, Jason). It is one function, so the real one can be swapped in without touching the battle rules.
import type { Random } from "../random";
import type { CombineAdjustments } from "./settings";
import { fighterOf, workingCopy, type Battle, type BattleRules, type Fighter } from "./state";

/**
 * STAND-IN for card #18 (Jason's stat list). The battle rules themselves read only
 * `health`, `speed` and `luck`; the rest is for the damage formula.
 */
export interface Stats {
  health: number;
  attack: number;
  defense: number;
  speed: number;
  /** The chance that a hit is lucky, from 0 to 1. A creature with no Luck bonus has 0.1 (creatures.md 3.1). */
  luck: number;
}

export interface Hit {
  attacker: Stats;
  defender: Stats;
  /** The strength of the skill effect that is hitting. */
  strength: number;
}

/**
 * Turns one hit into a whole amount of damage, before any adjustment or lucky hit.
 * It is given the battle's random source, so a formula with a random part needs nothing else.
 */
export type DamageFormula = (hit: Hit, random: Random) => number;

/**
 * STAND-IN, not the real formula. The skill's strength, scaled by the attacker's Attack over
 * the defender's Defense, rounded, and never less than 1. It ignores Luck: lucky hits are
 * applied by the battle rules, after the adjustments.
 */
export const STAND_IN_DAMAGE_FORMULA: DamageFormula = (hit) =>
  Math.max(1, Math.round((hit.strength * hit.attacker.attack) / hit.defender.defense));

/**
 * One hit, as a damage adjustment sees it: a picture of the battle just before the hit lands.
 * It is a copy, so nothing an adjustment does to it can change the battle.
 */
export interface HitToAdjust {
  attacker: Fighter;
  target: Fighter;
  /** The battle at the moment of the hit. `attacker` and `target` are two of its `fighters`. */
  battle: Battle;
  /** The skill that is hitting. */
  skillId: string;
}

/**
 * One thing that makes a hit bigger or smaller. It returns a share to add: 0.15 for 15% more
 * damage, -0.13 for 13% less, and 0 when it does not apply to this hit.
 *
 * Empower and Expose are the first two (`effects.ts`). The class circle (#268), a class's own
 * effect (#269) and the region modifier (#198) are added as more entries in
 * `BattleRules.damageAdjustments`, each in its own file.
 *
 * Adjustments apply to hits only. They never apply to damage over time or to sudden death.
 */
export type DamageAdjustment = (hit: HitToAdjust) => number;

/**
 * Turns the shares from every adjustment on one hit into the number the damage is multiplied by.
 * It is never below zero, so adjustments can remove a hit's damage and can never turn it into healing.
 */
export function combineAdjustments(shares: readonly number[], how: CombineAdjustments): number {
  for (const share of shares) {
    if (!Number.isFinite(share)) throw new Error("A damage adjustment gave a share that makes no sense.");
  }
  const multiplier =
    how === "add"
      ? 1 + shares.reduce((total, share) => total + share, 0)
      : shares.reduce((total, share) => total * (1 + share), 1);
  return Math.max(0, multiplier);
}

export interface HitDamage {
  /** The whole damage of the hit, before any shield. */
  amount: number;
  lucky: boolean;
}

/**
 * Works out one hit: the formula, then the adjustments, then a lucky hit, then rounding.
 * It always draws one number for luck, whatever the attacker's chance, so the same seed
 * gives the same battle.
 */
export function hitDamage(hit: HitToAdjust & { strength: number }, rules: BattleRules, random: Random): HitDamage {
  const base = rules.damage(
    { attacker: hit.attacker.stats, defender: hit.target.stats, strength: hit.strength },
    random,
  );
  if (!Number.isFinite(base) || base < 0) throw new Error("The damage formula gave an amount that makes no sense.");
  const battle = workingCopy(hit.battle);
  const picture: HitToAdjust = {
    attacker: fighterOf(battle, hit.attacker.id),
    target: fighterOf(battle, hit.target.id),
    battle,
    skillId: hit.skillId,
  };
  const shares = rules.damageAdjustments.map((adjustment) => adjustment(picture));
  const adjusted = base * combineAdjustments(shares, rules.settings.combineAdjustments);
  const lucky = random() < hit.attacker.stats.luck;
  return { amount: Math.round(lucky ? adjusted * rules.settings.luckyHitMultiplier : adjusted), lucky };
}
