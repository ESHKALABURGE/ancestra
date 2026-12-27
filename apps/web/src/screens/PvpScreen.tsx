import { useQuery } from "convex/react";
import { useLayoutEffect, useState } from "react";
import { api } from "../../../../convex/_generated/api";
import { Card } from "../ui-kit";
import { closedEndings, watchedEndings } from "./keptIds";
import { PvpDraft } from "./PvpDraft";
import { PvpLobby } from "./PvpLobby";
import { PvpMatch } from "./PvpMatch";
import { PvpPages, type PvpPage } from "./PvpPages";
import { usePvpScreenStyles } from "./pvpScreenStyles";
import type { Challenges, DraftView, MatchView } from "./pvpWords";
import { useClock } from "./useSending";

// The PvP destination (cards #130, #131, screens 9 and 6 in docs/design/screens.md, docs/design/pvp.md sections 1 and 2).
//
// It is one place that shows whichever step the player is at: the lobby, the draft, or the match. Which one is
// decided only from the server's answers, so opening the app in the middle of a draft or a match shows it where
// it is. The one thing remembered in the browser is which finished results the player has seen here and closed with
// "Back to the lobby" (keptIds.ts), because the server goes on answering with a player's last draft or match after
// it has ended. A closed one stays closed when the app is opened again.
//
// Not done here: docs/design/screens.md asks for the navigation to hide during a draft or a match (Focus Mode).
// That belongs to the app frame, which is not this card's to change.

/** The server's three answers the step is decided from. Undefined while one has not arrived. */
export interface PvpAnswers {
  challenges: Challenges | null | undefined;
  draft: DraftView | null | undefined;
  match: MatchView | null | undefined;
}

/** The step to show. `closes` names a finished result, so "Back to the lobby" can close it; null when there is nothing to close. */
export type PvpStep =
  | { step: "loading" }
  | { step: "lobby"; challenges: Challenges }
  | { step: "draft"; draft: DraftView; closes: string | null }
  | { step: "match"; match: MatchView; closes: string | null };

/**
 * Which step the player is at, from the server's answers alone. `closed` names the finished results the
 * player has already closed.
 *
 * - A match that is waiting to start or going is shown first, then a draft that is not over.
 * - With neither, an offer on the table means the player has moved on, so the lobby is shown.
 * - Otherwise the player's last contest is shown until they close it: a forfeited draft, which is always newer
 *   than any match the server still answers with, or else their last match.
 */
export function pvpStep({ challenges, draft, match }: PvpAnswers, closed: readonly string[]): PvpStep {
  if (!challenges || draft === undefined || match === undefined) return { step: "loading" };
  if (match && match.status !== "over") return { step: "match", match, closes: null };
  const forfeited = draft && draft.state === "forfeited" && draft.forfeit?.saved ? draft : null;
  if (draft && !forfeited) return { step: "draft", draft, closes: null };

  const lobby: PvpStep = { step: "lobby", challenges };
  if (challenges.incoming || challenges.outgoing) return lobby;
  if (forfeited) return closed.includes(forfeited.draftId) ? lobby : { step: "draft", draft: forfeited, closes: forfeited.draftId };
  if (match) return closed.includes(match.matchId) ? lobby : { step: "match", match, closes: match.matchId };
  return lobby;
}

/** The PvP Colosseum destination styled in the Daylight Shrine 16-bit RPG theme (#131). */
export function PvpScreen() {
  usePvpScreenStyles();
  const challenges = useQuery(api.challenges.mine);
  const draft = useQuery(api.draft.mine);
  const match = useQuery(api.matches.view, {});
  const closed = closedEndings.useIds();
  const [page, setPage] = useState<PvpPage>("challenges");
  const now = useClock();

  const at = pvpStep({ challenges, draft, match }, closed);
  const shown = "closes" in at ? at.closes : null;
  // The player is looking at how it ended, so it is not told again (EndedFights.tsx).
  useLayoutEffect(() => {
    if (shown) watchedEndings.add(shown);
  }, [shown]);
  if (at.step === "loading") return <Card className="anc-pvp-loading">Loading…</Card>;
  if (at.step === "draft") {
    const { closes } = at;
    return (
      <div className="anc-pvp-shell">
        <PvpDraft view={at.draft} now={now} onLeave={closes === null ? undefined : () => closedEndings.add(closes)} />
      </div>
    );
  }
  if (at.step === "match") {
    const { closes } = at;
    return (
      <div className="anc-pvp-shell">
        <PvpMatch view={at.match} now={now} onLeave={closes === null ? undefined : () => closedEndings.add(closes)} />
      </div>
    );
  }
  return (
    <div className="anc-pvp-shell">
      <PvpPages page={page} onPage={setPage} now={now}>
        <PvpLobby challenges={at.challenges} now={now} />
      </PvpPages>
    </div>
  );
}
