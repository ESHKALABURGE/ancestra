import { useEffect, useRef } from "react";

/** The page of the game that is kept in an entry of the browser's history. Null when it is not one of ours. */
export function pageIn(state: unknown): string | null {
  const page = state && typeof state === "object" && "page" in state ? state.page : null;
  return typeof page === "string" ? page : null;
}

/** Keeps a page that was opened, unless the browser is on it already. The first one after loading takes the place of what was there. */
export function keepPage(history: Pick<History, "state" | "pushState" | "replaceState">, page: string, first: boolean) {
  if (pageIn(history.state) === page) return;
  if (first) history.replaceState({ page }, "");
  else history.pushState({ page }, "");
}

/**
 * Lets Back in the browser, and the gesture for it on a phone, open the page before. Without it one swipe too many
 * leaves the game, also in the middle of a match.
 */
export function useBrowserBack(page: string, open: (page: string) => void) {
  const first = useRef(true);
  const opens = useRef(open);
  opens.current = open;
  useEffect(() => {
    keepPage(window.history, page, first.current);
    first.current = false;
  }, [page]);
  useEffect(() => {
    const onBack = ({ state }: PopStateEvent) => {
      const before = pageIn(state);
      if (before) opens.current(before);
    };
    window.addEventListener("popstate", onBack);
    return () => window.removeEventListener("popstate", onBack);
  }, []);
}
