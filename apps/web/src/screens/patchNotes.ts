import { inOrder, compareVersions, type PatchNote, type Release } from "../../../../packages/contracts/src/index.ts";
import { ERROR_AUDIENCE } from "../errors/audience";
import { keptIds } from "./keptIds";

// The patch notes, read from content/patch-notes/ when the website is built. How they are made: CONTRIBUTING.md.

export interface News {
  /** The notes that wait for the next release. Empty on the live site. */
  coming: readonly PatchNote[];
  /** Every release, newest first. */
  releases: readonly Release[];
  /** What a browser remembers once all of this was seen: the newest version, and each note that waits. */
  marks: readonly string[];
}

/** Puts the files in order. `testing` is false on the live site, where only released notes show. */
export function newsFrom(next: Record<string, PatchNote>, released: Record<string, Release>, testing: boolean): News {
  const waiting = testing ? inOrder(Object.entries(next).map(([path, note]) => ({ name: path.split("/").at(-1)!.replace(".json", ""), note }))) : [];
  const releases = Object.values(released).sort((a, b) => compareVersions(b.version, a.version));
  return {
    coming: waiting.map(({ note }) => note),
    releases,
    marks: [...releases.slice(0, 1).map(({ version }) => version), ...waiting.map(({ name }) => `next/${name}`)],
  };
}

export const NEWS = newsFrom(
  import.meta.glob<PatchNote>("../../../../content/patch-notes/next/*.json", { eager: true, import: "default" }),
  import.meta.glob<Release>("../../../../content/patch-notes/*.json", { eager: true, import: "default" }),
  ERROR_AUDIENCE === "testing",
);

/** Which news this browser has shown. Only what is on the screen depends on it, so it is never saved on the server. */
export const seenNews = keptIds("ancestra.seenNews", 200);

const longDate = new Intl.DateTimeFormat("en-GB", { dateStyle: "long", timeZone: "UTC" });
/** "28 December 2026" for "2026-12-28", the same day for everybody. */
export const releaseDate = (date: string) => longDate.format(new Date(date));
