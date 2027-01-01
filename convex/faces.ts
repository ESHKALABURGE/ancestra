import { ConvexError, v } from "convex/values";
import { FACE_MAX_BYTES } from "../packages/game-rules/src/photo.ts";
import type { Id } from "./_generated/dataModel";
import { mutation, query, type MutationCtx } from "./_generated/server";
import { isJpeg } from "./photos";
import { findPlayer } from "./session";

// The picture a player chose for themselves. It stands wherever their face is shown, and until there is one it is the
// first letter of their name. It is small enough to be sent along with everybody's faces, so it needs no address that
// somebody outside the family could open.

export interface PlayerFace {
  id: Id<"players">;
  name: string;
  /** A small square JPEG. Left out when they chose none. */
  picture?: ArrayBuffer;
}

/** Everybody's face, for a signed-in player: the asker first, then the others as they joined. */
export const all = query({
  args: {},
  handler: async (ctx): Promise<PlayerFace[] | null> => {
    const me = await findPlayer(ctx);
    if (!me) return null;
    const players = await ctx.db.query("players").collect();
    const chosen = new Map((await ctx.db.query("faces").collect()).map(({ playerId, picture }) => [playerId, picture]));
    return [me, ...players.filter(({ _id }) => _id !== me._id)].map(({ _id, displayName }) => {
      const picture = chosen.get(_id);
      return { id: _id, name: displayName, ...(picture && { picture }) };
    });
  },
});

/** The signed-in player, and the picture they have now. */
async function mine(ctx: MutationCtx) {
  const me = await findPlayer(ctx);
  if (!me) throw new ConvexError("Please sign in again.");
  return { me, now: await ctx.db.query("faces").withIndex("by_player", (q) => q.eq("playerId", me._id)).unique() };
}

/** Sets the player's own picture. The one before it is gone. */
export const choose = mutation({
  args: { picture: v.bytes() },
  handler: async (ctx, { picture }) => {
    const { me, now } = await mine(ctx);
    if (picture.byteLength > FACE_MAX_BYTES) throw new ConvexError("That photo is too big.");
    if (!isJpeg(picture)) throw new ConvexError("That file is not a photo.");
    const face = { playerId: me._id, picture, addedAt: Date.now() };
    if (now) await ctx.db.replace(now._id, face);
    else await ctx.db.insert("faces", face);
  },
});

/** Takes the player's own picture away. Their letter is back. */
export const remove = mutation({
  args: {},
  handler: async (ctx) => {
    const { now } = await mine(ctx);
    if (now) await ctx.db.delete(now._id);
  },
});
