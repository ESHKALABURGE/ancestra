import { crossingProblems, drawingProblems, mapProblems, safePathProblems } from "./map-checks.ts";
import type { z } from "zod";
import { BODY_PARTS, creatureClassSchema, type Economy, economySchema, lifeSkillFileSchema, questFileSchema, regionSchema } from "../packages/contracts/src/index.ts";
import { manaProblems } from "../packages/game-rules/src/creature/mana-limits.ts";
import { starterSkills } from "../packages/game-rules/src/starter.ts";
import { sideEntranceProblems } from "./entrance-checks.ts";
import { isPatchNoteFile, patchNoteProblems, type PictureExists } from "./patch-note-checks.ts";
import { questProblems, taskProblems } from "./task-checks.ts";

export interface ContentFile {
  /** Where it is inside content/, for example "regions/region-1.json". */
  path: string;
  text: string;
}
export interface CheckResult {
  /** One line per problem, each starting with the file it is in. */
  problems: string[];
  /** Files that are valid JSON but have no agreed shape to check against yet. */
  unchecked: string[];
}

/** The folders whose shape is agreed. Add a line here when another one is. */
const SHAPES = {
  regions: regionSchema,
  classes: creatureClassSchema,
  skills: lifeSkillFileSchema,
  quests: questFileSchema,
} satisfies Record<string, z.ZodType>;
type Folder = keyof typeof SHAPES;
type Parsed = { [F in Folder]: { path: string; data: z.infer<(typeof SHAPES)[F]> }[] };

/** `pictureExists` answers for the pictures of patch notes. Left out, only how they are written is checked. */
export function checkContent(files: ContentFile[], pictureExists?: PictureExists): CheckResult {
  const problems: string[] = [];
  const unchecked: string[] = [];
  const parsed: Parsed = { regions: [], classes: [], skills: [], quests: [] };
  const patchNotes: { path: string; data: unknown }[] = [];
  let economy: Economy | undefined;

  for (const { path, text } of files) {
    let data: unknown;
    try {
      data = JSON.parse(text);
    } catch (error) {
      problems.push(`${path}: not valid JSON. ${(error as Error).message}`);
      continue;
    }
    const report = (error: z.ZodError) => {
      for (const issue of error.issues) {
        problems.push(`${path}: ${issue.path.length ? `${issue.path.join(".")}: ` : ""}${issue.message}`);
      }
    };
    if (path === "economy.json") {
      const result = economySchema.safeParse(data);
      if (result.success) economy = result.data;
      else report(result.error);
      continue;
    }
    if (isPatchNoteFile(path)) {
      patchNotes.push({ path, data });
      continue;
    }
    const folder = path.split("/")[0];
    if (!Object.hasOwn(SHAPES, folder)) {
      unchecked.push(path);
      continue;
    }
    if (folder === "regions") {
      // Says exactly which tile is wrong. The shape check below could only point at a whole row.
      const drawing = drawingProblems(data);
      problems.push(...drawing.map((problem) => `${path}: ${problem}`));
      if (drawing.length) continue;
    }
    const result = SHAPES[folder as Folder].safeParse(data);
    if (!result.success) {
      report(result.error);
      continue;
    }
    if (path !== `${folder}/${result.data.id}.json`) {
      problems.push(`${path}: the file name must match its id, "${result.data.id}"`);
    }
    (parsed[folder as Folder] as { path: string; data: unknown }[]).push({ path, data: result.data });
  }

  // Rules that need more than one file.
  const unique = (what: string, items: { path: string; key: string }[]) => {
    const first = new Map<string, string>();
    for (const { path, key } of items) {
      const other = first.get(key);
      if (other) problems.push(`${path}: ${what} "${key}" is already used in ${other}`);
      else first.set(key, path);
    }
  };
  unique("place in the world", parsed.regions.map(({ path, data }) => ({ path, key: `${data.cell.x},${data.cell.y}` })));
  // The activity log keeps both under one name, so a quest may not have the id of a task.
  unique("task id", [
    ...parsed.skills.flatMap(({ path, data }) => data.tasks.map((t) => ({ path, key: t.id }))),
    ...parsed.quests.flatMap(({ path, data }) => data.quests.map((q) => ({ path, key: q.id }))),
  ]);
  unique("skill id", parsed.classes.flatMap(({ path, data }) => data.skills.map((s) => ({ path, key: s.id }))));
  const bosses = parsed.regions.flatMap(({ path, data }) => data.maps.flatMap((m) => (m.boss ? [{ path, key: m.boss.bossRef }] : [])));
  unique("boss", bosses);
  for (const { path, data } of parsed.regions) {
    const { access } = data;
    if (access.kind === "gated" && !bosses.some((boss) => boss.key === access.bossRef)) {
      problems.push(`${path}: access.bossRef: no map has a boss called "${access.bossRef}"`);
    }
  }
  for (const { path, data } of parsed.regions) {
    problems.push(...data.maps.flatMap(mapProblems).map((problem) => `${path}: ${problem}`));
  }
  problems.push(...crossingProblems(parsed.regions), ...safePathProblems(parsed.regions));
  for (const { path, data } of parsed.skills) {
    for (const task of data.tasks) {
      if (task.lifeSkillId !== data.id) problems.push(`${path}: task "${task.id}" belongs to "${task.lifeSkillId}"`);
    }
  }
  problems.push(...taskProblems(parsed.skills, economy), ...questProblems(parsed.quests, economy));
  problems.push(...sideEntranceProblems(parsed.regions));
  problems.push(...patchNoteProblems(patchNotes, pictureExists));
  // A new player's first creature is drawn from the common skills of the class they pick (#48).
  for (const { path, data } of parsed.classes) {
    for (const part of BODY_PARTS) {
      if (!starterSkills(data, part).length) problems.push(`${path}: no common skill (tier 1) for the ${part}, so a starter cannot be drawn`);
    }
    // What a skill costs, and the most mana it may give (docs/design/battle.md 7.2).
    for (const skill of data.skills) problems.push(...manaProblems(skill).map((problem) => `${path}: ${skill.id} ${problem}`));
  }
  return { problems, unchecked };
}
