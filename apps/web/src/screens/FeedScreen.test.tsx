import { usePaginatedQuery, useQuery } from "convex/react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test, vi } from "vitest";
import { byDay, dayWords, EntryPage, FeedScreen, FeedView, hasMore, type FeedEntry } from "./FeedScreen";
import { buttonsIn, read } from "./pvpTestKit";
import { removalEffectsWords, RemoveEntry, removeSureWords } from "./RemoveEntry";
import { when } from "./when";

// The screen only shows what the server sends, so the server's answer is stubbed here.
vi.mock("convex/react", () => ({ useAction: vi.fn(), usePaginatedQuery: vi.fn(), useQuery: vi.fn(), useMutation: vi.fn() }));
const entry = (details: Partial<FeedEntry> = {}): FeedEntry => ({
  id: "entry-1" as FeedEntry["id"],
  who: "Ada",
  lifeSkillId: "running",
  task: "Sample run",
  xp: 50,
  energy: 20,
  loggedAt: 0,
  mine: false,
  removed: false,
  canObject: false,
  objections: [],
  ...details,
});
/** What the server has sent of the Feed so far. */
const paged = (results: FeedEntry[], status = "Exhausted") => vi.mocked(usePaginatedQuery).mockReturnValue({ results, status, isLoading: false, loadMore: vi.fn() } as never);
const css = (html: string) => html.replace(/<style[\s\S]*?<\/style>/g, "");
const list = (...feed: FeedEntry[]) => renderToStaticMarkup(<FeedView feed={feed} now={0} onOpen={() => {}} />);
/** One entry opened, with the buttons a player has there. */
const page = (one: FeedEntry) => {
  // A removal is only looked up once the player presses Remove.
  vi.mocked(useQuery).mockImplementation(((_question: unknown, args?: unknown) => (args === "skip" ? undefined : null)) as typeof useQuery);
  return renderToStaticMarkup(<EntryPage entry={one} sending={false} onRemove={() => {}} onObject={() => {}} onWithdraw={() => {}} onReply={() => {}} photo={<i>photo</i>} />);
};

test("the feed says that it loads, and that nobody has ticked anything yet", () => {
  vi.mocked(useQuery).mockReturnValue(undefined);
  paged([], "LoadingFirstPage");
  expect(read(renderToStaticMarkup(<FeedScreen />))).toContain("Loading…");
  expect(read(list())).toContain("Nobody has ticked anything yet.");
});

test("a row shows the player's face with the skill's medal in its corner, and says what was done, by whom, when and for how much XP", () => {
  const html = list(entry());
  expect(read(html)).toMatch(/A Sample run Ada, .*\d.* \+50 XP/);
  expect(html).toMatch(/<span class="anc-fd-row__pic">(?:(?!anc-fd-row__task).)*>A<(?:(?!anc-fd-row__task).)*class="anc-medal"/);
  expect(html).toContain('<time dateTime="1970-01-01T00:00:00.000Z">');
});

test("entries stand under the day they were logged, newest first, on the reader's own calendar", () => {
  const now = new Date(2027, 0, 15, 14).getTime();
  const at = (day: number, hour: number) => entry({ loggedAt: new Date(2027, 0, day, hour).getTime() });
  const days = byDay([at(15, 9), at(15, 1), at(14, 23), at(10, 12)], now);
  expect(days.map((one) => one.entries.length)).toEqual([2, 1, 1]);
  expect(days.slice(0, 2).map((one) => one.day)).toEqual(["Today", "Yesterday"]);
  expect(dayWords(at(10, 12).loggedAt, now)).toContain("10");
});

test("a row opens only when there is more to it: something to do, or an objection to read", () => {
  expect(hasMore(entry())).toBe(false);
  expect(hasMore(entry({ mine: true }))).toBe(true);
  expect(hasMore(entry({ mine: true, removed: true }))).toBe(false);
  expect(hasMore(entry({ canObject: true }))).toBe(true);
  expect(hasMore(entry({ removed: true, objections: [objection()] }))).toBe(true);
  expect(list(entry())).not.toContain("<button");
  expect(list(entry({ mine: true }))).toContain("<button");
});

test("an opened entry has the place for its photo, and shows nothing else before it is opened", () => {
  expect(page(entry())).toContain("<i>photo</i>");
  const feed = [entry({ mine: true })];
  vi.mocked(useQuery).mockImplementation(((_question: unknown, args?: unknown) => (args === "skip" ? undefined : [])) as typeof useQuery);
  paged(feed);
  expect(css(renderToStaticMarkup(<FeedScreen />))).not.toContain('role="dialog"');
  expect(css(renderToStaticMarkup(<FeedScreen startWith={feed[0]!.id} />))).toContain('role="dialog"');
});

test("only your own entries can be removed", () => {
  expect(buttonsIn(page(entry()))).toEqual([]);
  expect(buttonsIn(page(entry({ mine: true })))).toEqual([{ label: "Remove log", name: "Remove log: Sample run", disabled: false }]);
});

test("a removed entry says so, shows no XP and has no button", () => {
  const gone = entry({ mine: true, removed: true });
  for (const html of [list(gone), page(gone)]) {
    expect(read(html)).toContain("Removed");
    expect(read(html)).not.toContain("XP");
    expect(html).not.toContain("<button");
  }
});

test("before removing, the player is told what they lose, and that spent energy is owed", () => {
  expect(removeSureWords({ xp: 50, energy: 20 })).toBe(
    "You lose the 50 XP and 20 energy it gave. What you already spent comes off what you earn next.",
  );
  expect(removeSureWords({ xp: 200, energy: 0 })).toBe("You lose the 200 XP it gave.");
});

