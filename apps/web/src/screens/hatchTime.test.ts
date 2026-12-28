import { expect, test } from "vitest";
import { durationWords, hasHatched, HATCHED, hatchWords, HOUR_MS, shortDuration } from "./hatchTime";

const MINUTE = 60 * 1000;
const NOW = 1_800_000_000_000;
const left = (milliseconds: number) => hatchWords(NOW + milliseconds, NOW);

test("an egg more than a day away says days, hours and minutes", () => {
  expect(left(2 * 24 * HOUR_MS + 3 * HOUR_MS + 20 * MINUTE)).toBe("Hatches in 2 days 3 hours 20 minutes");
  expect(left(24 * HOUR_MS)).toBe("Hatches in 1 day");
  expect(left(72 * HOUR_MS)).toBe("Hatches in 3 days");
  expect(left(25 * HOUR_MS)).toBe("Hatches in 1 day 1 hour");
});

test("an egg hours away says hours and minutes", () => {
  expect(left(5 * HOUR_MS + 20 * MINUTE)).toBe("Hatches in 5 hours 20 minutes");
  expect(left(HOUR_MS)).toBe("Hatches in 1 hour");
  expect(left(HOUR_MS + MINUTE)).toBe("Hatches in 1 hour 1 minute");
});

test("an egg minutes away says minutes, rounded up so it never says none", () => {
  expect(left(12 * MINUTE)).toBe("Hatches in 12 minutes");
  expect(left(MINUTE)).toBe("Hatches in 1 minute");
  expect(left(MINUTE + 1000)).toBe("Hatches in 2 minutes");
  expect(left(1000)).toBe("Hatches in 1 minute");
  // A moment after breeding starts, a one-day egg still reads as one day.
  expect(left(24 * HOUR_MS - 5)).toBe("Hatches in 1 day");
});

test("an egg whose time is now has hatched", () => {
  expect(left(0)).toBe(HATCHED);
  expect(hasHatched(NOW, NOW)).toBe(true);
  expect(hasHatched(NOW + 1, NOW)).toBe(false);
});

test("an egg whose time is in the past has hatched, however long ago", () => {
  expect(left(-1)).toBe(HATCHED);
  expect(left(-3 * 24 * HOUR_MS)).toBe(HATCHED);
  expect(hasHatched(NOW - HOUR_MS, NOW)).toBe(true);
});

test("a hatch time in hours is worded the same way, also when it is not a whole number of hours", () => {
  expect(durationWords(24 * HOUR_MS)).toBe("1 day");
  expect(durationWords(38.4 * HOUR_MS)).toBe("1 day 14 hours 24 minutes");
  expect(durationWords(0)).toBe("0 minutes");
});

test("with little room it says the two biggest parts, and never a shorter time than it is", () => {
  expect(shortDuration(28 * HOUR_MS + 48 * MINUTE)).toBe("1 d 5 h");
  expect(shortDuration(47 * HOUR_MS + 30 * MINUTE)).toBe("2 d");
  expect(shortDuration(24 * HOUR_MS)).toBe("1 d");
  expect(shortDuration(5 * HOUR_MS + 20 * MINUTE)).toBe("5 h 20 m");
  expect(shortDuration(HOUR_MS)).toBe("1 h");
  expect(shortDuration(1000)).toBe("1 m");
  expect(shortDuration(-1000)).toBe("0 m");
});
