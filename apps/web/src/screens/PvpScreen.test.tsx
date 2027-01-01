import { useQuery } from "convex/react";
import { getFunctionName, type FunctionReference } from "convex/server";
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { PvpScreen, pvpStep, type PvpAnswers } from "./PvpScreen";
import {
  ADA,
  BEA,
  challenges,
  DRAFT_NOT_BEGUN,
  draftForfeited,
  draftGoing,
  LIMITS,
  MATCH_NOT_STARTED,
  matchGoing,
  matchOver,
  NOW,
  offer,
  pressable,
  read,
  record,
} from "./pvpTestKit";
import { fixture, running } from "./tournamentTestKit";
import type { Tournament } from "./tournamentWords";

// The screen only shows what the server sends, so the server's answers are stubbed here, one for each question.
vi.mock("convex/react", () => ({ useQuery: vi.fn(), useMutation: vi.fn() }));
const serverSays = (answers: PvpAnswers, tournament?: Tournament, told: readonly string[] = []) =>
  vi.mocked(useQuery).mockImplementation(((question: FunctionReference<"query">, args?: unknown) => {
    const name = getFunctionName(question);
    if (args === "skip") return undefined;
    if (name === "challenges:mine") return answers.challenges;
    if (name === "toldEndings:mine") return told;
    if (name === "draft:mine") return answers.draft;
    if (name === "matches:view") return answers.match;
    if (name === "challenges:challengeable") return { offerSeconds: 60, wagerLimits: LIMITS, players: [] };
    if (name === "record:mine") return record();
    if (name === "players:me") return { displayName: "Willow" };
    if (name === "tournaments:current" && tournament) return tournament;
    if (name.startsWith("tournaments:") || name === "record:ofPlayer") return undefined;
    throw new Error(`The screen asked something this test does not answer: ${name}`);
  }) as typeof useQuery);
beforeEach(() => {
  vi.mocked(useQuery).mockReset();
  vi.useFakeTimers({ toFake: ["Date"], now: NOW });
});
afterEach(() => vi.useRealTimers());

const page = () => renderToStaticMarkup(<PvpScreen />);
const words = () => read(page());

const NOTHING: PvpAnswers = { challenges: challenges(), draft: null, match: null };
const ACCEPTED = challenges({ outgoing: offer({ state: "accepted", yourTurn: false, answerBy: null, acceptedAt: NOW }) });
const FORFEITED = draftForfeited([{ playerId: BEA.playerId, reason: "left" }], ADA);
const at = (answers: Partial<PvpAnswers>, ...closed: string[]) => pvpStep({ ...NOTHING, ...answers }, closed);

test("until every answer has arrived, and for someone with no player, the step is loading", () => {
  expect(pvpStep({ challenges: undefined, draft: null, match: null }, [])).toEqual({ step: "loading" });
  expect(pvpStep({ challenges: challenges(), draft: undefined, match: null }, [])).toEqual({ step: "loading" });
  expect(pvpStep({ challenges: challenges(), draft: null, match: undefined }, [])).toEqual({ step: "loading" });
  expect(pvpStep({ challenges: null, draft: null, match: null }, [])).toEqual({ step: "loading" });
});

test("with no accepted challenge and nothing finished, the step is the lobby", () => {
  expect(at({})).toEqual({ step: "lobby", challenges: challenges() });
  expect(at({ challenges: challenges({ incoming: offer() }) }).step).toBe("lobby");
});

test("an accepted challenge whose draft is not complete is the draft", () => {
  expect(at({ challenges: ACCEPTED, draft: DRAFT_NOT_BEGUN })).toEqual({ step: "draft", draft: DRAFT_NOT_BEGUN, closes: null });
  expect(at({ challenges: ACCEPTED, draft: draftGoing() }).step).toBe("draft");
});

test("a forfeit that is due but not saved is still the draft, with nothing to close", () => {
  const unsaved = draftForfeited([{ playerId: BEA.playerId, reason: "missedPick" }], ADA, {}, false);
  expect(at({ challenges: ACCEPTED, draft: unsaved })).toEqual({ step: "draft", draft: unsaved, closes: null });
});

test("a complete draft is the match, waiting to start or going, whatever older result the server still has", () => {
  const complete = draftGoing({ state: "complete" });
  expect(at({ challenges: ACCEPTED, draft: complete, match: MATCH_NOT_STARTED })).toEqual({ step: "match", match: MATCH_NOT_STARTED, closes: null });
  expect(at({ challenges: ACCEPTED, draft: complete, match: matchGoing() }).step).toBe("match");
});

test("a new draft comes before the result of an older match", () => {
  expect(at({ challenges: ACCEPTED, draft: DRAFT_NOT_BEGUN, match: matchOver() }).step).toBe("draft");
});

test("a finished match is shown until the player closes it", () => {
  const over = matchOver();
  expect(at({ match: over })).toEqual({ step: "match", match: over, closes: over.matchId });
  expect(at({ match: over }, over.matchId).step).toBe("lobby");
  expect(at({ match: over }, "another-match").step).toBe("match");
});

test("a forfeited draft is shown until the player closes it, and closing it does not bring back an older match", () => {
  expect(at({ draft: FORFEITED })).toEqual({ step: "draft", draft: FORFEITED, closes: FORFEITED.draftId });
  expect(at({ draft: FORFEITED, match: matchOver() }).step).toBe("draft");
  expect(at({ draft: FORFEITED, match: matchOver() }, FORFEITED.draftId).step).toBe("lobby");
});

