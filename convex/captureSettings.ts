import { MOST_BOOSTS } from "../packages/game-rules/src/capture/capture.ts";
import type { CapturePriceSettings } from "../packages/game-rules/src/capture/capture-price.ts";
import { ENERGY_COSTS } from "./economy";

// The capture numbers that are not part of the capture rule itself. The rule's own settings (the chance for each
// capture level, the ceiling, what a boost does, where each hint word starts) have one home:
// STARTING_CAPTURE_SETTINGS in packages/game-rules/src/capture/capture.ts. The design is docs/design/capture.md.

/**
 * What each boost costs in energy: the first, then the second, then the third (capture.md sections 3 and 7). The
 * amounts are Jasper's (content/economy.json).
 */
export const BOOST_ENERGY_COSTS: readonly number[] = ENERGY_COSTS.captureBoosts;

// Prices that do not fit the rule stop the server from starting, so they never reach a player.
if (BOOST_ENERGY_COSTS.length !== MOST_BOOSTS) {
  throw new Error(`There must be one boost price for each of the ${MOST_BOOSTS} boosts.`);
}

/** What one try costs before any boost. The rule is packages/game-rules/src/capture/capture-price.ts. */
export const TRY_ENERGY_COSTS: CapturePriceSettings = ENERGY_COSTS.captureTry;

/** What a number of boosts costs together, in energy. It comes on top of the price of the try itself (capture.md 7). */
export const energyForBoosts = (boosts: number): number =>
  BOOST_ENERGY_COSTS.slice(0, boosts).reduce((sum, price) => sum + price, 0);
