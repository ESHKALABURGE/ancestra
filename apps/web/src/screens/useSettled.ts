import { useRef } from "react";

/** A press this soon after a button came up, in milliseconds, was meant for what stood there before it. */
export const TOO_SOON = 400;

/** Remembers since when something is on the screen, and whether that is long enough to have been pressed on purpose. */
export function settling(clock: () => number = () => performance.now()) {
  let shown: { what: unknown; since: number } | null = null;
  return {
    shows(what: unknown) {
      if (shown === null || shown.what !== what) shown = { what, since: clock() };
    },
    settled: () => shown !== null && clock() - shown.since >= TOO_SOON,
  };
}

/**
 * For a button that comes up in the place of the one that was just pressed. The second tap of a double tap would land on
 * it: "Join" would leave again, a question would answer itself, and the next creature would be picked or moved. So a
 * press is only taken when this answers true. `what` names what the button does now.
 */
export function useSettled(what: unknown): () => boolean {
  const kept = useRef<ReturnType<typeof settling>>(undefined);
  kept.current ??= settling();
  kept.current.shows(what);
  return kept.current.settled;
}
