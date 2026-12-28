import { internalMutation } from "./_generated/server";
import { startTurnTimer } from "./matches";

/**
 * Run once, by hand, right after a copy of the game was brought back (#382; the steps are in scripts/README.md). A copy
 * holds what is saved, but not the timers that were running. Eggs and daily resets need none: they go by the clock.
 */
export const startTimers = internalMutation({
  args: {},
  handler: async (ctx): Promise<{ matches: number; markedAway: number }> => {
    const now = Date.now();
    // A match going on in the copy gets its present turn again, in full. Without a timer nobody could ever move.
    const going = (await ctx.db.query("matches").collect()).filter((match) => !match.result);
    for (const match of going) {
      await ctx.db.patch(match._id, { turnBeganAt: now });
      await startTurnTimer(ctx, { ...match, turnBeganAt: now });
    }
    // Nobody is online until their own game says so again, which starts their timer (convex/presence.ts).
    const online = (await ctx.db.query("presence").collect()).filter((presence) => presence.online);
    for (const presence of online) await ctx.db.patch(presence._id, { online: false });
    return { matches: going.length, markedAway: online.length };
  },
});
