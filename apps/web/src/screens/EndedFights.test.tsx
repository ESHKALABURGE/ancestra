import { useQuery } from "convex/react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, expect, test, vi } from "vitest";
import { EndedFights, type EndedFight } from "./EndedFights";
import { closedEndings, watchedEndings } from "./keptIds";
import { BEA, contest, NOW, pressable, read } from "./pvpTestKit";

vi.mock("convex/react", () => ({ useQuery: vi.fn(), useMutation: vi.fn() }));

/** The browser's own small store, empty before each test. */
let kept: Map<string, string>;
beforeEach(() => {
  kept = new Map();
  vi.stubGlobal("localStorage", { getItem: (key: string) => kept.get(key) ?? null, setItem: (key: string, value: string) => void kept.set(key, value) });
});

const fight = (details: Partial<Extract<EndedFight, { about: "fight" }>> = {}): EndedFight => ({
  about: "fight",
  id: "fight-1",
  kind: "wild",
  endedAt: NOW,
  entryEnergy: 0,
  ...details,
});
const match = (details: Parameters<typeof contest>[0] = {}, tournament = false): EndedFight => ({ about: "match", id: "match-1", tournament, contest: contest(details) });

const page = (...ended: EndedFight[]) => {
  vi.mocked(useQuery).mockReturnValue(ended);
  return renderToStaticMarkup(<EndedFights />);
};
const words = (...ended: EndedFight[]) => read(page(...ended)).trim();

test("nothing is said while the server has not answered, or when nothing ended", () => {
  vi.mocked(useQuery).mockReturnValue(undefined);
  expect(renderToStaticMarkup(<EndedFights />)).toBe("");
  expect(page()).toBe("");
});

test("a fight the daily reset ended says what, how, the energy and when", () => {
  expect(words(fight())).toBe(
    "Your wild fight ended It was still going at your daily reset, so it ended as a loss. You woke up at the entrance of the map you were on. " +
      "Losing it cost you no energy. It ended on 15 January 2027 at 14:03. Close",
  );
  const boss = words(fight({ kind: "boss", entryEnergy: 20 }));
  expect(boss).toContain("Your boss fight ended");
  expect(boss).toContain("Entering it cost you 20 energy, which is not given back.");
});

test("a match says who won, how, and what happened to the wagers", () => {
  const won = words(match({ matchId: null, how: "draftForfeited", forfeitedBy: [{ playerId: BEA.playerId, reason: "missedPick" }] }));
  expect(won).toContain("Your match against Bea is over You won against Bea: 3v3, wager 10 energy each. Bea did not pick in time in the draft.");
  expect(won).toContain("You took both wagers, 10 energy from each player.");
  expect(words(match({ result: "loss" }))).toContain("Bea took both wagers, 10 energy from each player.");
  expect(words(match({ wager: 0 }, true))).toContain("Your tournament match against Bea is over");
  // There is never a wager in a tournament, so nothing is said about one.
  expect(words(match({ wager: 0 }, true))).not.toMatch(/wager|energy/i);
  const both = [{ playerId: BEA.playerId, reason: "missedPick" as const }, { playerId: "player-ada" as typeof BEA.playerId, reason: "missedPick" as const }];
  expect(words(match({ result: "loss", forfeitedBy: both }))).toContain("Each of you got your own 10 energy back.");
});

test("an ending that was closed, or watched on its own screen, is not told again, and the others still are", () => {
  expect(pressable(page(fight(), match()))).toEqual(["Close"]);
  closedEndings.add("fight-1");
  expect(words(fight(), match())).not.toContain("wild fight");
  expect(words(fight(), match())).toContain("against Bea");
  watchedEndings.add("match-1");
  expect(page(fight(), match())).toBe("");
  // The browser's store remembers at once, and the server for every other one (convex/fights.test.ts).
  expect([...kept.values()].map((ids) => ids.trim())).toEqual(["fight-1", "match-1"]);
  expect(words(fight({ id: "fight-2" }))).toContain("Your wild fight ended");
});

test("several matches of a tournament are one piece of news, and one press closes everything", () => {
  const over = (id: string) => ({ ...match({ wager: 0 }, true), id }) as EndedFight;
  const html = page(over("m1"), over("m2"), fight());
  expect(read(html)).toContain("2 of your tournament matches are over");
  expect(html.match(/<h2/g)).toHaveLength(2);
  expect(pressable(html)).toEqual(["Close"]);
});

test("a browser that refuses to save still closes the message until the app is closed", () => {
  const refuse = () => {
    throw new Error("No storage here.");
  };
  vi.stubGlobal("localStorage", { getItem: refuse, setItem: refuse });
  closedEndings.add("fight-refused");
  expect(page(fight({ id: "fight-refused" }))).toBe("");
});
