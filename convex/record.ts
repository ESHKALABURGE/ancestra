import { v } from "convex/values";
import { otherSide, winnerByForfeit, type DraftSide } from "../packages/game-rules/src/pvp/draft.ts";
import {
  mostRecent,
  opponentIn,
  recordOf,
  resultFor,
  type ContestEnding,
  type ContestResult,
  type FinishedContest,
  type Tally,
} from "../packages/game-rules/src/pvp/record.ts";
import type { Doc, Id } from "./_generated/dataModel";
import { query, type QueryCtx } from "./_generated/server";
import { matchOfDraft } from "./matches";
import { RECENT_CONTESTS_SENT, RECORD_SETTINGS } from "./recordSettings";
import { findPlayer } from "./session";

// The win and loss record (card #129). The design is docs/design/pvp.md section 2.6, with 1.2, 2.4 and 2.5 for
// forfeits and 3.3 for tournament matches; section numbers below point there. What each kind of ending counts
// as is decided in ONE place, packages/game-rules/src/pvp/record.ts.
//
// - Nothing is saved for the record, and there is no table for it. Every finished contest is saved already:
//   a match that has a `result` (convex/matches.ts) and a draft that was forfeited before its match began
//   (convex/draft.ts). The record is worked out from those rows every time it is asked for, so it can never
//   disagree with them, and there is no count that could be added to twice.
// - The two never overlap: a match starts only from a complete draft, and a forfeited draft never has a match.
//   So each accepted challenge that ended is counted exactly once.
// - Everything here is a query. A query cannot write, so looking at a record can change nothing: no XP, no
//   energy, no EX (2.6, 2.7).
// - Any signed-in player may see any player's record. The design does not say so in one sentence: section 2.7
//   calls the record "only for bragging", and in the tournament the standings are worked out for everyone
//   (3.4, 3.5), and a tournament match counts on this same record (3.3).
// - A tournament match is an ordinary live match (3.3), so it is on this record like any other. One that was
//   conceded before it was started has no draft and no match, so it is read from the tournament itself, the
//   only row that knows of it. It "counts as a forfeit" (3.3). The tournament's own results are kept separately by the tournament card (#65), which can reuse
//   `finishedContestOfDraft` and the pure `recordOf` on just the tournament's contests.
// - Only how a contest ended is ever sent: never the battle, the seed, the events or a creature.

type Reader = Pick<QueryCtx, "db">;
type Draft = Doc<"drafts">;
type Match = Doc<"matches">;
type PlayerId = Id<"players">;

/**
 * Why a player forfeited, exactly as it is saved on the draft or the match. The record treats every reason
 * the same way, so a new reason on either table needs no change here.
 */
export type ContestForfeitReason =
  | NonNullable<Draft["forfeit"]>["by"][number]["reason"]
  | NonNullable<Match["result"]>["forfeitedBy"][number]["reason"]
  | "conceded";

export interface ContestForfeit {
  playerId: PlayerId;
  reason: ContestForfeitReason;
}

/** One finished contest as the server reads it from the saved rows. */
export interface SavedContest extends FinishedContest<PlayerId> {
  /** The draft of the accepted challenge. Null only for a tournament match conceded before it was started. */
  draftId: Id<"drafts"> | null;
  /** The match, when the contest got that far. Null when it ended in the draft. */
  matchId: Id<"matches"> | null;
  /** Who forfeited and why. Empty for a match that was played to the end. Both players when nobody won. */
  forfeitedBy: ContestForfeit[];
}

// ---------------------------------------------------------------------------------------------------------------
// What other server code may call
// ---------------------------------------------------------------------------------------------------------------

/**
 * A draft that was forfeited, as a finished contest: the player who forfeited lost and the other won
 * (1.2, 2.4, 2.5). Null for any other draft: one that is still going is not finished, and a complete one is
 * counted through its match.
 */
export function contestOfDraft(draft: Draft): SavedContest | null {
  if (draft.state !== "forfeited" || !draft.forfeit) return null;
  const playerOn = (side: DraftSide) => (side === "A" ? draft.playerAId : draft.playerBId);
  // The same answer the draft itself gives for who takes the wagers. Null when both forfeited at once.
  const winner = winnerByForfeit(draft.forfeit.by.map((each) => each.side));
  return {
    draftId: draft._id,
    matchId: null,
    playerAId: draft.playerAId,
    playerBId: draft.playerBId,
    how: "draftForfeited",
    winnerId: winner && playerOn(winner),
    loserId: winner && playerOn(otherSide(winner)),
    forfeitedBy: draft.forfeit.by.map(({ side, reason }) => ({ playerId: playerOn(side), reason })),
    endedAt: draft.forfeit.at,
    size: draft.size,
    wager: draft.wager,
  };
}

