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
import type { FightPart } from "./season/fightRules";
import { FIGHTS, QUICK_BOSS_FIGHTS } from "./season/limits.ts";
import { RULES, type Finding, type RuleName } from "./season/rules.ts";

const root = resolve(import.meta.dirname, "..");
const [command = "", first = "", second = ""] = process.argv.slice(2);
const load = async <T>(path: string) => (await runnerImport<T>(resolve(root, path), { configFile: false, root, logLevel: "silent" })).module;

const { readPractice } = await load<typeof import("./season/candidate")>("scripts/season/candidate.ts");
const { mustBeOutside, readFolder, readNotes, readTuning, SafeMessage, saveClasses, saveNotes, saveTuning, saveWorld, startFolder, writeFolder } = await load<typeof import("./season/folder")>("scripts/season/folder.ts");
const { descriptionsIn, pictureOrders, pictureProblems } = await load<typeof import("./season/pictureList")>("scripts/season/pictureList.ts");
const practice = readPractice(root);

const HELP = [
  "Use one of these. The secret folder is always outside this repository.",
  "npm run season rules                                       lists every rule",
  "npm run season landmarks                                   lists the kinds of landmarks, and where each may stand",
  "npm run season start <secret folder>                       lays out an empty world",
  "npm run season fill <secret folder>                        writes the world from the plain text in its folder plan",
  "npm run season fill <secret folder> numbers                the same, and every cost and strength is written again",
  "npm run season read <secret folder>                        checks every rule that needs no fights, in a few seconds",
  "npm run season look <secret folder>                        draws the maps as the game does, into maps.html",
  "npm run season tune <secret folder>                        repairs how strong the skills are, in a few minutes up to half an hour",
  "npm run season suggest <secret folder>                     looks for strong combinations, in some minutes",
  "npm run season skills <secret folder>                      checks the fights that are not against a boss, in a minute or two",
  "npm run season bosses <secret folder>                      a quick look at the two bosses only, with fewer fights",
  "npm run season check <secret folder>                       checks every rule, in some minutes",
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

async function check(folder: string, withFights: boolean, { notYet, part }: { notYet?: RuleName; part?: FightPart } = {}): Promise<boolean> {
  const { brokenRules, checkSeason, readingFindings } = await load<typeof import("./season/check")>("scripts/season/check.ts");
  const world = readFolder(root, folder, practice);
  let findings: Finding[] = readingFindings(world, practice).filter(({ rule }) => rule !== notYet);
  // A check without fights keeps the numbers of the last ones, and so does a part of the check for the other part.
  const before = readNotes(folder).numbers as object | undefined;
  let numbers = before ?? {};
  if (withFights && findings.length === 0) {
    const checked = await withCores((play) => checkSeason(world, practice, play, part === "bosses" ? { ...FIGHTS, boss: QUICK_BOSS_FIGHTS } : FIGHTS, part));
    findings = checked.findings;
    numbers = {
      ...(part ? before : {}),
      ...Object.fromEntries(Object.entries(checked.tally).map(([name, [won, of]]) => [name, { [name.includes(" uses ") ? "timesInAHundredFights" : "winsInAHundred"]: Number(((100 * won) / of).toFixed(1)), fights: of }])),
    };
  }
  saveNotes(folder, { toRepair: findings, numbers });
  const broken = brokenRules(findings);
  // A world with something still left out has not passed, so then nothing is said.
  if (broken.length > 0 || !notYet) console.log(broken.length === 0 ? "pass" : ["fail", ...broken.map((rule) => `- ${rule}`)].join("\n"));
  return broken.length === 0;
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
  const orders = pictureOrders({ ...world, pictureDescriptions });
  const save = async (file: string, content: unknown, key: string) => writeFileSync(file, `${JSON.stringify(await seal(content, key), null, 2)}\n`);
  if (inPlace) mkdirSync(season, { recursive: true });
  await save(`${target}.sealed.json`, world, worldKey);
  await save(`${target}-pictures.sealed.json`, orders, listKey);
  console.log("Sealed the world and the list of pictures.");
  return true;
}

const open = async (file: string, keyName: string) => unseal(JSON.parse(readFileSync(file, "utf8")), keyFrom(keyName));
const openOrders = async (file: string) => (await open(file, "PICTURE_LIST_KEY")) as ReturnType<typeof pictureOrders>;

async function openAgain(name: string, folder: string): Promise<void> {
  const world = (await open(`${name}.sealed.json`, "BOSS_FILE_KEY")) as Omit<Candidate, "pictureDescriptions">;
  const orders = await openOrders(`${name}-pictures.sealed.json`);
  writeFolder(root, folder, { ...world, pictureDescriptions: descriptionsIn(world, orders) });
}

async function checkPictures(file: string, folder: string): Promise<boolean> {
  mustBeOutside(root, folder);
  const failed = new Set((await openOrders(file)).flatMap((order) => pictureProblems(order, folder)));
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
  if (command === "fill") {
    const { fillFromPlan } = await load<typeof import("./season/plan")>("scripts/season/plan.ts");
    const world = fillFromPlan(first, readFolder(root, first, practice), second === "numbers");
    // What follows from the rest is left out, so it is worked out anew each time the folder is read.
    for (const map of world.regions.flatMap(({ maps }) => maps)) delete (map as { sideEntrances?: unknown }).sideEntrances;
    for (const table of world.encounterTables) if (table.id.endsWith("-shallow-water")) delete table.homes;
    saveWorld(first, world);
    console.log("Filled in the world from the plan.");
    return true;
  }
  if (command === "look") {
    const { mapPicture } = await load<typeof import("./season/mapPicture")>("scripts/season/mapPicture.ts");
    writeFileSync(join(first, "maps.html"), mapPicture(readFolder(root, first, practice).regions));
    writeFileSync(join(first, "maps-today.html"), mapPicture(practice.regions));
    console.log("The pictures are in maps.html, and today's maps in maps-today.html.");
    return true;
  }
  if (command === "read" || command === "check") return check(first, command === "check");
  // One part of the check, for a session that is changing only that.
  if (command === "skills" || command === "bosses") return check(first, true, { part: command });
  // The combinations depend on how strong the skills are, so these two run before they are chosen.
  if (command === "tune" || command === "suggest") {
    if (!(await check(first, false, { notYet: "hidden-combinations" }))) return false;
  }
  if (command === "suggest") {
    const { suggestCombinations } = await load<typeof import("./season/suggest")>("scripts/season/suggest.ts");
    const world = readFolder(root, first, practice);
    saveNotes(first, { suggestions: await withCores((play) => suggestCombinations(world, play)) });
    console.log("The suggestions are in notes.json.");
    return true;
  }
  if (command === "tune") {
    const { asWritten, rememberTuning, tune } = await load<typeof import("./season/tune")>("scripts/season/tune.ts");
    const world = readFolder(root, first, practice);
    // The best so far is saved after every round, so it can be stopped at any time and nothing is lost.
    const written = asWritten(world.classes, readTuning(first));
    const tell = (done: number, of: number, best: Candidate) => {
      // In this order, so that stopping it in between never loses the written numbers.
      saveTuning(first, rememberTuning(written, best.classes));
      saveClasses(first, best.classes);
      console.log(`${done} of ${of} rounds`);
    };
    await withCores((play) => tune(world, play, tell, written));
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
  console.error((error as { isSafe?: true }).isSafe ? (error as Error).message : "Something went wrong. The reason is not shown, because it can hold a secret. If there is a secret folder, it is in its error.txt.");
  const folder = [first, second].find((path) => path && existsSync(join(path, "classes")));
  if (!((error as { isSafe?: true }).isSafe) && folder) writeFileSync(join(folder, "error.txt"), String((error as Error)?.stack ?? error));
  process.exitCode = 1;
}
