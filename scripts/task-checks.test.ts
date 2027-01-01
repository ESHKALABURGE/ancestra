import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import { economySchema, LIFE_SKILL_IDS, type LifeSkillFile, lifeSkillFileSchema, type Quest, questFileSchema, type Task } from "../packages/contracts/src/index.ts";
import { questProblems, taskProblems } from "./task-checks.ts";

const read = (path: string): unknown => JSON.parse(readFileSync(`content/${path}`, "utf8"));
const economy = economySchema.parse(read("economy.json"));

describe("the rules for tasks", () => {
  const task = (id: string, change: Partial<Task> = {}): Task => ({ id, lifeSkillId: "running", activity: "Run", label: id, rhythm: "daily", ...change });
  const problems = (tasks: Task[], taskRewards?: Record<string, { xp: number; energy: number }>) =>
    taskProblems([{ path: "skills/running.json", data: { id: "running", name: "Running", tasks } }], taskRewards && { ...economy, taskRewards });

  test("every activity has a task that is open from level 1", () => {
    expect(problems([task("a"), task("b", { opensAtLevel: 5 })])).toEqual([]);
    expect(problems([task("a", { opensAtLevel: 1 }), task("b", { activity: "Body care", opensAtLevel: 5 })])).toEqual([
      'skills/running.json: "Body care" has no task that is open from level 1',
    ]);
  });

  test("a weekly or monthly task says how many days it needs, and a daily one does not", () => {
    expect(problems([task("a"), task("w", { rhythm: "weekly", days: 3 })])).toEqual([]);
    expect(problems([task("a", { days: 3 }), task("w", { rhythm: "weekly" })])).toEqual([
      'skills/running.json: task "a": a daily task cannot have days',
      'skills/running.json: task "w": a weekly task has to say how many days',
    ]);
  });

  test("tasks and rewards are tied both ways", () => {
    expect(problems([task("a")], { a: { xp: 1, energy: 1 } })).toEqual([]);
    expect(problems([task("a")], { b: { xp: 1, energy: 1 } })).toEqual([
      "economy.json: taskRewards.b: no file in skills/ has this task",
      'skills/running.json: task "a" has no reward in economy.json, under taskRewards',
    ]);
  });

  test("a daily task that opens later pays more XP than every earlier one of its activity", () => {
    const tasks = [task("late", { opensAtLevel: 9 }), task("a"), task("b"), task("other", { activity: "Body care" })];
    const pay = (late: number) => ({ a: { xp: 60, energy: 5 }, b: { xp: 70, energy: 5 }, other: { xp: 500, energy: 5 }, late: { xp: late, energy: 5 } });
    expect(problems(tasks, pay(71))).toEqual([]);
    expect(problems(tasks, pay(70))).toEqual(['economy.json: taskRewards.late: must pay more XP than "b", which opens earlier']);
  });

  test("branches of one activity are side by side: a step only has to beat the earlier ones of its own branch", () => {
    const tasks = [task("full", { branch: "Full body" }), task("one", { branch: "One muscle" }), task("one-2", { branch: "One muscle", opensAtLevel: 10 })];
    const pay = (step: number) => ({ full: { xp: 55, energy: 75 }, one: { xp: 25, energy: 75 }, "one-2": { xp: step, energy: 75 } });
    expect(problems(tasks, pay(40))).toEqual([]);
    expect(problems(tasks, pay(25))).toEqual(['economy.json: taskRewards.one-2: must pay more XP than "one", which opens earlier']);
    expect(problems([task("a"), task("w", { rhythm: "weekly", days: 3, branch: "Full body" })])).toEqual([
      'skills/running.json: task "w": only a daily task can have a branch',
    ]);
  });

  test("the tasks of a branch say the same perWeek, and only daily ones say it", () => {
    const race = (id: string, perWeek?: number, more: Partial<Task> = {}) => task(id, { branch: "Race", perWeek, ...more });
    expect(problems([race("r1", 1), race("r2", 1), task("d", { branch: "Distance" })])).toEqual([]);
    expect(problems([race("r1", 1), race("r2", 2), race("r3")])).toEqual(
      ["r2", "r3"].map((id) => `skills/running.json: task "${id}": perWeek must be the same as on "r1", which is in the same branch`),
    );
    expect(problems([task("a"), task("w", { rhythm: "weekly", days: 3, perWeek: 1 })])).toEqual([
      'skills/running.json: task "w": only a daily task can have perWeek',
    ]);
  });

  test("only a daily task is counted through the day", () => {
    const throughTheDay = { times: 8, one: "glass", many: "glasses" };
    expect(problems([task("a", { throughTheDay }), task("w", { rhythm: "weekly", days: 3, throughTheDay })])).toEqual([
      'skills/running.json: task "w": only a daily task can have throughTheDay',
    ]);
  });

  test("a goal counts daily tasks of its own skill, with every harder step, and can be reached", () => {
    const night = (id: string, opensAtLevel: number) => task(id, { activity: "Sleep", opensAtLevel });
    const race = task("race", { activity: "Out", branch: "Race", perWeek: 1 });
    const goal = (counts: string[] | undefined, more: Partial<Task> = {}) => task("w", { rhythm: "weekly", days: 1, activity: "Goal", counts, ...more });
    const wrong = (one: Task) => problems([night("n6", 1), night("n7", 5), night("n8", 9), race, one]).map((line) => line.replace('skills/running.json: task "w": ', ""));
    expect(wrong(goal(["n7", "n8", "race"], { days: 5, opensAtLevel: 5 }))).toEqual(['skills/running.json: "Goal" has no task that is open from level 1']);
    expect(wrong(goal(["n6", "n7", "n8"], { days: 7 }))).toEqual([]);
    expect(wrong(goal(["race"]))).toEqual([]);
    expect(wrong(goal(["gone", "w"]))).toEqual(["gone", "w"].map((id) => `counts "${id}", which is not a daily task of this skill`));
    expect(wrong(goal(["n6", "n8"]))).toEqual(['counts "n6", so it also has to count the harder "n7"']);
    expect(wrong(goal(["n8"]))).toEqual(["opens before any task it counts"]);
    expect(wrong(goal(["race"], { days: 2 }))).toEqual(["asks for 2 days, and only 1 can count"]);
    expect(wrong(goal(["race"], { rhythm: "monthly", days: 5 }))).toEqual(["asks for 5 days, and only 4 can count"]);
    expect(problems([task("a", { counts: ["a"] })])).toEqual(['skills/running.json: task "a": only a weekly or monthly task can have counts']);
  });

  test("a later step of a branch may pay more energy and never less, and another branch may differ", () => {
    const tasks = [task("a", { branch: "Distance" }), task("a2", { branch: "Distance", opensAtLevel: 5 }), task("race", { branch: "Race", opensAtLevel: 9 })];
    const pay = (step: number) => ({ a: { xp: 10, energy: 60 }, a2: { xp: 20, energy: step }, race: { xp: 30, energy: 40 } });
    for (const right of [60, 75]) expect(problems(tasks, pay(right))).toEqual([]);
    expect(problems(tasks, pay(55))).toEqual(['economy.json: taskRewards.a2: may not pay less energy than "a", which opens earlier']);
  });

  test("weekly and monthly tasks pay no energy, and a later one may pay less XP", () => {
    const d = { d: { xp: 1, energy: 1 } };
    const tasks = [task("d"), task("m1", { rhythm: "monthly", days: 12 }), task("m2", { rhythm: "monthly", days: 18, opensAtLevel: 18 })];
    expect(problems(tasks, { ...d, m1: { xp: 400, energy: 0 }, m2: { xp: 350, energy: 0 } })).toEqual([]);
    expect(problems(tasks, { ...d, m1: { xp: 400, energy: 0 }, m2: { xp: 350, energy: 5 } })).toEqual([
      "economy.json: taskRewards.m2: only daily tasks pay energy (D-52)",
    ]);
  });
});

