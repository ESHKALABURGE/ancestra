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

test("the one boss stands on the far map of region 2, close to that map's entrance", () => {
  const withBoss = regions.flatMap((r) => r.maps.filter((m) => m.boss).map((m) => ({ region: r.id, ...m })));
  expect(withBoss).toHaveLength(1);
  const [{ region: id, map, boss, entrance }] = withBoss;
  expect([id, map]).toEqual(["region-2", { x: 0, y: 1 }]);
  expect(Math.abs(boss!.tile.x - entrance.x) + Math.abs(boss!.tile.y - entrance.y)).toBeLessThanOrEqual(3);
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
