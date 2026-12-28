import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { forgetServerTime, heardServerTime, heardServerTimeOnce, serverNow, watchClock } from "./serverTime";
import { keepSignalling } from "./useOnlineSignal";

const NOW = Date.parse("2026-12-27T12:00:00+08:00");
const DAY = 24 * 60 * 60 * 1000;

beforeEach(() => {
  vi.useFakeTimers({ now: NOW });
  forgetServerTime();
});
afterEach(() => void vi.useRealTimers());

test("until the server has said its time, the clock of the device has to do", () => {
  expect(serverNow()).toBe(NOW);
});

test("a device that is two days wrong, either way, still shows the server's time, and it goes on from there", () => {
  for (const wrong of [-2 * DAY, 2 * DAY]) {
    forgetServerTime();
    vi.setSystemTime(NOW + wrong);
    heardServerTime(NOW);
    expect(serverNow()).toBe(NOW);
    vi.setSystemTime(NOW + wrong + 5000);
    expect(serverNow()).toBe(NOW + 5000);
  }
});

test("half of the time on the way is counted, and a tiny difference changes nothing", () => {
  heardServerTime(NOW + 10_000, 400);
  expect(serverNow()).toBe(NOW + 10_200);
  heardServerTime(NOW + 10_400);
  expect(serverNow()).toBe(NOW + 10_200);
});

test("an answer that may be old counts only while nothing better is known", () => {
  heardServerTimeOnce(NOW + DAY);
  expect(serverNow()).toBe(NOW + DAY);
  heardServerTimeOnce(NOW - DAY);
  expect(serverNow()).toBe(NOW + DAY);
});

test("moving the clock while the game is open is noticed within a second, and time passing by itself is not", () => {
  const onJump = vi.fn();
  const stop = watchClock(onJump);
  vi.advanceTimersByTime(60_000);
  expect(onJump).not.toHaveBeenCalled();
  vi.setSystemTime(Date.now() + DAY);
  vi.advanceTimersByTime(1000);
  expect(onJump).toHaveBeenCalledTimes(1);
  vi.setSystemTime(Date.now() - 3 * DAY);
  vi.advanceTimersByTime(1000);
  expect(onJump).toHaveBeenCalledTimes(2);
  stop();
  vi.setSystemTime(Date.now() + DAY);
  vi.advanceTimersByTime(5000);
  expect(onJump).toHaveBeenCalledTimes(2);
});

test("a page on screen asks the server for the time again as soon as somebody moved the clock", async () => {
  const send = vi.fn(async () => null);
  const page = Object.assign(new EventTarget(), { visibilityState: "visible" }) as unknown as Document;
  const stop = keepSignalling(send, page);
  await vi.advanceTimersByTimeAsync(2000);
  expect(send).toHaveBeenCalledTimes(1);
  vi.setSystemTime(Date.now() + DAY);
  await vi.advanceTimersByTimeAsync(1000);
  expect(send).toHaveBeenCalledTimes(2);
  stop();
});
