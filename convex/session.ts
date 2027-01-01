import { getAuthUserId } from "@convex-dev/auth/server";
import { ConvexError } from "convex/values";
import { dayAfter, gameDay } from "../packages/game-rules/src/day.ts";
import type { Doc } from "./_generated/dataModel";
import type { MutationCtx, QueryCtx } from "./_generated/server";
import { finishFight, openFight } from "./fightEnd";
import { openWorld } from "./theWorld";

/**
 * The player of whoever is asking. Null when they are signed out or have not made one yet.
 * It also opens the world, so everything after it may ask for skills and maps (convex/theWorld.ts).
 */
export async function findPlayer(ctx: QueryCtx): Promise<Doc<"players"> | null> {
  await openWorld();
  const userId = await getAuthUserId(ctx);
  if (!userId) return null;
  return ctx.db
    .query("players")
    .withIndex("by_user", (q) => q.eq("userId", userId))
    .unique();
}

export async function requireUserId(ctx: QueryCtx) {
  await openWorld();
  const userId = await getAuthUserId(ctx);
  if (!userId) throw new ConvexError("Please sign in again.");
  return userId;
}

/**
 * The player as they are today. What is left of a day's energy lasts one more day, and energy owed stays (D-68).
 * The day only ever moves forward, so a corrected reset time can never repeat one.
 */
export function asOfToday(player: Doc<"players">, now: number): Doc<"players"> {
  const day = gameDay(now, player.timeZone, player.resetTime);
  if (day <= player.day) return player;
  const left = player.energy < 0 ? player.energy : Math.max(0, player.energy - (player.energyEndsToday ?? 0));
  const energy = day === dayAfter(player.day) ? left : Math.min(0, left);
  return { ...player, day, energy, energyEndsToday: Math.max(0, energy) };
}

/** Saves the end of a player's day, if it has ended. The timer in crons.ts does this too. */
export async function moveToToday(ctx: MutationCtx, saved: Doc<"players">): Promise<Doc<"players">> {
  const player = asOfToday(saved, Date.now());
  if (player === saved) return saved;
  await ctx.db.replace(player._id, player);
  // A fight left open when the day ends counts as a loss (docs/design/world.md section 2.1).
  const fight = await openFight(ctx, player._id);
  if (fight) await finishFight(ctx, player, fight, "loss", "reset");
  return (await ctx.db.get(player._id))!;
}

/** Loads the signed-in player for a change. A day that ended seconds ago is closed first. */
export async function playerForChange(ctx: MutationCtx): Promise<Doc<"players">> {
  const saved = await findPlayer(ctx);
  if (!saved) throw new ConvexError("Please sign in again.");
  return moveToToday(ctx, saved);
}
