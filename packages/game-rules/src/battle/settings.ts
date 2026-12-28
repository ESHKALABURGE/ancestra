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
  /** Mana (7.3). Every creature has its own, and pays for its skills with it. */
  mana: {
    /** What a creature holds as the battle starts. The bar holds `FULL_MANA` at most. */
    start: number;
    /** What it gains at the start of each of its turns. A boss may gain more. */
    eachTurn: number;
    /** What Rest gives on top of that. */
    rest: number;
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
   * Owner: Justin and Jason, who gave the same rule (battle.md 7.8, #28). How the damage adjustments on one hit
   * combine.
   */
  combineAdjustments: CombineAdjustments;
}

/** Starting settings. Every number here is a starting number, to be tuned after playing. */
export const STARTING_BATTLE_SETTINGS: BattleSettings = {
  // Jason's table (#24). Rare was 3 turns until rare skills could have up to four effects (#373).
  waits: {
    commonSingleAttack: 0,
    common: 1,
    uncommon: 2,
    rare: 4,
    stun: 5,
    cleanseWholeTeam: 5,
    invisible: 2,
    invisibleOnRare: 4,
  },
  // With the gain of its first turn, a creature has 5 to spend at once.
  mana: { start: 3, eachTurn: 2, rest: 2 },
  // Jason's levels (#136): tier 1 is common, tier 2 is uncommon, tier 3 or a rare mark is rare.
  rarityByTier: { uncommonFromTier: 2, rareFromTier: 3 },
  // Half of an ordinary skill, which has a strength of 30 (creatures.md 4.3 and 6.2).
  plainAttackStrength: 15,
  luckyHitMultiplier: 1.5,
  // Jason's number (#28, creatures.md 6.2): a hit moves by up to 10% up or down.
  damageSpread: 0.1,
  invisibleTurns: 1,
  seenTurnsBeforeHidingAgain: 1,
  // Justin's starting numbers. In a 3 against 3 battle, 60 turns is ten turns for every creature.
  suddenDeath: { startsAfterTurns: 60, firstDamageShare: 0.05, growthShare: 0.01 },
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
