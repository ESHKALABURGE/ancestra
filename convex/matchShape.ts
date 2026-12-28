import { z } from "zod";
import type { Battle, BattleEvent } from "../packages/game-rules/src/battle/battle.ts";

// STAND-IN for a shared shape (card #33, Kristian). A live match is new saved data, and the agreed shapes in
// packages/contracts do not have it yet. When Kristian adds it there, this file goes and everything
// reads the shape from packages/contracts. convex/schema.test.ts keeps the `matches` table in step with it.

/** Why a player forfeited a match (docs/design/pvp.md sections 1.2 and 3.3). */
export const MATCH_FORFEIT_REASONS = [
  /** They gave the match up on purpose (1.2). */
  "gaveUp",
  /** Enough of their turns in a row ran out of time (1.2, card #127). How many is MATCH_SETTINGS in convex/matchSettings.ts. */
  "timedOut",
  /** A creature they drafted was no longer theirs, or could no longer fight, when the match was to start (3.3). */
  "cannotField",
] as const;

const matchResultSchema = z.object({
  /** "played": one side had no creature left. "forfeited": a player forfeited (1.2). */
  how: z.enum(["played", "forfeited"]),
  /**
   * Who won and who lost. Both are null in one case only: both players forfeited at the same moment, which
   * can happen only when neither could field their team as the match was to start.
   */
  winnerId: z.string().nullable(),
  loserId: z.string().nullable(),
  /** Forfeited only: who forfeited and why. Empty for a match that was played to the end. */
  forfeitedBy: z.array(z.object({ playerId: z.string(), reason: z.enum(MATCH_FORFEIT_REASONS) })).max(2),
  /** When the match ended. */
  endedAt: z.number(),
});

/**
 * One live match between two players (docs/design/pvp.md sections 1 and 2, card #63).
 *
 * It is saved when the match starts, from a complete draft, and kept after it ends: it is the record of who
 * won, how, and what was fought. A match is going until it has a `result`.
 *
 * NOT here, because each has one home already: the size and the wager (the draft's row, `draftId`), and each
 * player's creatures in pick order (the draft's picks, and the fighters of `battle`, A's then B's).
 */
export const matchSchema = z
  .object({
    /** The complete draft this match came from. A draft never has two matches. */
    draftId: z.string(),
    /** The two players, as the draft's coin flip named them. In the battle their sides are "A" and "B". */
    playerAId: z.string(),
    playerBId: z.string(),
    /**
     * Where everything random in the match comes from. It is made on the server when the match starts, never
     * changed and never sent to a browser.
     */
    seed: z.number().int().min(0),
    /** When the match started. */
    startedAt: z.number(),
    /**
     * The battle as it stands, exactly as the battle rules hand it back. Its shape has one home,
     * packages/game-rules/src/battle/state.ts, so it is kept whole and not spelled out again here.
     * Missing in one case only: the match was forfeited before its first turn because a player could not
     * field their team, so there was never a battle.
     */
    battle: z.custom<Battle>().optional(),
    /** Everything that has happened in the battle so far, oldest first. */
    events: z.array(z.custom<BattleEvent>()),
    /**
     * How many random numbers the match has used so far, all from `seed`. The next call carries on from the
     * next number, so nothing can be rolled twice.
     */
    randomDraws: z.number().int().min(0),
    /** Going only: the player whose creature is to move. The same player may have several turns in a row. */
    turnPlayerId: z.string().optional(),
    /** Going only: when the current turn began. The turn timer counts from here (1.1). */
    turnBeganAt: z.number().optional(),
    /**
     * Going only: how many turns in a row each player has let time out (1.2). The count is per player, across
     * all their creatures: a turn of theirs that times out adds one, and a real move of theirs sets it back to
     * zero. When it reaches the setting, that player forfeits. The rules are in
     * packages/game-rules/src/battle/turn-timer.ts.
     */
    timedOutInARow: z.object({ A: z.number().int().min(0), B: z.number().int().min(0) }).optional(),
    /** How the match ended. Missing while it is going. */
    result: matchResultSchema.optional(),
  })
  .refine((match) => match.playerAId !== match.playerBId, "A match is between two different players.")
  .refine((match) => {
    if (match.result) return match.turnPlayerId === undefined && match.turnBeganAt === undefined && match.timedOutInARow === undefined;
    const theirs = match.turnPlayerId === match.playerAId || match.turnPlayerId === match.playerBId;
    return theirs && match.turnBeganAt !== undefined && match.timedOutInARow !== undefined && match.battle !== undefined;
  }, "A match that is going has a battle, and says whose turn it is, when it began, and how many turns in a row each player has let time out. A finished one says none of the three.")
  .refine((match) => {
    const result = match.result;
    if (!result) return true;
    const players = [match.playerAId, match.playerBId];
    const forfeiters = result.forfeitedBy.map((each) => each.playerId);
    if (forfeiters.some((id) => !players.includes(id)) || new Set(forfeiters).size !== forfeiters.length) return false;
    if (result.how === "played" ? forfeiters.length !== 0 : forfeiters.length === 0) return false;
    // Both forfeited at once: nobody won.
    if (forfeiters.length === 2) return result.winnerId === null && result.loserId === null;
    const oneWonOneLost =
      result.winnerId !== null && result.loserId !== null && result.winnerId !== result.loserId &&
      players.includes(result.winnerId) && players.includes(result.loserId);
    return oneWonOneLost && (forfeiters.length === 0 || forfeiters[0] === result.loserId);
  }, "A finished match has one winner and one loser, who are its two players. The player who forfeited is the loser. Only when both forfeited at once is there neither.")
  .refine((match) => {
    const couldNotField = match.result?.forfeitedBy.some((each) => each.reason === "cannotField") ?? false;
    return (match.battle === undefined) === couldNotField;
  }, "Only a match that was forfeited because a player could not field their team has no battle.");
export type Match = z.infer<typeof matchSchema>;
