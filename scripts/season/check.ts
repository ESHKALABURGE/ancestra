import { readWorld, SealedWorldProblem, type SealedPart } from "../../convex/sealedWorld";
import { creatureClassSchema, regionSchema } from "../../packages/contracts/src/index.ts";
import { checkBossEncounter, STARTING_BOSS_LIMITS } from "../../packages/game-rules/src/encounter/boss-limits";
import { checkEncounterTable } from "../../packages/game-rules/src/encounter/wild-group";
import { checkContent } from "../content-checker";
import { manaProblems } from "../../packages/game-rules/src/creature/mana-limits";
import { MOST_RARE_PARTS } from "../../packages/game-rules/src/creature/rare-parts";
import { bossFindings } from "./bossRules";
import { allSkills, withUltras, type Candidate, type Practice } from "./candidate";
import type { Play } from "./cores";
import { fightFindings, fightJobs, strongestTeams, type FightCounts } from "./fightRules";
import { drawingFindings, mapFindings } from "./mapRules";
import type { Tally } from "./measure";
import { RULES, type Finding, type RuleName } from "./rules";
import { skillFindings } from "./skillRules";
import { wildFindings } from "./wildRules";

const FILE_RULES: Record<SealedPart, RuleName> = { classes: "file-classes", ultras: "file-ultras", pictures: "file-pictures", regions: "file-regions", encounterTables: "file-wild", bosses: "file-boss" };

/** Why a part has the wrong shape. The server's check throws that away on purpose, and the secret session needs it. */
function whyRefused(world: Candidate, part: SealedPart): string[] {
  const tried = (what: string, read: () => unknown) => {
    try {
      read();
      return [];
    } catch (error) {
      return [`${what}: ${(error as Error).message}`];
    }
  };
  const twice = (ids: string[]) => ids.filter((id, i) => ids.indexOf(id) !== i).map((id) => `the id ${JSON.stringify(id)} is there twice`);
  if (part === "classes") return [...world.classes.flatMap((one) => tried(one.id, () => creatureClassSchema.parse(one))), ...twice(allSkills(world).map(({ id }) => id))];
  if (part === "ultras") return ["they need one rare skill for each body part, with the class id \"ultra\"", ...tried("ultras", () => creatureClassSchema.parse(world.ultras)), ...twice(withUltras(world).map(({ id }) => id))];
  if (part === "regions") return world.regions.flatMap((region) => tried(region.id, () => regionSchema.parse(region)));
  if (part === "encounterTables") return world.encounterTables.flatMap((table) => tried(table.id, () => checkEncounterTable(table, world.classes)));
  if (part === "bosses") return world.bosses.flatMap((boss) => checkBossEncounter(boss, world.classes, STARTING_BOSS_LIMITS).problems);
  const ownSkills = world.bosses.flatMap((boss) => boss.ownSkills);
  return ["every skill needs rarePictures with a card. An ordinary one also needs artAssetKey, and a rare one a part, with left and right for arms", ...twice([...withUltras(world), ...ownSkills].flatMap(({ rarePictures }) => Object.values(rarePictures ?? {})))];
}

/** Asks the server's own check. It stops at the first wrong part. */
function fileFindings(world: Candidate): Finding[] {
  try {
    readWorld(world);
    return [];
  } catch (error) {
    const part = (Object.keys(FILE_RULES) as SealedPart[]).find((name) => error instanceof SealedWorldProblem && error.message.endsWith(`: ${name}.`)) ?? "classes";
    return ["the server's own check refuses this part", ...whyRefused(world, part)].map((detail) => ({ rule: FILE_RULES[part], detail }));
  }
}

/** The content check of the practice world (scripts/content-checker.ts). */
function contentFindings({ classes, ultras, regions }: Candidate): Finding[] {
  const asFiles = (folder: string, items: { id: string }[]) => items.map((item) => ({ path: `${folder}/${item.id}.json`, text: JSON.stringify(item) }));
  const { problems } = checkContent([...asFiles("classes", classes), ...asFiles("regions", regions)]);
  // The ultra skills are in no class file, but what they may cost and give in mana is the same.
  const ofUltras = ultras.skills.flatMap((skill) => manaProblems(skill).map((problem) => `${skill.id} ${problem}`));
  return [...problems, ...ofUltras].map((detail) => ({ rule: "content-check", detail }));
}

/** A combination names skills for up to three creatures. One creature has one class of its own and one skill for each part. */
function combinationFindings(world: Candidate): Finding[] {
  const skills = new Map(allSkills(world).map((skill) => [skill.id, skill]));
  const fine = (creature: unknown): boolean => {
    const named = Array.isArray(creature) ? creature.map((id) => skills.get(id)) : [undefined];
    return named.every((skill) => skill !== undefined && skill.classId === named[0]!.classId) && new Set(named.map((skill) => skill!.part)).size === named.length && named.filter((skill) => skill!.rare).length <= MOST_RARE_PARTS;
  };
  return world.combinations.flatMap((combination, i) =>
    Array.isArray(combination) && combination.length <= 3 && combination.every(fine) ? [] : [{ rule: "hidden-combinations" as const, detail: `number ${i + 1} is not written as one list of skills for each creature, of one class, one skill a part and at most ${MOST_RARE_PARTS} rare ones` }],
  );
}

/** The rules that need no fights. They take about a second. */
export function readingFindings(world: Candidate, practice: Practice): Finding[] {
  const file = fileFindings(world);
  const refused = file[0]?.rule;
  // Without the right shape the rules about that part cannot be read, and nor can the parts after it. The skills come
  // first, so they are looked at while the maps are not drawn yet, and the maps while the wild creatures are missing.
  if (refused === "file-classes" || refused === "file-ultras") return file;
  if (refused === "file-regions") return [...file, ...skillFindings(world, practice), ...drawingFindings(world.regions)];
  if (refused === "file-wild") return [...file, ...skillFindings(world, practice), ...mapFindings(world, practice)];
  return [...file, ...skillFindings(world, practice), ...mapFindings(world, practice), ...wildFindings(world, practice), ...(refused === "file-boss" ? [] : bossFindings(world, practice)), ...combinationFindings(world), ...contentFindings(world)];
}

/** Every rule of the design. The fights are only played for a world that passes all the others. */
export async function checkSeason(world: Candidate, practice: Practice, play: Play, fights: FightCounts): Promise<{ findings: Finding[]; tally: Tally }> {
  const findings = readingFindings(world, practice);
  if (findings.length > 0) return { findings, tally: {} };
  const tally = { ...(await play(world, fightJobs(world, fights))), ...(await strongestTeams(world, play, fights.teams)) };
  return { findings: fightFindings(world, tally), tally };
}

/** Only the fights against the two bosses, as many as in the whole check, for trying one group after another. */
export async function checkBoss(world: Candidate, play: Play, fights: FightCounts): Promise<{ findings: Finding[]; tally: Tally }> {
  const tally = await play(world, fightJobs(world, fights).filter(({ kind }) => kind === "boss"));
  return { findings: fightFindings(world, tally).filter(({ rule }) => rule === "boss-winnable" || rule === "awakened-winnable"), tally };
}

/** The only thing that may be shown: the names of the broken rules, in the order of the list. */
export const brokenRules = (findings: readonly Finding[]): RuleName[] => {
  const broken = new Set(findings.map(({ rule }) => rule));
  return (Object.keys(RULES) as RuleName[]).filter((rule) => broken.has(rule));
};
