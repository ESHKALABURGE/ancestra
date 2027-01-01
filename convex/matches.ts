import type { WithoutSystemFields } from "convex/server";
import { ConvexError, v } from "convex/values";
import {
  playMove,
  startBattleWithEvents,
  STARTING_BATTLE_RULES,
  type Battle,
  type BattleEvent,
  type BattleRules,
  type EffectKind,
  type Fighter,
  type Move,
} from "../packages/game-rules/src/battle/battle.ts";
import { FIGHT_OPENING_MS } from "../packages/game-rules/src/battle/opening.ts";
import { rulesForPvpFight } from "../packages/game-rules/src/battle/region-modifier.ts";
import {
  afterRealMove,
  NO_TIMED_OUT_TURNS,
  turnEndsAt,
  turnHasRunOut,
  type TimedOutInARow,
} from "../packages/game-rules/src/battle/turn-timer.ts";
import { WANDERYN_CLASS_ID } from "../packages/game-rules/src/creature/class-and-stats.ts";
import { DRAFT_SIDES, otherSide, winnerByForfeit, type DraftSide } from "../packages/game-rules/src/pvp/draft.ts";
import { internal } from "./_generated/api";
import type { Doc, Id } from "./_generated/dataModel";
import { mutation, query, type MutationCtx, type QueryCtx } from "./_generated/server";
import {
  asBattleCreature,
  canBeRead,
  classNameOf,
  fightRandom,
  MOVE_NOT_ALLOWED,
  moveRefusal,
  mustBeThisTurn,
  movesOf,
  plainAttackCard,
  restOffer,
  roundsIn,
  readyToPlay,
  type RestOffer,
  PLAYER_SIDE,
  type BattleSkillView,
  type MoveView,
  type SuddenDeathView,
} from "./battles";
import { acceptedChallengeOf } from "./challenges";
import { namesOf } from "./creatures";
import { discover, eventsFor, knownTo, numbersIn, revealedByEvents, skillCards, type Known, type NumbersInBattle, type SkillCard } from "./discovery";
import { draftedMatchOf, settleHeldWagers, type DraftedMatch } from "./draft";
import { MATCH_SETTINGS } from "./matchSettings";
import { matchSchema, type MATCH_FORFEIT_REASONS } from "./matchShape";
import { pictureLinks, type PictureLinks } from "./pictures";
import { findPlayer, playerForChange } from "./session";
import { isSealed } from "./theWorld";

// The live PvP match (card #63). The design is docs/design/pvp.md sections 1 and 2; section numbers below point
// there. A match uses the same battle rules as a wild fight (docs/design/battle.md), and its server side is
// modelled on convex/battles.ts.
//
// - The server holds the match. The browser sends only a skill and a target. Which player is asking is always
//   whoever is signed in, and which creature is to move is whatever the battle says. Every result is worked out
//   here by the battle rules in packages/game-rules/src/battle/.
// - A match starts from a complete draft (`draftedMatchOf` in convex/draft.ts), in the same step as the
//   last pick (`beginDraftedMatch`, card #328), and never twice. `start` is kept for a draft that was completed
//   before that was built.
// - Nothing is played for anyone. After a move it is simply the next creature's turn, which may belong to either
//   player, and the same player may move several times in a row.
// - Both players watch one query, `view`. It reads the match's row, so when either player moves it runs again
//   by itself for both of them: each sees the other's move without refreshing.
// - Everything random comes from the seed on the match's row, as ONE run of numbers for the whole match
//   (`fightRandom` in convex/battles.ts). The seed is never sent to a browser.
// - The rules are the one set of starting rules with no region modifier: PvP has no location (battle.md 6.1).
//   Where the two players are standing on the map is never read.
// - A match ends when one side has no creature left, or when a player forfeits. Ending it has ONE home,
//   `endMatch`: it saves who won, pays the two held wagers to the winner and removes the accepted challenge, so
//   both players can challenge again (2.1, 2.6).
// - PvP gives no EX and no capture (2.6). A match is its own row in `matches`. It is never a fight in
//   `encounters` or a battle in `battles`, which are what the capture (#54) and EX (#59) steps read, and nothing
//   here writes to a creature. A creature's Health exists only inside the battle, so every creature is at full
//   Health afterwards (D-29).
//
// - Every turn has a time limit, kept by the server (1.1 to 1.3, card #127). When a turn begins, here, the
//   server sets its own timer for the moment the turn's time runs out (`startTurnTimer`). What that timer does
//   when it goes off is convex/matchTimer.ts: the turn is skipped, and enough skipped turns in a row forfeit the
//   match. No screen has to be open for that. A move sent after the time has run out is refused here (`move`),
//   by the server's clock: a time from a browser is never read. The numbers are convex/matchSettings.ts.
//
// Beside this file: the wager caps (#128, convex/wagerCaps.ts) and the win and loss record (#129,
// convex/record.ts, which reads a match's `result` and forfeited drafts).
//
// - Undiscovered skills (#197, docs/design/battle.md section 5): a skill of the other player's creature that this
//   player has not discovered is sent as a "?" card, and never by its id, name or what it does. A move that is
//   used is discovered by BOTH players in the same step that plays it. What a player knows, and what a browser
//   may be sent, has one home: convex/discovery.ts.
//
// Not built here: the screens (#130).

