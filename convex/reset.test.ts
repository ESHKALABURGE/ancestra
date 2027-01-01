// @vitest-environment edge-runtime
import { afterEach, expect, test, vi } from "vitest";
import { api, internal } from "./_generated/api";
import { findTask } from "./lifeSkills";
import { emptyGame, newPlayer } from "./test.setup";

const at = (time: string) => vi.setSystemTime(Date.parse(`${time}+08:00`));
const start = () => vi.useFakeTimers({ toFake: ["Date"] });
afterEach(() => vi.useRealTimers());

test("two players with different reset times each get their own new day", async () => {
  start();
  at("2026-12-27T20:00:00");
  const t = emptyGame();
  const tala = await newPlayer(t, "tala", "03:00");
  const luis = await newPlayer(t, "luis", "06:00");
  const both = [tala, luis];
  for (const person of both) await person.mutation(api.tasks.tick, { taskId: "running-1km" });

  const state = async () => {
    await t.mutation(internal.reset.endFinishedDays, {});
    // Read what is saved, not what a screen works out, to prove the timer did it.
    const saved = await t.run((ctx) => ctx.db.query("players").collect());
    const open = await Promise.all(both.map(async (p) => !(await p.query(api.tasks.list, {}))!.tasks[0].done));
    return saved.map((player, i) => ({ energy: player.energy, open: open[i] }));
  };
  const earned = findTask("running-1km")!.energy;
  const used = { energy: earned, open: false };
  const fresh = { energy: earned, open: true }; // it lasts one more day
  const gone = { energy: 0, open: true };

  at("2026-12-28T02:59:00"); // after midnight, but nobody's day has ended
  expect(await state()).toEqual([used, used]);
  at("2026-12-28T03:00:00");
  expect(await state()).toEqual([fresh, used]);
  at("2026-12-28T06:00:00");
  expect(await state()).toEqual([fresh, fresh]);
  at("2026-12-29T03:00:00");
  expect(await state()).toEqual([gone, fresh]);
  at("2026-12-29T06:00:00");
  expect(await state()).toEqual([gone, gone]);
});

test("energy that is owed never ends with a day (D-68)", async () => {
  start();
  at("2026-12-27T20:00:00");
  const t = emptyGame();
  const tala = await newPlayer(t, "tala");
  await t.run(async (ctx) => {
    const [player] = await ctx.db.query("players").collect();
    await ctx.db.patch(player._id, { energy: -15 });
  });
  at("2026-12-28T03:00:00");
  await t.mutation(internal.reset.endFinishedDays, {});
  expect(await t.run((ctx) => ctx.db.query("players").first())).toMatchObject({ energy: -15 });
  await tala.mutation(api.tasks.tick, { taskId: "running-1km" });
  expect(await tala.query(api.players.me, {})).toMatchObject({ energy: findTask("running-1km")!.energy - 15 });
});

test("a weekly task stays done until the week turns over", async () => {
  start();
  const t = emptyGame();
  at("2026-12-24T12:00:00"); // a Thursday
  const tala = await newPlayer(t, "tala");
  const run = () => tala.mutation(api.tasks.tick, { taskId: "running-1km" });
  await run();
  at("2026-12-25T12:00:00");
  await run();
  at("2026-12-26T12:00:00");
  await run();
  const weekly = { taskId: "running-week-3" }; // it came by itself, with the third run
  at("2026-12-27T12:00:00");
  await expect(tala.mutation(api.tasks.tick, weekly)).rejects.toThrow("already ticked");
  at("2026-12-28T12:00:00"); // Monday: a new week, with no days in it yet
  expect((await tala.query(api.tasks.list, {}))!.tasks.find((task) => task.id === weekly.taskId)).toMatchObject({ done: false, daysDone: 0 });
  await expect(tala.mutation(api.tasks.tick, weekly)).rejects.toThrow("You have 0 so far");
  expect(await tala.query(api.players.me, {})).toMatchObject({ energy: 0 });
});