test("an offer on the table means the player has moved on, so the lobby is shown and not an old result", () => {
  expect(at({ challenges: challenges({ incoming: offer() }), match: matchOver() }).step).toBe("lobby");
  expect(at({ challenges: challenges({ outgoing: offer({ yourTurn: false }) }), draft: FORFEITED }).step).toBe("lobby");
});

test("a signed-in player with no data yet sees a plain Loading line", () => {
  serverSays({ challenges: undefined, draft: undefined, match: undefined });
  expect(words()).toBe(" Loading… ");
});

test("the destination draws the lobby when there is no accepted challenge", () => {
  serverSays(NOTHING);
  expect(words()).toContain("Challenge a player");
  expect(pressable(page()).slice(0, 3)).toEqual(["Challenge", "Tournament", "Record"]);
});

test("an offer is on the first tab, and the other two tabs call for it", () => {
  serverSays({ ...NOTHING, challenges: challenges({ incoming: offer() }) });
  expect(page()).not.toContain('role="alert"');
  for (const tab of ["tournament", "record"] as const) {
    const html = renderToStaticMarkup(<PvpScreen startOn={tab} />);
    expect(read(html), tab).toContain("Bea challenges you");
    expect(pressable(html), tab).toContain("View");
  }
});

test("a draft takes the whole page, whichever tab was open", () => {
  serverSays({ challenges: ACCEPTED, draft: draftGoing(), match: null });
  for (const tab of ["tournament", "record"] as const) {
    expect(read(renderToStaticMarkup(<PvpScreen startOn={tab} />)), tab).toContain("Draft against Bea");
  }
});

test("the destination draws the draft for an accepted challenge", () => {
  serverSays({ challenges: ACCEPTED, draft: draftGoing(), match: null });
  expect(words()).toContain("Draft against Bea");
  expect(words()).toContain("This pick ends at 14:03:42. 42 seconds left.");
  expect(words()).not.toContain("Challenge a player");
  expect(pressable(page())).not.toContain("Back to the lobby");
});

test("the destination draws the match once the draft is complete", () => {
  serverSays({ challenges: ACCEPTED, draft: draftGoing({ state: "complete" }), match: matchGoing() });
  expect(words()).toContain("It is your turn: Your Alder 1 is to move.");
  expect(words()).toContain("This turn ends at 14:03:12. 12 seconds left.");
  expect(pressable(page())).not.toContain("Back to the lobby");
});

test("the destination draws a finished match, or a forfeited draft, with a way back to the lobby", () => {
  serverSays({ ...NOTHING, match: matchOver() });
  expect(page()).toContain('aria-label="Your match against Bea is over"');
  // The creatures can be pressed too: a button with a picture and no words.
  expect(pressable(page()).filter(Boolean)).toEqual(["Back to the lobby", "Something's wrong"]);
  serverSays({ ...NOTHING, draft: FORFEITED });
  expect(words()).toContain("The draft against Bea was forfeited");
  expect(pressable(page())).toEqual(["Birch", "Back to the lobby"]);
});

test("after a match of the tournament the way back leads to the tournament", () => {
  const over = matchOver();
  const played = fixture(0, ADA, BEA, { status: "finished", matchId: over.status === "over" ? over.matchId : null });
  serverSays({ ...NOTHING, match: over }, running({ fixtures: [played] }));
  expect(pressable(page()).filter(Boolean)).toEqual(["Back to the tournament", "Something's wrong"]);
  serverSays({ ...NOTHING, match: over }, running({ fixtures: [{ ...played, matchId: null }] }));
  expect(pressable(page()).filter(Boolean)).toEqual(["Back to the lobby", "Something's wrong"]);
});

test("the PvP screens import no game rules to work anything out: only types, and the ids of the plain attack and of Rest", () => {
  const folder = dirname(fileURLToPath(import.meta.url));
  const sources = readdirSync(folder).filter((name) => /^(Pvp|pvpWords|matchWords|useSending)/.test(name) && !name.includes(".test."));
  expect(sources).toEqual(expect.arrayContaining(["PvpScreen.tsx", "PvpLobby.tsx", "PvpRecord.tsx", "PvpDraft.tsx", "PvpMatch.tsx", "pvpWords.ts", "matchWords.ts"]));
  const taken: string[] = [];
  for (const name of sources) {
    const code = readFileSync(join(folder, name), "utf8");
    for (const [, typeOnly, names, from] of code.matchAll(/import\s+(type\s+)?\{([^}]*)\}\s+from\s+"([^"]+)"/g)) {
      expect(from).not.toContain("content/");
      if (typeOnly || !from.includes("packages/")) continue;
      taken.push(...names.split(",").map((each) => each.trim()).filter((each) => each !== "" && !each.startsWith("type ")));
    }
  }
  expect(taken.sort()).toEqual(["PLAIN_ATTACK_ID", "REST_ID"]);
});

test("a match the player saw the end of on another phone is not shown again, and a new one is", () => {
  const over = matchOver();
  serverSays({ ...NOTHING, match: over }, undefined, [over.matchId]);
  const lobby = page();
  serverSays(NOTHING);
  expect(lobby).toBe(page());
  serverSays({ ...NOTHING, match: over }, undefined, ["another-match"]);
  expect(page()).not.toBe(lobby);
});
