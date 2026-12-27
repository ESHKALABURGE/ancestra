import { describe, expect, test } from "vitest";
import { mutationChance, STARTING_INHERITANCE_SETTINGS, type Genes, type Parent } from "./inheritance";
import {
  breedRefusal,
  breedsLeft,
  freeNests,
  hatchHours,
  mutationWord,
  type BreederState,
  type BreedingCandidate,
  type BreedingSettings,
} from "./limits";

// The numbers from breeding-ex.md section 3, with made-up rarity levels and word lines for the tests.
const settings: BreedingSettings = {
  breedsPerCreature: 5,
  nests: 5,
  hatchHoursCommonest: 24,
  hatchHoursRarest: 72,
  rarestLevel: 3,
  mutationMediumFrom: 0.05,
  mutationHighFrom: 0.09,
};
const creature = (id: string, extra: Partial<BreedingCandidate> = {}): BreedingCandidate => ({
  id,
  breedCount: 0,
  released: false,
  ...extra,
});
const player = (extra: Partial<BreederState> = {}): BreederState => ({ eggsInNests: 0, energy: 100, energyCost: 30, ...extra });

describe("a creature can breed five times (breeding-ex.md 3.1)", () => {
  test("the breeds left count down from five to none", () => {
    expect([0, 1, 2, 3, 4, 5].map((count) => breedsLeft(count, settings))).toEqual([5, 4, 3, 2, 1, 0]);
  });

  test("a count above the limit, after the limit was lowered, still leaves none", () => {
    expect(breedsLeft(5, { ...settings, breedsPerCreature: 3 })).toBe(0);
  });

  test("a creature on its fifth breed may be a parent, and after it may not", () => {
    expect(breedRefusal(creature("a", { breedCount: 4 }), creature("b"), player(), settings)).toBeNull();
    expect(breedRefusal(creature("a", { breedCount: 5 }), creature("b"), player(), settings)).toBe("noBreedsLeft");
    expect(breedRefusal(creature("a"), creature("b", { breedCount: 5 }), player(), settings)).toBe("noBreedsLeft");
  });
});

describe("five nests (3.3)", () => {
  test("the free nests count down from five to none", () => {
    expect([0, 1, 4, 5, 6].map((eggs) => freeNests(eggs, settings))).toEqual([5, 4, 1, 0, 0]);
  });

  test("the fifth nest can be filled and there is no sixth", () => {
    expect(breedRefusal(creature("a"), creature("b"), player({ eggsInNests: 4 }), settings)).toBeNull();
    expect(breedRefusal(creature("a"), creature("b"), player({ eggsInNests: 5 }), settings)).toBe("noFreeNest");
  });
});

describe("what else stops a breed", () => {
  test("a creature cannot breed with itself", () => {
    expect(breedRefusal(creature("a"), creature("a"), player(), settings)).toBe("sameCreature");
  });

  test("a released creature cannot breed (3.6)", () => {
    expect(breedRefusal(creature("a", { released: true }), creature("b"), player(), settings)).toBe("released");
    expect(breedRefusal(creature("a"), creature("b", { released: true }), player(), settings)).toBe("released");
  });

  test("the player must have the whole price (3.5)", () => {
    expect(breedRefusal(creature("a"), creature("b"), player({ energy: 30 }), settings)).toBeNull();
    expect(breedRefusal(creature("a"), creature("b"), player({ energy: 29 }), settings)).toBe("cannotPay");
    expect(breedRefusal(creature("a"), creature("b"), player({ energy: -10 }), settings)).toBe("cannotPay");
  });

  test("when several reasons apply, the creatures come before the nests, and the nests before the price", () => {
    const spent = creature("a", { breedCount: 5, released: true });
    const broke = player({ eggsInNests: 5, energy: 0 });
    expect(breedRefusal(spent, spent, broke, settings)).toBe("sameCreature");
    expect(breedRefusal(spent, creature("b"), broke, settings)).toBe("released");
    expect(breedRefusal(creature("a", { breedCount: 5 }), creature("b"), broke, settings)).toBe("noBreedsLeft");
    expect(breedRefusal(creature("a"), creature("b"), broke, settings)).toBe("noFreeNest");
  });
});

