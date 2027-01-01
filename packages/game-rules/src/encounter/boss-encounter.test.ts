import { describe, expect, test } from "vitest";
import { BODY_PARTS, type Creature } from "../../../contracts/src/index.ts";
import { classAndStats, STARTING_CREATURE_STAT_SETTINGS } from "../creature/class-and-stats";
import { PLACEHOLDER_BOSS, PLACEHOLDER_BOSS_SKILL } from "../placeholders/placeholder-boss";
import { PLACEHOLDER_CLASSES, PLACEHOLDER_SKILLS } from "../placeholders/placeholder-classes";
import {
  bossEncounterProblems,
  bossGroup,
  bossPlace,
  classesForBoss,
  isBossEncounter,
  type BossEncounter,
  type BossGroupCreature,
} from "./boss-encounter";

// Every test uses the made-up placeholder classes and the made-up placeholder boss, or a changed copy of it.
const classes = PLACEHOLDER_CLASSES;
const boss = PLACEHOLDER_BOSS;
const [theBoss, blueEscort, greenEscort] = boss.creatures;

const problemsOf = (entry: unknown) => bossEncounterProblems(entry, classes);
/** The placeholder boss with one of its creatures changed. */
const withCreature = (place: number, change: Partial<BossGroupCreature>): BossEncounter => ({
  ...boss,
  creatures: boss.creatures.map((creature, index) => (index === place ? { ...creature, ...change } : creature)),
});
/** A creature's genes with one part changed. */
const withGene = (creature: BossGroupCreature, part: (typeof BODY_PARTS)[number], gene: Partial<Creature["genes"]["arms"]>) => ({
  ...creature.genes,
  [part]: { ...creature.genes[part], ...gene },
});

describe("the placeholder boss", () => {
  test("can be used with the placeholder classes", () => {
    expect(problemsOf(boss)).toEqual([]);
    expect(isBossEncounter(boss, classes)).toBe(true);
  });

  test("is one boss and two escorts, and only the boss carries the skill no class has", () => {
    expect(boss.creatures.map((creature) => creature.role)).toEqual(["boss", "escort", "escort"]);
    expect(bossPlace(boss)).toBe(0);
    expect(PLACEHOLDER_SKILLS.some((skill) => skill.id === PLACEHOLDER_BOSS_SKILL.id)).toBe(false);
    expect(theBoss.genes.arms.skillId).toBe(PLACEHOLDER_BOSS_SKILL.id);
    for (const escort of [blueEscort, greenEscort]) {
      for (const part of BODY_PARTS) expect(PLACEHOLDER_SKILLS.map((skill) => skill.id)).toContain(escort.genes[part].skillId);
    }
  });

  test("cannot be mistaken for real content: its id and its own skill say placeholder", () => {
    expect(boss.id.startsWith("placeholder-")).toBe(true);
    for (const skill of boss.ownSkills) {
      expect(skill.id.startsWith("placeholder-")).toBe(true);
      expect(skill.name.startsWith("Placeholder ")).toBe(true);
    }
  });
});

describe("what the battle is given", () => {
  test("the group is the same creatures in the same order, with their genes and styles and nothing else", () => {
    expect(bossGroup(boss)).toEqual(boss.creatures.map(({ genes, style }) => ({ genes, style })));
  });

  test("the boss can be read with its own skills added to their class, and with nothing else it cannot", () => {
    const forBoss = classesForBoss(classes, boss);
    expect(classAndStats(theBoss.genes, forBoss, STARTING_CREATURE_STAT_SETTINGS)).toMatchObject({
      classId: "placeholder-red",
      matchingParts: 4,
    });
    expect(() => classAndStats(theBoss.genes, classes, STARTING_CREATURE_STAT_SETTINGS)).toThrow();
    // The real class list is left as it was.
    expect(classes.flatMap((creatureClass) => creatureClass.skills)).not.toContainEqual(PLACEHOLDER_BOSS_SKILL);
    expect(forBoss.find((creatureClass) => creatureClass.id === "placeholder-red")!.skills).toContainEqual(PLACEHOLDER_BOSS_SKILL);
  });
});

