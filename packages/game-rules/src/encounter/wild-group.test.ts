import { describe, expect, test } from "vitest";
import { BODY_PARTS, type BodyPart, type CreatureClass } from "../../../contracts/src/index.ts";
import { classAndPurity, STARTING_CREATURE_STAT_SETTINGS, WANDERYN_CLASS_ID } from "../creature/class-and-stats";
import { MOST_RARE_PARTS } from "../creature/rare-parts";
import { PLACEHOLDER_CLASSES } from "../placeholders/placeholder-classes";
import { PLACEHOLDER_ENCOUNTER_TABLE } from "../placeholders/placeholder-encounter-table";
import { seededRandom } from "../random";
import { START_MAP } from "../worldMap";
import {
  checkEncounterTable,
  makeWildGroup,
  MOST_WILD_CREATURES,
  STARTING_WILD_GROUP_SETTINGS as settings,
  tableOnMap,
  WILD_STYLES,
  withRareSteps,
  type EncounterTable,
  type WildCreature,
  type WildGroupClass,
  type WildGroupSettings,
  type WildStyle,
} from "./wild-group";

// Every test uses the made-up placeholder classes and the made-up placeholder table, or a changed copy of it.
const classes = PLACEHOLDER_CLASSES;
const table = PLACEHOLDER_ENCOUNTER_TABLE;
const skillById = new Map(classes.flatMap((creatureClass) => creatureClass.skills).map((skill) => [skill.id, skill]));
const RARE_SKILL_IDS = ["placeholder-red-arms-4", "placeholder-blue-mantle-5", "placeholder-green-tail-3"];

/** The placeholder classes in the shared shape, so a wild creature's class can be worked out the real way. */
const sharedClasses: CreatureClass[] = classes.map((creatureClass) => ({
  ...creatureClass,
  theme: "made up for this test",
  bonus: {},
  skills: creatureClass.skills.map((skill) => ({ ...skill, exEffects: skill.effects })),
}));
const classOf = (creature: WildCreature) =>
  classAndPurity(creature.genes, sharedClasses, STARTING_CREATURE_STAT_SETTINGS);

const SEEDS = 2000;
/** The groups from many seeds, one group for each seed. */
function manyGroups(from: EncounterTable, using: WildGroupSettings = settings, seeds = SEEDS): WildCreature[][] {
  return Array.from({ length: seeds }, (_, seed) => makeWildGroup(from, classes, using, seededRandom(seed)));
}
const skillIdsOf = (groups: WildCreature[][]) =>
  groups.flat().flatMap((creature) => BODY_PARTS.map((part) => creature.genes[part].skillId));
const share = (count: number, total: number) => count / total;

describe("group size (D-17)", () => {
  test("a group is always one to three creatures", () => {
    for (const group of manyGroups(table)) {
      expect(group.length).toBeGreaterThanOrEqual(1);
      expect(group.length).toBeLessThanOrEqual(MOST_WILD_CREATURES);
    }
  });

  test.each([1, 2, 3])("a table with only size %i always sends that many", (size) => {
    const fixed = { ...table, groupSizes: [{ size, weight: 1 }] };
    for (const group of manyGroups(fixed, settings, 200)) expect(group).toHaveLength(size);
  });

  test("sizes appear about as often as their weights say", () => {
    // The placeholder table weighs the sizes 2, 1 and 1.
    const groups = manyGroups(table);
    const sized = (size: number) => share(groups.filter((group) => group.length === size).length, groups.length);
    expect(sized(1)).toBeCloseTo(0.5, 1);
    expect(sized(2)).toBeCloseTo(0.25, 1);
    expect(sized(3)).toBeCloseTo(0.25, 1);
  });
});

