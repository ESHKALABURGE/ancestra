import { randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { BODY_PARTS, WORLD_SIZE, type BodyPart } from "../../packages/contracts/src/index.ts";
import { withSideEntrances } from "../test.entrances";
import { ULTRA_CLASS_ID } from "../../packages/game-rules/src/creature/rare-parts";
import { allSkills, REGION_FILES, type Candidate, type Practice } from "./candidate";
import { CLASSES_AT_HOME } from "./limits";
import type { TunedNumbers } from "./tune";
import { waterHomes } from "./wildRules";

// The secret folder: where the session keeps a world while it makes it. It is always outside the repository.
// Nothing here ever prints what is in it.

/** A message that is safe to show to anybody. Every other error is kept inside the secret folder. */
export class SafeMessage extends Error {
  /** Each part of the tool is loaded by itself, with a class of its own, so this tells one from another error. */
  readonly isSafe = true;
}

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

/** A name for a secret picture that says nothing, not even which pictures belong together. */
const pictureName = () => `p-${randomBytes(8).toString("hex")}`;
/** The secret pictures of a skill: a card for every one, and a body part for a rare one. */
const picturesFor = (part: BodyPart, rare: boolean) => ({
  card: pictureName(),
  ...(rare ? { part: pictureName(), ...(part === "arms" ? { left: pictureName(), right: pictureName() } : {}) } : {}),
});
/** An empty place for a skill, in the order in which a person reads one. */
const emptySkill = (classId: string, part: BodyPart | "", tier: number, rare: boolean, bodyPart?: string) => ({
  id: "",
  classId,
  part,
  name: "",
  tier,
  rare,
  cost: "",
  target: "",
  description: "",
  exDescription: "",
  originStory: "",
  ...(bodyPart === undefined ? {} : { artAssetKey: bodyPart }),
  rarePictures: picturesFor(part || "crown", rare),
  effects: [],
  exEffects: [],
});
/** The water lists end like this. Who lives there is told by the land. */
const waterOf = (landId: string) => landId.replace(/-land$/, "-shallow-water");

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
      return today.map(({ id, tier, rare }) => emptySkill(one.id, part, tier, rare, rare ? undefined : id));
    });
    save(join(folder, "classes", `${one.id}.json`), { ...one, skills });
  }
  save(join(folder, "ultras.json"), { ...practice.ultras, theme: "", skills: BODY_PARTS.map((part) => emptySkill(ULTRA_CLASS_ID, part, 3, true)) });
  for (const region of practice.regions) {
    const middle = Math.floor(WORLD_SIZE.tiles / 2);
    const maps = region.maps.map(({ map }) => ({ map, entrance: { x: middle, y: middle }, tiles: Array(WORLD_SIZE.tiles).fill("?".repeat(WORLD_SIZE.tiles)), landmarks: [] }));
    save(join(folder, "regions", `${region.id}.json`), { ...region, maps });
  }
  for (const table of practice.encounterTables) {
    const { favouredClassId, homes = [], ...rest } = table;
    const creatures = table.creatures.map(({ classId }) => ({ classId, style: "", weight: 0 }));
    const empty = homes.map(({ map }) => ({ map, classIds: Array(CLASSES_AT_HOME).fill(""), skillIds: [], rareSkillIds: [] }));
    save(join(folder, "encounters", `${table.id}.json`), { ...rest, ...(favouredClassId ? { favouredClassId: "" } : {}), creatures, rareSkillIds: [], ...(table.id.endsWith("-land") ? { homes: empty } : {}) });
  }
  // The awakened one keeps the picture of the first, and everything else is its own.
  const picture = pictureName();
  const ownSkills = () => BODY_PARTS.map((part) => emptySkill("", part, 2, false, ""));
  for (const [file, ref, rest] of [["boss.json", "region-2", { exValue: 8 }], ["awakened-boss.json", "locked-region", { awakened: true, exValue: 10 }]] as const) {
    const id = practice.regions.find((region) => region.id === ref)!.maps.find(({ boss }) => boss)!.boss!.bossRef;
    save(join(folder, file), { id, name: "", tileLine: "", picture, sharpness: 0.7, captureModifier: 0, ...rest, creatures: [], ownSkills: ownSkills() });
  }
  save(join(folder, "combinations.json"), []);
  save(join(folder, "pictures.json"), {});
}

/** Reads the folder as one world. A side entrance that is left out is marked by itself, and so is who lives in shallow water. */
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
  const classes: Candidate["classes"] = practice.classes.map(({ id }) => read(`classes/${id}.json`));
  const tables: Candidate["encounterTables"] = practice.encounterTables.map(({ id }) => read(`encounters/${id}.json`));
  return {
    classes,
    ultras: read("ultras.json"),
    regions: regions.map(({ text }) => JSON.parse(text)),
    encounterTables: tables.map((table) => {
      const land = tables.find(({ id }) => waterOf(id) === table.id && id !== table.id);
      return land && !table.homes ? { ...table, homes: waterHomes(land, new Map(allSkills({ classes }).map((skill) => [skill.id, skill]))) } : table;
    }),
    bosses: [read("boss.json"), read("awakened-boss.json")],
    combinations: read("combinations.json"),
    pictureDescriptions: read("pictures.json"),
  };
}

/** The other way round: writes a world into an empty secret folder, so that something in it can be changed. */
export function writeFolder(root: string, folder: string, world: Candidate): void {
  makeFolder(root, folder);
  saveWorld(folder, world);
}

/** Writes a whole world into a folder that is already laid out. */
export function saveWorld(folder: string, world: Candidate): void {
  saveClasses(folder, world.classes);
  save(join(folder, "ultras.json"), world.ultras);
  for (const region of world.regions) save(join(folder, "regions", `${region.id}.json`), region);
  for (const table of world.encounterTables) save(join(folder, "encounters", `${table.id}.json`), table);
  for (const [i, file] of ["boss.json", "awakened-boss.json"].entries()) save(join(folder, file), world.bosses[i]);
  save(join(folder, "combinations.json"), world.combinations);
  save(join(folder, "pictures.json"), world.pictureDescriptions);
}

export const saveClasses = (folder: string, classes: Candidate["classes"]) => {
  for (const one of classes) save(join(folder, "classes", `${one.id}.json`), one);
};
/** What the last tuning changed, for the next one (scripts/season/tune.ts). Nothing was tuned yet when it is not there. */
export function readTuning(folder: string): TunedNumbers {
  const path = join(folder, "tuning.json");
  return existsSync(path) ? JSON.parse(readFileSync(path, "utf8")) : {};
}
export const saveTuning = (folder: string, numbers: TunedNumbers) => save(join(folder, "tuning.json"), numbers);
/** What to repair, for the secret session only. What is not told now stays from before. */
export function saveNotes(folder: string, notes: Record<string, unknown>): void {
  save(join(folder, "notes.json"), { ...readNotes(folder), ...notes });
}
export function readNotes(folder: string): Record<string, unknown> {
  const path = join(folder, "notes.json");
  return existsSync(path) ? JSON.parse(readFileSync(path, "utf8")) : {};
}
