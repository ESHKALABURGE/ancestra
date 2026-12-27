import {
  isBeforeToday,
  leftOfDailyCap,
  wageredToday,
  type HeldWager,
} from "../packages/game-rules/src/pvp/wagerCaps.ts";
import type { Doc, Id } from "./_generated/dataModel";
import type { QueryCtx } from "./_generated/server";
import { CHALLENGE_SETTINGS } from "./challengeSettings";

// The wager caps (card #128). The design is docs/design/pvp.md sections 2.2, 2.4, 2.6 and 2.7 (D-35, D-78).
// The rules are in packages/game-rules/src/pvp/wagerCaps.ts and challenge.ts; the two amounts are in
// convex/challengeSettings.ts. This file only finds, in what is already saved, the wagers that were held from
// a player. convex/challenges.ts asks it every time a wager is checked: on sending, countering and accepting.
//
// WHERE THE COUNT COMES FROM. No table and no field was added for it.
// - A wager is held at one moment only: when a challenge is accepted (2.4).
// - An accepted challenge is removed when its wagers are paid, but it never ends without a draft: a forfeit
//   and the end of a match both go through the draft (`settleHeldWagers` in convex/draft.ts), and a player who
//   leaves before the draft was opened begins it by leaving. A draft's row is kept for good, whatever its
//   state (going, complete or forfeited), and it carries the wager and both players.
// - So every wager ever held from a player is in exactly one of two places: one of their drafts, or their
//   accepted challenge that has no draft yet. Both are read here, and a challenge that has a draft is counted
//   once, through the draft.
// - That covers a wager held right now in a challenge, a draft or a match that is not finished, and every one
//   that was paid out, however it ended: won, lost, forfeited, or both forfeiting. Nothing a player does after
//   accepting removes the draft, so nothing gives any of the day's cap back.
// - An offer that was declined, withdrawn or lapsed was never held, moved no energy and counts for nothing (2.3).
//
// WHEN A WAGER COUNTS. A draft does not save when its challenge was accepted, only when the draft began
// (`beganAt`), which is the first time either player opened it and is normally seconds later. So a wager is
// dated by its draft's `beganAt` once it has a draft, and by the challenge's `acceptedAt` before that.
// The two only fall in different days when a player's own reset lands in those seconds. That wager then counts
// in the player's new day, not the one that just ended. It can never let a player wager more than the cap in
// any one day: while they have an accepted challenge they cannot be in another one (2.1).

type Reader = Pick<QueryCtx, "db">;
/** A player, as far as the count needs them: who they are and when their own day starts (D-78). */
type Whose = Pick<Doc<"players">, "_id" | "timeZone" | "resetTime">;

/**
 * Every wager held from this player in their own day so far, newest drafts first. A wager of zero is left in:
 * it adds nothing.
 */
async function heldToday(ctx: Reader, player: Whose, now: number): Promise<HeldWager[]> {
  const held: HeldWager[] = [];
  const hasDraft = new Set<Id<"challenges">>();
  const count = (draft: Doc<"drafts">): boolean => {
    // A player has one draft at a time, so theirs are in order: the first from an earlier day ends the search.
    if (isBeforeToday(draft.beganAt, player, now)) return false;
    held.push({ wager: draft.wager, heldAt: draft.beganAt });
    hasDraft.add(draft.challengeId);
    return true;
  };
  const asA = ctx.db
    .query("drafts")
    .withIndex("by_player_a", (q) => q.eq("playerAId", player._id))
    .order("desc");
  for await (const draft of asA) if (!count(draft)) break;
  const asB = ctx.db
    .query("drafts")
    .withIndex("by_player_b", (q) => q.eq("playerBId", player._id))
    .order("desc");
  for await (const draft of asB) if (!count(draft)) break;

  // The accepted challenge whose draft nobody has opened yet. Its wager is already held (2.4).
  const sent = await ctx.db
    .query("challenges")
    .withIndex("by_challenger", (q) => q.eq("challengerId", player._id))
    .collect();
  const received = await ctx.db
    .query("challenges")
    .withIndex("by_challenged", (q) => q.eq("challengedId", player._id))
    .collect();
  for (const challenge of [...sent, ...received]) {
    if (challenge.state !== "accepted" || challenge.acceptedAt === undefined || hasDraft.has(challenge._id)) continue;
    held.push({ wager: challenge.wager, heldAt: challenge.acceptedAt });
  }
  return held;
}

/**
 * The energy this player has wagered so far in their own day (2.2, D-78): every wager held from them since
 * their last reset, in a challenge, draft or match that is not finished or in one that is.
 */
export async function wageredTodayBy(ctx: Reader, player: Whose, now: number): Promise<number> {
  return wageredToday(await heldToday(ctx, player, now), player, now);
}

/** What a screen is told about the wager caps, for the signed-in player, before any challenge is sent. */
export interface WagerLimits {
  /** The most one player may wager on one match (2.2). Null while there is no per-match cap. */
  perMatchCap: number | null;
  /** The most one player may wager in one day of their own (2.2). Null while there is no daily cap. */
  perDayCap: number | null;
  /** The energy this player has wagered so far today, counting a wager that is held right now. */
  wageredToday: number;
  /** How much more they may wager today: the daily cap less `wageredToday`, never below zero. Null while there is no daily cap. */
  leftToday: number | null;
}

/** The two caps and where this player stands against the daily one, right now. */
export async function wagerLimitsOf(ctx: Reader, player: Whose, now: number): Promise<WagerLimits> {
  const wagered = await wageredTodayBy(ctx, player, now);
  return {
    perMatchCap: CHALLENGE_SETTINGS.perMatchCap,
    perDayCap: CHALLENGE_SETTINGS.perDayCap,
    wageredToday: wagered,
    leftToday: leftOfDailyCap(wagered, CHALLENGE_SETTINGS),
  };
}
