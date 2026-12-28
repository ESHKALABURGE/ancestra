import { useEffect, useState } from "react";
import { useServerNow } from "./serverTime";
import { useAction } from "./useAction";

/**
 * Sends one choice to the server at a time. `sending` is true until the server has answered, so the screen can
 * switch its buttons off meanwhile. `message` is the server's refusal in its own words, or `said` when the
 * choice went through and there is something to tell the player, or nothing. `then` runs once it went through.
 */
export function useSending() {
  const { message, run } = useAction();
  const [sending, setSending] = useState(false);
  const send = (choice: () => Promise<unknown>, said?: string, then?: () => void) => {
    setSending(true);
    void run(async () => {
      try {
        await choice();
        then?.();
        return said;
      } finally {
        setSending(false);
      }
    });
  };
  return { message, sending, send };
}

/**
 * The server's time right now, whatever the clock of this device says. The page is drawn again every `step` milliseconds so a countdown keeps up.
 * It is for showing how long is left until a moment the server named: the server alone decides what is in time.
 */
export function useClock(step = 1000) {
  const now = useServerNow();
  const [, drawAgain] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => drawAgain((draws) => draws + 1), step);
    return () => clearInterval(timer);
  }, [step]);
  return now;
}
