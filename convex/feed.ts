import type { Doc, Id } from "./_generated/dataModel";
import { query } from "./_generated/server";
import { findQuest, findTask } from "./lifeSkills";
import { isOpen, objectionsTo, objectRefusal } from "./objections";
import { findPlayer } from "./session";

/** How many ticks the feed shows, removed ones included. */
const FEED_LENGTH = 100;

/**
 * Everyone's ticks, newest first (D-11). It updates by itself on every open screen.
 * A removed tick stays in its place and says so (docs/design/honesty.md section 3).
 */
export const latest = query({
  args: {},
  handler: async (ctx) => {
    const me = await findPlayer(ctx);
    if (!me) return null;
    const players = new Map<Id<"players">, Doc<"players">>();
    for (const player of await ctx.db.query("players").collect()) players.set(player._id, player);
    const nameOf = (id: Id<"players">) => players.get(id)?.displayName ?? "Someone";
    const now = Date.now();
    const logs = await ctx.db.query("activityLogs").order("desc").take(FEED_LENGTH);
    const entries = logs.map(async (log) => {
      const objections = await objectionsTo(ctx, log._id);
      const ticker = players.get(log.playerId);
      return {
        id: log._id,
        who: nameOf(log.playerId),
        /** Who that is, for their skill map. Left out on the player's own. */
        ...(log.playerId === me._id ? {} : { playerId: log.playerId }),
        lifeSkillId: log.lifeSkillId,
        task: (findTask(log.taskId) ?? findQuest(log.taskId))?.label ?? "A task that is no longer in the game",
        xp: log.xp,
        energy: log.energy,
        loggedAt: log.loggedAt,
        /** When it was last changed to a bigger task, if it ever was. */
        ...(log.swaps ? { changedAt: log.swaps.at(-1)!.at } : {}),
        /** When its photo was added, if it has one. The photo itself comes from `photos.open`, once a player asks for it. */
        ...(log.photo ? { photoAddedAt: log.photo.addedAt } : {}),
        /** Only the player who ticked it can remove it. */
        mine: log.playerId === me._id,
        removed: log.removedAt !== undefined,
        /** The browser only uses this to show the button. The server checks again when someone objects. */
        canObject: ticker !== undefined && objectRefusal(me, log, ticker, objections, now) === null,
        /** The open ones. A withdrawn objection is not shown. */
        objections: objections.filter(isOpen).map((one) => ({
          id: one._id,
          who: nameOf(one.objectorId),
          reason: one.reason,
          mine: one.objectorId === me._id,
          reply: one.reply?.text ?? null,
        })),
      };
    });
    return Promise.all(entries);
  },
});
