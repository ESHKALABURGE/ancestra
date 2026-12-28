// Makes a release out of the patch notes that wait (content/patch-notes/next/). How it is used: CONTRIBUTING.md.
// It only changes files. It never pushes, tags or merges.
import { existsSync, readdirSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { compareVersions, inOrder, PATCH_NOTE_KINDS, releaseSchema, type PatchNote, type PatchNoteKind, type Release } from "../packages/contracts/src/index.ts";
import { pictureInGame, readPatchNotes, type PictureExists } from "./patch-note-checks.ts";

const NOTES = "content/patch-notes";
const CHANGELOG = "CHANGELOG.md";
const KIND_WORDS: Record<PatchNoteKind, string> = { new: "New", better: "Better", balance: "Balance", fixed: "Fixed" };

/** "28 December 2026" for "2026-12-28". */
const longDate = (date: string) => new Intl.DateTimeFormat("en-GB", { dateStyle: "long", timeZone: "UTC" }).format(new Date(date));
/** The title a release has when nobody gave it one. */
const plainTitle = (version: string) => `Version ${version}`;
const heading = ({ version, title }: Release) => (title === plainTitle(version) ? version : `${version}: ${title}`);
const noteLine = ({ title, text, pullRequest }: PatchNote) => `- **${title}.** ${text}${pullRequest ? ` (#${pullRequest})` : ""}`;
/** The notes of a release under a small heading for each kind. */
const noteLines = ({ notes }: Release) =>
  PATCH_NOTE_KINDS.flatMap((kind) => {
    const some = notes.filter((note) => note.kind === kind);
    return some.length ? [`### ${KIND_WORDS[kind]}`, "", ...some.map(noteLine), ""] : [];
  });

/** All of CHANGELOG.md, from the releases, newest first. */
export const changelogText = (releases: readonly Release[]) =>
  [
    "# Changelog",
    "",
    "Written by `npm run release` from `content/patch-notes/`. Do not edit it by hand.",
    "",
    ...releases.flatMap((release) => [`## ${heading(release)}`, "", longDate(release.date), "", ...noteLines(release)]),
  ].join("\n");

export const pullRequestText = (release: Release) =>
  [`Title: Release ${heading(release)}`, "", "## Summary", "", `Everything on \`develop\` goes live as version ${release.version}.`, "", ...noteLines(release)].join("\n").trimEnd();

/** Reads every note and release in the repo at `root`. */
function readNotes(root: string, pictureExists: PictureExists) {
  const problems: string[] = [];
  const files = readdirSync(join(root, NOTES), { recursive: true })
    .map((name) => String(name).replaceAll("\\", "/"))
    .filter((name) => name.endsWith(".json"))
    .sort()
    .flatMap((name) => {
      const path = `patch-notes/${name}`;
      try {
        return [{ path, data: JSON.parse(readFileSync(join(root, "content", path), "utf8")) as unknown }];
      } catch (error) {
        problems.push(`${path}: not valid JSON. ${(error as Error).message}`);
        return [];
      }
    });
  const read = readPatchNotes(files, pictureExists);
  return { ...read, problems: [...problems, ...read.problems].map((problem) => `content/${problem}`) };
}

export interface ReleaseOptions {
  root: string;
  /** What was typed after the command. */
  args: readonly string[];
  /** "2026-12-28", on the calendar of whoever makes the release. */
  today: string;
  pictureExists?: PictureExists;
}

const HOW = 'Use it like this: npm run release -- 1.1 "A title of a few words". Add --dry-run to look first and change nothing.';

/** Does what was asked and gives back what to print. Throws, with nothing changed, when it cannot. */
export function makeRelease({ root, args, today, pictureExists = pictureInGame }: ReleaseOptions): string {
  const unknown = args.find((arg) => arg.startsWith("-") && arg !== "--dry-run");
  if (unknown) throw new Error(`"${unknown}" is not an option. ${HOW}`);
  const dryRun = args.includes("--dry-run");
  const [version, title, ...more] = args.filter((arg) => arg !== "--dry-run");
  if (!version) throw new Error(HOW);
  if (more.length > 0) throw new Error(`Put the title between quotation marks. ${HOW}`);

  const { problems, waiting, releases } = readNotes(root, pictureExists);
  if (problems.length > 0) throw new Error(["Correct these first:", ...problems].join("\n"));

  // After the words of a released note were corrected in its version file.
  if (version === "changelog") {
    if (!dryRun) writeFileSync(join(root, CHANGELOG), changelogText(releases));
    return dryRun ? `Would write ${CHANGELOG} again. Nothing was changed.` : `Wrote ${CHANGELOG} again, from ${NOTES}/.`;
  }

  if (waiting.length === 0) throw new Error(`There are no notes in ${NOTES}/next/, so there is nothing to release.`);
  const made = releaseSchema.safeParse({ version, date: today, title: title ?? plainTitle(version), notes: inOrder(waiting).map(({ note }) => note) });
  if (!made.success) throw new Error(made.error.issues.map(({ path, message }) => `The ${path.join(".")} ${message}.`).join("\n"));
  const release = made.data;
  const last = releases[0];
  if (last && compareVersions(version, last.version) <= 0) throw new Error(`${version} is not higher than the last version, ${last.version}.`);
  if (last && today < last.date) throw new Error(`Today, ${today}, is before the date of version ${last.version}, ${last.date}. Check the clock of this computer.`);

  const file = `${NOTES}/${version}.json`;
  if (!dryRun) {
    // The new files first: if one cannot be written, no note is lost.
    writeFileSync(join(root, file), `${JSON.stringify(release, null, 2)}\n`);
    writeFileSync(join(root, CHANGELOG), changelogText([release, ...releases]));
    for (const { path } of waiting) unlinkSync(join(root, "content", path));
  }

  const count = `${waiting.length} ${waiting.length === 1 ? "note" : "notes"}`;
  return [
    dryRun ? `A dry run: nothing was changed. Version ${version} would hold ${count}.` : `Version ${version} is made, with ${count}.`,
    ...(title ? [] : ['It has no title yet. Give one after the number, such as: npm run release -- 1.1 "A new look".']),
    "",
    "What to do next:",
    ...(dryRun
      ? ["1. Run it again without --dry-run, on a new branch from develop."]
      : [
          `1. Read ${file}. Its title, the order of the notes and the large picture on top ("picture") can still be changed there. Then run: npm run release -- changelog`,
          "2. Commit it on a branch of its own, and open a pull request into develop.",
          "3. When that is merged, try the test site once more.",
          "4. Open a pull request from develop into main, with the text below. The game goes live when it is merged.",
          "5. Never delete develop.",
        ]),
    "",
    "The text for the pull request from develop into main:",
    "",
    pullRequestText(release),
  ].join("\n");
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const root = resolve(import.meta.dirname, "..");
  // `npm run release 1.1 --dry-run`, without the two dashes, gives the option to npm instead of to us.
  const swallowed = process.env.npm_config_dry_run === "true" ? ["--dry-run"] : [];
  try {
    if (!existsSync(join(root, NOTES))) throw new Error(`There is no folder ${NOTES}.`);
    console.log(makeRelease({ root, args: [...process.argv.slice(2), ...swallowed], today: new Intl.DateTimeFormat("en-CA").format(new Date()) }));
  } catch (error) {
    console.error((error as Error).message);
    process.exit(1);
  }
}