type Reader = Pick<QueryCtx, "db">;
type Match = Doc<"matches">;
type Saved = WithoutSystemFields<Match>;
type PlayerId = Id<"players">;

const NOT_IN_A_MATCH = "You are not in a match.";
const STILL_DRAFTING = "Your match cannot start yet. The draft is not finished.";
const NOT_STARTED = "Your match has not started yet.";
const MATCH_OVER = "That match is over.";
const TURN_RAN_OUT = "Time ran out for this turn, so it is skipped.";
/** `name` is the other player's. */
const notYourTurn = (name: string) => `It is ${name}'s creature's turn.`;

/** The rules of every match: the one set of starting rules, with no region modifier (battle.md 6.1). They hold functions, so they are never saved. */
export const MATCH_RULES: BattleRules = rulesForPvpFight(STARTING_BATTLE_RULES);

// ---------------------------------------------------------------------------------------------------------------
// What other server code may call
// ---------------------------------------------------------------------------------------------------------------

/** Why a player forfeited a match. */
export type MatchForfeitReason = (typeof MATCH_FORFEIT_REASONS)[number];
export interface MatchForfeit {
  playerId: PlayerId;
  reason: MatchForfeitReason;
}

/** Which of the two a player is in a match. The battle's two sides have the same names. */
export const sideIn = (match: Pick<Match, "playerAId">, playerId: PlayerId): DraftSide =>
  match.playerAId === playerId ? "A" : "B";
/** The player on one side of a match. */
export const playerOn = (match: Pick<Match, "playerAId" | "playerBId">, side: DraftSide): PlayerId =>
  side === "A" ? match.playerAId : match.playerBId;
const isIn = (match: Pick<Match, "playerAId" | "playerBId">, playerId: PlayerId) =>
  match.playerAId === playerId || match.playerBId === playerId;

/** The battle of a match as the battle rules read it. Null for a match that was forfeited before its first turn. */
export const battleInMatch = (match: Pick<Match, "battle">) => (match.battle ? readyToPlay(match.battle as Battle) : null);
/** Everything that has happened in a match's battle, oldest first. */
export const eventsInMatch = (match: Pick<Match, "events">) => match.events as BattleEvent[];

/** The match that came from a draft, if it has started. A draft never has two. */
export const matchOfDraft = (ctx: Reader, draftId: Id<"drafts">) =>
  ctx.db
    .query("matches")
    .withIndex("by_draft", (q) => q.eq("draftId", draftId))
    .unique();

/**
 * The match a player is in right now: started and not over. Null when they have none.
 * A match belongs to an accepted challenge, and a player has one of those at a time (2.1), so there is at most one.
 */
export async function matchInPlay(ctx: Reader, playerId: PlayerId): Promise<Match | null> {
  const drafted = await draftedMatchOf(ctx, playerId);
  const match = drafted && (await matchOfDraft(ctx, drafted.draftId));
  return match && !match.result ? match : null;
}

/** The newest match this player has been part of, going or over. Null when they have never been in one. */
export async function latestMatchOf(ctx: Reader, playerId: PlayerId): Promise<Match | null> {
  const asA = await ctx.db
    .query("matches")
    .withIndex("by_player_a", (q) => q.eq("playerAId", playerId))
    .order("desc")
    .first();
  const asB = await ctx.db
    .query("matches")
    .withIndex("by_player_b", (q) => q.eq("playerBId", playerId))
    .order("desc")
    .first();
  if (!asA || !asB) return asA ?? asB;
  return asA._creationTime >= asB._creationTime ? asA : asB;
}

/** How a match ends: one side has no creature left, or one player forfeits (or both at the same moment). */
export type MatchEnding = { how: "played"; winnerId: PlayerId } | { how: "forfeited"; by: MatchForfeit[] };

/**
 * THE one place a match ends (1.2, 2.6). Everything that ends a match comes through here, once: a win played
 * to the end, a forfeit on purpose, and the turn timer's forfeit (convex/matchTimer.ts).
 *
 * - It saves how the match ended on the match's own row: who won, who lost, how and when. The row is kept, and
 *   the win and loss record (convex/record.ts) is read from it.
 * - It pays the two held wagers the one way they are ever paid, `settleHeldWagers` in convex/draft.ts: both go
 *   to the winner, added to their energy and written down as earned today. The loser's wager was taken, and
 *   written down as spent, when the challenge was accepted. If both forfeited at once, each gets their own back.
 * - That also removes the accepted challenge, so both players are free to challenge again (2.1).
 *
 * `match` is the match as it should be kept: pass the battle, events and random count as they now stand.
 * A match that could not start has no row yet, so it has no `_id`, and is saved here for the first time.
 */
