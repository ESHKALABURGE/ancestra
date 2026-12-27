import { tileAt, type Cell, type Region, type WorldMap } from "../packages/contracts/src/index.ts";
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
 * For tests only: marks the side entrances of made-up regions, in the middle of every side a player can walk in from,
 * so a test about something else does not have to. A map that names its own is left alone, and so is a broken file.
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
  const places = new Map(
    regions.flatMap((region) =>
      (region?.maps ?? []).map((map) => [`${region!.cell.x * 3 + map.map.x},${region!.cell.y * 3 + map.map.y}`, { region: region!, map }] as const),
    ),
  );
  for (const [place, { region, map }] of places) {
    const [x, y] = place.split(",").map(Number);
    map.sideEntrances ??= SIDES.flatMap((side) => {
      const next = places.get(`${x + side.x},${y + side.y}`);
      if (!next || (next.region !== region && (side.x ? map.map.y : map.map.x) !== 1)) return [];
      const edge = (towards: number, along: number) => (towards === 0 ? along : towards > 0 ? 14 : 0);
      const pairs = OUTWARDS.map((i) => ({
        here: { x: edge(side.x, i), y: edge(side.y, i) } satisfies Cell,
        there: { x: edge(-side.x, i), y: edge(-side.y, i) } satisfies Cell,
      }));
      const open = pairs.find(({ here, there }) => tileAt(map, here)?.walk && tileAt(next.map, there)?.walk);
      return open ? [open.here] : [];
    });
  }
  return files.map((file, i) => (regions[i] ? { ...file, text: JSON.stringify(regions[i]) } : file));
}
