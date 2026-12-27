import { readdirSync, readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { regionSchema } from "./index.ts";

const regions = readdirSync("content/regions")
  .filter((name) => name.endsWith(".json"))
  .map((name) => regionSchema.parse(JSON.parse(readFileSync(`content/regions/${name}`, "utf8"))));
const region = (id: string) => regions.find((r) => r.id === id)!;

test("the launch world is two open regions side by side, with a locked one beside the start (D-66)", () => {
  expect(regions.map((r) => r.id).sort()).toEqual(["locked-region", "region-1", "region-2"]);
  expect([region("region-1").cell, region("region-1").access.kind]).toEqual([{ x: 1, y: 1 }, "open"]);
  expect([region("region-2").cell, region("region-2").access.kind]).toEqual([{ x: 0, y: 1 }, "open"]);
  expect(region("locked-region").cell).toEqual({ x: 2, y: 1 });
  expect(region("locked-region").access).toMatchObject({ kind: "gated", bossRef: "region-2-boss" });
});

test("the one boss stands on the far map of region 2, close to that map's entrance", () => {
  const withBoss = regions.flatMap((r) => r.maps.filter((m) => m.boss).map((m) => ({ region: r.id, ...m })));
  expect(withBoss).toHaveLength(1);
  const [{ region: id, map, boss, entrance }] = withBoss;
  expect([id, map]).toEqual(["region-2", { x: 0, y: 1 }]);
  expect(Math.abs(boss!.tile.x - entrance.x) + Math.abs(boss!.tile.y - entrance.y)).toBeLessThanOrEqual(3);
});
