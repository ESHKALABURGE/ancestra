import { expect, test } from "vitest";
import { activityLogSchema, LIFE_SKILL_IDS, questSchema, taskSchema } from "./realLife.ts";

const task = { id: "run-week", lifeSkillId: "running", activity: "Week", label: "Run on 3 days", rhythm: "weekly", days: 3 };
const quest = { id: "first-5k", lifeSkillId: "running", label: "First 5 km", whatCounts: "Without a stop", opensAtLevel: 10 };
const log = {
  playerId: "p",
  taskId: "run-week",
  lifeSkillId: "running",
  rhythm: "weekly",
  day: "2026-12-29",
  period: "2026-W53",
  xp: 100,
  energy: 0,
  loggedAt: 1,
};
const ok = (schema: { safeParse(value: unknown): { success: boolean } }, value: unknown) => schema.safeParse(value).success;

test("an entry saved before photos still fits, and a photo says which stored file it is and since when", () => {
  expect(activityLogSchema.parse(log)).toEqual(log);
  expect(ok(activityLogSchema, { ...log, photo: { storageId: "s", addedAt: 2 } })).toBe(true);
  for (const wrong of ["s", { storageId: "s" }, { addedAt: 2 }]) expect(ok(activityLogSchema, { ...log, photo: wrong })).toBe(false);
});

test("an entry may be for any of the life skills, Strength included", () => {
  for (const lifeSkillId of [...LIFE_SKILL_IDS, "strength"]) expect(ok(activityLogSchema, { ...log, lifeSkillId })).toBe(true);
  expect(ok(activityLogSchema, { ...log, lifeSkillId: "chess" })).toBe(false);
});

test("a task may name its branch and the tasks that count for it, and may leave both out", () => {
  expect(taskSchema.parse(task)).toEqual(task);
  expect(ok(taskSchema, { ...task, branch: "Distance", counts: ["run-1", "run-2"] })).toBe(true);
  expect(ok(taskSchema, { ...task, branch: "" })).toBe(false);
  expect(ok(taskSchema, { ...task, counts: [] })).toBe(false);
});

test("a task may be counted through the day, in 2 to 8 steps with a word for them", () => {
  const water = { ...task, rhythm: "daily", days: undefined, throughTheDay: { times: 8, one: "glass", many: "glasses" } };
  expect(ok(taskSchema, water)).toBe(true);
  for (const wrong of [{ times: 1 }, { times: 9 }, { times: 2.5 }, { one: "" }, { many: undefined }]) {
    expect(ok(taskSchema, { ...water, throughTheDay: { ...water.throughTheDay, ...wrong } }), JSON.stringify(wrong)).toBe(false);
  }
});

test("a quest is marked as the goal of its skill, or says nothing", () => {
  expect(questSchema.parse(quest)).toEqual(quest);
  expect(ok(questSchema, { ...quest, goal: true })).toBe(true);
  expect(ok(questSchema, { ...quest, goal: false })).toBe(false);
});
