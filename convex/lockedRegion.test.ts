// @vitest-environment edge-runtime
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { findMap } from "../packages/game-rules/src/worldMap.ts";
import { api } from "./_generated/api";
import type { Doc } from "./_generated/dataModel";
import { UNLOCKS } from "./standIns";
import { emptyGame, playerWithStarter, setTotalLevel } from "./test.setup";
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
  await tala.mutation(api.tasks.tick, { taskId: "sample-running" });
  await setPlayer(t, { position: INSIDE, bossesBeaten: ["region-2-boss"] });
  const { _id: entryId } = await t.run(async (ctx) => (await ctx.db.query("activityLogs").first())!);
  return { tala, remove: () => tala.mutation(api.tasks.remove, { entryId }) };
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
  expect(after).toMatchObject({ position: OUTSIDE, energy: before.energy - 20 });
  expect(after.visitedMaps).toContain("0,1/1,0");
  const kept = ({ teamIds, bossesBeaten, discovered }: Doc<"players">) => ({ teamIds, bossesBeaten, discovered });
  expect(kept(after)).toEqual(kept(before));
  expect(await t.run((ctx) => ctx.db.query("creatures").collect())).toHaveLength(1);

  // The region is shut until the level is back, and then opens by itself: the boss win still counts.
  const { map } = INSIDE;
  await setPlayer(t, { visitedMaps: [...after.visitedMaps, "0,0/1,1"], energy: 90 });
  await expect(tala.mutation(api.walk.travel, { region: locked.cell, map })).rejects.toThrow("locked");
  await tala.mutation(api.tasks.tick, { taskId: "sample-running" });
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
    if (end === "won") await tala.mutation(api.fights.fight, {});
    else {
      vi.setSystemTime(Date.parse("2026-12-29T12:00:00+08:00"));
      await tala.mutation(api.tasks.tick, { taskId: "sample-golf" });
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
