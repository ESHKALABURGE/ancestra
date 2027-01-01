import type { CreatureClass, CreatureSkill, Position, Region } from "../packages/contracts/src/index.ts";
import type { EncounterTable } from "../packages/game-rules/src/encounter/wild-group.ts";
import { internalQuery } from "./_generated/server";
import { CLASSES } from "./classes";
import { ENCOUNTER_TABLES } from "./encounterTables";
import { sealedFileKey, unseal, type SealedFile } from "./sealedFile.ts";
import { readWorld, skillsById, type World } from "./sealedWorld";
import { SEALED_WORLD } from "./sealedWorldFile";
import { STARTER_CLASSES } from "./starterClasses";
import { ULTRAS } from "./ultras";
import { START, WORLD } from "./world";

// One code, two worlds (#520, docs/design/season-seed.md section 4). The rest of the server asks here for its skills,
// maps and wild creatures, and never reads a content file itself.
//
// - The practice world is the open files in content/. It is what runs unless a deployment is told otherwise.
// - The sealed world is one sealed file (convex/sealedWorldFile.ts). It runs where the private setting `SEALED_WORLD`
//   is "on". It never falls back to the practice world: if the file does not open, nothing works until it does.
//
// Opening a sealed file takes a moment, and everything below answers at once, so whatever starts a request calls
// `openWorld` first. `findPlayer` and `requireUserId` in convex/session.ts do, which covers nearly every function.
// One that uses neither calls it itself. Forgetting it can never leak anything: the answer is then an error.

/** Whether this deployment runs the sealed world. */
export function isSealed(): boolean {
  const setting = process.env.SEALED_WORLD;
  if (setting === undefined || setting === "" || setting === "off") return false;
  // A typing mistake must never quietly start the wrong world.
  if (setting !== "on") throw new Error('SEALED_WORLD in this Convex deployment\'s private settings must be "on" or "off".');
  return true;
}

/** The opened world, kept while the server stays warm. It belongs to one file and one key, so a change of either opens it again. */
let opened: { file: SealedFile; key: string; world: World } | undefined;

/** Opens the sealed world if this deployment runs it, and does nothing for the practice world. */
export async function openWorld(): Promise<void> {
  if (!isSealed()) return;
  const file = SEALED_WORLD;
  if (!file) throw new Error("SEALED_WORLD is on, but there is no sealed world in convex/sealedWorldFile.ts.");
  const key = sealedFileKey();
  if (opened?.file === file && opened.key === key) return;
  opened = { file, key, world: readWorld(await unseal(file, key)) };
}

function sealedWorld(): World {
  if (!opened) throw new Error("The sealed world is not open yet. Call openWorld first.");
  return opened.world;
}

/** The classes of the game with their skills: what there is to catch, to pick and to collect. */
export const gameClasses = (): CreatureClass[] => (isSealed() ? sealedWorld().classes : CLASSES);

/** The ultra skills, in the shape of a class (convex/ultras.ts). */
export const ultraClass = (): CreatureClass => (isSealed() ? sealedWorld().ultras : ULTRAS);

const practiceClasses = [...CLASSES, ULTRAS];
/** Everything a creature's genes can be read with: the classes, and the ultra skills, which are of none of them. */
export const classList = (): CreatureClass[] => (isSealed() ? sealedWorld().readWith : practiceClasses);

/** The classes a new player can pick their first creature from. */
export const starterClasses = (): CreatureClass[] => (isSealed() ? sealedWorld().classes : STARTER_CLASSES);

const practiceSkillById = skillsById(practiceClasses);
/** Every skill by its id. */
export const skillById = (): ReadonlyMap<string, CreatureSkill> => (isSealed() ? sealedWorld().skillById : practiceSkillById);
/** Every skill in one list. */
export const skillList = (): CreatureSkill[] => [...skillById().values()];

/** Every region with its maps. */
export const regionList = (): Region[] => (isSealed() ? sealedWorld().regions : WORLD);

/** Where everyone starts. */
export const startPosition = (): Position => (isSealed() ? sealedWorld().start : START);

/** Every table of wild creatures. */
export const encounterTables = (): EncounterTable[] => (isSealed() ? sealedWorld().encounterTables : ENCOUNTER_TABLES);

/** The bosses of the sealed world. Null in the practice world, whose bosses each have a file of their own (convex/bosses.ts). */
export const sealedBosses = (): readonly unknown[] | null => (isSealed() ? sealedWorld().bosses : null);

/**
 * Says which world this server runs, and for the sealed one whether it opens. It says nothing about what is inside.
 * Only from the dashboard or the command line: npx convex run theWorld:check
 */
export const check = internalQuery({
  args: {},
  handler: async (): Promise<"practice world" | "sealed world, opens" | "sealed world, does not open"> => {
    if (!isSealed()) return "practice world";
    return openWorld().then(
      () => "sealed world, opens" as const,
      () => "sealed world, does not open" as const,
    );
  },
});
