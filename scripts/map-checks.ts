import { TILE_TYPES, tileAt, WORLD_SIZE, type Cell, type Position, type Region, type WorldMap } from "../packages/contracts/src/index.ts";
import { DIRECTIONS, takeStep } from "../packages/game-rules/src/walking.ts";
import { findMap, findRegion, mapKey, sameCell, START_MAP } from "../packages/game-rules/src/worldMap.ts";

/** The rules every map obeys (docs/design/world.md section 6.3), told in plain words. */

const LAST = WORLD_SIZE.tiles - 1;
const MIDDLE = Math.floor(WORLD_SIZE.maps / 2);
const range = (length: number) => Array.from({ length }, (_, i) => i);
const canWalk = (map: WorldMap, cell: Cell) => tileAt(map, cell).walk;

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

  const key = ({ x, y }: Cell) => y * WORLD_SIZE.tiles + x;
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

/** Rule 4: wherever a player can cross to another map, the two edges match, with at least one way through. */
export function crossingProblems(regions: { path: string; data: Region }[]): string[] {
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
      const where = from.region === to.region ? mapName(to.map) : `${mapName(to.map)} of ${to.path}`;
      const pairs = range(WORLD_SIZE.tiles).map((i) =>
        side.x ? { here: { x: LAST, y: i }, there: { x: 0, y: i } } : { here: { x: i, y: LAST }, there: { x: i, y: 0 } },
      );
      const wrong = pairs.filter(({ here, there }) => canWalk(from.map, here) !== canWalk(to.map, there));
      if (wrong.length === 0 && !pairs.some(({ here }) => canWalk(from.map, here))) {
        return [`${from.path}: ${mapName(from.map)}: there is no way through to ${where}`];
      }
      return wrong.map(
        ({ here, there }) =>
          `${from.path}: ${mapName(from.map)}: ${tileName(here)} and ${tileName(there)} of ${where} meet, but only one of them can be walked on`,
      );
    }),
  );
}

/**
 * Rule 5: nobody can walk from the start to another region without a single step that could start a fight. It takes
 * real steps with the dice always at 0, so every step that can start a fight does, and only follows the others.
 */
export function safePathProblems(regions: { path: string; data: Region }[]): string[] {
  const world = regions.map(({ data }) => data);
  if (!findRegion(world, START_MAP.region)) return [];
  const pathOf = ({ region }: Position) => regions.find(({ data }) => sameCell(data.cell, region))!.path;
  const rules = { world, isOpen: () => true, settings: { movesPerEnergy: 1, quietMovesAfterFight: 0, runAwayMoves: 1 } };

  const key = (at: Position) => `${mapKey(at)}/${at.tile.x},${at.tile.y}`;
  const start: Position = { ...START_MAP, tile: findMap(world, START_MAP).entrance };
  const reached = new Set([key(start)]);
  const queue = [start];
  const problems = new Map<string, string>();
  for (const at of queue) {
    for (const direction of DIRECTIONS) {
      const step = takeStep({ position: at, energy: 0, movesLeft: 1, quietMovesLeft: 0 }, direction, rules, () => 0);
      if (!step.ok) continue;
      const next = step.walker.position;
      if (!sameCell(next.region, at.region)) {
        const to = pathOf(next);
        const place = `map ${at.map.x},${at.map.y}: ${tileName(at.tile)}`;
        if (!problems.has(to)) problems.set(to, `${pathOf(at)}: ${place} leads into ${to}, and can be reached from the start with no risk of a fight`);
      } else if (step.encounterRef === null && !reached.has(key(next))) {
        reached.add(key(next));
        queue.push(next);
      }
    }
  }
  return [...problems.values()];
}
