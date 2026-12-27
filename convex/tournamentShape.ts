import { z } from "zod";

// STAND-IN for a shared shape (card #33, Kristian). A tournament is new saved data, and the agreed shapes in
// packages/contracts do not have it yet. When Kristian adds it there, this file goes and everything
// reads the shape from packages/contracts. convex/schema.test.ts keeps the `tournaments` table in step with it.

/**
 * One match of a tournament (docs/design/pvp.md sections 3.1 and 3.3).
 *
 * NOT here, because it has one home already: how the match ended. A tournament match is an ordinary accepted
 * challenge, so its result is on the draft of that challenge, or on the match that came from the draft, and is
 * read from there every time (`finishedContestOfDraft` in convex/record.ts).
 */
const fixtureSchema = z
  .object({
    /** "group": one match of everyone against everyone. "final": a match for the title (3.1). */
    stage: z.enum(["group", "final"]),
    /**
     * Its two players. In the group stage they are in the order they joined; in the final the higher placed
     * is first. It says nothing about who picks first: the draft's own coin decides that (2.5).
     */
    playerOneId: z.string(),
    playerTwoId: z.string(),
    /**
     * Once both have said they are ready: the accepted challenge the tournament made for it, with no wager.
     * The draft is found by this id (the `by_challenge` index of `drafts`), and the match by the draft. The
     * challenge's own row is removed when the match ends, as for any match; the draft's row is kept for good.
     */
    challengeId: z.string().optional(),
    /** When it was started. Set together with `challengeId`. */
    startedAt: z.number().optional(),
    /**
     * The one player who has said they are ready, and when (3.3). The other saying so in time starts the match,
     * and then this is gone. It lapses by itself, so an old one may still be here and means nothing.
     */
    ready: z.object({ byId: z.string(), at: z.number() }).optional(),
    /** Set when a player conceded it before it was started (3.3): who, and when. It counts as their forfeit. */
    conceded: z.object({ byId: z.string(), at: z.number() }).optional(),
  })
  .refine((fixture) => fixture.playerOneId !== fixture.playerTwoId, "A match is between two different players.")
  .refine((fixture) => (fixture.challengeId === undefined) === (fixture.startedAt === undefined), "A match that was started says when.")
  .refine((fixture) => !(fixture.conceded && fixture.challengeId !== undefined), "Only a match that has not been started can be conceded.")
  .refine((fixture) => !(fixture.ready && (fixture.conceded || fixture.challengeId !== undefined)), "A player waits for the other only before the match.")
  .refine(
    (fixture) => !fixture.conceded || fixture.conceded.byId === fixture.playerOneId || fixture.conceded.byId === fixture.playerTwoId,
    "A match is conceded by one of its two players.",
  );

const tieBreak = z.enum(["headToHead", "knockoutDifference", "coinFlip", "stillTied"]);

/** One player's line in the final standings, exactly as the tournament rules hand it back (`Standing`). */
const standingSchema = z.object({
  playerId: z.string(),
  position: z.number().int().min(1),
  played: z.number().int().min(0),
  wins: z.number().int().min(0),
  losses: z.number().int().min(0),
  points: z.number().min(0),
  knockedOut: z.number().int().min(0),
  lost: z.number().int().min(0),
  knockoutDifference: z.number().int(),
  tiedWith: z.array(z.string()),
  tieBreak: tieBreak.nullable(),
  coinFlip: z.number().nullable(),
});

/**
 * One tournament (docs/design/pvp.md section 3). It is saved when a player opens it and kept for good,
 * whatever becomes of it (3.5).
 */
export const tournamentSchema = z
  .object({
    /** The player who opened it. Only they can start it (3.2). */
    openedById: z.string(),
    /** How many creatures each player brings to every match: 1, 2 or 3 (3.2). */
    size: z.number().int().min(1),
    /** Its players, in the order they joined. The player who opened it is first. Fixed once it is started. */
    entrantIds: z.array(z.string()).min(1),
    /** "open" for joining, then "running", then "finished" with a champion, or "cancelled" at any point before that. */
    state: z.enum(["open", "running", "finished", "cancelled"]),
    /**
     * Its matches. Empty while it is open. The group stage is fixed when it starts (3.1); a match of the final
     * is added at the end of the list when it is due. A match is never removed or moved, so its place in this
     * list names it.
     */
    fixtures: z.array(fixtureSchema),
    /**
     * The coin flips the server made to settle ties nothing else could (3.4): a number for each player of
     * each such tie, the higher number placed first. Saved once, so the order never changes, and shown to everyone.
     */
    coinFlips: z.array(z.object({ playerId: z.string(), number: z.number(), at: z.number() })),
    /** The entrants who agree to cancel it right now, and when each said so (3.2). */
    cancelVotes: z.array(z.object({ playerId: z.string(), at: z.number() })),
    openedAt: z.number(),
    /** Set once it is started. */
    startedAt: z.number().optional(),
    /** Finished only: when, who the champion is, and the final standings, top first. Kept for good (3.5). */
    finishedAt: z.number().optional(),
    championId: z.string().optional(),
    finalStandings: z.array(standingSchema).optional(),
    /** Cancelled only: when. A cancelled tournament has no champion (3.2). */
    cancelledAt: z.number().optional(),
  })
  .refine((tournament) => tournament.entrantIds[0] === tournament.openedById, "The player who opened a tournament is its first entrant.")
  .refine((tournament) => new Set(tournament.entrantIds).size === tournament.entrantIds.length, "A player is in a tournament once.")
  .refine((tournament) => {
    const entrants = new Set(tournament.entrantIds);
    const inIt = (id: string) => entrants.has(id);
    return (
      tournament.fixtures.every((fixture) => inIt(fixture.playerOneId) && inIt(fixture.playerTwoId)) &&
      tournament.coinFlips.every((flip) => inIt(flip.playerId)) &&
      tournament.cancelVotes.every((vote) => inIt(vote.playerId)) &&
      new Set(tournament.cancelVotes.map((vote) => vote.playerId)).size === tournament.cancelVotes.length
    );
  }, "Only a tournament's entrants play its matches, are given a coin flip, and vote to cancel it, each once.")
  .refine((tournament) => {
    const has = {
      startedAt: tournament.startedAt !== undefined,
      finished: tournament.finishedAt !== undefined,
      champion: tournament.championId !== undefined,
      standings: tournament.finalStandings !== undefined,
      cancelledAt: tournament.cancelledAt !== undefined,
    };
    const noEnd = !has.finished && !has.champion && !has.standings;
    if (tournament.state === "open") return !has.startedAt && noEnd && !has.cancelledAt && tournament.fixtures.length === 0;
    if (tournament.state === "running") return has.startedAt && noEnd && !has.cancelledAt;
    if (tournament.state === "cancelled") return noEnd && has.cancelledAt;
    return has.startedAt && has.finished && has.champion && has.standings && !has.cancelledAt;
  }, "An open tournament has no matches yet. A running one says when it started. A finished one says when, who the champion is and the final standings. A cancelled one says when, and has no champion.")
  .refine(
    (tournament) => tournament.championId === undefined || tournament.entrantIds.includes(tournament.championId),
    "The champion is one of the tournament's entrants.",
  );
export type Tournament = z.infer<typeof tournamentSchema>;
