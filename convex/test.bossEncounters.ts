import type { CreatureSkill } from "../packages/contracts/src/index.ts";
import type { BossEncounter } from "../packages/game-rules/src/encounter/boss-encounter.ts";
import type { BossLimits } from "../packages/game-rules/src/encounter/boss-limits.ts";
import { PLACEHOLDER_BOSS, PLACEHOLDER_BOSS_SKILL } from "../packages/game-rules/src/placeholders/placeholder-boss.ts";

// FOR TESTS ONLY. NOT REAL GAME CONTENT.
//
// Made-up bosses built from the placeholder boss and the made-up classes in convex/test.classes.ts, for a test
// to use in place of the real list of bosses. This is the "plain stand-in boss" of docs/design/battle.md
// section 3.5. Put these lines at the top of a test file in this folder:
//   import { vi } from "vitest";
//   vi.mock("./classes", async () => ({ CLASSES: (await import("./test.classes")).TEST_CLASSES }));
//   vi.mock("./bossEncounters", async () => ({ BOSS_ENCOUNTERS: (await import("./test.bossEncounters")).TEST_BOSS_ENCOUNTERS }));
//   vi.mock("../packages/game-rules/src/encounter/boss-limits.ts", async (importOriginal) =>
//     (await import("./test.bossEncounters")).withTestBossLimits(await importOriginal()));
//
// Convex leaves out any file with two dots in its name, so this one is never part of the running game.

/** The names a test gives a boss fight, as its `encounterRef`, to choose which boss it meets. */
export const TEST_BOSS_IDS = {
  /** The placeholder boss as it is: a boss with one skill of its own, and two escorts with one rare skill each. */
  bossAndTwoEscorts: "test-boss",
  /** The same boss with one escort, both always making their smart choice. Its EX value is 7, which no made-up table gives. */
  bossAndOneEscort: "test-boss-one-escort",
  /** A boss and two escorts that all hit hard and always make the Hunter's smart choice. */
  hardHitters: "test-boss-hard-hitters",
  /** A boss with no skill of its own: every skill on it is one a player could have. It has two escorts. */
  ordinarySkillsOnly: "test-boss-ordinary-skills",
  /** Something that is not a boss entry at all: it has no creatures. */
  unreadable: "test-boss-unreadable",
  /** A boss entry that can be read, and is outside the public limits: its sharpness is too low. */
  outsideLimits: "test-boss-outside-limits",
} as const;

/**
 * Wider than the limits of a real boss, which are about real skills. The bosses here are made up to be won or lost at
 * once, or to be one creature short, so a test about fighting never has to change with the real limits.
 */
export const withTestBossLimits = <M extends { STARTING_BOSS_LIMITS: BossLimits }>(real: M): M => ({
  ...real,
  STARTING_BOSS_LIMITS: {
    ...real.STARTING_BOSS_LIMITS,
    fewestEscorts: 1,
    mostSharpness: 1,
    leastGroupStrength: 0,
    ownSkillNumberTimes: 2,
    leastExValue: 0,
  },
});

const [boss, ...escorts] = PLACEHOLDER_BOSS.creatures;
const [blueEscort] = escorts;
/** The boss's own skill at the most the limits allow next to the made-up classes: twice their strongest Sweep. */
const HEAVY_SWEEP: CreatureSkill = {
  ...PLACEHOLDER_BOSS_SKILL,
  effects: [{ effect: "sweep", strength: 40 }],
  exEffects: [{ effect: "sweep", strength: 40 }],
};
const redHunter = {
  role: "escort",
  style: "hunter",
  genes: { ...boss.genes, arms: { skillId: "placeholder-red-arms-1", ex: false, exPoints: 0 } },
} as const;

export const TEST_BOSS_ENCOUNTERS: unknown[] = [
  { ...PLACEHOLDER_BOSS, id: TEST_BOSS_IDS.bossAndTwoEscorts },
  { ...PLACEHOLDER_BOSS, id: TEST_BOSS_IDS.bossAndOneEscort, sharpness: 1, exValue: 7, creatures: [boss, blueEscort] },
  {
    ...PLACEHOLDER_BOSS,
    id: TEST_BOSS_IDS.hardHitters,
    sharpness: 1,
    creatures: [boss, redHunter, redHunter],
    ownSkills: [HEAVY_SWEEP],
  } satisfies BossEncounter,
  {
    ...PLACEHOLDER_BOSS,
    id: TEST_BOSS_IDS.ordinarySkillsOnly,
    creatures: [{ ...redHunter, role: "boss" }, ...escorts],
    ownSkills: [],
  } satisfies BossEncounter,
  { id: TEST_BOSS_IDS.unreadable, sharpness: 1, captureModifier: 0, exValue: 5, creatures: [], ownSkills: [] },
  { ...PLACEHOLDER_BOSS, id: TEST_BOSS_IDS.outsideLimits, sharpness: 0.1 },
];
