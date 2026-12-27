import { describe, expect, test, vi } from "vitest";
import type { CreatureSkill } from "../../../contracts/src/index.ts";
import { PLACEHOLDER_BOSS, PLACEHOLDER_BOSS_SKILL } from "../placeholders/placeholder-boss";
import { PLACEHOLDER_CLASSES } from "../placeholders/placeholder-classes";
import type { BossEncounter, BossGroupCreature } from "./boss-encounter";
import {
  bossGroupStrength,
  bossLimitProblems,
  checkBossEncounter,
  STARTING_BOSS_LIMITS as limits,
  type BossLimits,
} from "./boss-limits";

// Every test uses the made-up placeholder classes and the made-up placeholder boss, or a changed copy of it.
// The limits are the starting ones, every number of which is a stand-in, or a changed copy of them.
const classes = PLACEHOLDER_CLASSES;
const boss = PLACEHOLDER_BOSS;
const [theBoss, blueEscort, greenEscort] = boss.creatures;

const problemsOf = (entry: BossEncounter, using: BossLimits = limits) => bossLimitProblems(entry, classes, using);
const withCreature = (place: number, change: Partial<BossGroupCreature>): BossEncounter => ({
  ...boss,
  creatures: boss.creatures.map((creature, index) => (index === place ? { ...creature, ...change } : creature)),
});
/** The placeholder boss with its own skill changed. */
const withOwnSkill = (change: Partial<CreatureSkill>): BossEncounter => ({ ...boss, ownSkills: [{ ...PLACEHOLDER_BOSS_SKILL, ...change }] });
/** A creature with every gene EX. */
const allEx = (creature: BossGroupCreature): BossGroupCreature => ({
  ...creature,
  genes: Object.fromEntries(Object.entries(creature.genes).map(([part, gene]) => [part, { ...gene, ex: true }])) as BossGroupCreature["genes"],
});

test("the placeholder boss fits the starting limits", () => {
  expect(problemsOf(boss)).toEqual([]);
  expect(checkBossEncounter(boss, classes)).toEqual({ passes: true, problems: [] });
});

describe("how many escorts it has", () => {
  test("too few", () => {
    expect(problemsOf({ ...boss, creatures: [theBoss] })).toEqual(["The boss has 0 escorts. A boss has from 1 to 2."]);
  });

  test("too many", () => {
    expect(problemsOf(boss, { ...limits, mostEscorts: 1 })).toEqual(["The boss has 2 escorts. A boss has exactly 1."]);
    expect(problemsOf({ ...boss, creatures: [theBoss, blueEscort] }, { ...limits, fewestEscorts: 0, mostEscorts: 0 })).toEqual([
      "The boss has 1 escort. A boss has exactly 0.",
    ]);
  });
});

describe("which styles are allowed", () => {
  test("a style outside the limits is refused, for the boss and for an escort", () => {
    const noErratic = { ...limits, allowedStyles: ["hunter", "guardian", "disruptor"] as const };
    expect(problemsOf(withCreature(2, { style: "erratic" }), noErratic)).toEqual([
      "Creature number 3 of the boss group has the style erratic. A boss group may use only: hunter, guardian, disruptor.",
    ]);
    expect(problemsOf(withCreature(0, { style: "erratic" }), noErratic)).toHaveLength(1);
    expect(problemsOf(withCreature(0, { style: "erratic" }))).toEqual([]);
  });
});

describe("which sharpness is allowed", () => {
  test("too dull", () => {
    expect(problemsOf({ ...boss, sharpness: 0.3 })).toEqual(["The group's sharpness is 0.3. A boss's sharpness is from 0.5 to 1."]);
  });

  test("too sharp", () => {
    expect(problemsOf({ ...boss, sharpness: 0.9 }, { ...limits, mostSharpness: 0.8 })).toEqual([
      "The group's sharpness is 0.9. A boss's sharpness is from 0.5 to 0.8.",
    ]);
  });

  test("the edges are inside", () => {
    expect(problemsOf({ ...boss, sharpness: limits.leastSharpness })).toEqual([]);
    expect(problemsOf({ ...boss, sharpness: limits.mostSharpness })).toEqual([]);
  });
});

