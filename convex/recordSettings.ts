import type { RecordSettings } from "../packages/game-rules/src/pvp/record.ts";

// Every setting the server uses for the win and loss record, in one place. The rules that read them are in
// packages/game-rules/src/pvp/record.ts, and the design is docs/design/pvp.md section 2.6.

export const RECORD_SETTINGS: RecordSettings = {
  /**
   * STAND-IN, not a decision (Justin's to settle). The design does not say what a contest counts as when both
   * players forfeit at the same moment, which can happen when neither picks in time in a 1v1 draft, or when
   * neither can field their team as the match is to start. Until it is settled each of them has a loss and
   * nobody has a win: section 1.2 says "A forfeit is a loss", and both of them forfeited. Nobody gains a win
   * from it, so it cannot be used to pad a record. The other reading is "countsForNeither".
   */
  whenBothForfeit: "lossForBoth",
};

/**
 * How many of a player's most recent finished contests are sent with their record, newest first.
 * The design gives no number. It only changes how long a list is, so it is a plain setting, not a rule.
 */
export const RECENT_CONTESTS_SENT = 10;
