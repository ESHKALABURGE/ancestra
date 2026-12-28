import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, expect, test } from "vitest";
import { newKey, unseal } from "../convex/sealedFile.ts";
import { MADE_UP_WORLD, SECRET } from "../convex/test.sealedWorld";

const standIn = { name: "Stand-in boss" };
const inRepo = "scripts/stand-in-boss-test.json";
const sealed = "scripts/stand-in-boss-test.sealed.json";
const key = newKey();
let outside: string;

const seal = (from: string, to: string, command = "seal") =>
  spawnSync(process.execPath, ["scripts/boss.ts", command, from, to], { env: { ...process.env, BOSS_FILE_KEY: key }, encoding: "utf8" });

beforeEach(() => {
  outside = mkdtempSync(join(tmpdir(), "boss-"));
  writeFileSync(join(outside, "boss.json"), JSON.stringify(standIn));
});
afterEach(() => {
  rmSync(outside, { recursive: true });
  for (const file of [inRepo, sealed]) rmSync(file, { force: true });
});

test("a readable boss file inside this folder is refused, and nothing is sealed", () => {
  writeFileSync(inRepo, JSON.stringify(standIn));
  const run = seal(inRepo, sealed);
  expect(run.status).toBe(1);
  expect(run.stderr).toContain("outside this folder");
  expect(existsSync(sealed)).toBe(false);
});

test("a boss file kept outside is sealed, and only the key opens it", async () => {
  const run = seal(join(outside, "boss.json"), sealed);
  expect(run.status).toBe(0);
  const text = readFileSync(sealed, "utf8");
  expect(text).not.toContain("Stand-in");
  expect(run.stdout + run.stderr).not.toContain(key);
  expect(await unseal(JSON.parse(text), key)).toEqual(standIn);
});

test("a file that is not JSON is refused without showing any of it", () => {
  writeFileSync(join(outside, "boss.json"), "{ Stand-in boss");
  const run = seal(join(outside, "boss.json"), sealed);
  expect(run.status).toBe(1);
  expect(run.stderr.trim()).toBe("The readable file is not valid JSON.");
  expect(existsSync(sealed)).toBe(false);
});

test("a whole world is sealed once it passes its check, and only the key opens it", async () => {
  writeFileSync(join(outside, "world.json"), JSON.stringify(MADE_UP_WORLD));
  const run = seal(join(outside, "world.json"), sealed, "seal-world");
  expect(run.stderr).toBe("");
  expect(run.status).toBe(0);
  expect(run.stdout).not.toMatch(SECRET);
  const text = readFileSync(sealed, "utf8");
  expect(text).not.toMatch(SECRET);
  expect(await unseal(JSON.parse(text), key)).toEqual(MADE_UP_WORLD);
});

test("a world that does not pass is not sealed, and only the name of the part that fails is shown", () => {
  const [first, ...others] = MADE_UP_WORLD.regions;
  // A region whose last map cannot be walked into any more: only the map rules notice.
  const walled = { ...first, maps: first.maps.map((map, place) => (place === 0 ? { ...map, tiles: map.tiles.map(() => "#".repeat(15)) } : map)) };
  const cases: [string, object][] = [
    ["regions", { ...MADE_UP_WORLD, regions: [walled, ...others] }],
    ["bosses", { ...MADE_UP_WORLD, bosses: [] }],
  ];
  for (const [part, world] of cases) {
    writeFileSync(join(outside, "world.json"), JSON.stringify(world));
    const run = seal(join(outside, "world.json"), sealed, "seal-world");
    expect(run.status).toBe(1);
    expect(run.stderr.trim()).toBe(`The sealed world does not pass its check: ${part}.`);
    expect(existsSync(sealed)).toBe(false);
  }
});
