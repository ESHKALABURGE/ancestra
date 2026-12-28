import { describe, expect, test } from "vitest";
import { BODY_PARTS, type BodyPart, type Creature, type CreatureClass } from "../../../contracts/src/index.ts";
import {
  classAndPurity,
  classAndStats,
  STARTING_CLASS_STARTS,
  STARTING_PLAIN_STATS,
  STARTING_CLASS_BONUSES,
  STARTING_CREATURE_STAT_SETTINGS as settings,
  statsFor,
  WANDERYN_CLASS_ID,
  type CreatureStatSettings,
} from "./class-and-stats";

// MADE-UP TEST CONTENT. The class ids are Jason's real ones, plus one placeholder class with no bonus.
// The skills are invented: two per part for each class, named `<class>-<part>-1` and `<class>-<part>-2`.
const CLASS_IDS = ["emberoth", "gravorn", "thalune", "zephyrn", "noctharn", "briaroth", "placeholder-red"];
const classes: CreatureClass[] = CLASS_IDS.map((classId) => ({
  id: classId,
  name: classId,
  theme: "made up for this test",
  bonus: {},
  skills: BODY_PARTS.flatMap((part) =>
    [1, 2].map((number) => ({
      id: `${classId}-${part}-${number}`,
      classId,
      part,
      name: `${classId} ${part} ${number}`,
      tier: 1,
      rare: false,
      target: "oneEnemy" as const,
      effects: [{ effect: "strike" as const, strength: 10 }] as [{ effect: "strike"; strength: number }],
      exEffects: [{ effect: "strike" as const, strength: 12 }] as [{ effect: "strike"; strength: number }],
    })),
  ),
}));

type Genes = Creature["genes"];

/** Five genes, one class id for each part in the order crown, eyes, arms, mantle, tail. Skill `number` of each. */
function genes(classIds: string[], number = 1): Genes {
  const entries = BODY_PARTS.map((part, index) => [part, { skillId: `${classIds[index]}-${part}-${number}`, ex: false, exPoints: 0 }]);
  return Object.fromEntries(entries) as Genes;
}

/** Five genes with `matching` parts from one class and the rest from two other classes. */
function withMatching(classId: string, matching: number): Genes {
  const others = CLASS_IDS.filter((other) => other !== classId);
  return genes(BODY_PARTS.map((_, index) => (index < matching ? classId : others[index % 2])));
}

const plainStats = { ...STARTING_PLAIN_STATS, luck: 0.1 };
/** What a class starts from before its bonus: the plain stats with its own Health and Attack. */
const startOf = (classId: string) => ({ ...plainStats, ...STARTING_CLASS_STARTS[classId] });
const E = "emberoth";
const G = "gravorn";
const T = "thalune";
const Z = "zephyrn";
const N = "noctharn";

