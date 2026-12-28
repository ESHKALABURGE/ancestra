import { expect, test } from "vitest";
import { compareVersions } from "../packages/contracts/src/index.ts";
import { checkContent } from "./content-checker.ts";
import { pictureInGame, readPatchNotes } from "./patch-note-checks.ts";

const note = { kind: "new", title: "Photo proof", text: "Add a photo to what you log." };
const release = (version: string, more: object = {}) => ({ version, date: "2026-12-28", title: "A title", notes: [note], ...more });
const problems = (path: string, data: unknown) => readPatchNotes([{ path: `patch-notes/${path}`, data }], pictureInGame).problems;

test("a good note and a good release pass, also as part of the content check", () => {
  const files = [
    { path: "patch-notes/next/photo-proof.json", text: JSON.stringify({ ...note, picture: "/assets/ui/hero-shrine.png", pullRequest: 12 }) },
    { path: "patch-notes/1.0.json", text: JSON.stringify(release("1.0", { picture: "skill/running" })) },
  ];
  expect(checkContent(files, pictureInGame)).toEqual({ problems: [], unchecked: [] });
  expect(checkContent([{ path: "patch-notes/next/a.json", text: JSON.stringify({ ...note, kind: "big" }) }]).problems).toEqual([
    "patch-notes/next/a.json: kind has to be one of these: new, better, balance, fixed",
  ]);
});

test("a problem says in plain words what is wrong with a note", () => {
  expect(problems("next/a.json", { ...note, title: undefined })).toEqual(["patch-notes/next/a.json: title is missing, or is not text"]);
  expect(problems("next/a.json", { ...note, title: "x".repeat(33) })).toEqual(["patch-notes/next/a.json: title is too long: use 32 letters or fewer"]);
  expect(problems("next/a.json", { ...note, text: "one\ntwo" })).toEqual(["patch-notes/next/a.json: text has to be one line"]);
  expect(problems("next/a.json", { ...note, pullRequest: "#12" })).toEqual(["patch-notes/next/a.json: pullRequest has to be a number, such as 512"]);
  expect(problems("next/a.json", { ...note, tittle: "x" })[0]).toContain('"tittle"');
  expect(problems("next/a.json", { ...note, picture: "https://example.com/a.png" })[0]).toContain("picture has to be a picture of the website");
  expect(problems("next/a.json", { ...note, picture: "/assets/ui/nothing.png" })).toEqual(['patch-notes/next/a.json: there is no picture "/assets/ui/nothing.png" in the game']);
  expect(problems("next/a.json", { ...note, picture: "skill/chess" })).toHaveLength(1);
  expect(problems("next/Photo Proof.json", note)[0]).toContain("name the file with small letters");
});

test("a release is named after its version, has a real date and at least one note", () => {
  expect(problems("1.2.json", release("1.1"))).toEqual(['patch-notes/1.2.json: the file name must match its version, "1.1"']);
  expect(problems("1.1.json", release("1.1", { date: "2026-02-31" }))[0]).toContain("date has to be a date");
  expect(problems("1.1.json", release("1.1", { notes: [] }))).toEqual(["patch-notes/1.1.json: notes needs at least one note"]);
  expect(problems("1.1.json", release("1.1", { notes: [{ ...note, kind: "x" }] }))[0]).toContain("notes.0.kind has to be one of these");
  for (const version of ["v1.1", "1", "1.1.0", "01.1"]) expect(problems(`${version}.json`, release(version)), version).toHaveLength(1);
});

test("releases come newest first, and a newer one cannot have an older date", () => {
  const files = ["1.9", "1.10", "1.9.1"].map((version) => ({ path: `patch-notes/${version}.json`, data: release(version) }));
  expect(readPatchNotes(files).releases.map(({ version }) => version)).toEqual(["1.10", "1.9.1", "1.9"]);
  files[1].data.date = "2026-12-01";
  expect(readPatchNotes(files).problems).toEqual([
    "patch-notes/1.10.json: its date, 2026-12-01, is before the date of version 1.9.1, 2026-12-28",
  ]);
  expect(compareVersions("1.1", "1.1")).toBe(0);
});
