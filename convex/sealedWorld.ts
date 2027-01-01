import { z } from "zod";
import {
  BODY_PARTS,
  creatureClassSchema,
  regionSchema,
  type CreatureClass,
  type CreatureSkill,
  type Position,
  type Region,
} from "../packages/contracts/src/index.ts";
import type { BossEncounter } from "../packages/game-rules/src/encounter/boss-encounter.ts";
import { checkBossEncounter, STARTING_BOSS_LIMITS } from "../packages/game-rules/src/encounter/boss-limits.ts";
import { checkEncounterTable, type EncounterTable } from "../packages/game-rules/src/encounter/wild-group.ts";
import { ULTRA_CLASS_ID } from "../packages/game-rules/src/creature/rare-parts.ts";
import { starterSkills } from "../packages/game-rules/src/starter.ts";
import { findMap, START_MAP } from "../packages/game-rules/src/worldMap.ts";
import { WORLD } from "./world";

// What is inside a sealed world once it is open, and the check it has to pass (#520, docs/design/season-seed.md
// section 4). The seal tool (scripts/boss.ts) checks a world here before it seals it, and the server checks it again
// each time it opens it. A failure says only which part is wrong, never what is in it.

/** Everything the server needs to run one world. */
export interface World {
  classes: CreatureClass[];
  /** The ultra skills, in the shape of a class. */
  ultras: CreatureClass;
  /** The classes and the ultra skills: what a creature's genes are read with. */
  readWith: CreatureClass[];
  regions: Region[];
  encounterTables: EncounterTable[];
  /** The bosses, written out in full, each with the `bossRef` of its map as its `id`. */
  bosses: readonly unknown[];
  /** Where everyone starts: the entrance of the start map. */
  start: Position;
  skillById: ReadonlyMap<string, CreatureSkill>;
}

export const skillsById = (classes: readonly CreatureClass[]): ReadonlyMap<string, CreatureSkill> =>
  new Map(classes.flatMap(({ skills }) => skills).map((skill) => [skill.id, skill]));

/** The parts of a sealed file, by the name a failure gives. */
export type SealedPart = "classes" | "ultras" | "regions" | "encounterTables" | "bosses" | "pictures";

/** Thrown for a world that fails its check. It names the part and nothing else, so it is safe to show or save. */
export class SealedWorldProblem extends Error {
  constructor(part: SealedPart) {
    super(`The sealed world does not pass its check: ${part}.`);
  }
}

function part<T>(name: SealedPart, read: () => T): T {
  try {
    return read();
  } catch {
    // The real reason names skills and maps, so it is thrown away here.
    throw new SealedWorldProblem(name);
  }
}

const must = (fine: boolean) => {
  if (!fine) throw new Error("Not fine.");
};

/**
 * Which pictures a skill uses. Every one has a card of its own in private storage. An ordinary one reuses a body part of
 * the practice world, whose name must not be the skill's own, because it is sent before the skill is discovered. A rare
 * one has its own body part in private storage too.
 */
function checkPictures(skill: CreatureSkill) {
  const { rare, rarePictures, artAssetKey } = skill;
  const { card, part: bodyPart, left, right } = rarePictures ?? {};
  must(card !== undefined);
  if (!rare) return must(artAssetKey !== undefined && artAssetKey !== skill.id && [bodyPart, left, right].every((one) => one === undefined));
  must(bodyPart !== undefined && artAssetKey === undefined);
  must(skill.part !== "arms" || (left !== undefined && right !== undefined));
}

/** What can keep a region locked: the unlocks the practice world's regions use. A sealed world cannot invent another one. */
const REGION_UNLOCKS = new Set(WORLD.flatMap(({ access }) => (access.kind === "gated" ? [access.unlockId] : [])));

/** Reads an opened file as a world, or throws a `SealedWorldProblem`. */
export function readWorld(content: unknown): World {
  const file = (typeof content === "object" && content !== null ? content : {}) as Record<SealedPart, unknown>;
  const classes = part("classes", () => {
    const read = z.array(creatureClassSchema).min(1).parse(file.classes);
    const ids = read.flatMap(({ skills }) => skills.map(({ id }) => id));
    must(new Set(ids).size === ids.length && new Set(read.map(({ id }) => id)).size === read.length);
    // A new player's first creature is drawn from the common skills of the class they pick (#48).
    must(read.every((one) => BODY_PARTS.every((part) => starterSkills(one, part).length > 0)));
    return read;
  });
  const ultras = part("ultras", () => {
    const read = creatureClassSchema.parse(file.ultras);
    must(read.id === ULTRA_CLASS_ID && read.skills.length === BODY_PARTS.length && read.skills.every(({ rare }) => rare));
    must(BODY_PARTS.every((one) => read.skills.some((skill) => skill.part === one)));
    must(!classes.some(({ id, skills }) => id === read.id || skills.some((skill) => read.skills.some((ultra) => ultra.id === skill.id))));
    return read;
  });
  const readWith = [...classes, ultras];
  part("pictures", () => {
    const skills = readWith.flatMap((one) => one.skills);
    skills.forEach(checkPictures);
    const names = skills.flatMap(({ rarePictures }) => Object.values(rarePictures ?? {}));
    must(new Set(names).size === names.length);
  });
  const regions = part("regions", () => {
    const read = z.array(regionSchema).min(1).parse(file.regions);
    findMap(read, START_MAP);
    must(read.every(({ access }) => access.kind === "open" || REGION_UNLOCKS.has(access.unlockId)));
    return read;
  });
  const encounterTables = part("encounterTables", () => {
    const read = z.array(z.looseObject({ id: z.string().min(1), regionId: z.string().min(1) })).parse(file.encounterTables);
    for (const table of read) {
      checkEncounterTable(table as unknown as EncounterTable, classes);
      must(regions.some(({ id }) => id === table.regionId));
    }
    return read as unknown as EncounterTable[];
  });
  const bosses = part("bosses", () => {
    const read = z.array(z.looseObject({ id: z.string().min(1) })).parse(file.bosses);
    const wanted = regions.flatMap(({ maps }) => maps.flatMap(({ boss }) => (boss ? [boss.bossRef] : [])));
    must(wanted.every((bossRef) => read.some(({ id }) => id === bossRef)));
    must(read.every((boss) => checkBossEncounter(boss, classes, STARTING_BOSS_LIMITS).passes));
    return read;
  });
  part("pictures", () => {
    // The skills only a boss carries have a card of their own as well, and the boss is drawn as one picture.
    const all = bosses as unknown as Pick<BossEncounter, "picture" | "ownSkills">[];
    const own = all.flatMap(({ ownSkills }) => ownSkills);
    own.forEach(checkPictures);
    const names = [...readWith.flatMap(({ skills }) => skills), ...own].flatMap(({ rarePictures }) => Object.values(rarePictures ?? {}));
    must(new Set(names).size === names.length);
    // Both fights are with the same boss, so they may share its picture, but a skill never does. A boss without one would
    // stand in its fight as nothing at all.
    must(all.every(({ picture }) => picture !== undefined && picture !== "" && !names.includes(picture)));
  });
  const start = { ...START_MAP, tile: findMap(regions, START_MAP).entrance };
  return { classes, ultras, readWith, regions, encounterTables, bosses, start, skillById: skillsById(readWith) };
}