describe("class and purity (creatures.md 1.3)", () => {
  test.each([
    { split: "5", parts: [E, E, E, E, E], classId: E, matchingParts: 5, purity: 1 },
    { split: "4-1", parts: [E, E, G, E, E], classId: E, matchingParts: 4, purity: 0.8 },
    { split: "3-2", parts: [E, G, E, G, E], classId: E, matchingParts: 3, purity: 0.6 },
    { split: "3-1-1", parts: [T, E, G, E, E], classId: E, matchingParts: 3, purity: 0.6 },
    { split: "2-2-1", parts: [E, E, T, T, G], classId: WANDERYN_CLASS_ID, matchingParts: 0, purity: 0 },
    { split: "2-1-1-1", parts: [E, E, T, G, Z], classId: WANDERYN_CLASS_ID, matchingParts: 0, purity: 0 },
    { split: "1-1-1-1-1", parts: [E, G, T, Z, N], classId: WANDERYN_CLASS_ID, matchingParts: 0, purity: 0 },
  ])("a $split split is a $classId with $matchingParts matching parts", ({ parts, classId, matchingParts, purity }) => {
    expect(classAndPurity(genes(parts), classes, settings)).toEqual({ classId, matchingParts, purity });
  });

  test("the examples in the design note", () => {
    expect(classAndPurity(genes([E, E, E, T, G]), classes, settings).classId).toBe(E);
    expect(classAndPurity(genes([E, E, T, T, G]), classes, settings).classId).toBe(WANDERYN_CLASS_ID);
  });

  test("which parts match does not matter, only how many", () => {
    const expected = { classId: G, matchingParts: 3, purity: 0.6 };
    expect(classAndPurity(genes([G, G, G, E, T]), classes, settings)).toEqual(expected);
    expect(classAndPurity(genes([E, T, G, G, G]), classes, settings)).toEqual(expected);
    expect(classAndPurity(genes([G, E, G, T, G]), classes, settings)).toEqual(expected);
  });

  test("a class with no bonus is still a class", () => {
    const found = classAndPurity(withMatching("placeholder-red", 4), classes, settings);
    expect(found).toEqual({ classId: "placeholder-red", matchingParts: 4, purity: 0.8 });
  });

  test("a gene whose skill is unknown is an error", () => {
    const creature = genes([E, E, E, E, E]);
    creature.tail = { ...creature.tail, skillId: "no-such-skill" };
    expect(() => classAndPurity(creature, classes, settings)).toThrow("No skill has the id no-such-skill.");
    expect(() => classAndStats(creature, classes, settings)).toThrow("No skill has the id no-such-skill.");
    expect(() => classAndStats(genes([E, E, E, E, E]), [], settings)).toThrow("No skill has the id");
  });

  test("a skill on the wrong part is an error", () => {
    const creature = genes([E, E, E, E, E]);
    creature.tail = { ...creature.tail, skillId: "emberoth-crown-1" };
    expect(() => classAndPurity(creature, classes, settings)).toThrow("does not belong on the tail");
  });

  test("a Wanderyn skill is an error, because a Wanderyn has no parts of its own", () => {
    const wanderyn: CreatureClass = {
      ...classes[0],
      id: WANDERYN_CLASS_ID,
      skills: classes[0].skills.map((skill) => ({ ...skill, id: `wanderyn-${skill.part}`, classId: WANDERYN_CLASS_ID })),
    };
    const creature = genes([E, E, E, E, E]);
    creature.crown = { ...creature.crown, skillId: "wanderyn-crown" };
    expect(() => classAndPurity(creature, [...classes, wanderyn], settings)).toThrow("cannot be a Wanderyn skill");
  });
});

describe("the class bonuses (creatures.md 3.2)", () => {
  // Jason's starting numbers (creatures.md 6.1): Defense and Speed 100, and each class's own Health and Attack.
  test.each([
    { classId: "emberoth", stat: "attack", at3: 115.5, at4: 126, at5: 136.5 },
    { classId: "gravorn", stat: "defense", at3: 103.5, at4: 107, at5: 110.5 },
    { classId: "zephyrn", stat: "speed", at3: 104, at4: 108, at5: 112 },
    { classId: "briaroth", stat: "health", at3: 99, at4: 108, at5: 117 },
    { classId: "noctharn", stat: "luck", at3: 0.25, at4: 0.4, at5: 0.55 },
  ] as const)("$classId gets its bonus on $stat and on nothing else", ({ classId, stat, at3, at4, at5 }) => {
    for (const [matching, expected] of [[3, at3], [4, at4], [5, at5]] as const) {
      const result = classAndStats(withMatching(classId, matching), classes, settings);
      expect(result.classId).toBe(classId);
      expect(result.matchingParts).toBe(matching);
      expect(result.stats).toEqual({ ...startOf(classId), [stat]: expected });
      expect(result.teamHealingShare).toBe(0);
    }
  });

  test("thalune heals its team for a share of the damage it deals, and its stats stay as it starts", () => {
    for (const [matching, share] of [[3, 0.06], [4, 0.12], [5, 0.18]] as const) {
      const result = classAndStats(withMatching("thalune", matching), classes, settings);
      expect(result.stats).toEqual(startOf("thalune"));
      expect(result.teamHealingShare).toBe(share);
    }
  });

  test("a creature with no Luck bonus lands a lucky hit on 1 hit in 10", () => {
    expect(classAndStats(withMatching("emberoth", 5), classes, settings).stats.luck).toBe(0.1);
  });

  test("every Wanderyn has the plain stats", () => {
    for (const parts of [[E, E, T, T, G], [E, E, T, G, Z], [E, G, T, Z, N]]) {
      const result = classAndStats(genes(parts), classes, settings);
      expect(result).toEqual({
        classId: WANDERYN_CLASS_ID,
        matchingParts: 0,
        purity: 0,
        stats: plainStats,
        teamHealingShare: 0,
      });
    }
  });

  test("a class with no bonus in the table has the plain stats", () => {
    for (const matching of [3, 4, 5]) {
      const result = classAndStats(withMatching("placeholder-red", matching), classes, settings);
      expect(result.classId).toBe("placeholder-red");
      expect(result.stats).toEqual(plainStats);
      expect(result.teamHealingShare).toBe(0);
    }
  });
});

