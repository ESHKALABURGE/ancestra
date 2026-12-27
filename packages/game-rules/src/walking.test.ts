import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { regionSchema, type Position, type Region } from "../../contracts/src/index.ts";
import { afterFight, neighbour, takeStep, type Direction, type Walker, type WorldRules } from "./walking.ts";

/** The launch world with open ground everywhere, so redrawing a real map never changes these tests. */
const flat = (region: Region): Region => ({ ...region, maps: region.maps.map((m) => ({ ...m, tiles: Array(15).fill(".".repeat(15)) })) });
const rules: WorldRules = {
  world: ["region-1", "region-2", "locked-region"].map((id) =>
    flat(regionSchema.parse(JSON.parse(readFileSync(`content/regions/${id}.json`, "utf8")))),
  ),
  isOpen: (region) => region.access.kind === "open",
  settings: { movesPerEnergy: 5, quietMovesAfterFight: 5, runAwayMoves: 2 },
};
/** A tile on the map `mx`,`my` of the middle region, or of another region on the middle row. */
const at = (mx: number, my: number, tx: number, ty: number, rx = 1): Position => ({
  region: { x: rx, y: 1 },
  map: { x: mx, y: my },
  tile: { x: tx, y: ty },
});
const walker = (position: Position, more: Partial<Walker> = {}): Walker => ({
  position,
  energy: 10,
  movesLeft: 0,
  quietMovesLeft: 0,
  ...more,
});
/** One step. The dice roll is high, so no fight starts, unless the test says otherwise. */
const step = (from: Walker, direction: Direction, roll = 0.99) => takeStep(from, direction, rules, () => roll);

test("each direction moves one tile", () => {
  const to = (direction: Direction) => {
    const result = step(walker(at(1, 1, 7, 7)), direction);
    return result.ok && result.walker.position.tile;
  };
  expect([to("up"), to("down"), to("left"), to("right")]).toEqual([
    { x: 7, y: 6 },
    { x: 7, y: 8 },
    { x: 6, y: 7 },
    { x: 8, y: 7 },
  ]);
  expect([to("up-left"), to("up-right"), to("down-left"), to("down-right")]).toEqual([
    { x: 6, y: 6 },
    { x: 8, y: 6 },
    { x: 6, y: 8 },
    { x: 8, y: 8 },
  ]);
});

test("a diagonal step costs one move, the same as a straight one", () => {
  expect(step(walker(at(1, 1, 7, 7), { movesLeft: 3 }), "up-left")).toMatchObject({ energySpent: 0, walker: { movesLeft: 2 } });
});

test("one energy buys five moves, taken on the first of them", () => {
  let now = walker(at(1, 1, 0, 0));
  const spent = Array.from({ length: 6 }, () => {
    const result = step(now, "right");
    if (!result.ok) throw new Error(result.reason);
    now = result.walker;
    return result.energySpent;
  });
  expect(spent).toEqual([1, 0, 0, 0, 0, 1]);
  expect(now).toMatchObject({ energy: 8, movesLeft: 4 });
});

test("without energy only moves already paid for are allowed", () => {
  expect(step(walker(at(1, 1, 7, 7), { energy: 0, movesLeft: 1 }), "up")).toMatchObject({ ok: true });
  expect(step(walker(at(1, 1, 7, 7), { energy: 0 }), "up")).toEqual({ ok: false, reason: "no-energy" });
  expect(step(walker(at(1, 1, 7, 7), { energy: -3 }), "up")).toEqual({ ok: false, reason: "no-energy" });
});

test("walking off a map enters the next one, and then the next region", () => {
  expect(neighbour(at(1, 1, 0, 7), "left")).toEqual(at(0, 1, 14, 7));
  expect(neighbour(at(1, 1, 7, 14), "down")).toEqual(at(1, 2, 7, 0));
  expect(neighbour(at(0, 1, 0, 7), "left")).toEqual(at(2, 1, 14, 7, 0));
});

test("regions join only in the middle", () => {
  expect(step(walker(at(0, 1, 0, 7)), "left")).toMatchObject({ ok: true });
  expect(step(walker(at(0, 0, 0, 7)), "left")).toEqual({ ok: false, reason: "no-crossing" });
  expect(step(walker(at(0, 2, 0, 7)), "left")).toEqual({ ok: false, reason: "no-crossing" });
});

test("a locked region, an empty part of the world and the edge of the world all stop you", () => {
  expect(step(walker(at(1, 0, 7, 0, 0)), "up")).toEqual({ ok: false, reason: "locked" });
  expect(step(walker(at(2, 1, 14, 7)), "right")).toEqual({ ok: false, reason: "not-made" });
  expect(step(walker(at(1, 0, 7, 0)), "up")).toEqual({ ok: false, reason: "not-made" });
  expect(step(walker(at(0, 1, 0, 7, 0)), "left")).toEqual({ ok: false, reason: "edge" });
});

