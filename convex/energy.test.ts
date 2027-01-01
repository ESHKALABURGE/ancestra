// @vitest-environment edge-runtime
import { afterEach, expect, test, vi } from "vitest";
import { api, internal } from "./_generated/api";
import { recordEnergy } from "./energy";
import { findTask } from "./lifeSkills";
import { playerForChange } from "./session";
import { emptyGame, newPlayer } from "./test.setup";

const at = (time: string) => vi.setSystemTime(Date.parse(`${time}+08:00`));
afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

/** Two tasks a new player can tick, and what they pay in energy. */
const TASK = { running: "running-1km", cooking: "cooking-simple" };
type Skill = keyof typeof TASK;
const RUN = findTask(TASK.running)!.energy;
const COOK = findTask(TASK.cooking)!.energy;

async function start() {
  vi.useFakeTimers({ toFake: ["Date"] });
  at("2026-12-27T12:00:00");
  vi.spyOn(Math, "random").mockReturnValue(0.99); // no fights on the way
  const t = emptyGame();
  const tala = await newPlayer(t, "tala");
  const energy = async () => (await tala.query(api.players.me, {}))!.energy;
  const tick = (skill: Skill) => tala.mutation(api.tasks.tick, { taskId: TASK[skill] });
  const spend = (spent: number) =>
    tala.run(async (ctx) => {
      const player = await playerForChange(ctx);
      await ctx.db.patch(player._id, { energy: player.energy - spent });
      await recordEnergy(ctx, player, { spent });
    });
  const remove = async (skill: Skill, day: string) => {
    const logs = await t.run((ctx) => ctx.db.query("activityLogs").collect());
    const log = logs.find((l) => l.day === day && l.taskId === TASK[skill] && l.removedAt === undefined)!;
    await tala.mutation(api.tasks.remove, { entryId: log._id });
  };
  return { t, tala, energy, tick, spend, remove };
}

test("tick, spend by walking, then remove: what was spent is owed, also the next day, and the next tick pays it", async () => {
  const { t, tala, energy, tick, remove } = await start();
  await tick("running");
  await tala.mutation(api.walk.move, { direction: "up" });
  expect(await energy()).toBe(RUN - 1);
  await remove("running", "2026-12-27");
  expect(await energy()).toBe(-1);
  at("2026-12-29T12:00:00"); // a day skipped
  await t.mutation(internal.reset.endFinishedDays, {});
  expect(await energy()).toBe(-1);
  await tick("running");
  expect(await energy()).toBe(RUN - 1);
});

test("removing a task whose energy was not spent only takes that energy", async () => {
  const { energy, tick, remove } = await start();
  await tick("running");
  await tick("cooking");
  await remove("cooking", "2026-12-27");
  expect(await energy()).toBe(RUN);
});

test("removing a task from an earlier day charges only what was spent that day", async () => {
  const { energy, tick, spend, remove } = await start();
  await tick("running");
  await tick("cooking");
  await spend(125);
  at("2026-12-28T12:00:00");
  await tick("running");
  await remove("cooking", "2026-12-27"); // 125 spent, only the run still earned
  expect(await energy()).toBe(RUN - (125 - RUN));
  await remove("running", "2026-12-27");
  expect(await energy()).toBe(RUN - 125); // 125 in all, never more than was spent
});

test("a debt cannot be wiped by removing the task that paid it", async () => {
  const { energy, tick, spend, remove } = await start();
  await tick("running");
  await spend(RUN);
  await remove("running", "2026-12-27");
  at("2026-12-28T12:00:00");
  await tick("running");
  expect(await energy()).toBe(0);
  at("2026-12-29T12:00:00");
  await remove("running", "2026-12-28");
  expect(await energy()).toBe(-RUN);
});

test("a debt charged in the middle of a day is still owed when that day's own task is removed later", async () => {
  const { energy, tick, spend, remove } = await start();
  await tick("running");
  await spend(RUN);
  at("2026-12-28T12:00:00");
  await tick("cooking");
  await remove("running", "2026-12-27");
  expect(await energy()).toBe(COOK - RUN);
  at("2026-12-29T12:00:00");
  await remove("cooking", "2026-12-28");
  expect(await energy()).toBe(-RUN);
});

test("energy lasts until the end of the next day, and the player sees how much of it ends", async () => {
  const { t, tala, tick, spend } = await start();
  const now = async () => {
    await t.mutation(internal.reset.endFinishedDays, {});
    const { energy, energyEndsToday } = (await tala.query(api.players.me, {}))!;
    return [energy, energyEndsToday];
  };
  await tick("running");
  expect(await now()).toEqual([RUN, 0]);
  at("2026-12-28T12:00:00");
  expect(await now()).toEqual([RUN, RUN]);
  await tick("cooking");
  await spend(10); // from yesterday's
  expect(await now()).toEqual([RUN + COOK - 10, RUN - 10]);
  at("2026-12-29T12:00:00");
  expect(await now()).toEqual([COOK, COOK]);
  at("2026-12-30T12:00:00");
  expect(await now()).toEqual([0, 0]);
});

test("a player who was away for two days comes back to nothing", async () => {
  const { energy, tick } = await start();
  await tick("running");
  at("2026-12-29T12:00:00");
  expect(await energy()).toBe(0);
});

test("removing yesterday's task also takes what came over from it", async () => {
  const { energy, tick, spend, remove } = await start();
  await tick("running");
  at("2026-12-28T12:00:00");
  await spend(20);
  await remove("running", "2026-12-27");
  expect(await energy()).toBe(-20);
});
