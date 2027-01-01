import { useSyncExternalStore } from "react";

// Which endings this browser has already shown. The server remembers them for every other browser
// (convex/toldEndings.ts). Only what is on the screen depends on it: how a fight ended, and everything it gave or cost, is saved on the server (CLAUDE.md, technical rules).

/** The server offers only the newest few endings, so only the newest ids are worth keeping. */
const KEEP = 50;

export function keptIds(key: string, keep = KEEP) {
  /** Ids this browser refused to save. They are remembered until the app is closed. */
  let unsaved = "";
  const listeners = new Set<() => void>();
  const read = () => {
    try {
      return `${localStorage.getItem(key) ?? ""} ${unsaved}`;
    } catch {
      return unsaved;
    }
  };
  const list = (text: string) => text.split(" ").filter(Boolean);
  const subscribe = (listener: () => void) => {
    listeners.add(listener);
    // Another tab of the same browser has shown or closed one.
    window.addEventListener("storage", listener);
    return () => {
      listeners.delete(listener);
      window.removeEventListener("storage", listener);
    };
  };
  const addMany = (incoming: readonly string[]) => {
    const existing = list(read());
    const fresh = incoming.filter((id) => id && !existing.includes(id));
    if (fresh.length === 0) return;
    const next = [...existing, ...fresh].slice(-keep);
    try {
      localStorage.setItem(key, next.join(" "));
    } catch {
      unsaved = `${unsaved} ${fresh.join(" ")}`.trim();
    }
    listeners.forEach((listener) => listener());
  };
  return {
    ids: () => list(read()),
    add(id: string) {
      addMany([id]);
    },
    addMany,
    /** The ids, for a screen that is drawn again when one is added. */
    useIds: () => list(useSyncExternalStore(subscribe, read, read)),
  };
}

/** Endings the player has seen on the screen of the fight, the draft or the match itself. */
export const watchedEndings = keptIds("ancestra.watchedEndings");
/** Endings the player has closed. */
export const closedEndings = keptIds("ancestra.closedEndings");
/**
 * Honesty notifications this browser has marked read (#122, D-13). The objections and replies themselves
 * live on the server (`api.feed.latest`); only read state is kept locally until a server read cursor exists.
 */
export const readNotifications = keptIds("ancestra.readNotifications", 200);
/** Tournaments the player won and was told so with a big moment (screens/moments). */
export const celebratedTournaments = keptIds("ancestra.celebratedTournaments");
/** Calls to PvP the player has closed (ChallengeCall.tsx). What they called for still waits on the PvP page. */
export const dismissedCalls = keptIds("ancestra.dismissedCalls");
