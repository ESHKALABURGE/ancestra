// The daily wager cap: what a player has wagered in their own day, and what they may still wager (card #128).
// The rules are in docs/design/pvp.md sections 2.2, 2.4, 2.6 and 2.7 (D-35, D-78). Section numbers below
// point there. The per-match cap needs no counting, so it is checked where every wager is checked:
// `wagerRefusal` in ./challenge.ts, which also reads what this file works out.
//
// Nothing here knows about the database. The server finds the wagers that were held from a player and passes
// them in. The two amounts live with the server's challenge settings.
//
// What counts, and why:
// - The cap is on what a player WAGERS in a day: 2.2 says a wager can never be more than "what either player
//   has left of the daily cap". A wager is counted at the moment it is held, which is the moment the challenge
//   is accepted (2.4). An offer that is declined, withdrawn or lapses was never held and never counts (2.3).
// - A held wager counts whatever happens next: a win, a loss, a forfeit, or both players forfeiting and each
//   getting their own back. So nothing a player does after accepting gives any of the day's cap back, and a
//   player who keeps winning is capped the same as one who keeps losing. That is what limits passing energy
//   to another player by losing on purpose (2.7): the most one player can lose in a day is the daily cap, and
//   so is the most one player can win, however many others lose to them.
// - The day is the player's own (D-78): it starts at their reset time in their time zone. Two players in the
//   same match can be in different days, and each is counted in their own.

import { gameDay } from "../day.ts";
import type { ChallengeSettings } from "./challenge.ts";

/** One wager that was held from a player (2.4). */
export interface HeldWager {
  /** The energy held from this player. The other player had the same amount held. */
  wager: number;
  /** The moment it was held, in milliseconds. */
  heldAt: number;
}

/** What says when a player's own day starts (D-78). */
export interface OwnDay {
  /** Their time zone, as the IANA name: "Asia/Manila". */
  timeZone: string;
  /** Their reset time, as HH:MM in that time zone. */
  resetTime: string;
}

/** True when this moment is in the same day of the player's own as `now` (D-78). */
export function isToday(moment: number, whose: OwnDay, now: number): boolean {
  return gameDay(moment, whose.timeZone, whose.resetTime) === gameDay(now, whose.timeZone, whose.resetTime);
}

/**
 * True when this moment is in a day of the player's own that ended before the day `now` is in.
 * The server reads a player's held wagers newest first and stops at the first one from an earlier day.
 */
export function isBeforeToday(moment: number, whose: OwnDay, now: number): boolean {
  // A day is written YYYY-MM-DD, so an earlier day sorts first.
  return gameDay(moment, whose.timeZone, whose.resetTime) < gameDay(now, whose.timeZone, whose.resetTime);
}

/**
 * The energy a player has wagered so far in their own day: every wager held from them since their last
 * reset, added up (2.2, 2.4). Wagers held in an earlier day of theirs do not count: a new day starts at zero.
 */
export function wageredToday(held: readonly HeldWager[], whose: OwnDay, now: number): number {
  let total = 0;
  for (const each of held) {
    if (!Number.isInteger(each.wager) || each.wager < 0) throw new Error("A wager is a whole number of energy, from 0 up.");
    if (isToday(each.heldAt, whose, now)) total += each.wager;
  }
  return total;
}

/**
 * How much more a player may wager today (2.2): the daily cap less what they have wagered today, never below
 * zero. Null while there is no daily cap.
 */
export function leftOfDailyCap(wagered: number, settings: Pick<ChallengeSettings, "perDayCap">): number | null {
  if (!Number.isInteger(wagered) || wagered < 0) throw new Error("What a player has wagered is a whole number of energy, from 0 up.");
  const cap = settings.perDayCap;
  if (cap === null) return null;
  if (!Number.isInteger(cap) || cap < 0) {
    throw new Error("The per-day wager cap must be a whole number from zero up, or null while there is none.");
  }
  return Math.max(0, cap - wagered);
}
