import { describe, expect, test } from "vitest";
import { BODY_PARTS, type BodyPart, type CreatureSkill } from "../../../contracts/src/index.ts";
import { MOST_RARE_PARTS, ULTRA_CLASS_ID } from "../creature/rare-parts";
import { seededRandom } from "../random";
import { partChances } from "./chances";
import { breedOffspring, echoOf, goldPartsOf, goldSoFar, partsWantingGold, STARTING_INHERITANCE_SETTINGS, withoutRares, type Genes, type Parent } from "./inheritance";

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
/** These parts could hatch rare, and none of them ultra. */
const rares = (parts: BodyPart[]) => ({ parts, ultras: [] });
const none = { fed: [], openRares: [] };

describe("which parts are gold", () => {
  test("a part wants gold when a parent, a fed creature or the rare roll could make it rare", () => {
    const [red, blue] = [parent("red", "crown"), parent("blue", "crown", "tail")];
    expect(partsWantingGold(red, blue, none, byId).parts).toEqual(["crown", "tail"]);
    expect(partsWantingGold(red, blue, { fed: [{ part: "arms", skillId: "red-arms-rare" }, { part: "mantle", skillId: "red-mantle-common1" }] }, byId).parts).toEqual(["crown", "arms", "tail"]);
    expect(partsWantingGold(red, blue, { fed: [], rarePart: "mantle" }, byId).parts).toEqual(["crown", "mantle", "tail"]);
    expect(partsWantingGold(parent("red"), parent("blue"), none, byId).parts).toEqual([]);
  });

  test("up to two are gold by themselves, and with more the player chooses two of them", () => {
    expect(goldPartsOf(rares([]))).toEqual([]);
    expect(goldPartsOf(rares(["arms", "tail"]))).toEqual(["arms", "tail"]);
    // A choice made while there was one to make does not matter any more.
    expect(goldPartsOf(rares(["arms", "tail"]), ["crown", "arms"])).toEqual(["arms", "tail"]);
    expect(goldPartsOf(rares(["crown", "arms", "tail"]))).toBeNull();
    expect(goldPartsOf(rares(["crown", "arms", "tail"]), ["tail"])).toBeNull();
    expect(goldPartsOf(rares(["crown", "arms", "tail"]), ["tail", "crown"])).toEqual(["crown", "tail"]);
    // A part that cannot hatch rare is no choice, and three are too many.
    expect(goldPartsOf(rares(["crown", "arms", "tail"]), ["tail", "mantle"])).toBeNull();
    expect(goldPartsOf(rares([...BODY_PARTS]), [...BODY_PARTS])).toBeNull();
  });
});

describe("a part that is not gold", () => {
  test("half of a rare skill's share goes to the uncommon skill of its class and part, half to the common ones", () => {
    const shares = withoutRares([{ skillId: "red-tail-rare", chance: 0.5, from: "first" }, { skillId: "blue-tail-common1", chance: 0.5, from: "second" }], skills, [parent("red", "tail"), parent("blue")]);
    expect(shares).toEqual([
      { skillId: "red-tail-uncommon", chance: 0.25, from: "first" },
      { skillId: "red-tail-common1", chance: 0.125, from: "first" },
      { skillId: "red-tail-common2", chance: 0.125, from: "first" },
      { skillId: "blue-tail-common1", chance: 0.5, from: "second" },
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
    expect(() => breedOffspring(red, blue, skills, settings, seededRandom(1), none)).toThrow("Choose the gold parts");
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

describe("ultra skills (1.8)", () => {
  const ultra = BODY_PARTS.map((part) => ({ id: `ultra-${part}`, part, classId: ULTRA_CLASS_ID, tier: 3, rare: true })) as unknown as CreatureSkill[];
  const all = [...skills, ...ultra];
  const ids = new Map(all.map((skill) => [skill.id, skill]));
  const withUltra = (one: Parent, part: BodyPart): Parent => ({ ...one, genes: { ...one.genes, [part]: `ultra-${part}` } });
  const ultrasOf = (genes: Genes) => BODY_PARTS.filter((part) => genes[part].startsWith("ultra"));
  const hatch = (first: Parent, second: Parent, feeding: object, count = 4000) => Array.from({ length: count }, (_, seed) => breedOffspring(first, second, all, STARTING_INHERITANCE_SETTINGS, seededRandom(seed + 1), { ...none, ...feeding }).genes);

  test("an egg of an echo has the ultra skill half of the time, and everything else from the player's own creature", () => {
    const mine = parent("red", "crown");
    const genes = hatch(mine, echoOf(mine, ultra[3]!), { echoPart: "tail" });
    expect(Math.abs(genes.filter((one) => one.tail === "ultra-tail").length / genes.length - 0.5)).toBeLessThan(0.03);
    // Its own rare skill stays too: with the ultra one that makes two.
    expect(genes.filter((one) => one.crown === "red-crown-rare").length / genes.length).toBeGreaterThan(0.9);
    expect(genes.every((one) => BODY_PARTS.every((part) => /^(red|ultra)-/.test(one[part])))).toBe(true);
    // The chance that is shown is a plain half as well: an ultra skill never mutates.
    const shown = partChances(mine, echoOf(mine, ultra[3]!), all, STARTING_INHERITANCE_SETTINGS, [], ["crown", "tail"]);
    expect(shown.find(({ part }) => part === "tail")!.outcomes.find(({ skillId }) => skillId === "ultra-tail")!.chance).toBe(0.5);
  });

  test("next to the echo's part there is room for one more rare part, and never for another ultra one", () => {
    const wanting = (one: Parent) => ({ ...partsWantingGold(one, echoOf(one, ultra[3]!), none, ids), fixed: "tail" as const });
    expect(goldSoFar(wanting(parent("red", "crown", "arms")))).toEqual({ parts: ["tail"], most: 2, choices: ["crown", "arms", "tail"] });
    expect(goldPartsOf(wanting(parent("red", "crown", "arms")), ["arms"])).toEqual(["arms", "tail"]);
    expect(goldPartsOf(wanting(parent("red", "crown", "arms")), ["crown", "arms"])).toBeNull();
    // Its old ultra part gives way.
    expect(goldSoFar(wanting(withUltra(parent("red"), "crown")))).toEqual({ parts: ["tail"], most: 1, choices: [] });
  });

  test("of two parents with an ultra part each, only one can pass it on", () => {
    const [red, blue] = [withUltra(parent("red"), "crown"), withUltra(parent("blue"), "tail")];
    const wanting = partsWantingGold(red, blue, none, ids);
    expect(goldSoFar(wanting)).toEqual({ parts: [], most: 1, choices: ["crown", "tail"] });
    for (const genes of hatch(red, blue, { gold: ["tail"] })) expect(ultrasOf(genes)).not.toContain("crown");
    const withRare = partsWantingGold(withUltra(parent("red", "arms"), "crown"), blue, none, ids);
    expect(goldPartsOf(withRare, ["arms", "tail"])).toEqual(["arms", "tail"]);
    expect(goldPartsOf(withRare, ["crown", "tail"])).toBeNull();
  });

  test("where it gives way, an ordinary skill of its creature's own class takes its place", () => {
    const red = withUltra(parent("red"), "crown");
    const crowns = new Set(hatch(red, parent("blue", "arms", "tail"), { gold: ["arms", "tail"] }).map(({ crown }) => crown));
    expect([...crowns].every((id) => id === "blue-crown-common1" || id === "blue-crown-common2" || (id.startsWith("red-crown") && !id.endsWith("rare")))).toBe(true);
    expect(crowns).toContain("red-crown-uncommon");
  });
});
