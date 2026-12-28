import { describe, expect, test } from "vitest";
import type { DraftSide } from "../pvp/draft";
import {
  afterRealMove,
  afterTimedOutTurn,
  forfeitsByTimingOut,
  NO_TIMED_OUT_TURNS,
  turnEndsAt,
  turnHasRunOut,
  type TimedOutInARow,
  type TurnTimerSettings,
} from "./turn-timer";

// The design's own numbers (pvp.md 1.1 and 1.2). The game's are in convex/matchSettings.ts.
const settings: TurnTimerSettings = { turnSeconds: 30, timedOutTurnsToForfeit: 3 };
const BEGAN = 1_000_000;

/** What happens to the counts over a run of turns. "A" is a turn of A's that timed out, "a" a real move by A. */
function after(turns: string): { counts: TimedOutInARow; forfeitedAt: number | null; forfeitedBy: DraftSide | null } {
  let counts = NO_TIMED_OUT_TURNS;
  for (const [index, turn] of [...turns].entries()) {
    const side = turn.toUpperCase() as DraftSide;
    counts = turn === side ? afterTimedOutTurn(counts, side) : afterRealMove(counts, side);
    if (forfeitsByTimingOut(counts, side, settings)) return { counts, forfeitedAt: index, forfeitedBy: side };
  }
  return { counts, forfeitedAt: null, forfeitedBy: null };
}

describe("when a turn's time runs out", () => {
  test("a turn ends its seconds after it began", () => {
    expect(turnEndsAt(BEGAN, settings)).toBe(BEGAN + 30_000);
    expect(turnEndsAt(BEGAN, { ...settings, turnSeconds: 45 })).toBe(BEGAN + 45_000);
  });

  test("a turn has run out from the very moment it ends, and not a moment before", () => {
    expect(turnHasRunOut(BEGAN, BEGAN, settings)).toBe(false);
    expect(turnHasRunOut(BEGAN, BEGAN + 29_999, settings)).toBe(false);
    expect(turnHasRunOut(BEGAN, BEGAN + 30_000, settings)).toBe(true);
    expect(turnHasRunOut(BEGAN, BEGAN + 5 * 60_000, settings)).toBe(true);
  });
});

describe("timed-out turns in a row", () => {
  test("a match starts with none for either player", () => {
    expect(NO_TIMED_OUT_TURNS).toEqual({ A: 0, B: 0 });
    expect(forfeitsByTimingOut(NO_TIMED_OUT_TURNS, "A", settings)).toBe(false);
  });

  test("a timed-out turn adds one to that player's count and leaves the other player's alone", () => {
    const once = afterTimedOutTurn(NO_TIMED_OUT_TURNS, "B");
    expect(once).toEqual({ A: 0, B: 1 });
    expect(afterTimedOutTurn(once, "A")).toEqual({ A: 1, B: 1 });
    // The counts passed in are not changed.
    expect(NO_TIMED_OUT_TURNS).toEqual({ A: 0, B: 0 });
  });

  test("three in a row forfeits, and not two", () => {
    expect(after("AA")).toEqual({ counts: { A: 2, B: 0 }, forfeitedAt: null, forfeitedBy: null });
    expect(after("AAA")).toMatchObject({ forfeitedAt: 2, forfeitedBy: "A" });
  });

  test("the other player moving in between does not break the row", () => {
    expect(after("AbAbbA")).toMatchObject({ counts: { A: 3, B: 0 }, forfeitedBy: "A" });
  });

  test("one real move sets that player's count back to zero, and only theirs", () => {
    expect(afterRealMove({ A: 2, B: 2 }, "A")).toEqual({ A: 0, B: 2 });
    // Two timed out, a real move, two more: never three in a row.
    expect(after("AAaAAaAA")).toEqual({ counts: { A: 2, B: 0 }, forfeitedAt: null, forfeitedBy: null });
  });

  test("when both players are away, whoever reaches three first forfeits", () => {
    expect(after("ABABAB")).toMatchObject({ counts: { A: 3, B: 2 }, forfeitedAt: 4, forfeitedBy: "A" });
    expect(after("BABABA")).toMatchObject({ counts: { A: 2, B: 3 }, forfeitedAt: 4, forfeitedBy: "B" });
    // The turn order decides whose turns come up, so the player with more turns gets there first.
    expect(after("ABBABB")).toMatchObject({ counts: { A: 2, B: 3 }, forfeitedAt: 4, forfeitedBy: "B" });
  });

  test("the count that forfeits is a setting", () => {
    const once = afterTimedOutTurn(NO_TIMED_OUT_TURNS, "A");
    expect(forfeitsByTimingOut(once, "A", { ...settings, timedOutTurnsToForfeit: 1 })).toBe(true);
    expect(forfeitsByTimingOut({ A: 4, B: 0 }, "A", { ...settings, timedOutTurnsToForfeit: 5 })).toBe(false);
  });
});

test("settings that could never work are refused", () => {
  expect(() => turnEndsAt(BEGAN, { ...settings, turnSeconds: 0 })).toThrow("more than zero seconds");
  expect(() => forfeitsByTimingOut(NO_TIMED_OUT_TURNS, "A", { ...settings, timedOutTurnsToForfeit: 0 })).toThrow("one or more");
  expect(() => forfeitsByTimingOut(NO_TIMED_OUT_TURNS, "A", { ...settings, timedOutTurnsToForfeit: 2.5 })).toThrow("whole number");
});
