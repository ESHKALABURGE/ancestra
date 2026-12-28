import type { WithoutSystemFields } from "convex/server";
import { ConvexError, v } from "convex/values";
import {
  cancelPassed,
  cancelVoteRefusal,
  cancelVotesNeeded,
  concedeRefusal,
  creaturesLost,
  fixtureStartRefusal,
  flipCoins,
  groupPairings,
  groupResultsOf,
  groupStageComplete,
  joinRefusal,
  leaveRefusal,
  nextStep,
  openRefusal,
  standingsOf,
  startRefusal,
  takeBackVoteRefusal,
  type FixtureNow,
  type FixtureStartRefusal,
  type FixtureStatus,
  type JoinRefusal,
  type LeaveRefusal,
  type OpenRefusal,
  type Stage,
  type Standing,
  type StartRefusal,
  type TournamentState,
  type VoteRefusal,
} from "../packages/game-rules/src/pvp/tournament.ts";
import type { Doc, Id } from "./_generated/dataModel";
import { mutation, query, type MutationCtx, type QueryCtx } from "./_generated/server";
import { canBeRead } from "./battles";
import { CHALLENGE_SETTINGS } from "./challengeSettings";
import { matchWithoutWager } from "./challenges";
import { creatureLocks } from "./creatureLock";
import { battleInMatch, matchOfDraft, sideIn } from "./matches";
import { isOnlineNow, isShownOnline } from "./presence";
import { finishedContestOfDraft, type ContestForfeitReason } from "./record";
import { asOfToday, findPlayer, moveToToday, playerForChange } from "./session";
import { PAST_TOURNAMENTS_SENT, TOURNAMENT_SETTINGS } from "./tournamentSettings";
import { tournamentSchema } from "./tournamentShape";

// The tournament (card #65). The design is docs/design/pvp.md section 3; section numbers below point there.
// The rules themselves are in packages/game-rules/src/pvp/tournament.ts. The standings screen is card #133:
// it reads `current` and `past`, at the bottom of this file.
//
// - The browser sends only a size, which tournament, and which of its matches. Who is acting is always whoever
//   is signed in. Everything else is decided here.
// - A TOURNAMENT MATCH IS AN ORDINARY ACCEPTED CHALLENGE WITH NO WAGER (3.3). `startMatch` makes one between
//   the two players (`matchWithoutWager` in convex/challenges.ts) and saves its id on the tournament's match.
//   From there the two players use the ordinary draft (convex/draft.ts) and match (convex/matches.ts): the same
//   rules, timers and forfeits, and it counts on the ordinary win and loss record (convex/record.ts) like any
//   other. Nothing in those files knows about tournaments, and none of them was changed for this card.
// - How a tournament match ended is NOT saved here. It has one home: the draft of that challenge, or the match
//   that came from the draft. It is read from there every time (`finishedContestOfDraft`). A draft is found
//   from the challenge id the tournament saved, through the `by_challenge` index that `drafts` already has.
//   Only a conceded match is saved here, because nothing was played and no other row knows about it.
// - HOW A TOURNAMENT MOVES ON. Nothing in the match or the draft tells the tournament that a match has ended.
//   Instead the standings, and who is due to play the final, are worked out from the saved contests whenever
//   they are asked for. What must be SAVED (a coin flip, the final, the champion with the final standings) is
//   saved by `saveProgress`, which every change here runs first and which any player's screen can run through
//   `check` when `current` says `needsCheck`. It is safe to run at any time, by anyone, any number of times.
//   This is the same way a draft saves a missed pick (`check` in convex/draft.ts).
// - No energy is ever read, held or moved here, and no wager cap is touched.

type Reader = Pick<QueryCtx, "db">;
type Tournament = Doc<"tournaments">;
type Saved = WithoutSystemFields<Tournament>;
type Fixture = Tournament["fixtures"][number];
type PlayerId = Id<"players">;

// A tournament that does not exist and an id that is not a tournament's get the same answer.
const NO_SUCH_TOURNAMENT = "There is no such tournament.";
const OVER = "This tournament is over.";
const CANCELLED = "This tournament was cancelled.";
const NOT_STARTED = "This tournament has not started yet.";
const ALREADY_STARTED = "This tournament has already started.";
const NO_SUCH_MATCH = "This tournament has no such match.";
const MATCH_OVER = "This match is already over.";

/** "1 creature", "3 creatures". */
const creatures = (count: number) => `${count} ${count === 1 ? "creature" : "creatures"}`;
/** "3v3". */
const versus = (size: number) => `${size}v${size}`;
/** "1v1, 2v2 or 3v3". */
function sizesInWords(): string {
  const names = [...CHALLENGE_SETTINGS.sizes].sort((a, b) => a - b).map(versus);
  return names.length === 1 ? names[0] : `${names.slice(0, -1).join(", ")} or ${names[names.length - 1]}`;
}
const tooFewCreatures = (size: number, owned: number) =>
  `A ${versus(size)} tournament needs ${creatures(size)} that can fight and you have ${owned}.`;

function openSentence(refusal: OpenRefusal, size: number, owned: number): string {
  switch (refusal) {
    case "oneIsOpen":
      return "A tournament is already open. Join that one, or wait until it is over.";
    case "oneIsRunning":
      return "A tournament is already running. Only one runs at a time.";
    case "noSuchSize":
      return `A match is ${sizesInWords()}.`;
    case "tooFewCreatures":
      return tooFewCreatures(size, owned);
  }
}

function joinSentence(refusal: JoinRefusal, size: number, owned: number): string {
  switch (refusal) {
    case "started":
      return "This tournament has already started, so nobody else can join it.";
    case "finished":
      return OVER;
    case "cancelled":
      return CANCELLED;
    case "alreadyIn":
      return "You are already in this tournament.";
    case "full":
      return `This tournament is full. It can have at most ${TOURNAMENT_SETTINGS.mostEntrants} players.`;
    case "tooFewCreatures":
      return tooFewCreatures(size, owned);
  }
}

