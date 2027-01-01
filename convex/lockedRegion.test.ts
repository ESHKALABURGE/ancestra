// @vitest-environment edge-runtime
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { findMap } from "../packages/game-rules/src/worldMap.ts";
import { api } from "./_generated/api";
import type { Doc } from "./_generated/dataModel";
import { findTask } from "./lifeSkills";
import { REGION_CLOSURE_MS } from "./settings";
import { emptyGame, playerWithStarter, setTotalLevel, winOpenFight } from "./test.setup";
import { UNLOCKS } from "./unlocks";
import { WORLD } from "./world";

beforeEach(() => void vi.useFakeTimers({ now: Date.parse("2026-12-28T12:00:00+08:00"), toFake: ["Date"] }));
afterEach(() => vi.useRealTimers());

type Game = ReturnType<typeof emptyGame>;
const { level } = UNLOCKS["locked-region"];
const locked = WORLD.find((region) => region.id === "locked-region")!;
const INSIDE = { region: locked.cell, map: { x: 1, y: 1 }, tile: locked.maps[4].entrance };
// Straight over the border, in region 2.
const OUTSIDE_MAP = { region: { x: 0, y: 1 }, map: { x: 1, y: 0 } };
const OUTSIDE = { ...OUTSIDE_MAP, tile: findMap(WORLD, OUTSIDE_MAP).entrance };

const player = (t: Game) => t.run(async (ctx) => (await ctx.db.query("players").first())!);
const setPlayer = async (t: Game, change: Partial<Doc<"players">>) => {
  const { _id } = await player(t);
  await t.run((ctx) => ctx.db.patch(_id, change));
};

/** A player standing in region 3, who has its level only because of the one task they ticked last. */
async function insideOnOneTask(t: Game) {
  const tala = await playerWithStarter(t, "tala");
  await setTotalLevel(t, "tala", level);
  await t.run(async (ctx) => {
    const running = (await ctx.db.query("playerLifeSkills").first())!;
    await ctx.db.patch(running._id, { xp: running.xp - 1 });
  });
  await tala.mutation(api.tasks.tick, { taskId: "running-1km" });
  await setPlayer(t, { position: INSIDE, bossesBeaten: ["region-2-boss"] });
  const { _id: entryId } = await t.run(async (ctx) => (await ctx.db.query("activityLogs").first())!);
  return { tala, entryId, remove: () => tala.mutation(api.tasks.remove, { entryId }) };
}

/** Puts the player in a fight with no real encounter table, so it can be ended without playing it. */
const startFight = async (t: Game) => {
  const { _id: playerId, position, teamIds } = await player(t);
  await t.run((ctx) => ctx.db.insert("encounters", { playerId, kind: "wild", encounterRef: "none", position, teamIds, seed: 1, startedAt: Date.now() }));
};

test("removing the task that opened a region moves the player out of it, free, and keeps everything they have", async () => {
  const t = emptyGame();
  const { tala, remove } = await insideOnOneTask(t);
  await setPlayer(t, { energy: 50 });
  const before = await player(t);
  await remove();

  const after = await player(t);
  expect(after).toMatchObject({ position: OUTSIDE, energy: before.energy - findTask("running-1km")!.energy });
  expect(after.visitedMaps).toContain("0,1/1,0");
  const kept = ({ teamIds, bossesBeaten, discovered }: Doc<"players">) => ({ teamIds, bossesBeaten, discovered });
  expect(kept(after)).toEqual(kept(before));
  expect(await t.run((ctx) => ctx.db.query("creatures").collect())).toHaveLength(1);

  // The region is shut until the day is over and the level is back, and then opens by itself: the boss win still counts.
  const { map } = INSIDE;
  await setPlayer(t, { visitedMaps: [...after.visitedMaps, "0,0/1,1"], energy: 90 });
  await expect(tala.mutation(api.walk.travel, { region: locked.cell, map })).rejects.toThrow("closed to you for now");
  await tala.mutation(api.tasks.tick, { taskId: "running-1km" });
  vi.setSystemTime(Date.now() + REGION_CLOSURE_MS);
  await setPlayer(t, { energy: 90, day: "2026-12-29" });
  await tala.mutation(api.walk.travel, { region: locked.cell, map });
  expect((await player(t)).position).toMatchObject({ region: locked.cell, map });
});

test("a fight that is going is finished first, and the player is moved when it ends, however it ends", async () => {
  for (const end of ["won", "day over"] as const) {
    const t = emptyGame();
    const { tala, remove } = await insideOnOneTask(t);
    await startFight(t);
    await remove();
    expect((await player(t)).position).toEqual(INSIDE);
    if (end === "won") await winOpenFight(t, "tala");
    else {
      vi.setSystemTime(Date.parse("2026-12-29T12:00:00+08:00"));
      await tala.mutation(api.tasks.tick, { taskId: "golf-9-holes" });
      vi.setSystemTime(Date.parse("2026-12-28T12:00:00+08:00"));
    }
    expect((await player(t)).position).toEqual(OUTSIDE);
  }
});

test("removing a task moves nobody who still has the level, or who stands in an open region", async () => {
  const t = emptyGame();
  const { remove } = await insideOnOneTask(t);
  await setTotalLevel(t, "tala", level + 3);
  await remove();
  expect((await player(t)).position).toEqual(INSIDE);

  const other = emptyGame();
  const outside = await insideOnOneTask(other);
  await setPlayer(other, { position: { ...OUTSIDE, tile: { x: 7, y: 0 } } });
  await outside.remove();
  expect((await player(other)).position).toEqual({ ...OUTSIDE, tile: { x: 7, y: 0 } });
});

