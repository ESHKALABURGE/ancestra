import { WORLD_SIZE, type Region } from "../../contracts/src/index.ts";
import { findRegion, isCrossing, mapKey, sameCell, type MapPlace } from "./worldMap.ts";

const SIDES = [
  { x: 0, y: -1 },
  { x: 0, y: 1 },
  { x: -1, y: 0 },
  { x: 1, y: 0 },
];

/** The maps you can walk to directly from this one. */
function nextMaps(from: MapPlace, world: Region[], isOpen: (region: Region) => boolean): MapPlace[] {
  const { maps } = WORLD_SIZE;
  return SIDES.flatMap((side) => {
    const x = from.region.x * maps + from.map.x + side.x;
    const y = from.region.y * maps + from.map.y + side.y;
    if (x < 0 || y < 0) return [];
    const to = { region: { x: Math.floor(x / maps), y: Math.floor(y / maps) }, map: { x: x % maps, y: y % maps } };
    if (sameCell(to.region, from.region)) return [to];
    const region = findRegion(world, to.region);
    return region && isOpen(region) && isCrossing(from, to) ? [to] : [];
  });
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
