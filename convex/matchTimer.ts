import { v } from "convex/values";
import { skipTurn } from "../packages/game-rules/src/battle/skipped-turn.ts";
import { afterTimedOutTurn, forfeitsByTimingOut, turnHasRunOut } from "../packages/game-rules/src/battle/turn-timer.ts";
import { internalMutation } from "./_generated/server";
import { battleInMatch, eventsInMatch, forfeitMatch, MATCH_RULES, saveProgress, sideIn, startTurnTimer, timedOutInARow } from "./matches";
import { MATCH_SETTINGS } from "./matchSettings";
import { openWorld } from "./theWorld";

// What the server does when a turn of a live match runs out of time (card #127). The design is
// docs/design/pvp.md section 1 (D-34, D-72); section numbers below point there.
//
// - The server keeps the time. When a turn begins, convex/matches.ts sets a timer for the moment that turn's
//   time runs out (`startTurnTimer`). When it goes off the server runs `turnRanOut` below by itself. Nobody
//   needs to have the match open, so a player who has dropped out is timed like anybody else (1.3). There is no
//   pause and no extra time.
// - A turn that runs out is skipped (1.1). The battle rules pass it (`skipTurn` in
//   packages/game-rules/src/battle/skipped-turn.ts), so it counts as a turn taken exactly like any other, an
//   event says so, and the next turn begins with its own timer.
// - Each skipped turn adds one to that player's count of timed-out turns in a row, which is saved on the match.
//   The count is per player, across all their creatures. A real move by the player sets it back to zero (`move`
//   in convex/matches.ts). The other player's turns in between change nothing.
// - When the count reaches the setting, that player forfeits (1.2): the match ends the one way a forfeit ever
//   does, `forfeitMatch`, so the other player wins and takes both wagers. The turn that reaches the setting is
//   not played on: the battle is kept as it stood, as it is when a player gives up.
// - If both players are away, each timer skips one turn and the counts go up as the turn order brings each
//   player's turns round. Only one turn is ever waited for at a time, so one player always gets there first.
// - A timer is never cancelled. Every turn that begins sets one, and each is told which turn it is for. One that
//   goes off after its turn is over (the player moved in time, or the match ended) does nothing. This is the
//   only thing that makes an old timer harmless, so it is checked first, below.
//
// The rules themselves, when a turn has run out and how the counts change, are in
// packages/game-rules/src/battle/turn-timer.ts. The numbers are in convex/matchSettings.ts.
// This function is internal: no browser can call it. Only the server's own timer does.

export const turnRanOut = internalMutation({
  args: {
    matchId: v.id("matches"),
    /** Which turn this timer was set for: the battle's count of turns started at that moment. */
    turn: v.number(),
  },
  handler: async (ctx, { matchId, turn }): Promise<void> => {
    await openWorld();
    const now = Date.now();
    const match = await ctx.db.get(matchId);
    const battle = match && battleInMatch(match);
    // An old timer does nothing: the match is gone or over, or it has moved on to a later turn.
    if (!match || match.result || !battle || battle.winner !== null || battle.turnsStarted !== turn) return;
    const { turnPlayerId, turnBeganAt } = match;
    if (turnPlayerId === undefined || turnBeganAt === undefined) return;
    // A turn is never skipped before its time, by the server's own clock. If this went off early (the seconds a
    // turn has were raised while the match was going, say), the timer is set again for the right moment.
    if (!turnHasRunOut(turnBeganAt, now, MATCH_SETTINGS)) {
      await startTurnTimer(ctx, match);
      return;
    }

    const side = sideIn(match, turnPlayerId);
    const counts = afterTimedOutTurn(timedOutInARow(match), side);
    if (forfeitsByTimingOut(counts, side, MATCH_SETTINGS)) {
      await forfeitMatch(ctx, match, [{ playerId: turnPlayerId, reason: "timedOut" }], now);
      return;
    }
    // Skipping a turn draws nothing random, so the count of random numbers used stays as it was.
    const skipped = skipTurn(battle, MATCH_RULES);
    const played = { battle: skipped.battle, events: [...eventsInMatch(match), ...skipped.events] };
    await saveProgress(ctx, { ...match, timedOutInARow: counts }, played, match.randomDraws, now);
  },
});
