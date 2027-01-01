import { describe, expect, test } from "vitest";
import { BODY_PARTS, type BodyPart, type Creature, type CreatureClass, type CreatureSkill } from "../../../contracts/src/index.ts";
import { classAndPurity, STARTING_CREATURE_STAT_SETTINGS as stats, WANDERYN_CLASS_ID } from "../creature/class-and-stats";
import { seededRandom } from "../random";
import { anyMutates, classChances, partChances } from "./chances";
import { breedOffspring, mutationChance, STARTING_INHERITANCE_SETTINGS as settings, type Genes, type Parent } from "./inheritance";

// MADE-UP CONTENT, in the shape of the real one: for each class and part two common skills, one uncommon and one rare.
const TIERS = [1, 1, 2, 3];
const classes: CreatureClass[] = ["red", "blue", "green"].map((colour) => {
  const id = `placeholder-${colour}`;
  const skills = BODY_PARTS.flatMap((part) =>
    TIERS.map((tier, i): CreatureSkill => ({ id: `${id}-${part}-${i + 1}`, name: `${colour} ${part} ${i + 1}`, classId: id, part, tier, rare: tier === 3, target: "self", effects: [{ effect: "cleanse" }], exEffects: [{ effect: "cleanse" }] })),
  );
  return { id, name: colour, theme: "Made up", bonus: {}, skills };
});
const skills = classes.flatMap((one) => one.skills);
const genesOf = (ids: Record<BodyPart, string>): Creature["genes"] =>
  Object.fromEntries(BODY_PARTS.map((part) => [part, { skillId: ids[part], ex: false, exPoints: 0 }])) as Creature["genes"];

/** "r1 b2 b1 g1": for each part a made-up class and the number of its skill. The purity is the real one. */
function parent(spec: string, breedCount = 0): Parent {
  const names: Record<string, string> = { r: "red", b: "blue", g: "green" };
  const genes = Object.fromEntries(spec.split(" ").map((one, i) => [BODY_PARTS[i], `placeholder-${names[one[0]!]}-${BODY_PARTS[i]}-${one[1]}`])) as Genes;
  return { genes, purity: classAndPurity(genesOf(genes), classes, stats).matchingParts, breedCount };
}
const chancesOf = (first: Parent, second: Parent) => partChances(first, second, skills, settings);
const of = (parts: ReturnType<typeof chancesOf>, part: BodyPart) => parts.find((one) => one.part === part)!;

describe("what each part could get", () => {
  test("two pure parents of different classes: nearly half each, and the rest is what a mutation brings", () => {
    const [red, blue] = [parent("r1 r1 r1 r1"), parent("b1 b1 b1 b1")];
    const crown = of(chancesOf(red, blue), "crown");
    const mutates = mutationChance(red, blue, settings);
    expect(crown.outcomes.slice(0, 2).map(({ skillId, from }) => [skillId, from])).toEqual([
      ["placeholder-red-crown-1", "first"],
      ["placeholder-blue-crown-1", "second"],
    ]);
    for (const { chance } of crown.outcomes.slice(0, 2)) expect(chance).toBeGreaterThanOrEqual((1 - mutates) / 2 - 1e-12);
    expect(crown.outcomes.slice(2).every(({ from }) => from === null)).toBe(true);
  });

  test("the same skill on both parents is one outcome", () => {
    const { outcomes } = of(chancesOf(parent("r1 r1 r1 r1"), parent("r1 r1 r1 r1")), "arms");
    expect(outcomes[0]).toMatchObject({ skillId: "placeholder-red-arms-1", from: "both" });
    expect(outcomes[0]!.chance).toBeCloseTo(1 - settings.mutationChancePure);
  });

  test("what one parent has can also come from a mutation of the other's gene, and is then counted once", () => {
    // Two red parents with different common arms: each is all the other can mutate into, so nothing else can come out.
    const { outcomes, mutates } = of(chancesOf(parent("r1 r1 r1 r1"), parent("r1 r2 r1 r1")), "arms");
    expect(outcomes.map(({ skillId }) => skillId)).toEqual(["placeholder-red-arms-1", "placeholder-red-arms-2"]);
    expect(outcomes.map(({ chance }) => chance)).toEqual([expect.closeTo(0.5), expect.closeTo(0.5)]);
    expect(mutates).toBeCloseTo(settings.mutationChancePure);
  });

  test("a rare skill never comes out unless a parent has it", () => {
    for (const { outcomes } of chancesOf(parent("r4 r4 r4 r4"), parent("b3 b3 b3 b3"))) {
      for (const { skillId, from } of outcomes) if (!from) expect(skills.find(({ id }) => id === skillId)!.rare).toBe(false);
    }
  });
});

