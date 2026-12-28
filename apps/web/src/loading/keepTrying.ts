// What to do when a piece of the game could not be loaded: try again by itself, for as long as it takes.

/** How long to wait before each new try, in milliseconds. The last one is used from then on. */
export const WAITS = [1_000, 2_000, 4_000, 8_000, 15_000] as const;

/** Waits this long, or until the browser says the internet is back, if that is sooner. */
export function waitOrOnline(ms: number, page: Pick<Window, "addEventListener" | "removeEventListener"> = window): Promise<void> {
  return new Promise((resolve) => {
    const done = () => {
      clearTimeout(timer);
      page.removeEventListener("online", done);
      resolve();
    };
    const timer = setTimeout(done, ms);
    page.addEventListener("online", done);
  });
}

/** Loads something, and tries again until it is there. `onMissed` hears of every try that failed. */
export async function keepTrying<T>(load: () => Promise<T>, { wait = waitOrOnline, onMissed }: { wait?: (ms: number) => Promise<void>; onMissed?: () => void } = {}): Promise<T> {
  for (let missed = 0; ; missed += 1) {
    try {
      return await load();
    } catch {
      onMissed?.();
      await wait(WAITS[Math.min(missed, WAITS.length - 1)]!);
    }
  }
}