function leaveSentence(refusal: LeaveRefusal): string {
  switch (refusal) {
    case "started":
      return "This tournament has started, so you cannot leave it. You can concede your matches, or vote to cancel it.";
    case "finished":
      return OVER;
    case "cancelled":
      return CANCELLED;
    case "notIn":
      return "You are not in this tournament.";
    case "openedIt":
      return "You opened this tournament, so you cannot leave it. You can cancel it instead.";
  }
}

/** `opener` is the name of the player who opened the tournament. */
function startSentence(refusal: StartRefusal, opener: string): string {
  switch (refusal) {
    case "started":
      return ALREADY_STARTED;
    case "finished":
      return OVER;
    case "cancelled":
      return CANCELLED;
    case "notTheOpener":
      return `Only ${opener}, who opened this tournament, can start it.`;
    case "tooFewEntrants":
      return `A tournament needs at least ${TOURNAMENT_SETTINGS.fewestEntrants} players. Wait for someone to join.`;
  }
}

/** Why one of the tournament's matches cannot be started, or conceded, by the player who tried. */
function fixtureSentence(refusal: FixtureStartRefusal, doing: "start" | "concede"): string {
  switch (refusal) {
    case "notStarted":
      return NOT_STARTED;
    case "finished":
      return OVER;
    case "cancelled":
      return CANCELLED;
    case "noSuchMatch":
      return NO_SUCH_MATCH;
    case "notYourMatch":
      return doing === "start" ? "Only the two players of a match can start it." : "You can only concede your own match.";
    case "matchStarted":
      return doing === "start"
        ? "This match has already started."
        : "This match has already started, so it cannot be conceded. You can forfeit it in the draft or in the match.";
    case "matchOver":
      return MATCH_OVER;
  }
}

function voteSentence(refusal: VoteRefusal): string {
  switch (refusal) {
    case "finished":
      return OVER;
    case "cancelled":
      return CANCELLED;
    case "notIn":
      return "Only a player in this tournament can vote to cancel it.";
    case "alreadyVoted":
      return "You have already voted to cancel this tournament.";
    case "notVoted":
      return "You have not voted to cancel this tournament.";
  }
}

// ---------------------------------------------------------------------------------------------------------------
// Reading what is saved
// ---------------------------------------------------------------------------------------------------------------

/**
 * How many creatures a player owns that can fight (3.2): theirs, not released, readable by the game (`canBeRead`)
 * and not locked (`creatureLocks`). The same count a challenge uses (2.2).
 */
async function creaturesThatCanFight(ctx: Reader, player: Doc<"players">): Promise<number> {
  const owned = await ctx.db
    .query("creatures")
    .withIndex("by_owner", (q) => q.eq("ownerId", player._id))
    .collect();
  const lockOf = await creatureLocks(ctx, player);
  return owned.filter((creature) => creature.releasedAt === undefined && canBeRead(creature.genes) && lockOf(creature) === null).length;
}

/** The tournament that is open or running, or null when there is none. Only one runs at a time (3.2). */
async function activeTournament(ctx: Reader): Promise<Tournament | null> {
  for (const state of ["open", "running"] as const) {
    const found = await ctx.db
      .query("tournaments")
      .withIndex("by_state", (q) => q.eq("state", state))
      .first();
    if (found) return found;
  }
  return null;
}

/** That one, or when there is none the last one that ended. Null when there has never been a tournament. */
const newestTournament = async (ctx: Reader): Promise<Tournament | null> => (await activeTournament(ctx)) ?? (await ctx.db.query("tournaments").order("desc").first());

/** Why a player forfeited a tournament match: as the draft or the match saved it, or by conceding it (3.3). */
export type FixtureForfeitReason = ContestForfeitReason | "conceded";

/** How one tournament match ended. */
export interface FixtureEnding {
  /**
   * "played": to the end. "matchForfeited": a player forfeited the match. "draftForfeited": a player forfeited
   * during the draft, so the match never began. "conceded": a player conceded it before it was started (3.3).
   */
  how: "played" | "matchForfeited" | "draftForfeited" | "conceded";
  /** Both null only when both players forfeited at the same moment, so nobody won. */
  winnerId: PlayerId | null;
  loserId: PlayerId | null;
  /** Who forfeited and why. Empty when it was played to the end. Both players when nobody won. */
  forfeitedBy: { playerId: PlayerId; reason: FixtureForfeitReason }[];
  /** When it ended, in milliseconds. */
  endedAt: number;
}

/** One match of a tournament as it stands right now, read from what is saved. */
interface FixtureRead {
  status: FixtureStatus;
  /** The draft and the match it has got to. Null before that. */
  draftId: Id<"drafts"> | null;
  matchId: Id<"matches"> | null;
  /** Null until it is over. */
  ending: FixtureEnding | null;
  /** How many creatures each of its two players lost, player one's first (3.4). Null until it is over. */
  lost: [number, number] | null;
}

/**
 * Where one tournament match stands and, once it is over, how it ended and how many creatures each player
 * lost. Nothing of this is saved on the tournament except a concession: the rest is read from the match's own
 * challenge, draft and match rows.
 *
 * THE KNOCKOUT COUNT (3.4) is read here, from the finished match's saved battle: how many of each player's
 * creatures were defeated. A player who forfeited or conceded "counts as losing every creature"
 * (`creaturesLost` in the tournament rules). Only the two numbers leave this function: never the battle.
 */
