import { expect, test } from "vitest";
import { levelFromXp, totalLevel, xpToNext } from "./levels.ts";

test("the curve matches Jasper's milestone table (D-60)", () => {
  const total = (level: number) => Array.from({ length: level - 1 }, (_, i) => xpToNext(i + 1)).reduce((a, b) => a + b, 0);
  expect([2, 5, 10, 15, 20, 30, 40, 50, 60, 75, 90, 99].map(total)).toEqual([
    45, 225, 700, 1465, 2565, 5785, 10565, 17355, 26725, 47055, 77365, 101665,
  ]);
});

test("XP becomes a level, from 1 up to 99", () => {
  expect([0, 44, 45, 9_999_999].map((xp) => levelFromXp(xp).level)).toEqual([1, 1, 2, 99]);
});

test("a new player starts at one level per skill", () => {
  expect(totalLevel([], 5)).toBe(5);
  expect(totalLevel([45, 225], 5)).toBe(2 + 5 + 3);
});
