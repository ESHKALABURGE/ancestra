import { rewardFor, TASKS } from "./standIns";

// The boss numbers that are not part of a boss entry itself. The limits a boss is written within have their own
// home: STARTING_BOSS_LIMITS in packages/game-rules/src/encounter/boss-limits.ts. The design is
// docs/design/battle.md section 3.

/**
 * STAND-IN for the economy file (card #37, Jasper), not a decision. What entering a boss fight costs in energy,
 * on every attempt, win or lose, including the first (battle.md 3.3, D-63, D-81). Justin proposes the amount
 * (#151) and Jasper sets it in the economy file. It must be less than one day's energy (D-10).
 *
 * 20 is a fifth of the typical active day the server's task rewards pay today (convex/standIns.ts), and the same
 * as the dearest capture boost (convex/captureSettings.ts). When the economy file is merged, read the cost from
 * it and delete this.
 */
export const STAND_IN_BOSS_ENTRY_ENERGY = 20;

/**
 * How many fights a day a player gets against a boss they have beaten, counted in their own day (battle.md 3.3).
 * A boss they have not beaten yet has no daily limit.
 */
export const DAILY_FIGHTS_WITH_A_BEATEN_BOSS = 1;

/**
 * What a typical active day earns on the server today: every sample daily task ticked once (D-59). It is worked
 * out from the stand-in tasks and rewards in convex/standIns.ts, so the number has no second home here.
 */
const typicalDayEnergy = TASKS.reduce((energy, task) => energy + rewardFor(task).energy, 0);

// A cost that breaks the rule stops the server from starting, so it never reaches a player.
if (!(Number.isInteger(STAND_IN_BOSS_ENTRY_ENERGY) && STAND_IN_BOSS_ENTRY_ENERGY > 0)) {
  throw new Error("The boss entry cost must be a whole number above zero.");
}
if (STAND_IN_BOSS_ENTRY_ENERGY >= typicalDayEnergy) {
  throw new Error(`The boss entry cost must be less than one day's energy, which is ${typicalDayEnergy} (D-10).`);
}