describe("how strong the group may be in total", () => {
  test("strength is counted in tier points: each gene's tier, more for EX, and a set amount for an own skill", () => {
    // The boss: four tier 1 skills and one own skill. Each escort: four tier 1 skills and one rare tier 3 skill.
    expect(bossGroupStrength(boss, classes, limits)).toBe(4 + limits.ownSkillPoints + (4 + 3) + (4 + 3));
    // The tier an own skill writes for itself counts for nothing.
    expect(bossGroupStrength(withOwnSkill({ tier: 1 }), classes, limits)).toBe(bossGroupStrength(boss, classes, limits));
    expect(bossGroupStrength(withOwnSkill({ tier: 99 }), classes, limits)).toBe(bossGroupStrength(boss, classes, limits));
    // Every EX gene adds its points: five more for an escort with every gene EX.
    expect(bossGroupStrength(withCreature(1, allEx(blueEscort)), classes, limits)).toBe(
      bossGroupStrength(boss, classes, limits) + 5 * limits.exGenePoints,
    );
    // A smaller group is worth less.
    expect(bossGroupStrength({ ...boss, creatures: [theBoss, greenEscort] }, classes, limits)).toBe(4 + limits.ownSkillPoints + 7);
  });

  test("a group worth more than the limit is refused, and told how the points are counted", () => {
    const strength = bossGroupStrength(boss, classes, limits);
    expect(strength).toBe(22);
    expect(problemsOf(boss, { ...limits, mostGroupStrength: strength })).toEqual([]);
    expect(problemsOf(boss, { ...limits, mostGroupStrength: strength - 1 })).toEqual([
      "The group is worth 22 tier points. A boss group may be worth 21 at most. " +
        "Every gene counts its skill's tier, 1 more when it is EX, and 4 in place of the tier for one of the boss's own skills.",
    ]);
  });

  test("making genes EX can take a group over the limit", () => {
    const tight = { ...limits, mostGroupStrength: 22 };
    expect(problemsOf(withCreature(1, allEx(blueEscort)), tight)[0]).toContain("The group is worth 27 tier points.");
  });
});

describe("which effects the boss's own skills may use", () => {
  test("an effect outside the limits is refused, in the plain version or the EX version", () => {
    const noSweep = { ...limits, allowedOwnSkillEffects: limits.allowedOwnSkillEffects.filter((effect) => effect !== "sweep") };
    const [problem, ...rest] = problemsOf(boss, noSweep);
    expect(problem).toContain("The boss's own skill placeholder-boss-arms-1 uses the effect sweep. A boss's own skills may use only: strike, ");
    expect(problem).not.toContain("sweep,");
    // The plain version and the EX version both use it. It is said once.
    expect(rest).toEqual([]);

    const noStun = { ...limits, allowedOwnSkillEffects: limits.allowedOwnSkillEffects.filter((effect) => effect !== "stun") };
    expect(problemsOf(boss, noStun)).toEqual([]);
    const stunsWhenEx = withOwnSkill({ exEffects: [{ effect: "sweep", strength: 24 }, { effect: "stun" }] });
    expect(problemsOf(stunsWhenEx, noStun)).toHaveLength(1);
    expect(problemsOf(stunsWhenEx, noStun)[0]).toContain("uses the effect stun.");
  });

  test("a skill of a player's on an escort is not measured: only the boss's own skills are", () => {
    const nothingAllowed = { ...limits, allowedOwnSkillEffects: [] };
    expect(problemsOf({ ...boss, creatures: [{ ...theBoss, genes: blueEscort.genes }, greenEscort], ownSkills: [] }, nothingAllowed)).toEqual([]);
  });

  test("a number on an own skill may be so many times the largest any player skill has for that effect, and no more", () => {
    // The strongest placeholder Sweep is 15, and 18 as EX. Twice 18 is 36.
    expect(problemsOf(withOwnSkill({ effects: [{ effect: "sweep", strength: 36 }] }))).toEqual([]);
    expect(problemsOf(withOwnSkill({ effects: [{ effect: "sweep", strength: 37 }] }))).toEqual([
      "The boss's own skill placeholder-boss-arms-1 has a sweep with a strength of 37. The largest any player skill has is 18, " +
        "and a boss's own skill may have 2 times that at most: 36.",
    ]);
    // The EX version is held to the same line.
    expect(problemsOf(withOwnSkill({ exEffects: [{ effect: "sweep", strength: 500 }] }))).toHaveLength(1);
    // So are turns and hits. The longest placeholder Shield lasts 2 turns, and the biggest Flurry has 3 hits.
    expect(problemsOf(withOwnSkill({ target: "self", effects: [{ effect: "shield", strength: 30, turns: 5 }] }))).toEqual([
      "The boss's own skill placeholder-boss-arms-1 has a shield with a number of turns of 5. The largest any player skill has is 2, " +
        "and a boss's own skill may have 2 times that at most: 4.",
    ]);
    expect(problemsOf(withOwnSkill({ target: "oneEnemy", effects: [{ effect: "flurry", strength: 18, hits: 7 }] }))[0]).toContain(
      "has a flurry with a number of hits of 7. The largest any player skill has is 3,",
    );
    // At 1 an own skill can be no stronger than the strongest player skill.
    expect(problemsOf(boss, { ...limits, ownSkillNumberTimes: 1 })).toHaveLength(2);
  });

  test("an effect no player skill uses has nothing to be measured against, so it is refused", () => {
    const noSweepAnywhere = classes.map((creatureClass) => ({
      ...creatureClass,
      skills: creatureClass.skills.filter((skill) => ![...skill.effects, ...skill.exEffects].some((effect) => effect.effect === "sweep")),
    }));
    const onlyTheBoss: BossEncounter = { ...boss, creatures: [theBoss, blueEscort] };
    expect(bossLimitProblems(onlyTheBoss, noSweepAnywhere, limits)).toEqual([
      "The boss's own skill placeholder-boss-arms-1 uses the effect sweep, which no player skill uses, " +
        "so there is nothing to measure its strength against.",
    ]);
  });

  test("an effect with no numbers, such as Stun, needs nothing to be measured against", () => {
    expect(problemsOf(withOwnSkill({ target: "oneEnemy", effects: [{ effect: "stun" }], exEffects: [{ effect: "stun" }] }))).toEqual([]);
  });
});

