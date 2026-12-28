import { randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import { expect, test } from "vitest";
import { isInsideRepo, lock, newKey, problemWith, unlock } from "./backup.ts";

const repo = resolve(import.meta.dirname, "..");
const complete = Buffer.from("players/documents.jsonl creatures/documents.jsonl _storage/documents.jsonl");

test("a copy opens again with its key, and nothing in it can be read before that", () => {
  const key = newKey();
  const copy = Buffer.concat([Buffer.from("Tala's account"), randomBytes(5000)]);
  const locked = lock(copy, key);
  expect(locked.includes("Tala")).toBe(false);
  expect(unlock(locked, key).equals(copy)).toBe(true);
  // As it comes back from a password manager or the clipboard.
  expect(unlock(locked, ` ${key}\n`).equals(copy)).toBe(true);
  expect(lock(copy, key).equals(locked)).toBe(false);
});

test("another key, a changed file or some other file does not open, and says why", () => {
  const key = newKey();
  const locked = lock(Buffer.from("a copy"), key);
  expect(() => unlock(locked, newKey())).toThrow("the key is wrong, or the file was changed");
  const changed = Buffer.from(locked);
  changed[changed.length - 1] ^= 1;
  expect(() => unlock(changed, key)).toThrow("the key is wrong, or the file was changed");
  expect(() => unlock(locked.subarray(0, 40), key)).toThrow();
  expect(() => unlock(Buffer.from("something else"), key)).toThrow("not a locked copy");
  for (const missing of ["", "too short"]) expect(() => lock(Buffer.from("a copy"), missing)).toThrow("backup key is missing");
});

test("a copy without the players, the creatures or the stored pictures is refused", () => {
  expect(problemWith(complete)).toBeNull();
  expect(problemWith(Buffer.from("players/documents.jsonl"))).toContain("creatures/documents.jsonl, _storage/documents.jsonl");
  expect(problemWith(Buffer.concat([complete, Buffer.alloc(100 * 1024 * 1024)]))).toContain("too big for GitHub");
});

test("no copy can be saved inside this repo, which is public", () => {
  for (const folder of [repo, join(repo, "copies"), join(repo, "content", "not", "made", "yet")]) expect(isInsideRepo(folder), folder).toBe(true);
  for (const folder of [homedir(), join(repo, "..", "copies"), "/tmp/copies"]) expect(isInsideRepo(folder), folder).toBe(false);
});

test("the daily job gives the two keys to the step that makes the copy, and to nothing else", () => {
  const job = readFileSync(join(repo, "scripts/backup-job.yml"), "utf8");
  const steps = job.split(/\n\s+- /).filter((step) => step.includes("secrets."));
  expect(steps).toHaveLength(1);
  expect(steps[0]).toContain("npm run -s backup save");
});