test("the chance that any part mutates", () => {
  expect(anyMutates([{ mutates: 0.5 }, { mutates: 0.5 }])).toBeCloseTo(0.75);
  expect(anyMutates(chancesOf(parent("r1 r1 r1 r1"), parent("b1 b1 b1 b1")))).toBeLessThanOrEqual(1 - (1 - settings.mutationChancePure) ** 4 + 1e-12);
});

describe("the class and the purity", () => {
  test("two of one class always give that class", () => {
    expect(classChances(parent("r1 r1 r1 b1"), parent("r1 r1 r1 r1"), classes, stats, settings)).toEqual([
      { classId: "placeholder-red", chance: 1, fewestParts: 3, mostParts: 4 },
    ]);
  });

  test("two different pure parents give one of the two with 3 or 4 parts, or a Wanderyn when it is two and two", () => {
    const found = classChances(parent("r1 r1 r1 r1"), parent("b1 b1 b1 b1"), classes, stats, settings);
    // Of the 16 ways four flips can fall, 6 are two and two, and 5 give each parent's class.
    expect(found).toHaveLength(3);
    expect(found[0]).toEqual({ classId: WANDERYN_CLASS_ID, chance: 6 / 16, fewestParts: 0, mostParts: 0 });
    expect(found.slice(1).map(({ classId }) => classId).sort()).toEqual(["placeholder-blue", "placeholder-red"]);
    for (const one of found.slice(1)) expect(one).toMatchObject({ chance: 5 / 16, fewestParts: 3, mostParts: 4 });
  });
});

/** How often each thing came out of this many real breeds, as a share. */
const BREEDS = 60_000;
test.each([
  ["two pure parents", parent("r1 r1 r1 r1"), parent("b1 b1 b1 b1")],
  ["two of the same class", parent("r1 r3 r2 r1"), parent("r2 r3 r1 r3")],
  ["mixed parents that have bred a lot", parent("r2 g2 r3 b2", 4), parent("g2 b3 r3 r1", 4)],
  ["parents with rare parts", parent("r4 r4 r1 r2", 2), parent("b2 b3 r1 r1", 1)],
])("the chances are what the real breeding does: %s", (_name, first, second) => {
  const random = seededRandom(20261229);
  const seen = new Map<string, number>();
  const count = (key: string) => seen.set(key, (seen.get(key) ?? 0) + 1);
  // The class only depends on the class of each part, so it is worked out once for each mix of them.
  const kindOf = new Map<string, ReturnType<typeof classAndPurity>>();
  for (let i = 0; i < BREEDS; i += 1) {
    const { genes, mutatedParts } = breedOffspring(first, second, skills, settings, random);
    for (const part of BODY_PARTS) count(`${part} ${genes[part]}`);
    for (const part of mutatedParts) count(`mutated ${part}`);
    if (mutatedParts.length > 0) count("mutated");
    const mix = BODY_PARTS.map((part) => genes[part].split("-")[1]).join();
    const { classId, matchingParts } = kindOf.get(mix) ?? classAndPurity(genesOf(genes), classes, stats);
    kindOf.set(mix, { classId, matchingParts, purity: matchingParts / BODY_PARTS.length });
    count(`class ${classId}`);
    count(`purity ${classId} ${matchingParts}`);
  }
  const expected = new Map<string, number>();
  const parts = chancesOf(first, second);
  for (const { part, outcomes, mutates } of parts) {
    expect(outcomes.reduce((sum, { chance }) => sum + chance, 0)).toBeCloseTo(1);
    for (const { skillId, chance } of outcomes) expected.set(`${part} ${skillId}`, chance);
    expected.set(`mutated ${part}`, mutates);
  }
  expected.set("mutated", anyMutates(parts));
  const kinds = classChances(first, second, classes, stats, settings);
  expect(kinds.reduce((sum, { chance }) => sum + chance, 0)).toBeCloseTo(1);
  for (const { classId, chance } of kinds) expected.set(`class ${classId}`, chance);

  // Five times the ordinary spread of that many tries, so chance alone does not fail this.
  for (const [key, chance] of expected) {
    const spread = 5 * Math.sqrt((chance * (1 - chance)) / BREEDS) + 1e-9;
    expect(Math.abs((seen.get(key) ?? 0) / BREEDS - chance), key).toBeLessThan(spread);
  }
  // Nothing comes out that was not said, and the purest and the least pure do come out.
  for (const key of seen.keys()) if (!key.startsWith("purity")) expect(expected.has(key), key).toBe(true);
  for (const { classId, fewestParts, mostParts } of kinds) {
    const came = [...seen.keys()].filter((key) => key.startsWith(`purity ${classId} `)).map((key) => Number(key.split(" ").at(-1)));
    expect([Math.min(...came), Math.max(...came)]).toEqual([fewestParts, mostParts]);
  }
});
