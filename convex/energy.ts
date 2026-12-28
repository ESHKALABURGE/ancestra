import type { ActivityLog } from "../packages/contracts/src/index.ts";
import { owedByRemoving } from "../packages/game-rules/src/owedEnergy.ts";
import type { Doc } from "./_generated/dataModel";
import type { MutationCtx } from "./_generated/server";

const dayRow = (ctx: MutationCtx, player: Doc<"players">, day: string) =>
  ctx.db
    .query("playerDays")
    .withIndex("by_player_day", (q) => q.eq("playerId", player._id).eq("day", day))
    .unique();

/** Adds to what the player earned and spent today. `player` is how they were just before this change. */
export async function recordEnergy(ctx: MutationCtx, player: Doc<"players">, change: { earned?: number; spent?: number }) {
  const { earned = 0, spent = 0 } = change;
  if (earned === 0 && spent === 0) return;
  const row = await dayRow(ctx, player, player.day);
  if (row) {
    await ctx.db.patch(row._id, { energyEarned: row.energyEarned + earned, energySpent: row.energySpent + spent });
  } else {
    await ctx.db.insert("playerDays", {
      playerId: player._id,
      day: player.day,
      energyEarned: earned,
      energySpent: spent,
      // The first change of a day: anything below zero was brought in from earlier days.
      energyOwed: Math.max(0, -player.energy),
    });
  }
}

/**
 * Takes back the energy of a task its player is removing (D-68, docs/design/world.md section 3.3). What was already
 * spent becomes owed: the player's energy goes below zero, and the next energy they earn pays it off first.
 * Removing an entry (`remove` in convex/tasks.ts) calls this once, with a player from `playerForChange`.
 */
export async function takeBackEnergy(ctx: MutationCtx, player: Doc<"players">, log: Pick<ActivityLog, "day" | "energy">) {
  if (log.energy === 0) return;
  const row = await dayRow(ctx, player, log.day);
  if (!row) throw new Error("There is no record of the day this task was paid.");
  await ctx.db.patch(row._id, { energyEarned: row.energyEarned - log.energy });
  if (log.day === player.day) {
    await ctx.db.patch(player._id, { energy: player.energy - log.energy });
    return;
  }
  const { energyOwed: owed = 0, energyEarned: earned, energySpent: spent } = row;
  const more = owedByRemoving(log.energy, { owed, earned, spent });
  await ctx.db.patch(player._id, { energy: player.energy - more });
  // Today now has this to pay as well. If nothing happened yet today, recordEnergy notes it later.
  const today = await dayRow(ctx, player, player.day);
  if (today) await ctx.db.patch(today._id, { energyOwed: (today.energyOwed ?? 0) + more });
}
