import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { economySchema } from "./economy.ts";

const real = JSON.parse(readFileSync("content/economy.json", "utf8"));
const withCosts = (change: object) => ({ ...real, energyCosts: { ...real.energyCosts, ...change } });
const problems = (file: unknown) => economySchema.safeParse(file).error?.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`) ?? [];

test("the economy file has every price the server reads", () => {
  expect(problems(real)).toEqual([]);
  expect(economySchema.parse(real).energyCosts).toMatchObject({ walkStep: 1, runAway: 2 });
});

test("a price of a whole day or more is refused, and so is one that is not a whole number above zero", () => {
  const day = real.energyScale.typicalActiveDayBenchmark;
  expect(problems(withCosts({ bossAttempt: day }))).toEqual([`energyCosts.bossAttempt: must be less than one day's energy, which is ${day} (D-10)`]);
  for (const wrong of [0, -1, 1.5, undefined]) expect(problems(withCosts({ breedingEgg: wrong }))).toHaveLength(1);
});

test("each capture boost has to cost more than the one before it", () => {
  expect(problems(withCosts({ captureBoosts: [15, 15, 55] }))).toEqual(["energyCosts.captureBoosts: each boost must cost more than the one before it"]);
});

test("the step and running costs cannot say two different things, and may be left out of the second place", () => {
  const twice = { ...withCosts({ runAway: 3 }), worldMovement: { movesPerEnergy: 1, runAwayMoves: 2 } };
  expect(problems(twice)).toEqual(["worldMovement: must say the same as energyCosts.walkStep and energyCosts.runAway"]);
  expect(problems({ ...twice, worldMovement: undefined })).toEqual([]);
});

test("the levels go up one by one, and their sums add up", () => {
  const { levels } = real.levelCurve;
  const withLevels = (change: object, at: number) =>
    problems({ ...real, levelCurve: { levels: levels.map((row: object, index: number) => (index === at ? { ...row, ...change } : row)) } });
  expect(withLevels({ cumulativeXp: 46 }, 1)).toEqual(["levelCurve.levels.1: cumulativeXp must be 45, the sum of the levels before it"]);
  expect(withLevels({ level: 9 }, 4)).toEqual(["levelCurve.levels.4: must be level 5"]);
  expect(withLevels({ xpToNext: 5 }, levels.length - 1)).toEqual([`levelCurve.levels.${levels.length - 1}: only the last level has no next one`]);
});
