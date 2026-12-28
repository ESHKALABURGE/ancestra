import { v } from "convex/values";
import { gameDay } from "../packages/game-rules/src/day.ts";
import { disputedCount, type DisputedCount } from "../packages/game-rules/src/disputed.ts";
import type { Doc } from "./_generated/dataModel";
import { query, type QueryCtx } from "./_generated/server";
import { isOpen, objectionsTo } from "./objections";
import { asOfToday, findPlayer } from "./session";
import { DISPUTED_WINDOW_DAYS } from "./settings";

// The disputed percentage on a player's profile (card #504). The rules are docs/design/honesty.md section 2.
// It is only for show (D-12), so nothing here changes anything, and nothing is saved: it is worked out from the
// ticks and their objections every time.

const DAY = 24 * 60 * 60 * 1000;

export interface DisputedView extends DisputedCount {
  /** How many of the player's own days are counted, today included. */
  windowDays: number;
}

async function disputedOf(ctx: QueryCtx, player: Doc<"players">): Promise<DisputedView> {
  const now = Date.now();
  // A little further back than needed. Which of these are in the window is decided by the player's own days.
  const logs = await ctx.db
    .query("activityLogs")
    .withIndex("by_player_logged", (q) => q.eq("playerId", player._id).gte("loggedAt", now - (DISPUTED_WINDOW_DAYS + 2) * DAY))
    .collect();
  const ticks = logs.map(async (log) => ({
    day: gameDay(log.loggedAt, player.timeZone, player.resetTime),
    removed: log.removedAt !== undefined,
    // Nothing about a removed tick changes any more, so one that is open now was open when it was removed.
    openObjection: (await objectionsTo(ctx, log._id)).some(isOpen),
  }));
  const count = disputedCount(await Promise.all(ticks), asOfToday(player, now).day, DISPUTED_WINDOW_DAYS);
  return { ...count, windowDays: DISPUTED_WINDOW_DAYS };
}

/** The signed-in player's own disputed percentage. Null when nobody is signed in or they have no player yet. */
export const mine = query({
  args: {},
  handler: async (ctx): Promise<DisputedView | null> => {
    const me = await findPlayer(ctx);
    return me && disputedOf(ctx, me);
  },
});

/**
 * Any player's disputed percentage, in the same shape as `mine`. Every signed-in player may see everyone's.
 * Null when nobody is signed in, the asker has no player yet, or there is no such player.
 */
export const ofPlayer = query({
  args: { playerId: v.string() },
  handler: async (ctx, { playerId }): Promise<DisputedView | null> => {
    if (!(await findPlayer(ctx))) return null;
    const id = ctx.db.normalizeId("players", playerId);
    const player = id && (await ctx.db.get(id));
    return player ? disputedOf(ctx, player) : null;
  },
});
