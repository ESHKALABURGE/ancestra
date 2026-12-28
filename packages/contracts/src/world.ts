import { z } from "zod";

/**
 * The world is three grids, one inside the other (D-77):
 * a grid of regions, each a grid of maps, each a grid of tiles.
 * Every size is a setting here, so a bigger world changes no saved data.
 */
export const WORLD_SIZE = { regions: 3, maps: 3, tiles: 15 } as const;

const cell = (size: number) =>
  z.object({ x: z.number().int().min(0).max(size - 1), y: z.number().int().min(0).max(size - 1) });

export const regionCell = cell(WORLD_SIZE.regions);
export const mapCell = cell(WORLD_SIZE.maps);
export const tileCell = cell(WORLD_SIZE.tiles);

/** A full address: which region, which map inside it, which tile on that map. x goes right, y goes down. */
export const positionSchema = z.object({ region: regionCell, map: mapCell, tile: tileCell });
export type Cell = { x: number; y: number };
export type Position = z.infer<typeof positionSchema>;

/**
 * Every tile type, by the character that draws it in a map file. This is the one list of what each type does
 * (docs/design/world.md section 6). `creatures` says which of the region's encounter tables a tile uses, or null for
 * none, and `encounterChance` is the chance, from 0 to 1, that one step onto it starts a fight.
 */
export const TILE_TYPES = {
  ".": { label: "Open ground", walk: true, creatures: "land", encounterChance: 0.1 },
  // Kristian asked for more fights here, not yet how many more. 0.2 is a starting number.
  "*": { label: "Wild growth", walk: true, creatures: "land", encounterChance: 0.2 },
  "~": { label: "Shallow water", walk: true, creatures: "shallow-water", encounterChance: 0.1 },
  "+": { label: "Safe path", walk: true, creatures: null, encounterChance: 0 },
  "=": { label: "Deep water", walk: false },
  "#": { label: "Rock", walk: false },
  T: { label: "Trees", walk: false },
} as const satisfies Record<string, { label: string } & ({ walk: true; creatures: string | null; encounterChance: number } | { walk: false })>;
export type TileSymbol = keyof typeof TILE_TYPES;
export type TileType = (typeof TILE_TYPES)[TileSymbol];

const isTileSymbol = (character: string): character is TileSymbol => Object.hasOwn(TILE_TYPES, character);

/** One row of a map: a character for each tile, from left to right. */
const tileRow = z
  .string()
  .length(WORLD_SIZE.tiles)
  .refine((row) => [...row].every(isTileSymbol), { message: `Use only these tiles: ${Object.keys(TILE_TYPES).join(" ")}` });

/**
 * Something to see on a map, such as an arch or a lantern (#520). The screens draw it and the game does nothing with it.
 * The kinds are Jasper's, in apps/web/src/screens/worldLandmarks/types.ts.
 */
export const landmarkSchema = tileCell.extend({
  kind: z.string().regex(/^[a-z_]+$/),
  /** A few words about it, for a screen reader. */
  label: z.string().min(1).optional(),
});
export type Landmark = z.infer<typeof landmarkSchema>;

/** One map: what every tile is, its entrances, and the boss if it has one. */
export const worldMapSchema = z.object({
  map: mapCell,
  /** The main entrance. */
  entrance: tileCell,
  /** One more on each side where a player can walk in from the next map (docs/design/world.md section 1.1). */
  sideEntrances: z.array(tileCell).default([]),
  boss: z.object({ tile: tileCell, bossRef: z.string().min(1) }).optional(),
  /** Left out for a map whose landmarks the screens place themselves, as they do for the practice world. */
  landmarks: z.array(landmarkSchema).optional(),
  /** The rows from top to bottom, so a map file looks like the map. */
  tiles: z.array(tileRow).length(WORLD_SIZE.tiles),
});

/** One file in content/regions/. */
export const regionSchema = z
  .object({
    id: z.string().regex(/^[a-z0-9-]+$/),
    label: z.string().min(1),
    cell: regionCell,
    /** Open from the start, or locked behind a boss win plus a total level named in the economy file (D-66). */
    access: z.discriminatedUnion("kind", [
      z.object({ kind: z.literal("open") }),
      z.object({ kind: z.literal("gated"), bossRef: z.string().min(1), unlockId: z.string().min(1) }),
    ]),
    /** One class made stronger or weaker here (D-76). Left out when the region is plain. */
    modifier: z.object({ classId: z.string().min(1), damagePercent: z.number() }).optional(),
    maps: z.array(worldMapSchema).length(WORLD_SIZE.maps ** 2),
  })
  .refine((r) => new Set(r.maps.map((m) => `${m.map.x},${m.map.y}`)).size === r.maps.length, {
    message: "Two maps share the same place in the region",
  });
export type WorldMap = z.infer<typeof worldMapSchema>;
export type Region = z.infer<typeof regionSchema>;

/** What one tile of a map is. */
export const tileAt = (map: Pick<WorldMap, "tiles">, { x, y }: Cell): TileType => TILE_TYPES[map.tiles[y][x] as TileSymbol];
