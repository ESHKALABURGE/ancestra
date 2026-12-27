import { ConvexError } from "convex/values";
import { useCallback, useRef, useState } from "react";

/**
 * Sends choices to the server, in order, and keeps the message to show the player.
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
        setMessage(error instanceof ConvexError ? String(error.data) : "Something went wrong. Please try again.");
      } finally {
        waiting.current -= 1;
      }
    },
    [limit],
  );
  return { message, run };
}
