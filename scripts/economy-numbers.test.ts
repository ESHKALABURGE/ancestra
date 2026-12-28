import { globSync, readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { economyNumbers, NOT_YET } from "./economy-numbers.ts";

const found = (text: string) => economyNumbers([{ path: "convex/made-up.ts", text }]).length;

test("no XP, energy or cost number is written in the code of the game", () => {
  const paths = globSync(["convex/**/*.ts", "packages/*/src/**/*.ts", "apps/web/src/**/*.{ts,tsx}"]).filter(
    // Tests, and the made-up numbers a demo page shows, are not the game.
    (path) => !/\.test\.tsx?$|\/test\.|TestKit\.ts$|\.demo\.tsx?$|_generated/.test(path),
  );
  expect(paths.length).toBeGreaterThan(100);
  expect(economyNumbers(paths.map((path) => ({ path, text: readFileSync(path, "utf8") })))).toEqual([]);
  // A file that no longer exists has no business on the list of exceptions.
  for (const path of Object.keys(NOT_YET)) expect(paths).toContain(path);
});

test("the ways such a number could be written are found, with the line it is on", () => {
  for (const line of [
    "const STEP_COST = 5;",
    "const reward = { xp: 50, energy: 0 };",
    "const BOOST_PRICES: readonly number[] = [15, 30, 55];",
    "await patch(id, { energy: player.energy - 20 });",
    "if (player.energy >= 1_000) return;",
    "wager += 25;",
  ]) expect(found(line), line).toBeGreaterThan(0);
  expect(economyNumbers([{ path: "convex/made-up.ts", text: "/* two\n lines */\nconst breedingCost = 50;" }])).toEqual([
    'convex/made-up.ts:3: "breedingCost" is 50. Put it in content/economy.json and read it from there.',
  ]);
});

test("prices that are read, zeros, comments and other numbers are left alone", () => {
  for (const line of [
    "const cost = ENERGY_COSTS.breedingEgg;",
    "const spent = { energy: 0 };",
    "if (player.energy > 0) return;",
    "// a task pays energy: 20",
    "const export2 = 5;",
    "const expected = 40;",
    "const nests = 5;",
    "const pot = wager * 2;",
  ]) expect(found(line), line).toBe(0);
});