async function readFixture(ctx: Reader, size: number, fixture: Fixture): Promise<FixtureRead> {
  const players = [fixture.playerOneId, fixture.playerTwoId] as const;
  const notStarted: FixtureRead = { status: "notStarted", draftId: null, matchId: null, ending: null, lost: null };

  if (fixture.conceded) {
    const { byId, at } = fixture.conceded;
    const winnerId = byId === players[0] ? players[1] : players[0];
    return {
      status: "conceded",
      draftId: null,
      matchId: null,
      ending: { how: "conceded", winnerId, loserId: byId, forfeitedBy: [{ playerId: byId, reason: "conceded" }], endedAt: at },
      lost: creaturesLost(size, null, [byId === players[0], byId === players[1]]),
    };
  }

  const challengeId = fixture.challengeId;
  if (!challengeId) return notStarted;
  const draft = await ctx.db
    .query("drafts")
    .withIndex("by_challenge", (q) => q.eq("challengeId", challengeId))
    .unique();
  if (!draft) {
    // Started, and neither player has opened the draft yet. An accepted challenge never ends without a draft
    // (see convex/wagerCaps.ts), so if it were somehow gone the match would simply be there to start again.
    return (await ctx.db.get(challengeId)) ? { ...notStarted, status: "drafting" } : notStarted;
  }

  const contest = await finishedContestOfDraft(ctx, draft._id);
  if (!contest) {
    const match = draft.state === "complete" ? await matchOfDraft(ctx, draft._id) : null;
    return { status: draft.state === "complete" ? "playing" : "drafting", draftId: draft._id, matchId: match?._id ?? null, ending: null, lost: null };
  }

  const match = contest.matchId && (await ctx.db.get(contest.matchId));
  const battle = match ? battleInMatch(match) : null;
  const defeatedOf = (playerId: PlayerId): number =>
    match && battle ? battle.fighters.filter((fighter) => fighter.side === sideIn(match, playerId) && fighter.defeated).length : 0;
  const forfeited = (playerId: PlayerId) => contest.forfeitedBy.some((each) => each.playerId === playerId);
  return {
    status: "finished",
    draftId: draft._id,
    matchId: contest.matchId,
    ending: {
      how: contest.how,
      winnerId: contest.winnerId,
      loserId: contest.loserId,
      forfeitedBy: contest.forfeitedBy.map(({ playerId, reason }) => ({ playerId, reason })),
      endedAt: contest.endedAt,
    },
    lost: creaturesLost(size, battle ? [defeatedOf(players[0]), defeatedOf(players[1])] : null, [forfeited(players[0]), forfeited(players[1])]),
  };
}

const readFixtures = (ctx: Reader, tournament: Tournament): Promise<FixtureRead[]> =>
  Promise.all(tournament.fixtures.map((fixture) => readFixture(ctx, tournament.size, fixture)));

/** A tournament's matches as the tournament rules read them. */
const asRulesReadThem = (tournament: Tournament, reads: readonly FixtureRead[]): FixtureNow<PlayerId>[] =>
  tournament.fixtures.map((fixture, index) => {
    const { ending, lost } = reads[index];
    return {
      stage: fixture.stage,
      players: [fixture.playerOneId, fixture.playerTwoId],
      result: ending && lost ? { winnerId: ending.winnerId, lost } : null,
    };
  });

/** The saved coin flips, by player (3.4). */
const coinFlipsOf = (tournament: Tournament) => new Map(tournament.coinFlips.map((flip) => [flip.playerId, flip.number]));

// ---------------------------------------------------------------------------------------------------------------
// Saving
// ---------------------------------------------------------------------------------------------------------------

/** Saves a change to a tournament. Whatever is saved is checked against the tournament's shape first. */
async function save(ctx: MutationCtx, tournament: Tournament, change: Partial<Saved>): Promise<Tournament> {
  const { _id, _creationTime, ...kept } = tournament;
  const changed = { ...kept, ...change } satisfies Saved;
  tournamentSchema.parse(changed);
  await ctx.db.replace(_id, changed);
  return (await ctx.db.get(_id))!;
}

/**
 * THE one place a running tournament moves on (3.1, 3.4, 3.5). It reads how the tournament's matches have
 * ended and saves whatever is due, one step at a time (`nextStep` in the tournament rules):
 * - when the group stage is over, the coin flips for any tie nothing else settled, then the final;
 * - when the final has been won, the champion and the final standings, and the tournament is finished.
 *
 * It is safe to call at any time and any number of times: when nothing is due it saves nothing. Every change
 * to a tournament calls it first, so nothing here ever works from a tournament that is a step behind.
 */
async function saveProgress(ctx: MutationCtx, saved: Tournament, now: number): Promise<Tournament> {
  let tournament = saved;
  while (tournament.state === "running") {
    const fixtures = asRulesReadThem(tournament, await readFixtures(ctx, tournament));
    const due = nextStep(tournament.entrantIds, fixtures, coinFlipsOf(tournament), TOURNAMENT_SETTINGS);
    if (due.step === "wait") break;
    if (due.step === "flipCoins") {
      // The server's own dice, drawn once and kept, so the order they give never changes (3.4).
      const flips = flipCoins(due.ties, Math.random).map((flip) => ({ ...flip, at: now }));
      tournament = await save(ctx, tournament, { coinFlips: [...tournament.coinFlips, ...flips] });
    } else if (due.step === "addFinal") {
      const [playerOneId, playerTwoId] = due.players;
      const final: Fixture = { stage: "final", playerOneId, playerTwoId };
      tournament = await save(ctx, tournament, { fixtures: [...tournament.fixtures, final] });
    } else {
      // Kept for good (3.5): this is the record of the tournament, so it is saved and never worked out again.
      tournament = await save(ctx, tournament, { state: "finished", finishedAt: now, championId: due.championId, finalStandings: due.standings });
    }
  }
  return tournament;
}

/** Cancels a tournament if enough of its entrants agree (3.2). A cancelled tournament has no champion. */
async function cancelIfAgreed(ctx: MutationCtx, tournament: Tournament, now: number): Promise<Tournament> {
  const active = tournament.state === "open" || tournament.state === "running";
  if (!active || !cancelPassed(tournament.entrantIds.length, tournament.cancelVotes.length)) return tournament;
  return save(ctx, tournament, { state: "cancelled", cancelledAt: now });
}

/** The tournament a change is for, brought up to date first. A missing one is refused. */
async function tournamentForChange(ctx: MutationCtx, id: string, now: number): Promise<Tournament> {
  const tournamentId = ctx.db.normalizeId("tournaments", id);
  const tournament = tournamentId && (await ctx.db.get(tournamentId));
  if (!tournament) throw new ConvexError(NO_SUCH_TOURNAMENT);
  return saveProgress(ctx, tournament, now);
}

