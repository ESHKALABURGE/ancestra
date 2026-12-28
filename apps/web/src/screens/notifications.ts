import type { NotificationView } from "../ui-kit";
import type { FeedEntry } from "./FeedScreen";
import { hasPassed, type Challenges } from "./pvpWords";

/**
 * Turns live server feed entries (`api.feed.latest`) into honesty notifications for the signed-in player (#122, D-13):
 * - Open objections raised by another player on the signed-in player's own entries (`entry.mine`).
 * - Replies written by an entry's owner to open objections raised by the signed-in player (`one.mine && one.reply`).
 *
 * Returns undefined while the server query is still loading so the pane shows its loading state cleanly.
 */
export function notificationsFromFeed(
  feed: readonly FeedEntry[] | null | undefined,
  readIds: readonly string[],
): NotificationView[] | undefined {
  if (feed === undefined || feed === null) return undefined;
  const read = new Set(readIds);
  const items: NotificationView[] = [];

  for (const entry of feed) {
    if (entry.mine) {
      for (const one of entry.objections) {
        const id = `objection:${one.id}`;
        items.push({
          id,
          kind: "objection",
          who: one.who,
          task: entry.task,
          text: one.reason,
          at: entry.loggedAt,
          unread: !read.has(id),
        });
      }
      continue;
    }

    for (const one of entry.objections) {
      if (!one.mine || one.reply === null) continue;
      const id = `reply:${one.id}`;
      items.push({
        id,
        kind: "reply",
        who: entry.who,
        task: entry.task,
        text: one.reply,
        at: entry.loggedAt,
        unread: !read.has(id),
      });
    }
  }

  return items;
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
