// Every battle number that might change, in one place.
// The rules that use them are in docs/design/battle.md section 7. Section numbers below point there.
//
// Each setting names who owns the number. Jason owns mana, strengths and durations.
// Justin owns sudden death and how damage adjustments combine.

import { FULL_MANA } from "../../../contracts/src/index.ts";

/** How several damage adjustments on one hit become one change. */
export type CombineAdjustments =
  /** The shares are added together, then applied once: +15% and +10% make +25%. */
  | "add"
  /** Each share is applied on top of the last: +15% and +10% make +26.5%. */
  | "multiply";

export interface BattleSettings {
  /** Owner: Jason. Mana (7.2). Every creature has its own, and pays for its skills with it. */
  mana: {
    /** The most a creature can hold. Whatever would go over is lost. */
    full: number;
    /** What a creature holds as the battle starts. */
    start: number;
    /** What it gains at the start of each of its turns. A boss may gain more. */
    eachTurn: number;
    /** What Rest gives on top of that. */
    rest: number;
    /**
     * What a skill costs when its own file does not say, by its rarity. Every file in content/ says it, so this is
     * only for a skill written before mana, such as one in a world that is already sealed.
     */
    costWhenNotSaid: { common: number; uncommon: number; rare: number; moreForStunOrInvisible: number };
  };
  /**
   * Owner: Jason (#136, creatures.md section 8). A skill carries a whole-number tier and a rare mark, not a
   * named rarity: 1 is Common, 2 is Uncommon and 3 is Rare. A skill marked rare is always rare.
   */
  rarityByTier: {
    uncommonFromTier: number;
    rareFromTier: number;
  };
  /**
   * The strength of the plain attack every creature has. It must stay weaker than a normal attack skill
   * (creatures.md 4.3).
   */
  plainAttackStrength: number;
  /** Owner: Jason (#18). A lucky hit does this many times its damage (creatures.md 3.1). */
  luckyHitMultiplier: number;
  /**
   * How far a hit moves up or down at random, as a share of its damage: 0.1 for up to 10% either way. With 0
   * nothing is drawn for it. Jason owns it (#28).
   */
  damageSpread: number;
  /** Owner: Jason. How many rounds a creature stays invisible, counting the round it hides in (7.1). */
  invisibleRounds: number;
  /** Owner: Justin. The full rounds a creature must be targetable before it can hide again (7.3, Invisible rule 2). */
  seenRoundsBeforeHidingAgain: number;
  /** Owner: Justin. Sudden death (7.4). To be tuned after playing. */
  suddenDeath: {
    /** The last round without sudden death. Every round after it ends with sudden death damage to everyone. */
    startsAfterRound: number;
    /** The first sudden death damage, as a share of the creature's full Health. */
    firstDamageShare: number;
    /** How much that share grows with every round after the first one of sudden death. */
    growthShare: number;
  };
  /**
   * Owner: Justin and Jason, who gave the same rule (battle.md 7.8, #28). How the damage adjustments on one hit
   * combine.
   */
  combineAdjustments: CombineAdjustments;
}

/** Starting settings. Every number here is a starting number, to be tuned after playing. */
export const STARTING_BATTLE_SETTINGS: BattleSettings = {
  // With the gain of its first turn, a creature has 5 to spend at once.
  mana: {
    full: FULL_MANA,
    start: 3,
    eachTurn: 2,
    rest: 2,
    costWhenNotSaid: { common: 2, uncommon: 4, rare: 6, moreForStunOrInvisible: 1 },
  },
  // Jason's levels (#136): tier 1 is common, tier 2 is uncommon, tier 3 or a rare mark is rare.
  rarityByTier: { uncommonFromTier: 2, rareFromTier: 3 },
  // Two thirds of the weakest attack with a cost (creatures.md 4.3): it is there for a creature with nothing better to do.
  plainAttackStrength: 10,
  luckyHitMultiplier: 1.5,
  // Jason's number (#28, creatures.md 6.2): a hit moves by up to 10% up or down.
  damageSpread: 0.1,
  // The round it hides in, and the whole next one.
  invisibleRounds: 2,
  seenRoundsBeforeHidingAgain: 1,
  // Justin's numbers for Season 1: 5% at the end of round 11, then 10%, 15% and so on.
  suddenDeath: { startsAfterRound: 10, firstDamageShare: 0.05, growthShare: 0.05 },
  // Jason's rule (#28): every percentage is added up and applied once.
  combineAdjustments: "add",
};

/**
 * What the strength on a skill effect means (Jason's guide in content/classes/README.md, #46, and
 * docs/design/creatures.md section 6.4, #28). Built to his open pull requests (#348).
 *
 * - Strike and Sweep: the strength in the damage formula, where an ordinary skill is 30.
 * - Flurry: the same, shared equally between its hits.
 * - Damage over time: the same, shared equally between its turns.
 * - Heal and Shield: points of Health. Recovery: points in total, shared equally between its turns.
 * - Speed up or down, Empower and Expose: a percent.
 */
export const STRENGTH_MEANINGS = {
  /** Heal and Shield: whole points of Health, and never less than 1. */
  points: (strength: number): number => Math.max(1, Math.round(strength)),
  /** What each turn of an effect gives when its strength is the total: whole points, and never less than 1. */
  pointsEachTurn: (total: number, turns: number): number => Math.max(1, Math.round(total / turns)),
  /** Speed up or down, Empower and Expose: a percent, as a share. */
  shareFor: (strength: number): number => strength / 100,
};
