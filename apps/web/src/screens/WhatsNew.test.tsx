import { useConvexAuth, useQuery } from "convex/react";
import { getFunctionName } from "convex/server";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeAll, beforeEach, expect, test, vi } from "vitest";
import type { PatchNote, Release } from "../../../../packages/contracts/src/index.ts";
import { Game, loadEveryPage } from "./Game";
import { NEWS, newsFrom, releaseDate, SEASON_STARTS } from "./patchNotes";
import { read } from "./pvpTestKit";
import { WhatsNewOnce, WhatsNewSheet } from "./WhatsNew";

vi.mock("convex/react", () => ({ usePaginatedQuery: () => ({ results: [], status: "LoadingFirstPage", loadMore: vi.fn() }), useQuery: vi.fn(), useMutation: vi.fn(() => Object.assign(vi.fn(), { withOptimisticUpdate: vi.fn() })), useConvexAuth: vi.fn() }));
vi.mock("@convex-dev/auth/react", () => ({ useAuthActions: () => ({ signOut: vi.fn() }) }));
const made = vi.hoisted(() => ({ onMade: undefined as ((starter: never) => void) | undefined }));
vi.mock("./CreatePlayerScreen", () => ({
  CreatePlayerScreen: ({ onMade }: { onMade: (starter: never) => void }) => {
    made.onMade = onMade;
    return null;
  },
}));

const note = (kind: PatchNote["kind"], title: string): PatchNote => ({ kind, title, text: `${title} in one line.` });
const release = (version: string, title: string): Release => ({ version, date: "2026-12-28", title, notes: [note("new", `Note of ${version}`)] });
const RELEASED = { "/a/1.9.json": release("1.9", "Nine"), "/a/1.10.json": release("1.10", "Ten") };
const NEXT = { "/a/next/repair.json": note("fixed", "A repair"), "/a/next/photo.json": note("new", "Photo proof") };
const testSite = newsFrom(NEXT, RELEASED, true);
const liveSite = newsFrom(NEXT, RELEASED, false);

test("the season leaves out what was released before it, as soon as it has a release of its own", () => {
  const old = { "/a/1.2.json": release("1.2", "Feed the egg") };
  expect(newsFrom({}, old, false).releases.map(({ version }) => version)).toEqual(["1.2"]);
  const season = newsFrom({}, { ...old, "/a/2.0.json": release("2.0", "Season 1"), "/a/2.0.1.json": release("2.0.1", "A repair") }, false);
  expect(season.releases.map(({ version }) => version)).toEqual(["2.0.1", "2.0"]);
  expect(season.marks).toEqual(["2.0.1"]);
});

/** What the server says. A query that is not here has not answered. */
let server: Record<string, unknown> = {};
let kept: Map<string, string>;
// Each page of the game is fetched when it is needed. Here they are all there from the start.
beforeAll(loadEveryPage);

beforeEach(() => {
  kept = new Map();
  vi.stubGlobal("localStorage", { getItem: (key: string) => kept.get(key) ?? null, setItem: (key: string, value: string) => void kept.set(key, value) });
  server = { "fights:endedWithoutYou": [] };
  vi.mocked(useQuery).mockImplementation(((query: Parameters<typeof getFunctionName>[0], args?: unknown) => (args === "skip" ? undefined : server[getFunctionName(query)])) as typeof useQuery);
  vi.mocked(useConvexAuth).mockReturnValue({ isLoading: false, isAuthenticated: true, isRefreshing: false });
});
afterEach(() => vi.unstubAllGlobals());

const sheet = (news = testSite) => renderToStaticMarkup(<WhatsNewSheet news={news} onClose={() => {}} />);
const once = (quiet = true) => renderToStaticMarkup(<WhatsNewOnce quiet={quiet} news={testSite} />);

test("the test site shows what is coming, new things first, with the releases below", () => {
  const words = read(sheet());
  expect(words).toContain("Coming in the next version");
  expect(words.indexOf("Photo proof")).toBeLessThan(words.indexOf("A repair"));
  expect(words).toMatch(/Earlier versions.*1\.10.*Ten.*1\.9.*Nine/);
});

test("the live site shows only what is released, the newest large", () => {
  const words = read(sheet(liveSite));
  expect(words).not.toContain("Coming in the next version");
  expect(words).not.toContain("Photo proof");
  expect(words).toMatch(/Ten.*Version 1\.10, 28 December 2026.*Earlier versions.*1\.9/);
  expect(liveSite.marks).toEqual(["1.10"]);
  // In these tests nothing says that this is the test site, so it counts as the live one.
  expect(NEWS.coming).toEqual([]);
  // The season has begun, so the real list ends with the version it opened with.
  expect(NEWS.releases.at(-1)?.version).toBe(SEASON_STARTS);
});

test("it is a dialog with a name and a way out, and its pictures are not read aloud", () => {
  const html = sheet();
  expect(html).toContain('role="dialog"');
  expect(html).toContain('aria-label="What&#x27;s new"');
  expect(html).toContain('aria-label="Close"');
  expect(html.match(/<img/g)).toHaveLength(html.match(/<img[^>]*alt=""/g)!.length);
});

test("it opens by itself only when it is quiet and there is something this browser has not shown", () => {
  expect(once()).toContain("anc-wn");
  expect(once(false)).toBe("");
  kept.set("ancestra.seenNews", testSite.marks.join(" "));
  expect(once()).toBe("");
  kept.set("ancestra.seenNews", "1.10 next/photo");
  expect(once()).toContain("anc-wn");
});

test("a fight that ended without the player is told first", () => {
  server = {};
  expect(once()).toBe("");
  server = { "fights:endedWithoutYou": [{ about: "fight", id: "a", kind: "wild", endedAt: 0, entryEnergy: 0 }] };
  expect(once()).toBe("");
});

const HERE = { fight: null, contest: null, regionLabel: "Wakeshore", position: { region: { x: 1, y: 1 }, map: { x: 0, y: 0 }, tile: { x: 0, y: 0 } } };
const opens = (screen: string | undefined, here: unknown) => {
  server = { ...server, "players:me": { displayName: "Ada", energy: 10, resetsAt: Date.now(), totalLevel: 5, day: "2026-12-28" }, "walk:here": here };
  return renderToStaticMarkup(<Game initialScreen={screen} />).includes('class="anc-pn anc-over__box anc-wn"');
};

test("in the game it never opens during a fight or a match, or where one is played", () => {
  // The game opens on Home, so that is where it shows after an update, unless a fight waits.
  expect(opens(undefined, HERE)).toBe(true);
  expect(opens(undefined, { ...HERE, fight: { kind: "wild" } })).toBe(false);
  expect(opens("feed", HERE)).toBe(true);
  expect(opens("feed", { ...HERE, fight: { kind: "wild" } })).toBe(false);
  expect(opens("feed", { ...HERE, contest: { kind: "match" } })).toBe(false);
  expect(opens("feed", undefined)).toBe(false);
  expect(opens("pvp", HERE)).toBe(false);
});

test("whoever makes their first player has seen the news already", () => {
  server = { "players:me": null };
  renderToStaticMarkup(<Game />);
  made.onMade!({} as never);
  expect(kept.get("ancestra.seenNews")).toBe(NEWS.marks.join(" "));
  expect(opens("feed", HERE)).toBe(false);
});

test("a date is the same day for everybody", () => {
  expect(releaseDate("2026-12-28")).toBe("28 December 2026");
});