// ---------------------------------------------------------------------------------------------------------------
// What the browser may change
// ---------------------------------------------------------------------------------------------------------------

/** What every change to a tournament answers with. The screen reads everything else from `current`. */
export interface TournamentStatus {
  tournamentId: Id<"tournaments">;
  state: TournamentState;
}

const statusOf = (tournament: Tournament): TournamentStatus => ({ tournamentId: tournament._id, state: tournament.state });

/**
 * Opens a tournament (3.2). Any player can. They name the size, which is used for every match, and they are
 * its first entrant, so they need enough creatures that can fight for that size. Only one tournament is open
 * or running at a time.
 */
export const open = mutation({
  args: { size: v.number() },
  handler: async (ctx, { size }): Promise<TournamentStatus> => {
    const you = await playerForChange(ctx);
    const now = Date.now();
    // A tournament whose final has just been won is finished first, so that a new one can be opened.
    const active = await activeTournament(ctx);
    const current = active && (await saveProgress(ctx, active, now));
    const owned = await creaturesThatCanFight(ctx, you);
    const refusal = openRefusal(current?.state ?? null, size, CHALLENGE_SETTINGS.sizes, owned);
    if (refusal) throw new ConvexError(openSentence(refusal, size, owned));

    const opened = {
      openedById: you._id,
      size,
      entrantIds: [you._id],
      state: "open",
      fixtures: [],
      coinFlips: [],
      cancelVotes: [],
      openedAt: now,
    } satisfies Saved;
    tournamentSchema.parse(opened);
    return { tournamentId: await ctx.db.insert("tournaments", opened), state: "open" };
  },
});

/** Joins a tournament that is open (3.2). The player needs enough creatures that can fight for its size. */
export const join = mutation({
  args: { tournamentId: v.string() },
  handler: async (ctx, { tournamentId }): Promise<TournamentStatus> => {
    const you = await playerForChange(ctx);
    const tournament = await tournamentForChange(ctx, tournamentId, Date.now());
    const owned = await creaturesThatCanFight(ctx, you);
    const refusal = joinRefusal(tournament, you._id, owned, TOURNAMENT_SETTINGS);
    if (refusal) throw new ConvexError(joinSentence(refusal, tournament.size, owned));
    return statusOf(await save(ctx, tournament, { entrantIds: [...tournament.entrantIds, you._id] }));
  },
});

/**
 * Leaves a tournament that is still open. It costs nothing. The player's vote to cancel, if they gave one,
 * goes with them. With fewer entrants fewer votes are needed, so the votes that are left are counted again.
 */
export const leave = mutation({
  args: { tournamentId: v.string() },
  handler: async (ctx, { tournamentId }): Promise<TournamentStatus> => {
    const you = await playerForChange(ctx);
    const now = Date.now();
    const tournament = await tournamentForChange(ctx, tournamentId, now);
    const refusal = leaveRefusal(tournament, you._id);
    if (refusal) throw new ConvexError(leaveSentence(refusal));
    const left = await save(ctx, tournament, {
      entrantIds: tournament.entrantIds.filter((id) => id !== you._id),
      cancelVotes: tournament.cancelVotes.filter((vote) => vote.playerId !== you._id),
    });
    return statusOf(await cancelIfAgreed(ctx, left, now));
  },
});

/**
 * Starts the tournament (3.2). Only the player who opened it can, once at least one other player has joined.
 * This fixes who is in it and the matches of the group stage: everyone plays everyone once (3.1). With two
 * entrants there is no group stage, and the final is there at once.
 */
export const start = mutation({
  args: { tournamentId: v.string() },
  handler: async (ctx, { tournamentId }): Promise<TournamentStatus> => {
    const you = await playerForChange(ctx);
    const now = Date.now();
    const tournament = await tournamentForChange(ctx, tournamentId, now);
    const refusal = startRefusal(tournament, you._id, TOURNAMENT_SETTINGS);
    if (refusal) {
      const opener = await ctx.db.get(tournament.openedById);
      throw new ConvexError(startSentence(refusal, opener?.displayName ?? "the player"));
    }
    const fixtures = groupPairings(tournament.entrantIds, TOURNAMENT_SETTINGS).map(
      ([playerOneId, playerTwoId]): Fixture => ({ stage: "group", playerOneId, playerTwoId }),
    );
    const started = await save(ctx, tournament, { state: "running", startedAt: now, fixtures });
    return statusOf(await saveProgress(ctx, started, now));
  },
});

/** A match of a tournament by its place in the list, or null when there is none there. */
const fixtureAt = (tournament: Tournament, place: number): Fixture | null =>
  (Number.isInteger(place) ? tournament.fixtures[place] : undefined) ?? null;

/** How long one player's "ready" waits for the other's: as long as a challenge waits for its answer (2.3). */
const READY_SECONDS = CHALLENGE_SETTINGS.offerSeconds;

/** The player waiting for the other to be ready, and until when. Null when nobody is, or it has lapsed. */
function readyNow(fixture: Fixture, now: number): { byId: PlayerId; until: number } | null {
  if (!fixture.ready) return null;
  const until = fixture.ready.at + READY_SECONDS * 1000;
  return now < until ? { byId: fixture.ready.byId, until } : null;
}

const otherPlayerOf = (fixture: Fixture, playerId: PlayerId): PlayerId =>
  fixture.playerOneId === playerId ? fixture.playerTwoId : fixture.playerOneId;

