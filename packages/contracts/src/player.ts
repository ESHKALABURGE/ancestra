import { z } from "zod";
import { positionSchema } from "./world.ts";

/** One saved player. */
export const playerSchema = z.object({
  displayName: z.string().min(1).max(24),
  /** When this player's day ends, and where they live (D-78). Chosen once. */
  resetTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  timeZone: z.string().min(1),
  /** The player's own day that `energy` belongs to, as YYYY-MM-DD. */
  day: z.iso.date(),
  /** Can be below zero: that is energy owed (D-68). A new day clears what is left but not what is owed. */
  energy: z.number(),
  /** Not used any more (#372). It marks a player saved before the energy scale changed (convex/energyScale.ts). */
  movesLeft: z.number().optional(),
  /** The part of `energy` that is from the day before, and ends at the next reset. Missing means none. */
  energyEndsToday: z.number().optional(),
  /** Moves left before a fight can start again. */
  quietMovesLeft: z.number().int().min(0),
  position: positionSchema,
  /** Maps already visited, for fast travel (D-69). Written as "regionX,regionY/mapX,mapY". */
  visitedMaps: z.array(z.string()),
  bossesBeaten: z.array(z.string()),
  /**
   * Regions closed to this player for a while, because they removed a task that locked the one they stood in, and the
   * moment each opens again (docs/design/world.md section 3.4), in milliseconds by the server's clock. Missing means
   * none. One whose time has passed is over.
   */
  closedRegions: z.array(z.object({ regionId: z.string().min(1), until: z.number() })).optional(),
  /** Battle skills this player has discovered; anything else shows as "?" (D-75). */
  discovered: z.array(z.object({ skillId: z.string(), ex: z.boolean() })),
  /** The creatures in the team, one to three once the player has any (D-45). */
  teamIds: z.array(z.string()).max(3),
  createdAt: z.number(),
});
export type Player = z.infer<typeof playerSchema>;

/** What one player earned and spent on one of their days. Needed to work out owed energy (D-68). */
export const playerDaySchema = z.object({
  playerId: z.string(),
  day: z.iso.date(),
  energyEarned: z.number(),
  energySpent: z.number(),
  /** Energy owed from earlier days that this day had to pay first. Missing means none. */
  energyOwed: z.number().optional(),
  /** Energy that was still there from the day before when this day began. Missing means none. */
  energyFromBefore: z.number().optional(),
});
export type PlayerDay = z.infer<typeof playerDaySchema>;
