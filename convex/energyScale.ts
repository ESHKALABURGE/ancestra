import type { Id } from "./_generated/dataModel";
import { internalMutation } from "./_generated/server";

/** Energy counts five times larger since #372: 1 energy used to buy 5 moves, and now it buys 1. */
const TIMES = 5;

/**
 * Moves everything saved before #372 to the larger energy scale. Run it once on each database, straight after the
 * update that brings it and before anyone plays on:
 *   npx convex run energyScale:switchOver
 * A move that was already paid for is worth 1 energy, so it is given back as that. Running it again changes nothing:
 * only a player who still has `movesLeft` is on the old scale, and this takes it away.
 */
export const switchOver = internalMutation({
  args: {},
  handler: async (ctx): Promise<{ players: number }> => {
    const old = new Map<Id<"players">, { day: string; movesLeft: number }>();
    for (const { _id, day, energy, movesLeft } of await ctx.db.query("players").collect()) {
      if (movesLeft === undefined) continue;
      old.set(_id, { day, movesLeft });
      await ctx.db.patch(_id, { energy: energy * TIMES + movesLeft, movesLeft: undefined });
    }
    for (const row of await ctx.db.query("playerDays").collect()) {
      const player = old.get(row.playerId);
      if (!player) continue;
      await ctx.db.patch(row._id, {
        energyEarned: row.energyEarned * TIMES,
        energySpent: row.energySpent * TIMES - (row.day === player.day ? player.movesLeft : 0),
        ...(row.energyOwed === undefined ? {} : { energyOwed: row.energyOwed * TIMES }),
      });
    }
    for (const log of await ctx.db.query("activityLogs").collect()) {
      if (old.has(log.playerId)) await ctx.db.patch(log._id, { energy: log.energy * TIMES });
    }
    for (const attempt of await ctx.db.query("captureAttempts").collect()) {
      if (old.has(attempt.playerId)) await ctx.db.patch(attempt._id, { energySpent: attempt.energySpent * TIMES });
    }
    // Wagers that are held are paid out from these, so they have to grow with the energy that was taken.
    for (const challenge of await ctx.db.query("challenges").collect()) {
      if (old.has(challenge.challengerId)) await ctx.db.patch(challenge._id, { wager: challenge.wager * TIMES });
    }
    for (const draft of await ctx.db.query("drafts").collect()) {
      if (old.has(draft.playerAId)) await ctx.db.patch(draft._id, { wager: draft.wager * TIMES });
    }
    return { players: old.size };
  },
});
