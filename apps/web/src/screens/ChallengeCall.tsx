import { useQuery } from "convex/react";
import { useEffect, useRef } from "react";
import { api } from "../../../../convex/_generated/api";
import { CallAlert, formatTeamSize, formatWager } from "../ui-kit";
import { dismissedCalls } from "./keptIds";
import { hasPassed, offerHeadline, type Challenge, type Challenges, type DraftView, type MatchView } from "./pvpWords";
import { useClock } from "./useSending";

// Tells a player on any page what waits for them in PvP: an offer to answer, and once one is accepted the pick or the
// turn that is theirs. That is needed because the other player's screen begins the draft and the last pick begins the
// match, wherever this player is, and a missed pick or three missed turns lose the match (docs/design/pvp.md 1.2, 2.5).
// Everything here is the server's: what is going on, whose turn it is and until when. Only the clock is the browser's.

/** The server's answers the call is made from. Undefined while one has not arrived or was not asked for. */
export interface CallAnswers {
  challenges: Challenges | null | undefined;
  draft?: DraftView | null;
  match?: MatchView | null;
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
}

const terms = (size: number, wager: number) => [formatTeamSize(size), formatWager(wager)].filter(Boolean).join(" · ");
const accepted = (challenges: Challenges | null | undefined): Challenge | null =>
  [challenges?.incoming, challenges?.outgoing].find((challenge) => challenge?.state === "accepted") ?? null;

function offerCall(challenges: Challenges, now: number): Call | null {
  const challenge = challenges.incoming ?? challenges.outgoing;
  if (!challenge || !challenge.yourTurn || challenge.answerBy === null || hasPassed(challenge.answerBy, now)) return null;
  const headline = offerHeadline(challenge, challenge === challenges.outgoing);
  // A counter-offer is a new offer of the same challenge, with a new deadline.
  return { id: `${challenge.id}:${challenge.answerBy}`, about: "offer", yours: true, headline, short: headline, details: terms(challenge.size, challenge.wager), by: challenge.answerBy, go: "View" };
}

function draftCall(challenge: Challenge, draft: DraftView | null, now: number): Call {
  const name = challenge.opponent.displayName;
  const about = "match" as const;
  const details = terms(challenge.size, challenge.wager);
  if (!draft || draft.state === "notBegun") {
    return { id: `${challenge.id}:on`, about, yours: true, headline: `Your match against ${name} is on`, short: "Your match is on", details, by: null, go: "Pick" };
  }
  // A pick that ran out ends the draft at once. The PvP page has the server save it, and says who lost.
  if (draft.state === "forfeited" || (draft.pickBy !== null && hasPassed(draft.pickBy, now))) {
    return { id: `${draft.draftId}:over`, about, yours: true, headline: `The draft against ${name} is over`, short: "The draft is over", details, by: null, go: "View" };
  }
  const pick = draft.picksMade.A + draft.picksMade.B;
  return draft.yourPick
    ? { id: `${draft.draftId}:pick:${pick}`, about, yours: true, headline: `Your pick against ${name}`, short: "Your pick", details: "A missed pick is a loss", by: draft.pickBy, go: "Pick" }
    : { id: `${draft.draftId}:wait:${pick}`, about, yours: false, headline: `${name} is picking`, short: `${name} is picking`, details, by: null, go: "View" };
}

function matchCall(challenge: Challenge, match: MatchView): Call | null {
  const name = challenge.opponent.displayName;
  const about = "match" as const;
  const details = terms(challenge.size, challenge.wager);
  if (match.status === "over") return null;
  if (match.status === "notStarted") {
    return { id: `${challenge.id}:ready`, about, yours: true, headline: `Your match against ${name} is on`, short: "Your match is on", details, by: null, go: "Play" };
  }
  const { turn, youAre, timedOutTurnsInARow, timedOutTurnsToForfeit } = match;
  if (!turn?.yours) return { id: `${match.matchId}:wait`, about, yours: false, headline: `${name} is playing`, short: `${name} is playing`, details, by: null, go: "View" };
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
  };
}

/** What PvP wants from this player right now, or null when it wants nothing. */
export function callFor({ challenges, draft, match }: CallAnswers, now: number): Call | null {
  if (!challenges) return null;
  const challenge = accepted(challenges);
  if (!challenge) return offerCall(challenges, now);
  if (draft === undefined || match === undefined) return null;
  return match ? matchCall(challenge, match) : draftCall(challenge, draft, now);
}

/**
 * The call, over whatever page is open. `quiet` is for where the thing itself is on the screen already.
 * The draft and the match are asked for only while there is one.
 */
export function ChallengeCall({ quiet = false, onView }: { quiet?: boolean; onView: () => void }) {
  const challenges = useQuery(api.challenges.mine);
  const playing = !quiet && accepted(challenges) !== null;
  const draft = useQuery(api.draft.mine, playing ? {} : "skip");
  const match = useQuery(api.matches.view, playing ? {} : "skip");
  const dismissed = dismissedCalls.useIds();
  const now = useClock();
  const call = quiet ? null : callFor({ challenges, draft, match }, now);
  const small = call !== null && (!call.yours || dismissed.includes(call.id));
  const shown = call && small && call.about === "offer" ? null : call;

  // Once for each thing to do, also when the player goes from page to page while it waits.
  const rung = useRef<string | null>(null);
  const ringing = shown && !small ? shown.id : null;
  useEffect(() => {
    if (ringing === null || rung.current === ringing) return;
    rung.current = ringing;
    // The sounds of a fight are not needed to open the game. When they cannot be had, the call is still on the screen.
    void import("../ui-kit/audio/battleAudio").then(({ playTurnStart }) => playTurnStart(true), () => {});
  }, [ringing]);

  if (!shown) return null;
  return (
    <CallAlert
      key={shown.id}
      headline={small ? shown.short : shown.headline}
      details={shown.details}
      leftMs={shown.by === null ? undefined : shown.by - now}
      go={shown.go}
      small={small}
      onGo={onView}
      onDismiss={small ? undefined : () => dismissedCalls.add(shown.id)}
      dismissLabel={shown.about === "offer" ? "Dismiss challenge alert" : "Make it small"}
    />
  );
}
