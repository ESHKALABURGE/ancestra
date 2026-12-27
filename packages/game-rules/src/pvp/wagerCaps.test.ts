import { describe, expect, test } from "vitest";
import { highestWager, wagerRefusal, type ChallengeSettings, type Contender } from "./challenge.ts";
import { isBeforeToday, isToday, leftOfDailyCap, wageredToday, type HeldWager, type OwnDay } from "./wagerCaps.ts";

// Made-up amounts, only for these tests: at most 30 a match and 50 a day.
const settings: ChallengeSettings = { sizes: [1, 2, 3], offerSeconds: 60, perMatchCap: 30, perDayCap: 50 };
const noCaps: ChallengeSettings = { ...settings, perMatchCap: null, perDayCap: null };

const manila = (time: string) => Date.parse(`${time}:00+08:00`);
/** A player in Manila whose day starts at 03:00, and one whose day starts at 21:00. */
const earlyBird: OwnDay = { timeZone: "Asia/Manila", resetTime: "03:00" };
const nightOwl: OwnDay = { timeZone: "Asia/Manila", resetTime: "21:00" };
const held = (wager: number, time: string): HeldWager => ({ wager, heldAt: manila(time) });

const contender = (id: string, extra: Partial<Contender> = {}): Contender => ({
  id,
  online: true,
  inFight: false,
  inMatch: false,
  inChallenge: false,
  creatures: 3,
  energy: 100,
  leftOfDailyCap: null,
  ...extra,
});

describe("a player's own day (D-78)", () => {
  test("a moment counts as today from the player's last reset until their next one", () => {
    const now = manila("2026-12-27T12:00");
    expect(isToday(manila("2026-12-27T03:00"), earlyBird, now)).toBe(true);
    expect(isToday(manila("2026-12-27T02:59"), earlyBird, now)).toBe(false);
    expect(isBeforeToday(manila("2026-12-27T02:59"), earlyBird, now)).toBe(true);
    expect(isBeforeToday(manila("2026-12-27T03:00"), earlyBird, now)).toBe(false);
    expect(isBeforeToday(now, earlyBird, now)).toBe(false);
  });

  test("after midnight and before the reset it is still the day that started the evening before", () => {
    const now = manila("2026-12-28T01:00");
    expect(isToday(manila("2026-12-27T23:00"), earlyBird, now)).toBe(true);
    expect(isToday(manila("2026-12-27T04:00"), earlyBird, now)).toBe(true);
  });

  test("the same moment is today for one player and an earlier day for another", () => {
    const now = manila("2026-12-27T22:00");
    const lunch = manila("2026-12-27T12:00");
    expect(isToday(lunch, earlyBird, now)).toBe(true);
    expect(isToday(lunch, nightOwl, now)).toBe(false);
    expect(isBeforeToday(lunch, nightOwl, now)).toBe(true);
  });
});

describe("what a player has wagered today (2.2, 2.4)", () => {
  test("nothing held is nothing wagered", () => {
    expect(wageredToday([], earlyBird, manila("2026-12-27T12:00"))).toBe(0);
  });

  test("every wager held since the player's last reset is added up, and a wager of zero adds nothing", () => {
    const wagers = [held(20, "2026-12-27T09:00"), held(0, "2026-12-27T10:00"), held(15, "2026-12-27T11:00")];
    expect(wageredToday(wagers, earlyBird, manila("2026-12-27T12:00"))).toBe(35);
  });

  test("a wager held before the player's last reset does not count: a new day starts at zero", () => {
    const wagers = [held(20, "2026-12-27T02:59"), held(15, "2026-12-27T03:00")];
    expect(wageredToday(wagers, earlyBird, manila("2026-12-27T12:00"))).toBe(15);
    // The next morning, after the reset, neither counts.
    expect(wageredToday(wagers, earlyBird, manila("2026-12-28T03:00"))).toBe(0);
    // One minute before that reset it is still the same day: the wager held at 03:00 counts, the one before it does not.
    expect(wageredToday(wagers, earlyBird, manila("2026-12-28T02:59"))).toBe(15);
  });

  test("the same wagers are counted in each player's own day", () => {
    const wagers = [held(20, "2026-12-27T12:00"), held(10, "2026-12-27T21:30")];
    const now = manila("2026-12-27T22:00");
    expect(wageredToday(wagers, earlyBird, now)).toBe(30);
    expect(wageredToday(wagers, nightOwl, now)).toBe(10);
  });

  test("a wager that is not a whole number from zero up is a mistake in the saved data", () => {
    const now = manila("2026-12-27T12:00");
    expect(() => wageredToday([held(-1, "2026-12-27T09:00")], earlyBird, now)).toThrow("whole number");
    expect(() => wageredToday([held(2.5, "2026-12-27T09:00")], earlyBird, now)).toThrow("whole number");
  });
});