describe("the four genes of a wild creature (D-20, D-23)", () => {
  test("every creature has exactly one skill on each body part, and each skill sits on its own part", () => {
    for (const creature of manyGroups(table).flat()) {
      expect(Object.keys(creature.genes).sort()).toEqual([...BODY_PARTS].sort());
      for (const part of BODY_PARTS) {
        const skill = skillById.get(creature.genes[part].skillId);
        expect(skill, `${creature.genes[part].skillId} is a real skill`).toBeDefined();
        expect(skill!.part).toBe(part);
      }
      // The real rule for class and purity accepts the genes as they are.
      expect(() => classOf(creature)).not.toThrow();
    }
  });

  test("with no EX genes in the table, every gene starts with no EX and no points", () => {
    for (const creature of manyGroups(table, settings, 200).flat()) {
      for (const part of BODY_PARTS) {
        expect(creature.genes[part]).toEqual({ skillId: creature.genes[part].skillId, ex: false, exPoints: 0 });
      }
    }
  });

  test.each([0, 2, 4])("a table with %i EX genes gives every creature exactly that many (breeding-ex.md 2.4)", (exGenes) => {
    const creatures = manyGroups({ ...table, exGenes }, settings, 300).flat();
    for (const creature of creatures) {
      expect(BODY_PARTS.filter((part) => creature.genes[part].ex)).toHaveLength(exGenes);
      for (const part of BODY_PARTS) expect(creature.genes[part].exPoints).toBe(0);
    }
  });

  test("which genes are EX changes from creature to creature", () => {
    const creatures = manyGroups({ ...table, exGenes: 2 }, settings, 300).flat();
    for (const part of BODY_PARTS) {
      expect(creatures.some((creature) => creature.genes[part].ex)).toBe(true);
      expect(creatures.some((creature) => !creature.genes[part].ex)).toBe(true);
    }
  });

  test("every skill of a class that is not rare can appear", () => {
    const seen = new Set(skillIdsOf(manyGroups(table)));
    for (const skill of skillById.values()) {
      if (!skill.rare) expect(seen.has(skill.id), skill.id).toBe(true);
    }
  });
});

describe("which classes appear", () => {
  const pure: WildGroupSettings = { ...settings, mixedPartChance: 0 };

  test("with no mixed parts every creature is a pure creature of a class in the table", () => {
    for (const creature of manyGroups(table, pure, 500).flat()) {
      const found = classOf(creature);
      expect(found.purity).toBe(1);
      expect(table.creatures.map((entry) => entry.classId)).toContain(found.classId);
    }
  });

  test("classes appear about as often as the table's weights say", () => {
    // The placeholder table weighs red 3, blue 2 and green 1.
    const creatures = manyGroups(table, pure).flat();
    const of = (classId: string) =>
      share(creatures.filter((creature) => classOf(creature).classId === classId).length, creatures.length);
    expect(of("placeholder-red")).toBeCloseTo(3 / 6, 1);
    expect(of("placeholder-blue")).toBeCloseTo(2 / 6, 1);
    expect(of("placeholder-green")).toBeCloseTo(1 / 6, 1);
  });

  test("with the starting settings the classes still appear about as often as the weights say", () => {
    // Of the creatures that belong to a class: two mixed parts of the four already make a Wanderyn.
    const creatures = manyGroups(table).flat().filter((creature) => classOf(creature).classId !== WANDERYN_CLASS_ID);
    const of = (classId: string) =>
      share(creatures.filter((creature) => classOf(creature).classId === classId).length, creatures.length);
    expect(Math.abs(of("placeholder-red") - 3 / 6)).toBeLessThan(0.08);
    expect(Math.abs(of("placeholder-blue") - 2 / 6)).toBeLessThan(0.08);
    expect(Math.abs(of("placeholder-green") - 1 / 6)).toBeLessThan(0.08);
  });

  test("a class that is not in the table never appears, not even as a mixed part", () => {
    const noGreen = { ...table, favouredClassId: undefined, creatures: table.creatures.slice(0, 2) };
    for (const skillId of skillIdsOf(manyGroups(noGreen, { ...settings, mixedPartChance: 0.5 }, 500))) {
      expect(skillById.get(skillId)!.classId).not.toBe("placeholder-green");
    }
  });

  test("with the starting settings some creatures are mixed, and a few come out as a Wanderyn", () => {
    const found = manyGroups(table).flat().map(classOf);
    expect(found.some((creature) => creature.purity === 1)).toBe(true);
    expect(found.some((creature) => creature.purity > 0 && creature.purity < 1)).toBe(true);
    expect(found.some((creature) => creature.classId === WANDERYN_CLASS_ID)).toBe(true);
    // Most wild creatures still belong to a class.
    const wanderyn = found.filter((creature) => creature.classId === WANDERYN_CLASS_ID).length;
    expect(share(wanderyn, found.length)).toBeLessThan(0.2);
  });

  test("a table with one class sends only pure creatures, whatever the setting", () => {
    const onlyRed = { ...table, favouredClassId: undefined, rareSkillIds: [], creatures: table.creatures.slice(0, 1) };
    for (const creature of manyGroups(onlyRed, { ...settings, mixedPartChance: 1 }, 200).flat()) {
      expect(classOf(creature)).toEqual({ classId: "placeholder-red", matchingParts: 4, purity: 1 });
    }
  });

  test("each creature carries the style of its entry in the table (battle.md 2.3)", () => {
    const styleOfClass: Record<string, WildStyle> = {
      "placeholder-red": "hunter",
      "placeholder-blue": "guardian",
      "placeholder-green": "erratic",
    };
    for (const creature of manyGroups(table, pure, 500).flat()) {
      expect(creature.style).toBe(styleOfClass[classOf(creature).classId]);
    }
  });

  test("one class can be listed with two styles", () => {
    const twoStyles: EncounterTable = {
      ...table,
      creatures: [
        { classId: "placeholder-red", style: "hunter", weight: 1 },
        { classId: "placeholder-red", style: "disruptor", weight: 1 },
      ],
      favouredClassId: undefined,
      rareSkillIds: [],
    };
    const styles = new Set(manyGroups(twoStyles, settings, 200).flat().map((creature) => creature.style));
    expect([...styles].sort()).toEqual(["disruptor", "hunter"]);
  });
});

