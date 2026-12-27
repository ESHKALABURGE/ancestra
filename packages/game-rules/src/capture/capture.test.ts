import { describe, expect, test } from "vitest";
import { seededRandom } from "../random";
import {
  captureChance,
  captureHint,
  hintFor,
  MOST_BOOSTS,
  rollCapture,
  STARTING_CAPTURE_SETTINGS as settings,
  type CaptureAttempt,
} from "./capture";

// The difficulty levels here are made up. The real ones are Jason's (#47).
const attempt = (difficulty: string, boosts = 0, modifier = 0): CaptureAttempt => ({ difficulty, modifier, boosts });

describe("from difficulty to a chance (capture.md 2)", () => {
  test("each difficulty level has its own base chance", () => {
    expect(captureChance(attempt("easy"), settings)).toBe(0.6);
    expect(captureChance(attempt("normal"), settings)).toBe(0.4);
    expect(captureChance(attempt("hard"), settings)).toBe(0.25);
    expect(captureChance(attempt("veryHard"), settings)).toBe(0.1);
  });

  test("the base chances are settings", () => {
    const changed = { ...settings, baseChance: { ...settings.baseChance, hard: 0.3 } };
    expect(captureChance(attempt("hard"), changed)).toBe(0.3);
  });

  test("the encounter table's capture modifier raises or lowers the chance", () => {
    expect(captureChance(attempt("hard", 0, 0.2), settings)).toBeCloseTo(0.45);
    expect(captureChance(attempt("hard", 0, -0.1), settings)).toBeCloseTo(0.15);
    expect(captureChance(attempt("hard", 0, 0), settings)).toBe(0.25);
  });

  test("the modifier cannot lift a chance above the ceiling, or push it below zero", () => {
    expect(captureChance(attempt("easy", 0, 0.8), settings)).toBe(settings.ceiling);
    expect(captureChance(attempt("veryHard", 0, -0.8), settings)).toBe(0);
  });
});

describe("the energy gamble (capture.md 3)", () => {
  test("the worked example: a hard creature goes from 25% to 41%, then 53%, then 62%", () => {
    expect(captureChance(attempt("hard", 1), settings)).toBeCloseTo(0.4125);
    expect(captureChance(attempt("hard", 2), settings)).toBeCloseTo(0.534375);
    expect(captureChance(attempt("hard", 3), settings)).toBeCloseTo(0.62578125);
  });

  test("every boost raises the chance, and each one adds less than the last", () => {
    for (const difficulty of Object.keys(settings.baseChance)) {
      const steps = [0, 1, 2, 3].map((boosts) => captureChance(attempt(difficulty, boosts), settings));
      const gains = [steps[1] - steps[0], steps[2] - steps[1], steps[3] - steps[2]];
      expect(gains[0]).toBeGreaterThan(0);
      expect(gains[1]).toBeGreaterThan(0);
      expect(gains[2]).toBeGreaterThan(0);
      expect(gains[1]).toBeLessThan(gains[0]);
      expect(gains[2]).toBeLessThan(gains[1]);
    }
  });

  test("a player may add up to three boosts and no more", () => {
    expect(MOST_BOOSTS).toBe(3);
    expect(() => captureChance(attempt("hard", 4), settings)).toThrow("0 to 3");
    expect(() => captureChance(attempt("hard", -1), settings)).toThrow("0 to 3");
    expect(() => captureChance(attempt("hard", 1.5), settings)).toThrow("0 to 3");
  });

  test("no amount of energy makes a capture certain: the chance never passes the ceiling", () => {
    for (const difficulty of Object.keys(settings.baseChance)) {
      for (const modifier of [-0.5, 0, 0.2, 0.5, 5]) {
        for (let boosts = 0; boosts <= MOST_BOOSTS; boosts += 1) {
          const chance = captureChance(attempt(difficulty, boosts, modifier), settings);
          expect(chance).toBeLessThanOrEqual(settings.ceiling);
          expect(chance).toBeLessThan(1);
        }
      }
    }
  });

  test("a chance already at the ceiling is not moved by a boost", () => {
    expect(captureChance(attempt("easy", 3, 0.8), settings)).toBe(settings.ceiling);
  });

  test("the ceiling and the share of the gap a boost closes are settings", () => {
    const changed = { ...settings, ceiling: 0.8, boostGapShare: 0.5 };
    expect(captureChance(attempt("hard", 1), changed)).toBeCloseTo(0.525);
    expect(captureChance(attempt("hard", 2), changed)).toBeCloseTo(0.6625);
  });
});

