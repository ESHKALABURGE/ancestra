import { WORLD_SIZE, type Cell, type Region } from "../../contracts/src/index.ts";
import { findRegion, isCrossing, mapKey, sameCell, START_MAP, type MapPlace } from "./worldMap.ts";

const UP_AND_DOWN = [
  { x: 0, y: -1 },
  { x: 0, y: 1 },
];
const LEFT_AND_RIGHT = [
  { x: -1, y: 0 },
  { x: 1, y: 0 },
];

/** The maps that share one of these sides with this one, where you can cross. */
function mapsBeside(from: MapPlace, sides: Cell[], world: Region[], isOpen: (region: Region) => boolean): MapPlace[] {
  const { maps } = WORLD_SIZE;
  return sides.flatMap((side) => {
    const x = from.region.x * maps + from.map.x + side.x;
    const y = from.region.y * maps + from.map.y + side.y;
    if (x < 0 || y < 0) return [];
    const to = { region: { x: Math.floor(x / maps), y: Math.floor(y / maps) }, map: { x: x % maps, y: y % maps } };
    if (sameCell(to.region, from.region)) return [to];
    const region = findRegion(world, to.region);
    return region && isOpen(region) && isCrossing(from, to) ? [to] : [];
  });
}

/** The maps one step can lead to, a diagonal step over a corner included. */
function nextMaps(from: MapPlace, world: Region[], isOpen: (region: Region) => boolean): MapPlace[] {
  const beside = (place: MapPlace, sides: Cell[]) => mapsBeside(place, sides, world, isOpen);
  const vertical = beside(from, UP_AND_DOWN);
  const horizontal = beside(from, LEFT_AND_RIGHT);
  const corners = [
    ...vertical.flatMap((place) => beside(place, LEFT_AND_RIGHT)),
    ...horizontal.flatMap((place) => beside(place, UP_AND_DOWN)),
  ];
  return [...vertical, ...horizontal, ...corners];
}

/** How many maps away every reachable map is, by the shortest way along open borders. Keyed by mapKey. */
export function mapsAway(from: MapPlace, world: Region[], isOpen: (region: Region) => boolean): Map<string, number> {
  const away = new Map([[mapKey(from), 0]]);
  const queue = [from];
  for (const place of queue) {
    for (const next of nextMaps(place, world, isOpen)) {
      if (away.has(mapKey(next))) continue;
      away.set(mapKey(next), away.get(mapKey(place))! + 1);
      queue.push(next);
    }
  }
  return away;
}

/**
 * The closest map a player is still allowed on, for one standing in a region that has locked (D-68). The world lists
 * its regions from easy to hard, so of two maps equally close the one in the easier region is used, and in one region
 * the one straight ahead before one around a corner. A player cut off from every open region goes back to the start.
 */
export function closestOpenMap(from: MapPlace, world: Region[], isOpen: (region: Region) => boolean): MapPlace {
  const away = mapsAway(from, world, isOpen);
  // `mapsAway` finds the maps straight ahead first.
  const found = [...away.keys()];
  const open = world.filter(isOpen).flatMap((region, ease) =>
    region.maps.map(({ map }) => {
      const place = { region: region.cell, map };
      const key = mapKey(place);
      return { place, order: [away.get(key) ?? Infinity, ease, found.indexOf(key)] };
    }),
  );
  const [closest] = open
    .filter(({ order: [distance] }) => distance < Infinity)
    .sort((a, b) => a.order[0] - b.order[0] || a.order[1] - b.order[1] || a.order[2] - b.order[2]);
  return closest?.place ?? START_MAP;
}
