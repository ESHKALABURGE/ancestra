import { ConvexError, v } from "convex/values";
import { gameDay } from "../packages/game-rules/src/day.ts";
import { mutation, query } from "./_generated/server";
import { findPlayer, requireUserId } from "./session";
import { RESET_TIME } from "./standIns";
import { mapKey, START } from "./world";

/** The signed-in player, as the screens show them. */
export const me = query({
  args: {},
  handler: async (ctx) => {
    const player = await findPlayer(ctx);
    return player && { displayName: player.displayName };
  },
});

/** Makes the player for a new login. Each login has exactly one. */
export const create = mutation({
  args: { displayName: v.string(), timeZone: v.string() },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);
    if (await findPlayer(ctx)) throw new ConvexError("You already have a player.");
    const displayName = args.displayName.trim();
    if (displayName.length < 1 || displayName.length > 24) throw new ConvexError("Use a name of 1 to 24 letters.");
    const now = Date.now();
    let day: string;
    try {
      day = gameDay(now, args.timeZone, RESET_TIME);
    } catch {
      throw new ConvexError("That time zone is not known.");
    }
    await ctx.db.insert("players", {
      userId,
      displayName,
      resetTime: RESET_TIME,
      timeZone: args.timeZone,
      day,
      energy: 0,
      movesLeft: 0,
      quietMovesLeft: 0,
      position: START,
      visitedMaps: [mapKey(START)],
      bossesBeaten: [],
      discovered: [],
      teamIds: [],
      createdAt: now,
    });
  },
});
