import { useMutation, useQuery } from "convex/react";
import { useLayoutEffect, useState } from "react";
import { api } from "../../../../convex/_generated/api";
import { Loading } from "../ui-kit";
import { ChallengeCall } from "./ChallengeCall";
import { closedEndings, watchedEndings } from "./keptIds";
import { PvpDraft } from "./PvpDraft";
import { PvpLobby } from "./PvpLobby";
import { PvpMatch } from "./PvpMatch";
import { PvpPages, type PvpPage } from "./PvpPages";
import type { Challenges, DraftView, MatchView } from "./pvpWords";
import { VisitMap } from "./SkillMapScreen";
import { useClock } from "./useSending";

// The PvP destination (cards #130, #131, screens 9 and 6 in docs/design/screens.md, docs/design/pvp.md sections 1 and 2).
//
// It is one place that shows whichever step the player is at: the lobby, the draft, or the match. Which one is
// decided only from the server's answers, so opening the app in the middle of a draft or a match shows it where
// it is. The server goes on answering with a player's last draft or match after it has ended, so what they have seen the
// end of is remembered (convex/toldEndings.ts): it stays on the page until they close or leave it, and never comes back.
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

/** The PvP destination (#131). */
export function PvpScreen({ startOn = "challenges" }: { startOn?: PvpPage }) {
  const challenges = useQuery(api.challenges.mine);
  const draft = useQuery(api.draft.mine);
  const match = useQuery(api.matches.view, {});
  const closedHere = closedEndings.useIds();
  // What they had seen before they came to this page. What ends, or is seen first, while they are here stays until they go.
  const told = useQuery(api.toldEndings.mine);
  const [toldBefore, setToldBefore] = useState<readonly string[] | null>(null);
  if (toldBefore === null && told !== undefined) setToldBefore(told ?? []);
  const closed = [...closedHere, ...(toldBefore ?? [])];
  const tell = useMutation(api.toldEndings.add);
  const [page, setPage] = useState<PvpPage>(startOn);
  // Whose record was open last, and whether their skill map is open over it.
  const [lookedAt, setLookedAt] = useState<string | null>(null);
  const [onMap, setOnMap] = useState(false);
  const now = useClock();

  const at: PvpStep = toldBefore === null ? { step: "loading" } : pvpStep({ challenges, draft, match }, closed);
  const shown = "closes" in at ? at.closes : null;
  // The player is looking at how it ended, so it is not told again (EndedFights.tsx).
  useLayoutEffect(() => {
    if (!shown) return;
    watchedEndings.add(shown);
    tell({ ids: [shown] }).catch(() => {});
  }, [shown, tell]);
  // After a match of the tournament the next one is what the player looks for, however they came to this one.
  const tournament = useQuery(api.tournaments.current, shown ? {} : "skip");
  const ofTournament = shown !== null && Boolean(tournament?.fixtures.some(({ draftId, matchId }) => draftId === shown || matchId === shown));
  if (at.step === "loading") return <Loading />;
  if (at.step === "draft" || at.step === "match") {
    const { closes } = at;
    const leave = closes === null ? undefined : () => {
      if (ofTournament) setPage("tournament");
      closedEndings.add(closes);
    };
    const back = { now, onLeave: leave, backTo: ofTournament ? "Back to the tournament" : undefined };
    return at.step === "draft" ? <PvpDraft view={at.draft} {...back} /> : <PvpMatch view={at.match} {...back} />;
  }
  return (
    <>
      {onMap && lookedAt ? (
        <VisitMap playerId={lookedAt} onLeave={() => setOnMap(false)} />
      ) : (
        <PvpPages
          page={page}
          onPage={(to) => {
            setPage(to);
            setLookedAt(null);
          }}
          now={now}
          lookedAt={lookedAt}
          onMap={(playerId) => {
            setLookedAt(playerId);
            setOnMap(true);
          }}
        >
          <PvpLobby challenges={at.challenges} now={now} />
        </PvpPages>
      )}
      {/* A draft or a match takes the whole page by itself. An offer or a waiting opponent is on one tab only, so the others call. */}
      <ChallengeCall
        on={onMap ? undefined : page}
        onView={(to) => {
          setOnMap(false);
          setPage(to);
        }}
      />
    </>
  );
}
