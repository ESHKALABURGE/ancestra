import type { TurnTimerSettings } from "../packages/game-rules/src/battle/turn-timer.ts";

// Every number the server uses for the turn timer of a live match, in one place (card #127). The rules that
// read them are in packages/game-rules/src/battle/turn-timer.ts, and the design is docs/design/pvp.md section 1.
// The design gives both numbers, so neither is a stand-in. Section 1.5 expects both to be tuned after playing:
// change them here and nowhere else.

export const MATCH_SETTINGS: TurnTimerSettings = {
  /** Each creature's turn has 30 seconds, counted from when that turn begins (1.1). */
  turnSeconds: 30,
  /** Three of one player's turns in a row timing out forfeits the match (1.2). */
  timedOutTurnsToForfeit: 3,
};
