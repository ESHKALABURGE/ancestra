import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import { economySchema, LIFE_SKILL_IDS, type LifeSkillFile, lifeSkillFileSchema, type Task } from "../packages/contracts/src/index.ts";
import { taskProblems } from "./task-checks.ts";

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

  test("weekly and monthly tasks pay no energy, and a later one may pay less XP", () => {
    const tasks = [task("m1", { rhythm: "monthly", days: 12 }), task("m2", { rhythm: "monthly", days: 18, opensAtLevel: 18 })];
    expect(problems(tasks, { m1: { xp: 400, energy: 0 }, m2: { xp: 350, energy: 0 } })).toEqual([]);
    expect(problems(tasks, { m1: { xp: 400, energy: 0 }, m2: { xp: 350, energy: 5 } })).toEqual([
      "economy.json: taskRewards.m2: only daily tasks pay energy (D-52)",
    ]);
  });
});

describe("the five real skills", () => {
  const files: LifeSkillFile[] = readdirSync("content/skills")
    .filter((name) => name.endsWith(".json"))
    .map((name) => lifeSkillFileSchema.parse(read(`skills/${name}`)));

  test("are all there, and pass", () => {
    expect(files.map((file) => file.id).sort()).toEqual([...LIFE_SKILL_IDS].sort());
    expect(taskProblems(files.map((data) => ({ path: `skills/${data.id}.json`, data })), economy)).toEqual([]);
  });

  test("a full day pays the same energy in every one, at level 1 and at level 99", () => {
    const fullDay = (file: LifeSkillFile, level: number) => {
      const best = new Map<string, number>();
      for (const task of file.tasks) {
        if (task.rhythm !== "daily" || (task.opensAtLevel ?? 1) > level) continue;
        best.set(task.activity, Math.max(best.get(task.activity) ?? 0, economy.taskRewards[task.id].energy));
      }
      return [...best.values()].reduce((sum, energy) => sum + energy, 0);
    };
    for (const file of files) for (const level of [1, 99]) expect(fullDay(file, level), file.id).toBe(economy.energyScale.leanPerSkillDailyTarget);
  });
});