/**
 * Says the signed-in player is ready to play one of the tournament's matches (3.3). `fixture` is the match's
 * place in the tournament's list, as `current` gives it.
 *
 * The match starts when BOTH of its players have said so, the second within `READY_SECONDS` of the first. So
 * nobody can start one while the other is away and win on a missed pick. The first is only noted: `challengeId`
 * is then null. It lapses by itself, and saying it again starts the time afresh.
 *
 * The other player must be online, and both must be free: not in a fight, a draft, a match or another
 * challenge, exactly as for any challenge (2.1). The two then have an accepted challenge with no wager, and play it with the ordinary draft
 * (`draft.check`, `draft.pick`) and match (`matches.start`, `matches.move`). No energy is held or moved.
 *
 * Whether each player owns enough creatures is not checked here. A player who cannot field a full team
 * forfeits the match in its draft (3.3), which the draft already does for every match.
 */
export const startMatch = mutation({
  args: { tournamentId: v.string(), fixture: v.number() },
  handler: async (ctx, { tournamentId, fixture: place }): Promise<TournamentStatus & { fixture: number; challengeId: Id<"challenges"> | null }> => {
    const you = await playerForChange(ctx);
    const now = Date.now();
    const tournament = await tournamentForChange(ctx, tournamentId, now);
    const fixture = fixtureAt(tournament, place);
    const status = fixture && (await readFixture(ctx, tournament.size, fixture)).status;
    const refusal = fixtureStartRefusal(tournament, fixture && status && { players: [fixture.playerOneId, fixture.playerTwoId], status }, you._id);
    if (refusal || !fixture) throw new ConvexError(fixtureSentence(refusal ?? "noSuchMatch", "start"));

    const saved = await ctx.db.get(otherPlayerOf(fixture, you._id));
    if (!saved) throw new Error("A tournament match must have two players.");
    const they = await moveToToday(ctx, saved);
    const match = await matchWithoutWager(ctx, you, they, tournament.size, now, isOnlineNow);
    if (match.refusal) throw new ConvexError(match.refusal);

    const { ready: _ready, ...unready } = fixture;
    const bothReady = readyNow(fixture, now)?.byId === they._id;
    const challengeId = bothReady ? await match.accept(ctx) : null;
    const next: Fixture = challengeId ? { ...unready, challengeId, startedAt: now } : { ...unready, ready: { byId: you._id, at: now } };
    const fixtures = tournament.fixtures.map((each, index): Fixture => (index === place ? next : each));
    return { ...statusOf(await save(ctx, tournament, { fixtures })), fixture: place, challengeId };
  },
});

/**
 * Concedes one of the signed-in player's own matches that has not been started (3.3). It counts as their
 * forfeit: the other player has the win, and the player who conceded counts as having lost every creature.
 * A match that has been started is forfeited in the draft (`draft.leave`) or in the match (`matches.forfeit`).
 *
 * It counts in the tournament and on both players' ordinary win and loss record (3.3). It has no draft and no
 * match, so the record reads it from the tournament itself (`concededContestsIn` in convex/record.ts).
 */
export const concede = mutation({
  args: { tournamentId: v.string(), fixture: v.number() },
  handler: async (ctx, { tournamentId, fixture: place }): Promise<TournamentStatus> => {
    const you = await playerForChange(ctx);
    const now = Date.now();
    const tournament = await tournamentForChange(ctx, tournamentId, now);
    const fixture = fixtureAt(tournament, place);
    const status = fixture && (await readFixture(ctx, tournament.size, fixture)).status;
    const refusal = concedeRefusal(tournament, fixture && status && { players: [fixture.playerOneId, fixture.playerTwoId], status }, you._id);
    if (refusal || !fixture) throw new ConvexError(fixtureSentence(refusal ?? "noSuchMatch", "concede"));

    const { stage, playerOneId, playerTwoId } = fixture;
    const conceded: Fixture = { stage, playerOneId, playerTwoId, conceded: { byId: you._id, at: now } };
    const fixtures = tournament.fixtures.map((each, index) => (index === place ? conceded : each));
    // A conceded match may be the last of the group stage, or the final itself.
    return statusOf(await saveProgress(ctx, await save(ctx, tournament, { fixtures }), now));
  },
});

/** What a vote to cancel answers with. */
export interface CancelVoteStatus extends TournamentStatus {
  /** How many entrants agree to cancel right now, and how many must (3.2). */
  votes: number;
  votesNeeded: number;
}

const voteStatusOf = (tournament: Tournament): CancelVoteStatus => ({
  ...statusOf(tournament),
  votes: tournament.cancelVotes.length,
  votesNeeded: cancelVotesNeeded(tournament.entrantIds.length),
});

/**
 * Votes to cancel the tournament (3.2). Only its entrants vote. It is cancelled at once when more than half
 * of them agree; with only two entrants, either one cancels it. A cancelled tournament has no champion.
 *
 * A match of it that is being played at that moment is left alone: it goes on as an ordinary match with no wager.
 */
export const voteToCancel = mutation({
  args: { tournamentId: v.string() },
  handler: async (ctx, { tournamentId }): Promise<CancelVoteStatus> => {
    const you = await playerForChange(ctx);
    const now = Date.now();
    const tournament = await tournamentForChange(ctx, tournamentId, now);
    const voters = tournament.cancelVotes.map((vote) => vote.playerId);
    const refusal = cancelVoteRefusal(tournament, voters, you._id);
    if (refusal) throw new ConvexError(voteSentence(refusal));
    const voted = await save(ctx, tournament, { cancelVotes: [...tournament.cancelVotes, { playerId: you._id, at: now }] });
    return voteStatusOf(await cancelIfAgreed(ctx, voted, now));
  },
});

/** Takes back the signed-in player's vote to cancel, while the tournament is still open or running. */
export const takeBackVote = mutation({
  args: { tournamentId: v.string() },
  handler: async (ctx, { tournamentId }): Promise<CancelVoteStatus> => {
    const you = await playerForChange(ctx);
    const tournament = await tournamentForChange(ctx, tournamentId, Date.now());
    const voters = tournament.cancelVotes.map((vote) => vote.playerId);
    const refusal = takeBackVoteRefusal(tournament, voters, you._id);
    if (refusal) throw new ConvexError(voteSentence(refusal));
    return voteStatusOf(await save(ctx, tournament, { cancelVotes: tournament.cancelVotes.filter((vote) => vote.playerId !== you._id) }));
  },
});