describe("what the entry gives, which nobody reads either", () => {
  test("the EX value may not pass its limit", () => {
    expect(problemsOf({ ...boss, exValue: limits.mostExValue })).toEqual([]);
    expect(problemsOf({ ...boss, exValue: 50 })).toEqual(["The EX value is 50. A win against a boss may give 10 at most."]);
  });

  test("the capture modifier stays inside its limits", () => {
    expect(problemsOf({ ...boss, captureModifier: 0.2 })).toEqual(["The capture modifier is 0.2. A boss's capture modifier must be 0."]);
    expect(problemsOf({ ...boss, captureModifier: -0.3 }, { ...limits, leastCaptureModifier: -0.2 })).toEqual([
      "The capture modifier is -0.3. A boss's capture modifier is from -0.2 to 0.",
    ]);
  });
});

describe("the automatic check (battle.md 3.5)", () => {
  test("says pass or fail, with every reason, and prints nothing", () => {
    const printed = [vi.spyOn(console, "log"), vi.spyOn(console, "error"), vi.spyOn(console, "warn"), vi.spyOn(console, "info")];
    expect(checkBossEncounter(boss, classes)).toEqual({ passes: true, problems: [] });
    const failed = checkBossEncounter({ ...boss, sharpness: 0.1, exValue: 99 }, classes);
    expect(failed.passes).toBe(false);
    expect(failed.problems).toHaveLength(2);
    for (const spy of printed) expect(spy).not.toHaveBeenCalled();
    vi.restoreAllMocks();
  });

  test("an entry that cannot be used at all fails with its own problems, and is not measured", () => {
    expect(checkBossEncounter("not an entry", classes)).toEqual({ passes: false, problems: ["A boss entry must be a list of named fields."] });
    const noBoss = { ...boss, creatures: [blueEscort, greenEscort], ownSkills: [], sharpness: 0.1 };
    expect(checkBossEncounter(noBoss, classes).problems).toEqual(["A boss group has exactly one creature marked as the boss."]);
  });

  test("limits that make no sense are refused before anything is measured", () => {
    expect(() => problemsOf(boss, { ...limits, fewestEscorts: 2, mostEscorts: 1 })).toThrow("escort limits");
    expect(() => problemsOf(boss, { ...limits, mostEscorts: 3 })).toThrow("escort limits");
    expect(() => problemsOf(boss, { ...limits, allowedStyles: [] })).toThrow("at least one style");
    expect(() => problemsOf(boss, { ...limits, leastSharpness: 0.9, mostSharpness: 0.2 })).toThrow("sharpness limits");
    expect(() => problemsOf(boss, { ...limits, mostGroupStrength: -1 })).toThrow("0 or more");
    expect(() => problemsOf(boss, { ...limits, leastCaptureModifier: 1, mostCaptureModifier: 0 })).toThrow("capture modifier limits");
  });
});