const region3 = async (tala: Awaited<ReturnType<typeof insideOnOneTask>>["tala"]) =>
  (await tala.query(api.walk.worldMap, {}))!.regions.find(({ id }) => id === "locked-region")!;

test("the region stays closed for 1 day from the removal, even with the level back, and only that long (3.4)", async () => {
  const t = emptyGame();
  const { tala, remove } = await insideOnOneTask(t);
  await remove();
  const until = (await player(t)).closedRegions![0].until;
  // The test database's own clock can run a moment ahead of the test's clock.
  expect(Math.abs(until - (Date.now() + REGION_CLOSURE_MS))).toBeLessThan(1000);
  expect(await region3(tala)).toMatchObject({ open: false, closedUntil: until });
  // Nobody is told who lives in a region that is closed to them.
  expect((await region3(tala)).maps.flatMap(({ classIds }) => classIds)).toEqual([]);

  // Ticking it again and removing it again, now from outside, neither shortens the closure nor starts a new one.
  vi.setSystemTime(Date.now() + 60_000);
  await tala.mutation(api.tasks.tick, { taskId: "running-1km" });
  expect(await region3(tala)).toMatchObject({ open: false, closedUntil: until });
  const entries = await t.run((ctx) => ctx.db.query("activityLogs").collect());
  await tala.mutation(api.tasks.remove, { entryId: entries.find((entry) => entry.removedAt === undefined)!._id });
  await tala.mutation(api.tasks.tick, { taskId: "running-1km" });
  expect((await region3(tala)).closedUntil).toBe(until);

  vi.setSystemTime(until - 1000);
  expect((await region3(tala)).open).toBe(false);
  vi.setSystemTime(until);
  expect(await region3(tala)).toMatchObject({ open: true, closedUntil: null });
});

test("nothing closes when the player stands elsewhere, or keeps the level", async () => {
  const t = emptyGame();
  const { tala, remove } = await insideOnOneTask(t);
  await setPlayer(t, { position: OUTSIDE });
  await remove();
  expect((await player(t)).closedRegions).toBeUndefined();
  await tala.mutation(api.tasks.tick, { taskId: "running-1km" });
  expect((await region3(tala)).open).toBe(true);
});

test("before removing, the player is told which region closes and where they go, and that is what happens", async () => {
  const t = emptyGame();
  const { tala, remove, entryId } = await insideOnOneTask(t);
  const closes = { region: locked.label, forMs: REGION_CLOSURE_MS, movesTo: { region: "Cinderback", map: OUTSIDE_MAP.map }, afterFight: false };
  expect(await tala.query(api.tasks.removalEffects, { entryId })).toEqual({ closes, locks: [], stopsEggs: [] });
  await startFight(t);
  expect(await tala.query(api.tasks.removalEffects, { entryId })).toMatchObject({ closes: { ...closes, afterFight: true } });
  await winOpenFight(t, "tala");
  await remove();
  expect((await player(t)).position).toEqual(OUTSIDE);

  // Nobody is told about an entry that is gone or somebody else's.
  expect(await tala.query(api.tasks.removalEffects, { entryId })).toBeNull();
  const luis = await playerWithStarter(t, "luis");
  await tala.mutation(api.tasks.tick, { taskId: "golf-9-holes" });
  const golf = await t.run(async (ctx) => (await ctx.db.query("activityLogs").order("desc").first())!);
  expect(await luis.query(api.tasks.removalEffects, { entryId: golf._id })).toBeNull();
  expect(await tala.query(api.tasks.removalEffects, { entryId: golf._id })).toEqual({ closes: null, locks: [], stopsEggs: [] });
});

test("changing a tick to a bigger task never closes a region or moves anybody, even when that tick opened it", async () => {
  const t = emptyGame();
  const { tala, remove } = await insideOnOneTask(t);
  const before = await player(t);
  await tala.mutation(api.tasks.tick, { taskId: "running-5km" });
  expect(await player(t)).toEqual({ ...before, energy: before.energy + findTask("running-5km")!.energy - findTask("running-1km")!.energy });
  expect(await region3(tala)).toMatchObject({ open: true, closedUntil: null });
  // It is still one entry, so removing it takes the level and closes the region as before.
  await remove();
  expect((await player(t)).position).toEqual(OUTSIDE);
  expect(await region3(tala)).toMatchObject({ open: false });
});

test("a region also closes when the weekly task that goes with a removed one had its level", async () => {
  const t = emptyGame();
  const tala = await playerWithStarter(t, "tala");
  await tala.mutation(api.tasks.tick, { taskId: "running-1km" });
  const playerId = (await player(t))._id;
  const days = ["2026-12-29", "2026-12-30"];
  for (const day of days) {
    vi.setSystemTime(Date.parse(`${day}T12:00:00+08:00`));
    await tala.mutation(api.tasks.tick, { taskId: "running-1km" });
  }
  await setTotalLevel(t, "tala", level);
  const { _id, xp } = await t.run(async (ctx) => (await ctx.db.query("playerLifeSkills").withIndex("by_player_skill", (q) => q.eq("playerId", playerId)).first())!);
  // With the weekly task, which came by itself, they have the level, and 60 XP to spare: more than the run gives, less than both.
  await t.run((ctx) => ctx.db.patch(_id, { xp: xp + 60 }));
  await setPlayer(t, { position: INSIDE, bossesBeaten: ["region-2-boss"] });
  const run = await t.run(async (ctx) => (await ctx.db.query("activityLogs").first())!);
  expect((await tala.query(api.tasks.removalEffects, { entryId: run._id }))!.closes).toMatchObject({ region: locked.label });
  await tala.mutation(api.tasks.remove, { entryId: run._id });
  expect((await player(t)).position).toEqual(OUTSIDE);
});