describe("the roll (capture.md 1, 2 and 5)", () => {
  test("the capture succeeds if the number drawn is under the chance", () => {
    expect(rollCapture(attempt("hard"), settings, () => 0.2499)).toBe(true);
    expect(rollCapture(attempt("hard"), settings, () => 0.25)).toBe(false);
    expect(rollCapture(attempt("hard"), settings, () => 0.9)).toBe(false);
  });

  test("a chance of zero never succeeds", () => {
    expect(rollCapture(attempt("veryHard", 0, -1), settings, () => 0)).toBe(false);
  });

  test("over many rolls a capture succeeds about as often as its chance", () => {
    for (const [difficulty, boosts, expected] of [["hard", 0, 0.25], ["easy", 0, 0.6], ["hard", 3, 0.626]] as const) {
      let caught = 0;
      const rolls = 20000;
      for (let seed = 0; seed < rolls; seed += 1) {
        if (rollCapture(attempt(difficulty, boosts), settings, seededRandom(seed))) caught += 1;
      }
      expect(caught / rolls).toBeGreaterThan(expected - 0.015);
      expect(caught / rolls).toBeLessThan(expected + 0.015);
    }
  });

  test("even at the ceiling some captures fail", () => {
    let missed = 0;
    for (let seed = 0; seed < 2000; seed += 1) {
      if (!rollCapture(attempt("easy", 3, 1), settings, seededRandom(seed))) missed += 1;
    }
    expect(missed).toBeGreaterThan(100);
  });

  test("the same seed gives the same result, so closing the app cannot change it", () => {
    for (let seed = 0; seed < 50; seed += 1) {
      expect(rollCapture(attempt("normal", 1), settings, seededRandom(seed))).toBe(
        rollCapture(attempt("normal", 1), settings, seededRandom(seed)),
      );
    }
  });
});

describe("what the player is shown (capture.md 4)", () => {
  test("one word from four, by where the chance falls", () => {
    expect(captureHint(0, settings)).toBe("Slim");
    expect(captureHint(0.2499, settings)).toBe("Slim");
    expect(captureHint(0.25, settings)).toBe("Fair");
    expect(captureHint(0.4499, settings)).toBe("Fair");
    expect(captureHint(0.45, settings)).toBe("Good");
    expect(captureHint(0.6499, settings)).toBe("Good");
    expect(captureHint(0.65, settings)).toBe("Strong");
    expect(captureHint(0.9, settings)).toBe("Strong");
  });

  test("the word updates as boosts are added", () => {
    expect([0, 1, 2, 3].map((boosts) => hintFor(attempt("veryHard", boosts), settings))).toEqual([
      "Slim",
      "Fair",
      "Good",
      "Good",
    ]);
    expect([0, 1, 2, 3].map((boosts) => hintFor(attempt("easy", boosts), settings))).toEqual([
      "Good",
      "Strong",
      "Strong",
      "Strong",
    ]);
  });

  test("which chances each word covers is a setting", () => {
    const changed = { ...settings, hintFrom: { fair: 0.1, good: 0.2, strong: 0.3 } };
    expect(captureHint(0.25, changed)).toBe("Good");
  });
});

describe("bad input is refused", () => {
  test("a difficulty level that does not exist", () => {
    expect(() => captureChance(attempt("impossible"), settings)).toThrow("impossible");
  });

  test("a ceiling of 100% or more, which would allow a certain capture", () => {
    expect(() => captureChance(attempt("hard"), { ...settings, ceiling: 1 })).toThrow("ceiling");
  });

  test("settings that make no sense", () => {
    expect(() => captureChance(attempt("hard"), { ...settings, boostGapShare: 2 })).toThrow("share of the gap");
    expect(() => captureChance(attempt("hard"), { ...settings, baseChance: { hard: 1.2 } })).toThrow("base chance");
    expect(() => captureHint(0.5, { ...settings, hintFrom: { fair: 0.5, good: 0.4, strong: 0.9 } })).toThrow("rising");
    expect(() => captureChance(attempt("hard", 0, Number.NaN), settings)).toThrow("modifier");
  });
});
