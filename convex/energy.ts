import type { ActivityLog } from "../packages/contracts/src/index.ts";
import { daysWithout, endsWith, energyOn, startAfter, type EnergyDay } from "../packages/game-rules/src/energyDays.ts";
import { dayAfter } from "../packages/game-rules/src/day.ts";
import type { Doc } from "./_generated/dataModel";
import type { MutationCtx } from "./_generated/server";

const dayRow = (ctx: MutationCtx, player: Doc<"players">, day: string) =>
  ctx.db
    .query("playerDays")
    .withIndex("by_player_day", (q) => q.eq("playerId", player._id).eq("day", day))
    .unique();

const dayOf = ({ energyFromBefore = 0, energyOwed = 0, energyEarned, energySpent }: Doc<"playerDays">): EnergyDay => ({
  start: energyFromBefore - energyOwed,
  earned: energyEarned,
  spent: energySpent,
});

const saved = ({ start, earned, spent }: EnergyDay) => ({
  energyFromBefore: Math.max(0, start),
  energyOwed: Math.max(0, -start),
  energyEarned: earned,
  energySpent: spent,
});

/**
 * Adds to what the player earned, won in a match and spent today, and notes how much of their energy ends with the day.
 * `player` is how they were just before this change.
 */
export async function recordEnergy(ctx: MutationCtx, player: Doc<"players">, change: { earned?: number; won?: number; spent?: number }) {
  const { earned = 0, won = 0, spent = 0 } = change;
  if (earned === 0 && won === 0 && spent === 0) return;
  const row = await dayRow(ctx, player, player.day);
  // The first change of a day: what the player has was brought in from the day before.
  const before = row ? dayOf(row) : { start: player.energy, earned: 0, spent: 0 };
  const day = { start: before.start + won, earned: before.earned + earned, spent: before.spent + spent };
  if (row) await ctx.db.patch(row._id, saved(day));
  else await ctx.db.insert("playerDays", { playerId: player._id, day: player.day, ...saved(day) });
  await ctx.db.patch(player._id, { energyEndsToday: endsWith(day) });
}

/**
 * Takes back the energy of a task its player is removing (D-68, docs/design/world.md section 3.3). What was already
 * spent becomes owed: the player's energy goes below zero, and the next energy they earn pays it off first.
 * Removing an entry (`remove` in convex/tasks.ts) calls this once, with a player from `playerForChange`.
 */
export async function takeBackEnergy(ctx: MutationCtx, player: Doc<"players">, log: Pick<ActivityLog, "day" | "energy">) {
  if (log.energy === 0) return;
  const rows = [];
  const days: EnergyDay[] = [];
  for (let day = log.day; day <= player.day; day = dayAfter(day)) {
    const row = await dayRow(ctx, player, day);
    if (!row && days.length === 0) throw new Error("There is no record of the day this task was paid.");
    rows.push(row);
    // A day without a record: nothing was earned or spent on it.
    days.push(row ? dayOf(row) : { start: startAfter(days.at(-1)!), earned: 0, spent: 0 });
  }
  const after = daysWithout(log.energy, days);
  for (const [place, row] of rows.entries()) if (row) await ctx.db.patch(row._id, saved(after[place]!));
  const [was, is] = [days.at(-1)!, after.at(-1)!];
  await ctx.db.patch(player._id, { energy: player.energy - energyOn(was) + energyOn(is), energyEndsToday: endsWith(is) });
}
