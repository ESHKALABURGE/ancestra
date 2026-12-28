import { useQuery } from "convex/react";
import { getFunctionName, type FunctionReference } from "convex/server";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { noticeCss } from "../ui-kit/noticeStyles";
import { callFor, ChallengeCall, type CallAnswers } from "./ChallengeCall";
import { dismissedCalls } from "./keptIds";
import type { PvpPage } from "./PvpPages";
import {
  ADA,
  BEA,
  CAL,
  buttonsIn,
  challenges,
  DRAFT_NOT_BEGUN,
  draftForfeited,
  draftGoing,
  MATCH_NOT_STARTED,
  matchGoing,
  matchOnTheirTurn,
  matchOver,
  NOW,
  offer,
  read,
  SECOND,
} from "./pvpTestKit";
import { finished, fixture, no, running, tournament } from "./tournamentTestKit";

vi.mock("convex/react", () => ({ useQuery: vi.fn(), useMutation: vi.fn() }));

let asked: string[] = [];
const shows = (answers: CallAnswers, { now = NOW, quiet = false, on, fighting }: { now?: number; quiet?: boolean; on?: PvpPage; fighting?: boolean } = {}) => {
  asked = [];
  vi.mocked(useQuery).mockImplementation(((question: FunctionReference<"query">, args?: unknown) => {
    if (args === "skip") return undefined;
    const name = getFunctionName(question);
    asked.push(name);
    if (name === "challenges:mine") return answers.challenges;
    if (name === "draft:mine") return answers.draft;
    if (name === "matches:view") return answers.match;
    if (name === "tournaments:forCalls") return answers.tournament ?? null;
    throw new Error(`The call asked something this test does not answer: ${name}`);
  }) as typeof useQuery);
  vi.setSystemTime(now);
  return renderToStaticMarkup(<ChallengeCall quiet={quiet} on={on} fighting={fighting} onView={() => {}} />);
};
const names = (html: string) => buttonsIn(html).map(({ label, name }) => name ?? label);
/** What the player presses on "make it small" or the cross does. */
const close = (answers: CallAnswers, now = NOW) => dismissedCalls.add(callFor(answers, now)!.id);

const CHALLENGED: CallAnswers = { challenges: challenges({ incoming: offer() }) };
const ON = offer({ state: "accepted", yourTurn: false, answerBy: null, acceptedAt: NOW });
const SENDER = challenges({ outgoing: ON });
const RECEIVER = challenges({ incoming: ON });
const COMPLETE = draftGoing({ state: "complete", yourPick: false, pickBy: null, waitingFor: [] });

