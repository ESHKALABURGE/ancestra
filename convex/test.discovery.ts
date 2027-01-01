import { creatureClassSchema, type BodyPart, type CreatureClass, type CreatureSkill } from "../packages/contracts/src/index.ts";
import type { EncounterTable } from "../packages/game-rules/src/encounter/wild-group.ts";
import { PLACEHOLDER_ENCOUNTER_TABLE } from "../packages/game-rules/src/placeholders/placeholder-encounter-table.ts";
import { TEST_CLASSES } from "./test.classes";

// FOR TESTS ONLY. NOT REAL GAME CONTENT.
//
// One more made-up class for the tests of undiscovered skills (convex/discovery.test.ts), and the made-up
// encounter tables that send it. Every skill of this class has an id, a name, words and numbers that appear nowhere
// else, in its plain version and in its EX version, so a test can search everything a browser was sent for
// them. Nothing here was designed, and none of it says anything about Jason's classes.
//
// Put these lines at the top of a test file in this folder:
//   import { vi } from "vitest";
//   vi.mock("./classes", async () => ({ CLASSES: (await import("./test.discovery")).DISCOVERY_TEST_CLASSES }));
//   vi.mock("./encounterTables", async () => ({ ENCOUNTER_TABLES: (await import("./test.discovery")).DISCOVERY_TEST_TABLES }));
//
// Convex leaves out any file with two dots in its name, so this one is never part of the running game.

export const VEIL_CLASS_ID = "test-veil";

type Details = Pick<CreatureSkill, "target" | "effects" | "exEffects" | "strongerIf">;
/** Counts the skills below, so each has words of its own that do not repeat its name. */
let made = 0;
const veilSkill = (part: BodyPart, id: string, name: string, details: Details): CreatureSkill => ({
  id,
  classId: VEIL_CLASS_ID,
  part,
  name,
  description: `Veiled words number ${(made += 1)}.`,
  exDescription: `Veiled EX words number ${made}.`,
  tier: 1,
  rare: false,
  ...details,
});

/** Two skills on every part. No strength here is used by any other made-up skill, plain or EX. */
const VEIL_SKILLS: CreatureSkill[] = [
  veilSkill("crown", "umbral-crest", "Umbral Crest", {
    target: "oneEnemy",
    effects: [{ effect: "speed", direction: "down", strength: 11.25, turns: 2 }],
    exEffects: [{ effect: "speed", direction: "down", strength: 12.75, turns: 2 }],
  }),
  veilSkill("crown", "gloam-horn", "Gloam Horn", {
    target: "self",
    effects: [{ effect: "shield", strength: 13.25, turns: 2 }],
    exEffects: [{ effect: "shield", strength: 14.75, turns: 2 }],
  }),
  veilSkill("crown", "wisp-gaze", "Wisp Gaze", {
    target: "oneAlly",
    effects: [{ effect: "heal", strength: 21.25 }],
    exEffects: [{ effect: "heal", strength: 22.75 }],
  }),
  veilSkill("crown", "murk-stare", "Murk Stare", {
    target: "oneEnemy",
    effects: [{ effect: "empowerExpose", kind: "expose", strength: 23.25, turns: 2 }],
    exEffects: [{ effect: "empowerExpose", kind: "expose", strength: 24.75, turns: 2 }],
  }),
  veilSkill("arms", "thorn-rake", "Thorn Rake", {
    target: "oneEnemy",
    effects: [{ effect: "strike", strength: 31.25 }],
    exEffects: [{ effect: "strike", strength: 32.75 }],
    // A combo, so the tests can check that no browser is sent it.
    strongerIf: { who: "target", has: "provoke", makes: "hit", byPercent: 37 },
  }),
  veilSkill("arms", "briar-clasp", "Briar Clasp", {
    target: "oneEnemy",
    effects: [{ effect: "flurry", strength: 9.25, hits: 2 }],
    exEffects: [{ effect: "flurry", strength: 10.75, hits: 2 }],
  }),
  veilSkill("mantle", "moss-shroud", "Moss Shroud", {
    target: "self",
    effects: [{ effect: "shield", strength: 41.25, turns: 3 }],
    exEffects: [{ effect: "shield", strength: 42.75, turns: 3 }],
  }),
  veilSkill("mantle", "fog-cloak", "Fog Cloak", {
    target: "allAllies",
    effects: [{ effect: "recovery", strength: 6.25, turns: 2 }],
    exEffects: [{ effect: "recovery", strength: 7.75, turns: 2 }],
  }),
  veilSkill("tail", "sedge-whip", "Sedge Whip", {
    target: "allEnemies",
    effects: [{ effect: "sweep", strength: 15.25 }],
    exEffects: [{ effect: "sweep", strength: 16.75 }],
  }),
  veilSkill("tail", "reed-snap", "Reed Snap", {
    target: "oneEnemy",
    effects: [{ effect: "damageOverTime", strength: 5.25, turns: 2 }],
    exEffects: [{ effect: "damageOverTime", strength: 5.75, turns: 2 }],
  }),
];

export const VEIL_CLASS: CreatureClass = creatureClassSchema.parse({
  id: VEIL_CLASS_ID,
  name: "Test Veil",
  theme: "Made up for tests",
  bonus: {},
  skills: VEIL_SKILLS,
});

/** The made-up classes of convex/test.classes.ts, and the one above. */
export const DISCOVERY_TEST_CLASSES: CreatureClass[] = [...TEST_CLASSES, VEIL_CLASS];

/** The names a test gives a fight, as its `encounterRef`, to choose what it meets. Every one sends only the class above. */
export const DISCOVERY_TABLE_IDS = {
  /** Three wild creatures with no EX gene. */
  plain: "test-veil-plain",
  /** Three wild creatures with every gene EX. */
  allEx: "test-veil-all-ex",
  /** Three wild creatures with two EX genes each, so one skill can be met in both versions in one fight. */
  someEx: "test-veil-some-ex",
  /** One wild creature with no EX gene. */
  one: "test-veil-one",
} as const;

const three = [{ size: 3, weight: 1 }];
const table = (id: string, change: Partial<EncounterTable>): EncounterTable => ({
  ...PLACEHOLDER_ENCOUNTER_TABLE,
  rareSkillIds: [],
  // Erratic: every move is a random one of the creature's ready skills, so many different skills are used.
  sharpness: 0,
  creatures: [{ classId: VEIL_CLASS_ID, style: "erratic", weight: 1 }],
  groupSizes: three,
  ...change,
  id,
});

export const DISCOVERY_TEST_TABLES: EncounterTable[] = [
  table(DISCOVERY_TABLE_IDS.plain, {}),
  table(DISCOVERY_TABLE_IDS.allEx, { exGenes: 4 }),
  table(DISCOVERY_TABLE_IDS.someEx, { exGenes: 2 }),
  table(DISCOVERY_TABLE_IDS.one, { groupSizes: [{ size: 1, weight: 1 }] }),
];
