// @vitest-environment edge-runtime
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import type { Doc } from "./_generated/dataModel";
import { api } from "./_generated/api";
import { tileAt } from "../packages/contracts/src/index.ts";
import { findMap } from "../packages/game-rules/src/worldMap.ts";
import { emptyGame, newPlayer } from "./test.setup";
import { START, WORLD } from "./world";
import { encounterTables, skillById } from "./theWorld";

// No step in this file starts a fight. Those are tested in fights.test.ts.
beforeEach(() => void vi.spyOn(Math, "random").mockReturnValue(0.99));
afterEach(() => vi.restoreAllMocks());

type Game = ReturnType<typeof emptyGame>;
/** Changes the only player in the test directly, to set up a situation. */
const setPlayer = (t: Game, change: Partial<Doc<"players">>) =>
  t.run(async (ctx) => ctx.db.patch((await ctx.db.query("players").first())!._id, change));

/** The first place on the start map with a blocked tile to its right, so these tests survive a redrawn map. */
function blockedStep() {
  const map = findMap(WORLD, START);
  for (let y = 0; y < 15; y++) {
    for (let x = 0; x < 14; x++) {
      const next = tileAt(map, { x: x + 1, y });
      if (tileAt(map, { x, y }).walk && !next.walk) {
        return { from: { ...START, tile: { x, y } }, direction: "right" as const, label: next.label.toLowerCase() };
      }
    }
  }
  throw new Error("The start map has no blocked tile to test with");
}

test("a step costs energy, and the new place is still there next time", async () => {
  const t = emptyGame();
  const tala = await newPlayer(t, "tala");
  await expect(tala.mutation(api.walk.move, { direction: "up" })).rejects.toThrow("out of energy");
  await setPlayer(t, { energy: 20 });
  await tala.mutation(api.walk.move, { direction: "up" });
  await tala.mutation(api.walk.move, { direction: "left" });
  expect(await tala.query(api.walk.here, {})).toMatchObject({ position: { tile: { x: 6, y: 6 } }, stepEnergy: 1 });
  expect(await tala.query(api.players.me, {})).toMatchObject({ energy: 18 });
  expect(await t.run((ctx) => ctx.db.query("playerDays").first())).toMatchObject({ energySpent: 2 });
});

test("a refused step changes nothing", async () => {
  const t = emptyGame();
  const tala = await newPlayer(t, "tala");
  const position = { region: { x: 0, y: 1 }, map: { x: 1, y: 0 }, tile: { x: 7, y: 0 } };
  await setPlayer(t, { energy: 20, position });
  await expect(tala.mutation(api.walk.move, { direction: "up" })).rejects.toThrow(/total level \d+ and after you beat the boss/);
  expect(await tala.query(api.walk.here, {})).toMatchObject({ position });
  expect(await tala.query(api.players.me, {})).toMatchObject({ energy: 20 });
});

test("a step onto a blocked tile is refused, says what is there, and costs nothing", async () => {
  const t = emptyGame();
  const tala = await newPlayer(t, "tala");
  const place = blockedStep();
  await setPlayer(t, { energy: 20, position: place.from });
  await expect(tala.mutation(api.walk.move, { direction: place.direction })).rejects.toThrow(`You cannot walk onto ${place.label}.`);
  expect(await tala.query(api.walk.here, {})).toMatchObject({ position: place.from });
  expect(await tala.query(api.players.me, {})).toMatchObject({ energy: 20 });
});

test("the map a player sees is drawn from the map's file", async () => {
  const t = emptyGame();
  const tala = await newPlayer(t, "tala");
  const here = await tala.query(api.walk.here, {});
  expect(here!.tiles).toEqual(findMap(WORLD, START).tiles);
});

test("crossing into the next region saves the new map and remembers it as visited", async () => {
  const t = emptyGame();
  const tala = await newPlayer(t, "tala");
  await setPlayer(t, { energy: 20, position: { region: { x: 1, y: 1 }, map: { x: 0, y: 1 }, tile: { x: 0, y: 7 } } });
  await tala.mutation(api.walk.move, { direction: "left" });
  await tala.mutation(api.walk.move, { direction: "left" });
  expect(await tala.query(api.walk.here, {})).toMatchObject({
    regionLabel: "Cinderback",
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
    ["Wakeshore", true],
    ["Cinderback", true],
    ["Underglow", false],
  ]);
  const visited = regions.flatMap((r) => r.maps.filter((m) => m.visited).map((m) => [r.label, m.map]));
  expect(visited).toEqual([["Wakeshore", { x: 1, y: 1 }]]);
});

