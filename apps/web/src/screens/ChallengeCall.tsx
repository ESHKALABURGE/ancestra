import { useQuery } from "convex/react";
import { useEffect, useRef, type ReactNode } from "react";
import { api } from "../../../../convex/_generated/api";
import { CallAlert, formatTeamSize, formatWager } from "../ui-kit";
import { dismissedCalls } from "./keptIds";
import type { PvpPage } from "./PvpPages";
import { hasPassed, offerHeadline, versus, type Challenge, type Challenges, type DraftView, type MatchView } from "./pvpWords";
import type { TournamentCall } from "./tournamentWords";
import { useClock } from "./useSending";
import { useTournamentCall, useTournamentCheck } from "./useTournamentCheck";

// Tells a player on any page what waits for them in PvP: an offer to answer, and once one is accepted the pick or the
// turn that is theirs. That is needed because the other player's screen begins the draft and the last pick begins the
// match, wherever this player is, and a missed pick or three missed turns lose the match (docs/design/pvp.md 1.2, 2.5).
// The tournament calls too: that one can be joined, that it has begun, and above all that an opponent has pressed Ready,
// because that only waits a minute (3.3). At the end it says who won.
// Everything here is the server's: what is going on, whose turn it is and until when. Only the clock is the browser's.

/** The server's answers the call is made from. Undefined while one has not arrived or was not asked for. */
export interface CallAnswers {
  challenges: Challenges | null | undefined;
  draft?: DraftView | null;
  match?: MatchView | null;
  tournament?: TournamentCall | null;
}

export interface Call {
  /** One name for each thing to do: every new offer, pick and turn calls again. */
  id: string;
  /** An offer can be waved away. A match cannot, because staying away loses it: its call only becomes small. */
  about: "offer" | "match";
  /** Whether it waits for this player, or is only there as the way back to what is going on. */
  yours: boolean;
  headline: string;
  /** The same in two or three words. */
  short: string;
  details: string;
  /** The moment it has to be done by. Null where the server has set none. */
  by: number | null;
  go: string;
  /** The PvP page it leads to. */
  page: PvpPage;
}

/** An offer, a draft and a match are on the first page of PvP. */
const PAGE = "challenges";
const terms = (size: number, wager: number) => [formatTeamSize(size), formatWager(wager)].filter(Boolean).join(" · ");
const accepted = (challenges: Challenges | null | undefined): Challenge | null =>
  [challenges?.incoming, challenges?.outgoing].find((challenge) => challenge?.state === "accepted") ?? null;

/** What the tournament wants from this player. Only while they are free, because nothing of it can be done in a match. */
function tournamentCall(view: TournamentCall | null | undefined, now: number): Call | null {
  if (!view) return null;
  const call = { about: "offer", yours: true, by: null, go: "View", page: "tournament" } as const;
  const size = versus(view.size);
  if (view.state === "open") {
    if (view.you.entered || !view.you.join.allowed) return null;
    const headline = `${view.openedBy.displayName} opened a tournament`;
    return { ...call, id: `${view.tournamentId}:open`, headline, short: headline, details: `${size} · ${view.entrants.length} of ${view.mostEntrants} joined` };
  }
  if (view.state === "finished" && view.champion && view.you.entered) {
    // The two of the final were there. The others hear how it ended.
    if (view.fixtures.some(({ stage, yours }) => stage === "final" && yours)) return null;
    const headline = `${view.champion.displayName} won the tournament`;
    return { ...call, id: `${view.tournamentId}:won`, headline, short: headline, details: size };
  }
  if (view.state !== "running") return null;
  const toPlay = view.fixtures.filter(({ yours, status }) => yours && status === "notStarted");
  const waiting = toPlay.find(({ ready }) => ready && !ready.yours && !hasPassed(ready.until, now));
  if (waiting?.ready) {
    const { displayName, until } = waiting.ready;
    const headline = `${displayName} is ready to play you`;
    return { ...call, id: `${view.tournamentId}:${waiting.fixture}:${until}`, headline, short: headline, details: waiting.stage === "final" ? "The final" : "Tournament match", by: until, go: "Play" };
  }
  const next = toPlay[0];
  if (!next) return null;
  if (next.stage === "final") return { ...call, id: `${view.tournamentId}:final`, headline: "You are in the final", short: "You are in the final", details: size };
  return { ...call, id: `${view.tournamentId}:begun`, headline: "The tournament has begun", short: "The tournament has begun", details: size };
}

function offerCall(challenges: Challenges, now: number): Call | null {
  const challenge = challenges.incoming ?? challenges.outgoing;
  if (!challenge || !challenge.yourTurn || challenge.answerBy === null || hasPassed(challenge.answerBy, now)) return null;
  const headline = offerHeadline(challenge, challenge === challenges.outgoing);
  // A counter-offer is a new offer of the same challenge, with a new deadline.
  return { id: `${challenge.id}:${challenge.answerBy}`, about: "offer", yours: true, headline, short: headline, details: terms(challenge.size, challenge.wager), by: challenge.answerBy, go: "View", page: PAGE };
}

