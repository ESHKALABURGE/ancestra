import { useQuery } from "convex/react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test, vi } from "vitest";
import { FeedScreen, removeSureWords, type FeedEntry } from "./FeedScreen";
import { buttonsIn, read } from "./pvpTestKit";

// The screen only shows what the server sends, so the server's answer is stubbed here.
vi.mock("convex/react", () => ({ useQuery: vi.fn(), useMutation: vi.fn() }));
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
const page = (...feed: FeedEntry[]) => {
  vi.mocked(useQuery).mockReturnValue(feed);
  return renderToStaticMarkup(<FeedScreen />);
};

test("only your own entries can be removed", () => {
  expect(buttonsIn(page(entry()))).toEqual([]);
  expect(buttonsIn(page(entry({ mine: true })))).toEqual([{ label: "Remove", name: "Remove Sample run", disabled: false }]);
});

test("a removed entry says so, shows no XP and has no button", () => {
  const html = page(entry({ mine: true, removed: true }));
  expect(read(html)).toContain("Sample run (Running) Removed");
  expect(read(html)).not.toContain("XP");
  expect(buttonsIn(html)).toEqual([]);
});

test("before removing, the player is told what they lose, and that spent energy is owed", () => {
  expect(removeSureWords({ xp: 50, energy: 20 })).toBe(
    "Are you sure? You lose the 50 XP and 20 energy it gave. Any of that energy you already spent comes off what you earn next.",
  );
  expect(removeSureWords({ xp: 200, energy: 0 })).toBe("Are you sure? You lose the 200 XP it gave.");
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
  expect(read(theirs)).toContain("Objection Bea : It rained all day.");
  expect(buttonsIn(theirs)).toEqual([]);
  const own = entry({ objections: [objection({ mine: true })] });
  expect(buttonsIn(page(own)).map((button) => button.label)).toEqual(["Withdraw"]);
  expect(buttonsIn(page({ ...own, removed: true }))).toEqual([]);
});

test("only the player who ticked it can reply, once, and everyone sees the reply", () => {
  const mine = entry({ mine: true, objections: [objection()] });
  expect(buttonsIn(page(mine)).map((button) => button.name)).toEqual(["Remove Sample run", "Reply to Bea about Sample run"]);
  const answered = [objection({ reply: "I ran indoors." })];
  expect(buttonsIn(page({ ...mine, objections: answered })).map((button) => button.label)).toEqual(["Remove"]);
  expect(read(page(entry({ objections: answered })))).toContain("Ada replied: I ran indoors.");
});
