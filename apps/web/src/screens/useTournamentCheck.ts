import { useMutation, useQuery } from "convex/react";
import { useEffect } from "react";
import { api } from "../../../../convex/_generated/api";
import type { TournamentCall } from "./tournamentWords";

/**
 * What the screen owes the server a `check` for, or null when nothing is due. It is the same text for as long
 * as the same thing is due, so the screen asks once for each step and not again and again.
 */
export function checkDue(view: Pick<TournamentCall, "tournamentId" | "needsCheck" | "fixtures" | "coinFlips"> | null | undefined): string | null {
  return view?.needsCheck ? `${view.tournamentId} ${view.fixtures.length} ${view.coinFlips.length}` : null;
}

/**
 * The tournament as any page needs it to call a player. A page can be newer than its server for a few minutes, and a
 * question that server does not know yet would take down the whole game: then there is simply no call.
 */
export function useTournamentCall(ask: boolean): TournamentCall | null | undefined {
  try {
    return useQuery(api.tournaments.forCalls, ask ? {} : "skip");
  } catch {
    return null;
  }
}

/** The server cannot save anything by itself when a match ends, so any screen that sees the tournament asks it to. */
export function useTournamentCheck(view: TournamentCall | null | undefined) {
  const check = useMutation(api.tournaments.check);
  const due = checkDue(view);
  useEffect(() => {
    // Any player's screen may ask, and a check that finds nothing to do is not a mistake, so nothing is said about it.
    if (due !== null) void check().catch(() => undefined);
  }, [due, check]);
}