/**
 * Looks at the tournament that is open or running and saves what is due (see `saveProgress`): the coin flips
 * and the final once the group stage is over, and the champion once the final has been won. Null when no
 * tournament is open or running.
 *
 * Safe to call at any time, by any signed-in player, as often as they like. The tournament screen calls it
 * when `current` says `needsCheck`. It takes nothing from the browser and can only save what the saved
 * matches already say.
 */
export const check = mutation({
  args: {},
  handler: async (ctx): Promise<TournamentStatus | null> => {
    await playerForChange(ctx);
    const active = await activeTournament(ctx);
    return active && statusOf(await saveProgress(ctx, active, Date.now()));
  },
});

// ---------------------------------------------------------------------------------------------------------------
// What the browser may ask for
// ---------------------------------------------------------------------------------------------------------------

/** A player as the tournament names them. */
export interface TournamentPlayer {
  playerId: PlayerId;
  displayName: string;
}

/** Whether the signed-in player may do one thing right now, and if not, why. */
export interface Allowed {
  allowed: boolean;
  /** Why not, in plain words. Null when they may. */
  reason: string | null;
}

const allowedUnless = (reason: string | null): Allowed => ({ allowed: reason === null, reason });

/** One match of a tournament as every player sees it. */
export interface FixtureView {
  /** Its place in the tournament's list, from 0. Pass it back to `startMatch` or `concede`. It never changes. */
  fixture: number;
  /** "group": one match of everyone against everyone. "final": a match for the title. */
  stage: Stage;
  /**
   * Its two players. `creaturesLost` is how many of their creatures each lost in it, for the knockout
   * difference (3.4): a player who forfeited or conceded counts as losing every creature. Null until it is over.
   */
  players: [TournamentPlayer & { creaturesLost: number | null }, TournamentPlayer & { creaturesLost: number | null }];
  /**
   * "notStarted"; "drafting" once both have said they are ready; "playing" once both teams are picked;
   * "finished" once it was played to the end or forfeited; "conceded" when a player conceded it unplayed.
   */
  status: FixtureStatus;
  /** True when the signed-in player is one of the two. */
  yours: boolean;
  /**
   * The player who has said they are ready and is waiting for the other, and the moment it lapses. Null when
   * nobody is. Nothing changes on the server when it lapses, so the screen goes by `until` as well.
   */
  ready: (TournamentPlayer & { yours: boolean; until: number }) | null;
  /** When both were ready and it started, in milliseconds. Null until then. */
  startedAt: number | null;
  /** The draft and the match it has got to, for the ordinary draft and match screens. Null before that. */
  draftId: Id<"drafts"> | null;
  matchId: Id<"matches"> | null;
  /** Who won and how. Null until it is over. */
  result: FixtureEnding | null;
  /** Whether the signed-in player may say they are ready right now, or concede it, and if not why. */
  start: Allowed;
  concede: Allowed;
}

/** One player's line in the standings, with their name. See `Standing` in the tournament rules for each field. */
export type StandingView = Standing<PlayerId> & { displayName: string };

/** Everything the tournament screen is told. */
export interface TournamentView {
  tournamentId: Id<"tournaments">;
  /** "open" for joining, "running", "finished" with a champion, or "cancelled". */
  state: TournamentState;
  /** How many creatures each player brings to every match: 1 for 1v1, up to 3 for 3v3. */
  size: number;
  openedBy: TournamentPlayer;
  /** Its players, in the order they joined. */
  entrants: TournamentPlayer[];
  /** How few and how many players a tournament can have (3.1). */
  fewestEntrants: number;
  mostEntrants: number;
  /** What the signed-in player may do with the tournament itself. */
  you: {
    /** True when they are one of its entrants. */
    entered: boolean;
    join: Allowed;
    leave: Allowed;
    start: Allowed;
    voteToCancel: Allowed;
    takeBackVote: Allowed;
  };
  /** Its matches: the group stage, then the final. Empty while it is open. */
  fixtures: FixtureView[];
  /** How long one player's "ready" waits for the other's. */
  readySeconds: number;
  /** True once every match of the group stage is over. Always true with two entrants, who have none. */
  groupStageComplete: boolean;
  /**
   * The standings, top first (3.4). While it is running, or after it was cancelled: the group stage as it
   * stands, worked out from the finished matches. Once it is finished: the final standings that were saved,
   * with the champion first and the other finalist second. Empty until it has started.
   */
  standings: StandingView[];
  /**
   * Every coin flip the server made to settle a tie (3.4), for everyone to see: the number each player was
   * given, the higher number placed first, and when. Empty when no tie needed one.
   */
  coinFlips: (TournamentPlayer & { number: number; at: number })[];
  /** Who agrees to cancel right now, and how many entrants must (3.2). */
  cancel: { votes: (TournamentPlayer & { at: number })[]; votesNeeded: number };
  /** The champion. Null unless it is finished. */
  champion: TournamentPlayer | null;
  /**
   * True when the saved matches say the tournament is due to move on and that has not been saved yet: the
   * coin flips and the final after the group stage, or the champion after the final. The screen calls `check`.
   */
  needsCheck: boolean;
  /** In milliseconds. Each is null until it has happened. */
  openedAt: number;
  startedAt: number | null;
  finishedAt: number | null;
  cancelledAt: number | null;
}

type Names = ReadonlyMap<PlayerId, string>;

async function everyName(ctx: Reader): Promise<Names> {
  return new Map((await ctx.db.query("players").collect()).map((player) => [player._id, player.displayName]));
}
const shown = (names: Names, playerId: PlayerId): TournamentPlayer => ({ playerId, displayName: names.get(playerId) ?? "" });

/**
 * One match as it is sent to a browser. Each field is named, so nothing else about a draft or a match can be
 * sent by accident: never a battle, a seed or an event.
 */
