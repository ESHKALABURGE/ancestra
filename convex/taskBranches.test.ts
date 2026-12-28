// @vitest-environment edge-runtime
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import type { Task } from "../packages/contracts/src/index.ts";
import { api } from "./_generated/api";
import { emptyGame, newPlayer } from "./test.setup";

// Branches, days a week and goals that count certain tasks (docs/design/economy.md section 3.1), with made-up tasks, so
// that a change of the real ones never touches these tests.
const { TASKS } = vi.hoisted(() => {
  const one = (id: string, xp: number, energy: number, more: Partial<Task> = {}) => ({
    id, lifeSkillId: "running" as const, activity: "Run", label: id, rhythm: "daily" as const, xp, energy, ...more,
  });
  return {
    TASKS: [
      one("short", 10, 50, { branch: "Distance" }),
      one("long", 20, 70, { branch: "Distance" }),
      one("race", 30, 60, { branch: "Race", perWeek: 1 }),
      one("big-race", 40, 90, { branch: "Race", perWeek: 1 }),
      one("two-long", 100, 0, { activity: "Weekly goal", rhythm: "weekly", days: 2, counts: ["long"] }),
    ],
  };
});
vi.mock("./lifeSkills", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./lifeSkills")>()),
  TASKS,
  findTask: (id: string) => TASKS.find((task) => task.id === id),
}));

const at = (day: string, hour = "12") => vi.setSystemTime(Date.parse(`${day}T${hour}:00:00+08:00`));
const [MONDAY, TUESDAY, WEDNESDAY, NEXT_MONDAY] = ["2026-12-28", "2026-12-29", "2026-12-30", "2027-01-04"];
const FULL = '"Race" counts on 1 day a week, and this week is full. It opens again on Monday.';

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  at(MONDAY);
});
afterEach(() => vi.useRealTimers());

async function runner() {
  const t = emptyGame();
  const tala = await newPlayer(t, "tala");
  const tick = (taskId: string) => tala.mutation(api.tasks.tick, { taskId });
  const view = async (id: string) => (await tala.query(api.tasks.list, {}))!.tasks.find((task) => task.id === id)!;
  const logs = async () => (await t.run((ctx) => ctx.db.query("activityLogs").collect())).filter((log) => log.removedAt === undefined);
  const remove = async (taskId: string) => tala.mutation(api.tasks.remove, { entryId: (await logs()).filter((log) => log.taskId === taskId).at(-1)!._id });
  const has = async () => {
    const { lifeSkills } = (await tala.query(api.tasks.list, {}))!;
    return { xp: lifeSkills[0].xp, energy: (await tala.query(api.players.me, {}))!.energy };
  };
  const earned = async () => (await t.run((ctx) => ctx.db.query("playerDays").collect())).map((day) => day.energyEarned);
  return { tala, tick, view, logs, remove, has, earned };
}

test("a branch that is full for the week is refused until Monday, and the screen is told how many days are used", async () => {
  const { tick, view } = await runner();
  expect(await view("race")).toMatchObject({ branch: "Race", perWeek: 1, usedThisWeek: 0 });
  expect((await view("race")).whyNot).toBeUndefined();
  expect((await view("short")).usedThisWeek).toBeUndefined();
  await tick("race");
  await tick("big-race"); // the same day, so it uses no second one
  expect(await view("race")).toMatchObject({ usedThisWeek: 1 });

  at(TUESDAY);
  for (const taskId of ["race", "big-race"]) {
    expect(await view(taskId)).toMatchObject({ usedThisWeek: 1, whyNot: FULL });
    await expect(tick(taskId)).rejects.toThrow(FULL);
  }
  await tick("short");
  await expect(tick("race")).rejects.toThrow(FULL); // also not by changing the run of that day

  at(NEXT_MONDAY, "02"); // the player's day starts at 03:00
  await expect(tick("race")).rejects.toThrow(FULL);
  at(NEXT_MONDAY);
  await tick("race");
});

test("removing a tick gives the day of the week back", async () => {
  const { tick, view, remove } = await runner();
  await tick("race");
  at(TUESDAY);
  await expect(tick("race")).rejects.toThrow(FULL);
  await remove("race");
  expect(await view("race")).toMatchObject({ usedThisWeek: 0 });
  await tick("race");
});

test("a bigger task adds the difference in energy, never takes any back, and removing it takes all of it", async () => {
  const { tick, has, earned, logs, remove } = await runner();
  await tick("short");
  await tick("long");
  expect(await has()).toEqual({ xp: 20, energy: 70 });
  await tick("race"); // pays 60
  expect(await has()).toEqual({ xp: 30, energy: 70 });
  await tick("big-race");
  expect(await has()).toEqual({ xp: 40, energy: 90 });
  expect(await earned()).toEqual([90]);
  expect(await logs()).toMatchObject([{ taskId: "big-race", xp: 40, energy: 90 }]);
  await remove("big-race");
  expect(await has()).toEqual({ xp: 0, energy: 0 });
  expect(await earned()).toEqual([0]);
});

test("a goal counts only its own tasks, and goes when one of those is removed", async () => {
  const { tala, tick, view, logs, remove } = await runner();
  await tick("long");
  at(TUESDAY);
  await tick("short");
  expect(await view("two-long")).toMatchObject({ days: 2, counts: ["long"], daysDone: 1 });
  await expect(tick("two-long")).rejects.toThrow("This needs 2 days. You have 1 so far.");
  at(WEDNESDAY);
  await tick("long"); // and the goal comes with it

  await remove("short");
  expect(await view("two-long")).toMatchObject({ done: true, daysDone: 2 });
  const [monday] = await logs();
  expect((await tala.query(api.tasks.removalEffects, { entryId: monday._id }))!.alsoRemoves).toEqual([{ task: "two-long", xp: 100 }]);
  await remove("long");
  expect(await view("two-long")).toMatchObject({ done: false, daysDone: 1 });
});
