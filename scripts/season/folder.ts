import { randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { BODY_PARTS, WORLD_SIZE } from "../../packages/contracts/src/index.ts";
import { withSideEntrances } from "../test.entrances";
import { REGION_FILES, type Candidate, type Practice } from "./candidate";

// The secret folder: where the session keeps a world while it makes it. It is always outside the repository.
// Nothing here ever prints what is in it.

/** A message that is safe to show to anybody. Every other error is kept inside the secret folder. */
export class SafeMessage extends Error {}

export function mustBeOutside(root: string, folder: string): void {
  // A folder that does not exist yet is judged by the closest one that does, with every shortcut followed.
  let there = resolve(folder);
  const rest: string[] = [];
  while (!existsSync(there)) {
    rest.unshift(there.slice(dirname(there).length));
    there = dirname(there);
  }
  const path = relative(realpathSync(root), join(realpathSync(there), ...rest));
  if (!path.startsWith("..")) throw new SafeMessage("Keep the secret folder outside this repository, so it can never be committed.");
}

/** A name for a rare picture that says nothing, not even which pictures belong together. */
const pictureName = () => `p-${randomBytes(8).toString("hex")}`;

const save = (path: string, content: unknown) => writeFileSync(path, `${JSON.stringify(content, null, 2)}\n`);

function makeFolder(root: string, folder: string): void {
  mustBeOutside(root, folder);
  if (existsSync(folder) && readdirSync(folder).length > 0) throw new SafeMessage("That folder is not empty.");
  try {
    for (const part of ["classes", "regions", "encounters"]) mkdirSync(join(folder, part), { recursive: true, mode: 0o700 });
  } catch {
    throw new SafeMessage("That folder cannot be made. Look at its path.");
  }
}

/** Lays out an empty world: everything that stays the same is filled in, and what the session makes is left open. */
export function startFolder(root: string, folder: string, practice: Practice): void {
  makeFolder(root, folder);
  for (const one of practice.classes) {
    const skills = BODY_PARTS.flatMap((part) => {
      const today = one.skills.filter((skill) => skill.part === part).sort((a, b) => a.tier - b.tier);
      return today.map(({ id, tier, rare }) => ({
        id: "",
        classId: one.id,
        part,
        name: "",
        tier,
        rare,
        target: "",
        description: "",
        exDescription: "",
        originStory: "",
        ...(rare
          ? { rarePictures: { card: pictureName(), part: pictureName(), ...(part === "arms" ? { left: pictureName(), right: pictureName() } : {}) } }
          : { artAssetKey: id }),
        effects: [],
        exEffects: [],
      }));
    });
    save(join(folder, "classes", `${one.id}.json`), { ...one, skills });
  }
  for (const region of practice.regions) {
    const middle = Math.floor(WORLD_SIZE.tiles / 2);
    const maps = region.maps.map(({ map }) => ({ map, entrance: { x: middle, y: middle }, tiles: Array(WORLD_SIZE.tiles).fill("?".repeat(WORLD_SIZE.tiles)), landmarks: [] }));
    save(join(folder, "regions", `${region.id}.json`), { ...region, maps });
  }
  for (const table of practice.encounterTables) {
    const { favouredClassId, ...rest } = table;
    const creatures = table.creatures.map(({ classId }) => ({ classId, style: "", weight: 0 }));
    save(join(folder, "encounters", `${table.id}.json`), { ...rest, ...(favouredClassId ? { favouredClassId: "" } : {}), creatures, rareSkillIds: [] });
  }
  const gated = practice.regions.flatMap(({ access }) => (access.kind === "gated" ? [access.bossRef] : []));
  save(join(folder, "boss.json"), { id: gated[0], sharpness: 0.5, captureModifier: 0, exValue: 8, creatures: [], ownSkills: [] });
  save(join(folder, "combinations.json"), []);
  save(join(folder, "pictures.json"), {});
}

/** Reads the folder as one world. A side entrance that is left out is marked by itself. */
export function readFolder(root: string, folder: string, practice: Practice): Candidate {
  mustBeOutside(root, folder);
  const read = (path: string) => {
    try {
      return JSON.parse(readFileSync(join(folder, path), "utf8"));
    } catch {
      // The reason can quote the file, so only the file is named. Its name is the same in every world.
      throw new SafeMessage(`${path} is missing, or is not valid JSON.`);
    }
  };
  const regions = withSideEntrances(REGION_FILES.map((name) => ({ path: `regions/${name}.json`, text: JSON.stringify(read(`regions/${name}.json`)) })));
  return {
    classes: practice.classes.map(({ id }) => read(`classes/${id}.json`)),
    regions: regions.map(({ text }) => JSON.parse(text)),
    encounterTables: practice.encounterTables.map(({ id }) => read(`encounters/${id}.json`)),
    bosses: [read("boss.json")],
    combinations: read("combinations.json"),
    pictureDescriptions: read("pictures.json"),
  };
}

/** The other way round: writes a world into an empty secret folder, so that something in it can be changed. */
export function writeFolder(root: string, folder: string, world: Candidate): void {
  makeFolder(root, folder);
  saveClasses(folder, world.classes);
  for (const region of world.regions) save(join(folder, "regions", `${region.id}.json`), region);
  for (const table of world.encounterTables) save(join(folder, "encounters", `${table.id}.json`), table);
  save(join(folder, "boss.json"), world.bosses[0]);
  save(join(folder, "combinations.json"), world.combinations);
  save(join(folder, "pictures.json"), world.pictureDescriptions);
}

export const saveClasses = (folder: string, classes: Candidate["classes"]) => {
  for (const one of classes) save(join(folder, "classes", `${one.id}.json`), one);
};
/** What to repair, for the secret session only. */
export const saveNotes = (folder: string, notes: unknown) => save(join(folder, "notes.json"), notes);