export async function endMatch(
  ctx: MutationCtx,
  match: Saved & { _id?: Id<"matches"> },
  ending: MatchEnding,
  now: number,
): Promise<Match> {
  // The wagers are paid once: only a match that is still going can end.
  if (match.result) throw new Error("A match ends once.");
  const draft = await ctx.db.get(match.draftId);
  if (!draft) throw new Error("A match must have its draft.");
  const forfeitedBy = ending.how === "forfeited" ? ending.by : [];
  const lostBy = ending.how === "played" ? [otherSide(sideIn(match, ending.winnerId))] : forfeitedBy.map((each) => sideIn(match, each.playerId));
  const ids = ending.how === "played" ? [ending.winnerId] : forfeitedBy.map((each) => each.playerId);
  if (ids.length === 0 || ids.some((id) => !isIn(match, id))) throw new Error("A match is ended by its own players.");

  const winner = winnerByForfeit(lostBy);
  const { draftId, playerAId, playerBId, seed, startedAt, battle, events, randomDraws } = match;
  const ended = {
    draftId,
    playerAId,
    playerBId,
    seed,
    startedAt,
    // A match with no battle is saved with no battle: the database does not keep a field that is set to nothing.
    ...(battle === undefined ? {} : { battle }),
    events,
    randomDraws,
    result: {
      how: ending.how,
      winnerId: winner && playerOn(match, winner),
      loserId: winner && playerOn(match, otherSide(winner)),
      forfeitedBy,
      endedAt: now,
    },
  } satisfies Saved;
  matchSchema.parse(ended);
  await settleHeldWagers(ctx, draft, lostBy);

  if (match._id) await ctx.db.replace(match._id, ended);
  const id = match._id ?? (await ctx.db.insert("matches", ended));
  return (await ctx.db.get(id))!;
}

/**
 * THE one way a match is forfeited (1.2): the players in `by` lose, and the other player wins and takes both
 * wagers (see `endMatch`). `forfeit` below calls it for a player who gives up. The turn timer
 * (convex/matchTimer.ts) calls it for a player who has let enough turns in a row time out.
 */
export const forfeitMatch = (ctx: MutationCtx, match: Match, by: MatchForfeit[], now: number) =>
  endMatch(ctx, match, { how: "forfeited", by }, now);

/** A battle while one call works on it. */
interface Played {
  battle: Battle;
  events: BattleEvent[];
}

/** The player whose creature is to move in a battle. Null once the battle is over. */
function playerToMove(match: Pick<Match, "playerAId" | "playerBId">, battle: Battle): PlayerId | null {
  const actor = battle.fighters.find((fighter) => fighter.id === battle.actorId);
  return actor && battle.winner === null ? playerOn(match, actor.side as DraftSide) : null;
}

/**
 * How many turns in a row each player of a match has let time out (1.2). A match saved before the timer was
 * built has no count, which means none.
 */
export const timedOutInARow = (match: Pick<Match, "timedOutInARow">): TimedOutInARow => match.timedOutInARow ?? NO_TIMED_OUT_TURNS;

/**
 * Sets the server's own timer for the turn a match is waiting on (1.1). THE one place a turn's timer is set.
 * When the turn's time runs out, the server itself runs `turnRanOut` in convex/matchTimer.ts, whether or not
 * anybody has the match open (1.3).
 *
 * The timer is told which turn it is for: the battle's own count of turns started, which goes up with every
 * turn and never comes back. A timer is never cancelled. If the turn it was set for is no longer the one being
 * waited on, because the player moved in time or the match ended, it finds that out when it goes off and does
 * nothing (see `turnRanOut`).
 */
export async function startTurnTimer(ctx: MutationCtx, match: Match): Promise<void> {
  const battle = battleInMatch(match);
  if (match.result || !battle || match.turnBeganAt === undefined) throw new Error("Only a match that is going has a turn to time.");
  const endsAt = turnEndsAt(match.turnBeganAt, MATCH_SETTINGS);
  await ctx.scheduler.runAt(endsAt, internal.matchTimer.turnRanOut, { matchId: match._id, turn: battle.turnsStarted });
}

/**
 * Saves a match after its battle has moved on. If one side has no creature left the match ends here
 * (`endMatch`). Otherwise the next turn begins now, for whichever player's creature is next, and its timer is
 * set (`startTurnTimer`).
 *
 * `move` below calls it after a move. The turn timer (convex/matchTimer.ts) calls it after a turn it has skipped.
 * `randomDraws` is how many random numbers the match has used in all (`fightRandom(...).used()`).
 * `match.timedOutInARow` is saved as it is passed in: the caller has already counted the turn that just ended.
 */
