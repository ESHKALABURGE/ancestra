import { expect, test } from "vitest";
import { gameDay, nextReset } from "./day.ts";

const manila = (time: string) => Date.parse(`2026-12-27T${time}:00+08:00`);

test("a player's day turns over at their own reset time, not at midnight", () => {
  expect(gameDay(manila("02:59"), "Asia/Manila", "03:00")).toBe("2026-12-26");
  expect(gameDay(manila("03:00"), "Asia/Manila", "03:00")).toBe("2026-12-27");
  expect(gameDay(manila("00:00"), "Asia/Manila", "00:00")).toBe("2026-12-27");
});

test("the same moment can be a different day for players in different places", () => {
  expect(gameDay(manila("03:00"), "America/Los_Angeles", "03:00")).toBe("2026-12-26");
});

/** The next reset of somebody who is on the day it is for them now. */
const next = (now: number, zone: string, reset: string) => nextReset(now, zone, reset, gameDay(now, zone, reset));
const iso = (moment: number) => new Date(moment).toISOString();

test("the next reset is today's when it is still to come, and tomorrow's otherwise", () => {
  expect(next(manila("02:59"), "Asia/Manila", "03:00")).toBe(manila("03:00"));
  expect(next(manila("03:00"), "Asia/Manila", "03:00")).toBe(manila("03:00") + 24 * 3_600_000);
  expect(next(manila("23:59") + 59_999, "Asia/Manila", "00:00")).toBe(manila("00:00") + 24 * 3_600_000);
  // Half an hour off the hour, and a reset at an odd minute.
  expect(iso(next(Date.parse("2026-12-27T00:00:00Z"), "Asia/Kolkata", "07:41"))).toBe("2026-12-27T02:11:00.000Z");
});

test("a night when the clocks change does not move it by an hour", () => {
  // New York: 2:00 becomes 3:00 on 14 March 2027, and 2:00 becomes 1:00 on 7 November 2027.
  expect(iso(next(Date.parse("2027-03-13T23:00:00Z"), "America/New_York", "04:00"))).toBe("2027-03-14T08:00:00.000Z");
  expect(iso(next(Date.parse("2027-11-06T23:00:00Z"), "America/New_York", "04:00"))).toBe("2027-11-07T09:00:00.000Z");
  // A reset time that does not exist that night: the day begins as the clocks jump over it.
  expect(iso(next(Date.parse("2027-03-13T23:00:00Z"), "America/New_York", "02:37"))).toBe("2027-03-14T07:00:00.000Z");
  // One that comes twice: the first counts, because a day never goes back.
  expect(iso(next(Date.parse("2027-11-06T23:00:00Z"), "America/New_York", "01:30"))).toBe("2027-11-07T05:30:00.000Z");
});

test("it is always the very minute the day turns, all through a year", () => {
  for (const [zone, reset] of [["Asia/Manila", "03:00"], ["Europe/London", "01:15"], ["America/Los_Angeles", "23:50"], ["Australia/Lord_Howe", "02:10"]]) {
    for (let now = Date.parse("2027-01-01T05:43:21Z"); now < Date.parse("2028-01-01T00:00:00Z"); now += 31 * 3_600_000) {
      const day = gameDay(now, zone, reset);
      const moment = nextReset(now, zone, reset, day);
      expect(moment).toBeGreaterThan(now);
      expect(moment - now).toBeLessThanOrEqual(25 * 3_600_000);
      expect(gameDay(moment, zone, reset) > day).toBe(true);
      expect(gameDay(moment - 1, zone, reset) > day).toBe(false);
    }
  }
});

test("after a correction that keeps the player on a later day, it is the reset that ends that day", () => {
  expect(nextReset(manila("02:00"), "Asia/Manila", "03:00", "2026-12-27")).toBe(manila("03:00") + 24 * 3_600_000);
});
