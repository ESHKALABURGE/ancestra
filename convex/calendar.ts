import type { RolloverSettings } from "../packages/game-rules/src/period.ts";

/**
 * When weekly and monthly tasks open again: on Monday, and on the 1st of the month, at the player's own reset time
 * (docs/design/economy.md section 3.7).
 */
export const ROLLOVER: RolloverSettings = { weekStartsOn: 1, monthStartsOn: 1 };