export async function saveProgress(ctx: MutationCtx, match: Match, played: Played, randomDraws: number, now: number): Promise<Match> {
  if (match.result) throw new Error("A match that is over cannot move on.");
  const next = playerToMove(match, played.battle);
  const { _id, _creationTime, turnPlayerId, turnBeganAt, ...kept } = match;
  const moved = { ...kept, battle: played.battle, events: played.events, randomDraws };
  if (next === null) {
    const winnerId = playerOn(match, played.battle.winner as DraftSide);
    return endMatch(ctx, { ...moved, _id }, { how: "played", winnerId }, now);
  }
  const going = { ...moved, timedOutInARow: { ...timedOutInARow(match) }, turnPlayerId: next, turnBeganAt: now } satisfies Saved;
  matchSchema.parse(going);
  await ctx.db.replace(_id, going);
  const saved = (await ctx.db.get(_id))!;
  await startTurnTimer(ctx, saved);
  return saved;
}

/**
 * One player's drafted creatures, in pick order, if every one of them can still fight: it is still theirs,
 * not released, and readable by the game. Null when any is not.
 */
async function fieldedTeam(ctx: Reader, playerId: PlayerId, creatureIds: Id<"creatures">[]): Promise<Doc<"creatures">[] | null> {
  const rows = await Promise.all(creatureIds.map((id) => ctx.db.get(id)));
  const canFight = (row: Doc<"creatures"> | null): row is Doc<"creatures"> =>
    row !== null && row.ownerId === playerId && row.releasedAt === undefined && canBeRead(row.genes);
  return rows.every(canFight) ? rows : null;
}

/**
 * Starts the match of a complete draft: each side is that player's drafted creatures in pick order, turned
 * into fighters exactly as a wild battle does it, and the seed is made here and kept. Call it once for a
 * draft: check `matchOfDraft` first.
 *
 * A creature can be released between the last pick and this moment, so every drafted creature is checked
 * again. A player whose team cannot all fight forfeits the match before its first turn, and the other player
 * wins and takes both wagers. If neither team can, both forfeit and each gets their own wager back.
 * The rule is docs/design/pvp.md section 1.2, the same for every match. The draft uses it too (`canStillField` in
 * packages/game-rules/src/pvp/draft.ts).
 */
async function beginMatch(ctx: MutationCtx, drafted: DraftedMatch, now: number): Promise<Match> {
  const { draftId, playerAId, playerBId } = drafted;
  const teams = {
    A: await fieldedTeam(ctx, playerAId, drafted.teamA),
    B: await fieldedTeam(ctx, playerBId, drafted.teamB),
  };
  // Made on the server, the same way a fight's seed is (convex/walk.ts), and never changed afterwards.
  const seed = Math.floor(Math.random() * 2 ** 32);
  const base = { draftId, playerAId, playerBId, seed, startedAt: now };

  if (teams.A === null || teams.B === null) {
    const by = DRAFT_SIDES.filter((side) => teams[side] === null).map(
      (side): MatchForfeit => ({ playerId: playerOn(drafted, side), reason: "cannotField" }),
    );
    return endMatch(ctx, { ...base, events: [], randomDraws: 0 }, { how: "forfeited", by }, now);
  }

  // `asBattleCreature` is the wild battle's own way of turning a creature into a fighter. It names the side for
  // a wild fight, so the side is set here to the player's: "A" or "B".
  const fighters = DRAFT_SIDES.flatMap((side) =>
    teams[side]!.map((creature) => ({ ...asBattleCreature(creature._id, PLAYER_SIDE, creature.genes), side })),
  );
  const random = fightRandom(seed);
  const played: Played = startBattleWithEvents(fighters, MATCH_RULES, random.next);
  const first = playerToMove(drafted, played.battle);
  if (first === null) throw new Error("A match must begin with somebody to move.");
  const row = {
    ...base,
    battle: played.battle,
    events: played.events,
    randomDraws: random.used(),
    turnPlayerId: first,
    // The first turn's clock starts when the opening is over, so nobody loses seconds of their turn to it (1.1). A player
    // who taps the opening away may move at once.
    turnBeganAt: now + FIGHT_OPENING_MS,
    timedOutInARow: { ...NO_TIMED_OUT_TURNS },
  } satisfies Saved;
  matchSchema.parse(row);
  const begun = (await ctx.db.get(await ctx.db.insert("matches", row)))!;
  await startTurnTimer(ctx, begun);
  return begun;
}

// ---------------------------------------------------------------------------------------------------------------
// What the browser may ask for
// ---------------------------------------------------------------------------------------------------------------

