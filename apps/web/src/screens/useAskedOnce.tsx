import { ConvexError } from "convex/values";
import { useEffect, useState } from "react";
import { Button, Loading } from "../ui-kit";
import { useSending } from "./useSending";

/** The last answer to each question and whose it is, shown at once when a page is opened again while a new one is on its way. */
const lastSeen = new Map<string, { by: string; answer: unknown }>();

/**
 * Something the server counts from a lot of rows. It is asked for once when the page opens, not followed live: that would
 * count again at every log. `me` is the player who asks, once that is known.
 */
export function useAskedOnce<Answer>(what: string, me: string | undefined, ask: () => Promise<Answer | null>) {
  const { message, sending, send } = useSending();
  const [answer, setAnswer] = useState<Answer | null>(null);
  const load = () =>
    send(async () => {
      const found = await ask();
      if (!found) throw new ConvexError("Please sign in again.");
      setAnswer(found);
    });
  // Once, when the page opens.
  useEffect(load, []);
  if (answer && me) lastSeen.set(what, { by: me, answer });
  const seen = lastSeen.get(what);
  return { shown: answer ?? (me && seen?.by === me ? (seen.answer as Answer) : null), message, sending, load };
}

/** What stands there while there is no answer: that it is coming, or why not. */
export function NotHereYet({ message, sending, load }: { message: string | null; sending: boolean; load: () => void }) {
  if (sending || !message) return <Loading />;
  return (
    <div className="anc-pn anc-note">
      <p>{message}</p>
      <Button onClick={load}>Try again</Button>
    </div>
  );
}
