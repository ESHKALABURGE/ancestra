import type { Id } from "./_generated/dataModel";
import type { QueryCtx } from "./_generated/server";
import { draftGoingFor } from "./draft";
import { matchInPlay } from "./matches";

// Whether a player is in a draft or a match against another player right now, for the parts of the game that must
// wait for it to end. Today that is walking (card #377). When a draft or a match counts as going is decided in
// convex/draft.ts and convex/matches.ts, not here.

/** The draft or match a player has to finish first. */
export interface Contest {
  kind: "draft" | "match";
  /** Why they cannot walk, in plain words. The server refuses with it and the screen shows it. */
  reason: string;
  /**
   * Draft only: the moment the pick being waited for runs out, in milliseconds. That ends the draft, but nothing is
   * saved at that moment, so the screen calls `draft.check` then. Null for a match: the server ends that by itself.
   */
  pickBy: number | null;
}

const wait = (kind: Contest["kind"]) => `You are in a ${kind}. Finish it on the PvP screen before you walk on.`;

/**
 * The draft or match this player is in right now, or null. Null too for an offer nobody has accepted, for an
 * accepted challenge whose draft has not begun, and for a draft whose time has run out, even if that is not saved yet.
 */
export async function contestOf(ctx: Pick<QueryCtx, "db">, playerId: Id<"players">, now: number): Promise<Contest | null> {
  const draft = await draftGoingFor(ctx, playerId, now);
  if (draft) return { kind: "draft", reason: wait("draft"), pickBy: draft.pickBy ?? null };
  return (await matchInPlay(ctx, playerId)) ? { kind: "match", reason: wait("match"), pickBy: null } : null;
}
