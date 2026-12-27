import { useMutation } from "convex/react";
import { useEffect } from "react";
import { api } from "../../../../convex/_generated/api";
import { PRESENCE_SETTINGS } from "../../../../convex/presenceSettings.ts";

/**
 * Calls `send` at once and then every `signalSeconds`, but only while the page is on screen, and at once when it comes
 * back on screen. It waits for each answer, so signals never pile up while the connection is down. Returns how to stop.
 */
export function keepSignalling(
  send: () => Promise<unknown>,
  page: Pick<Document, "visibilityState" | "addEventListener" | "removeEventListener">,
): () => void {
  let waiting = false;
  const signal = () => {
    if (waiting || page.visibilityState !== "visible") return;
    waiting = true;
    // A lost signal is not the player's problem: the next one makes up for it.
    void send()
      .catch(() => undefined)
      .finally(() => (waiting = false));
  };
  signal();
  const timer = setInterval(signal, PRESENCE_SETTINGS.signalSeconds * 1000);
  page.addEventListener("visibilitychange", signal);
  return () => {
    clearInterval(timer);
    page.removeEventListener("visibilitychange", signal);
  };
}

/** Lets the server know the player is online for as long as `playing` is true and the game is on screen. */
export function useOnlineSignal(playing: boolean) {
  const send = useMutation(api.presence.signal);
  useEffect(() => (playing ? keepSignalling(() => send(), document) : undefined), [playing, send]);
}