test("a step starts a fight one time in ten, on an entrance too, but never on a boss's tile", () => {
  expect(step(walker(at(1, 1, 7, 7)), "up", 0.09)).toMatchObject({ encounterRef: "region-1-land" });
  expect(step(walker(at(1, 1, 7, 7)), "up", 0.1)).toMatchObject({ encounterRef: null });
  // Onto the main entrance, and onto a side one.
  expect(step(walker(at(1, 1, 7, 6)), "down", 0.09)).toMatchObject({ encounterRef: "region-1-land" });
  expect(step(walker(at(1, 1, 7, 6)), "down", 0.1)).toMatchObject({ encounterRef: null });
  expect(step(walker(at(1, 1, 13, 7)), "right", 0.09)).toMatchObject({ walker: { position: at(1, 1, 14, 7) }, encounterRef: "region-1-land" });
  expect(step(walker(at(0, 1, 7, 6, 0)), "up", 0)).toMatchObject({ encounterRef: null });
});

test("quiet moves after a fight are a setting: with five, only the sixth move can start one", () => {
  let now = walker(at(1, 1, 0, 0), { quietMovesLeft: 5 });
  const fights = Array.from({ length: 6 }, () => {
    const result = step(now, "right", 0);
    if (!result.ok) throw new Error(result.reason);
    now = result.walker;
    return result.encounterRef !== null;
  });
  expect(fights).toEqual([false, false, false, false, false, true]);
});

test("with no quiet moves, the very next step after a fight can start another", () => {
  const settings = { ...rules.settings, quietMovesAfterFight: 0 };
  const after = afterFight(walker(at(1, 1, 7, 7)), "win", { ...rules, settings })!.walker;
  expect(step(after, "up", 0)).toMatchObject({ encounterRef: "region-1-land" });
});

test("winning keeps your place, losing sends you to the entrance, running away costs two moves", () => {
  const from = walker(at(1, 1, 2, 2), { movesLeft: 1 });
  expect(afterFight(from, "win", rules)).toMatchObject({
    energySpent: 0,
    walker: { position: from.position, quietMovesLeft: 5 },
  });
  // The lowest roll picks the main entrance.
  expect(afterFight(from, "loss", rules, () => 0)!.walker.position).toEqual(at(1, 1, 7, 7));
  expect(afterFight(from, "fled", rules)).toMatchObject({
    energySpent: 1,
    walker: { position: from.position, energy: 9, movesLeft: 4 },
  });
  expect(afterFight({ ...from, energy: 0 }, "fled", rules)).toBeNull();
});

test("a loss can wake you up on any entrance of the map, each as likely as the others, and nowhere else (#371)", () => {
  const map = rules.world[0].maps.find((m) => m.map.x === 1 && m.map.y === 1)!;
  expect(map.sideEntrances).toHaveLength(4);
  const count = 1000;
  const woke = Array.from({ length: count }, (_, i) => afterFight(walker(at(1, 1, 2, 2)), "loss", rules, () => i / count)!.walker.position);
  for (const tile of [map.entrance, ...map.sideEntrances]) {
    expect(woke.filter((position) => position.tile.x === tile.x && position.tile.y === tile.y)).toHaveLength(count / 5);
  }
  // Always on the map the fight was on.
  expect(woke.every(({ region, map: { x, y } }) => region.x === 1 && region.y === 1 && x === 1 && y === 1)).toBe(true);
});

/** The same world with some rows of the start map drawn over. */
const drawn = (rows: Record<number, string>): Region[] =>
  rules.world.map((region) =>
    region.id !== "region-1"
      ? region
      : { ...region, maps: region.maps.map((m) => (m.map.x === 1 && m.map.y === 1 ? { ...m, tiles: m.tiles.map((row, y) => rows[y] ?? row) } : m)) },
  );

test("deep water, rock and trees refuse a move and take no energy, and shallow water does not", () => {
  const world = drawn({ 6: ".....=.#.T.~..." });
  const up = (x: number) => takeStep(walker(at(1, 1, x, 7)), "up", { ...rules, world }, () => 0.99);
  expect([5, 7, 9].map(up)).toEqual(Array(3).fill({ ok: false, reason: "blocked" }));
  expect(up(11)).toMatchObject({ ok: true, energySpent: 1 });
  // The way is blocked whether or not you can pay, so that is what the player is told.
  const broke = walker(at(1, 1, 7, 7), { energy: 0 });
  expect(takeStep(broke, "up", { ...rules, world }, () => 0.99)).toEqual({ ok: false, reason: "blocked" });
});

test("you cross to the next map only where the tile on the other side can be walked on", () => {
  const world = drawn({ 8: "#.............." });
  const cross = (y: number) => takeStep(walker(at(0, 1, 14, y)), "right", { ...rules, world }, () => 0.99);
  expect(cross(7)).toMatchObject({ ok: true, walker: { position: at(1, 1, 0, 7) } });
  expect(cross(8)).toEqual({ ok: false, reason: "blocked" });
});