describe("what a player has left of the daily cap (2.2)", () => {
  test("it is the cap less what they have wagered today", () => {
    expect(leftOfDailyCap(0, settings)).toBe(50);
    expect(leftOfDailyCap(35, settings)).toBe(15);
    expect(leftOfDailyCap(50, settings)).toBe(0);
  });

  test("it is never below zero, even if the cap was lowered after they wagered", () => {
    expect(leftOfDailyCap(60, settings)).toBe(0);
    expect(leftOfDailyCap(1, { perDayCap: 0 })).toBe(0);
  });

  test("with no daily cap there is no limit to count", () => {
    expect(leftOfDailyCap(0, noCaps)).toBeNull();
    expect(leftOfDailyCap(1000, noCaps)).toBeNull();
  });

  test("amounts that make no sense are refused", () => {
    expect(() => leftOfDailyCap(-1, settings)).toThrow("whole number");
    expect(() => leftOfDailyCap(1.5, settings)).toThrow("whole number");
    expect(() => leftOfDailyCap(0, { perDayCap: -1 })).toThrow("per-day wager cap");
    expect(() => leftOfDailyCap(0, { perDayCap: 2.5 })).toThrow("per-day wager cap");
  });
});

describe("the two caps together, as every wager is checked (2.2)", () => {
  const now = manila("2026-12-27T12:00");
  /** A player as the wager check reads them, having had these wagers held. */
  const after = (id: string, wagers: HeldWager[], whose: OwnDay = earlyBird) =>
    contender(id, { leftOfDailyCap: leftOfDailyCap(wageredToday(wagers, whose, now), settings) });

  test("a wager up to the per-match cap is fine, and one more is refused", () => {
    const you = after("you", []);
    const they = after("they", []);
    expect(wagerRefusal(30, you, they, settings)).toBeNull();
    expect(wagerRefusal(31, you, they, settings)).toBe("wagerAbovePerMatchCap");
  });

  test("a wager is refused once it would take either player past the daily cap", () => {
    const fresh = after("fresh", []);
    const spent = after("spent", [held(30, "2026-12-27T09:00")]);
    // 30 of 50 are used: 20 more is fine, 21 is not, for whichever of the two it is.
    expect(wagerRefusal(20, spent, fresh, settings)).toBeNull();
    expect(wagerRefusal(21, spent, fresh, settings)).toBe("wagerAboveYourDailyCap");
    expect(wagerRefusal(21, fresh, spent, settings)).toBe("wagerAboveTheirDailyCap");
    expect(highestWager(fresh, spent, settings)).toBe(20);
  });

  test("a player who has wagered the whole daily cap can still play for zero", () => {
    const done = after("done", [held(30, "2026-12-27T09:00"), held(20, "2026-12-27T10:00")]);
    const fresh = after("fresh", []);
    expect(done.leftOfDailyCap).toBe(0);
    expect(wagerRefusal(0, done, fresh, settings)).toBeNull();
    expect(wagerRefusal(1, done, fresh, settings)).toBe("wagerAboveYourDailyCap");
    expect(highestWager(done, fresh, settings)).toBe(0);
  });

  test("a wager of zero is never capped, even with both caps at zero", () => {
    const none = { ...settings, perMatchCap: 0, perDayCap: 0 };
    const you = contender("you", { leftOfDailyCap: leftOfDailyCap(0, none) });
    const they = contender("they", { leftOfDailyCap: leftOfDailyCap(0, none) });
    expect(wagerRefusal(0, you, they, none)).toBeNull();
    expect(wagerRefusal(1, you, they, none)).toBe("wagerAbovePerMatchCap");
  });

  test("yesterday's wagers leave today's cap whole", () => {
    const you = after("you", [held(30, "2026-12-26T20:00"), held(20, "2026-12-27T02:00")]);
    expect(you.leftOfDailyCap).toBe(50);
  });

  test("two players who had the same wager held are each counted in their own day", () => {
    // Held at 02:00. For the early bird that was yesterday. For the night owl, whose day began at 21:00, it is today.
    const wagers = [held(30, "2026-12-27T02:00")];
    expect(after("early", wagers, earlyBird).leftOfDailyCap).toBe(50);
    expect(after("owl", wagers, nightOwl).leftOfDailyCap).toBe(20);
  });
});
