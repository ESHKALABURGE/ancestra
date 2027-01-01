// Makes and checks a new season's world without anybody reading it (#518). How to use it: docs/process/season-session.md
//
// WHAT THIS PRINTS IS SAFE TO SHOW TO ANYBODY: pass or fail, and the names of the rules that failed. Everything else goes
// into the secret folder. So please never add a line that prints an error text, an id, a name or a number from a world.
import { existsSync, mkdirSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { basename, dirname, join, relative, resolve } from "node:path";
import { runnerImport } from "vite";
import { seal, unseal } from "../convex/sealedFile.ts";
import type { Candidate } from "./season/candidate";
import { withCores } from "./season/cores.ts";
import { FIGHTS } from "./season/limits.ts";
import { RULES, type Finding, type RuleName } from "./season/rules.ts";
import { validatePngFile } from "./validate-creature-art.mjs";

const root = resolve(import.meta.dirname, "..");
const [command = "", first = "", second = ""] = process.argv.slice(2);
const load = async <T>(path: string) => (await runnerImport<T>(resolve(root, path), { configFile: false, root, logLevel: "silent" })).module;

const { readPractice } = await load<typeof import("./season/candidate")>("scripts/season/candidate.ts");
const { mustBeOutside, readFolder, SafeMessage, saveClasses, saveNotes, startFolder, writeFolder } = await load<typeof import("./season/folder")>("scripts/season/folder.ts");
const practice = readPractice(root);

const HELP = [
  "Use one of these. The secret folder is always outside this repository.",
  "npm run season rules                                       lists every rule",
  "npm run season landmarks                                   lists the kinds of landmarks, and where each may stand",
  "npm run season start <secret folder>                       lays out an empty world",
  "npm run season read <secret folder>                        checks every rule that needs no fights, in a few seconds",
  "npm run season tune <secret folder>                        repairs how strong the skills are, in a few minutes",
  "npm run season suggest <secret folder>                     looks for strong combinations, in under a minute",
  "npm run season check <secret folder>                       checks every rule, in about a minute",
  "npm run season seal <secret folder> content/season/<name>  checks once more, and seals the world and the list of pictures",
  "npm run season open content/season/<name> <secret folder>  opens a sealed world again, to change something in it",
  "npm run season open-pictures <name>-pictures.sealed.json <secret folder>     opens the list for the picture session",
  "npm run season check-pictures <name>-pictures.sealed.json <secret folder>    checks the finished pictures in that folder",
].join("\n");

const keyFrom = (name: string): string => {
  const key = process.env[name];
  if (!key) throw new SafeMessage(`Set ${name} for this one command first.`);
  return key;
};

async function check(folder: string, withFights: boolean, notYet?: RuleName): Promise<boolean> {
  const { brokenRules, checkSeason, readingFindings } = await load<typeof import("./season/check")>("scripts/season/check.ts");
  const world = readFolder(root, folder, practice);
  let findings: Finding[] = readingFindings(world, practice).filter(({ rule }) => rule !== notYet);
  let numbers = {};
  if (withFights && findings.length === 0) {
    const checked = await withCores((play) => checkSeason(world, practice, play, FIGHTS));
    findings = checked.findings;
    numbers = Object.fromEntries(Object.entries(checked.tally).map(([name, [won, of]]) => [name, { winsInAHundred: Number(((100 * won) / of).toFixed(1)), fights: of }]));
  }
  saveNotes(folder, { toRepair: findings, numbers });
  const broken = brokenRules(findings);
  // A world with something still left out has not passed, so then nothing is said.
  if (broken.length > 0 || !notYet) console.log(broken.length === 0 ? "pass" : ["fail", ...broken.map((rule) => `- ${rule}`)].join("\n"));
  return broken.length === 0;
}

/** One entry of the list that goes to the picture session. */
interface PictureOrder {
  skillName: string;
  classId: "emberoth" | "gravorn" | "thalune" | "zephyrn" | "noctharn" | "briaroth";
  part: string;
  description: string;
  pictures: { card: string; part: string; left?: string; right?: string };
}

async function sealFolder(secret: string, name: string): Promise<boolean> {
  const target = resolve(name);
  const season = resolve(root, "content/season");
  const real = (path: string) => (existsSync(path) ? realpathSync(path) : path);
  const isOutside = (of: string, path: string) => relative(real(of), real(path)).startsWith("..");
  const inPlace = dirname(target) === season && (!existsSync(season) || real(season) === resolve(real(root), "content/season"));
  // A throwaway world is sealed outside the repository. Inside it there is one place for a sealed world, and no other.
  const elsewhere = existsSync(dirname(target)) && isOutside(root, dirname(target)) && isOutside(secret, dirname(target));
  if (!(inPlace || elsewhere) || !/^[a-z0-9-]+$/.test(basename(target))) {
    throw new SafeMessage("The second name has to be content/season/<name>, in small letters. For a throwaway world it may also be <folder>/<name>, in a folder that exists, outside this repository and outside the secret folder.");
  }
  const [worldKey, listKey] = [keyFrom("BOSS_FILE_KEY"), keyFrom("PICTURE_LIST_KEY")];
  if (worldKey === listKey) throw new SafeMessage("The two keys have to differ, or the picture session could open the world.");
  if (!(await check(secret, true))) return false;
  const { pictureDescriptions, ...world } = readFolder(root, secret, practice);
  const orders: PictureOrder[] = world.classes.flatMap((one) =>
    one.skills.flatMap(({ id, name, part, rarePictures }) =>
      rarePictures ? [{ skillName: name, classId: one.id as PictureOrder["classId"], part, description: pictureDescriptions[id], pictures: rarePictures }] : [],
    ),
  );
  const save = async (file: string, content: unknown, key: string) => writeFileSync(file, `${JSON.stringify(await seal(content, key), null, 2)}\n`);
  if (inPlace) mkdirSync(season, { recursive: true });
  await save(`${target}.sealed.json`, world, worldKey);
  await save(`${target}-pictures.sealed.json`, orders, listKey);
  console.log("Sealed the world and the list of pictures.");
  return true;
}

const open = async (file: string, keyName: string) => unseal(JSON.parse(readFileSync(file, "utf8")), keyFrom(keyName));
const openOrders = async (file: string) => (await open(file, "PICTURE_LIST_KEY")) as PictureOrder[];

async function openAgain(name: string, folder: string): Promise<void> {
  const world = (await open(`${name}.sealed.json`, "BOSS_FILE_KEY")) as Omit<Candidate, "pictureDescriptions">;
  const orders = await openOrders(`${name}-pictures.sealed.json`);
  const about = new Map(orders.map(({ pictures, description }) => [pictures.card, description]));
  const rare = world.classes.flatMap(({ skills }) => skills).filter((skill) => skill.rarePictures);
  writeFolder(root, folder, { ...world, pictureDescriptions: Object.fromEntries(rare.map(({ id, rarePictures }) => [id, about.get(rarePictures!.card)!])) });
}

async function checkPictures(file: string, folder: string): Promise<boolean> {
  mustBeOutside(root, folder);
  const failed = new Set<string>();
  for (const { classId, pictures } of await openOrders(file)) {
    for (const [what, name] of Object.entries(pictures)) {
      const path = join(folder, `${name}.png`);
      if (!existsSync(path)) failed.add("missing");
      else for (const id of validatePngFile(path, { type: what === "card" ? "card" : "part", classId }).failedChecks) failed.add(id);
    }
  }
  console.log(failed.size === 0 ? "pass" : ["fail", ...[...failed].sort().map((id) => `- ${id}`)].join("\n"));
  return failed.size === 0;
}

async function run(): Promise<boolean> {
  if (command === "rules") {
    for (const [name, says] of Object.entries(RULES)) console.log(`${name}: ${says}`);
    return true;
  }
  if (command === "landmarks") {
    // Only what the practice world shows today, so it says nothing about a new one.
    const { LANDMARK_PLACES } = await load<typeof import("./season/mapRules")>("scripts/season/mapRules.ts");
    for (const [kind, { regions, tiles }] of LANDMARK_PLACES) console.log(`${[...regions].join()}: ${kind} on ${[...tiles].join(" ")}`);
    return true;
  }
  if (!first) throw new SafeMessage(HELP);
  if (command === "start") {
    startFolder(root, first, practice);
    console.log("Laid out an empty world.");
    return true;
  }
  if (command === "read" || command === "check") return check(first, command === "check");
  // The combinations depend on how strong the skills are, so these two run before they are chosen.
  if (command === "tune" || command === "suggest") {
    if (!(await check(first, false, "hidden-combinations"))) return false;
  }
  if (command === "suggest") {
    const { suggestCombinations } = await load<typeof import("./season/suggest")>("scripts/season/suggest.ts");
    const world = readFolder(root, first, practice);
    saveNotes(first, { suggestions: await withCores((play) => suggestCombinations(world, play)) });
    console.log("The suggestions are in notes.json.");
    return true;
  }
  if (command === "tune") {
    const { tune } = await load<typeof import("./season/tune")>("scripts/season/tune.ts");
    const world = readFolder(root, first, practice);
    const tuned = await withCores((play) => tune(world, play, (done, of) => console.log(`${done} of ${of} rounds`)));
    saveClasses(first, tuned.classes);
    return true;
  }
  if (command === "seal" && second) return sealFolder(first, second);
  if (command === "open" && second) {
    await openAgain(first, second);
    console.log("Opened the world into the secret folder.");
    return true;
  }
  if (command === "open-pictures" && second) {
    mustBeOutside(root, second);
    writeFileSync(join(second, "pictures-to-make.json"), `${JSON.stringify(await openOrders(first), null, 2)}\n`, { mode: 0o600 });
    console.log("Opened the list of pictures into the secret folder.");
    return true;
  }
  if (command === "check-pictures" && second) return checkPictures(first, second);
  throw new SafeMessage(HELP);
}

try {
  process.exitCode = (await run()) ? 0 : 1;
} catch (error) {
  // Any other error text can quote the world, so it is kept in the secret folder instead of shown.
  console.error(error instanceof SafeMessage ? error.message : "Something went wrong. The reason is not shown, because it can hold a secret. If there is a secret folder, it is in its error.txt.");
  const folder = [first, second].find((path) => path && existsSync(join(path, "classes")));
  if (!(error instanceof SafeMessage) && folder) writeFileSync(join(folder, "error.txt"), String((error as Error)?.stack ?? error));
  process.exitCode = 1;
}