describe("where stats come from (creatures.md 3.4)", () => {
  test("parts that do not match add nothing", () => {
    // Three Emberoth parts with two Gravorn parts: Attack +10%, and no Defense from the Gravorn parts.
    const withGravorn = classAndStats(genes([E, E, E, G, G]), classes, settings);
    const withZephyrn = classAndStats(genes([E, E, E, Z, Z]), classes, settings);
    expect(withGravorn.stats).toEqual({ ...startOf("emberoth"), attack: 115.5 });
    expect(withZephyrn.stats).toEqual(withGravorn.stats);
    expect(classAndStats(genes([E, E, E, E, G]), classes, settings).stats).toEqual({ ...startOf("emberoth"), attack: 126 });
  });

  test("two creatures of the same class and purity have the same stats, whatever their parts", () => {
    const first = classAndStats(genes([G, G, G, G, E], 1), classes, settings);
    const second = classAndStats(genes([T, G, G, G, G], 2), classes, settings);
    expect(first.classId).toBe(second.classId);
    expect(first.purity).toBe(second.purity);
    expect(second.stats).toEqual(first.stats);
    expect(second.teamHealingShare).toBe(first.teamHealingShare);
  });

  test("nothing is random: the same genes always give the same result", () => {
    const creature = genes([N, N, N, N, Z]);
    expect(classAndStats(creature, classes, settings)).toEqual(classAndStats(creature, classes, settings));
  });

  test("EX genes change nothing", () => {
    const plain = genes([Z, Z, Z, T, E]);
    const ex = Object.fromEntries(
      BODY_PARTS.map((part: BodyPart) => [part, { ...plain[part], ex: true, exPoints: 40 }]),
    ) as Genes;
    expect(classAndStats(ex, classes, settings)).toEqual(classAndStats(plain, classes, settings));
  });

  test("the stats can be worked out from the class and the matching parts alone", () => {
    expect(statsFor("briaroth", 4, settings)).toEqual({ stats: { ...startOf("briaroth"), health: 108 }, teamHealingShare: 0 });
    expect(statsFor(WANDERYN_CLASS_ID, 0, settings)).toEqual({ stats: plainStats, teamHealingShare: 0 });
    expect(() => statsFor("briaroth", 2, settings)).toThrow("from 3 to 5 matching parts, not 2");
    expect(() => statsFor("briaroth", 6, settings)).toThrow("from 3 to 5 matching parts, not 6");
  });
});

