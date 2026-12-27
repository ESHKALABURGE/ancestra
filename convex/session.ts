import { getAuthUserId } from "@convex-dev/auth/server";
import { ConvexError } from "convex/values";
import type { Doc } from "./_generated/dataModel";
import type { QueryCtx } from "./_generated/server";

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
