import { describe, expect, test } from "vitest";
import { PLACEHOLDER_SKILLS as skills } from "../placeholders/placeholder-classes";
import { seededRandom } from "../random";
import { BODY_PARTS, type BodyPart } from "../../../contracts/src/index.ts";
import {
  breedOffspring,
  mutationChance,
  STARTING_INHERITANCE_SETTINGS as settings,
  type Genes,
  type InheritanceSettings,
  type Parent,
} from "./inheritance";

// Every creature here is built from the placeholder skills. None of it is real content.
const never: InheritanceSettings = { mutationChancePure: 0, mutationChanceMixed: 0, mutationChancePerPastBreed: 0, feedShare: 0.2, rareChancePerFed: 0.02 };
const always: InheritanceSettings = { mutationChancePure: 1, mutationChanceMixed: 1, mutationChancePerPastBreed: 0, feedShare: 0.2, rareChancePerFed: 0.02 };
const skill = (id: string) => skills.find((candidate) => candidate.id === id)!;

/** A creature whose five genes are all skill number `number` of one placeholder class. */
function pure(colour: string, number = 1, extra: Partial<Parent> = {}): Parent {
  const genes = Object.fromEntries(BODY_PARTS.map((part) => [part, `placeholder-${colour}-${part}-${number}`])) as Genes;
  return { genes, purity: 5, breedCount: 0, ...extra };
}
const withGene = (parent: Parent, part: BodyPart, id: string): Parent => ({ ...parent, genes: { ...parent.genes, [part]: id } });

describe("the coin flip (breeding-ex.md 1.1)", () => {
  test("every part comes from one of the two parents", () => {
    const red = pure("red");
    const blue = pure("blue");
    for (let seed = 0; seed < 200; seed += 1) {
      const { genes, flips } = breedOffspring(red, blue, skills, never, seededRandom(seed));
      for (const part of BODY_PARTS) {
        expect(genes[part]).toBe(flips[part] === "first" ? red.genes[part] : blue.genes[part]);
      }
    }
  });

  test("each part is 50/50", () => {
    const fromFirst = Object.fromEntries(BODY_PARTS.map((part) => [part, 0]));
    for (let seed = 0; seed < 4000; seed += 1) {
      const { flips } = breedOffspring(pure("red"), pure("blue"), skills, never, seededRandom(seed));
      for (const part of BODY_PARTS) if (flips[part] === "first") fromFirst[part] += 1;
    }
    for (const part of BODY_PARTS) {
      expect(fromFirst[part]).toBeGreaterThan(1850);
      expect(fromFirst[part]).toBeLessThan(2150);
    }
  });

  test("the five flips are separate: all five from one parent happens about 1 time in 16", () => {
    let allFromOne = 0;
    for (let seed = 0; seed < 8000; seed += 1) {
      const { flips } = breedOffspring(pure("red"), pure("blue"), skills, never, seededRandom(seed));
      if (new Set(Object.values(flips)).size === 1) allFromOne += 1;
    }
    expect(allFromOne).toBeGreaterThan(400);
    expect(allFromOne).toBeLessThan(600);
  });

  test("if both parents carry the same gene on a part, the offspring gets that gene", () => {
    const red = pure("red");
    const mostlyBlue = withGene(pure("blue"), "arms", red.genes.arms);
    for (let seed = 0; seed < 100; seed += 1) {
      expect(breedOffspring(red, mostlyBlue, skills, never, seededRandom(seed)).genes.arms).toBe(red.genes.arms);
    }
  });

  test("there are no hidden genes: a rare gene on a parent can be passed on by the flip", () => {
    const rareParent = withGene(pure("red"), "arms", "placeholder-red-arms-4");
    const seen = new Set<string>();
    for (let seed = 0; seed < 100; seed += 1) {
      seen.add(breedOffspring(rareParent, pure("blue"), skills, never, seededRandom(seed)).genes.arms);
    }
    expect(seen).toEqual(new Set(["placeholder-red-arms-4", "placeholder-blue-arms-1"]));
  });
});

