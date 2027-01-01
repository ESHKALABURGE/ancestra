import { paginationOptsValidator, type PaginationResult } from "convex/server";
import { v } from "convex/values";
import { LIFE_SKILL_IDS } from "../packages/contracts/src/index.ts";
import { cameByItself } from "../packages/game-rules/src/questsFromLogs.ts";
import type { Doc, Id } from "./_generated/dataModel";
import { query, type QueryCtx } from "./_generated/server";
import { findQuest, findTask } from "./lifeSkills";
import { isOpen, objectionsTo, objectRefusal } from "./objections";
import { findPlayer } from "./session";

/** How many ticks `latest` shows, removed ones included. */
const FEED_LENGTH = 100;
/** The most entries one page of the feed brings, whatever a browser asks for. */
const LONGEST_PAGE = 50;

type Log = Doc<"activityLogs">;

/** Entries as every player sees them. `me` is who is looking. */
async function entriesOf(ctx: QueryCtx, me: Doc<"players">, logs: Log[]) {
  const players = new Map<Id<"players">, Doc<"players">>();
  for (const player of await ctx.db.query("players").collect()) players.set(player._id, player);
  const nameOf = (id: Id<"players">) => players.get(id)?.displayName ?? "Someone";
  const now = Date.now();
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
      /** When each of its photos was added, if it has them. A photo itself comes from `photos.open`, once a player asks for it. */
      ...(log.photo ? { photoAddedAt: log.photo.addedAt } : {}),
      ...(log.secondPhoto ? { secondPhotoAddedAt: log.secondPhoto.addedAt } : {}),
      /** When each was taken, as the browser of its owner said. Left out when it did not say. */
      ...(log.photo?.takenAt === undefined ? {} : { photoTakenAt: log.photo.takenAt }),
      ...(log.secondPhoto?.takenAt === undefined ? {} : { secondPhotoTakenAt: log.secondPhoto.takenAt }),
      /** Only the player who ticked it can remove it. */
      mine: log.playerId === me._id,
      removed: log.removedAt !== undefined,
      /** It came by itself, when its days added up, and goes when one of them goes. So there is nothing to remove or object to. */
      ...(cameByItself(log) ? { byItself: true } : {}),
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
}
export type FeedEntry = Awaited<ReturnType<typeof entriesOf>>[number];

/**
 * Everyone's newest ticks (D-11), for the notifications. It updates by itself on every open screen.
 * A removed tick stays in its place and says so (docs/design/honesty.md section 3).
 */
export const latest = query({
  args: {},
  handler: async (ctx): Promise<FeedEntry[] | null> => {
    const me = await findPlayer(ctx);
    return me && entriesOf(ctx, me, await ctx.db.query("activityLogs").order("desc").take(FEED_LENGTH));
  },
});

/** Every entry that has a photo now. There are never many: a photo is deleted after its last day (convex/photos.ts). */
async function withAPhoto(ctx: QueryCtx): Promise<Log[]> {
  const first = await ctx.db.query("activityLogs").withIndex("by_photo", (q) => q.gt("photo.addedAt", 0)).collect();
  const second = await ctx.db.query("activityLogs").withIndex("by_second_photo", (q) => q.gt("secondPhoto.addedAt", 0)).collect();
  return [...new Map([...first, ...second].map((log) => [log._id, log])).values()];
}

/**
 * The whole feed, a page at a time: of everybody or of one player, of every real-life skill or of one, all of it or only
 * what has a photo, newest or oldest first. What does not fit is left out here, so a page is full as long as there is more.
 * Somebody who is signed out or has no player yet gets an empty one, because a page is never null.
 */
export const page = query({
  args: {
    paginationOpts: paginationOptsValidator,
    playerId: v.optional(v.id("players")),
    lifeSkillId: v.optional(v.union(...LIFE_SKILL_IDS.map((id) => v.literal(id)))),
    withPhoto: v.optional(v.boolean()),
    oldestFirst: v.optional(v.boolean()),
  },
  handler: async (ctx, { paginationOpts, playerId, lifeSkillId, withPhoto, oldestFirst }): Promise<PaginationResult<FeedEntry>> => {
    const me = await findPlayer(ctx);
    if (!me) return { page: [], isDone: true, continueCursor: "" };
    const order = oldestFirst ? "asc" : "desc";
    if (withPhoto) {
      const logs = (await withAPhoto(ctx))
        .filter((log) => (!playerId || log.playerId === playerId) && (!lifeSkillId || log.lifeSkillId === lifeSkillId))
        .sort((a, b) => (oldestFirst ? 1 : -1) * (a.loggedAt - b.loggedAt));
      return { page: await entriesOf(ctx, me, logs), isDone: true, continueCursor: "" };
    }
    const logs = playerId
      ? ctx.db.query("activityLogs").withIndex("by_player_logged", (q) => q.eq("playerId", playerId)).order(order)
      : ctx.db.query("activityLogs").order(order);
    const wanted = lifeSkillId ? logs.filter((q) => q.eq(q.field("lifeSkillId"), lifeSkillId)) : logs;
    const numItems = Math.min(LONGEST_PAGE, Math.max(1, Math.floor(paginationOpts.numItems) || 1));
    const found = await wanted.paginate({ ...paginationOpts, numItems });
    return { ...found, page: await entriesOf(ctx, me, found.page) };
  },
});

/** The players, for choosing whose entries to see: who asks first, and then the others in the order they joined. */
export const people = query({
  args: {},
  handler: async (ctx): Promise<{ id: Id<"players">; name: string; you: boolean }[] | null> => {
    const me = await findPlayer(ctx);
    if (!me) return null;
    const others = (await ctx.db.query("players").collect()).filter(({ _id }) => _id !== me._id);
    return [me, ...others].map(({ _id, displayName }) => ({ id: _id, name: displayName, you: _id === me._id }));
  },
});
