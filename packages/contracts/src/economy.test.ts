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

test("a task reward is whole numbers, and the file cannot leave the rewards out", () => {
  const withReward = (reward: object) => ({ ...real, taskRewards: { "run-1": reward } });
  expect(problems(withReward({ xp: 50, energy: 0 }))).toEqual([]);
  expect(problems({ ...real, taskRewards: undefined })).toHaveLength(1);
  for (const wrong of [{ xp: 1.5, energy: 0 }, { xp: 50, energy: -1 }, { xp: 50 }]) expect(problems(withReward(wrong))).toHaveLength(1);
});

test("a quest reward is XP only, a whole number above zero", () => {
  const withQuest = (reward: unknown) => ({ ...real, questRewards: { q: reward } });
  expect(problems(withQuest(40))).toEqual([]);
  expect(problems({ ...real, questRewards: undefined })).toHaveLength(1);
  for (const wrong of [0, 1.5, -1, { xp: 40, energy: 5 }]) expect(problems(withQuest(wrong))).toHaveLength(1);
});

test("a total level that opens something is one a player still has to reach, and can", () => {
  const withUnlocks = (change: object) => ({ ...real, totalLevelUnlocks: { ...real.totalLevelUnlocks, ...change } });
  const { startingTotalLevel: start, maxTotalLevel: max } = real.totalLevelUnlocks;
  const refused = `must be above ${start}, where every player starts, and no more than ${max}`;
  for (const name of ["breeding", "firstLockedRegion"]) {
    for (const wrong of [start, max + 1]) expect(problems(withUnlocks({ [name]: wrong }))).toEqual([`totalLevelUnlocks.${name}: ${refused}`]);
    expect(problems(withUnlocks({ [name]: max }))).toEqual([]);
    expect(problems(withUnlocks({ [name]: undefined }))).toHaveLength(1);
  }
  const steps = (region2: number[]) => problems(withUnlocks({ rareSkillSteps: { "region-2": region2 } }));
  expect(steps([start + 1, max])).toEqual([]);
  expect(steps([start, max])).toEqual([`totalLevelUnlocks.rareSkillSteps.region-2.0: ${refused}`]);
  expect(steps([20, 20])).toEqual(["totalLevelUnlocks.rareSkillSteps.region-2: each step must open at a higher total level than the one before it"]);
  expect(steps([])).toHaveLength(1);
  // The locked region always asks for the boss as well.
  expect(problems(withUnlocks({ firstLockedRegionRequiresBossWin: false }))).toHaveLength(1);
});

test("each capture boost has to cost more than the one before it", () => {
  expect(problems(withCosts({ captureBoosts: [15, 15, 55] }))).toEqual(["energyCosts.captureBoosts: each boost must cost more than the one before it"]);
});

test("a try at a creature is never free, ends in 0 or 5, and costs no less for more new skills", () => {
  const withTry = (change: object) => problems(withCosts({ captureTry: { ...real.energyCosts.captureTry, ...change } }));
  expect(withTry({})).toEqual([]);
  for (const start of [0, 3, 7, -5, undefined]) expect(withTry({ start }).length, `start ${start}`).toBeGreaterThan(0);
  expect(withTry({ perRareSkill: 12 })).toHaveLength(1);
  expect(withTry({ byNewSkills: [0, 10, 5, 10, 10, 10] })).toEqual(["energyCosts.captureTry.byNewSkills: more new skills can never cost less"]);
  expect(withTry({ byNewSkills: [0, 5] })).toHaveLength(1);
  // The dearest creature there can be, with every boost, still costs less than a day (D-10).
  const day = real.energyScale.typicalActiveDayBenchmark;
  expect(withTry({ perRareSkill: 100 })).toEqual([`energyCosts.captureTry: with every boost must be less than one day's energy, which is ${day} (D-10)`]);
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
