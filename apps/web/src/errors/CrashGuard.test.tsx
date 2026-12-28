import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, expect, test, vi } from "vitest";
import { ERROR_PAGE_TEXT } from "../ui-kit";
import { audienceFor, ERROR_AUDIENCE } from "./audience";
import { isHarmless, notePage, onCrash, saveError, saveErrorsWith, showCrash } from "./crash";
import { CrashGuard } from "./CrashGuard";
import { describeError } from "./errorReport";

afterEach(() => notePage("start"));

/** What a player sees once `error` has been caught. */
function pageFor(error: unknown, audience: "testing" | "player") {
  const guard = new CrashGuard({ children: "the game", audience });
  guard.state = CrashGuard.getDerivedStateFromError(error);
  return renderToStaticMarkup(guard.render());
}
const broken = new TypeError("Cannot read properties of undefined (reading 'sideEntrances')");

test("while nothing is wrong, the game is there", () => {
  expect(renderToStaticMarkup(<CrashGuard>the game</CrashGuard>)).toBe("the game");
});

test("while testing, a crash shows a short reason, a button to copy the details and a way back", () => {
  const page = pageFor(broken, "testing");
  expect(page).toContain("missing something it needed");
  expect(page).toContain(ERROR_PAGE_TEXT.testing.copy);
  expect(page).toContain(ERROR_PAGE_TEXT.reload);
});

test("on the live site, a crash shows no reason and nothing to copy", () => {
  const page = pageFor(broken, "player");
  expect(page).toContain("get back to you");
  expect(page).toContain(ERROR_PAGE_TEXT.reload);
  for (const hidden of ["missing something", "sideEntrances", ERROR_PAGE_TEXT.testing.copy]) expect(page).not.toContain(hidden);
});

test("the page brings its own look, because the game that has it is gone", () => {
  expect(pageFor(broken, "player")).toContain("data-ancestra-ui-kit");
});

test("the setting shows details only for a plain yes", () => {
  expect(audienceFor(true)).toBe("testing");
  for (const unsure of [undefined, null, false, "true", "false", "", 1]) expect(audienceFor(unsure)).toBe("player");
  // The tests are built without the setting, so they are the case where it is missing.
  expect(ERROR_AUDIENCE).toBe("player");
});

test("an error handed over from a button reaches the guard, and stops when the guard is gone", () => {
  const seen = vi.fn();
  const stop = onCrash(seen);
  showCrash(broken);
  stop();
  showCrash(broken);
  expect(seen).toHaveBeenCalledTimes(1);
  expect(seen).toHaveBeenCalledWith(broken);
});

test("errors that broke nothing of ours do not take the game away", () => {
  const extension = new Error("x");
  extension.stack = "Error: x\n    at chrome-extension://abc/inject.js:1:1";
  const sound = new Error("play() failed");
  sound.name = "NotAllowedError";
  for (const harmless of [extension, sound, new TypeError("Failed to fetch"), undefined, null, "words"]) {
    expect(isHarmless(harmless)).toBe(true);
  }
  expect(isHarmless(new Error("x"), "ResizeObserver loop completed with undelivered notifications.")).toBe(true);
  expect(isHarmless(broken)).toBe(false);
});

test("an error is sent to the server, and a server that refuses makes no second error", async () => {
  const { toSave } = describeError(broken, { page: "world", now: new Date(), version: "0123456" });
  expect(toSave).toMatchObject({ part: "page", page: "world", kind: "TypeError", siteVersion: "0123456" });
  const send = vi.fn(() => Promise.reject(new Error("no")));
  saveErrorsWith(send);
  saveError(toSave);
  expect(send).toHaveBeenCalledWith(toSave);
  saveErrorsWith(() => {
    throw new Error("no");
  });
  expect(() => saveError(toSave)).not.toThrow();
  await Promise.resolve();
});
