import { useQuery } from "convex/react";
import { useEffect, useRef } from "react";
import { api } from "../../../../convex/_generated/api";
import { ChallengeAlert, playTurnStart } from "../ui-kit";
import { dismissedOffers } from "./keptIds";
import { hasPassed, offerHeadline, type Challenge, type Challenges } from "./pvpWords";
import { useClock } from "./useSending";

// Tells a player on any page that an offer waits for their answer (docs/design/pvp.md 2.3). Nobody saves anything
// when an offer lapses, so the browser's own clock takes the call away. The server still decides every answer.

/** An offer that waits for this player, with a name for it: a counter-offer is a new offer of the same challenge. */
export interface WaitingOffer {
  id: string;
  challenge: Challenge & { answerBy: number };
  sentByYou: boolean;
}

/** The offer that waits for this player's answer right now, whether they were challenged or got a counter-offer. */
export function waitingOffer(challenges: Challenges | null | undefined, now: number): WaitingOffer | null {
  const challenge = challenges?.incoming ?? challenges?.outgoing;
  if (!challenge || challenge.state !== "open" || !challenge.yourTurn || challenge.answerBy === null) return null;
  if (hasPassed(challenge.answerBy, now)) return null;
  const { answerBy } = challenge;
  return { id: `${challenge.id}:${answerBy}`, challenge: { ...challenge, answerBy }, sentByYou: challenge === challenges?.outgoing };
}

/** Stands over every page but PvP, where the offer itself is. */
export function ChallengeCall({ screen, onView }: { screen: string; onView: () => void }) {
  const challenges = useQuery(api.challenges.mine);
  const dismissed = dismissedOffers.useIds();
  const now = useClock();
  const offer = waitingOffer(challenges, now);
  const shown = offer && screen !== "pvp" && !dismissed.includes(offer.id) ? offer : null;

  // Once for each offer, also when the player goes from page to page while it waits.
  const rung = useRef<string | null>(null);
  const shownId = shown?.id;
  useEffect(() => {
    if (!shownId || rung.current === shownId) return;
    rung.current = shownId;
    playTurnStart(true);
  }, [shownId]);

  if (!shown) return null;
  const { challenge, sentByYou } = shown;
  return (
    <ChallengeAlert
      key={shown.id}
      who={challenge.opponent.displayName}
      headline={offerHeadline(challenge, sentByYou)}
      size={challenge.size}
      wager={challenge.wager}
      answerInMs={challenge.answerBy - now}
      onView={onView}
      onDismiss={() => dismissedOffers.add(shown.id)}
    />
  );
}
