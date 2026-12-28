import { useEffect, useState } from "react";
import { useServerNow } from "./serverTime";

/** How often the time left is worked out again. It is shown in whole minutes. */
const CLOCK_STEP = 15_000;

/**
 * How long until a moment the server gave, in milliseconds (nothing while it has not), counting down while the screen is open. Display only: the
 * server decides when anything really happens.
 */
export function useTimeLeft(moment: number | undefined): number | undefined {
  const now = useServerNow();
  const [, drawAgain] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => drawAgain((draws) => draws + 1), CLOCK_STEP);
    return () => clearInterval(timer);
  }, []);
  return moment === undefined ? undefined : moment - now;
}
