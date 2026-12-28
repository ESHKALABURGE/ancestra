// The one place an unexpected error is handed to, from anywhere in the game (#509). CrashGuard listens and shows
// the error page.

import type { ErrorToSave } from "./errorReport";
import { noteStep } from "./steps";

type Listener = (error: unknown) => void;
let listener: Listener | null = null;
let page = "start";

/** Remembers where the player is, so that an error can say so. A name of ours, never something a player typed. */
export function notePage(name: string) {
  if (name !== page && name !== "loading") noteStep(`page ${name}`);
  page = name;
}
export const currentPage = () => page;

let player: string | undefined;
/** The name everybody sees in the game, for the text a player copies. It is never saved with an error. */
export function notePlayer(name: string | undefined) {
  player = name;
}
export const currentPlayer = () => player;

/** Shows the error page. For errors nobody expected: an answer like "Finish your fight first." is not one. */
export function showCrash(error: unknown) {
  listener?.(error);
}

type Saver = (error: ErrorToSave) => Promise<unknown>;
let saver: Saver | null = null;

/** Says how an error is sent to the server. App.tsx sets it once there is a server to talk to. */
export function saveErrorsWith(next: Saver) {
  saver = next;
}

/** Sends an error to the server, so that we hear of it (#511). It never makes a second error of its own. */
export function saveError(error: ErrorToSave) {
  try {
    // Somebody signed out is refused, and a server that is down does not answer. Neither matters to the player.
    void saver?.(error).catch(() => undefined);
  } catch {
    // The same: there is nothing more to do here.
  }
}

export function onCrash(next: Listener): () => void {
  listener = next;
  return () => {
    if (listener === next) listener = null;
  };
}

/**
 * True for an error that reached the window but broke nothing of ours: a browser extension's, a sound the browser
 * would not play yet, or a request in the background that lost its connection and is tried again by itself.
 */
export function isHarmless(error: unknown, message = ""): boolean {
  if (error === undefined || error === null) return true;
  if (/ResizeObserver loop/.test(message)) return true;
  if (!(error instanceof Error) && !(typeof DOMException !== "undefined" && error instanceof DOMException)) return true;
  if (error.name === "AbortError" || error.name === "NotAllowedError") return true;
  if (/failed to fetch|load failed|networkerror/i.test(error.message)) return true;
  return /(?:chrome|moz|safari-web)-extension:\/\//.test(error.stack ?? "");
}
