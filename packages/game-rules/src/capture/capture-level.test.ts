import { describe, expect, test } from "vitest";
import { BODY_PARTS, type Creature } from "../../../contracts/src/index.ts";
import { PLACEHOLDER_CLASSES } from "../placeholders/placeholder-classes";
import { captureChance, STARTING_CAPTURE_SETTINGS } from "./capture";
import {
  CAPTURE_LEVELS,
  captureLevel,
  captureLevelFor,
  rarePartCount,
  STARTING_CAPTURE_LEVEL_SETTINGS as settings,
  type PartSkills,
} from "./capture-level";

// The classes and skills here are made up. The rule is Jason's (#47), still in review when this was written.
const skills = PLACEHOLDER_CLASSES.flatMap((creatureClass) => creatureClass.skills);
// The three made-up rare skills, each on a different part.
const RARE = { arms: "placeholder-red-arms-4", eyes: "placeholder-blue-eyes-3", tail: "placeholder-green-tail-3" } as const;

/** Five red parts that are not rare, with some swapped for a rare one. */
function genes(...rareParts: (keyof typeof RARE)[]): PartSkills {
  const plain = Object.fromEntries(BODY_PARTS.map((part) => [part, { skillId: `placeholder-red-${part}-1` }]));
  const swapped = Object.fromEntries(rareParts.map((part) => [part, { skillId: RARE[part] }]));
  return { ...plain, ...swapped } as PartSkills;
}

describe("how many parts are rare", () => {
  test("counts the parts that carry a rare skill", () => {
    expect(rarePartCount(genes(), skills)).toBe(0);
    expect(rarePartCount(genes("arms"), skills)).toBe(1);
    expect(rarePartCount(genes("arms", "tail"), skills)).toBe(2);
    expect(rarePartCount(genes("arms", "eyes", "tail"), skills)).toBe(3);
  });

  test("EX does not count: only the skill on each part is read", () => {
    // A whole creature's genes fit as they are.
    const withEx = Object.fromEntries(
      BODY_PARTS.map((part) => [part, { skillId: `placeholder-red-${part}-1`, ex: true, exPoints: 100 }]),
    ) as Creature["genes"];
    expect(rarePartCount(withEx, skills)).toBe(0);
    expect(captureLevel(withEx, skills, settings)).toBe("easy");
  });

  test("a part with a skill the game does not know cannot be counted", () => {
    const unknown = { ...genes(), tail: { skillId: "a-skill-taken-out-of-the-game" } };
    expect(() => rarePartCount(unknown, skills)).toThrow("There is no skill called a-skill-taken-out-of-the-game.");
  });
});

describe("from rare parts to a capture level (creatures.md 5)", () => {
  test("none is Easy, 1 is Normal, 2 is Hard, and 3 or more is Very hard", () => {
    expect([0, 1, 2, 3, 4, 5].map((rareParts) => captureLevelFor(rareParts, settings))).toEqual([
      "easy",
      "normal",
      "hard",
      "veryHard",
      "veryHard",
      "veryHard",
    ]);
  });

  test("two rare parts make a creature Hard, whatever its other three parts are", () => {
    expect(captureLevel(genes("arms", "tail"), skills, settings)).toBe("hard");
    const otherParts = { ...genes("arms", "tail"), crown: { skillId: "placeholder-blue-crown-2" } };
    expect(captureLevel(otherParts, skills, settings)).toBe("hard");
  });

  test("a creature of any class or none is counted the same way", () => {
    // Three rare parts from three classes: a creature of no class.
    expect(captureLevel(genes("arms", "eyes", "tail"), skills, settings)).toBe("veryHard");
  });

  test("the levels for each number of rare parts are settings", () => {
    const changed = { levelByRareParts: ["easy", "hard"] as const };
    expect([0, 1, 5].map((rareParts) => captureLevelFor(rareParts, changed))).toEqual(["easy", "hard", "hard"]);
  });

  test("the number of rare parts must be a whole number from 0 to 5", () => {
    for (const wrong of [-1, 6, 1.5, Number.NaN]) {
      expect(() => captureLevelFor(wrong, settings)).toThrow("from 0 to 5 rare parts");
    }
  });

  test("settings that make more rare parts easier, or name no level, are refused", () => {
    expect(() => captureLevelFor(0, { levelByRareParts: [] })).toThrow("must name a level");
    expect(() => captureLevelFor(0, { levelByRareParts: ["hard", "easy"] })).toThrow("never have an easier capture level");
    expect(() => captureLevelFor(0, { levelByRareParts: ["simple" as "easy"] })).toThrow("one of the named levels");
  });
});

describe("the levels and the capture chances fit together (capture.md 2)", () => {
  test("every level has a base chance, and there is no base chance for a level that does not exist", () => {
    expect(Object.keys(STARTING_CAPTURE_SETTINGS.baseChance).sort()).toEqual([...CAPTURE_LEVELS].sort());
  });

  test("a harder level is never more likely to be captured", () => {
    const chances = CAPTURE_LEVELS.map((difficulty) =>
      captureChance({ difficulty, modifier: 0, boosts: 0 }, STARTING_CAPTURE_SETTINGS),
    );
    expect(chances).toEqual([...chances].sort((a, b) => b - a));
  });
});
