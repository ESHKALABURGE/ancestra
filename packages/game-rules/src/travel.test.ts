import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { TRAVEL_ENERGY_PER_MAP, WALKING } from "../../../convex/standIns.ts";
import { regionSchema, TILE_TYPES, type Position, type TileSymbol } from "../../contracts/src/index.ts";
import { mapsAway } from "./travel.ts";
import { takeStep, type Direction } from "./walking.ts";
import { mapKey } from "./worldMap.ts";

const world = ["region-1", "region-2", "locked-region"].map((id) =>
  regionSchema.parse(JSON.parse(readFileSync(`content/regions/${id}.json`, "utf8"))),
);
const isOpen = (region: (typeof world)[number]) => region.access.kind === "open";
const start = { region: { x: 1, y: 1 }, map: { x: 1, y: 1 } };

test("distance is counted in maps, through the crossing, and never into a locked region", () => {
  const away = mapsAway(start, world, isOpen);
  expect(away.size).toBe(18);
  expect(away.get("1,1/1,1")).toBe(0);
  expect(away.get("1,1/0,0")).toBe(2);
  expect(away.get("0,1/0,1")).toBe(4); // the boss map, four maps from the start (D-66)
  // From the top corner the way leads down to the crossing and back up.
  expect(mapsAway({ region: { x: 1, y: 1 }, map: { x: 0, y: 0 } }, world, isOpen).get("0,1/2,0")).toBe(3);
});

test("with the stand-in amounts, travelling is cheaper than walking from every tile to every map", () => {
  // Moves needed to walk from any tile to `goal`, found by spreading out from it one step at a time.
  const movesTo = (goal: Position) => {
    const key = (p: Position) => `${mapKey(p)}/${p.tile.x},${p.tile.y}`;
    const moves = new Map([[key(goal), 0]]);
    const queue = [goal];
    for (const position of queue) {
      for (const direction of ["up", "down", "left", "right"] as Direction[]) {
        const walker = { position, energy: 1, movesLeft: 1, quietMovesLeft: 1 };
        const step = takeStep(walker, direction, { world, isOpen, settings: WALKING }, () => 1);
        if (!step.ok || moves.has(key(step.walker.position))) continue;
        moves.set(key(step.walker.position), moves.get(key(position))! + 1);
        queue.push(step.walker.position);
      }
    }
    return moves;
  };
  let checked = 0;
  for (const region of world.filter(isOpen)) {
    for (const { map, entrance } of region.maps) {
      const away = mapsAway({ region: region.cell, map }, world, isOpen);
      for (const [from, moves] of movesTo({ region: region.cell, map, tile: entrance })) {
        const distance = away.get(from.split("/").slice(0, 2).join("/"))!;
        if (distance === 0) continue;
        checked += 1;
        if (distance * TRAVEL_ENERGY_PER_MAP * WALKING.movesPerEnergy >= moves) throw new Error(`Walking wins from ${from}`);
      }
    }
  }
  // From every tile a player can stand on in the open regions, to the other 17 maps.
  const canStand = world.filter(isOpen).flatMap((r) => r.maps.flatMap((m) => [...m.tiles.join("")])).filter((c) => TILE_TYPES[c as TileSymbol].walk);
  expect(checked).toBe(canStand.length * 17);
});
