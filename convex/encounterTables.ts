import { checkEncounterTable, type EncounterTable } from "../packages/game-rules/src/encounter/wild-group.ts";
import { CLASSES } from "./classes";

// The one place the server gets encounter tables from. Everything else reads ENCOUNTER_TABLES and never a table file.
//
// The list is empty for now: content/encounters/ holds no table yet. Writing them is card #67. When the first
// one is merged, import its file here, the way convex/world.ts imports the regions, and add it:
//   import region1 from "../content/encounters/region-1.json";
//   const TABLE_FILES: EncounterTable[] = [region1];
// A fight asks for a table by its id (`encounterRef` on the fight, docs/design/world.md section 2.2).
//
// The shape of a table is still a stand-in in packages/game-rules/src/encounter/wild-group.ts. Once it is a shared
// shape, each file is checked against it here, the way convex/classes.ts checks a class file.
//
// The made-up table in packages/game-rules/src/placeholders/ must never be shown to a player, so it is never
// listed here. Tests swap this list for made-up tables instead (see convex/test.encounterTables.ts).
const TABLE_FILES: EncounterTable[] = [];

// A table that cannot be used with the classes stops the server from starting, so it never reaches a player.
for (const table of TABLE_FILES) checkEncounterTable(table, CLASSES);

export const ENCOUNTER_TABLES: EncounterTable[] = TABLE_FILES;
