import { WORLD_SIZE, type Cell, type Position, type Region, type WorldMap } from "../../contracts/src/index.ts";

/** Which map, without saying where on it. */
export type MapPlace = Pick<Position, "region" | "map">;

/** Where everyone starts: the middle map of the middle region (D-66). */
export const START_MAP: MapPlace = { region: { x: 1, y: 1 }, map: { x: 1, y: 1 } };

export const sameCell = (a: Cell, b: Cell) => a.x === b.x && a.y === b.y;

/** How a map is written in a player's list of visited maps. */
export const mapKey = ({ region, map }: MapPlace) => `${region.x},${region.y}/${map.x},${map.y}`;

export const findRegion = (world: Region[], cell: Cell) => world.find((region) => sameCell(region.cell, cell));

export function findMap(world: Region[], place: MapPlace): WorldMap {
  const map = findRegion(world, place.region)?.maps.find((m) => sameCell(m.map, place.map));
  if (!map) throw new Error(`There is no map at ${mapKey(place)}`);
  return map;
}

/** Every tile a map marks as an entrance, the main one first (docs/design/world.md section 1.1). */
export const entrancesOf = ({ entrance, sideEntrances }: Pick<WorldMap, "entrance" | "sideEntrances">): Cell[] => [entrance, ...sideEntrances];

/** Two regions join in one place only: the middle map of the side they share (D-66). */
export function isCrossing(from: MapPlace, to: MapPlace): boolean {
  const middle = Math.floor(WORLD_SIZE.maps / 2);
  return from.region.y === to.region.y ? to.map.y === middle : to.map.x === middle;
}

/**
 * The name of the encounter table for one kind of creatures in one region: "region-1-land", for example.
 * The tables themselves are Justin's, in content/encounters/ (docs/design/world.md section 6.2).
 */
export const encounterTableId = (region: Pick<Region, "id">, creatures: string) => `${region.id}-${creatures}`;
