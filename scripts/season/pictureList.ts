import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { BodyPart, CreatureSkill, SkillEffect } from "../../packages/contracts/src/index.ts";
import { validatePngFile, type AllowedSize } from "../validate-creature-art.mjs";
import { allSkills, type Candidate } from "./candidate";

// The locked list of every secret picture of a season. It is the only thing the picture session gets, so it says what
// each skill is and does. The picture follows the skill, and never the other way round.
//
// 137 pictures: 108 cards, 28 body parts, and the boss. The cards of the common skills come first, because a player sees
// those first. The seven arms parts are also cut into a left and a right hand, so they are 151 files.

const LEVELS = { 1: "common", 2: "uncommon", 3: "rare" } as Record<number, string>;

/** One picture to make. */
export interface PictureOrder {
  number: number;
  what: "card" | "part" | "boss";
  /** The name each file has to have, without ".png". */
  files: Record<string, string>;
  /** What its picture shows. The card and the body part of one skill have the same one. */
  description: string;
  name: string;
  /** "ultra" for a skill of no class. */
  classId?: string;
  /** Common, uncommon, rare or ultra, or "boss" for a skill that only the boss has. */
  level?: string;
  part?: BodyPart;
  /** What the skill does, in words and as the game reads it. */
  does?: string;
  target?: CreatureSkill["target"];
  effects?: readonly SkillEffect[];
  story?: string;
}

/** Every picture of this world, in the order in which to make them. */
export function pictureOrders({ classes, ultras, bosses, pictureDescriptions }: Pick<Candidate, "classes" | "ultras" | "bosses" | "pictureDescriptions">): PictureOrder[] {
  const ofSkill = (skill: CreatureSkill, level: string): Omit<PictureOrder, "number">[] => {
    const { card, part, ...hands } = skill.rarePictures!;
    const { id, name, classId, description: does, target, effects, originStory: story } = skill;
    const about = { description: pictureDescriptions[id], name, classId, level, part: skill.part, does, target, effects, story };
    return [{ what: "card", files: { card }, ...about }, ...(part === undefined ? [] : [{ what: "part" as const, files: { part, ...hands }, ...about }])];
  };
  const skills = allSkills({ classes });
  const [boss] = bosses;
  return [
    ...[1, 2, 3].flatMap((tier) => skills.filter((skill) => skill.tier === tier).flatMap((skill) => ofSkill(skill, LEVELS[tier]))),
    ...ultras.skills.flatMap((skill) => ofSkill(skill, "ultra")),
    ...bosses.flatMap(({ ownSkills }) => ownSkills.flatMap((skill) => ofSkill(skill, "boss"))),
    { what: "boss" as const, files: { boss: boss.picture! }, description: pictureDescriptions[boss.id], name: boss.name! },
  ].map((order, i) => ({ number: i + 1, ...order }));
}

/** The other way round: what each picture shows, by the id of its skill, and of the boss. */
export function descriptionsIn({ classes, ultras, bosses }: Omit<Candidate, "pictureDescriptions">, orders: readonly PictureOrder[]): Record<string, string> {
  const about = new Map(orders.map(({ files, description }) => [files.card ?? files.boss, description]));
  const skills = [...allSkills({ classes }), ...ultras.skills, ...bosses.flatMap(({ ownSkills }) => ownSkills)];
  return Object.fromEntries([...skills.map(({ id, rarePictures }) => [id, about.get(rarePictures!.card)!]), [bosses[0].id, about.get(bosses[0].picture!)!]]);
}

/** A card is at least twice as big as the game draws it on a laptop, in the same shape. */
const CARD_SIZES: AllowedSize[] = [2, 3, 4].map((times) => ({ width: 280 * times, height: 210 * times }));
/** The boss stands in the fight as one picture, as big as a body or sharper. */
const BOSS_SIZES: AllowedSize[] = [512, 1024].map((size) => ({ width: size, height: size }));
const MOST_BYTES = 2 * 1024 * 1024;

/** What is wrong with the finished files of one picture: only names of checks, which say nothing about what it shows. */
export function pictureProblems({ what, files, classId }: Pick<PictureOrder, "what" | "files" | "classId">, folder: string): string[] {
  return Object.values(files).flatMap((name) => {
    const path = join(folder, `${name}.png`);
    if (!existsSync(path) || readFileSync(path).length === 0) return ["missing"];
    if (what === "card") return validatePngFile(path, { type: "card", allowedSizes: CARD_SIZES, maxBytes: MOST_BYTES }).failedChecks;
    if (what === "boss") return validatePngFile(path, { type: "body", chroma: "none", allowedSizes: BOSS_SIZES, maxBytes: MOST_BYTES }).failedChecks;
    // An ultra is of no class, so which backdrop it was made on is not known.
    return validatePngFile(path, classId === "ultra" ? { type: "part", chroma: "none" } : { type: "part", classId }).failedChecks;
  });
}
