import type { RolloverSettings } from "../packages/game-rules/src/period.ts";

/** STAND-INS. Nothing here is a decision. Each one is replaced by the card named beside it. */

// Until Justin sets when weekly and monthly tasks reopen (#89): Mondays, and the 1st of the month.
export const ROLLOVER: RolloverSettings = { weekStartsOn: 1, monthStartsOn: 1 };

// Until Justin's battles are joined on: every fight that is fought is won.
export const standInBattle = (): "win" | "loss" => "win";
