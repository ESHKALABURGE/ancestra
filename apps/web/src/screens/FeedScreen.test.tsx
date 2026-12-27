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
