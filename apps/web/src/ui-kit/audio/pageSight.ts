// Whether the player can see the game. A phone goes on playing the sound of a page that is out of sight: Safari put
// aside, the phone locked, or another tab in front. So everything here that makes a sound asks this file first.

/** True after the page was left. An iPhone keeps such a page whole, and may show it again later as it was. */
let left = false;

/** True while the game is in the background. Always false where there is no page, as in a test. */
export function isPageHidden(): boolean {
  return left || (typeof document !== "undefined" && document.visibilityState === "hidden");
}

/** Says when the game goes out of sight (true) and when it is back (false). Returns how to stop. */
export function watchPageSight(onChange: (hidden: boolean) => void): () => void {
  if (typeof window === "undefined" || typeof document === "undefined") return () => {};
  if (typeof window.addEventListener !== "function" || typeof document.addEventListener !== "function") return () => {};
  let was = isPageHidden();
  const look = (gone: boolean) => {
    left = gone;
    const hidden = isPageHidden();
    if (hidden === was) return;
    was = hidden;
    onChange(hidden);
  };
  const onSight = () => look(false);
  const onLeave = () => look(true);
  document.addEventListener("visibilitychange", onSight);
  window.addEventListener("pageshow", onSight);
  window.addEventListener("pagehide", onLeave);
  return () => {
    document.removeEventListener("visibilitychange", onSight);
    window.removeEventListener("pageshow", onSight);
    window.removeEventListener("pagehide", onLeave);
  };
}
