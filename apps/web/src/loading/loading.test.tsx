import { useConvexConnectionState } from "convex/react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, expect, test, vi } from "vitest";
import { ConnectionSign, ConnectionSignView } from "./ConnectionSign";
import { keepTrying, waitOrOnline, WAITS } from "./keepTrying";
import { firstPieceIn, isOtherVersion } from "./newVersion";
import { page, picturesDone } from "./page";

vi.mock("convex/react", () => ({ useConvexConnectionState: vi.fn() }));
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.resetModules();
});

test("a page that is not there yet says it is loading, and shows once its code has come", async () => {
  const Later = page<{ name: string }>(async () => ({ name }) => <p>Hello {name}</p>);
  expect(renderToStaticMarkup(<Later name="Tide" />)).toContain("Loading…");
  await Later.load();
  expect(renderToStaticMarkup(<Later name="Tide" />)).toBe("<p>Hello Tide</p>");
});

test("the code of a page is fetched once, however often it is asked for", async () => {
  const fetchCode = vi.fn(async () => () => null);
  const Later = page(fetchCode);
  await Promise.all([Later.load(), Later.load()]);
  await Later.load();
  expect(fetchCode).toHaveBeenCalledTimes(1);
});

test("what comes later waits until the page has stopped loading and has all its pictures", async () => {
  vi.useFakeTimers();
  const onPage = { loading: true, images: [] as { complete: boolean; loading?: string }[] };
  vi.stubGlobal("document", { querySelector: () => (onPage.loading ? {} : null), get images() { return onPage.images; } });
  let isDone = false;
  const done = picturesDone().then(() => (isDone = true));
  await vi.advanceTimersByTimeAsync(1_000);
  expect(isDone).toBe(false);
  // The page is there, and now its pictures are on their way. One far down the page is not waited for.
  onPage.loading = false;
  onPage.images = [{ complete: false }, { complete: false, loading: "lazy" }];
  await vi.advanceTimersByTimeAsync(1_000);
  expect(isDone).toBe(false);
  onPage.images[0]!.complete = true;
  await vi.advanceTimersByTimeAsync(400);
  expect(isDone).toBe(true);
  // A picture that never comes holds nothing up for ever.
  onPage.images = [{ complete: false }];
  const given = picturesDone(2_000);
  await vi.advanceTimersByTimeAsync(2_200);
  await Promise.all([done, given]);
});

test("what could not be loaded is tried again, with longer waits, until it is there", async () => {
  const waits: number[] = [];
  let left = WAITS.length + 2;
  const load = async () => {
    if (left-- > 0) throw new Error("Failed to fetch");
    return "here";
  };
  const onMissed = vi.fn();
  expect(await keepTrying(load, { wait: async (ms) => void waits.push(ms), onMissed })).toBe("here");
  expect(waits).toEqual([...WAITS, WAITS.at(-1), WAITS.at(-1)]);
  expect(onMissed).toHaveBeenCalledTimes(WAITS.length + 2);
});

test("it does not wait any longer once the internet is back", async () => {
  vi.useFakeTimers();
  const page = new EventTarget() as unknown as Window;
  const waited = vi.fn();
  void waitOrOnline(15_000, page).then(waited);
  await vi.advanceTimersByTimeAsync(100);
  expect(waited).not.toHaveBeenCalled();
  page.dispatchEvent(new Event("online"));
  await vi.advanceTimersByTimeAsync(0);
  expect(waited).toHaveBeenCalledTimes(1);
});

const site = (piece: string) => `<html><script type="module" crossorigin src="/code/${piece}.js"></script></html>`;

test("another version is told by its first piece of code, and a page that says nothing changes nothing", () => {
  expect(firstPieceIn(site("index-DI3RcCN2"))).toBe("/code/index-DI3RcCN2.js");
  expect(isOtherVersion("/code/index-DI3RcCN2.js", site("index-DI3RcCN2"))).toBe(false);
  expect(isOtherVersion("/code/index-DI3RcCN2.js", site("index-19xsqJyY"))).toBe(true);
  expect(isOtherVersion("/code/index-DI3RcCN2.js", "<h1>Sign in to the wifi</h1>")).toBe(false);
  expect(isOtherVersion(null, site("index-19xsqJyY"))).toBe(false);
});