describe("the settings", () => {
  const change = (changes: Partial<CreatureStatSettings>): CreatureStatSettings => ({ ...settings, ...changes });

  test("the starting settings hold the agreed numbers", () => {
    expect(settings.partsNeededForClass).toBe(3);
    expect(settings.plainLuckyHitChance).toBe(0.1);
    expect(settings.plainStats).toBe(STARTING_PLAIN_STATS);
    expect(Object.keys(STARTING_CLASS_BONUSES).sort()).toEqual(
      ["briaroth", "emberoth", "gravorn", "noctharn", "thalune", "zephyrn"],
    );
    expect(Object.keys(STARTING_CLASS_BONUSES)).not.toContain(WANDERYN_CLASS_ID);
  });

  test("changing the parts needed for a class changes who is a Wanderyn", () => {
    const strict = change({ partsNeededForClass: 4 });
    expect(classAndStats(genes([E, E, E, G, G]), classes, settings).classId).toBe(E);
    expect(classAndStats(genes([E, E, E, G, G]), classes, strict)).toEqual({
      classId: WANDERYN_CLASS_ID,
      matchingParts: 0,
      purity: 0,
      stats: plainStats,
      teamHealingShare: 0,
    });
    expect(classAndStats(genes([E, E, E, E, G]), classes, strict).stats.attack).toBe(126);
  });

  test("changing the plain stats changes every creature with no numbers of its own", () => {
    const bigger = change({ plainStats: { health: 200, attack: 50, defense: 40, speed: 30 } });
    expect(classAndStats(genes([E, G, T, Z, N]), classes, bigger).stats).toEqual({
      health: 200,
      attack: 50,
      defense: 40,
      speed: 30,
      luck: 0.1,
    });
    // An Emberoth has its own Health and Attack, and takes the rest from the plain stats.
    expect(classAndStats(withMatching("emberoth", 5), classes, bigger).stats).toMatchObject({ health: 75, attack: 136.5, defense: 40, speed: 30 });
    const tuned = change({ classStarts: { ...STARTING_CLASS_STARTS, emberoth: { health: 60, attack: 200 } } });
    expect(classAndStats(withMatching("emberoth", 5), classes, tuned).stats).toMatchObject({ health: 60, attack: 260 });
  });

  test("changing the plain chance of a lucky hit changes everyone without a Luck bonus", () => {
    const luckier = change({ plainLuckyHitChance: 0.2 });
    expect(classAndStats(withMatching("gravorn", 3), classes, luckier).stats.luck).toBe(0.2);
    expect(classAndStats(withMatching("noctharn", 3), classes, luckier).stats.luck).toBe(0.25);
  });

  test("changing the bonus table changes the bonus", () => {
    const tuned = change({
      classBonuses: {
        ...STARTING_CLASS_BONUSES,
        emberoth: { kind: "raiseStat", stat: "attack", percent: { 3: 15, 4: 30, 5: 45 } },
        "placeholder-red": { kind: "teamHealing", percent: { 3: 1, 4: 2, 5: 3 } },
      },
    });
    expect(classAndStats(withMatching("emberoth", 4), classes, tuned).stats.attack).toBe(136.5);
    expect(classAndStats(withMatching("placeholder-red", 5), classes, tuned).teamHealingShare).toBe(0.03);
    expect(classAndStats(withMatching("gravorn", 4), classes, tuned).stats.defense).toBe(107);
  });

  test("settings that make no sense are refused", () => {
    const creature = genes([E, E, E, E, E]);
    // Two of five is not a majority: a 2-2-1 creature would belong to two classes at once.
    for (const partsNeededForClass of [0, 2, 2.5, 6]) {
      expect(() => classAndStats(creature, classes, change({ partsNeededForClass }))).toThrow("more than half");
    }
    expect(() => classAndStats(creature, classes, change({ plainLuckyHitChance: 1.5 }))).toThrow("from 0 to 1");
    expect(() =>
      classAndStats(creature, classes, change({ plainStats: { ...STARTING_PLAIN_STATS, health: 0 } })),
    ).toThrow("above zero");
    // A class in the table needs a size for every number of matching parts it can have.
    const missing = change({ classBonuses: { emberoth: { kind: "raiseStat", stat: "attack", percent: { 3: 10, 4: 20 } } } });
    expect(() => classAndStats(creature, classes, missing)).toThrow("needs a size for 5 matching parts");
    const tooLucky = change({ classBonuses: { noctharn: { kind: "luckyHitChance", percent: { 3: 25, 4: 40, 5: 140 } } } });
    expect(() => classAndStats(creature, classes, tooLucky)).toThrow("from 0 to 100");
  });
});