describe("the rules for quests", () => {
  const quest = (id: string, opensAtLevel = 2, change: Partial<Quest> = {}): Quest => ({ id, lifeSkillId: "running", label: id, whatCounts: "Any.", opensAtLevel, ...change });
  const problems = (quests: Quest[], questRewards?: Record<string, number>) =>
    questProblems([{ path: "quests/running.json", data: { id: "running", quests } }], questRewards && { ...economy, questRewards });

  test("a quest is of the skill of its file, and the first one opens at level 2", () => {
    expect(problems([quest("a"), quest("b", 8)])).toEqual([]);
    expect(problems([quest("a", 8, { lifeSkillId: "golf" })])).toEqual([
      'quests/running.json: quest "a" belongs to "golf"',
      "quests/running.json: the first quest has to open at level 2",
    ]);
    expect(problems([quest("a", 1), quest("b", 8)])).toEqual(["quests/running.json: the first quest has to open at level 2"]);
  });

  test("quests and rewards are tied both ways, and a later quest pays more", () => {
    expect(problems([quest("a"), quest("b", 8)], { a: 40, b: 41 })).toEqual([]);
    expect(problems([quest("a"), quest("b", 8)], { a: 40, b: 40 })).toEqual([
      'economy.json: questRewards.b: must pay more XP than "a", which opens earlier',
    ]);
    expect(problems([quest("a")], { b: 40 })).toEqual([
      "economy.json: questRewards.b: no file in quests/ has this quest",
      'quests/running.json: quest "a" has no reward in economy.json, under questRewards',
    ]);
  });

  test("the goal of a skill may pay more than a quest that opens later, and there is one", () => {
    const pay = { a: 40, b: 200, big: 300 };
    expect(problems([quest("a"), quest("big", 20, { goal: true }), quest("b", 30)], pay)).toEqual([]);
    expect(problems([quest("a"), quest("big", 20), quest("b", 30)], pay)).toEqual(['economy.json: questRewards.b: must pay more XP than "big", which opens earlier']);
    expect(problems([quest("a", 2, { goal: true }), quest("big", 20, { goal: true }), quest("b", 30)], pay)).toEqual(['quests/running.json: a skill has one goal, not 2: "a", "big"']);
  });

  test("the real ones pass: five for each skill, the last one is the goal", () => {
    const files = readdirSync("content/quests")
      .filter((name) => name.endsWith(".json"))
      .map((name) => questFileSchema.parse(read(`quests/${name}`)));
    expect(files.map((file) => [file.id, file.quests.length]).sort()).toEqual([...LIFE_SKILL_IDS].sort().map((id) => [id, 5]));
    for (const { quests } of files) expect(quests.map((one) => one.goal ?? false)).toEqual([false, false, false, false, true]);
    expect(questProblems(files.map((data) => ({ path: `quests/${data.id}.json`, data })), economy)).toEqual([]);
  });
});

