// @vitest-environment edge-runtime
import { afterEach, expect, test, vi } from "vitest";
import { api } from "./_generated/api";
import { emptyGame, newPlayer } from "./test.setup";

afterEach(() => vi.useRealTimers());
const running = { taskId: "sample-running" };

test("a tick adds the XP and energy the server says, and a second tick that day is refused", async () => {
  const t = emptyGame();
  const tala = await newPlayer(t, "tala");
  await tala.mutation(api.tasks.tick, running);
  await expect(tala.mutation(api.tasks.tick, running)).rejects.toThrow("already ticked");
  expect(await tala.query(api.players.me, {})).toMatchObject({ energy: 20 });
  const { lifeSkills, tasks } = (await tala.query(api.tasks.list, {}))!;
  expect(lifeSkills.map((s) => s.xp)).toEqual([50, 0, 0, 0, 0]);
  expect(tasks.filter((task) => task.done).map((task) => task.id)).toEqual(["sample-running"]);
});

test("two quick presses on the same task still count once", async () => {
  const t = emptyGame();
  const tala = await newPlayer(t, "tala");
  await Promise.allSettled([tala.mutation(api.tasks.tick, running), tala.mutation(api.tasks.tick, running)]);
  expect(await t.run((ctx) => ctx.db.query("activityLogs").collect())).toHaveLength(1);
});

test("there is no daily cap: every different task pays (D-59)", async () => {
  const t = emptyGame();
  const tala = await newPlayer(t, "tala");
  const { tasks } = (await tala.query(api.tasks.list, {}))!;
  for (const task of tasks.filter((x) => x.rhythm === "daily")) await tala.mutation(api.tasks.tick, { taskId: task.id });
  expect(await tala.query(api.players.me, {})).toMatchObject({ energy: 100 });
  expect(await t.run((ctx) => ctx.db.query("playerDays").collect())).toMatchObject([{ energyEarned: 100, energySpent: 0 }]);
});

test("yesterday, an unknown task and someone signed out are all refused", async () => {
  vi.useFakeTimers({ now: Date.parse("2026-12-27T12:00:00+08:00"), toFake: ["Date"] });
  const t = emptyGame();
  const tala = await newPlayer(t, "tala");
  await expect(tala.mutation(api.tasks.tick, { ...running, day: "2026-12-26" })).rejects.toThrow("on the day you did it");
  await expect(tala.mutation(api.tasks.tick, { taskId: "free-xp" })).rejects.toThrow("does not exist");
  await expect(t.mutation(api.tasks.tick, running)).rejects.toThrow("sign in");
});
