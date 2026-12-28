import { expect, test } from "vitest";
import { disputedCount, type TickToCount } from "./disputed.ts";

const TODAY = "2026-12-28";
const tick = (more: Partial<TickToCount> = {}): TickToCount => ({ day: TODAY, removed: false, openObjection: false, ...more });
const count = (ticks: TickToCount[]) => disputedCount(ticks, TODAY, 30);

test("the example in honesty.md: 2 of 40 is 5%", () => {
  const ticks = [
    tick({ openObjection: true }),
    tick({ removed: true, openObjection: true }),
    // The one whose objection was withdrawn has none open, like the 37 nobody objected to.
    ...Array.from({ length: 38 }, () => tick()),
  ];
  expect(count(ticks)).toEqual({ percent: 5, disputed: 2, counted: 40 });
});

test("a removed tick counts only when an objection was open", () => {
  expect(count([tick(), tick({ removed: true })])).toEqual({ percent: 0, disputed: 0, counted: 1 });
  expect(count([tick(), tick({ removed: true, openObjection: true })])).toEqual({ percent: 50, disputed: 1, counted: 2 });
});

test("with nothing to count there is no percentage, not 0%", () => {
  const nothing = { percent: null, disputed: 0, counted: 0 };
  expect(count([])).toEqual(nothing);
  expect(count([tick({ removed: true })])).toEqual(nothing);
  expect(count([tick({ day: "2026-11-01", openObjection: true })])).toEqual(nothing);
});

test("30 days are counted, today included", () => {
  expect(count([tick({ day: "2026-11-29" })]).counted).toBe(1);
  expect(count([tick({ day: "2026-11-28" })]).counted).toBe(0);
});

test("it is rounded to the nearest whole number", () => {
  const of = (disputed: number, all: number) =>
    count(Array.from({ length: all }, (_, i) => tick({ openObjection: i < disputed }))).percent;
  expect([of(1, 3), of(2, 3), of(1, 8), of(3, 3)]).toEqual([33, 67, 13, 100]);
});
