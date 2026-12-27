import { tileAt, WORLD_SIZE, type Cell, type Position, type Region } from "../packages/contracts/src/index.ts";
import { neighbour, type Direction } from "../packages/game-rules/src/walking.ts";
import { findMap, findRegion, isCrossing, sameCell } from "../packages/game-rules/src/worldMap.ts";

const LAST = WORLD_SIZE.tiles - 1;
/** The four sides of a map: which way leads out there, and the tiles along it. */
const SIDES: { out: Direction; tile: (along: number) => Cell }[] = [
  { out: "up", tile: (x) => ({ x, y: 0 }) },
  { out: "right", tile: (y) => ({ x: LAST, y }) },
  { out: "down", tile: (x) => ({ x, y: LAST }) },
  { out: "left", tile: (y) => ({ x: 0, y }) },
];

/**
 * The part of rule 2 that needs the maps all around (docs/design/world.md section 6.3): one side entrance is marked on
 * each side a player can walk in from, on a tile where they really can, and none anywhere else.
 */
export function sideEntranceProblems(regions: { path: string; data: Region }[]): string[] {
  const world = regions.map(({ data }) => data);
  /** The tile a player would walk in from, or null when nobody can walk in there. */
  const from = (at: Position, out: Direction): Position | null => {
    const next = neighbour(at, out);
    if (!next || !findRegion(world, next.region)) return null;
    if (!sameCell(next.region, at.region) && !isCrossing(at, next)) return null;
    return tileAt(findMap(world, at), at.tile).walk && tileAt(findMap(world, next), next.tile).walk ? next : null;
  };
  return regions.flatMap(({ path, data }) =>
    data.maps.flatMap((map) => {
      const problems: string[] = [];
      const name = `${path}: map ${map.map.x},${map.map.y}`;
      const real = new Set<Cell>();
      for (const { out, tile } of SIDES) {
        const waysIn = Array.from({ length: WORLD_SIZE.tiles }, (_, along) => ({ region: data.cell, map: map.map, tile: tile(along) })).filter(
          (at) => from(at, out),
        );
        if (waysIn.length === 0) continue;
        const marked = map.sideEntrances.filter((cell) => waysIn.some((at) => sameCell(at.tile, cell)));
        for (const cell of marked) real.add(cell);
        if (marked.length === 1) continue;
        const next = from(waysIn[0], out)!;
        const other = regions.find((region) => sameCell(region.data.cell, next.region))!;
        const where = `map ${next.map.x},${next.map.y}${other.path === path ? "" : ` of ${other.path}`}`;
        problems.push(`${name}: it needs one side entrance where a player walks in from ${where}, and has ${marked.length}`);
      }
      const nowhere = map.sideEntrances.filter((cell) => !real.has(cell) && tileAt(map, cell).walk);
      return [
        ...problems,
        ...nowhere.map(({ x, y }) => `${name}: tile ${x},${y} is marked as a side entrance, but nobody can walk in there from another map`),
      ];
    }),
  );
}