/** How a match ended, as it is sent to a browser. */
export interface MatchResultView {
  /** "played": one side had no creature left. "forfeited": a player forfeited. */
  how: "played" | "forfeited";
  /** Both null only when both players forfeited at the same moment: each then got their own wager back. */
  winnerId: PlayerId | null;
  loserId: PlayerId | null;
  /** Who forfeited and why. Empty for a match that was played to the end. */
  forfeitedBy: MatchForfeit[];
  /** When it ended, in milliseconds. */
  endedAt: number;
}

/** What every change to a match answers with. The screen reads everything else from `view`. */
export interface MatchStatus {
  matchId: Id<"matches">;
  status: "going" | "over";
  /** How it ended. Null while it is going. */
  result: MatchResultView | null;
}

/**
 * Why a player with no complete draft has no match to play in, in plain words: they are still drafting, their
 * last match is over, or they have never been in one.
 */
async function whyNoMatch(ctx: Reader, playerId: PlayerId): Promise<string> {
  if (await acceptedChallengeOf(ctx, playerId)) return STILL_DRAFTING;
  return (await latestMatchOf(ctx, playerId)) ? MATCH_OVER : NOT_IN_A_MATCH;
}

const statusOf = (match: Match): MatchStatus => ({
  matchId: match._id,
  status: match.result ? "over" : "going",
  result: match.result ?? null,
});

/**
 * Starts the signed-in player's match from their complete draft. The browser sends nothing. Either player may
 * call it, and it is safe to call again: a draft that has a match keeps it, and nothing is drawn twice.
 *
 * If a drafted creature can no longer fight, the match is over as soon as it starts (see `beginMatch`), and
 * the answer says so.
 */
export const start = mutation({
  args: {},
  handler: async (ctx): Promise<MatchStatus> => {
    const you = await playerForChange(ctx);
    const drafted = await draftedMatchOf(ctx, you._id);
    if (!drafted) throw new ConvexError((await acceptedChallengeOf(ctx, you._id)) ? STILL_DRAFTING : NOT_IN_A_MATCH);
    return statusOf((await matchOfDraft(ctx, drafted.draftId)) ?? (await beginMatch(ctx, drafted, Date.now())));
  },
});

/**
 * Begins the match of the draft this player has just completed. The last pick calls it (`pick` in
 * convex/draft.ts, card #328), so no player has to start a match and none can sit waiting with wagers held.
 * A draft never has two matches: if this one has its match already, nothing happens.
 */
export async function beginDraftedMatch(ctx: MutationCtx, playerId: PlayerId, now: number): Promise<void> {
  const drafted = await draftedMatchOf(ctx, playerId);
  if (drafted && !(await matchOfDraft(ctx, drafted.draftId))) await beginMatch(ctx, drafted, now);
}

/**
 * Plays the move the signed-in player chose for their creature whose turn it is. The browser sends only the
 * skill and, when the skill needs one, the target. Nothing is played for the other player: afterwards it is
 * the next creature's turn, whoever it belongs to. Returns what happened.
 *
 * A move that arrives after the turn's time has run out is refused, by the server's clock, even if the
 * server's timer has not gone off yet (1.1). A refusal saves nothing, so the late call does not skip the turn
 * itself: the timer does, a moment later, and it alone counts the timed-out turn (convex/matchTimer.ts).
 * A move that is played sets the player's count of timed-out turns in a row back to zero (1.2). A refused
 * move does not.
 */
