import { TILE_TYPES, tileAt, WORLD_SIZE, type Cell, type Region, type WorldMap } from "../packages/contracts/src/index.ts";

/** The rules every map obeys (docs/design/world.md section 6.3), told in plain words. */

const LAST = WORLD_SIZE.tiles - 1;
const MIDDLE = Math.floor(WORLD_SIZE.maps / 2);
const range = (length: number) => Array.from({ length }, (_, i) => i);
const canWalk = (map: WorldMap, cell: Cell) => tileAt(map, cell).walk;

/** One number for each tile of a map. */
const key = ({ x, y }: Cell) => y * WORLD_SIZE.tiles + x;

/** Places are counted from 0, the same as in the file, so they can be found there. */
const mapName = ({ map }: WorldMap) => `map ${map.x},${map.y}`;
const tileName = ({ x, y }: Cell) => `tile ${x},${y}`;

/**
 * Rule 1: 15 rows of 15 known tiles. It reads the file before its shape is checked, because the shape only says
 * which row is wrong. An empty list means there is nothing to say about the tiles.
 */
export function drawingProblems(data: unknown): string[] {
  const maps = (data as { maps?: unknown } | null)?.maps;
  if (!Array.isArray(maps)) return [];
  return maps.flatMap((map) => {
    const { map: place, tiles } = (map ?? {}) as { map?: Partial<Cell>; tiles?: unknown };
    const name = `map ${place?.x},${place?.y}`;
    const size = WORLD_SIZE.tiles;
    if (!Array.isArray(tiles)) return [`${name}: its tiles are missing`];
    if (tiles.length !== size) return [`${name}: it has ${tiles.length} rows of tiles, and needs ${size}`];
    return tiles.flatMap((row: unknown, y) => {
      const characters = typeof row === "string" ? [...row] : [];
      if (characters.length !== size) return [`${name}: row ${y} has ${characters.length} tiles, and needs ${size}`];
      return characters.flatMap((character, x) =>
        Object.hasOwn(TILE_TYPES, character) ? [] : [`${name}: ${tileName({ x, y })} is "${character}", which is not a tile type`],
      );
    });
  });
}

/** Rules 2 and 3: you can stand on every entrance and the boss's tile, and walk from the main entrance to everywhere else. */
export function mapProblems(map: WorldMap): string[] {
  const problems: string[] = [];
  const mustStand = (what: string, cell: Cell) => {
    const { walk, label } = tileAt(map, cell);
    if (!walk) problems.push(`${mapName(map)}: ${what} is on ${tileName(cell)}, which is ${label.toLowerCase()} and cannot be walked on`);
  };
  mustStand("the entrance", map.entrance);
  for (const cell of map.sideEntrances) mustStand("a side entrance", cell);
  if (map.boss) mustStand("the boss", map.boss.tile);
  if (!canWalk(map, map.entrance)) return problems;

  const reached = new Set([key(map.entrance)]);
  const queue: Cell[] = [map.entrance];
  for (const { x, y } of queue) {
    for (const next of [{ x, y: y - 1 }, { x, y: y + 1 }, { x: x - 1, y }, { x: x + 1, y }]) {
      if (next.x < 0 || next.y < 0 || next.x > LAST || next.y > LAST) continue;
      if (reached.has(key(next)) || !canWalk(map, next)) continue;
      reached.add(key(next));
      queue.push(next);
    }
  }
  for (const y of range(WORLD_SIZE.tiles)) {
    for (const x of range(WORLD_SIZE.tiles)) {
      if (canWalk(map, { x, y }) && !reached.has(key({ x, y }))) {
        problems.push(`${mapName(map)}: ${tileName({ x, y })} cannot be reached from the entrance`);
      }
    }
  }
  return problems;
}

interface Place {
  path: string;
  region: string;
  map: WorldMap;
}
/** Two maps a player can cross between, and the tiles that meet there. */
interface Border {
  from: Place;
  to: Place;
  pairs: { here: Cell; there: Cell }[];
}