describe("the six real skills", () => {
  const files: LifeSkillFile[] = readdirSync("content/skills")
    .filter((name) => name.endsWith(".json"))
    .map((name) => lifeSkillFileSchema.parse(read(`skills/${name}`)));

  test("are all there, and pass", () => {
    expect(files.map((file) => file.id).sort()).toEqual([...LIFE_SKILL_IDS].sort());
    expect(taskProblems(files.map((data) => ({ path: `skills/${data.id}.json`, data })), economy)).toEqual([]);
  });

  test("levels are easy to remember: a task or a goal opens at 1, 5, 10, 15 and so on", () => {
    for (const { opensAtLevel = 1, id } of files.flatMap((file) => file.tasks)) expect(opensAtLevel === 1 || opensAtLevel % 5 === 0, id).toBe(true);
  });

  test("a bigger workout always pays more than a smaller one that opens at the same level", () => {
    const steps = (branch: string) => files.find((file) => file.id === "strength")!.tasks.filter((task) => task.branch === branch);
    const [full, split, muscle] = ["Full body", "Split", "One muscle group"].map(steps);
    expect(full.length).toBeGreaterThan(0);
    const xp = (task: Task) => economy.taskRewards[task.id].xp;
    full.forEach((task, step) => {
      expect([split[step], muscle[step]].map((one) => one.opensAtLevel)).toEqual([task.opensAtLevel, task.opensAtLevel]);
      expect(xp(task) > xp(split[step]) && xp(split[step]) > xp(muscle[step]), task.id).toBe(true);
    });
  });
});