export const move = mutation({
  args: { skillId: v.string(), targetId: v.optional(v.string()), seen: v.optional(v.number()) },
  handler: async (
    ctx,
    { skillId, targetId, seen: sawEvents },
  ): Promise<
    MatchStatus & {
      /** The number of the first event below, counting every event of the match from 0. */
      eventsFrom: number;
      /** Everything that happened because of this move, in order. */
      events: BattleEvent[];
    }
  > => {
    const you = await playerForChange(ctx);
    const now = Date.now();
    const drafted = await draftedMatchOf(ctx, you._id);
    if (!drafted) throw new ConvexError(await whyNoMatch(ctx, you._id));
    const match = await matchOfDraft(ctx, drafted.draftId);
    if (!match) throw new ConvexError(NOT_STARTED);
    const battle = battleInMatch(match);
    const actor = battle?.fighters.find((fighter) => fighter.id === battle.actorId);
    if (match.result || !battle || battle.winner !== null || !actor) throw new ConvexError(MATCH_OVER);
    const yourSide = sideIn(match, you._id);
    if (actor.side !== yourSide) {
      const other = await ctx.db.get(playerOn(match, otherSide(yourSide)));
      throw new ConvexError(notYourTurn(other?.displayName ?? "the other player"));
    }
    // Too late: this turn's time has run out. The server's timer skips it (convex/matchTimer.ts).
    if (match.turnBeganAt !== undefined && turnHasRunOut(match.turnBeganAt, now, MATCH_SETTINGS)) throw new ConvexError(TURN_RAN_OUT);
    const before = eventsInMatch(match);
    mustBeThisTurn(sawEvents, before);

    // The same checks, in the same words, as a move in a wild fight.
    const chosen: Move = targetId === undefined ? { skillId } : { skillId, targetId };
    const refusal = moveRefusal(battle, MATCH_RULES, actor, chosen);
    if (refusal) throw new ConvexError(refusal);

    const random = fightRandom(match.seed, match.randomDraws);
    let played: Played;
    try {
      const result = playMove(battle, chosen, MATCH_RULES, random.next);
      played = { battle: result.battle, events: [...before, ...result.events] };
    } catch (error) {
      // The battle rules have the last word on what is legal. Their own messages name ids, so the player gets a
      // plain sentence and the rules' own message goes to the server log, but never for a sealed world.
      console.error(isSealed() ? MOVE_NOT_ALLOWED : error);
      throw new ConvexError(MOVE_NOT_ALLOWED);
    }
    // A real move: the player's count of timed-out turns in a row goes back to zero (1.2).
    const counted = { ...match, timedOutInARow: afterRealMove(timedOutInARow(match), yourSide) };
    const after = await saveProgress(ctx, counted, played, random.used(), now);
    // The move is discovered by both players the moment it is used (docs/design/battle.md 5.1 and 5.3).
    const seen = revealedByEvents(played.events);
    const known = await discover(ctx, you, seen);
    await discover(ctx, { _id: playerOn(match, otherSide(yourSide)) }, seen);
    return {
      ...statusOf(after),
      eventsFrom: before.length,
      events: eventsFor(known, played.battle.fighters, yourSide, played.events.slice(before.length)),
    };
  },
});

/**
 * Gives the match up (1.2). A player may forfeit on purpose at any time, on either player's turn: the
 * signed-in player loses, and the other player wins and takes both wagers (see `endMatch`).
 *
 * It works from the moment the draft is complete, even before either player has started the match: the match
 * is started and forfeited at once. (Before that, leaving is `draft.leave`.)
 */
export const forfeit = mutation({
  args: {},
  handler: async (ctx): Promise<MatchStatus> => {
    const you = await playerForChange(ctx);
    const now = Date.now();
    const drafted = await draftedMatchOf(ctx, you._id);
    if (!drafted) throw new ConvexError(await whyNoMatch(ctx, you._id));
    const match = (await matchOfDraft(ctx, drafted.draftId)) ?? (await beginMatch(ctx, drafted, now));
    // A match that ended as it started, because a drafted creature could no longer fight, is already settled.
    if (match.result) return statusOf(match);
    return statusOf(await forfeitMatch(ctx, match, [{ playerId: you._id, reason: "gaveUp" }], now));
  },
});

/** One of the two players of a match. */
export interface MatchPlayer {
  playerId: PlayerId;
  displayName: string;
}

/** One creature as the match screen shows it. */
export interface MatchCreatureView {
  /** Its id inside the battle, which is the creature's own id. */
  id: string;
  /** Whose it is: player A's or player B's. */
  side: DraftSide;
  /** True for the signed-in player's own creature. */
  yours: boolean;
  /** The name its owner gave it. Left out until they give one. */
  name?: string;
  classId: string;
  className: string;
  /** Health left, and its full Health. */
  health: number;
  fullHealth: number;
  /** The mana it holds, and what a full bar holds (battle.md 7.2). Sent for every creature, to both players. */
  mana: number;
  fullMana: number;
  defeated: boolean;
  /** What is on it right now. `turnsLeft` is null for an effect with no timer (Stun). */
  effects: { kind: EffectKind; size: number; turnsLeft: number | null }[];
  /**
   * Its four skills, in body-part order. For the player's own creature each says the mana it costs. For
   * the other player's creature, a skill this player has not discovered is a "?" card that says only which body part
   * it is, and not what it costs (#197).
   */
  skills: SkillCard[];
  /** The plain attack as this creature does it, to plan with while the other player chooses. Only for the player's own. */
  plainAttack?: BattleSkillView;
}

