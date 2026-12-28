import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, expect, test } from "vitest";
import type { Release } from "../packages/contracts/src/index.ts";
import { changelogText, makeRelease } from "./release.ts";

let root = "";
const NOTES = "content/patch-notes";
const save = (path: string, data: unknown) => writeFileSync(join(root, path), JSON.stringify(data));
const load = (path: string) => readFileSync(join(root, path), "utf8");
/** Everything under content/patch-notes, and whether there is a changelog. */
const state = () => [...readdirSync(join(root, NOTES), { recursive: true }).map(String).sort(), ...readdirSync(root).filter((name) => name.endsWith(".md"))];
const run = (...args: string[]) => makeRelease({ root, args, today: "2027-01-02" });

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "release-"));
  mkdirSync(join(root, NOTES, "next"), { recursive: true });
  save(`${NOTES}/1.0.json`, { version: "1.0", date: "2026-12-28", title: "The game opens", notes: [{ kind: "new", title: "Open", text: "It is open." }] });
  save(`${NOTES}/next/b-fix.json`, { kind: "fixed", title: "A repair", text: "It works again.", pullRequest: 12 });
  save(`${NOTES}/next/z-new.json`, { kind: "new", title: "Zebra", text: "A zebra." });
  save(`${NOTES}/next/a-new.json`, { kind: "new", title: "Apple", text: "An apple." });
});
afterEach(() => rmSync(root, { recursive: true }));

test("a release moves every waiting note into one file, and writes the changelog", () => {
  const said = run("1.1", "Fruit and animals");
  expect(state()).toEqual(["1.0.json", "1.1.json", "next", "CHANGELOG.md"]);
  const release = JSON.parse(load(`${NOTES}/1.1.json`)) as Release;
  expect(release).toMatchObject({ version: "1.1", date: "2027-01-02", title: "Fruit and animals" });
  expect(release.notes.map(({ title }) => title)).toEqual(["Apple", "Zebra", "A repair"]);
  expect(load("CHANGELOG.md").match(/^#.*$/gm)).toEqual(["# Changelog", "## 1.1: Fruit and animals", "### New", "### Fixed", "## 1.0: The game opens", "### New"]);
  expect(said).toContain("Title: Release 1.1: Fruit and animals");
  expect(said).toContain("- **A repair.** It works again. (#12)");
  expect(said).toContain("Never delete develop.");
});

test("a dry run says the same and changes nothing", () => {
  const before = state();
  expect(run("1.1", "Fruit", "--dry-run")).toContain("Title: Release 1.1: Fruit");
  expect(state()).toEqual(before);
});

test("without a title it still works, and says how to give one", () => {
  expect(run("1.1")).toContain("It has no title yet");
  expect(JSON.parse(load(`${NOTES}/1.1.json`))).toMatchObject({ title: "Version 1.1" });
  expect(load("CHANGELOG.md")).toContain("## 1.1\n");
});

test("it refuses, and changes nothing, when something is wrong", () => {
  const before = state();
  expect(() => run()).toThrow("npm run release -- 1.1");
  expect(() => run("1.0")).toThrow("1.0 is not higher than the last version, 1.0.");
  expect(() => run("0.9")).toThrow();
  expect(() => run("next")).toThrow('The version has to look like "1.1"');
  expect(() => run("1.1", "Fruit", "and", "animals")).toThrow("quotation marks");
  expect(() => run("1.1", "--push")).toThrow('"--push" is not an option');
  expect(() => makeRelease({ root, args: ["1.1"], today: "2026-12-01" })).toThrow("Check the clock");
  save(`${NOTES}/next/a-new.json`, { kind: "new", title: "Apple" });
  expect(() => run("1.1")).toThrow("content/patch-notes/next/a-new.json: text is missing");
  writeFileSync(join(root, NOTES, "next/a-new.json"), "{ oops");
  expect(() => run("1.1")).toThrow("a-new.json: not valid JSON");
  expect(state()).toEqual(before);
});

test("an empty next/ is nothing to release, and an urgent fix gets a small version", () => {
  run("1.1");
  expect(() => run("1.2")).toThrow("nothing to release");
  save(`${NOTES}/next/urgent.json`, { kind: "fixed", title: "Urgent", text: "Fixed." });
  run("1.1.1");
  save(`${NOTES}/next/later.json`, { kind: "new", title: "Later", text: "Later." });
  expect(() => run("1.1")).toThrow("not higher than the last version, 1.1.1");
});

test("the changelog can be written again after a released note was corrected", () => {
  run("1.1", "Fruit");
  const file = `${NOTES}/1.1.json`;
  save(file, { ...(JSON.parse(load(file)) as Release), title: "Fruit and more" });
  run("changelog");
  expect(load("CHANGELOG.md")).toContain("## 1.1: Fruit and more");
});

test("the changelog in the repo is what the version files say", () => {
  const releases = readdirSync(NOTES)
    .filter((name) => name.endsWith(".json"))
    .map((name) => JSON.parse(readFileSync(join(NOTES, name), "utf8")) as Release)
    .sort((a, b) => b.version.localeCompare(a.version, "en", { numeric: true }));
  expect(readFileSync("CHANGELOG.md", "utf8"), "run: npm run release -- changelog").toBe(changelogText(releases));
});
