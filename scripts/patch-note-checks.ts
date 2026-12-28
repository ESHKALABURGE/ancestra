// The rules for patch notes (content/patch-notes/). How a note and a release are made: CONTRIBUTING.md.
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import type { z } from "zod";
import {
  compareVersions,
  LIFE_SKILL_IDS,
  patchNoteSchema,
  releaseSchema,
  type PatchNote,
  type Release,
} from "../packages/contracts/src/index.ts";

export type PictureExists = (picture: string) => boolean;
type NoteFile = { path: string; data: unknown };

export const isPatchNoteFile = (path: string) => path.startsWith("patch-notes/");

const repo = resolve(import.meta.dirname, "..");
/** Whether a picture is in the game: a file of the website, or a real-life skill, which always has at least an icon. */
export const pictureInGame: PictureExists = (picture) => {
  if (!picture.startsWith("skill/")) return existsSync(resolve(repo, `apps/web/public${picture}`));
  const id = picture.slice("skill/".length);
  return LIFE_SKILL_IDS.some((known) => known === id) || existsSync(resolve(repo, `apps/web/src/screens/skillArtPlaceholder/${id}.webp`));
};

/** Everything that reads well: the notes that wait, the releases from new to old, and what is wrong with the rest. */
export function readPatchNotes(files: readonly NoteFile[], pictureExists: PictureExists = () => true) {
  const problems: string[] = [];
  const waiting: { path: string; name: string; note: PatchNote }[] = [];
  const released: { path: string; release: Release }[] = [];
  const report = (path: string, error: z.ZodError) => {
    for (const { path: place, message } of error.issues) problems.push(`${path}: ${[place.join("."), message].filter(Boolean).join(" ")}`);
  };
  const lookFor = (path: string, pictures: (string | undefined)[]) => {
    for (const picture of pictures) if (picture && !pictureExists(picture)) problems.push(`${path}: there is no picture "${picture}" in the game`);
  };

  for (const { path, data } of files) {
    const note = /^patch-notes\/next\/([a-z0-9]+(?:-[a-z0-9]+)*)\.json$/.exec(path);
    if (note) {
      const result = patchNoteSchema.safeParse(data);
      if (!result.success) report(path, result.error);
      else {
        lookFor(path, [result.data.picture]);
        waiting.push({ path, name: note[1], note: result.data });
      }
    } else if (path.startsWith("patch-notes/next/")) {
      problems.push(`${path}: name the file with small letters, numbers and hyphens, such as photo-proof.json`);
    } else {
      const result = releaseSchema.safeParse(data);
      if (!result.success) report(path, result.error);
      else {
        const { version, picture, notes } = result.data;
        if (path !== `patch-notes/${version}.json`) problems.push(`${path}: the file name must match its version, "${version}"`);
        lookFor(path, [picture, ...notes.map((each) => each.picture)]);
        released.push({ path, release: result.data });
      }
    }
  }

  released.sort((a, b) => compareVersions(b.release.version, a.release.version));
  released.slice(1).forEach(({ release: older }, i) => {
    const { path, release } = released[i];
    if (release.date < older.date) problems.push(`${path}: its date, ${release.date}, is before the date of version ${older.version}, ${older.date}`);
  });
  return { problems, waiting, releases: released.map(({ release }) => release) };
}

export const patchNoteProblems = (files: readonly NoteFile[], pictureExists?: PictureExists) => readPatchNotes(files, pictureExists).problems;
