import { readdirSync, readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { regionSchema, TILE_TYPES, type TileSymbol } from "./index.ts";

const regions = readdirSync("content/regions")
  .filter((name) => name.endsWith(".json"))
  .map((name) => regionSchema.parse(JSON.parse(readFileSync(`content/regions/${name}`, "utf8"))));
const region = (id: string) => regions.find((r) => r.id === id)!;

test("the launch world is two open regions side by side, with a locked one behind the second (#286)", () => {
  expect(regions.map((r) => r.id).sort()).toEqual(["locked-region", "region-1", "region-2"]);
  expect([region("region-1").cell, region("region-1").access.kind]).toEqual([{ x: 1, y: 1 }, "open"]);
  expect([region("region-2").cell, region("region-2").access.kind]).toEqual([{ x: 0, y: 1 }, "open"]);
  expect(region("locked-region").cell).toEqual({ x: 0, y: 0 });
  expect(region("locked-region").access).toMatchObject({ kind: "gated", bossRef: "region-2-boss" });
});

test("the first boss stands on the far map of region 2, close to that map's entrance, and the awakened one in the locked region", () => {
  const withBoss = regions.flatMap((r) => r.maps.filter((m) => m.boss).map((m) => ({ region: r.id, ...m })));
  expect(withBoss.map(({ region: id }) => id).sort()).toEqual(["locked-region", "region-2"]);
  const { region: id, map, boss, entrance } = withBoss.find((one) => one.region === "region-2")!;
  expect([id, map]).toEqual(["region-2", { x: 0, y: 1 }]);
  expect(Math.abs(boss!.tile.x - entrance.x) + Math.abs(boss!.tile.y - entrance.y)).toBeLessThanOrEqual(3);
});

test("every map marks its middle tile, and across every border the two marked tiles face each other (#370)", () => {
  /** Where a tile is on the grid of the whole world. */
  const inWorld = (r: (typeof regions)[number], map: { x: number; y: number }, tile: { x: number; y: number }) => ({
    x: (r.cell.x * 3 + map.x) * 15 + tile.x,
    y: (r.cell.y * 3 + map.y) * 15 + tile.y,
  });
  const side = regions.flatMap((r) => r.maps.flatMap((m) => m.sideEntrances.map((tile) => inWorld(r, m.map, tile))));
  const marked = new Set(side.map(({ x, y }) => `${x},${y}`));
  for (const { entrance } of regions.flatMap((r) => r.maps)) expect(entrance).toEqual({ x: 7, y: 7 });
  // 12 borders inside each region, and 2 between regions, each seen from both maps.
  expect(marked.size).toBe(2 * (3 * 12 + 2));
  const across = ({ x, y }: { x: number; y: number }) => {
    if (x % 15 === 0) return `${x - 1},${y}`;
    if (x % 15 === 14) return `${x + 1},${y}`;
    return y % 15 === 0 ? `${x},${y - 1}` : `${x},${y + 1}`;
  };
  expect(side.filter((tile) => !marked.has(across(tile)))).toEqual([]);
});

test("the launch world is an island: the sea or a cliff on every side that leads nowhere", () => {
  const edge = (id: string, side: "top" | "bottom" | "left" | "right") =>
    region(id).maps
      .filter(({ map }) => ({ top: map.y === 0, bottom: map.y === 2, left: map.x === 0, right: map.x === 2 })[side])
      .flatMap(({ tiles }) => ({
        top: [...tiles[0]],
        bottom: [...tiles[14]],
        left: tiles.map((row) => row[0]),
        right: tiles.map((row) => row[14]),
      })[side]);
  const shut = [
    ...(["top", "bottom", "right"] as const).map((side) => edge("region-1", side)),
    ...(["bottom", "left"] as const).map((side) => edge("region-2", side)),
    ...(["top", "left", "right"] as const).map((side) => edge("locked-region", side)),
  ].flat();
  expect(shut).toHaveLength(8 * 45);
  expect(shut.filter((tile) => TILE_TYPES[tile as TileSymbol].walk)).toEqual([]);
});

test("there is water to walk in at Wakeshore, and none in the volcano (#464)", () => {
  const shallow = (id: string) => region(id).maps.flatMap((m) => [...m.tiles.join("")]).filter((tile) => tile === "~").length;
  expect(shallow("region-1")).toBeGreaterThan(0);
  expect([shallow("region-2"), shallow("locked-region")]).toEqual([0, 0]);
});

/** Every piece of safe path in a region: tiles that touch, over a corner too, because a player can step that way. */
function pathPieces(id: string) {
  const left = new Map(
    region(id).maps.flatMap(({ map, tiles }) =>
      tiles.flatMap((row, y) =>
        [...row].flatMap((tile, x) => {
          const at = { x: map.x * 15 + x, y: map.y * 15 + y };
          return tile === "+" ? [[`${at.x},${at.y}`, at] as const] : [];
        }),
      ),
    ),
  );
  const pieces: { x: number; y: number }[][] = [];
  for (const [key, first] of left) {
    left.delete(key);
    const piece = [first];
    for (const { x, y } of piece) {
      for (const [near, at] of left) {
        if (Math.abs(at.x - x) > 1 || Math.abs(at.y - y) > 1) continue;
        left.delete(near);
        piece.push(at);
      }
    }
    pieces.push(piece);
  }
  return pieces;
}

test("region 1 has a road with gaps, region 2 only broken pieces, and region 3 no safe path at all (#368)", () => {
  const tiles = (id: string) => pathPieces(id).flat().length;
  expect(tiles("region-1")).toBeGreaterThan(3 * tiles("region-2"));
  expect(region("region-1").maps.filter((m) => !m.tiles.join("").includes("+"))).toEqual([]);
  expect(pathPieces("region-2").length).toBeGreaterThan(0);
  for (const piece of pathPieces("region-2")) expect(piece.length).toBeLessThanOrEqual(3);
  expect(tiles("locked-region")).toBe(0);
});

test("the early maps have the most path: the start map first, then the ones beside it", () => {
  const start = region("region-1").maps.map(({ map, tiles }) => ({
    away: Math.abs(map.x - 1) + Math.abs(map.y - 1),
    path: tiles.join("").split("+").length - 1,
  }));
  const least = (away: number) => Math.min(...start.filter((m) => m.away === away).map((m) => m.path));
  const most = (away: number) => Math.max(...start.filter((m) => m.away === away).map((m) => m.path));
  expect(least(0)).toBeGreaterThan(most(1));
  expect(least(1)).toBeGreaterThan(most(2));
});

test("the road has a gap at every map's edge, so no map is crossed without risk", () => {
  for (const { id, maps } of regions) {
    for (const { map, tiles } of maps) {
      const edge = tiles[0] + tiles[14] + tiles.map((row) => row[0] + row[14]).join("");
      expect([id, map, edge.includes("+")]).toEqual([id, map, false]);
    }
  }
});

test("where a road reaches a map's main entrance, that tile is road too, so the middle of a crossing starts no fight", () => {
  for (const { id, maps } of regions) {
    for (const { map, entrance: { x, y }, tiles } of maps) {
      const touchesRoad = [tiles[y - 1]?.[x], tiles[y + 1]?.[x], tiles[y][x - 1], tiles[y][x + 1]].includes("+");
      if (touchesRoad) expect([id, map, tiles[y][x]]).toEqual([id, map, "+"]);
    }
  }
});