function borders(regions: { path: string; data: Region }[]): Border[] {
  const places = new Map(
    regions.flatMap(({ path, data }) =>
      data.maps.map((map) => {
        const at = { x: data.cell.x * WORLD_SIZE.maps + map.map.x, y: data.cell.y * WORLD_SIZE.maps + map.map.y };
        return [`${at.x},${at.y}`, { path, region: data.id, map, at }] as const;
      }),
    ),
  );
  return [...places.values()].flatMap((from) =>
    // Looking right and down is enough: the other two sides are the same borders seen from the other map.
    ([{ x: 1, y: 0 }, { x: 0, y: 1 }] as const).flatMap((side) => {
      const to = places.get(`${from.at.x + side.x},${from.at.y + side.y}`);
      if (!to) return [];
      // Two regions join only in the middle of the side they share (section 1.1).
      if (from.region !== to.region && (side.x ? from.map.map.y : from.map.map.x) !== MIDDLE) return [];
      const pairs = range(WORLD_SIZE.tiles).map((i) =>
        side.x ? { here: { x: LAST, y: i }, there: { x: 0, y: i } } : { here: { x: i, y: LAST }, there: { x: i, y: 0 } },
      );
      return [{ from, to, pairs }];
    }),
  );
}

/** How to name a map when the problem is told about another one. */
const nameFrom = (from: Place, to: Place) => (from.region === to.region ? mapName(to.map) : `${mapName(to.map)} of ${to.path}`);

/** Rule 2: one side entrance is marked on each side a player can walk in from, on a tile where they really can. */
function sideEntranceProblems(regions: { path: string; data: Region }[], joins: Border[]): string[] {
  const problems: string[] = [];
  /** The side entrances of each map that a player can really walk in on. */
  const real = new Map<WorldMap, Set<number>>();
  const lookAt = (place: Place, next: Place, waysIn: Cell[]) => {
    const ways = new Set(waysIn.map(key));
    const marked = place.map.sideEntrances.map(key).filter((tile) => ways.has(tile));
    real.set(place.map, new Set([...(real.get(place.map) ?? []), ...marked]));
    if (ways.size === 0 || marked.length === 1) return;
    problems.push(
      `${place.path}: ${mapName(place.map)}: it needs one side entrance where a player walks in from ${nameFrom(place, next)}, and has ${marked.length}`,
    );
  };
  for (const { from, to, pairs } of joins) {
    const open = pairs.filter(({ here, there }) => canWalk(from.map, here) && canWalk(to.map, there));
    lookAt(from, to, open.map(({ here }) => here));
    lookAt(to, from, open.map(({ there }) => there));
  }
  for (const { path, data } of regions) {
    for (const map of data.maps) {
      for (const cell of map.sideEntrances) {
        if (real.get(map)?.has(key(cell)) || !canWalk(map, cell)) continue;
        problems.push(`${path}: ${mapName(map)}: ${tileName(cell)} is marked as a side entrance, but nobody can walk in there from another map`);
      }
    }
  }
  return problems;
}

/**
 * Rule 4: wherever a player can cross to another map, the two edges match, with at least one way through. Then the
 * part of rule 2 that needs the maps on both sides: the side entrances.
 */
export function crossingProblems(regions: { path: string; data: Region }[]): string[] {
  const joins = borders(regions);
  const edges = joins.flatMap(({ from, to, pairs }) => {
    const where = nameFrom(from, to);
    const wrong = pairs.filter(({ here, there }) => canWalk(from.map, here) !== canWalk(to.map, there));
    if (wrong.length === 0 && !pairs.some(({ here }) => canWalk(from.map, here))) {
      return [`${from.path}: ${mapName(from.map)}: there is no way through to ${where}`];
    }
    return wrong.map(
      ({ here, there }) =>
        `${from.path}: ${mapName(from.map)}: ${tileName(here)} and ${tileName(there)} of ${where} meet, but only one of them can be walked on`,
    );
  });
  return [...edges, ...sideEntranceProblems(regions, joins)];
}
