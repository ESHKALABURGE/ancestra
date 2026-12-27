import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { regionSchema, type Position } from "../../contracts/src/index.ts";
import { neighbour, takeStep, type Direction, type Walker, type WorldRules } from "./walking.ts";

const rules: WorldRules = {
  world: ["region-1", "region-2", "locked-region"].map((id) =>
    regionSchema.parse(JSON.parse(readFileSync(`content/regions/${id}.json`, "utf8"))),
  ),
  isOpen: (region) => region.access.kind === "open",
  settings: { movesPerEnergy: 5 },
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
  ...more,
});
const step = (from: Walker, direction: Direction) => takeStep(from, direction, rules);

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
  expect(step(walker(at(2, 1, 14, 7)), "right")).toEqual({ ok: false, reason: "locked" });
  expect(step(walker(at(1, 0, 7, 0)), "up")).toEqual({ ok: false, reason: "not-made" });
  expect(step(walker(at(0, 1, 0, 7, 0)), "left")).toEqual({ ok: false, reason: "edge" });
});
