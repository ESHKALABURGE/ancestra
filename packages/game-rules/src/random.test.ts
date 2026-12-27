import { describe, expect, test } from "vitest";
import { randomIndex, seededRandom, shuffled } from "./random";

describe("seeded random source", () => {
  test("the same seed gives the same numbers", () => {
    const a = seededRandom(7);
    const b = seededRandom(7);
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
  });

  test("different seeds give different numbers", () => {
    expect(seededRandom(1)()).not.toBe(seededRandom(2)());
  });

  test("every number is from 0 up to, but not including, 1", () => {
    const random = seededRandom(99);
    for (let i = 0; i < 1000; i += 1) {
      const n = random();
      expect(n).toBeGreaterThanOrEqual(0);
      expect(n).toBeLessThan(1);
    }
  });

  test("randomIndex stays inside the range, even at the very top", () => {
    expect(randomIndex(() => 0, 5)).toBe(0);
    expect(randomIndex(() => 0.999999999, 5)).toBe(4);
    expect(randomIndex(() => 1, 5)).toBe(4);
  });

  test("shuffled keeps every item and leaves the original alone", () => {
    const original = ["a", "b", "c", "d", "e"];
    const result = shuffled(original, seededRandom(3));
    expect([...result].sort()).toEqual(original);
    expect(original).toEqual(["a", "b", "c", "d", "e"]);
  });
});
