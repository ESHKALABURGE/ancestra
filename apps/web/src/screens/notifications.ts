import type { FunctionReturnType } from "convex/server";
import type { api } from "../../../../convex/_generated/api";
import type { NotificationView } from "../ui-kit";
import { hasPassed, type Challenges } from "./pvpWords";

type ObjectionNews = FunctionReturnType<typeof api.objections.forMe>;

/** What the server says about objections (`api.objections.forMe`), for the bell. Undefined while it has not answered. */
export function notificationsFromObjections(news: ObjectionNews | undefined, readIds: readonly string[]): NotificationView[] | undefined {
  return news?.map(({ id, kind, who, task, text, at }) => {
    const mark = `${kind}:${id}`;
    return { id: mark, kind, who, task, text, at, unread: !readIds.includes(mark) };
  });
}

/**
 * The offer that waits for this player's answer (`api.challenges.mine`), if there is one. It stands in the list for as
 * long as it can be answered, which is a minute, so it is always new.
 */
export function notificationsFromChallenges(challenges: Challenges | null | undefined, now: number, readIds: readonly string[]): NotificationView[] {
  const offer = challenges?.incoming ?? challenges?.outgoing;
  if (!offer?.yourTurn || offer.answerBy === null || hasPassed(offer.answerBy, now)) return [];
  // Another wager is a new offer of the same challenge.
  const id = `challenge:${offer.id}:${offer.answerBy}`;
  return [{ id, kind: "challenge", who: offer.opponent.displayName, size: offer.size, wager: offer.wager, counter: offer === challenges?.outgoing, at: now, unread: !readIds.includes(id) }];
}

/** Screen destination opened when a player taps a notification row. */
export function destinationForNotification(item: Pick<NotificationView, "kind">): "feed" | "pvp" {
  return item.kind === "challenge" ? "pvp" : "feed";
}
