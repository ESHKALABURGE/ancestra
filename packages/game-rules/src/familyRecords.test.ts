import { expect, test } from "vitest";
import { holdersOf, kmNamed, longestRow, mostInAMonth } from "./familyRecords.ts";

test("the longest row of days, over the end of a month and a year, in any order and with days that are there twice", () => {
  expect(longestRow([])).toBe(0);
  expect(longestRow(["2027-01-01", "2026-12-30", "2026-12-31", "2026-12-31", "2027-01-03"])).toBe(3);
  expect(longestRow(["2028-03-01", "2028-02-28", "2028-02-29"])).toBe(3);
});

test("the most days in one month, never of two together", () => {
  expect(mostInAMonth([])).toBe(0);
  expect(mostInAMonth(["2026-11-29", "2026-11-30", "2026-12-01", "2026-12-02", "2026-12-02", "2026-12-03"])).toBe(3);
});

test("only a task that names a distance has kilometres", () => {
  expect(["Ran 5 km", "Ran a race of 21 km or more", "Hill runs or intervals, 30 minutes", "Walked 10,000 steps"].map(kmNamed)).toEqual([5, 21, null, null]);
});

test("the most holds a record, a tie is shared, and nobody holds what everybody starts with", () => {
  const levels = new Map([["tala", 1], ["luis", 4], ["mira", 4]]);
  expect(holdersOf(levels, { least: 2 })).toEqual({ value: 4, holders: ["luis", "mira"] });
  expect(holdersOf(new Map([["tala", 1], ["luis", 1]]), { least: 2 })).toBeNull();
  expect(holdersOf(new Map())).toBeNull();
  expect(holdersOf(new Map([["tala", 900], ["luis", 500]]), { lowest: true })).toEqual({ value: 500, holders: ["luis"] });
});