describe("rare skills (D-28)", () => {
  const often: WildGroupSettings = { ...settings, rareSkillChance: 0.5 };

  test("a rare skill never appears from a table that does not allow it", () => {
    const none = { ...table, rareSkillIds: [] };
    const seen = new Set(skillIdsOf(manyGroups(none, { ...settings, rareSkillChance: 1 })));
    for (const rareId of RARE_SKILL_IDS) expect(seen.has(rareId), rareId).toBe(false);
  });

  test("a rare skill can appear from a table that allows it, and only that one", () => {
    // The placeholder table allows the blue rare skill and not the red or the green one.
    const seen = new Set(skillIdsOf(manyGroups(table)));
    expect(seen.has("placeholder-blue-mantle-5")).toBe(true);
    expect(seen.has("placeholder-red-arms-4")).toBe(false);
    expect(seen.has("placeholder-green-tail-3")).toBe(false);
  });

  test("a table can allow several rare skills", () => {
    const all = { ...table, rareSkillIds: RARE_SKILL_IDS };
    const seen = new Set(skillIdsOf(manyGroups(all, often)));
    for (const rareId of RARE_SKILL_IDS) expect(seen.has(rareId), rareId).toBe(true);
  });

  test("where they open in steps, a player meets those of the steps they reached and no other", () => {
    const all = { ...table, rareSkillIds: RARE_SKILL_IDS };
    const [first, second, third] = RARE_SKILL_IDS;
    expect([0, 1, 2, 3].map((open) => withRareSteps(all, open, 3).rareSkillIds)).toEqual([[], [first], [first, second], [first, second, third]]);
    const seen = new Set(skillIdsOf(manyGroups(withRareSteps(all, 1, 3), often)));
    expect([first, second, third].map((id) => seen.has(id))).toEqual([true, false, false]);
  });

  test("how often an allowed rare skill appears is a setting", () => {
    const blueMantles = (using: WildGroupSettings) => {
      const mantles = manyGroups(table, { ...using, mixedPartChance: 0 })
        .flat()
        .filter((creature) => classOf(creature).classId === "placeholder-blue")
        .map((creature) => creature.genes.mantle.skillId);
      return share(mantles.filter((skillId) => skillId === "placeholder-blue-mantle-5").length, mantles.length);
    };
    expect(blueMantles({ ...settings, rareSkillChance: 0 })).toBe(0);
    expect(blueMantles({ ...settings, rareSkillChance: 0.1 })).toBeCloseTo(0.1, 1);
    expect(blueMantles({ ...settings, rareSkillChance: 1 })).toBe(1);
  });

  test("no creature has more than two rare parts, and every part has one as often as any other", () => {
    // Every class has a rare skill on every part, the table allows them all, and the chance is certain.
    const rareOf = (classId: string, part: string) => `${classId}-${part}-made-up-rare`;
    const withRares = classes.map((one) => ({
      ...one,
      skills: [...one.skills, ...BODY_PARTS.map((part) => ({ id: rareOf(one.id, part), classId: one.id, part, rare: true, tier: 3 }))],
    }));
    const all = { ...table, rareSkillIds: classes.flatMap(({ id }) => BODY_PARTS.map((part) => rareOf(id, part))) };
    const isRare = (creature: WildCreature, part: BodyPart) => creature.genes[part].skillId.endsWith("-made-up-rare");
    const groups = (rareSkillChance: number) =>
      Array.from({ length: SEEDS }, (_, seed) => makeWildGroup(all, withRares, { ...settings, rareSkillChance }, seededRandom(seed)));

    const certain = groups(1).flat();
    for (const creature of certain) expect(BODY_PARTS.filter((part) => isRare(creature, part))).toHaveLength(MOST_RARE_PARTS);
    for (const part of BODY_PARTS) expect(share(certain.filter((creature) => isRare(creature, part)).length, certain.length)).toBeCloseTo(0.5, 1);

    // With a smaller chance some have none, some one and some two, and still none has more.
    const counts = new Set(groups(0.5).flat().map((creature) => BODY_PARTS.filter((part) => isRare(creature, part)).length));
    expect([...counts].sort()).toEqual([0, 1, 2]);

    // A creature that is full changes nothing for the rest: without the chance, the ordinary parts are the same.
    const none = groups(0);
    groups(1).forEach((group, seed) => {
      expect(none[seed]).toHaveLength(group.length);
      group.forEach((creature, index) => {
        for (const part of BODY_PARTS) {
          if (!isRare(creature, part)) expect(none[seed][index].genes[part]).toEqual(creature.genes[part]);
          expect(isRare(none[seed][index], part)).toBe(false);
        }
      });
    });
  });

  test("with no chance of one, the same seed gives the same group with an ordinary skill of the same class and part instead", () => {
    const all = { ...table, exGenes: 2, rareSkillIds: RARE_SKILL_IDS };
    const withRares = manyGroups(all, often);
    const without = manyGroups(all, { ...often, rareSkillChance: 0 });
    let swapped = 0;
    withRares.forEach((group, seed) => {
      expect(without[seed]).toHaveLength(group.length);
      group.forEach((creature, index) => {
        const other = without[seed][index];
        expect(other.style).toBe(creature.style);
        for (const part of BODY_PARTS) {
          const [was, is] = [creature, other].map((one) => skillById.get(one.genes[part].skillId)!);
          expect(is.rare).toBe(false);
          expect(other.genes[part].ex).toBe(creature.genes[part].ex);
          if (!was.rare) expect(is.id).toBe(was.id);
          else {
            swapped += 1;
            expect([is.classId, is.part]).toEqual([was.classId, was.part]);
          }
        }
      });
    });
    expect(swapped).toBeGreaterThan(0);
  });
});

