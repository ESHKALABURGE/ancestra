import { MOST_BOOSTS } from "../packages/game-rules/src/capture/capture.ts";

// The capture numbers that are not part of the capture rule itself. The rule's own settings (the chance for each
// capture level, the ceiling, what a boost does, where each hint word starts) have one home:
// STARTING_CAPTURE_SETTINGS in packages/game-rules/src/capture/capture.ts. The design is docs/design/capture.md.

/**
 * STAND-IN for the economy file (card #37, Jasper), not a decision. What each boost costs in energy: the first,
 * then the second, then the third (capture.md sections 3 and 7). Each one costs more than the last.
 *
 * The economy file, still in review, proposes 25, 50 and 100 energy on a scale where a typical active day
 * earns 500. The server's task rewards (convex/standIns.ts) still pay on the older scale of 100 a day,
 * so these are the same shares of a day on that scale: 5, 10 and 20. When the economy file is merged, read
 * the prices from it and delete this.
 */
export const STAND_IN_BOOST_ENERGY_COSTS: readonly number[] = [5, 10, 20];

// Prices that do not fit the rule stop the server from starting, so they never reach a player.
if (STAND_IN_BOOST_ENERGY_COSTS.length !== MOST_BOOSTS) {
  throw new Error(`There must be one boost price for each of the ${MOST_BOOSTS} boosts.`);
}
if (STAND_IN_BOOST_ENERGY_COSTS.some((price, index, prices) => !(Number.isInteger(price) && price > (prices[index - 1] ?? 0)))) {
  throw new Error("Each boost price must be a whole number above zero, and more than the one before it.");
}

/** What a number of boosts costs together, in energy. No boosts cost nothing: trying is free (capture.md 7). */
export const energyForBoosts = (boosts: number): number =>
  STAND_IN_BOOST_ENERGY_COSTS.slice(0, boosts).reduce((sum, price) => sum + price, 0);
