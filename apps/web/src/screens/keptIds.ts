import { useSyncExternalStore } from "react";

// Which endings this browser has already shown, so that each is told once. Only what is on the screen depends on
// it: how a fight ended, and everything it gave or cost, is saved on the server (CLAUDE.md, technical rules).

/** The server offers only the newest few endings, so only the newest ids are worth keeping. */
const KEEP = 50;

function keptIds(key: string) {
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
  return {
    ids: () => list(read()),
    add(id: string) {
      const ids = list(read());
      if (ids.includes(id)) return;
      try {
        localStorage.setItem(key, [...ids, id].slice(-KEEP).join(" "));
      } catch {
        unsaved = `${unsaved} ${id}`;
      }
      listeners.forEach((listener) => listener());
    },
    /** The ids, for a screen that is drawn again when one is added. */
    useIds: () => list(useSyncExternalStore(subscribe, read, read)),
  };
}

/** Endings the player has seen on the screen of the fight, the draft or the match itself. */
export const watchedEndings = keptIds("ancestra.watchedEndings");
/** Endings the player has closed. */
export const closedEndings = keptIds("ancestra.closedEndings");
