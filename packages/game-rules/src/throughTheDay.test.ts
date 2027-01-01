import { expect, test } from "vitest";
import { fullAfter } from "./throughTheDay.ts";

const fill = (place: number) => ({ place, full: true });
const empty = (place: number) => ({ place, full: false });

test("a row fills one by one and empties from the end", () => {
  let now = 0;
  for (let place = 1; place <= 8; place += 1) {
    now = fullAfter(now, fill(place), 8)!;
    expect(now).toBe(place);
  }
  expect(fullAfter(8, empty(8), 8)).toBe(7);
  expect(fullAfter(1, empty(1), 8)).toBe(0);
});

test("the same tap twice changes nothing the second time", () => {
  expect(fullAfter(5, fill(5), 8)).toBe(5);
  expect(fullAfter(4, empty(5), 8)).toBe(4);
});

test("a tap never skips one, takes one from the middle or leaves the row", () => {
  expect(fullAfter(3, fill(5), 8)).toBeNull();
  expect(fullAfter(5, empty(3), 8)).toBeNull();
  for (const place of [0, 9, -1, 0.5, NaN, Infinity]) {
    for (const full of [true, false]) expect(fullAfter(8, { place, full }, 8), String(place)).toBeNull();
  }
});
