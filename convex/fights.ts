import { ConvexError } from "convex/values";
import { opponentIn } from "../packages/game-rules/src/pvp/record.ts";
import type { Doc, Id } from "./_generated/dataModel";
import { mutation, query, type MutationCtx, type QueryCtx } from "./_generated/server";
import { MUST_BE_PLAYED, mustBePlayed } from "./battles";
import { STAND_IN_BOSS_ENTRY_ENERGY } from "./bossSettings";
import { latestDraftOf } from "./draft";
import { finishFight, openFight } from "./fightEnd";
import { concededContestsIn, contestFor, finishedContestOfDraft, type RecordContest, type SavedContest } from "./record";
import { findPlayer, playerForChange } from "./session";
import { standInBattle } from "./standIns";

async function myFight(ctx: MutationCtx) {
  const player = await playerForChange(ctx);
  const fight = await openFight(ctx, player._id);
  if (!fight) throw new ConvexError("There is no fight to finish.");
  return { player, fight };
}

/** STAND-IN for the battle: fights it at once. Justin's battle screens and rules replace this. */
export const fight = mutation({
  args: {},
  handler: async (ctx) => {
    const { player, fight } = await myFight(ctx);
    // The stand-in is only for a fight with nothing real to fight yet: no encounter table for it, or no classes.
    // Once a real battle can be made (convex/battles.ts), winning at once here would be a free win, so it is refused.
    if (await mustBePlayed(ctx, fight)) throw new ConvexError(MUST_BE_PLAYED);
    const result = standInBattle();
    await finishFight(ctx, player, fight, result, "played");
    return result;
  },
});

/** Leaves a fight for the price of a few moves. */
export const runAway = mutation({
  args: {},
  handler: async (ctx) => {
    const { player, fight } = await myFight(ctx);
    await finishFight(ctx, player, fight, "fled", "played");
  },
});

/** A fight or a match that ended without this player ending it, for the app to tell them once. `id` never changes. */
export type EndedWithoutYou =
  /** A wild or boss fight that was still open at the player's daily reset, so it is a loss. */
  | {
      about: "fight";
      id: string;
      kind: Doc<"encounters">["kind"];
      endedAt: number;
      /** The energy paid to enter a boss fight, which is never given back. Zero when nothing was paid. */
      entryEnergy: number;
    }
  /** A match, or the draft before it, told as the player's record tells it. `tournament` is true for a tournament match. */
  | { about: "match"; id: string; tournament: boolean; contest: RecordContest };

/**
 * The player's newest ended fight, if the daily reset ended it. A fight that was played ends on the player's own
 * press, so they were there. An older one is not looked for: they have fought again since.
 */
async function fightLostAtReset(ctx: QueryCtx, player: Doc<"players">): Promise<EndedWithoutYou[]> {
  // Outcomes are kept in order of `endedAt`, the first of their fields by name, and an open fight comes before them all.
  const last = await ctx.db
    .query("encounters")
    .withIndex("by_player_outcome", (q) => q.eq("playerId", player._id))
    .order("desc")
    .first();
  if (last?.outcome?.endedBy !== "reset") return [];
  // Entering a boss fight is paid for in the step that makes its battle (convex/bossFights.ts).
  const battle = await ctx.db
    .query("battles")
    .withIndex("by_encounter", (q) => q.eq("encounterId", last._id))
    .first();
  const entryEnergy = battle && last.kind === "boss" ? STAND_IN_BOSS_ENTRY_ENERGY : 0;
  return [{ about: "fight", id: last._id, kind: last.kind, endedAt: last.outcome.endedAt, entryEnergy }];
}

/** True when the player ended a contest by their own press: they gave up, left the draft or conceded. */
const endedByOwnPress = ({ forfeitedBy }: SavedContest, playerId: Id<"players">) =>
  forfeitedBy.length === 1 &&
  forfeitedBy[0].playerId === playerId &&
  ["gaveUp", "left", "conceded"].includes(forfeitedBy[0].reason);

/** The player's newest match or draft, if it is over, and the matches others conceded to them in the newest tournament. */
async function matchesEnded(ctx: QueryCtx, player: Doc<"players">): Promise<EndedWithoutYou[]> {
  const draft = await latestDraftOf(ctx, player._id);
  const last = draft && (await finishedContestOfDraft(ctx, draft._id));
  // There are only ever a handful of tournaments, so all of them are read.
  const tournaments = await ctx.db.query("tournaments").collect();
  const newest = tournaments.at(-1);
  const inTournament = tournaments.some(({ fixtures }) => fixtures.some(({ challengeId }) => challengeId && challengeId === draft?.challengeId));
  const ended = [
    ...(last ? [{ contest: last, tournament: inTournament }] : []),
    ...(newest ? concededContestsIn(newest, player._id).map((contest) => ({ contest, tournament: true })) : []),
  ].filter(({ contest }) => !endedByOwnPress(contest, player._id));
  return Promise.all(
    ended.map(async ({ contest, tournament }) => {
      const playerId = opponentIn(contest, player._id);
      const opponent = { playerId, displayName: (await ctx.db.get(playerId))?.displayName ?? "" };
      // A match conceded before it was started has no row of its own to be named by.
      const id = contest.matchId ?? contest.draftId ?? `conceded-${playerId}-${contest.endedAt}`;
      return { about: "match" as const, id, tournament, contest: contestFor(contest, player._id, opponent) };
    }),
  );
}

/**
 * What ended lately without the signed-in player ending it, for the app to say once. The server does not know
 * what a player has watched and does not guess: the browser remembers what it has shown. It is worked out from
 * rows that are saved anyway, and says only how each one ended: never a creature, a skill or an event.
 * Null for someone who is signed out or has no player yet.
 */
export const endedWithoutYou = query({
  args: {},
  handler: async (ctx): Promise<EndedWithoutYou[] | null> => {
    const player = await findPlayer(ctx);
    if (!player) return null;
    return [...(await fightLostAtReset(ctx, player)), ...(await matchesEnded(ctx, player))];
  },
});