describe("what a mutation does (breeding-ex.md 1.2)", () => {
  // Tier 2 genes all round, so most parts have a lower-tier skill to mutate to.
  const red = pure("red", 2);
  const blue = pure("blue", 2);

  test("it swaps the gene for a different skill of the same part, same class, same tier or lower, not rare", () => {
    let mutations = 0;
    for (let seed = 0; seed < 300; seed += 1) {
      const parents = { first: red, second: blue };
      const { genes, flips, mutatedParts } = breedOffspring(red, blue, skills, always, seededRandom(seed));
      for (const part of mutatedParts) {
        const flipped = skill(parents[flips[part] as "first" | "second"].genes[part]);
        const result = skill(genes[part]);
        expect(result.id).not.toBe(flipped.id);
        expect(result.part).toBe(part);
        expect(result.classId).toBe(flipped.classId);
        expect(result.tier).toBeLessThanOrEqual(flipped.tier);
        expect(result.rare).toBe(false);
        mutations += 1;
      }
    }
    expect(mutations).toBeGreaterThan(1000);
  });

  test("the flip decides the class of each part, and mutation never changes it", () => {
    for (let seed = 0; seed < 300; seed += 1) {
      const { genes, flips } = breedOffspring(red, blue, skills, always, seededRandom(seed));
      for (const part of BODY_PARTS) {
        expect(skill(genes[part]).classId).toBe(flips[part] === "first" ? "placeholder-red" : "placeholder-blue");
      }
    }
  });

  test("it never goes up a tier", () => {
    // Tier 1 arms: the only fit is the other tier 1 arms skill, never the tier 2 or the rare tier 3.
    const parent = pure("red", 1);
    for (let seed = 0; seed < 200; seed += 1) {
      const { genes } = breedOffspring(parent, parent, skills, always, seededRandom(seed));
      expect(genes.arms).toBe("placeholder-red-arms-2");
    }
  });

  test("it never produces a rare skill, even from a rare gene of a higher tier", () => {
    const rareParent = withGene(pure("green", 1), "tail", "placeholder-green-tail-3");
    const seen = new Set<string>();
    for (let seed = 0; seed < 300; seed += 1) {
      seen.add(breedOffspring(rareParent, rareParent, skills, always, seededRandom(seed)).genes.tail);
    }
    expect(seen).toEqual(new Set(["placeholder-green-tail-1", "placeholder-green-tail-2"]));
  });

  test("it never produces a rare skill, even one of a lower tier that would otherwise fit", () => {
    // In the placeholder set every rare skill is the top tier of its part, so add a low-tier rare one.
    const lowRare = { ...skill("placeholder-red-arms-1"), id: "placeholder-red-arms-low-rare", rare: true };
    const parent = withGene(pure("red", 2), "arms", "placeholder-red-arms-3");
    const seen = new Set<string>();
    for (let seed = 0; seed < 300; seed += 1) {
      seen.add(breedOffspring(parent, parent, [...skills, lowRare], always, seededRandom(seed)).genes.arms);
    }
    expect(seen).toEqual(new Set(["placeholder-red-arms-1", "placeholder-red-arms-2"]));
  });

  test("if no skill fits, nothing happens", () => {
    // The class has only one crown skill.
    const green = pure("green", 1);
    // The class has two crown skills, but the other one is a higher tier.
    const redTierOne = pure("red", 1);
    for (let seed = 0; seed < 100; seed += 1) {
      const fromGreen = breedOffspring(green, green, skills, always, seededRandom(seed));
      expect(fromGreen.genes.crown).toBe("placeholder-green-crown-1");
      expect(fromGreen.mutatedParts).not.toContain("crown");
      const fromRed = breedOffspring(redTierOne, redTierOne, skills, always, seededRandom(seed));
      expect(fromRed.genes.crown).toBe("placeholder-red-crown-1");
    }
  });

  test("with the chance at zero, nothing ever mutates", () => {
    for (let seed = 0; seed < 200; seed += 1) {
      expect(breedOffspring(red, blue, skills, never, seededRandom(seed)).mutatedParts).toEqual([]);
    }
  });
});