beforeEach(() => {
  vi.useFakeTimers({ now: NOW, toFake: ["Date"] });
  const storage = new Map<string, string>();
  vi.stubGlobal("localStorage", { getItem: (key: string) => storage.get(key) ?? null, setItem: (key: string, value: string) => void storage.set(key, value) });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("the call that somebody challenges you", () => {
  test("says who, the size, the wager and the time that is left, and is not there where the offer itself is", () => {
    const html = shows(CHALLENGED);
    expect(read(html)).toContain("Bea challenges you");
    expect(read(html)).toContain("3v3 · Wager 10 Energy");
    expect(names(html)).toEqual(["View", "Dismiss challenge alert"]);
    expect(shows(CHALLENGED, { quiet: true })).toBe("");
  });

  test("counts down to the server's deadline and is gone when the offer lapses, though the server sends nothing", () => {
    expect(shows(CHALLENGED)).toContain('aria-label="Answer within 42s"');
    expect(shows(CHALLENGED, { now: NOW + 41 * SECOND })).toContain('aria-label="Answer within 1s"');
    expect(shows(CHALLENGED, { now: NOW + 42 * SECOND })).toBe("");
  });

  test("is gone when the offer is withdrawn or declined, and says nothing before the server answers", () => {
    expect(shows({ challenges: challenges() })).toBe("");
    expect(shows({ challenges: undefined })).toBe("");
    expect(shows({ challenges: null })).toBe("");
  });

  test("a counter-offer calls the one who has to answer it, and nobody else", () => {
    expect(read(shows({ challenges: challenges({ outgoing: offer() }) }))).toContain("Bea wants another wager");
    expect(shows({ challenges: challenges({ outgoing: offer({ yourTurn: false }) }) })).toBe("");
    expect(shows({ challenges: challenges({ incoming: offer({ yourTurn: false }) }) })).toBe("");
  });

  test("a dismissed offer stays dismissed, and a new offer calls again", () => {
    close(CHALLENGED);
    expect(shows(CHALLENGED)).toBe("");
    expect(shows(CHALLENGED, { now: NOW + 5 * SECOND })).toBe("");
    // The same challenge with another wager is a new offer, with a new deadline.
    expect(shows({ challenges: challenges({ incoming: offer({ wager: 5, answerBy: NOW + 60 * SECOND }) }) })).toContain("Bea challenges you");
    expect(shows({ challenges: challenges({ incoming: offer({ id: "challenge-2" as never }) }) })).toContain("Bea challenges you");
  });

  test("an offer still calls when the server is older than the page and does not know the question about the tournament", () => {
    shows(CHALLENGED);
    const answer = vi.mocked(useQuery).getMockImplementation()!;
    vi.mocked(useQuery).mockImplementation(((question: FunctionReference<"query">, args?: never) => {
      if (getFunctionName(question) === "tournaments:forCalls") throw new Error("Could not find public function for 'tournaments:forCalls'.");
      return answer(question, args);
    }) as typeof useQuery);
    expect(read(renderToStaticMarkup(<ChallengeCall onView={() => {}} />))).toContain("Bea challenges you");
  });

  test("asks for the draft and the match only while there is one, and not where they are on the screen", () => {
    shows(CHALLENGED);
    expect(asked).toEqual(["challenges:mine", "tournaments:forCalls"]);
    shows({ challenges: SENDER, draft: DRAFT_NOT_BEGUN, match: null });
    expect(asked).toEqual(["challenges:mine", "draft:mine", "matches:view"]);
    shows({ challenges: SENDER, draft: DRAFT_NOT_BEGUN, match: null }, { quiet: true });
    expect(asked).toEqual(["challenges:mine"]);
  });
});

describe("the call of the tournament", () => {
  const FREE = challenges();
  const waits = (details = {}) => fixture(1, ADA, BEA, { ready: { ...BEA, yours: false, until: NOW + 42 * SECOND }, ...details });
  const calls = (view: ReturnType<typeof tournament>): CallAnswers => ({ challenges: FREE, tournament: view });

  test("an opponent who has pressed Ready only waits a minute, so the other one is called on every page but the tournament's", () => {
    const answers = calls(running({ fixtures: [fixture(0, ADA, CAL), waits()] }));
    expect(read(shows(answers))).toContain("Bea is ready to play you");
    expect(shows(answers)).toContain('aria-label="Answer within 42s"');
    expect(callFor(answers, NOW)).toMatchObject({ page: "tournament", go: "Play" });
    expect(read(shows(answers, { on: "challenges" }))).toContain("Bea is ready to play you");
    expect(shows(answers, { on: "tournament" })).toBe("");
    expect(shows(answers, { fighting: true })).toBe("");
    expect(read(shows(answers, { now: NOW + 42 * SECOND }))).not.toContain("is ready");
    // Pressing it again later is a new call, also after this one was closed.
    close(answers);
    expect(shows(answers)).toBe("");
    expect(read(shows(calls(running({ fixtures: [waits({ ready: { ...BEA, yours: false, until: NOW + 50 * SECOND } })] }))))).toContain("Bea is ready");
  });

  test("tells who could join that one is open, and its players once that it has begun and that they are in the final", () => {
    const open = tournament({ entrants: [BEA], openedBy: BEA });
    const mayJoin = { ...open, you: { ...open.you, entered: false, join: { allowed: true, reason: null } } };
    expect(read(shows(calls(mayJoin)))).toContain("Bea opened a tournament");
    expect(shows(calls({ ...mayJoin, you: { ...mayJoin.you, join: no("This tournament is full.") } }))).toBe("");
    expect(shows(calls({ ...mayJoin, you: { ...mayJoin.you, entered: true } }))).toBe("");
    expect(read(shows(calls(running({ fixtures: [fixture(0, ADA, BEA)] }))))).toContain("The tournament has begun");
    expect(read(shows(calls(running({ fixtures: [fixture(6, ADA, BEA, { stage: "final" })] }))))).toContain("You are in the final");
    expect(shows(calls(running({ fixtures: [fixture(0, BEA, CAL)] })))).toBe("");
    // Who won is told to those who were not in the final.
    const over = finished({ champion: BEA });
    const final = (one: typeof ADA, two: typeof ADA) => ({ ...over, you: { ...over.you, entered: true }, fixtures: [fixture(3, one, two, { stage: "final" })] });
    expect(read(shows(calls(final(BEA, CAL))))).toContain("Bea won the tournament");
    expect(shows(calls(final(ADA, BEA)))).toBe("");
  });

  test("an offer comes first, because it does not wait as long", () => {
    const answers = { ...CHALLENGED, tournament: running({ fixtures: [waits()] }) };
    expect(read(shows(answers))).toContain("Bea challenges you");
    expect(read(shows(answers, { on: "challenges" }))).toContain("Bea is ready to play you");
  });
});

describe("the call while a match is on, when staying away loses it", () => {
  test("an accepted offer is told to both players, before anybody has opened the draft", () => {
    for (const mine of [SENDER, RECEIVER]) {
      const html = shows({ challenges: mine, draft: DRAFT_NOT_BEGUN, match: null });
      expect(read(html)).toContain("Your match against Bea is on");
      expect(read(html)).toContain("3v3 · Wager 10 Energy");
      expect(names(html)).toEqual(["Pick", "Make it small"]);
      // The server has set no time yet, so none is made up.
      expect(html).not.toContain('role="timer"');
    }
  });

  test("your pick counts down to the server's moment, and says what missing it does", () => {
    const html = shows({ challenges: SENDER, draft: draftGoing(), match: null });
    expect(read(html)).toContain("Your pick against Bea");
    expect(read(html)).toContain("A missed pick is a loss");
    expect(html).toContain('aria-label="Answer within 42s"');
    expect(names(html)).toEqual(["Pick", "Make it small"]);
  });

  test("your turn counts down, and says how many turns you have missed out of how many", () => {
    const html = shows({ challenges: SENDER, draft: COMPLETE, match: matchGoing() });
    expect(read(html)).toContain("Your turn against Bea");
    expect(read(html)).toContain("Missed 1 of 3, then you lose");
    expect(html).toContain('aria-label="Answer within 12s"');
    expect(names(html)).toEqual(["Play", "Make it small"]);
    const none = shows({ challenges: SENDER, draft: COMPLETE, match: matchGoing({ timedOutTurnsInARow: { A: 0, B: 2 } }) });
    expect(read(none)).not.toContain("Missed");
  });

  test("closing it makes it small and never takes it away, and the next pick or turn is large again", () => {
    const pick: CallAnswers = { challenges: SENDER, draft: draftGoing(), match: null };
    const turn: CallAnswers = { challenges: SENDER, draft: COMPLETE, match: matchGoing() };
    const on: CallAnswers = { challenges: SENDER, draft: DRAFT_NOT_BEGUN, match: null };
    for (const [answers, words] of [[on, "Your match is on"], [pick, "42s Your pick"], [turn, "12s Your turn"]] as const) {
      close(answers);
      const html = shows(answers);
      expect(html).toContain("anc-challenge-alert--small");
      expect(read(html).trim()).toBe(words);
      expect(buttonsIn(html)).toHaveLength(1);
      expect(html).not.toContain('role="alert"');
    }
    expect(shows({ ...pick, draft: draftGoing({ picksMade: { A: 2, B: 1 } }) })).not.toContain("anc-challenge-alert--small");
    const next = matchGoing();
    if (next.status === "going" && next.turn) next.turn = { ...next.turn, beganAt: NOW, endsAt: NOW + 30 * SECOND };
    expect(shows({ ...turn, match: next })).not.toContain("anc-challenge-alert--small");
  });

  test("while the other player is picking or playing only the small way back stays", () => {
    const waiting = draftGoing({ yourPick: false, waitingFor: ["A"] });
    for (const [answers, words] of [
      [{ challenges: SENDER, draft: waiting, match: null }, "Bea is picking"],
      [{ challenges: SENDER, draft: COMPLETE, match: matchOnTheirTurn() }, "Bea is playing"],
    ] as const) {
      const html = shows(answers);
      expect(html).toContain("anc-challenge-alert--small");
      expect(read(html).trim()).toBe(words);
    }
  });

  test("a pick that ran out calls to where the draft ends, whoever missed it", () => {
    const missed = draftForfeited([{ playerId: BEA.playerId, reason: "missedPick" }], ADA, {}, false);
    expect(read(shows({ challenges: SENDER, draft: missed, match: null }))).toContain("The draft against Bea is over");
    // The server is only heard again when something is saved, so the browser's clock is enough to say it.
    expect(read(shows({ challenges: SENDER, draft: draftGoing(), match: null }, { now: NOW + 42 * SECOND }))).toContain("The draft against Bea is over");
  });

  test("a match that waits to start calls, and a finished one does not", () => {
    expect(names(shows({ challenges: SENDER, draft: COMPLETE, match: MATCH_NOT_STARTED }))).toEqual(["Play", "Make it small"]);
    expect(shows({ challenges: SENDER, draft: COMPLETE, match: matchOver() })).toBe("");
    expect(shows({ challenges: challenges(), draft: null, match: matchOver() })).toBe("");
  });

  test("nothing is guessed while the draft or the match has not arrived", () => {
    expect(shows({ challenges: SENDER, draft: undefined, match: null })).toBe("");
    expect(shows({ challenges: SENDER, draft: COMPLETE, match: undefined })).toBe("");
  });
});

test("on a phone the call stands above the buttons a page has at its bottom edge", () => {
  expect(noticeCss).toMatch(/\.anc-frame--full-bleed ~ \.anc-challenge-alert \{ bottom: calc\(248px/);
  expect(noticeCss).toMatch(/:has\(\.anc-tk-skill\) ~ \.anc-challenge-alert \{ bottom: calc\(172px/);
});