describe("the hatch timer: one to three days (3.4)", () => {
  const ten = (level: number) => Array.from({ length: 10 }, () => level);

  test("all ten genes of the commonest level take 24 hours, and all of the rarest take 72", () => {
    expect(hatchHours(ten(1), settings)).toBe(24);
    expect(hatchHours(ten(3), settings)).toBe(72);
  });

  test("in between it is in proportion", () => {
    expect(hatchHours(ten(2), settings)).toBe(48);
    expect(hatchHours([...ten(1).slice(5), ...ten(3).slice(5)], settings)).toBe(48);
    expect(hatchHours([3, ...ten(1).slice(1)], settings)).toBeCloseTo(24 + 48 / 10);
  });

  test("until the rarity levels exist every egg takes 24 hours", () => {
    expect(hatchHours(ten(1), { ...settings, rarestLevel: null })).toBe(24);
    expect(hatchHours(ten(7), { ...settings, rarestLevel: null })).toBe(24);
    expect(hatchHours(ten(1), { ...settings, rarestLevel: 1 })).toBe(24);
  });

  test("a level the game does not have is refused", () => {
    expect(() => hatchHours([4, ...ten(1).slice(1)], settings)).toThrow("from 1 to 3");
    expect(() => hatchHours([0, ...ten(1).slice(1)], settings)).toThrow("from 1 to 3");
  });
});

describe("one word for the mutation chance (3.2)", () => {
  test("the word follows the two lines", () => {
    expect(mutationWord(0, settings)).toBe("Low");
    expect(mutationWord(0.049, settings)).toBe("Low");
    expect(mutationWord(0.05, settings)).toBe("Medium");
    expect(mutationWord(0.089, settings)).toBe("Medium");
    expect(mutationWord(0.09, settings)).toBe("High");
    expect(mutationWord(1, settings)).toBe("High");
  });

  test("a chance that was added up to exactly a line still reaches it", () => {
    // 0.1 + 0.2 is a hair above 0.3 on a computer, and 0.3 - 0.1 a hair below 0.2.
    expect(mutationWord(0.3 - 0.1, { ...settings, mutationMediumFrom: 0.2, mutationHighFrom: 0.9 })).toBe("Medium");
  });

  test("pure parents that have never bred read Low, and the word rises with mixing and with past breeds", () => {
    const genes = {} as Genes;
    const parent = (purity: number, breedCount: number): Parent => ({ genes, purity, breedCount });
    const word = (first: Parent, second: Parent) =>
      mutationWord(mutationChance(first, second, STARTING_INHERITANCE_SETTINGS), settings);

    expect(word(parent(5, 0), parent(5, 0))).toBe("Low");
    expect(word(parent(5, 4), parent(5, 4))).toBe("Medium");
    expect(word(parent(0, 0), parent(0, 0))).toBe("High");
  });
});

describe("settings that make no sense are refused", () => {
  test("each one says what is wrong", () => {
    expect(() => breedsLeft(0, { ...settings, breedsPerCreature: 0 })).toThrow("breed limit");
    expect(() => freeNests(0, { ...settings, nests: 2.5 })).toThrow("nests");
    expect(() => hatchHours([], { ...settings, hatchHoursRarest: 12 })).toThrow("hatch times");
    expect(() => hatchHours([], { ...settings, rarestLevel: 0 })).toThrow("rarest level");
    expect(() => mutationWord(0, { ...settings, mutationHighFrom: 0.01 })).toThrow("Medium");
    expect(() => breedsLeft(-1, settings)).toThrow("below zero");
    expect(() => breedRefusal(creature("a"), creature("b"), player({ energyCost: -1 }), settings)).toThrow("energy cost");
  });
});
