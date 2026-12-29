import { useEffect, useState } from "react";
import { CallAlert, type NotificationView } from "../ui-kit";

/** How long it stays, in milliseconds. Nothing is lost when it goes: the bell keeps it. */
const STAYS = 8000;

/** What it says: who objected, or how many new objections there are. */
export const objectionWords = (news: readonly NotificationView[]) => (news.length === 1 ? `${news[0]!.who} objected` : `${news.length} new objections`);

/**
 * A small call when somebody objects to an entry of this player, wherever in the game they are. Whoever comes back
 * after a while is told once how many there are. It waits while they fight.
 */
export function ObjectionCall({ items, wait, onOpen }: { items: readonly NotificationView[] | undefined; wait: boolean; onOpen: (news: readonly NotificationView[]) => void }) {
  const [told, setTold] = useState<readonly string[]>([]);
  const news = (items ?? []).filter(({ id, kind, unread }) => kind === "objection" && unread && !told.includes(id));
  const ids = news.map(({ id }) => id).join(" ");
  useEffect(() => {
    if (!ids || wait) return;
    const over = setTimeout(() => setTold((before) => [...before, ...ids.split(" ")]), STAYS);
    return () => clearTimeout(over);
  }, [ids, wait]);
  if (!ids || wait) return null;
  return (
    <CallAlert
      key={ids}
      about="objection"
      headline={objectionWords(news)}
      details={news.length === 1 ? (news[0]!.task ?? "") : "Read them under the bell"}
      go="View"
      onGo={() => onOpen(news)}
      onDismiss={() => setTold((before) => [...before, ...ids.split(" ")])}
      dismissLabel="Dismiss"
    />
  );
}