describe("the same seed gives the same group (battle.md 2.2)", () => {
  test("same table, same seed, same group", () => {
    for (let seed = 0; seed < 50; seed += 1) {
      const first = makeWildGroup(table, classes, settings, seededRandom(seed));
      const second = makeWildGroup(table, classes, settings, seededRandom(seed));
      expect(second).toEqual(first);
    }
  });

  test("different seeds give different groups", () => {
    const groups = new Set(manyGroups(table, settings, 50).map((group) => JSON.stringify(group)));
    expect(groups.size).toBeGreaterThan(25);
  });

  test("the table and the classes are left as they were", () => {
    const tableBefore = JSON.stringify(table);
    const classesBefore = JSON.stringify(classes);
    manyGroups(table, settings, 50);
    expect(JSON.stringify(table)).toBe(tableBefore);
    expect(JSON.stringify(classes)).toBe(classesBefore);
  });
});

describe("a table that cannot be used is refused with a plain error", () => {
  const refuses = (changed: Partial<EncounterTable>, message: string, withClasses: readonly WildGroupClass[] = classes) => {
    const broken = { ...table, ...changed };
    expect(() => checkEncounterTable(broken, withClasses)).toThrow(message);
    expect(() => makeWildGroup(broken, withClasses, settings, seededRandom(1))).toThrow(message);
  };
  const red = (weight = 1, style: WildStyle = "hunter") => ({ classId: "placeholder-red", style, weight });

  test("the placeholder table itself passes", () => {
    expect(() => checkEncounterTable(table, classes)).not.toThrow();
  });

  test("a table with no creatures", () => {
    refuses({ creatures: [] }, "The encounter table placeholder-table lists no creatures.");
  });

  test("a class id that does not exist", () => {
    refuses(
      { creatures: [{ classId: "no-such-class", style: "hunter", weight: 1 }] },
      "lists the class no-such-class, which does not exist.",
    );
  });

  test("a style that does not exist", () => {
    refuses(
      { creatures: [{ classId: "placeholder-red", style: "sleepy" as WildStyle, weight: 1 }] },
      "gives placeholder-red the style sleepy, which does not exist.",
    );
    expect(WILD_STYLES).toEqual(["hunter", "guardian", "disruptor", "erratic"]);
  });

  test("the same class and style listed twice", () => {
    refuses({ creatures: [red(), red(2)] }, "lists placeholder-red with the style hunter twice.");
  });

  test.each([0, -1, Number.NaN, Number.POSITIVE_INFINITY])("a creature weight of %d", (weight) => {
    refuses({ creatures: [red(weight)] }, "a weight must be above zero.");
  });

  test("a table with no group sizes", () => {
    refuses({ groupSizes: [] }, "lists no group sizes.");
  });

  test.each([0, 4, 1.5, -1])("a group size of %d, outside one to three", (size) => {
    refuses({ groupSizes: [{ size, weight: 1 }] }, "A wild group is from 1 to 3 creatures.");
  });

  test("the same group size listed twice", () => {
    refuses(
      {
        groupSizes: [
          { size: 2, weight: 1 },
          { size: 2, weight: 3 },
        ],
      },
      "lists the group size 2 twice.",
    );
  });

  test("a group size weight that is not above zero", () => {
    refuses({ groupSizes: [{ size: 1, weight: 0 }] }, "a weight must be above zero.");
  });

  test("a rare skill that does not exist", () => {
    refuses({ rareSkillIds: ["no-such-skill"] }, "allows the rare skill no-such-skill, which does not exist.");
  });

  test("a skill listed as rare that is not rare", () => {
    refuses(
      { rareSkillIds: ["placeholder-red-arms-1"] },
      "allows placeholder-red-arms-1 as a rare skill, but that skill is not rare.",
    );
  });

  test("a rare skill of a class that is not in the table", () => {
    refuses(
      { creatures: [red()], rareSkillIds: ["placeholder-blue-mantle-5"] },
      "allows the rare skill placeholder-blue-mantle-5, but its class placeholder-blue is not in the table.",
    );
  });

  test("a favoured class that does not exist (battle.md 6.2)", () => {
    refuses({ favouredClassId: "no-such-class" }, "favours the class no-such-class, which does not exist.");
  });

  test("a table does not have to name a favoured class", () => {
    expect(() => checkEncounterTable({ ...table, favouredClassId: undefined }, classes)).not.toThrow();
  });

  test.each([-0.1, 1.1, Number.NaN])("a sharpness of %d (battle.md 2.1)", (sharpness) => {
    refuses({ sharpness }, "needs a sharpness from 0 to 1.");
  });

  test("a capture modifier that is not a number", () => {
    refuses({ captureModifier: Number.NaN }, "needs a capture modifier that is a number.");
  });

  test("an EX value below zero", () => {
    refuses({ exValue: -1 }, "needs an EX value of 0 or more.");
  });

  test.each([-1, 5, 2.5])("%d EX genes", (exGenes) => {
    refuses({ exGenes }, "must say how many genes are EX as a whole number from 0 to 4.");
  });

  test("a table with no id or no region", () => {
    refuses({ id: "" }, "An encounter table needs an id and the id of its region.");
    refuses({ regionId: "" }, "An encounter table needs an id and the id of its region.");
  });

  test("a class with no skill for one of its parts", () => {
    const noRedTail = classes.map((creatureClass) => ({
      ...creatureClass,
      skills: creatureClass.skills.filter((skill) => !(skill.classId === "placeholder-red" && skill.part === "tail")),
    }));
    refuses({}, "lists the class placeholder-red, which has no ordinary skill it can use for the tail.", noRedTail);
  });

  test("a part whose only skill is rare, even when the table allows it: a player below the level could not meet it", () => {
    const onlyRareGreenTail = classes.map((creatureClass) => ({
      ...creatureClass,
      skills: creatureClass.skills.filter(
        (skill) => !(skill.classId === "placeholder-green" && skill.part === "tail" && !skill.rare),
      ),
    }));
    refuses({}, "which has no ordinary skill it can use for the tail.", onlyRareGreenTail);
    const allowed = { rareSkillIds: ["placeholder-green-tail-3"] };
    refuses(allowed, "which has no ordinary skill it can use for the tail.", onlyRareGreenTail);
  });
});

