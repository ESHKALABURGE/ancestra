import { ConvexError, v } from "convex/values";
import { internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { internalMutation, mutation, type MutationCtx, type QueryCtx } from "./_generated/server";
import { PRESENCE_SETTINGS } from "./presenceSettings";
import { findPlayer } from "./session";

// Who is online (card #376, D-33, docs/design/online.md).
//
// - While the game is open and on screen, the browser calls `signal` now and then. Who is signalling is always
//   whoever is signed in, and when is always the server's own clock.
// - It is kept in two small tables. `heartbeats` is written at every signal, and no screen reads it. `presence` says
//   only whether a player is online, and is written only when they come or go. A screen that shows who is online runs
//   again whenever a row it has read is written, so with one table every signal of every player would run it again.
// - A screen does not run again just because time has passed. So while a player is online the server keeps one timer of
//   its own for them (`checkAway`), which marks them away once their signals stop.
// - A change, such as sending a challenge, never trusts the mark: it looks at the last signal and the clock.

type Reader = Pick<QueryCtx, "db">;
type PlayerId = Id<"players">;

const AWAY_AFTER = PRESENCE_SETTINGS.awayAfterSeconds * 1000;

const presenceOf = (ctx: Reader, playerId: PlayerId) =>
  ctx.db
    .query("presence")
    .withIndex("by_player", (q) => q.eq("playerId", playerId))
    .unique();
const heartbeatOf = (ctx: Reader, playerId: PlayerId) =>
  ctx.db
    .query("heartbeats")
    .withIndex("by_player", (q) => q.eq("playerId", playerId))
    .unique();

/** One of the two ways below to ask whether a player is online. */
export type OnlineCheck = (ctx: Reader, playerId: PlayerId, now: number) => Promise<boolean>;

/** For a SCREEN: whether a player is marked as online. The screen is told again by itself when that changes. */
export const isShownOnline: OnlineCheck = async (ctx, playerId) => (await presenceOf(ctx, playerId))?.online ?? false;

/** For a CHANGE: whether a player is online at this moment, by the server's clock. A player who never signalled is not. */
export const isOnlineNow: OnlineCheck = async (ctx, playerId, now) => {
  const last = await heartbeatOf(ctx, playerId);
  return last !== null && now < last.seenAt + AWAY_AFTER;
};

const checkAwayAt = (ctx: MutationCtx, playerId: PlayerId, at: number) =>
  ctx.scheduler.runAt(at, internal.presence.checkAway, { playerId });

/**
 * The browser of the signed-in player says it has the game open and on screen. It sends nothing with it, and is told what
 * time it is, so that a device with a wrong clock still counts down right.
 */
export const signal = mutation({
  args: {},
  handler: async (ctx): Promise<number> => {
    const player = await findPlayer(ctx);
    if (!player) throw new ConvexError("Please sign in again.");
    const playerId = player._id;
    const seenAt = Date.now();
    const last = await heartbeatOf(ctx, playerId);
    if (last) await ctx.db.patch(last._id, { seenAt });
    else await ctx.db.insert("heartbeats", { playerId, seenAt });

    const presence = await presenceOf(ctx, playerId);
    if (presence?.online) return seenAt;
    // They have just come online. This is the only place a timer is started, so a player never has two.
    if (presence) await ctx.db.patch(presence._id, { online: true });
    else await ctx.db.insert("presence", { playerId, online: true });
    await checkAwayAt(ctx, playerId, seenAt + AWAY_AFTER);
    return seenAt;
  },
});

/** The server's own timer: marks a player away if their signals have stopped, and otherwise looks again later. */
export const checkAway = internalMutation({
  args: { playerId: v.id("players") },
  handler: async (ctx, { playerId }): Promise<void> => {
    const presence = await presenceOf(ctx, playerId);
    const last = await heartbeatOf(ctx, playerId);
    if (!presence?.online || !last) return;
    const awayAt = last.seenAt + AWAY_AFTER;
    if (Date.now() < awayAt) await checkAwayAt(ctx, playerId, awayAt);
    else await ctx.db.patch(presence._id, { online: false });
  },
});
