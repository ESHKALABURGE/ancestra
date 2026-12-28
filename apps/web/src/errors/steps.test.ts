import { ConvexReactClient } from "convex/react";
import { ConvexError } from "convex/values";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { api } from "../../../../convex/_generated/api";
import { noting } from "../App";
import { notePage } from "./crash";
import { describeError } from "./errorReport";
import { browserName, problemText, type Around } from "./problemText";
import { currentTrail, forgetTrail, noteCall, noteFight, noteProblem, noteStep } from "./steps";

const PHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 19_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/19.2 Mobile/15E148 Safari/604.1";
const around: Around = { page: "world", now: new Date("2026-12-28T06:30:15Z"), playerName: "Tala", version: "1.1 (0123456)", look: "dark", screen: { width: 393, height: 708 }, agent: PHONE };
const steps = () => currentTrail().steps.map(({ what, times }) => `${what} x${times}`);
const text = () => problemText(currentTrail(), around);

let kept: Map<string, string>;
beforeEach(() => {
  kept = new Map();
  vi.stubGlobal("sessionStorage", { getItem: (key: string) => kept.get(key) ?? null, setItem: (key: string, value: string) => void kept.set(key, value) });
  notePage("start");
  forgetTrail();
});
afterEach(() => vi.unstubAllGlobals());

test("the text says all it needs, in a few lines, and ends where the player writes on", async () => {
  notePage("world");
  await noteCall("walk:move", Promise.resolve());
  await noteCall("walk:move", Promise.resolve());
  await noteCall("bossTile:fight", Promise.resolve());
  noteFight("Fight", "abc123");
  expect(text()).toBe(
    [
      "Something's wrong in Ancestra",
      "Page: world",
      "Fight: abc123",
      "Did last: page world, walk move x2, boss tile fight",
      "Time: 2026-12-28 06:30 UTC",
      "Player: Tala",
      "Version: 1.1 (0123456)",
      "Screen: dark, 393x708, Safari 19.2 on iPhone",
      "",
      "What went wrong: ",
    ].join("\n"),
  );
});

test("without a fight, an error, a name or a version, those lines are left out", () => {
  const short = problemText({ steps: [] }, { ...around, playerName: undefined, version: "" });
  for (const line of ["Fight", "Match", "Did last", "Last error", "Player", "Version"]) expect(short).not.toContain(line);
});

test("only the last few steps are kept", () => {
  for (let step = 1; step <= 20; step += 1) noteStep(`step ${step}`);
  expect(steps()).toHaveLength(8);
  expect(steps().at(-1)).toBe("step 20 x1");
});

test("a fight that is over is called the last one, and an old one ending does not hide the new one", () => {
  const endFirst = noteFight("Fight", "one");
  const endSecond = noteFight("Match", "two");
  endFirst();
  expect(text()).toContain("\nMatch: two");
  endSecond();
  expect(text()).toContain("\nLast match: two");
});

test("what the player sent is noted by the name of the function, never by what was in it or what was answered", async () => {
  const mutation = vi.fn().mockResolvedValueOnce(null).mockRejectedValueOnce(new ConvexError("Auntie Rosa has that name already.")).mockResolvedValue("a secret answer");
  const server = noting({ mutation, action: vi.fn() } as unknown as ConvexReactClient);
  const rename = { creatureId: "c1" as never, name: "Auntie Rosa" };
  await server.mutation(api.creatures.rename, rename);
  await expect(server.mutation(api.creatures.rename, rename)).rejects.toThrow("Auntie Rosa");
  await server.mutation(api.auth.signInWithUsernamePassword, { username: "rosa", password: "hunter2hunter2" });
  // The server still gets all of it, and whoever asked still gets the answer.
  expect(mutation).toHaveBeenCalledWith(api.creatures.rename, rename);
  expect(steps()).toEqual(["creatures rename x2", "creatures rename did not work x1", "auth sign in with username password x1"]);
  for (const secret of ["Rosa", "rosa", "hunter2", "secret"]) expect(text() + [...kept.values()].join()).not.toContain(secret);
});

test("what the page does by itself is no step", async () => {
  await noteCall("presence:signal", Promise.resolve());
  expect(steps()).toEqual([]);
});

test("the last error is told without what it said, except where we test", () => {
  const found = describeError(new Error("[CONVEX M(matches:move)] [Request ID: 99aa] Server Error\nUncaught TypeError: draft is undefined\n    at handler (../convex/matches.ts:193:9)"), {
    page: "pvp",
    now: new Date("2026-12-28T06:29:00Z"),
    version: "",
  });
  noteProblem(found, false);
  expect(text()).toContain("Last error, 2026-12-28 06:29 UTC: The server failed while running matches:move.");
  expect(text()).toContain("request 99aa");
  expect(text()).not.toContain("draft is undefined");
  noteProblem(found, true);
  expect(text()).toContain("draft is undefined");
});

test("it is still there after the game was loaded again, and a browser that keeps nothing breaks nothing", async () => {
  noteStep("page world");
  vi.resetModules();
  const again = await import("./steps");
  expect(again.currentTrail().steps).toEqual([{ what: "page world", times: 1 }]);
  const refuse = () => {
    throw new Error("not allowed");
  };
  vi.stubGlobal("sessionStorage", { getItem: refuse, setItem: refuse });
  vi.resetModules();
  const refused = await import("./steps");
  refused.noteStep("page team");
  expect(refused.currentTrail().steps).toEqual([{ what: "page team", times: 1 }]);
});

test.each([
  [PHONE, "Safari 19.2 on iPhone"],
  ["Mozilla/5.0 (iPhone; CPU iPhone OS 19_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148", "Safari on iPhone"],
  ["Mozilla/5.0 (Linux; Android 16; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Mobile Safari/537.36", "Chrome 150 on Android"],
  ["Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Safari/537.36 Edg/150.0.0.0", "Edge 150 on Windows"],
  ["Mozilla/5.0 (Macintosh; Intel Mac OS X 15.6; rv:146.0) Gecko/20100101 Firefox/146.0", "Firefox 146 on Mac"],
  ["something else", "a browser"],
])("the browser in a few words: %s", (agent, words) => expect(browserName(agent)).toBe(words));
