import { expect, test } from "vitest";
import { compareVersions, inOrder, type PatchNote, patchNoteSchema, releaseSchema } from "./patchNotes.ts";

const note: PatchNote = { kind: "new", title: "Photo proof", text: "Add a photo to what you log." };
const release = { version: "1.1", date: "2026-12-28", title: "A title", notes: [note] };
const ok = (schema: { safeParse(value: unknown): { success: boolean } }, value: unknown) => schema.safeParse(value).success;

test("a patch note has a kind, a short title and one line of text", () => {
  expect(ok(patchNoteSchema, note)).toBe(true);
  expect(ok(patchNoteSchema, { ...note, picture: "skill/running", pullRequest: 12 })).toBe(true);
  for (const wrong of [{ kind: "big" }, { title: "" }, { title: "x".repeat(33) }, { text: "one\ntwo" }, { picture: "https://example.com/a.png" }, { tittle: "x" }]) {
    expect(ok(patchNoteSchema, { ...note, ...wrong }), JSON.stringify(wrong)).toBe(false);
  }
});

test("a release has a version, a real date and at least one note", () => {
  for (const version of ["1.1", "1.10", "1.1.1"]) expect(ok(releaseSchema, { ...release, version })).toBe(true);
  for (const version of ["v1.1", "1", "1.1.0", "01.1"]) expect(ok(releaseSchema, { ...release, version }), version).toBe(false);
  expect(ok(releaseSchema, { ...release, date: "2026-02-31" })).toBe(false);
  expect(ok(releaseSchema, { ...release, notes: [] })).toBe(false);
});

test("version 1.10 is newer than 1.9, and notes come in the order of their kinds", () => {
  expect(compareVersions("1.10", "1.9")).toBeGreaterThan(0);
  expect(compareVersions("1.1", "1.1.1")).toBeLessThan(0);
  expect(compareVersions("1.1", "1.1")).toBe(0);
  const waiting = [{ name: "b", note: { ...note, kind: "fixed" as const } }, { name: "c", note }, { name: "a", note }];
  expect(inOrder(waiting).map(({ name }) => name)).toEqual(["a", "c", "b"]);
});
