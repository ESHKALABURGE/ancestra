import type { Id } from "./_generated/dataModel";
import { query } from "./_generated/server";
import { findPlayer } from "./session";
import { TASKS } from "./standIns";

/** How many ticks the feed shows. */
const FEED_LENGTH = 100;

/** Everyone's ticks, newest first (D-11). It updates by itself on every open screen. */
export const latest = query({
  args: {},
  handler: async (ctx) => {
    if (!(await findPlayer(ctx))) return null;
    const names = new Map<Id<"players">, string>();
    for (const player of await ctx.db.query("players").collect()) names.set(player._id, player.displayName);
    const logs = await ctx.db
      .query("activityLogs")
      .order("desc")
      .filter((q) => q.eq(q.field("removedAt"), undefined))
      .take(FEED_LENGTH);
    return logs.map((log) => ({
      id: log._id,
      who: names.get(log.playerId) ?? "Someone",
      lifeSkillId: log.lifeSkillId,
      task: TASKS.find((task) => task.id === log.taskId)?.label ?? log.taskId,
      xp: log.xp,
      loggedAt: log.loggedAt,
    }));
  },
});
