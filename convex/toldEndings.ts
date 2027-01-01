import { ConvexError, v } from "convex/values";
import type { Id } from "./_generated/dataModel";
import { mutation, query, type QueryCtx } from "./_generated/server";
import { findPlayer } from "./session";

// Which fights and matches a player has been told the end of, so that each is told once. It is saved here because a
// browser forgets: a new phone, a private window and a cleared browser all told everything again.

/** More than the game can have to tell at one time. An older one is never told any more (convex/fights.ts). */
export const TOLD_KEPT = 50;
/** Longer than any id the game makes. */
const LONGEST_ID = 100;

const rowOf = (ctx: QueryCtx, playerId: Id<"players">) =>
  ctx.db.query("toldEndings").withIndex("by_player", (q) => q.eq("playerId", playerId)).unique();

export const toldTo = async (ctx: QueryCtx, playerId: Id<"players">): Promise<readonly string[]> => (await rowOf(ctx, playerId))?.ids ?? [];

/** What the signed-in player has been told. */
export const mine = query({
  args: {},
  handler: async (ctx): Promise<readonly string[] | null> => {
    const me = await findPlayer(ctx);
    return me && toldTo(ctx, me._id);
  },
});

/** The player has seen how these ended. It changes only what they are told again. */
export const add = mutation({
  args: { ids: v.array(v.string()) },
  handler: async (ctx, { ids }) => {
    const me = await findPlayer(ctx);
    if (!me) throw new ConvexError("Please sign in again.");
    if (ids.length > TOLD_KEPT || ids.some((id) => id.length > LONGEST_ID)) throw new ConvexError("That is not something that ended.");
    const row = await rowOf(ctx, me._id);
    const before = row?.ids ?? [];
    const fresh = [...new Set(ids)].filter((id) => !before.includes(id));
    if (fresh.length === 0) return;
    const now = [...before, ...fresh].slice(-TOLD_KEPT);
    if (row) await ctx.db.patch(row._id, { ids: now });
    else await ctx.db.insert("toldEndings", { playerId: me._id, ids: now });
  },
});
