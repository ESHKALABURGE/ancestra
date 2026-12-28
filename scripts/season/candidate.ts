import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { BODY_PARTS, type CreatureClass, type CreatureSkill, type Region } from "../../packages/contracts/src/index.ts";
import type { BossEncounter } from "../../packages/game-rules/src/encounter/boss-encounter";
import type { EncounterTable } from "../../packages/game-rules/src/encounter/wild-group";
import type { Combination } from "./measure";

/** What the secret session writes. The first five parts are the world file; the server ignores `combinations`. */
export interface Candidate {
  classes: CreatureClass[];
  regions: Region[];
  encounterTables: EncounterTable[];
  bosses: BossEncounter[];
  combinations: Combination[];
  /** By the id of a rare skill, what its picture shows. It goes to the picture session, never to the server. */
  pictureDescriptions: Record<string, string>;
}

/** The practice world, which every new world is held against. */
export interface Practice {
  classes: CreatureClass[];
  regions: Region[];
  encounterTables: EncounterTable[];
}

/** The regions from easy to hard, the order the game needs them in. */
export const REGION_FILES = ["region-1", "region-2", "locked-region"];

export function readPractice(root: string): Practice {
  const read = (path: string) => JSON.parse(readFileSync(resolve(root, "content", path), "utf8"));
  const all = (folder: string) =>
    readdirSync(resolve(root, "content", folder))
      .filter((name) => name.endsWith(".json") && !name.endsWith(".sealed.json"))
      .sort()
      .map((name) => read(`${folder}/${name}`));
  return {
    classes: all("classes"),
    regions: REGION_FILES.map((name) => read(`regions/${name}.json`)),
    encounterTables: all("encounters").filter((table) => "regionId" in table),
  };
}

export const allSkills = ({ classes }: Pick<Practice, "classes">): CreatureSkill[] => classes.flatMap(({ skills }) => skills);
/** Every body part of every class, 30 in all. */
export const places = ({ classes }: Pick<Practice, "classes">) =>
  classes.flatMap((one) => BODY_PARTS.map((part) => ({ one, part, skills: one.skills.filter((skill) => skill.part === part) })));