const closes = { region: "Underglow", forMs: 24 * 60 * 60 * 1000, movesTo: { region: "Cinderback", map: { x: 1, y: 0 } }, afterFight: false };
const nothing = { closes: null, locks: [], stopsEggs: [] };

test("before removing, the player is told which creatures lock and which eggs stop", () => {
  const creature = (name: string | undefined, className: string, level: number) => ({ id: className as never, name, className, level });
  const kept = "You keep a locked creature, but it cannot fight or breed.";
  expect(removalEffectsWords({ ...nothing, locks: [creature("Mossy", "Emberoth", 10), creature(undefined, "Thalune", 10)] }, 0)).toEqual([
    "Locked until total level 10: Mossy (Emberoth) and Thalune.",
    kept,
  ]);
  expect(removalEffectsWords({ ...nothing, stopsEggs: [2] }, 0)).toEqual(["The egg in nest 2 will stop hatching, and goes on once you have the level again."]);
  expect(removalEffectsWords({ ...nothing, stopsEggs: [1, 4] }, 0)).toEqual(["The eggs in nests 1 and 4 will stop hatching, and go on once you have the level again."]);
});

test("removing an entry that closes a region says which, until when and where the player is moved", () => {
  expect(removalEffectsWords(nothing, 0)).toEqual([]);
  expect(removalEffectsWords({ ...nothing, alsoRemoves: [{ task: "Run on 3 days this week", xp: 300 }] }, 0)).toEqual(["“Run on 3 days this week” goes too, with its 300 XP."]);
  expect(removalEffectsWords({ ...nothing, closes }, 0)).toEqual([
    `You lose the level for Underglow. It closes to you until ${when.format(closes.forMs)}.`,
    "You will be moved to map 2, 1 of Cinderback.",
  ]);
  expect(removalEffectsWords({ ...nothing, closes: { ...closes, afterFight: true } }, 0)[1]).toBe(
    "When your fight is over, you will be moved to map 2, 1 of Cinderback.",
  );
});

test("the removal can only be confirmed once the player has been told what it does", () => {
  const ask = (effects: unknown) => {
    vi.mocked(useQuery).mockReturnValue(effects);
    return renderToStaticMarkup(<RemoveEntry entry={entry({ mine: true })} sending={false} onRemove={() => {}} asking />);
  };
  expect(read(ask(undefined))).toContain("Checking what you would lose…");
  expect(buttonsIn(ask(undefined))[0]).toMatchObject({ label: "Yes, remove it", disabled: true });
  expect(read(ask({ ...nothing, closes }))).toContain("You will be moved to map 2, 1 of Cinderback.");
  expect(buttonsIn(ask({ ...nothing, closes }))[0]).toMatchObject({ label: "Yes, remove it", disabled: false });
});

const objection = (details: Partial<FeedEntry["objections"][number]> = {}): FeedEntry["objections"][number] => ({
  id: "objection-1" as FeedEntry["objections"][number]["id"],
  who: "Bea",
  reason: "It rained all day.",
  mine: false,
  reply: null,
  ...details,
});

test("the button to object is there only when the server says this player can", () => {
  expect(buttonsIn(page(entry({ canObject: true })))).toEqual([
    { label: "Object", name: "Object to Sample run by Ada", disabled: false },
  ]);
  expect(buttonsIn(page(entry({ canObject: false })))).toEqual([]);
});

test("an objection shows on its entry with who and why, and only the objector can withdraw it", () => {
  const theirs = page(entry({ objections: [objection()] }));
  expect(read(theirs)).toContain("Bea objects It rained all day.");
  expect(read(list(entry({ objections: [objection()] })))).toContain("Bea: It rained all day.");
  expect(buttonsIn(theirs)).toEqual([]);
  const own = entry({ objections: [objection({ mine: true })] });
  expect(buttonsIn(page(own)).map((button) => button.label)).toEqual(["Withdraw"]);
  expect(buttonsIn(page({ ...own, removed: true }))).toEqual([]);
});

test("only the player who ticked it can reply, once, and everyone sees the reply", () => {
  const mine = entry({ mine: true, objections: [objection()] });
  expect(buttonsIn(page(mine)).map((button) => button.name)).toEqual(["Reply to Bea about Sample run", "Remove log: Sample run"]);
  const answered = [objection({ reply: "I ran indoors." })];
  expect(buttonsIn(page({ ...mine, objections: answered })).map((button) => button.label)).toEqual(["Remove log"]);
  expect(read(page(entry({ objections: answered })))).toContain("Ada replied I ran indoors.");
});

test("while a filter is on, an empty Feed says so calmly and offers everything again", () => {
  const html = renderToStaticMarkup(<FeedView feed={[]} now={0} onOpen={() => {}} onShowAll={() => {}} />);
  expect(read(html)).toContain("Nothing like this yet.");
  expect(buttonsIn(html)).toEqual([{ label: "Show everything", name: undefined, disabled: false }]);
});

test("the end of the list asks for more while there is more, and stands there no longer once everything is here", () => {
  vi.mocked(useQuery).mockReturnValue([]);
  const end = (status: string) => {
    paged([entry()], status);
    return css(renderToStaticMarkup(<FeedScreen />)).includes("anc-fd-more");
  };
  expect(["CanLoadMore", "LoadingMore", "Exhausted"].map(end)).toEqual([true, true, false]);
});

test("a second photo alone is enough to open an entry", () => {
  expect(hasMore(entry({ secondPhotoAddedAt: 5 }))).toBe(true);
});
