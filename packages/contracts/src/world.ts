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
 * One map. Every tile can be walked on and can start a fight, except the entrance and a boss's tile
 * (#35, pull request 208), so those two are all a map has to say.
 */
export const worldMapSchema = z.object({
  map: mapCell,
  entrance: tileCell,
  boss: z.object({ tile: tileCell, bossRef: z.string().min(1) }).optional(),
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
