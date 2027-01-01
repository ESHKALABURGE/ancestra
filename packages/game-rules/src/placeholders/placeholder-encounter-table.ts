// PLACEHOLDER CONTENT. NOT REAL GAME CONTENT.
//
// One made-up encounter table built from the placeholder classes, so making a wild group can be
// built and tested before the real tables exist (card #67). Nothing here was designed: the region,
// the weights, the styles and every number are invented.
//
// Nothing a player sees may ever use this file.
import type { EncounterTable } from "../encounter/wild-group";

export const PLACEHOLDER_ENCOUNTER_TABLE: EncounterTable = {
  id: "placeholder-table",
  regionId: "placeholder-region",
  sharpness: 0.5,
  captureModifier: 0,
  exValue: 5,
  exGenes: 0,
  favouredClassId: "placeholder-green",
  groupSizes: [
    { size: 1, weight: 2 },
    { size: 2, weight: 1 },
    { size: 3, weight: 1 },
  ],
  creatures: [
    { classId: "placeholder-red", style: "hunter", weight: 3 },
    { classId: "placeholder-blue", style: "guardian", weight: 2 },
    { classId: "placeholder-green", style: "erratic", weight: 1 },
  ],
  // The placeholder classes have three rare skills. This table allows one of them.
  rareSkillIds: ["placeholder-blue-mantle-5"],
};
