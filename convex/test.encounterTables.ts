import type { EncounterTable } from "../packages/game-rules/src/encounter/wild-group.ts";
import { PLACEHOLDER_ENCOUNTER_TABLE } from "../packages/game-rules/src/placeholders/placeholder-encounter-table.ts";

// FOR TESTS ONLY. NOT REAL GAME CONTENT.
//
// Made-up encounter tables built from the placeholder table and the made-up classes in convex/test.classes.ts,
// for a test to use in place of the real list of tables. Put these lines at the top of a test file in this folder:
//   import { vi } from "vitest";
//   vi.mock("./classes", async () => ({ CLASSES: (await import("./test.classes")).TEST_CLASSES }));
//   vi.mock("./encounterTables", async () => ({ ENCOUNTER_TABLES: (await import("./test.encounterTables")).TEST_ENCOUNTER_TABLES }));
//
// Convex leaves out any file with two dots in its name, so this one is never part of the running game.

const table = (id: string, change: Partial<EncounterTable>): EncounterTable => ({
  ...PLACEHOLDER_ENCOUNTER_TABLE,
  // No rare skills, so a table here can list any of the made-up classes.
  rareSkillIds: [],
  ...change,
  id,
});

/** The names a test gives a fight, as its `encounterRef`, to choose what it meets. */
export const TEST_TABLE_IDS = {
  /** The placeholder table as it is, under the name a step on land in region 1 asks for. */
  fromAStep: "region-1-land",
  /** One wild creature that always makes the Hunter's smart choice. */
  oneHunter: "test-one-hunter",
  /** Three wild creatures that always make the Hunter's smart choice. */
  threeHunters: "test-three-hunters",
  /** Three wild creatures, each a Guardian that always makes its smart choice. */
  threeGuardians: "test-three-guardians",
  /** One wild creature with every gene EX. */
  oneExHunter: "test-one-ex-hunter",
} as const;

const one = [{ size: 1, weight: 1 }];
const three = [{ size: 3, weight: 1 }];
const redHunter = [{ classId: "placeholder-red", style: "hunter" as const, weight: 1 }];

export const TEST_ENCOUNTER_TABLES: EncounterTable[] = [
  // In region 2, so its rare skill opens with the first step of rare skills there.
  { ...PLACEHOLDER_ENCOUNTER_TABLE, id: TEST_TABLE_IDS.fromAStep, regionId: "region-2" },
  table(TEST_TABLE_IDS.oneHunter, { sharpness: 1, groupSizes: one, creatures: redHunter }),
  table(TEST_TABLE_IDS.threeHunters, { sharpness: 1, groupSizes: three, creatures: redHunter }),
  table(TEST_TABLE_IDS.threeGuardians, {
    sharpness: 1,
    groupSizes: three,
    creatures: [{ classId: "placeholder-blue", style: "guardian", weight: 1 }],
  }),
  table(TEST_TABLE_IDS.oneExHunter, { sharpness: 1, exGenes: 4, groupSizes: one, creatures: redHunter }),
];