/** Everything the match screen is told. */
export type MatchView =
  /** The draft was completed before the last pick began the match (#328). The screen calls `start`. */
  | { status: "notStarted"; opponent: MatchPlayer; size: number; wager: number }
  | {
      status: "going" | "over";
      matchId: Id<"matches">;
      /** The two players, as the draft's coin flip named them. */
      playerA: MatchPlayer;
      playerB: MatchPlayer;
      /** Which of the two the signed-in player is. Their creatures have this `side`. */
      youAre: DraftSide;
      opponent: MatchPlayer;
      /** How many creatures each player brought: 1 for 1v1, up to 3 for 3v3. */
      size: number;
      /** The energy held from each player. The winner takes both. */
      wager: number;
      /** When the match started, in milliseconds. */
      startedAt: number;
      /** Player A's creatures in the order they were picked, then player B's. Empty if the match never had a battle. */
      creatures: MatchCreatureView[];
      /**
       * Whose turn it is. Null once the match is over.
       * `moves` is what the creature may play, each skill it can pay for and the plain attack, with the
       * creatures each may be aimed at (null when the skill takes no chosen target). It is sent ONLY to the
       * player whose turn it is: for the other player `moves` is null.
       * `rest` is the other thing it may always do: send "rest" as the skill, with no target (battle.md 7.2). It is
       * sent only to the player whose turn it is too.
       * `beganAt` is when this turn began, and `endsAt` is when its time runs out, both in milliseconds by
       * the server's clock (1.1). They are moments, not a countdown: the screen works out what is left. If
       * nothing has been played by `endsAt` the server skips the turn by itself, and a move sent at or after
       * it is refused.
       */
      turn: {
        creatureId: string;
        side: DraftSide;
        /** True when it is the signed-in player's creature that is to move. */
        yours: boolean;
        beganAt: number;
        endsAt: number;
        moves: MoveView[] | null;
        rest: RestOffer | null;
      } | null;
      /** How many seconds every turn has (1.1). A setting. */
      turnSeconds: number;
      /** How many of one player's turns in a row must time out for that player to forfeit the match (1.2). A setting. */
      timedOutTurnsToForfeit: number;
      /**
       * How many turns in a row each player has let time out, right now, by side (1.2). A real move by a
       * player sets theirs back to zero. Null once the match is over: `result` then says who forfeited and why.
       */
      timedOutTurnsInARow: Record<DraftSide, number> | null;
      /** The creature moving now, then the turns after it if nothing else changes (battle.md 1.5). Empty once over. */
      upcomingTurns: string[];
      /** The round each of those turns is in, in the same order, so the screen can show where the next round starts. */
      upcomingRounds: number[];
      /** The round being played, from 1: it ends once everybody still standing has had a turn (battle.md 1.2). */
      round: number;
      /** The last round without sudden death, and the share of its full Health each creature loses at the end of this one (7.4). */
      suddenDeath: SuddenDeathView;
      /** Who goes first when everything else is tied. Drawn once, and shown to both sides (battle.md 1.3). */
      tieBreakOrder: string[];
      /** The number of the first event below, counting every event of the match from 0. */
      eventsFrom: number;
      /** What has happened, oldest first: from the start, or from the number the browser passed. */
      events: BattleEvent[];
      /** How many events the match has had so far. Pass it back as `sinceEvent` to be sent only what is new. */
      eventCount: number;
      /** How the match ended. `youWon` is null when nobody won. Null while the match is going. */
      result: (MatchResultView & { youWon: boolean | null }) | null;
    };

async function shownPlayer(ctx: Reader, playerId: PlayerId): Promise<MatchPlayer> {
  return { playerId, displayName: (await ctx.db.get(playerId))?.displayName ?? "" };
}

/**
 * A creature in a match as it is sent to a browser. This is the ONE place that happens, for a player's own
 * creatures and the other player's alike.
 *
 * The other player's creature is sent with four cards, as the draft already showed them (`asDraftCreature` in
 * convex/draft.ts): the real card for a skill this player has discovered, and a "?" card for any other, which
 * does not say what the skill costs. Never sent for any creature: its genes, stats, turn bar or EX points.
 * `known` is everything the viewer has discovered, and `name` is the creature's own name, if it has one.
 */
function creatureView(fighter: Fighter, yours: boolean, known: Known, name: string | undefined, links: PictureLinks, numbers: NumbersInBattle): MatchCreatureView {
  const classId = fighter.classId ?? WANDERYN_CLASS_ID;
  return {
    id: fighter.id,
    side: fighter.side as DraftSide,
    yours,
    name,
    classId,
    className: classNameOf(classId),
    health: fighter.health,
    fullHealth: fighter.stats.health,
    mana: fighter.mana,
    fullMana: MATCH_RULES.settings.mana.full,
    defeated: fighter.defeated,
    effects: fighter.effects.map(({ kind, size, turnsLeft }) => ({ kind, size, turnsLeft })),
    skills: skillCards(known, fighter, yours, links, numbers),
    ...(yours ? { plainAttack: plainAttackCard(MATCH_RULES, fighter.id, numbers) } : {}),
  };
}

