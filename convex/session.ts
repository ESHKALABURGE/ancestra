import { getAuthUserId } from "@convex-dev/auth/server";
import { ConvexError } from "convex/values";
import { gameDay } from "../packages/game-rules/src/day.ts";
import type { Doc } from "./_generated/dataModel";
import type { MutationCtx, QueryCtx } from "./_generated/server";

/** The player of whoever is asking. Null when they are signed out or have not made one yet. */
export async function findPlayer(ctx: QueryCtx): Promise<Doc<"players"> | null> {
  const userId = await getAuthUserId(ctx);
  if (!userId) return null;
  return ctx.db
    .query("players")
    .withIndex("by_user", (q) => q.eq("userId", userId))
    .unique();
}

export async function requireUserId(ctx: QueryCtx) {
  const userId = await getAuthUserId(ctx);
  if (!userId) throw new ConvexError("Please sign in again.");
  return userId;
}

/**
 * The player as they are today: a new day clears energy and paid moves, but not energy owed (D-68).
 * The day only ever moves forward, so a corrected reset time can never repeat one.
 */
export function asOfToday(player: Doc<"players">, now: number): Doc<"players"> {
  const day = gameDay(now, player.timeZone, player.resetTime);
  return day <= player.day ? player : { ...player, day, energy: Math.min(0, player.energy), movesLeft: 0 };
}

/** Saves the end of a player's day, if it has ended. The timer in crons.ts does this too. */
export async function moveToToday(ctx: MutationCtx, saved: Doc<"players">): Promise<Doc<"players">> {
  const player = asOfToday(saved, Date.now());
  if (player !== saved) await ctx.db.replace(player._id, player);
  return player;
}

/** Loads the signed-in player for a change. A day that ended seconds ago is closed first. */
export async function playerForChange(ctx: MutationCtx): Promise<Doc<"players">> {
  const saved = await findPlayer(ctx);
  if (!saved) throw new ConvexError("Please sign in again.");
  return moveToToday(ctx, saved);
}

/** Adds to what the player earned and spent today. */
export async function recordEnergy(ctx: MutationCtx, player: Doc<"players">, change: { earned?: number; spent?: number }) {
  const { earned = 0, spent = 0 } = change;
  if (earned === 0 && spent === 0) return;
  const row = await ctx.db
    .query("playerDays")
    .withIndex("by_player_day", (q) => q.eq("playerId", player._id).eq("day", player.day))
    .unique();
  if (row) {
    await ctx.db.patch(row._id, { energyEarned: row.energyEarned + earned, energySpent: row.energySpent + spent });
  } else {
    await ctx.db.insert("playerDays", {
      playerId: player._id,
      day: player.day,
      energyEarned: earned,
      energySpent: spent,
    });
  }
}