/**
 * A match that is over, as a finished contest. Null while it is still going.
 * `draft` is the match's own draft, which is where its size and wager live.
 * Only the fields named here are read: the battle, the seed and the events never are.
 */
export function contestOfMatch(
  match: Pick<Match, "_id" | "draftId" | "playerAId" | "playerBId" | "result">,
  draft: Pick<Draft, "size" | "wager">,
): SavedContest | null {
  const result = match.result;
  if (!result) return null;
  return {
    draftId: match.draftId,
    matchId: match._id,
    playerAId: match.playerAId,
    playerBId: match.playerBId,
    how: result.how === "played" ? "played" : "matchForfeited",
    winnerId: result.winnerId,
    loserId: result.loserId,
    forfeitedBy: result.forfeitedBy.map(({ playerId, reason }) => ({ playerId, reason })),
    endedAt: result.endedAt,
    size: draft.size,
    wager: draft.wager,
  };
}

/**
 * The finished contest that came from one draft: the forfeited draft itself, or its match once that is over.
 * Null when there is no such draft, or the draft or its match is still going.
 * This is the tournament card's way (#65) to read how one of its matches ended.
 */
export async function finishedContestOfDraft(ctx: Reader, draftId: Id<"drafts">): Promise<SavedContest | null> {
  const draft = await ctx.db.get(draftId);
  if (!draft) return null;
  if (draft.state !== "complete") return contestOfDraft(draft);
  const match = await matchOfDraft(ctx, draftId);
  return match && contestOfMatch(match, draft);
}

/** Every match of one tournament this player conceded, or was given because the other player conceded it (3.3). */
export const concededContestsIn = (tournament: Pick<Doc<"tournaments">, "fixtures" | "size">, playerId: PlayerId): SavedContest[] =>
  tournament.fixtures.flatMap(({ playerOneId, playerTwoId, conceded }): SavedContest[] => {
    if (!conceded || (playerOneId !== playerId && playerTwoId !== playerId)) return [];
    return [
      {
        draftId: null,
        matchId: null,
        playerAId: playerOneId,
        playerBId: playerTwoId,
        how: "conceded",
        winnerId: conceded.byId === playerOneId ? playerTwoId : playerOneId,
        loserId: conceded.byId,
        forfeitedBy: [{ playerId: conceded.byId, reason: "conceded" }],
        endedAt: conceded.at,
        size: tournament.size,
        wager: 0,
      },
    ];
  });

/** The same in every tournament. There are only ever a handful of tournaments, so all of them are read. */
async function concededContestsOf(ctx: Reader, playerId: PlayerId): Promise<SavedContest[]> {
  const tournaments = await ctx.db.query("tournaments").collect();
  return tournaments.flatMap((tournament) => concededContestsIn(tournament, playerId));
}

/**
 * Every finished contest one player has been part of, newest first: their matches that are over and their
 * drafts that were forfeited before the match began. A draft or a match that is still going is left out.
 */
export async function finishedContestsOf(ctx: Reader, playerId: PlayerId): Promise<SavedContest[]> {
  const drafts = [
    ...(await ctx.db.query("drafts").withIndex("by_player_a", (q) => q.eq("playerAId", playerId)).collect()),
    ...(await ctx.db.query("drafts").withIndex("by_player_b", (q) => q.eq("playerBId", playerId)).collect()),
  ];
  const matches = [
    ...(await ctx.db.query("matches").withIndex("by_player_a", (q) => q.eq("playerAId", playerId)).collect()),
    ...(await ctx.db.query("matches").withIndex("by_player_b", (q) => q.eq("playerBId", playerId)).collect()),
  ];
  // A match is between the two players of its draft, so its draft is always among this player's own.
  const draftById = new Map(drafts.map((draft) => [draft._id, draft]));
  const contests = [
    ...drafts.flatMap((draft) => contestOfDraft(draft) ?? []),
    ...(await concededContestsOf(ctx, playerId)),
    ...matches.flatMap((match) => {
      const draft = draftById.get(match.draftId);
      if (!draft) throw new Error("A match must have its draft.");
      return contestOfMatch(match, draft) ?? [];
    }),
  ];
  return mostRecent(contests, contests.length);
}

// ---------------------------------------------------------------------------------------------------------------
// What the browser may ask for
// ---------------------------------------------------------------------------------------------------------------