/** A browser with this page open, on a site that has another version by now. */
function browser({ dialog = false, typed = "", live = "index-NEWNEWNE" } = {}) {
  const page = Object.assign(new EventTarget(), {
    visibilityState: "visible",
    querySelector: (what: string) => (what.startsWith("script") ? { src: "https://game.test/code/index-OLDOLDOL.js" } : dialog ? {} : null),
    querySelectorAll: () => [{ value: typed, type: "text" }, { value: "50", type: "range" }, { value: "0", type: "number" }],
  });
  const saved = new Map<string, string>();
  const reload = vi.fn();
  vi.stubGlobal("document", page);
  vi.stubGlobal("sessionStorage", { getItem: (key: string) => saved.get(key) ?? null, setItem: (key: string, value: string) => void saved.set(key, value) });
  vi.stubGlobal("window", { location: { reload } });
  vi.stubGlobal("fetch", vi.fn(async () => new Response(site(live))));
  return { page, reload };
}

test("a new version opens when the player goes to another page, on that page, and not again right after", async () => {
  const { reload } = browser();
  const version = await import("./newVersion");
  version.newVersionMayOpen({ calm: () => true, page: () => "tasks" });
  expect(version.updateOnTheWay("team")).toBe(false);
  await version.lookForNewVersion();
  expect(version.updateOnTheWay("team")).toBe(true);
  expect(reload).toHaveBeenCalledTimes(1);
  expect(version.pageBeforeUpdate()).toBe("team");
  expect(version.pageBeforeUpdate()).toBeNull();
  expect(version.updateOnTheWay("feed")).toBe(false);
});

test.each([
  ["in a fight or a match", {}, false],
  ["with a window open", { dialog: true }, true],
  ["with words half typed", { typed: "Was that on a" }, true],
  ["while the site is still the same", { live: "index-OLDOLDOL" }, true],
])("a new version never opens %s", async (_, setUp, calm) => {
  const { page, reload } = browser(setUp);
  const version = await import("./newVersion");
  version.newVersionMayOpen({ calm: () => calm, page: () => "world" });
  const stop = version.watchForNewVersion();
  await version.lookForNewVersion();
  expect(version.updateOnTheWay("team")).toBe(false);
  page.visibilityState = "hidden";
  page.dispatchEvent(new Event("visibilitychange"));
  await new Promise((resolve) => setTimeout(resolve, 20));
  if (!calm) await version.pieceMissing();
  stop();
  expect(reload).not.toHaveBeenCalled();
});

test("nobody is looking at the game: a new version opens, on the page they were on", async () => {
  const { page, reload } = browser();
  const version = await import("./newVersion");
  version.newVersionMayOpen({ calm: () => true, page: () => "feed" });
  const stop = version.watchForNewVersion();
  await version.lookForNewVersion();
  page.visibilityState = "hidden";
  page.dispatchEvent(new Event("visibilitychange"));
  await vi.waitFor(() => expect(reload).toHaveBeenCalledTimes(1));
  stop();
  expect(version.pageBeforeUpdate()).toBe("feed");
});

test("without a connection no page is opened, because there would be none", async () => {
  const { reload } = browser();
  const version = await import("./newVersion");
  version.newVersionMayOpen({ calm: () => true, page: () => "feed" });
  await version.lookForNewVersion();
  version.connectionIs(false);
  expect(version.updateOnTheWay("team")).toBe(false);
  vi.stubGlobal("fetch", vi.fn(async () => Promise.reject(new TypeError("Failed to fetch"))));
  await version.pieceMissing();
  expect(reload).not.toHaveBeenCalled();
});

test("the sign for a bad connection is one calm line, and a short gap shows nothing", () => {
  vi.mocked(useConvexConnectionState).mockReturnValue({ isWebSocketConnected: false } as ReturnType<typeof useConvexConnectionState>);
  expect(renderToStaticMarkup(<ConnectionSign />)).toBe("");
  const sign = renderToStaticMarkup(<ConnectionSignView />).replace(/<style>.*<\/style>/s, "");
  expect(sign).toContain('role="status"');
  expect(sign.replace(/<[^>]*>/g, "").trim()).toBe("No connection. Trying again…");
});
