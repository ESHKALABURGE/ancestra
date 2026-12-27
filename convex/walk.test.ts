// @vitest-environment edge-runtime
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import type { Doc } from "./_generated/dataModel";
import { api } from "./_generated/api";
import { emptyGame, newPlayer } from "./test.setup";

// No step in this file starts a fight. Those are tested in fights.test.ts.
beforeEach(() => void vi.spyOn(Math, "random").mockReturnValue(0.99));
afterEach(() => vi.restoreAllMocks());

type Game = ReturnType<typeof emptyGame>;
/** Changes the only player in the test directly, to set up a situation. */
const setPlayer = (t: Game, change: Partial<Doc<"players">>) =>
  t.run(async (ctx) => ctx.db.patch((await ctx.db.query("players").first())!._id, change));

test("a step costs energy, and the new place is still there next time", async () => {
  const t = emptyGame();
  const tala = await newPlayer(t, "tala");
  await expect(tala.mutation(api.walk.move, { direction: "up" })).rejects.toThrow("out of energy");
  await setPlayer(t, { energy: 20 });
  await tala.mutation(api.walk.move, { direction: "up" });
  await tala.mutation(api.walk.move, { direction: "left" });
  expect(await tala.query(api.walk.here, {})).toMatchObject({ position: { tile: { x: 6, y: 6 } }, movesLeft: 3 });
  expect(await tala.query(api.players.me, {})).toMatchObject({ energy: 19 });
  expect(await t.run((ctx) => ctx.db.query("playerDays").first())).toMatchObject({ energySpent: 1 });
});

test("a refused step changes nothing", async () => {
  const t = emptyGame();
  const tala = await newPlayer(t, "tala");
  const position = { region: { x: 1, y: 1 }, map: { x: 2, y: 1 }, tile: { x: 14, y: 7 } };
  await setPlayer(t, { energy: 20, position });
  await expect(tala.mutation(api.walk.move, { direction: "right" })).rejects.toThrow("locked");
  expect(await tala.query(api.walk.here, {})).toMatchObject({ position });
  expect(await tala.query(api.players.me, {})).toMatchObject({ energy: 20 });
});

test("crossing into the next region saves the new map and remembers it as visited", async () => {
  const t = emptyGame();
  const tala = await newPlayer(t, "tala");
  await setPlayer(t, { energy: 20, position: { region: { x: 1, y: 1 }, map: { x: 0, y: 1 }, tile: { x: 0, y: 7 } } });
  await tala.mutation(api.walk.move, { direction: "left" });
  await tala.mutation(api.walk.move, { direction: "left" });
  expect(await tala.query(api.walk.here, {})).toMatchObject({
    regionLabel: "Region 2",
    position: { region: { x: 0, y: 1 }, map: { x: 2, y: 1 }, tile: { x: 13, y: 7 } },
  });
  const saved = await t.run((ctx) => ctx.db.query("players").first());
  expect(saved!.visitedMaps).toEqual(["1,1/1,1", "0,1/2,1"]);
});

test("the world map tells open regions from locked ones and marks the maps you have been to", async () => {
  const t = emptyGame();
  const tala = await newPlayer(t, "tala");
  const { at, regions } = (await tala.query(api.walk.worldMap, {}))!;
  expect(at).toEqual({ region: { x: 1, y: 1 }, map: { x: 1, y: 1 } });
  expect(regions.map((r) => [r.label, r.open])).toEqual([
    ["Region 1", true],
    ["Region 2", true],
    ["Locked region", false],
  ]);
  const visited = regions.flatMap((r) => r.maps.filter((m) => m.visited).map((m) => [r.label, m.map]));
  expect(visited).toEqual([["Region 1", { x: 1, y: 1 }]]);
});
