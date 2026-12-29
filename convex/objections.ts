import { ConvexError, v } from "convex/values";
import type { Objection } from "../packages/contracts/src/index.ts";
import { gameDay } from "../packages/game-rules/src/day.ts";
import { cameByItself } from "../packages/game-rules/src/questsFromLogs.ts";
import type { Doc, Id } from "./_generated/dataModel";
import { mutation, query, type QueryCtx } from "./_generated/server";
import { findQuest, findTask } from "./lifeSkills";
import { findPlayer } from "./session";
import { OBJECTION_DAYS_AFTER, OBJECTION_MAX_LETTERS } from "./settings";

// Objecting to another player's entry, taking an objection back (card #66) and replying to one (card #120). The rules are docs/design/honesty.md.
// An objection is open until it is withdrawn. Its row is always kept: the disputed percentage (#123) counts an
// entry as disputed when it has an open one, also after the entry is removed.

const DAY = 24 * 60 * 60 * 1000;

/** Every objection to an entry, oldest first, withdrawn ones included. */
export const objectionsTo = (ctx: QueryCtx, logId: Id<"activityLogs">) =>
  ctx.db
    .query("objections")
    .withIndex("by_log", (q) => q.eq("logId", logId))
    .collect();

export const isOpen = (objection: Pick<Objection, "withdrawnAt">) => objection.withdrawnAt === undefined;

/** Whether the ticker's own days, by their own reset time, still leave time to object (section 1). */
function stillInTime(log: Doc<"activityLogs">, ticker: Doc<"players">, now: number) {
  const dayOf = (moment: number) => Date.parse(gameDay(moment, ticker.timeZone, ticker.resetTime));
  return (dayOf(now) - dayOf(log.loggedAt)) / DAY <= OBJECTION_DAYS_AFTER;
}

/** Why this player cannot object to an entry right now, or null when they can. `objections` are all those to it. */
export function objectRefusal(
  me: Doc<"players">,
  log: Doc<"activityLogs">,
  ticker: Doc<"players">,
  objections: Doc<"objections">[],
  now: number,
): string | null {
  if (log.playerId === me._id) return "You cannot object to your own entry. You can remove it.";
  if (log.removedAt !== undefined) return "This entry was already removed.";
  if (cameByItself(log)) return "This came by itself. Object to one of its days.";
  if (objections.some((one) => one.objectorId === me._id && isOpen(one))) return "You already objected to this.";
  if (!stillInTime(log, ticker, now)) return "It is too late to object to this.";
  return null;
}

/** What a player wrote, without spaces around it, or a refusal. `what` names it in the refusal. */
function written(text: string, what: string): string {
  const trimmed = text.trim();
  if (!trimmed) throw new ConvexError(`Write ${what}.`);
  if (trimmed.length > OBJECTION_MAX_LETTERS) throw new ConvexError(`Use at most ${OBJECTION_MAX_LETTERS} letters.`);
  return trimmed;
}

/** Objects to another player's entry, with a reason. */
export const object = mutation({
  args: { entryId: v.id("activityLogs"), reason: v.string() },
  handler: async (ctx, args) => {
    const me = await findPlayer(ctx);
    if (!me) throw new ConvexError("Please sign in again.");
    const log = await ctx.db.get(args.entryId);
    const ticker = log && (await ctx.db.get(log.playerId));
    if (!log || !ticker) throw new ConvexError("That entry does not exist.");
    const now = Date.now();
    const refusal = objectRefusal(me, log, ticker, await objectionsTo(ctx, log._id), now);
    if (refusal) throw new ConvexError(refusal);
    const reason = written(args.reason, "why you object");
    await ctx.db.insert("objections", { logId: log._id, objectorId: me._id, reason, objectedAt: now });
  },
});

/**
 * Takes back your own objection. There is no time limit. Once the entry has been removed nothing about it changes
 * any more, because it counts as disputed when an objection was open at that moment (section 2).
 */
export const withdraw = mutation({
  args: { objectionId: v.id("objections") },
  handler: async (ctx, { objectionId }) => {
    const me = await findPlayer(ctx);
    if (!me) throw new ConvexError("Please sign in again.");
    const objection = await ctx.db.get(objectionId);
    if (!objection) throw new ConvexError("That objection does not exist.");
    if (objection.objectorId !== me._id) throw new ConvexError("Only the player who objected can withdraw it.");
    if (!isOpen(objection)) throw new ConvexError("You already withdrew this.");
    if ((await ctx.db.get(objection.logId))?.removedAt !== undefined) throw new ConvexError("This entry was already removed.");
    await ctx.db.patch(objection._id, { withdrawnAt: Date.now() });
  },
});

/** The player who ticked an entry answers an open objection to it, once. There is no time limit. */
export const reply = mutation({
  args: { objectionId: v.id("objections"), text: v.string() },
  handler: async (ctx, args) => {
    const me = await findPlayer(ctx);
    if (!me) throw new ConvexError("Please sign in again.");
    const objection = await ctx.db.get(args.objectionId);
    const log = objection && (await ctx.db.get(objection.logId));
    if (!objection || !log) throw new ConvexError("That objection does not exist.");
    if (log.playerId !== me._id) throw new ConvexError("Only the player who ticked the task can reply.");
    if (!isOpen(objection)) throw new ConvexError("This objection was withdrawn.");
    if (log.removedAt !== undefined) throw new ConvexError("This entry was already removed.");
    if (objection.reply) throw new ConvexError("You already replied to this.");
    const text = written(args.text, "your reply");
    await ctx.db.patch(objection._id, { reply: { text, repliedAt: Date.now() } });
  },
});

/** Something about an objection that is meant for this player. */
export interface ObjectionNews {
  id: Id<"objections">;
  /** `objection`: somebody objected to their entry, and they have not replied. `reply`: somebody replied to their objection. */
  kind: "objection" | "reply";
  who: string;
  task: string;
  text: string;
  at: number;
}

/**
 * Every open objection that has something for this player, however old the entry is, newest first: for the bell and the
 * small call. It updates by itself on every open screen. In a family there are never many, so it reads them all.
 */
export const forMe = query({
  args: {},
  handler: async (ctx): Promise<ObjectionNews[] | null> => {
    const me = await findPlayer(ctx);
    if (!me) return null;
    const open = (await ctx.db.query("objections").collect()).filter(isOpen);
    const news = open.map(async (one): Promise<ObjectionNews | null> => {
      const log = await ctx.db.get(one.logId);
      if (!log || log.removedAt !== undefined) return null;
      const task = (findTask(log.taskId) ?? findQuest(log.taskId))?.label ?? "entry";
      const from = async (id: Id<"players">) => (await ctx.db.get(id))?.displayName ?? "Someone";
      if (log.playerId === me._id) return one.reply ? null : { id: one._id, kind: "objection", who: await from(one.objectorId), task, text: one.reason, at: one.objectedAt };
      if (one.objectorId !== me._id || !one.reply) return null;
      return { id: one._id, kind: "reply", who: await from(log.playerId), task, text: one.reply.text, at: one.reply.repliedAt };
    });
    return (await Promise.all(news)).filter((one) => one !== null).sort((a, b) => b.at - a.at);
  },
});