describe("settings", () => {
  test.each([
    { ...settings, mixedPartChance: -0.1, rareSkillChance: 0.1 },
    { ...settings, mixedPartChance: 1.1, rareSkillChance: 0.1 },
    { ...settings, mixedPartChance: 0.2, rareSkillChance: -0.1 },
    { ...settings, mixedPartChance: 0.2, rareSkillChance: 1.1 },
    { ...settings, mixedPartChance: Number.NaN, rareSkillChance: 0.1 },
  ])("a setting outside 0 to 1 is refused: %o", (broken) => {
    expect(() => makeWildGroup(table, classes, broken, seededRandom(1))).toThrow(
      "Every wild group setting must be from 0 to 1.",
    );
  });

  test("the starting settings are the stand-in numbers", () => {
    expect(settings).toEqual({
      mixedPartChance: 0.2,
      rareSkillChance: 0.08,
      homeClassChance: 0.75,
      awaySkillWeight: { 1: 0.35, 2: 0.12 },
      homeRareChance: 0.035,
      strayRareChance: 0.007,
    });
  });
});

describe("the placeholder table works end to end", () => {
  test("it gives a full wild group, ready for a fight", () => {
    const group = makeWildGroup(table, classes, settings, seededRandom(102));
    expect(group.length).toBeGreaterThanOrEqual(1);
    expect(group.length).toBeLessThanOrEqual(MOST_WILD_CREATURES);
    for (const creature of group) {
      expect(WILD_STYLES).toContain(creature.style);
      const found = classOf(creature);
      expect(["placeholder-red", "placeholder-blue", "placeholder-green", WANDERYN_CLASS_ID]).toContain(found.classId);
      for (const part of BODY_PARTS) {
        const skill = skillById.get(creature.genes[part].skillId)!;
        expect(skill.part).toBe(part);
        expect(creature.genes[part].ex).toBe(false);
        expect(creature.genes[part].exPoints).toBe(0);
      }
    }
  });

  test("it also works with classes in the shared shape", () => {
    const fromPlaceholder = makeWildGroup(table, classes, settings, seededRandom(7));
    const fromShared = makeWildGroup(table, sharedClasses, settings, seededRandom(7));
    expect(fromShared).toEqual(fromPlaceholder);
  });
});

