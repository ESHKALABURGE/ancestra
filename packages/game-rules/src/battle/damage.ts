// How a hit becomes damage.
//
// STAND-IN for card #28 (the damage formula, Jason) and card #18 (the stat list, Jason).
// The whole formula is one function, so the real one can be swapped in without touching the battle rules.
import type { Random } from "../random";

/**
 * STAND-IN for card #18 (Jason's stat list). The battle rules themselves read only
 * `health` and `speed`; the rest is for the damage formula.
 */
export interface Stats {
  health: number;
  attack: number;
  defense: number;
  speed: number;
  luck: number;
}

export interface Hit {
  attacker: Stats;
  defender: Stats;
  /** The strength of the skill effect that is hitting. */
  strength: number;
}

/**
 * Turns one hit into a whole amount of damage. It is given the battle's random source,
 * so a formula with a random part (a lucky hit, say) needs nothing else.
 */
export type DamageFormula = (hit: Hit, random: Random) => number;

/**
 * STAND-IN, not the real formula. The skill's strength, scaled by the attacker's Attack over
 * the defender's Defense, rounded, and never less than 1. It ignores Luck.
 */
export const STAND_IN_DAMAGE_FORMULA: DamageFormula = (hit) =>
  Math.max(1, Math.round((hit.strength * hit.attacker.attack) / hit.defender.defense));
