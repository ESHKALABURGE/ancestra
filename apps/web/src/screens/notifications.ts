import type { NotificationView } from "../ui-kit";
import type { FeedEntry } from "./FeedScreen";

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

/** Screen destination opened when a player taps a notification row. */
export function destinationForNotification(item: Pick<NotificationView, "kind">): "feed" | "pvp" {
  return item.kind === "challenge" ? "pvp" : "feed";
}