/** A player as the record names them. */
export interface RecordPlayer {
  playerId: PlayerId;
  displayName: string;
}

/** One finished contest in a player's record, told from that player's side. */
export interface RecordContest {
  /** Its draft. Null only for a tournament match that was conceded before it was started. */
  draftId: Id<"drafts"> | null;
  /** The match, when the contest got that far. Null when it ended in the draft. */
  matchId: Id<"matches"> | null;
  opponent: RecordPlayer;
  /**
   * What it counts as for the player whose record this is: "win", "loss", or "none" when it is left off their
   * record. It is counted in the totals exactly as it is shown here.
   */
  result: ContestResult;
  /**
   * How it ended. "played": to the end. "matchForfeited": a player forfeited the match.
   * "draftForfeited": a player forfeited during the draft, so the match never began.
   * "conceded": a player conceded a tournament match before it was started.
   */
  how: ContestEnding;
  /** Who forfeited and why. Empty when it was played to the end. Both players when nobody won. */
  forfeitedBy: ContestForfeit[];
  /** How many creatures each player was to bring: 1 for 1v1, up to 3 for 3v3. */
  size: number;
  /** The energy that was held from each player. */
  wager: number;
  /** When it ended, in milliseconds. */
  endedAt: number;
}

/** Everything the record screen is told about one player. */
export interface RecordView {
  /** Whose record this is. */
  player: RecordPlayer;
  /** True when it is the signed-in player's own. */
  yours: boolean;
  /** Their wins and losses against everyone. */
  total: Tally;
  /** One row for every other player in the game, in name order, with zeros for someone they have never met. */
  against: (RecordPlayer & Tally)[];
  /** Their most recent finished contests, newest first, at most `RECENT_CONTESTS_SENT` of them. */
  recent: RecordContest[];
}

/** A finished contest as one of its two players is told it. Each field is named, so nothing else about it can ever be sent by accident. */
export const contestFor = (contest: SavedContest, playerId: PlayerId, opponent: RecordPlayer): RecordContest => ({
  draftId: contest.draftId,
  matchId: contest.matchId,
  opponent,
  result: resultFor(contest, playerId, RECORD_SETTINGS),
  how: contest.how,
  forfeitedBy: contest.forfeitedBy,
  size: contest.size,
  wager: contest.wager,
  endedAt: contest.endedAt,
});

async function recordViewOf(ctx: Reader, player: Doc<"players">, viewerId: PlayerId): Promise<RecordView> {
  const everyone = await ctx.db.query("players").collect();
  const nameOf = new Map(everyone.map((each) => [each._id, each.displayName]));
  const shown = (playerId: PlayerId): RecordPlayer => ({ playerId, displayName: nameOf.get(playerId) ?? "" });
  const others = everyone
    .filter((each) => each._id !== player._id)
    .sort((a, b) => a.displayName.localeCompare(b.displayName))
    .map((each) => each._id);

  const contests = await finishedContestsOf(ctx, player._id);
  const record = recordOf(contests, player._id, RECORD_SETTINGS, others);
  return {
    player: shown(player._id),
    yours: player._id === viewerId,
    total: record.total,
    against: record.against.map(({ opponentId, wins, losses }) => ({ ...shown(opponentId), wins, losses })),
    recent: mostRecent(contests, RECENT_CONTESTS_SENT).map((contest) =>
      contestFor(contest, player._id, shown(opponentIn(contest, player._id))),
    ),
  };
}

/**
 * The signed-in player's own win and loss record: their totals, a row against every other player, and their
 * most recent finished contests. Null when nobody is signed in or they have no player yet.
 *
 * It reads the saved matches and drafts, so it runs again by itself when one of the player's contests ends.
 */
export const mine = query({
  args: {},
  handler: async (ctx): Promise<RecordView | null> => {
    const player = await findPlayer(ctx);
    return player && recordViewOf(ctx, player, player._id);
  },
});

/**
 * Any player's win and loss record, in the same shape as `mine`. Every signed-in player may see everyone's.
 * Null when nobody is signed in, the asker has no player yet, or there is no such player.
 */
export const ofPlayer = query({
  args: { playerId: v.string() },
  handler: async (ctx, { playerId }): Promise<RecordView | null> => {
    const viewer = await findPlayer(ctx);
    if (!viewer) return null;
    const id = ctx.db.normalizeId("players", playerId);
    const player = id && (await ctx.db.get(id));
    return player ? recordViewOf(ctx, player, viewer._id) : null;
  },
});
