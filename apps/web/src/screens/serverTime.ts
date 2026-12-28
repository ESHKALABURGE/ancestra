import { useSyncExternalStore } from "react";

// What time it is, by the server's clock. The clock of a phone or a laptop can be wrong, or be changed on purpose. The
// server never looks at it, so nothing is gained by that, but a countdown would show nonsense, and a button could look
// ready and then be refused. Everything on a screen that says how long, how long ago or "today" asks here.
// The server says its time when the player is loaded, and with every signal that the game is open (useOnlineSignal.ts).

/** How far the server's clock is ahead of this device's, in milliseconds. Null until the server said its time. */
let ahead: number | null = null;
const listeners = new Set<() => void>();
/** A difference below this is the time an answer was on its way, and is not worth drawing the screens again for. */
const WORTH_IT = 500;

export const serverNow = () => Date.now() + (ahead ?? 0);

/** The server said what time it is. `travelled` is how long the question and the answer were on their way together. */
export function heardServerTime(said: number, travelled = 0) {
  const found = said + travelled / 2 - Date.now();
  if (ahead !== null && Math.abs(found - ahead) < WORTH_IT) return;
  ahead = found;
  listeners.forEach((listener) => listener());
}

/** The same, from an answer that may be older than it looks. It only counts while nothing better is known. */
export function heardServerTimeOnce(said: number) {
  if (ahead === null) heardServerTime(said);
}

/** For the tests. */
export function forgetServerTime() {
  ahead = null;
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

/** The server's time, for a screen that is drawn again when the clock of this device turns out to be wrong. */
export function useServerNow(): number {
  useSyncExternalStore(subscribe, () => ahead, () => ahead);
  return serverNow();
}

/** How often is looked whether somebody moved the clock of this device. */
const LOOK = 1000;
/** A clock that moved this much more or less than the time that passed was moved. A device that slept looks the same. */
const JUMP = 2000;

/** Calls `onJump` when the clock of this device was moved, so the server can be asked for the time again. Returns how to stop. */
export function watchClock(onJump: () => void): () => void {
  const started = () => Date.now() - performance.now();
  let was = started();
  const timer = setInterval(() => {
    const is = started();
    if (Math.abs(is - was) > JUMP) onJump();
    was = is;
  }, LOOK);
  return () => clearInterval(timer);
}
