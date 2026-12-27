import type { BreedingSettings } from "../packages/game-rules/src/breeding/limits.ts";

// Every breeding number the server uses, in one place. The rules that read them are in
// packages/game-rules/src/breeding/limits.ts, and the design is docs/design/breeding-ex.md section 3.
// The mutation settings from section 1.2 stay with their rule, in packages/game-rules/src/breeding/inheritance.ts.

export const BREEDING_SETTINGS: BreedingSettings = {
  /** A creature can breed five times (3.1). */
  breedsPerCreature: 5,
  /** A player has five nests (3.3). */
  nests: 5,
  /** An egg takes 24 hours when all ten of the parents' genes are of the commonest level (3.4). */
  hatchHoursCommonest: 24,
  /** An egg takes 72 hours when all ten are of the rarest level (3.4). */
  hatchHoursRarest: 72,
  /**
   * STAND-IN for card #136 (Jason): the rarity levels do not exist yet, so every egg takes 24 hours (3.4).
   * When they do, put the number of the rarest level here. The timer then reads each skill's `tier`.
   */
  rarestLevel: null,
  /**
   * STAND-INS, not decided: section 3.2 says the player sees Low, Medium or High, but not where the lines are.
   * Justin to set them. With today's mutation settings the chance per part runs from 2% (two pure parents
   * that have never bred) to 14% (two fully mixed parents on their last breed each).
   */
  mutationMediumFrom: 0.05,
  mutationHighFrom: 0.09,
};

/**
 * STAND-IN for the economy file (card #37, Jasper), not a decision. What one egg costs in energy (3.5).
 *
 * The economy file, still in review, proposes 150 energy for an egg on a scale where a typical active day
 * earns 500. The server's task rewards (convex/standIns.ts) still pay on the older scale of 100 a day,
 * so this is the same share of a day on that scale: 30. When the economy file is merged, read the price
 * from it and delete this.
 */
export const STAND_IN_BREEDING_ENERGY_COST = 30;