describe("the first map", () => {
  test("a group there is always one creature, and nothing else about the table changes", () => {
    const first = tableOnMap(table, START_MAP);
    expect(manyGroups(first).every((group) => group.length === 1)).toBe(true);
    expect({ ...first, groupSizes: table.groupSizes }).toEqual(table);
  });

  test("every other map uses the table as it is, also the same map of another region", () => {
    expect(tableOnMap(table, { ...START_MAP, map: { x: 0, y: 1 } })).toBe(table);
    expect(tableOnMap(table, { ...START_MAP, region: { x: 2, y: 1 } })).toBe(table);
  });
});

describe("who lives on a map (every-map-has-its-own-creatures)", () => {
  const classIds = ["placeholder-red", "placeholder-blue", "placeholder-green"];
  const everything = classes.flatMap(({ skills }) => skills);
  const rareOf = (classId: string) => everything.filter((skill) => skill.rare && skill.classId === classId).map(({ id }) => id);
  const ordinary = (classId: string) => everything.filter((skill) => !skill.rare && skill.classId === classId).map(({ id }) => id);
  const atRed = { map: { x: 0, y: 0 }, classIds: ["placeholder-red"], skillIds: ordinary("placeholder-red").filter((id) => id.endsWith("-1")), rareSkillIds: rareOf("placeholder-red").slice(0, 1) };
  const rest = {
    map: { x: 1, y: 0 },
    classIds: ["placeholder-blue", "placeholder-green"],
    skillIds: classIds.flatMap(ordinary).filter((id) => !atRed.skillIds.includes(id)),
    rareSkillIds: classIds.flatMap(rareOf).filter((id) => !atRed.rareSkillIds.includes(id)),
  };
  const withHomes: EncounterTable = { ...table, rareSkillIds: classIds.flatMap(rareOf), homes: [atRed, rest] };
  const wild = (home: typeof atRed, using = settings, from = withHomes) =>
    Array.from({ length: 4000 }, (_, seed) => makeWildGroup(from, classes, using, seededRandom(seed + 1), home)).flat();
  const skillsOf = (creatures: ReturnType<typeof wild>) => creatures.flatMap(({ genes }) => BODY_PARTS.map((part) => genes[part].skillId));
  const often = (creatures: ReturnType<typeof wild>, test: (id: string) => boolean) => share(skillsOf(creatures).filter(test).length, creatures.length);

  test("most creatures are of the classes that live there, and some of every other", () => {
    const here = wild(atRed).map((creature) => classOf(creature).classId);
    expect(share(here.filter((id) => id === "placeholder-red").length, here.length)).toBeGreaterThan(0.6);
    for (const classId of classIds) expect(here).toContain(classId);
  });

  test("a skill turns up more where it is at home", () => {
    const home = (id: string) => atRed.skillIds.includes(id);
    const away = (id: string) => ordinary("placeholder-red").includes(id) && !home(id);
    const here = wild(atRed);
    expect(often(here, home)).toBeGreaterThan(often(here, away));
    expect(often(here, away)).toBeGreaterThan(0);
  });

  test("a rare skill is found where it hides, and hardly ever anywhere else", () => {
    const hidden = (id: string) => id === atRed.rareSkillIds[0];
    const [there, elsewhere] = [often(wild(atRed), hidden), often(wild(rest), hidden)];
    expect(Math.abs(there - settings.homeRareChance)).toBeLessThan(0.012);
    expect(elsewhere).toBeLessThan(settings.strayRareChance);
    // On the class it belongs to, so that what a player meets there is worth catching.
    for (const creature of wild(atRed).filter((one) => skillsOf([one]).some(hidden))) expect(BODY_PARTS.filter((part) => creature.genes[part].skillId.includes("red")).length).toBeGreaterThan(0);
  });

  test("never more than two rare parts, however lucky", () => {
    const rares = new Set(classIds.flatMap(rareOf));
    for (const creature of wild(rest, { ...settings, homeRareChance: 1, strayRareChance: 1 })) expect(skillsOf([creature]).filter((id) => rares.has(id)).length).toBeLessThanOrEqual(2);
  });

  test("before a rare skill is open to a player it is not there, and the rest of the creature is the same", () => {
    const luck = { ...settings, homeRareChance: 0.5 };
    const closed = wild(atRed, { ...luck, rareSkillChance: 0 });
    expect(often(closed, (id) => classIds.flatMap(rareOf).includes(id))).toBe(0);
    const open = wild(atRed, luck);
    expect(open).toHaveLength(closed.length);
    expect(often(open, (id) => atRed.rareSkillIds.includes(id))).toBeGreaterThan(0.4);
  });

  test.each([
    ["a rare skill that hides nowhere", { homes: [atRed, { ...rest, rareSkillIds: rest.rareSkillIds.slice(1) }] }, "hides on no map"],
    ["a skill that is at home nowhere", { homes: [atRed, { ...rest, skillIds: [] }] }, "at home on no map"],
    ["a rare skill among the ordinary ones", { homes: [{ ...atRed, skillIds: atRed.rareSkillIds }, rest] }, "not an ordinary skill"],
    ["two homes for one map", { homes: [atRed, { ...rest, map: atRed.map }] }, "two homes"],
  ])("a table with %s is refused", (_, more, message) => {
    expect(() => checkEncounterTable({ ...withHomes, ...more }, classes)).toThrow(message);
  });
});