async function viewOf(ctx: Reader, match: Match, viewer: Doc<"players">, sinceEvent: number | undefined): Promise<MatchView> {
  const playerId = viewer._id;
  const draft = await ctx.db.get(match.draftId);
  if (!draft) throw new Error("A match must have its draft.");
  const youAre = sideIn(match, playerId);
  const playerA = await shownPlayer(ctx, match.playerAId);
  const playerB = await shownPlayer(ctx, match.playerBId);

  const battle = battleInMatch(match);
  const events = eventsInMatch(match);
  // The match's own row says whether it is over. A forfeited match is over although nobody won its battle.
  const actor = match.result ? undefined : battle?.fighters.find((fighter) => fighter.id === battle.actorId);
  const going = battle !== null && actor !== undefined && match.turnBeganAt !== undefined;
  const from = Number.isInteger(sinceEvent) ? Math.min(Math.max(sinceEvent!, 0), events.length) : 0;
  const winnerId = match.result?.winnerId ?? null;
  const known = await knownTo(ctx, viewer);
  const fighters = battle?.fighters ?? [];
  const links = await pictureLinks(viewer, fighters.flatMap((fighter) => fighter.skills), known, { kind: "match", id: match._id });
  const names = await namesOf(ctx, fighters.map((fighter) => fighter.id as Id<"creatures">));
  const numbers = battle && numbersIn(battle, MATCH_RULES, known, youAre);
  return {
    status: match.result ? "over" : "going",
    matchId: match._id,
    playerA,
    playerB,
    youAre,
    opponent: youAre === "A" ? playerB : playerA,
    size: draft.size,
    wager: draft.wager,
    startedAt: match.startedAt,
    creatures: fighters.map((fighter) => creatureView(fighter, fighter.side === youAre, known, names.get(fighter.id), links, numbers!)),
    turn: going
      ? {
          creatureId: actor.id,
          side: actor.side as DraftSide,
          yours: actor.side === youAre,
          beganAt: match.turnBeganAt!,
          endsAt: turnEndsAt(match.turnBeganAt!, MATCH_SETTINGS),
          // The legal moves and targets go only to the player whose turn it is.
          moves: actor.side === youAre ? movesOf(battle, MATCH_RULES, actor, links, numbers!) : null,
          rest: actor.side === youAre ? restOffer(actor, MATCH_RULES) : null,
        }
      : null,
    turnSeconds: MATCH_SETTINGS.turnSeconds,
    timedOutTurnsToForfeit: MATCH_SETTINGS.timedOutTurnsToForfeit,
    timedOutTurnsInARow: match.result ? null : { ...timedOutInARow(match) },
    ...(battle ? roundsIn(battle, MATCH_RULES, going) : { upcomingTurns: [], upcomingRounds: [], round: 1, suddenDeath: { startsAfterRound: MATCH_RULES.settings.suddenDeath.startsAfterRound, share: 0 } }),
    tieBreakOrder: battle ? [...battle.turnOrder.tieBreakOrder] : [],
    eventsFrom: from,
    events: eventsFor(known, fighters, youAre, events.slice(from)),
    eventCount: events.length,
    result: match.result ? { ...match.result, youWon: winnerId === null ? null : winnerId === playerId } : null,
  };
}

/**
 * The match screen's one question, watched by both players: the match, as far as the signed-in player may see it.
 * It runs again by itself whenever the match changes, so each player sees the other's move without refreshing.
 *
 * With no `matchId` it is the match of their accepted challenge: "notStarted" once the draft is complete, then
 * the match itself. While they are still drafting it is null (the draft screen has `draft.mine`). With no
 * accepted challenge it is the last match they were in, if it is over, so the screen can show how it ended;
 * `result.endedAt` says how long ago. With a `matchId` it is that match, going or over, if they are one of its
 * two players.
 *
 * Null when nobody is signed in, they have no player yet, they have no such match, or the match is between two
 * other players: a third player sees nothing of a match.
 *
 * Never sent: the seed, how many random numbers have been used, any creature's genes, stats or turn bar, or
 * anything else that would let a player work out what is about to be rolled. Never sent either: anything about a
 * skill of the other player's that this player has not discovered. Never sent to the player whose
 * turn it is not: the legal moves and targets, and how long the other player's skills still wait.
 */
export const view = query({
  args: { matchId: v.optional(v.id("matches")), sinceEvent: v.optional(v.number()) },
  handler: async (ctx, { matchId, sinceEvent }): Promise<MatchView | null> => {
    const player = await findPlayer(ctx);
    if (!player) return null;
    if (matchId) {
      const asked = await ctx.db.get(matchId);
      return asked && isIn(asked, player._id) ? viewOf(ctx, asked, player, sinceEvent) : null;
    }
    const accepted = await acceptedChallengeOf(ctx, player._id);
    if (!accepted) {
      const last = await latestMatchOf(ctx, player._id);
      return last?.result ? viewOf(ctx, last, player, sinceEvent) : null;
    }
    const drafted = await draftedMatchOf(ctx, player._id);
    if (!drafted) return null;
    const match = await matchOfDraft(ctx, drafted.draftId);
    if (match) return viewOf(ctx, match, player, sinceEvent);
    const opponentId = drafted.playerAId === player._id ? drafted.playerBId : drafted.playerAId;
    return { status: "notStarted", opponent: await shownPlayer(ctx, opponentId), size: drafted.size, wager: drafted.wager };
  },
});
