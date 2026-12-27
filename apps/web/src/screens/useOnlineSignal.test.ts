import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { PRESENCE_SETTINGS } from "../../../../convex/presenceSettings.ts";
import { keepSignalling } from "./useOnlineSignal";

const EVERY = PRESENCE_SETTINGS.signalSeconds * 1000;

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

/** A page that a test can put on screen and take off it. */
function fakePage() {
  const page = Object.assign(new EventTarget(), { visibilityState: "visible" as DocumentVisibilityState });
  const show = (visibilityState: DocumentVisibilityState) => {
    page.visibilityState = visibilityState;
    page.dispatchEvent(new Event("visibilitychange"));
  };
  return { page: page as unknown as Document, show };
}

test("a page on screen signals at once and then now and then, and stops when it is closed", async () => {
  const send = vi.fn(async () => null);
  const stop = keepSignalling(send, fakePage().page);
  expect(send).toHaveBeenCalledTimes(1);
  await vi.advanceTimersByTimeAsync(3 * EVERY);
  expect(send).toHaveBeenCalledTimes(4);
  stop();
  await vi.advanceTimersByTimeAsync(3 * EVERY);
  expect(send).toHaveBeenCalledTimes(4);
});

test("a page that is not on screen sends nothing, and signals at once when it comes back", async () => {
  const send = vi.fn(async () => null);
  const { page, show } = fakePage();
  const stop = keepSignalling(send, page);
  await vi.advanceTimersByTimeAsync(0);
  show("hidden");
  await vi.advanceTimersByTimeAsync(5 * EVERY);
  expect(send).toHaveBeenCalledTimes(1);
  show("visible");
  expect(send).toHaveBeenCalledTimes(2);
  stop();
});

test("signals do not pile up while the connection is down, and a refused one does not stop the next", async () => {
  let answer: (() => void) | undefined;
  const send = vi.fn(() => new Promise<void>((_, reject) => (answer = () => reject(new Error("lost")))));
  const stop = keepSignalling(send, fakePage().page);
  await vi.advanceTimersByTimeAsync(10 * EVERY);
  expect(send).toHaveBeenCalledTimes(1);
  answer!();
  await vi.advanceTimersByTimeAsync(EVERY);
  expect(send).toHaveBeenCalledTimes(2);
  stop();
});