async function fixtureViewOf(
  ctx: QueryCtx,
  tournament: Tournament,
  place: number,
  read: FixtureRead,
  viewer: Doc<"players">,
  names: Names,
  now: number,
): Promise<FixtureView> {
  const fixture = tournament.fixtures[place];
  const players = [fixture.playerOneId, fixture.playerTwoId] as const;
  const asked = { players, status: read.status };
  const cannotStart = fixtureStartRefusal(tournament, asked, viewer._id);
  const cannotConcede = concedeRefusal(tournament, asked, viewer._id);

  // The rules allow it. Whether the two are free right now is asked the same way a challenge asks it (2.1).
  let busy: string | null = null;
  if (cannotStart === null) {
    const other = await ctx.db.get(otherPlayerOf(fixture, viewer._id));
    busy = other ? (await matchWithoutWager(ctx, viewer, asOfToday(other, now), tournament.size, now, isShownOnline)).refusal : NO_SUCH_MATCH;
  }
  const waiting = read.status === "notStarted" ? readyNow(fixture, now) : null;
  const startReason = cannotStart ? fixtureSentence(cannotStart, "start") : busy;

  return {
    fixture: place,
    stage: fixture.stage,
    players: [
      { ...shown(names, players[0]), creaturesLost: read.lost?.[0] ?? null },
      { ...shown(names, players[1]), creaturesLost: read.lost?.[1] ?? null },
    ],
    status: read.status,
    yours: players.includes(viewer._id),
    ready: waiting && { ...shown(names, waiting.byId), yours: waiting.byId === viewer._id, until: waiting.until },
    startedAt: fixture.startedAt ?? null,
    draftId: read.draftId,
    matchId: read.matchId,
    result: read.ending,
    start: allowedUnless(startReason),
    concede: allowedUnless(cannotConcede && fixtureSentence(cannotConcede, "concede")),
  };
}

async function viewOf(ctx: QueryCtx, tournament: Tournament, viewer: Doc<"players">, now: number, reads: readonly FixtureRead[]): Promise<TournamentView> {
  const names = await everyName(ctx);
  const fixtures = asRulesReadThem(tournament, reads);
  const coinFlips = coinFlipsOf(tournament);
  const withName = (row: Standing<PlayerId>): StandingView => ({ ...row, displayName: names.get(row.playerId) ?? "" });

  // A tournament that never started has no standings. A finished one shows the standings it saved.
  const started = tournament.startedAt !== undefined;
  const standings = tournament.finalStandings ?? (started ? standingsOf(tournament.entrantIds, groupResultsOf(fixtures), coinFlips, TOURNAMENT_SETTINGS) : []);
  const due = tournament.state === "running" ? nextStep(tournament.entrantIds, fixtures, coinFlips, TOURNAMENT_SETTINGS) : null;

  const owned = await creaturesThatCanFight(ctx, viewer);
  const voters = tournament.cancelVotes.map((vote) => vote.playerId);
  const cannot = {
    join: joinRefusal(tournament, viewer._id, owned, TOURNAMENT_SETTINGS),
    leave: leaveRefusal(tournament, viewer._id),
    start: startRefusal(tournament, viewer._id, TOURNAMENT_SETTINGS),
    vote: cancelVoteRefusal(tournament, voters, viewer._id),
    takeBack: takeBackVoteRefusal(tournament, voters, viewer._id),
  };

  return {
    tournamentId: tournament._id,
    state: tournament.state,
    size: tournament.size,
    openedBy: shown(names, tournament.openedById),
    entrants: tournament.entrantIds.map((playerId) => shown(names, playerId)),
    fewestEntrants: TOURNAMENT_SETTINGS.fewestEntrants,
    mostEntrants: TOURNAMENT_SETTINGS.mostEntrants,
    you: {
      entered: tournament.entrantIds.includes(viewer._id),
      join: allowedUnless(cannot.join && joinSentence(cannot.join, tournament.size, owned)),
      leave: allowedUnless(cannot.leave && leaveSentence(cannot.leave)),
      start: allowedUnless(cannot.start && startSentence(cannot.start, names.get(tournament.openedById) ?? "the player")),
      voteToCancel: allowedUnless(cannot.vote && voteSentence(cannot.vote)),
      takeBackVote: allowedUnless(cannot.takeBack && voteSentence(cannot.takeBack)),
    },
    fixtures: await Promise.all(reads.map((read, place) => fixtureViewOf(ctx, tournament, place, read, viewer, names, now))),
    readySeconds: READY_SECONDS,
    groupStageComplete: started && groupStageComplete(fixtures),
    standings: standings.map(withName),
    coinFlips: tournament.coinFlips.map(({ playerId, number, at }) => ({ ...shown(names, playerId), number, at })),
    cancel: {
      votes: tournament.cancelVotes.map(({ playerId, at }) => ({ ...shown(names, playerId), at })),
      votesNeeded: cancelVotesNeeded(tournament.entrantIds.length),
    },
    champion: tournament.championId ? shown(names, tournament.championId) : null,
    needsCheck: due !== null && due.step !== "wait",
    openedAt: tournament.openedAt,
    startedAt: tournament.startedAt ?? null,
    finishedAt: tournament.finishedAt ?? null,
    cancelledAt: tournament.cancelledAt ?? null,
  };
}

/**
 * The tournament screen's one question: the tournament that is open or running, or, when there is none, the
 * last one, finished or cancelled. Every signed-in player sees the same tournament, whether they are in it or
 * not; only `you`, and each match's `yours`, `start` and `concede`, are about the player who is asking.
 * Null when nobody is signed in, they have no player yet, or there has never been a tournament.
 *
 * It reads the saved drafts and matches of the tournament's own matches, so it runs again by itself when one
 * of them moves on or ends.
 *
 * Never sent: a battle, a seed, an event, a creature, or anything else from inside a match. A match shows
 * only who won, how, and how many creatures each player lost.
 */