function draftCall(challenge: Challenge, draft: DraftView | null, now: number): Call {
  const name = challenge.opponent.displayName;
  const about = "match" as const;
  const details = terms(challenge.size, challenge.wager);
  if (!draft || draft.state === "notBegun") {
    return { id: `${challenge.id}:on`, about, yours: true, headline: `Your match against ${name} is on`, short: "Your match is on", details, by: null, go: "Pick", page: PAGE };
  }
  // A pick that ran out ends the draft at once. The PvP page has the server save it, and says who lost.
  if (draft.state === "forfeited" || (draft.pickBy !== null && hasPassed(draft.pickBy, now))) {
    return { id: `${draft.draftId}:over`, about, yours: true, headline: `The draft against ${name} is over`, short: "The draft is over", details, by: null, go: "View", page: PAGE };
  }
  const pick = draft.picksMade.A + draft.picksMade.B;
  return draft.yourPick
    ? { id: `${draft.draftId}:pick:${pick}`, about, yours: true, headline: `Your pick against ${name}`, short: "Your pick", details: "A missed pick is a loss", by: draft.pickBy, go: "Pick", page: PAGE }
    : { id: `${draft.draftId}:wait:${pick}`, about, yours: false, headline: `${name} is picking`, short: `${name} is picking`, details, by: null, go: "View", page: PAGE };
}

function matchCall(challenge: Challenge, match: MatchView): Call | null {
  const name = challenge.opponent.displayName;
  const about = "match" as const;
  const details = terms(challenge.size, challenge.wager);
  if (match.status === "over") return null;
  if (match.status === "notStarted") {
    return { id: `${challenge.id}:ready`, about, yours: true, headline: `Your match against ${name} is on`, short: "Your match is on", details, by: null, go: "Play", page: PAGE };
  }
  const { turn, youAre, timedOutTurnsInARow, timedOutTurnsToForfeit } = match;
  if (!turn?.yours) return { id: `${match.matchId}:wait`, about, yours: false, headline: `${name} is playing`, short: `${name} is playing`, details, by: null, go: "View", page: PAGE };
  const missed = timedOutTurnsInARow?.[youAre] ?? 0;
  return {
    id: `${match.matchId}:turn:${turn.beganAt}`,
    about,
    yours: true,
    headline: `Your turn against ${name}`,
    short: "Your turn",
    details: missed > 0 ? `Missed ${missed} of ${timedOutTurnsToForfeit}, then you lose` : details,
    by: turn.endsAt,
    go: "Play",
    page: PAGE,
  };
}

/** What PvP wants from this player right now, or null when it wants nothing. What is on the page `on` already does not call. */
export function callFor({ challenges, draft, match, tournament }: CallAnswers, now: number, on?: PvpPage): Call | null {
  if (!challenges) return null;
  const challenge = accepted(challenges);
  if (!challenge) return [offerCall(challenges, now), tournamentCall(tournament, now)].find((call) => call && call.page !== on) ?? null;
  if (draft === undefined || match === undefined) return null;
  return match ? matchCall(challenge, match) : draftCall(challenge, draft, now);
}

/**
 * The call, over whatever page is open. `quiet` is for where another one is on the screen already, and `on` is the page
 * of PvP that is open. `otherwise` stands in its place while nothing calls. While they are `fighting` a wild creature the tournament waits. The draft and the match are asked for only while there is one.
 */
export function ChallengeCall({ quiet = false, fighting = false, on, onView, otherwise = null }: { quiet?: boolean; fighting?: boolean; on?: PvpPage; onView: (page: PvpPage) => void; otherwise?: ReactNode }) {
  const challenges = useQuery(api.challenges.mine);
  const playing = !quiet && accepted(challenges) !== null;
  const draft = useQuery(api.draft.mine, playing ? {} : "skip");
  const match = useQuery(api.matches.view, playing ? {} : "skip");
  const tournament = useTournamentCall(!quiet && !fighting && !playing);
  useTournamentCheck(tournament);
  const dismissed = dismissedCalls.useIds();
  const now = useClock();
  const call = quiet ? null : callFor({ challenges, draft, match, tournament }, now, on);
  const small = call !== null && (!call.yours || dismissed.includes(call.id));
  const shown = call && small && call.about === "offer" ? null : call;

  // Whoever looks at the tournament has seen that it is open or has begun, and is not told again on the next page.
  const seen = on === "tournament" ? tournamentCall(tournament, now) : null;
  const seenId = seen?.by === null ? seen.id : null;
  useEffect(() => {
    if (seenId) dismissedCalls.add(seenId);
  }, [seenId]);

  // Once for each thing to do, also when the player goes from page to page while it waits.
  const rung = useRef<string | null>(null);
  const ringing = shown && !small ? shown.id : null;
  useEffect(() => {
    if (ringing === null || rung.current === ringing) return;
    rung.current = ringing;
    // The sounds of a fight are not needed to open the game. When they cannot be had, the call is still on the screen.
    void import("../ui-kit/audio/battleAudio").then(({ playTurnStart }) => playTurnStart(true), () => {});
  }, [ringing]);

  if (!shown) return otherwise;
  return (
    <CallAlert
      key={shown.id}
      headline={small ? shown.short : shown.headline}
      details={shown.details}
      leftMs={shown.by === null ? undefined : shown.by - now}
      go={shown.go}
      small={small}
      onGo={() => onView(shown.page)}
      onDismiss={small ? undefined : () => dismissedCalls.add(shown.id)}
      dismissLabel={shown.about === "match" ? "Make it small" : shown.page === "tournament" ? "Dismiss" : "Dismiss challenge alert"}
    />
  );
}
