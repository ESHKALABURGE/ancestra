import { expect, test } from "vitest";
import type { Position } from "../../contracts/src/index.ts";
import { takeStep, type Direction, type Walker } from "./walking.ts";

const settings = { movesPerEnergy: 5 };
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
const step = (from: Walker, direction: Direction) => takeStep(from, direction, settings);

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

test("the edge of the map stops you and costs nothing", () => {
  expect(step(walker(at(1, 1, 0, 7)), "left")).toEqual({ ok: false, reason: "edge" });
  expect(step(walker(at(1, 1, 14, 14)), "down")).toEqual({ ok: false, reason: "edge" });
});
