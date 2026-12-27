// Every battle number that might change, in one place.
// The rules that use them are in docs/design/battle.md section 7. Section numbers below point there.
//
// Each setting names who owns the number. Jason owns waits, strengths and durations.
// Justin owns sudden death and how damage adjustments combine.

/** How several damage adjustments on one hit become one change. */
export type CombineAdjustments =
  /** The shares are added together, then applied once: +15% and +10% make +25%. */
  | "add"
  /** Each share is applied on top of the last: +15% and +10% make +26.5%. */
  | "multiply";

export interface BattleSettings {
  /**
   * Owner: Jason (#24). How many of its own turns a skill waits after it is used.
   * When more than one line fits a skill, the longest wait counts.
   */
  waits: {
    /** A common skill that only attacks one enemy. */
    commonSingleAttack: number;
    /** Any other common skill. */
    common: number;
    uncommon: number;
    rare: number;
    /** Any skill with Stun, whatever its rarity. */
    stun: number;
    /** Any skill that cleanses the whole team, whatever its rarity. */
    cleanseWholeTeam: number;
    /** Any skill with Invisible. */
    invisible: number;
    /** A rare skill with Invisible. */
    invisibleOnRare: number;
  };
  /**
   * STAND-IN for card #136 (Jason's rarity levels). A skill carries a whole-number tier and a
   * rare mark, not a named rarity. Until #136 settles it: a tier below `uncommonFromTier` is
   * common, a tier from `rareFromTier` up is rare, and a skill marked rare is always rare.
   */
  rarityByTier: {
    uncommonFromTier: number;
    rareFromTier: number;
  };
  /**
   * STAND-IN for card #28 (the damage formula, Jason). The strength of the plain attack every
   * creature has. It must stay weaker than a normal attack skill (#24).
   */
  plainAttackStrength: number;
  /** Owner: Jason (#18). A lucky hit does this many times its damage (creatures.md 3.1). */
  luckyHitMultiplier: number;
  /** Owner: Jason. How many of its own turns a creature stays invisible. The menu says "for a turn" (7.1). */
  invisibleTurns: number;
  /** Owner: Justin. The full turns of its own a creature must be targetable before it can hide again (7.3, Invisible rule 2). */
  seenTurnsBeforeHidingAgain: number;
  /** Owner: Justin. Sudden death (7.4). To be tuned after playing. */
  suddenDeath: {
    /** Sudden death starts once this many turns have been taken in the battle, counting every creature's turns. */
    startsAfterTurns: number;
    /** The first sudden death damage, as a share of the creature's full Health. */
    firstDamageShare: number;
    /** How much that share grows with every turn taken in the battle after sudden death has started. */
    growthShare: number;
  };
  /**
   * STAND-IN: Justin will confirm it. How the damage adjustments on one hit combine.
   */
  combineAdjustments: CombineAdjustments;
}

/** Starting settings. Every number here is a starting number, to be tuned after playing. */
export const STARTING_BATTLE_SETTINGS: BattleSettings = {
  // Jason's table (#24).
  waits: {
    commonSingleAttack: 0,
    common: 1,
    uncommon: 2,
    rare: 3,
    stun: 5,
    cleanseWholeTeam: 5,
    invisible: 2,
    invisibleOnRare: 3,
  },
  // STAND-IN for #136: tier 1 is common, tier 2 is uncommon, tier 3 or a rare mark is rare.
  rarityByTier: { uncommonFromTier: 2, rareFromTier: 3 },
  // STAND-IN for #28. The placeholder attack skills have strengths of 25 to 40.
  plainAttackStrength: 15,
  luckyHitMultiplier: 1.5,
  invisibleTurns: 1,
  seenTurnsBeforeHidingAgain: 1,
  // Justin's starting numbers. In a 3 against 3 battle, 60 turns is ten turns for every creature.
  suddenDeath: { startsAfterTurns: 60, firstDamageShare: 0.05, growthShare: 0.01 },
  // STAND-IN until Justin confirms it.
  combineAdjustments: "add",
};

/**
 * STAND-IN for card #28 (the damage formula, Jason): what the strength on a skill effect means.
 * The sizes are Jason's and wait for the damage formula. Every meaning is here and nowhere else.
 *
 * - Strike, Sweep and Flurry: the strength goes into the damage formula as it is. A Sweep's
 *   "each for less" is the skill's own lower strength.
 * - Damage over time: each turn it deals what one hit of that strength would do, worked out with
 *   the stats at the moment it lands. No lucky hit, and no damage adjustment. (This one is in
 *   `effects.ts`, because it needs the damage formula.)
 */
export const STAND_IN_STRENGTH_MEANINGS = {
  /** Heal, Shield and Recovery: the strength is a percent of the target's full Health. Never less than 1. */
  healthFor: (strength: number, fullHealth: number): number => Math.max(1, Math.round((fullHealth * strength) / 100)),
  /** Speed up or down, Empower and Expose: the strength is a percent. */
  shareFor: (strength: number): number => strength / 100,
};
