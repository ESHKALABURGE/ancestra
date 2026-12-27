import type { Cell, Position, Region, WorldMap } from "../../contracts/src/index.ts";

/** Which map, without saying where on it. */
export type MapPlace = Pick<Position, "region" | "map">;

export const sameCell = (a: Cell, b: Cell) => a.x === b.x && a.y === b.y;

/** How a map is written in a player's list of visited maps. */
export const mapKey = ({ region, map }: MapPlace) => `${region.x},${region.y}/${map.x},${map.y}`;

export const findRegion = (world: Region[], cell: Cell) => world.find((region) => sameCell(region.cell, cell));

export function findMap(world: Region[], place: MapPlace): WorldMap {
  const map = findRegion(world, place.region)?.maps.find((m) => sameCell(m.map, place.map));
  if (!map) throw new Error(`There is no map at ${mapKey(place)}`);
  return map;
}
