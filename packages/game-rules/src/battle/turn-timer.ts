// The turn timer of a live match: when a turn's time runs out, and when a player's timed-out turns forfeit.
// The rules are docs/design/pvp.md sections 1.1 and 1.2 (D-34, D-72). Section numbers below point there.
//
// This file holds no clock and saves nothing. The match server (convex/matches.ts and convex/matchTimer.ts)
// passes in the times and the counts, and the numbers come from convex/matchSettings.ts.
// What a timed-out turn does to the battle itself is `skipTurn` in skipped-turn.ts.
import type { DraftSide } from "../pvp/draft";

export interface TurnTimerSettings {
  /** How many seconds each creature's turn has, counted from when that turn begins (1.1). */
  turnSeconds: number;
  /** How many of one player's turns in a row must time out for that player to forfeit the match (1.2). */
  timedOutTurnsToForfeit: number;
}

/**
 * How many turns in a row each player has let time out (1.2). The count is per player, across all their
 * creatures. The two players are the match's "A" and "B".
 */
export type TimedOutInARow = Readonly<Record<DraftSide, number>>;

/** Nobody has let a turn time out. Every match starts here. */
export const NO_TIMED_OUT_TURNS: TimedOutInARow = { A: 0, B: 0 };

/** The moment a turn's time runs out, in milliseconds like `beganAt` (1.1). */
export function turnEndsAt(beganAt: number, settings: TurnTimerSettings): number {
  checkSettings(settings);
  return beganAt + settings.turnSeconds * 1000;
}

/** True once a turn's time has run out. At the very moment it ends, it has: a move sent then is too late. */
export function turnHasRunOut(beganAt: number, now: number, settings: TurnTimerSettings): boolean {
  return now >= turnEndsAt(beganAt, settings);
}

/** The counts after one of this player's turns timed out: theirs goes up by one, the other player's is untouched. */
export function afterTimedOutTurn(counts: TimedOutInARow, side: DraftSide): TimedOutInARow {
  return { ...counts, [side]: counts[side] + 1 };
}

/** The counts after this player made a real move: theirs is back to zero, the other player's is untouched (1.2). */
export function afterRealMove(counts: TimedOutInARow, side: DraftSide): TimedOutInARow {
  return { ...counts, [side]: 0 };
}

/** True when this player has let enough turns in a row time out to forfeit the match (1.2). */
export function forfeitsByTimingOut(counts: TimedOutInARow, side: DraftSide, settings: TurnTimerSettings): boolean {
  checkSettings(settings);
  return counts[side] >= settings.timedOutTurnsToForfeit;
}

function checkSettings(settings: TurnTimerSettings): void {
  if (!(settings.turnSeconds > 0)) throw new Error("A turn must have more than zero seconds.");
  if (!Number.isInteger(settings.timedOutTurnsToForfeit) || settings.timedOutTurnsToForfeit < 1) {
    throw new Error("The number of timed-out turns that forfeits must be a whole number, one or more.");
  }
}