export const current = query({
  args: {},
  handler: async (ctx): Promise<TournamentView | null> => {
    const saved = await findPlayer(ctx);
    if (!saved) return null;
    const now = Date.now();
    const tournament = await newestTournament(ctx);
    return tournament && viewOf(ctx, tournament, asOfToday(saved, now), now, await readFixtures(ctx, tournament));
  },
});

/** What calls a player to the tournament from any page: the part of `TournamentView` that needs nothing from inside a match. */
export type TournamentCall = Pick<TournamentView, "tournamentId" | "state" | "size" | "openedBy" | "entrants" | "mostEntrants" | "you" | "coinFlips" | "champion" | "needsCheck" | "finishedAt"> & {
  fixtures: Pick<FixtureView, "fixture" | "stage" | "status" | "yours" | "ready">[];
};

/**
 * The same tournament as `current`, for the calls on every page of the game. A match holds its whole battle, up to
 * 100 KB, and this is asked again at every step that anybody walks. So a tournament that is over is answered from its
 * own row alone, for as long as it is the last one. Only while one is running are its matches read, to say what is due.
 */
export const forCalls = query({
  args: {},
  handler: async (ctx): Promise<TournamentCall | null> => {
    const saved = await findPlayer(ctx);
    if (!saved) return null;
    const now = Date.now();
    const tournament = await newestTournament(ctx);
    if (!tournament) return null;
    const reads = tournament.state === "running" ? await readFixtures(ctx, tournament) : tournament.fixtures.map((): FixtureRead => ({ status: "finished", draftId: null, matchId: null, ending: null, lost: null }));
    const { tournamentId, state, size, openedBy, entrants, mostEntrants, you, coinFlips, champion, needsCheck, finishedAt, fixtures } = await viewOf(ctx, tournament, asOfToday(saved, now), now, reads);
    return {
      tournamentId, state, size, openedBy, entrants, mostEntrants, you, coinFlips, champion, needsCheck, finishedAt,
      fixtures: fixtures.map(({ fixture, stage, status, yours, ready }) => ({ fixture, stage, status, yours, ready })),
    };
  },
});

/** What the screen for opening a tournament is told. */
export interface OpeningView {
  /** Whether a tournament can be opened at all right now: not while one is open or running (3.2). */
  open: Allowed;
  /** The sizes the signed-in player owns enough creatures for, smallest first: 1 for 1v1, up to 3 for 3v3. */
  sizes: number[];
  /** How few and how many players a tournament can have (3.1). */
  fewestEntrants: number;
  mostEntrants: number;
}

/**
 * Whether the signed-in player can open a tournament right now, and at which sizes (3.2).
 * Null when nobody is signed in or they have no player yet.
 */
export const opening = query({
  args: {},
  handler: async (ctx): Promise<OpeningView | null> => {
    const player = await findPlayer(ctx);
    if (!player) return null;
    const active = await activeTournament(ctx);
    const owned = await creaturesThatCanFight(ctx, player);
    const sizes = [...CHALLENGE_SETTINGS.sizes].sort((a, b) => a - b);
    const refusalFor = (size: number) => openRefusal(active?.state ?? null, size, CHALLENGE_SETTINGS.sizes, owned);
    // With no size the player has enough creatures for, the reason is told for the smallest size.
    const allowed = sizes.filter((size) => refusalFor(size) === null);
    const refusal = allowed.length > 0 ? null : refusalFor(sizes[0]);
    return {
      open: allowedUnless(refusal && openSentence(refusal, sizes[0], owned)),
      sizes: allowed,
      fewestEntrants: TOURNAMENT_SETTINGS.fewestEntrants,
      mostEntrants: TOURNAMENT_SETTINGS.mostEntrants,
    };
  },
});

/** One past tournament, as the list of them shows it. */
export interface PastTournament {
  tournamentId: Id<"tournaments">;
  /** "finished" with a champion, or "cancelled" after it had started. */
  state: "finished" | "cancelled";
  size: number;
  /** Its players, in the order they joined. */
  entrants: TournamentPlayer[];
  /** Null for a cancelled tournament: it has no champion (3.2). */
  champion: TournamentPlayer | null;
  /** The final standings that were saved when it finished, champion first (3.5). Empty for a cancelled one. */
  standings: StandingView[];
  /** In milliseconds. `endedAt` is when it finished or was cancelled. */
  openedAt: number;
  startedAt: number;
  endedAt: number;
}

/**
 * Past tournaments, newest first, at most `PAST_TOURNAMENTS_SENT` of them: every finished one with its
 * champion and final standings, which are kept for good (3.5), and every one that was cancelled after it had
 * started. One that was cancelled before it started is left out: nothing was played in it.
 * Null when nobody is signed in or they have no player yet. Every signed-in player may see them.
 */
export const past = query({
  args: {},
  handler: async (ctx): Promise<PastTournament[] | null> => {
    if (!(await findPlayer(ctx))) return null;
    const names = await everyName(ctx);
    const ended: Tournament[] = [];
    for (const state of ["finished", "cancelled"] as const) {
      const rows = await ctx.db
        .query("tournaments")
        .withIndex("by_state", (q) => q.eq("state", state))
        .collect();
      ended.push(...rows);
    }
    return ended
      .flatMap((tournament): PastTournament[] => {
        const endedAt = tournament.finishedAt ?? tournament.cancelledAt;
        if (tournament.startedAt === undefined || endedAt === undefined) return [];
        if (tournament.state !== "finished" && tournament.state !== "cancelled") return [];
        return [
          {
            tournamentId: tournament._id,
            state: tournament.state,
            size: tournament.size,
            entrants: tournament.entrantIds.map((playerId) => shown(names, playerId)),
            champion: tournament.championId ? shown(names, tournament.championId) : null,
            standings: (tournament.finalStandings ?? []).map((row) => ({ ...row, displayName: names.get(row.playerId) ?? "" })),
            openedAt: tournament.openedAt,
            startedAt: tournament.startedAt,
            endedAt,
          },
        ];
      })
      .sort((a, b) => b.endedAt - a.endedAt)
      .slice(0, PAST_TOURNAMENTS_SENT);
  },
});