test("a player left on a blocked tile by a redrawn map can walk off it, but not back on", () => {
  const world = drawn({ 8: "..===..........", 9: "..===.........." });
  const on = (from: Walker, direction: Direction) => takeStep(from, direction, { ...rules, world }, () => 0.99);
  const first = on(walker(at(1, 1, 3, 9)), "up");
  expect(first).toMatchObject({ ok: true });
  const second = first.ok ? on(first.walker, "up") : first;
  expect(second).toMatchObject({ ok: true, walker: { position: at(1, 1, 3, 7) } });
  expect(second.ok && on(second.walker, "down")).toEqual({ ok: false, reason: "blocked" });
});

test("wild growth starts a fight twice as often as open ground, with the same creatures", () => {
  const world = drawn({ 6: ".....***......." });
  const up = (x: number, roll: number) => takeStep(walker(at(1, 1, x, 7)), "up", { ...rules, world }, () => roll);
  expect(up(5, 0.19)).toMatchObject({ encounterRef: "region-1-land" });
  expect(up(5, 0.2)).toMatchObject({ encounterRef: null });
  expect(up(4, 0.09)).toMatchObject({ encounterRef: "region-1-land" });
  expect(up(4, 0.1)).toMatchObject({ encounterRef: null });
});

test("shallow water starts a fight as often as open ground, with the region's water creatures", () => {
  const world = drawn({ 6: ".....~~~......." });
  const up = (roll: number) => takeStep(walker(at(1, 1, 5, 7)), "up", { ...rules, world }, () => roll);
  expect(up(0.09)).toMatchObject({ encounterRef: "region-1-shallow-water" });
  expect(up(0.1)).toMatchObject({ encounterRef: null });
});

test("a safe path can be walked on, costs the same, and never starts a fight, whatever the dice say (#367)", () => {
  const world = drawn({ 6: ".....+++......." });
  const up = (x: number) => takeStep(walker(at(1, 1, x, 7)), "up", { ...rules, world }, () => 0);
  expect(up(5)).toMatchObject({ ok: true, energySpent: 1, encounterRef: null, walker: { position: at(1, 1, 5, 6) } });
  // The open ground beside it still can.
  expect(up(4)).toMatchObject({ ok: true, encounterRef: "region-1-land" });
});

test("a tile that starts no fights never starts one, whatever its type and whatever the dice say", () => {
  // A boss's tile in wild growth, and a blocked tile a player was left on by a redrawn map.
  const boss = { tile: { x: 7, y: 7 }, bossRef: "made-up-boss" };
  const world = drawn({ 7: ".....*****.....", 8: "..===..........", 9: "..===.........." }).map((region) => ({
    ...region,
    maps: region.maps.map((m) => ({ ...m, boss })),
  }));
  const step = (from: Position, direction: Direction) => takeStep(walker(from), direction, { ...rules, world }, () => 0);
  expect(step(at(1, 1, 7, 6), "down")).toMatchObject({ ok: true, encounterRef: null });
  expect(step(at(1, 1, 3, 9), "up")).toMatchObject({ ok: true, encounterRef: null });
});

test("the encounter table belongs to the region stepped into", () => {
  expect(step(walker(at(0, 1, 0, 7)), "left", 0)).toMatchObject({ encounterRef: "region-2-land" });
});

test("a diagonal step cannot slip between two blocked tiles, but can pass one", () => {
  // From tile 7,7: up is a tree and right is rock, left is open, and the tile down and left is deep water.
  const world = drawn({ 6: ".......T.......", 7: "........#......", 8: "......=........" });
  const go = (direction: Direction) => takeStep(walker(at(1, 1, 7, 7)), direction, { ...rules, world }, () => 0.99);
  expect(go("up-right")).toEqual({ ok: false, reason: "corner" });
  expect(go("up-left")).toMatchObject({ ok: true, walker: { position: at(1, 1, 6, 6) } });
  expect(go("down-right")).toMatchObject({ ok: true, walker: { position: at(1, 1, 8, 8) } });
  expect(go("down-left")).toEqual({ ok: false, reason: "blocked" });
});

test("a diagonal step crosses maps and regions only where a straight one could", () => {
  // Over the corner where four maps meet.
  expect(step(walker(at(1, 1, 0, 0)), "up-left")).toMatchObject({ ok: true, walker: { position: at(0, 0, 14, 14) } });
  // Between regions: through the crossing on the middle row, and nowhere else.
  expect(step(walker(at(0, 1, 0, 7)), "up-left")).toMatchObject({ ok: true, walker: { position: at(2, 1, 14, 6, 0) } });
  expect(step(walker(at(0, 0, 0, 14)), "down-left")).toMatchObject({ ok: true, walker: { position: at(2, 1, 14, 0, 0) } });
  expect(step(walker(at(0, 0, 0, 7)), "up-left")).toEqual({ ok: false, reason: "no-crossing" });
  expect(step(walker(at(1, 0, 7, 0, 0)), "up-right")).toEqual({ ok: false, reason: "locked" });
  expect(step(walker(at(0, 0, 14, 0, 0)), "up-right")).toEqual({ ok: false, reason: "locked" });
  expect(step(walker(at(1, 0, 7, 0)), "up-right")).toEqual({ ok: false, reason: "not-made" });
  expect(step(walker(at(0, 1, 0, 7, 0)), "up-left")).toEqual({ ok: false, reason: "edge" });
});
