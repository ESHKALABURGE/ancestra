import { describe, expect, test } from "vitest";
import { BODY_PARTS, type BodyPart, type CreatureSkill } from "../../../contracts/src/index.ts";
import { MOST_RARE_PARTS } from "../creature/rare-parts";
import { seededRandom } from "../random";
import { partChances } from "./chances";
import { breedOffspring, goldPartsOf, partsWantingGold, STARTING_INHERITANCE_SETTINGS, withoutRares, type Genes, type Parent } from "./inheritance";

// Gold parts (breeding-ex.md 1.7): a creature has at most two rare parts, and the player says which two can hatch rare.
// Two made-up classes with the four skills every real one has: two common, one uncommon, one rare.
const skills = ["red", "blue"].flatMap((classId) =>
  BODY_PARTS.flatMap((part) => [["common1", 1], ["common2", 1], ["uncommon", 2], ["rare", 3]].map(([name, tier]) => ({ id: `${classId}-${part}-${name}`, part, classId, tier, rare: name === "rare" }))),
) as unknown as CreatureSkill[];
const byId = new Map(skills.map((skill) => [skill.id, skill]));
/** A parent of one class with a rare skill on these parts and a common one on the others. */
const parent = (classId: string, ...rares: BodyPart[]): Parent => ({
  genes: Object.fromEntries(BODY_PARTS.map((part) => [part, `${classId}-${part}-${rares.includes(part) ? "rare" : "common1"}`])) as Genes,
  purity: 4,
  breedCount: 0,
});
const settings = { ...STARTING_INHERITANCE_SETTINGS, mutationChancePure: 0 };
const raresOf = (genes: Genes) => BODY_PARTS.filter((part) => byId.get(genes[part])!.rare);
const none = { fed: [], openRares: [] };

describe("which parts are gold", () => {
  test("a part wants gold when a parent, a fed creature or the rare roll could make it rare", () => {
    const [red, blue] = [parent("red", "crown"), parent("blue", "crown", "tail")];
    expect(partsWantingGold(red, blue, none, byId)).toEqual(["crown", "tail"]);
    expect(partsWantingGold(red, blue, { fed: [{ part: "arms", skillId: "red-arms-rare" }, { part: "mantle", skillId: "red-mantle-common1" }] }, byId)).toEqual(["crown", "arms", "tail"]);
    expect(partsWantingGold(red, blue, { fed: [], rarePart: "mantle" }, byId)).toEqual(["crown", "mantle", "tail"]);
    expect(partsWantingGold(parent("red"), parent("blue"), none, byId)).toEqual([]);
  });

  test("up to two are gold by themselves, and with more the player chooses two of them", () => {
    expect(goldPartsOf([])).toEqual([]);
    expect(goldPartsOf(["arms", "tail"])).toEqual(["arms", "tail"]);
    // A choice made while there was one to make does not matter any more.
    expect(goldPartsOf(["arms", "tail"], ["crown", "arms"])).toEqual(["arms", "tail"]);
    expect(goldPartsOf(["crown", "arms", "tail"])).toBeNull();
    expect(goldPartsOf(["crown", "arms", "tail"], ["tail"])).toBeNull();
    expect(goldPartsOf(["crown", "arms", "tail"], ["tail", "crown"])).toEqual(["crown", "tail"]);
    // A part that cannot hatch rare is no choice, and three are too many.
    expect(goldPartsOf(["crown", "arms", "tail"], ["tail", "mantle"])).toBeNull();
    expect(goldPartsOf([...BODY_PARTS], [...BODY_PARTS])).toBeNull();
  });
});

describe("a part that is not gold", () => {
  test("half of a rare skill's share goes to the uncommon skill of its class and part, half to the common ones", () => {
    const shares = withoutRares([{ skillId: "red-tail-rare", chance: 0.5 }, { skillId: "blue-tail-common1", chance: 0.5 }], skills);
    expect(shares).toEqual([
      { skillId: "red-tail-uncommon", chance: 0.25 },
      { skillId: "red-tail-common1", chance: 0.125 },
      { skillId: "red-tail-common2", chance: 0.125 },
      { skillId: "blue-tail-common1", chance: 0.5 },
    ]);
  });

  test("the chances that are shown are the ones that hatch, and no egg has more than two rare parts", () => {
    const [red, blue] = [parent("red", "crown", "tail"), parent("blue", "arms", "tail")];
    const gold: BodyPart[] = ["crown", "arms"];
    const shown = partChances(red, blue, skills, settings, [], gold);
    for (const { outcomes } of shown) expect(outcomes.reduce((sum, { chance }) => sum + chance, 0)).toBeCloseTo(1);
    const tail = shown.find(({ part }) => part === "tail")!.outcomes;
    // Both parents' rare skills are still named, with no chance.
    expect(tail.filter(({ from }) => from)).toEqual([{ skillId: "red-tail-rare", chance: 0, from: "first" }, { skillId: "blue-tail-rare", chance: 0, from: "second" }]);

    const BORN = 6000;
    const born = Array.from({ length: BORN }, (_, seed) => breedOffspring(red, blue, skills, settings, seededRandom(seed), { ...none, gold }).genes);
    for (const { part, outcomes } of shown) {
      for (const { skillId, chance } of outcomes) expect(born.filter((genes) => genes[part] === skillId).length / BORN, skillId).toBeCloseTo(chance, 1);
    }
    expect(Math.max(...born.map((genes) => raresOf(genes).length))).toBe(MOST_RARE_PARTS);
    for (const genes of born) for (const part of raresOf(genes)) expect(gold).toContain(part);
  });

  test("with more than two it is not bred until two are chosen", () => {
    const [red, blue] = [parent("red", "crown", "tail"), parent("blue", "arms")];
    expect(() => breedOffspring(red, blue, skills, settings, seededRandom(1), none)).toThrow("Choose 2 gold parts");
  });

  test("the rare roll can only offer on a gold part, so an offer never makes a third", () => {
    const [red, blue] = [parent("red", "crown", "tail"), parent("blue", "crown", "tail")];
    const sure = { ...settings, rareChancePerFed: 1 / 3 };
    const fed = ["common1", "common1", "common1"].map((name) => ({ part: "arms" as const, skillId: `red-arms-${name}` }));
    const openRares = skills.filter(({ rare }) => rare);
    const bred = (gold: BodyPart[]) => breedOffspring(red, blue, skills, sure, seededRandom(4), { fed, openRares, rarePart: "mantle", gold });
    expect(bred(["crown", "tail"]).offer).toBeUndefined();
    const withOffer = bred(["crown", "mantle"]);
    expect(withOffer.offer).toMatchObject({ part: "mantle" });
    expect(raresOf({ ...withOffer.genes, mantle: withOffer.offer!.skillId }).length).toBe(2);
  });
});