describe("how often a part mutates (breeding-ex.md 1.2 and 3.2)", () => {
  const parent = (purity: number, breedCount = 0): Parent => ({ ...pure("red"), purity, breedCount });

  test("two pure parents get the lowest chance", () => {
    expect(mutationChance(parent(5), parent(5), settings)).toBeCloseTo(0.02);
  });

  test("two fully mixed parents get the highest chance", () => {
    expect(mutationChance(parent(0), parent(0), settings)).toBeCloseTo(0.1);
  });

  test("in between, it is in proportion to the parents' average purity", () => {
    expect(mutationChance(parent(5), parent(0), settings)).toBeCloseTo(0.06);
    expect(mutationChance(parent(4), parent(4), settings)).toBeCloseTo(0.036);
    expect(mutationChance(parent(3), parent(5), settings)).toBeCloseTo(0.036);
  });

  test("it rises with how many times the two parents have already bred", () => {
    expect(mutationChance(parent(5, 1), parent(5, 0), settings)).toBeCloseTo(0.025);
    expect(mutationChance(parent(5, 4), parent(5, 4), settings)).toBeCloseTo(0.06);
    expect(mutationChance(parent(0, 4), parent(0, 4), settings)).toBeCloseTo(0.14);
  });

  test("each input has its own setting", () => {
    const noBreedEffect = { ...settings, mutationChancePerPastBreed: 0 };
    expect(mutationChance(parent(5, 4), parent(5, 4), noBreedEffect)).toBeCloseTo(0.02);
    const noPurityEffect = { ...settings, mutationChanceMixed: settings.mutationChancePure };
    expect(mutationChance(parent(0), parent(0), noPurityEffect)).toBeCloseTo(0.02);
  });

  test("it can never go above certain", () => {
    expect(mutationChance(parent(0, 500), parent(0, 500), settings)).toBe(1);
  });

  test("over many eggs, parts mutate about as often as the chance says", () => {
    // These arms are tier 2 with lower-tier skills to mutate to, so every roll that hits shows up.
    const mixed: Parent = { ...withGene(pure("red", 2), "arms", "placeholder-red-arms-3"), purity: 0 };
    let mutated = 0;
    const eggs = 20000;
    for (let seed = 0; seed < eggs; seed += 1) {
      if (breedOffspring(mixed, mixed, skills, settings, seededRandom(seed)).mutatedParts.includes("arms")) mutated += 1;
    }
    expect(mutated / eggs).toBeGreaterThan(0.09);
    expect(mutated / eggs).toBeLessThan(0.11);
  });
});

describe("it is repeatable and safe", () => {
  test("the same seed gives the same offspring", () => {
    const a = breedOffspring(pure("red", 2), pure("blue", 2), skills, always, seededRandom(77));
    const b = breedOffspring(pure("red", 2), pure("blue", 2), skills, always, seededRandom(77));
    expect(a).toEqual(b);
  });

  test("the parents passed in are not changed", () => {
    const red = pure("red", 2);
    const blue = pure("blue", 2);
    const before = JSON.stringify([red, blue]);
    breedOffspring(red, blue, skills, always, seededRandom(1));
    expect(JSON.stringify([red, blue])).toBe(before);
  });

  test("a gene that is not a real skill, or sits on the wrong part, is refused", () => {
    const unknown = withGene(pure("red"), "tail", "no-such-skill");
    expect(() => breedOffspring(unknown, pure("blue"), skills, settings, seededRandom(1))).toThrow("no-such-skill");
    const wrongPart = withGene(pure("red"), "tail", "placeholder-red-arms-1");
    expect(() => breedOffspring(wrongPart, pure("blue"), skills, settings, seededRandom(1))).toThrow("does not belong");
  });

  test("a purity outside 0 to 5, a breed count below zero, or a setting outside 0 to 1 is refused", () => {
    const red = pure("red");
    expect(() => mutationChance({ ...red, purity: 6 }, red, settings)).toThrow("Purity");
    expect(() => mutationChance({ ...red, purity: -1 }, red, settings)).toThrow("Purity");
    expect(() => mutationChance({ ...red, breedCount: -1 }, red, settings)).toThrow("breed count");
    expect(() => mutationChance(red, red, { ...settings, mutationChanceMixed: 1.5 })).toThrow("from 0 to 1");
  });
});
