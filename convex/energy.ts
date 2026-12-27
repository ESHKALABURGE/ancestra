import type { Doc } from "./_generated/dataModel";
import type { MutationCtx } from "./_generated/server";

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
