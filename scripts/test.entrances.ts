import { tileAt, type Region, type WorldMap } from "../packages/contracts/src/index.ts";
import type { ContentFile } from "./content-checker.ts";

const SIDES = [
  { x: 0, y: -1 },
  { x: 1, y: 0 },
  { x: 0, y: 1 },
  { x: -1, y: 0 },
];
/** Tiles along a side, from the middle outwards. */
const OUTWARDS = Array.from({ length: 15 }, (_, i) => i).sort((a, b) => Math.abs(a - 7) - Math.abs(b - 7));

/**
 * Marks the side entrances of regions, in the middle of every side a player can walk in from. Tests use it, and so does
 * the tool that makes a season's world (scripts/season/). A map that names its own is left alone, and so is a broken file.
 */
export function withSideEntrances(files: ContentFile[]): ContentFile[] {
  const read = ({ path, text }: ContentFile): Region | null => {
    try {
      const data = path.startsWith("regions/") ? JSON.parse(text) : null;
      return data?.maps?.every((map: WorldMap) => map.tiles?.length === 15 && map.tiles.every((row) => row.length === 15)) ? data : null;
    } catch {
      return null;
    }
  };
  const regions = files.map(read);
  const maps = regions.flatMap((region) =>
    (region?.maps ?? []).map((map) => ({ map, x: region!.cell.x * 3 + map.map.x, y: region!.cell.y * 3 + map.map.y })),
  );
  for (const { map, x, y } of maps) {
    map.sideEntrances ??= SIDES.flatMap((side) => {
      const next = maps.find((other) => other.x === x + side.x && other.y === y + side.y);
      // Two regions join only on the middle map of the side they share.
      const sameRegion = Math.floor(x / 3) === Math.floor((x + side.x) / 3) && Math.floor(y / 3) === Math.floor((y + side.y) / 3);
      if (!next || (!sameRegion && (side.x ? map.map.y : map.map.x) !== 1)) return [];
      const edge = (towards: number, along: number) => (towards === 0 ? along : towards > 0 ? 14 : 0);
      const pairs = OUTWARDS.map((i) => ({
        here: { x: edge(side.x, i), y: edge(side.y, i) },
        there: { x: edge(-side.x, i), y: edge(-side.y, i) },
      }));
      const open = pairs.find(({ here, there }) => tileAt(map, here)?.walk && tileAt(next.map, there)?.walk);
      return open ? [open.here] : [];
    });
  }
  return files.map((file, i) => (regions[i] ? { ...file, text: JSON.stringify(regions[i]) } : file));
}
