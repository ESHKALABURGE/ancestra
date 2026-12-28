import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { economySchema, regionSchema, TILE_TYPES, type Position, type TileSymbol } from "../../contracts/src/index.ts";
import { closestOpenMap, mapsAway } from "./travel.ts";
import { DIRECTIONS, takeStep, type Direction } from "./walking.ts";
import { mapKey, START_MAP } from "./worldMap.ts";

const prices = economySchema.parse(JSON.parse(readFileSync("content/economy.json", "utf8"))).energyCosts;
const WALKING = { stepEnergy: prices.walkStep, runAwayEnergy: prices.runAway, quietMovesAfterFight: 0 };
const world = ["region-1", "region-2", "locked-region"].map((id) =>
  regionSchema.parse(JSON.parse(readFileSync(`content/regions/${id}.json`, "utf8"))),
);
const isOpen = (region: (typeof world)[number]) => region.access.kind === "open";
const start = { region: { x: 1, y: 1 }, map: { x: 1, y: 1 } };

test("distance is counted in maps, through the crossing, and never into a locked region", () => {
  const away = mapsAway(start, world, isOpen);
  expect(away.size).toBe(18);
  expect(away.get("1,1/1,1")).toBe(0);
  expect(away.get("1,1/0,0")).toBe(1); // it touches the start map at a corner
  expect(away.get("0,1/0,1")).toBe(4); // the boss map, four maps from the start (D-66)
  // From the top corner the way leads diagonally down over the crossing, and back up.
  expect(mapsAway({ region: { x: 1, y: 1 }, map: { x: 0, y: 0 } }, world, isOpen).get("0,1/2,0")).toBe(2);
});

test("a player in a region that locks is sent straight over the border to the closest open map", () => {
  const locked = world.find((region) => !isOpen(region))!;
  // Region 3 is above region 2, and they join in the middle.
  for (const { map } of locked.maps) {
    const to = closestOpenMap({ region: locked.cell, map }, world, isOpen);
    expect(mapKey(to)).toBe("0,1/1,0");
  }
  // Between two regions equally far away, the easier one.
  const middle = { region: { x: 1, y: 1 }, map: { x: 1, y: 1 } };
  const between = [
    { ...locked, id: "easy", cell: { x: 2, y: 1 } },
    { ...locked, id: "hard", cell: { x: 0, y: 1 } },
    { ...locked, cell: middle.region },
  ];
  expect(closestOpenMap(middle, between, (region) => region.id !== locked.id).region).toEqual({ x: 2, y: 1 });
  expect(closestOpenMap(middle, [between[1], between[0], between[2]], (region) => region.id !== locked.id).region).toEqual({ x: 0, y: 1 });
  // Cut off from everything open: back to where everyone starts.
  expect(closestOpenMap(middle, [between[2]], isOpen)).toEqual(START_MAP);
});

test("with the economy file's prices, travelling is cheaper than walking from every tile to every map", () => {
  // Moves needed to walk from any tile to `goal`, found by spreading out from it one step at a time.
  const movesTo = (goal: Position) => {
    const key = (p: Position) => `${mapKey(p)}/${p.tile.x},${p.tile.y}`;
    const moves = new Map([[key(goal), 0]]);
    const queue = [goal];
    for (const position of queue) {
      for (const direction of DIRECTIONS) {
        const walker = { position, energy: 1, quietMovesLeft: 1 };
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
        if (distance * prices.fastTravelPerMap >= moves * prices.walkStep) throw new Error(`Walking wins from ${from}`);
      }
    }
  }
  // From every tile a player can stand on in the open regions, to the other 17 maps.
  const canStand = world.filter(isOpen).flatMap((r) => r.maps.flatMap((m) => [...m.tiles.join("")])).filter((c) => TILE_TYPES[c as TileSymbol].walk);
  expect(checked).toBe(canStand.length * 17);
});

test("on the real maps, a diagonal step only goes where two straight steps could", () => {
  const twoSteps: Partial<Record<Direction, [Direction, Direction]>> = {
    "up-left": ["up", "left"],
    "up-right": ["up", "right"],
    "down-left": ["down", "left"],
    "down-right": ["down", "right"],
  };
  // The locked region counts as open here, so that its nine maps are checked too.
  const from = (position: Position, direction: Direction): Position | null => {
    const step = takeStep({ position, energy: 1, quietMovesLeft: 1 }, direction, { world, isOpen: () => true, settings: WALKING }, () => 1);
    return step.ok ? step.walker.position : null;
  };
  let allowed = 0;
  let refused = 0;
  for (const region of world) {
    for (const { map, tiles } of region.maps) {
      tiles.forEach((row, y) =>
        [...row].forEach((symbol, x) => {
          if (!TILE_TYPES[symbol as TileSymbol].walk) return;
          const position = { region: region.cell, map, tile: { x, y } };
          for (const [diagonal, [a, b]] of Object.entries(twoSteps) as [Direction, [Direction, Direction]][]) {
            const straight = [[a, b], [b, a]].map(([first, second]) => {
              const middle = from(position, first);
              return middle && from(middle, second);
            });
            const reached = from(position, diagonal);
            expect(reached).toEqual(straight.find((end) => end !== null) ?? null);
            if (reached) allowed += 1;
            else refused += 1;
          }
        }),
      );
    }
  }
  expect(allowed).toBeGreaterThan(0);
  expect(refused).toBeGreaterThan(0);
});
