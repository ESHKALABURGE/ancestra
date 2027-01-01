// @vitest-environment edge-runtime
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { api } from "./_generated/api";
import { findTask } from "./lifeSkills";
import { emptyGame, newPlayer } from "./test.setup";

// A task that is done bit by bit: a tap for each glass, and it logs itself with the last. What a cheater could try is in
// convex/cheating.test.ts.

const WATER = "survival-water-8";
const { xp, energy, label } = findTask(WATER)!;
const at = (time: string) => vi.setSystemTime(Date.parse(`${time}+08:00`));

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  at("2026-12-24T12:00:00");
});
afterEach(() => vi.useRealTimers());

async function game(resetTime?: string) {
  const t = emptyGame();
  const tala = await newPlayer(t, "tala", resetTime);
  const tap = (place: number, full = true) => tala.mutation(api.tasks.fill, { taskId: WATER, place, full });
  const fillTo = async (last: number, from = 1) => {
    for (let place = from; place <= last; place += 1) await tap(place);
  };
  const water = async () => (await tala.query(api.tasks.list, {}))!.tasks.find(({ id }) => id === WATER)!;
  const has = async () => (await tala.query(api.players.me, {}))!.energy;
  return { t, tala, tap, fillTo, water, has };
}

test("each tap is saved, a wrong one is taken back, and nothing is paid before the last", async () => {
  const { t, tap, fillTo, water, has } = await game();
  expect(await water()).toMatchObject({ full: 0, done: false, throughTheDay: { times: 8, many: "glasses" } });
  await fillTo(5);
  expect((await water()).full).toBe(5);
  await tap(5, false);
  expect((await water()).full).toBe(4);
  await fillTo(7, 5);
  expect(await water()).toMatchObject({ full: 7, done: false });
  expect((await water()).entry).toBeUndefined();
  expect(await has()).toBe(0);
  expect(await t.run((ctx) => ctx.db.query("activityLogs").collect())).toEqual([]);
  // One small row, however many taps.
  expect(await t.run((ctx) => ctx.db.query("dayCounts").collect())).toMatchObject([{ taskId: WATER, day: "2026-12-24", count: 7 }]);
});

test("the last glass logs the task like any tick: XP, energy, the feed and a place for a photo", async () => {
  const { tala, tap, fillTo, water, has } = await game();
  await fillTo(7);
  const id = await tap(8);
  expect(await water()).toMatchObject({ full: 8, done: true, entry: { id, xp, energy } });
  expect(await has()).toBe(energy);
  expect(await tala.query(api.feed.latest, {})).toMatchObject([{ id, task: label, xp, energy, mine: true }]);
  // The last tap once more, as from a laptop that had not heard of it yet.
  expect(await tap(8)).toBe(id);
  expect(await has()).toBe(energy);
});

test("taking the last glass back is removing the entry, here or in the feed, and leaves the other seven", async () => {
  const { tala, tap, fillTo, water, has } = await game();
  await fillTo(8);
  await expect(tap(8, false)).rejects.toThrow("Remove the log");
  expect(await tala.query(api.tasks.removalEffects, { entryId: (await water()).entry!.id })).not.toBeNull();
  await tala.mutation(api.tasks.remove, { entryId: (await water()).entry!.id });
  expect(await water()).toMatchObject({ full: 7, done: false });
  expect(await has()).toBe(0);
  await tap(7, false);
  await fillTo(8, 7);
  expect(await has()).toBe(energy);
});

test("a tap from a page that is behind never skips a glass", async () => {
  const { tap, fillTo, water } = await game();
  await fillTo(3);
  await expect(tap(5)).rejects.toThrow("You have 3 of 8 glasses today.");
  await expect(tap(2, false)).rejects.toThrow("You have 3 of 8 glasses today.");
  expect((await water()).full).toBe(3);
});

test("the row starts empty at the player's own reset, not at midnight", async () => {
  const { t, tap, fillTo, water, has } = await game("03:00");
  await fillTo(7);
  at("2026-12-25T02:59:00");
  expect((await water()).full).toBe(7);
  at("2026-12-25T03:00:00");
  expect((await water()).full).toBe(0);
  // The last tap of yesterday, a minute too late.
  await expect(tap(8)).rejects.toThrow("You have 0 of 8 glasses today.");
  await fillTo(8);
  expect(await has()).toBe(energy);
  const logs = await t.run((ctx) => ctx.db.query("activityLogs").collect());
  expect(logs.map(({ day }) => day)).toEqual(["2026-12-25"]);
  at("2026-12-26T12:00:00");
  expect(await water()).toMatchObject({ full: 0, done: false });
});

test("five days of it finish the weekly goal, as ticks did", async () => {
  const { tala, fillTo } = await game();
  for (const day of ["2026-12-28", "2026-12-29", "2026-12-30", "2026-12-31", "2027-01-01"]) {
    at(`${day}T12:00:00`);
    await fillTo(8);
  }
  const week = (await tala.query(api.tasks.list, {}))!.tasks.find(({ id }) => id === "survival-week-water")!;
  expect(week).toMatchObject({ done: true, daysDone: 5 });
});
