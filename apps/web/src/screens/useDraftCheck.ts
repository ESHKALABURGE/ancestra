import { useMutation } from "convex/react";
import { useEffect } from "react";
import { api } from "../../../../convex/_generated/api";

/** While a check is due and nothing has changed, the server is asked again this often, in milliseconds. */
const CHECK_AGAIN = 5000;

/**
 * Asks the server to look at the player's draft whenever `due` is true. A draft cannot save anything by itself,
 * so a pick that ran out of time is saved only when a screen asks. `now` is the server's time as this screen knows it.
 */
export function useDraftCheck(due: boolean, now: number) {
  const check = useMutation(api.draft.check);
  // Changes every few seconds while a check is due, so the server is asked again if this clock ran ahead of its own.
  const attempt = due ? Math.floor(now / CHECK_AGAIN) : null;
  useEffect(() => {
    // A check that finds nothing to do is not a mistake, so nothing is said about it.
    if (due) void check().catch(() => undefined);
  }, [due, attempt, check]);
}
