import { z } from "zod";

/** What a note is about, in the order the kinds are shown. */
export const PATCH_NOTE_KINDS = ["new", "better", "balance", "fixed"] as const;
export type PatchNoteKind = (typeof PATCH_NOTE_KINDS)[number];

/** One line of at most `most` letters, so that it fits the "What's new" sheet on a phone. */
const words = (most: number) =>
  z
    .string("is missing, or is not text")
    .trim()
    .min(1, "is empty")
    .max(most, `is too long: use ${most} letters or fewer`)
    .refine((text) => !text.includes("\n"), "has to be one line");

/** Art that is already in the game: a file of the website, or the painting of a real-life skill. */
const picture = z
  .string("has to be text")
  .regex(
    /^(\/assets\/[a-z0-9/-]+\.(png|webp|jpg)|skill\/[a-z]+)$/,
    'has to be a picture of the website, such as "/assets/ui/hero-shrine.png", or the painting of a real-life skill, such as "skill/running"',
  );

/** One change a player notices. Before a release it is a file of its own in content/patch-notes/next/. */
export const patchNoteSchema = z.strictObject({
  kind: z.enum(PATCH_NOTE_KINDS, `has to be one of these: ${PATCH_NOTE_KINDS.join(", ")}`),
  title: words(32),
  text: words(110),
  picture: picture.optional(),
  /** The number of the pull request, for whoever reads the repo. The game does not show it. */
  pullRequest: z.int("has to be a number, such as 512").min(1, "has to be a number, such as 512").optional(),
});
export type PatchNote = z.infer<typeof patchNoteSchema>;

/** One release: content/patch-notes/<version>.json, written by `npm run release`. */
export const releaseSchema = z.strictObject({
  version: z.string("is missing, or is not text").regex(/^[1-9]\d*\.\d+(\.[1-9]\d*)?$/, 'has to look like "1.1", or "1.1.1" for an urgent fix'),
  date: z.iso.date('has to be a date such as "2026-12-28"'),
  title: words(40),
  /** The large picture on top. Left out: the island. */
  picture: picture.optional(),
  notes: z.array(patchNoteSchema, "has to be a list of notes").min(1, "needs at least one note"),
});
export type Release = z.infer<typeof releaseSchema>;

/** Below zero when `a` is the older version, above zero when it is the newer one. 1.10 is newer than 1.9. */
export function compareVersions(a: string, b: string): number {
  const [left, right] = [a, b].map((version) => version.split(".").map(Number));
  for (let i = 0; i < 3; i++) {
    const difference = (left[i] ?? 0) - (right[i] ?? 0);
    if (difference !== 0) return difference;
  }
  return 0;
}

/** The notes that wait in next/, in the order they are shown: by kind, then by file name. */
export function inOrder<N extends { name: string; note: PatchNote }>(waiting: readonly N[]): N[] {
  const place = ({ note }: N) => PATCH_NOTE_KINDS.indexOf(note.kind);
  return [...waiting].sort((a, b) => place(a) - place(b) || (a.name < b.name ? -1 : 1));
}
