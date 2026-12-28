import { useCallback, useRef, useState } from "react";
import { showCrash } from "../errors/crash";
import { wordsForPlayer } from "../errors/errorReport";

/**
 * Sends choices to the server, in order, and keeps the message to show the player.
 * An answer the server means for the player ("Finish your fight first.") is shown as it is, and a lost connection
 * gets a short message. Anything else is an error nobody expected, and goes to the error page.
 * `limit` is how many may be waiting for an answer at once; any more are ignored.
 */
export function useAction(limit = 1) {
  const [message, setMessage] = useState<string | null>(null);
  const waiting = useRef(0);
  const run = useCallback(
    async (action: () => Promise<string | null | void>) => {
      if (waiting.current >= limit) return;
      waiting.current += 1;
      try {
        setMessage((await action()) ?? null);
      } catch (error) {
        const words = wordsForPlayer(error);
        if (words === null) showCrash(error);
        else setMessage(words);
      } finally {
        waiting.current -= 1;
      }
    },
    [limit],
  );
  return { message, run };
}
