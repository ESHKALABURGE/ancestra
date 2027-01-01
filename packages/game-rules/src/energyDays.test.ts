import { expect, test } from "vitest";
import { daysWithout, endsWith, energyOn, startAfter, type EnergyDay } from "./energyDays.ts";

const day = (start: number, earned: number, spent: number): EnergyDay => ({ start, earned, spent });
/** What the player has on the last of these days, after a task of the first one that paid `amount` is removed. */
const left = (amount: number, ...days: EnergyDay[]) => energyOn(daysWithout(amount, days).at(-1)!);

test("energy lasts one more day, and then it is gone", () => {
  expect(startAfter(day(0, 100, 30))).toBe(70);
  expect(endsWith(day(70, 0, 0))).toBe(70);
  expect(startAfter(day(70, 0, 0))).toBe(0);
});

test("yesterday's is spent first", () => {
  const today = day(70, 50, 40);
  expect([energyOn(today), endsWith(today), startAfter(today)]).toEqual([80, 30, 50]);
  // All of yesterday's and some of today's.
  expect([endsWith(day(70, 50, 90)), startAfter(day(70, 50, 90))]).toEqual([0, 30]);
});

test("what is owed never ends with a day", () => {
  expect(startAfter(day(0, 20, 50))).toBe(-30);
  expect(startAfter(day(-30, 0, 0))).toBe(-30);
  expect(startAfter(day(-30, 50, 0))).toBe(20);
});

test("a wager that comes back is as old as it was", () => {
  // 100 of yesterday's is held and comes back doubled: all of it ends today.
  expect(endsWith(day(100 + 200, 0, 100))).toBe(200);
  // 100 of today's is held: the player's own half is still today's.
  expect(startAfter(day(0 + 200, 100, 100))).toBe(100);
});

test("removing a task takes back what it paid, also what came over to the next day", () => {
  expect(left(20, day(0, 60, 30))).toBe(10);
  expect(left(20, day(0, 20, 20))).toBe(-20);
  // 20 of yesterday came over and was spent today, so it is owed.
  expect(left(20, day(0, 20, 0), day(20, 0, 20))).toBe(-20);
  // It was still there, so nothing is owed.
  expect(left(20, day(0, 20, 0), day(20, 5, 0))).toBe(5);
});

test("removing a task whose energy ended unused costs nothing", () => {
  expect(left(20, day(0, 20, 0), day(20, 0, 0), day(0, 30, 0))).toBe(30);
});

test("two tasks of one day never cost more than was spent", () => {
  const [after] = daysWithout(20, [day(0, 40, 30)]);
  expect(energyOn(after!)).toBe(-10);
  expect(left(20, after!)).toBe(-30);
});

test("removing the task that paid off a debt brings the debt back", () => {
  expect(left(20, day(-20, 20, 0), day(0, 0, 0))).toBe(-20);
});

test("what was won on a later day stays won", () => {
  expect(left(20, day(0, 20, 0), day(20 + 50, 0, 0))).toBe(50);
});
