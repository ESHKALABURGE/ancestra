// @vitest-environment edge-runtime
import { afterEach, expect, test, vi } from "vitest";
import { api, internal } from "./_generated/api";
import { recordEnergy, takeBackEnergy } from "./energy";
import { playerForChange } from "./session";
import { emptyGame, newPlayer } from "./test.setup";

const at = (time: string) => vi.setSystemTime(Date.parse(`${time}+08:00`));
afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

async function start() {
  vi.useFakeTimers({ toFake: ["Date"] });
  at("2026-12-27T12:00:00");
  vi.spyOn(Math, "random").mockReturnValue(0.99); // no fights on the way
  const t = emptyGame();
  const tala = await newPlayer(t, "tala");
  const energy = async () => (await tala.query(api.players.me, {}))!.energy;
  const tick = (skill: string) => tala.mutation(api.tasks.tick, { taskId: `sample-${skill}` });
  const spend = (spent: number) =>
    tala.run(async (ctx) => {
      const player = await playerForChange(ctx);
      await ctx.db.patch(player._id, { energy: player.energy - spent });
      await recordEnergy(ctx, player, { spent });
    });
  /** What removing an entry (#121) will do about energy. */
  const remove = (skill: string, day: string) =>
    tala.run(async (ctx) => {
      const player = await playerForChange(ctx);
      const log = (await ctx.db.query("activityLogs").collect()).find(
        (l) => l.day === day && l.taskId === `sample-${skill}` && l.removedAt === undefined,
      )!;
      await ctx.db.patch(log._id, { removedAt: Date.now() });
      await takeBackEnergy(ctx, player, log);
    });
  return { t, tala, energy, tick, spend, remove };
}

test("tick, spend by walking, then remove: what was spent is owed, also the next day, and the next tick pays it", async () => {
  const { t, tala, energy, tick, remove } = await start();
  await tick("running");
  await tala.mutation(api.walk.move, { direction: "up" });
  expect(await energy()).toBe(19);
  await remove("running", "2026-12-27");
  expect(await energy()).toBe(-1);
  at("2026-12-29T12:00:00"); // a day skipped
  await t.mutation(internal.reset.endFinishedDays, {});
  expect(await energy()).toBe(-1);
  await tick("running");
  expect(await energy()).toBe(19);
});

test("removing a task whose energy was not spent only takes that energy", async () => {
  const { energy, tick, remove } = await start();
  await tick("running");
  await tick("golf");
  await remove("golf", "2026-12-27");
  expect(await energy()).toBe(20);
});

test("removing a task from an earlier day charges only what was spent that day", async () => {
  const { energy, tick, spend, remove } = await start();
  await tick("running");
  await tick("golf");
  await spend(25);
  at("2026-12-28T12:00:00");
  await tick("running");
  await remove("golf", "2026-12-27"); // 25 spent, 20 still earned
  expect(await energy()).toBe(15);
  await remove("running", "2026-12-27");
  expect(await energy()).toBe(-5); // 25 in all, never more than was spent
});

test("a debt cannot be wiped by removing the task that paid it", async () => {
  const { energy, tick, spend, remove } = await start();
  await tick("running");
  await spend(20);
  await remove("running", "2026-12-27");
  at("2026-12-28T12:00:00");
  await tick("running");
  expect(await energy()).toBe(0);
  at("2026-12-29T12:00:00");
  await remove("running", "2026-12-28");
  expect(await energy()).toBe(-20);
});

test("a debt charged in the middle of a day is still owed when that day's own task is removed later", async () => {
  const { energy, tick, spend, remove } = await start();
  await tick("running");
  await spend(20);
  at("2026-12-28T12:00:00");
  await tick("golf");
  await remove("running", "2026-12-27");
  expect(await energy()).toBe(0);
  at("2026-12-29T12:00:00");
  await remove("golf", "2026-12-28");
  expect(await energy()).toBe(-20);
});
