// How a hit becomes damage.
//
// One hit is worked out in this order:
//   1. The damage formula gives the base damage.
//   2. The damage adjustments are added up and make it bigger or smaller, once.
//   3. It moves a little up or down at random.
//   4. A lucky hit multiplies it.
//   5. It is rounded to a whole number, and is never less than 1.
// A shield then absorbs what it can. That last step is in `effects.ts`, with the shield.
//
// The steps and the formula are Jason's (docs/design/creatures.md section 6.2, #28), built to his open
// pull request 271 (#348). The formula is one function, so it can change without touching the battle rules.
import type { Random } from "../random";
import type { CombineAdjustments } from "./settings";
import { fighterOf, workingCopy, type Battle, type BattleRules, type Fighter } from "./state";

/**
 * The five stats of a creature (Jason's list, creatures.md 3.1). The battle rules themselves read only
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
 * Turns one hit into an amount of damage, before any adjustment, chance or lucky hit.
 * It is given the battle's random source, so a formula with a random part needs nothing else.
 */
export type DamageFormula = (hit: Hit, random: Random) => number;

/**
 * Jason's formula (creatures.md 6.2, step 1): the skill's strength times the attacker's Attack, divided by
 * the defender's Defense. It is not rounded here: a hit is rounded once, at the end. It ignores Luck, which
 * the battle rules apply after the adjustments.
 */
export const DAMAGE_FORMULA: DamageFormula = (hit) => (hit.strength * hit.attacker.attack) / hit.defender.defense;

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
 * Adjustments apply to hits, and once to damage over time as it lands (creatures.md 6.4). They never apply
 * to sudden death.
 */
export interface DamageAdjustment {
  (hit: HitToAdjust): number;
  /**
   * What the player is told changed the damage, when this sits on the creature that hits. An adjustment that only
   * looks at the creature that is hit has none, because it never changes the attacker's own numbers (`real-numbers.ts`).
   */
  cause?: (hit: HitToAdjust) => AdjustmentCause;
}

/** What changed a creature's own numbers. */
export type AdjustmentCause =
  /** Empower on the creature, and the creature and skill that put it there. No skill when the rules themselves did. */
  | { kind: "empower"; byId: string; skillId: string | null }
  /** The creature's own class effect, by its id. */
  | { kind: "classEffect"; effectId: string }
  /** The region the fight is in. */
  | { kind: "region" };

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

/** One hit, with what is needed to work it out. */
export interface HitToWorkOut extends HitToAdjust {
  strength: number;
  /**
   * What the skill's combo adds to this hit (`combos.ts`), added up with the adjustments. It is not one of
   * `BattleRules.damageAdjustments`, because those also change damage over time on the same skill.
   */
  comboShare?: number;
}

/**
 * Steps 1 and 2 of a hit: the formula (`base`), then every adjustment, added up and applied once (`adjusted`). Neither is rounded.
 * Damage over time is worked out with this alone, once, as it lands (6.4).
 */
export function adjustedDamage(hit: HitToWorkOut, rules: BattleRules, random: Random): { base: number; adjusted: number } {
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
  const shares = [...rules.damageAdjustments.map((adjustment) => adjustment(picture)), hit.comboShare ?? 0];
  return { base, adjusted: base * combineAdjustments(shares, rules.settings.combineAdjustments) };
}

/**
 * Works out one hit: the formula and the adjustments, then a little chance, then a lucky hit, then rounding.
 * It always draws the same numbers, whatever the attacker's Luck, so the same seed gives the same battle.
 */
export function hitDamage(hit: HitToWorkOut, rules: BattleRules, random: Random): HitDamage {
  const { base, adjusted } = adjustedDamage(hit, rules, random);
  const { damageSpread, luckyHitMultiplier } = rules.settings;
  const lucky = random() < hit.attacker.stats.luck;
  const moved = damageSpread === 0 ? adjusted : adjusted * (1 + damageSpread * (2 * random() - 1));
  const amount = Math.round(lucky ? moved * luckyHitMultiplier : moved);
  // A hit always does at least 1, however small. Only a formula that gives nothing at all does nothing.
  return { amount: base > 0 ? Math.max(1, amount) : 0, lucky };
}