describe("an entry that cannot be used says why, in plain words", () => {
  test.each([
    ["nothing at all", null],
    ["a list", [boss]],
    ["a word", "boss"],
  ])("%s is not an entry", (_name, entry) => {
    expect(problemsOf(entry)).toEqual(["A boss entry must be a list of named fields."]);
    expect(isBossEncounter(entry, classes)).toBe(false);
  });

  test("it needs an id", () => {
    expect(problemsOf({ ...boss, id: "" })).toEqual(["A boss entry needs an id: the name the map uses for it."]);
  });

  test.each([-0.1, 1.1, Number.NaN, "high"])("a sharpness of %s is refused", (sharpness) => {
    expect(problemsOf({ ...boss, sharpness })).toEqual(["A boss entry needs a sharpness from 0 to 1."]);
  });

  test("it needs a capture modifier that is a number", () => {
    expect(problemsOf({ ...boss, captureModifier: undefined })).toEqual(["A boss entry needs a capture modifier that is a number."]);
    expect(problemsOf({ ...boss, captureModifier: Number.POSITIVE_INFINITY })).toHaveLength(1);
    // Taking points away is a number too.
    expect(problemsOf({ ...boss, captureModifier: -0.1 })).toEqual([]);
  });

  test("it needs an EX value of 0 or more", () => {
    expect(problemsOf({ ...boss, exValue: -1 })).toEqual(["A boss entry needs an EX value of 0 or more."]);
    expect(problemsOf({ ...boss, exValue: 0 })).toEqual([]);
  });

  test("there is room for special rules, and version 1 refuses any", () => {
    expect(problemsOf({ ...boss, specialRules: [] })).toEqual([]);
    expect(problemsOf({ ...boss, specialRules: [{ kind: "extra-turn" }] })).toEqual([
      "A boss entry cannot carry special rules yet: version 1 has none.",
    ]);
  });

  test("a group is from one to three creatures", () => {
    const sentence = "A boss group has from 1 to 3 creatures.";
    expect(problemsOf({ ...boss, creatures: [] })).toContain(sentence);
    expect(problemsOf({ ...boss, creatures: [theBoss, blueEscort, greenEscort, greenEscort] })).toContain(sentence);
    expect(problemsOf({ ...boss, creatures: undefined })).toContain(sentence);
    // A boss with no escort is still a group. Whether it may have none is a limit (./boss-limits.ts).
    expect(problemsOf({ ...boss, creatures: [theBoss] })).toEqual([]);
  });

  test("exactly one creature is the boss", () => {
    const sentence = "A boss group has exactly one creature marked as the boss.";
    expect(problemsOf(withCreature(0, { role: "escort", genes: blueEscort.genes }))).toContain(sentence);
    expect(problemsOf(withCreature(1, { role: "boss" }))).toEqual([sentence]);
  });

  test("every creature is the boss or an escort, and has a style that exists", () => {
    expect(problemsOf(withCreature(1, { role: "pet" as BossGroupCreature["role"] }))).toEqual([
      "Creature number 2 of the boss group must be marked as the boss or as an escort.",
    ]);
    expect(problemsOf(withCreature(2, { style: "sleepy" as BossGroupCreature["style"] }))).toEqual([
      "Creature number 3 of the boss group needs one of the styles: hunter, guardian, disruptor, erratic.",
    ]);
  });

  test("every creature has a gene on every part, with no EX points", () => {
    const { tail: _tail, ...noTail } = blueEscort.genes;
    expect(problemsOf(withCreature(1, { genes: noTail as Creature["genes"] }))).toEqual([
      "Creature number 2 of the boss group needs a gene for the tail: a skill, and whether it is EX.",
    ]);
    expect(problemsOf(withCreature(1, { genes: withGene(blueEscort, "tail", { exPoints: 40 }) }))).toEqual([
      "Creature number 2 of the boss group must have 0 EX points on the tail: a wild creature earns none.",
    ]);
    // A gene may be EX: the mark alone says it uses the EX version.
    expect(problemsOf(withCreature(1, { genes: withGene(blueEscort, "tail", { ex: true }) }))).toEqual([]);
  });

  test("every gene carries a skill that exists, on the part it belongs to", () => {
    expect(problemsOf(withCreature(2, { genes: withGene(greenEscort, "mantle", { skillId: "no-such-skill" }) }))).toEqual([
      "Creature number 3 of the boss group has a skill on the mantle that does not exist: no-such-skill.",
    ]);
    expect(problemsOf(withCreature(2, { genes: withGene(greenEscort, "mantle", { skillId: "placeholder-green-arms-1" }) }))).toEqual([
      "Creature number 3 of the boss group has the skill placeholder-green-arms-1 on the mantle, where it does not belong.",
    ]);
  });

  test("an escort can never carry one of the boss's own skills", () => {
    const stolen = withCreature(1, { genes: withGene(blueEscort, "arms", { skillId: PLACEHOLDER_BOSS_SKILL.id }) });
    expect(problemsOf(stolen)).toEqual([
      "Creature number 2 of the boss group is an escort, so it cannot carry the boss's own skill placeholder-boss-arms-1.",
    ]);
  });

  test("each of the boss's own skills is on the boss", () => {
    const stray = { ...PLACEHOLDER_BOSS_SKILL, id: "placeholder-boss-tail-1", part: "tail" as const };
    expect(problemsOf({ ...boss, ownSkills: [...boss.ownSkills, stray] })).toEqual([
      "The boss's own skill placeholder-boss-tail-1 is not on the boss.",
    ]);
  });

  test("an own skill is in the agreed shape of a skill, so it is built from the menu of effects", () => {
    expect(problemsOf({ ...boss, ownSkills: undefined })).toContain(
      "A boss entry needs a list of the boss's own skills. The list may be empty.",
    );
    const offTheMenu = { ...PLACEHOLDER_BOSS_SKILL, effects: [{ effect: "meteor", strength: 500 }] };
    const problems = problemsOf({ ...boss, ownSkills: [offTheMenu] });
    expect(problems[0]).toBe("The boss's own skill number 1 is not in the agreed shape of a skill. Look at: effects.");
    // What was written is never repeated back.
    expect(problems.join(" ")).not.toContain("meteor");
    expect(problems.join(" ")).not.toContain("500");
  });

  test("an own skill cannot share an id with a player's skill, the plain attack or another own skill", () => {
    const called = (id: string) => ({ ...PLACEHOLDER_BOSS_SKILL, id });
    const carrying = (id: string) => withCreature(0, { genes: withGene(theBoss, "arms", { skillId: id }) });

    expect(problemsOf({ ...carrying("placeholder-red-arms-1"), ownSkills: [called("placeholder-red-arms-1")] })).toEqual([
      "The boss's own skill number 1 has the id of a skill a player can have: placeholder-red-arms-1.",
    ]);
    expect(problemsOf({ ...carrying("plain-attack"), ownSkills: [called("plain-attack")] })).toEqual([
      "The boss's own skill number 1 has the id of the plain attack.",
    ]);
    expect(problemsOf({ ...boss, ownSkills: [PLACEHOLDER_BOSS_SKILL, PLACEHOLDER_BOSS_SKILL] })).toEqual([
      "The boss's own skill number 2 has the same id as another of the boss's own skills: placeholder-boss-arms-1.",
    ]);
  });

  test("an own skill belongs to a class that exists", () => {
    expect(problemsOf({ ...boss, ownSkills: [{ ...PLACEHOLDER_BOSS_SKILL, classId: "placeholder-purple" }] })).toEqual([
      "The boss's own skill number 1 belongs to the class placeholder-purple, which does not exist.",
    ]);
  });

  test("every problem is listed, not only the first", () => {
    expect(problemsOf({ ...boss, id: "", sharpness: 2, exValue: -1 })).toHaveLength(3);
  });
});

describe("what a boss is called, and the line on its tile", () => {
  test("both may be left out, and both may be written", () => {
    expect(problemsOf(boss)).toEqual([]);
    expect(problemsOf({ ...boss, name: "Test Boss", tileLine: "Something is here." })).toEqual([]);
  });

  test("one that is empty, too long or not a text is refused", () => {
    expect(problemsOf({ ...boss, name: " " })).toEqual(["A boss entry's name must be from 1 to 20 letters, or left out."]);
    expect(problemsOf({ ...boss, name: 3 })).toHaveLength(1);
    expect(problemsOf({ ...boss, tileLine: "a".repeat(91) })).toEqual(["A boss entry's line for its tile must be from 1 to 90 letters, or left out."]);
  });
});
