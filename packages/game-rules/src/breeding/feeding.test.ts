import { describe, expect, test } from "vitest";
import type { CreatureSkill } from "../../../contracts/src/index.ts";
import { seededRandom } from "../random";
import { partChances } from "./chances";
import { breedOffspring, rareOfferChance, STARTING_INHERITANCE_SETTINGS, type Fed, type Genes, type Parent } from "./inheritance";

// Feeding creatures to an egg (breeding-ex.md 1.7). A skill here is only a name: its part, and which of three it is.
const PARTS = ["crown", "eyes", "arms", "mantle", "tail"] as const;
const skills = PARTS.flatMap((part) => ["a", "b", "c", "rare"].map((name) => ({ id: `${part}-${name}`, part, classId: name, tier: name === "rare" ? 3 : 1, rare: name === "rare" }))) as unknown as CreatureSkill[];
const all = (name: string) => Object.fromEntries(PARTS.map((part) => [part, `${part}-${name}`])) as Genes;
const parent = (name: string): Parent => ({ genes: all(name), purity: 5, breedCount: 0 });
const [a, b] = [parent("a"), parent("b")];
const settings = { ...STARTING_INHERITANCE_SETTINGS, mutationChancePure: 0 };
const fedOn = (part: Fed["part"], ...names: string[]): Fed[] => names.map((name) => ({ part, skillId: `${part}-${name}` }));
const chanceOf = (fed: Fed[], skillId: string, part: Fed["part"] = "crown") =>
  partChances(a, b, skills, settings, fed).find((one) => one.part === part)!.outcomes.find((one) => one.skillId === skillId)?.chance ?? 0;
const openRares = skills.filter(({ rare }) => rare);

describe("feeding", () => {
  test("a skill one parent has too goes from 50 to 60, 70 and 80 in 100, and a new one to 20, 40 and 60", () => {
    const stacked = (name: string) => [0, 1, 2, 3].map((count) => Math.round(chanceOf(fedOn("crown", ...Array<string>(count).fill(name)), `crown-${name}`) * 100));
    expect(stacked("a")).toEqual([50, 60, 70, 80]);
    expect(stacked("c")).toEqual([0, 20, 40, 60]);
  });

  test("it helps the part it was given to and no other", () => {
    expect(chanceOf(fedOn("crown", "a", "a"), "eyes-a", "eyes")).toBeCloseTo(0.5);
  });

  test("what hatches follows the chances that are shown", () => {
    const fed = [...fedOn("crown", "c", "c"), ...fedOn("tail", "a")];
    const born = Array.from({ length: 4000 }, (_, seed) => breedOffspring(a, b, skills, settings, seededRandom(seed), { fed, openRares: [] }).genes);
    const share = (part: keyof Genes, skillId: string) => born.filter((genes) => genes[part] === skillId).length / born.length;
    expect(share("crown", "crown-c")).toBeCloseTo(0.4, 1);
    expect(share("tail", "tail-a")).toBeCloseTo(0.6, 1);
    expect(share("eyes", "eyes-a")).toBeCloseTo(0.5, 1);
  });

  test("an egg takes three at most", () => {
    expect(() => breedOffspring(a, b, skills, settings, seededRandom(1), { fed: fedOn("crown", "a", "a", "a", "a"), openRares: [] })).toThrow("at most 3");
  });
});

describe("the rare skill", () => {
  const feeding = (count: number) => ({ fed: fedOn("eyes", ...Array<string>(count).fill("a")), rarePart: "crown" as const, openRares });

  test("it is 2 in 100 for each fed creature, and nothing without food, a chosen part or an open one", () => {
    expect([0, 1, 2, 3].map((count) => rareOfferChance(feeding(count), settings))).toEqual([0, 0.02, 0.04, 0.06]);
    expect(rareOfferChance({ ...feeding(3), rarePart: undefined }, settings)).toBe(0);
    expect(rareOfferChance({ ...feeding(3), openRares: openRares.filter(({ part }) => part !== "crown") }, settings)).toBe(0);
  });

  test("it is only offered, for the chosen part, and changes no other roll", () => {
    const born = Array.from({ length: 6000 }, (_, seed) => [
      breedOffspring(a, b, skills, settings, seededRandom(seed), feeding(3)),
      breedOffspring(a, b, skills, settings, seededRandom(seed), { ...feeding(3), rarePart: undefined }),
    ] as const);
    for (const [withPart, without] of born) expect(withPart.genes).toEqual(without.genes);
    const offers = born.flatMap(([one]) => one.offer ?? []);
    expect(offers.length / born.length).toBeCloseTo(0.06, 1);
    expect(new Set(offers.map(({ part, skillId }) => `${part} ${skillId}`))).toEqual(new Set(["crown crown-rare"]));
  });
});