test("the world map names the skills that live on a map once the player has found them, and never a rare one", async () => {
  const t = emptyGame();
  const tala = await newPlayer(t, "tala");
  const own = (await tala.query(api.creatures.list, {}))!.flatMap(({ parts }) => parts.map(({ skillId }) => skillId));
  const home = (region: string, { x, y }: { x: number; y: number }) => encounterTables().find(({ id }) => id === `${region}-land`)!.homes!.find(({ map }) => map.x === x && map.y === y)!;
  const maps = async () => (await tala.query(api.walk.worldMap, {}))!.regions.flatMap(({ id, open, maps }) => maps.map((one) => ({ ...one, id, open })));

  for (const { id, open, map, lives } of await maps()) {
    const { skillIds } = home(id, map);
    expect(lives.found).toEqual(open ? skillIds.filter((skill) => own.includes(skill)) : []);
    // Of the others only the class is told, and of a region that is closed nothing at all.
    expect(lives.notFound).toEqual(open ? skillIds.filter((skill) => !own.includes(skill)).map((skill) => skillById().get(skill)!.classId).sort() : []);
  }

  // Somebody who has found every skill there is still hears nothing of the rare ones.
  await setPlayer(t, { discovered: [...skillById().keys()].map((skillId) => ({ skillId, ex: false })) });
  for (const { id, open, map, lives } of await maps()) {
    expect(lives).toEqual({ found: open ? [...home(id, map).skillIds] : [], notFound: [] });
    expect(lives.found.some((skill) => skillById().get(skill)!.rare)).toBe(false);
  }
});

const middle = { x: 1, y: 1 };
const bossMap = { region: { x: 0, y: 1 }, map: { x: 0, y: 1 } };

test("fast travel goes to the main entrance of a visited map, whatever the dice say, for more energy the further it is", async () => {
  const t = emptyGame();
  const tala = await newPlayer(t, "tala");
  await setPlayer(t, { energy: 50, visitedMaps: ["1,1/1,1", "1,1/0,1", "0,1/0,1"] });
  const { regions } = (await tala.query(api.walk.worldMap, {}))!;
  const costs = regions.flatMap((r) => r.maps.filter((m) => m.travelCost !== null).map((m) => [r.label, m.map, m.travelCost]));
  expect(costs).toEqual([
    ["Wakeshore", { x: 0, y: 1 }, 5],
    ["Cinderback", { x: 0, y: 1 }, 20],
  ]);
  await tala.mutation(api.walk.travel, bossMap);
  expect(await tala.query(api.walk.here, {})).toMatchObject({ position: { ...bossMap, tile: { x: 7, y: 7 } } });
  expect(await tala.query(api.players.me, {})).toMatchObject({ energy: 30 });
  expect(await t.run((ctx) => ctx.db.query("playerDays").first())).toMatchObject({ energySpent: 20 });
});

test("fast travel is refused without enough energy, to an unseen or locked map, or during a fight", async () => {
  const t = emptyGame();
  const tala = await newPlayer(t, "tala");
  await setPlayer(t, { energy: 19, visitedMaps: ["1,1/1,1", "0,1/0,1", "0,0/1,2"] });
  await expect(tala.mutation(api.walk.travel, bossMap)).rejects.toThrow("costs 20 energy");
  await expect(tala.mutation(api.walk.travel, { region: middle, map: { x: 0, y: 0 } })).rejects.toThrow("have been to");
  await expect(tala.mutation(api.walk.travel, { region: middle, map: middle })).rejects.toThrow("already on");
  await expect(tala.mutation(api.walk.travel, { region: { x: 0, y: 0 }, map: { x: 1, y: 2 } })).rejects.toThrow("locked");
  await t.run(async (ctx) => {
    const { _id: playerId, position } = (await ctx.db.query("players").first())!;
    await ctx.db.insert("encounters", {
      playerId, position, kind: "wild", encounterRef: "test", teamIds: [], seed: 1, startedAt: 0,
    });
  });
  await setPlayer(t, { energy: 20 });
  await expect(tala.mutation(api.walk.travel, bossMap)).rejects.toThrow("Finish your fight");
});
