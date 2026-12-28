import { useQuery } from "convex/react";
import { getFunctionName, type FunctionReference } from "convex/server";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, expect, test, vi } from "vitest";
import { PvpPages } from "./PvpPages";
import { pvpStep } from "./PvpScreen";
import { checkDue, PvpTournament } from "./PvpTournament";
import { ADA, BEA, buttonsIn, CAL, challenges, DRAFT_NOT_BEGUN, listed, LIMITS, matchOver, NOW, offer, pressable, read, SECOND } from "./pvpTestKit";
import type { Challengeable } from "./pvpWords";
import { finished, fixture, level, no, opening, pastOne, result, row, running, tournament, YES } from "./tournamentTestKit";
import type { Opening, PastTournament, Tournament } from "./tournamentWords";

// The screen only shows what the server sends, so the server's answers are stubbed here, one for each question.
vi.mock("convex/react", () => ({ useQuery: vi.fn(), useMutation: vi.fn() }));
interface Answers {
  current?: Tournament | null;
  opening?: Opening | null;
  past?: PastTournament[] | null;
  players?: Challengeable["players"];
}
const serverSays = (answers: Answers) =>
  vi.mocked(useQuery).mockImplementation(((question: FunctionReference<"query">) => {
    const name = getFunctionName(question);
    if (name === "tournaments:current") return answers.current;
    if (name === "tournaments:opening") return answers.opening;
    if (name === "tournaments:past") return answers.past;
    if (name === "challenges:challengeable") return { offerSeconds: 60, wagerLimits: LIMITS, players: answers.players ?? [listed(BEA), listed(CAL)] };
    throw new Error(`The screen asked something this test does not answer: ${name}`);
  }) as typeof useQuery);
beforeEach(() => void vi.mocked(useQuery).mockReset());

const page = (answers: Answers, now = NOW) => {
  serverSays({ opening: opening(), past: [], ...answers });
  return renderToStaticMarkup(<PvpTournament now={now} />);
};
/** The words in each cell of every table, a list for each row. */
const cellsIn = (html: string) => [...html.matchAll(/<tr>(.*?)<\/tr>/g)].map(([, inside]) => [...inside.matchAll(/<t[dh][^>]*>([^<]*)</g)].map(([, cell]) => cell));

test("before the server has answered, the page says it is loading and offers nothing", () => {
  const html = page({ current: undefined, opening: undefined, past: undefined });
  expect(read(html)).toContain("Tournament Loading…");
  expect(read(html)).toContain("Past tournaments Loading…");
  expect(read(html)).toContain("Everyone plays everyone once");
  expect(buttonsIn(html)).toEqual([]);
});

test("with no tournament ever, one can be opened at the sizes the server allows", () => {
  const html = page({ current: null, opening: opening({ sizes: [1, 2] }) });
  expect(read(html)).toContain("There has not been a tournament yet.");
  expect([...html.matchAll(/<option value="(\d)"[^>]*>([^<]*)</g)].map(([, value, label]) => [value, label])).toEqual([["1", "1v1"], ["2", "2v2"]]);
  expect(read(html)).toContain("It can have 2 to 4 players.");
  expect(pressable(html)).toEqual(["Open tournament"]);
  expect(read(html)).toContain("Past tournaments None yet.");
});

test("a player who cannot open one sees the server's reason and no form", () => {
  const reason = "A 1v1 tournament needs 1 creature that can fight and you have 0.";
  const html = page({ current: null, opening: opening({ open: no(reason), sizes: [] }) });
  expect(read(html)).toContain(`You cannot open a tournament right now. ${reason}`);
  expect(buttonsIn(html)).toEqual([]);
});

test("open for joining, as the player who opened it: Start works, and Leave says why not", () => {
  const html = page({ current: tournament() });
  const said = read(html);
  expect(said).toContain("Ada opened a 3v3 tournament.");
  expect(said).toContain("Joined so far, 3 of at most 4: Ada, Bea and Cal.");
  expect(said).toContain("Leave You opened this tournament, so you cannot leave it. You can cancel it instead.");
  expect(pressable(html)).toEqual(["Start the tournament", "Vote to cancel"]);
  expect(said).not.toContain("Open a tournament");
});

test("open for joining, as a player who joined: Leave works, and Start says who can", () => {
  const reason = "Only Bea, who opened this tournament, can start it.";
  const html = page({ current: tournament({ openedBy: BEA, you: { ...tournament().you, leave: YES, start: no(reason) } }) });
  expect(pressable(html)).toEqual(["Leave", "Vote to cancel"]);
  expect(read(html)).toContain(`Start the tournament ${reason}`);
});

test("open for joining, as an outsider: Join is there, on or off as the server says", () => {
  const vote = no("Only a player in this tournament can vote to cancel it.");
  const you = { entered: false, join: YES, leave: no("You are not in this tournament."), start: no("Only Bea, who opened this tournament, can start it."), voteToCancel: vote, takeBackVote: vote };
  const outside = tournament({ openedBy: BEA, entrants: [BEA], you });
  expect(pressable(page({ current: outside }))).toEqual(["Join"]);
  const full = no("This tournament is full. It can have at most 4 players.");
  const html = page({ current: { ...outside, you: { ...you, join: full } } });
  expect(pressable(html)).toEqual([]);
  expect(read(html)).toContain(`Join ${full.reason}`);
  expect(read(html)).toContain(`Vote to cancel ${vote.reason}`);
});

const STARTED = no("This match has already started.");
const IN_EVERY_STATUS = [
  fixture(0, ADA, BEA),
  fixture(1, ADA, CAL, { status: "drafting", start: STARTED, concede: no("This match has already started, so it cannot be conceded. You can forfeit it in the draft or in the match.") }),
  fixture(2, BEA, CAL, { status: "playing" }),
  fixture(3, CAL, BEA, { status: "finished", result: result(CAL, BEA) }, [1, 3]),
  fixture(4, BEA, ADA, { status: "conceded", result: result(ADA, BEA, { how: "conceded", forfeitedBy: [{ playerId: BEA.playerId, reason: "conceded" }] }) }, [3, 0]),
];

test("running, as a player: every match in order with its status, and buttons only on the player's own that are not over", () => {
  const html = page({ current: running({ fixtures: IN_EVERY_STATUS }) });
  const said = read(html);
  const places = [
    "Match 1, group stage: Ada against Bea. This match is yours. Not started.",
    "Match 2, group stage: Ada against Cal. This match is yours. The players are picking their teams.",
    "Match 3, group stage: Bea against Cal. Being played now.",
    "Match 4, group stage: Cal against Bea. Finished. Cal won. It was played to the end. Creatures lost: Cal 1, Bea 3.",
    "Match 5, group stage: Bea against Ada. This match is yours. Conceded. Bea conceded. It was not played, and Ada has the win.",
  ].map((line) => said.indexOf(line));
  expect(places.every((place) => place >= 0)).toBe(true);
  expect(places).toEqual([...places].sort((a, b) => a - b));
  expect(buttonsIn(html).map(({ label, disabled }) => [label, disabled])).toEqual([
    ["Ready", false],
    ["Concede this match", false],
    ["Ready", true],
    ["Concede this match", true],
    ["Vote to cancel", false],
  ]);
  expect(said).toContain("Conceding counts as a loss for you and a win for Bea, in this tournament and on your ordinary win and loss records.");
  expect(said).toContain("Ready This match has already started.");
  expect(said).toContain("You can forfeit it in the draft or in the match.");
  expect(said).toContain("The final is added here once every group match is over.");
  expect(said).toContain("Ready The match starts when you and Bea have both pressed Ready within 60 seconds of each other.");
});

test("running, as an onlooker: the same matches with nothing to start or concede", () => {
  const theirs = IN_EVERY_STATUS.map((each) => ({ ...each, yours: false, start: no("Only the two players of a match can start it.") }));
  const html = page({ current: running({ fixtures: theirs }) });
  expect(read(html)).toContain("Match 1, group stage: Ada against Bea. Not started.");
  expect(read(html)).not.toContain("This match is yours");
  expect(buttonsIn(html).map((button) => button.label)).toEqual(["Vote to cancel"]);
});

test("a match held up by a challenge can be tried once that challenge has run out of time", () => {
  const reason = "Bea is in another challenge right now.";
  const answers = {
    current: running({ fixtures: [fixture(0, ADA, BEA, { start: no(reason) })] }),
    players: [listed(CAL), listed(BEA, { canChallenge: false, reason, busyUntil: NOW + 30 * SECOND })],
  };
  expect(pressable(page(answers))).not.toContain("Ready");
  expect(read(page(answers))).toContain(`Ready ${reason}`);
  expect(pressable(page(answers, NOW + 30 * SECOND))).toContain("Ready");
});

test("the standings are the server's rows and numbers in the server's order, whatever they are", () => {
  // Numbers and an order that no rule would give: the screen must not put them right.
  const html = page({ current: running({ standings: [row(CAL, 4, { points: 0, played: 9 }), row(ADA, 2, { points: 7, knockoutDifference: -5 }), row(BEA, 1)] }) });
  expect(cellsIn(html)).toEqual([
    ["Position", "Player", "Played", "Won", "Lost", "Points", "Creatures knocked out", "Creatures lost", "Knockout difference"],
    ["4", "Cal", "9", "1", "1", "0", "3", "3", "0"],
    ["2", "Ada", "2", "1", "1", "7", "3", "3", "-5"],
    ["1", "Bea", "2", "1", "1", "1", "3", "3", "0"],
  ]);
});

test("each kind of tie is explained under the standings", () => {
  const said = (...rows: Parameters<typeof level>) => read(page({ current: running({ standings: level(...rows), groupStageComplete: true }) }));
  expect(said(row(ADA, 1, { tieBreak: "headToHead" }), row(BEA, 2, { tieBreak: "headToHead" }))).toContain("The result of the match between them settled it.");
  expect(said(row(ADA, 1, { tieBreak: "knockoutDifference", knockoutDifference: 1 }), row(BEA, 2, { tieBreak: "knockoutDifference" }))).toContain("the higher first: Ada 1, Bea 0.");
  expect(said(row(ADA, 1, { tieBreak: "coinFlip", coinFlip: 0.9 }), row(BEA, 2, { tieBreak: "coinFlip", coinFlip: 0.1 }))).toContain("the server flipped a coin, the higher number first: Ada 0.9000, Bea 0.1000.");
  expect(said(row(ADA, 1, { tieBreak: "stillTied" }), row(BEA, 1, { tieBreak: "stillTied" }))).toContain("Ada and Bea are still level.");
});

test("with two players the final is the only match, and the standings say why they are empty", () => {
  const html = page({ current: running({ entrants: [ADA, BEA], fixtures: [fixture(0, ADA, BEA, { stage: "final" })], groupStageComplete: true }) });
  expect(read(html)).toContain("Match 1, the final: Ada against Bea.");
  expect(read(html)).toContain("With two players there is no group stage, only the final, so nothing is counted here.");
});

test("the votes to cancel are shown, and a player who voted can take it back", () => {
  const cancel = { votes: [{ ...ADA, at: NOW }], votesNeeded: 2 };
  const you = { ...running().you, voteToCancel: no("You have already voted to cancel this tournament."), takeBackVote: YES };
  const html = page({ current: running({ fixtures: [], cancel, you }) });
  expect(read(html)).toContain("Votes so far, 1 of 2: Ada.");
  expect(pressable(html)).toEqual(["Take back my vote"]);
});

test("finished: the champion and the final standings, nothing left to press in it, and a new one can be opened", () => {
  const html = page({ current: finished() });
  const said = read(html);
  expect(said).toContain("Champion: Ada Ada won the 3v3 tournament. It finished on 15 January 2027 at 14:03.");
  expect(said).toContain("Match 4, the final: Bea against Ada.");
  expect(said).toContain("Final standings");
  expect(said).toContain("The final decided first and second place. Every number is from the group stage.");
  expect(cellsIn(html).slice(1).map((cells) => cells.slice(0, 2))).toEqual([["1", "Ada"], ["2", "Bea"], ["3", "Cal"]]);
  expect(pressable(html)).toEqual(["Open tournament"]);
});

test("cancelled: it says so, with no champion", () => {
  const html = page({ current: running({ state: "cancelled", cancelledAt: NOW }) });
  expect(read(html)).toContain("The last tournament was cancelled This 3v3 tournament was cancelled on 15 January 2027 at 14:03. It has no champion.");
  expect(read(html)).toContain("It was not played.");
  expect(read(html)).not.toContain("Champion:");
  expect(pressable(html)).toEqual(["Open tournament"]);
  const early = read(page({ current: tournament({ state: "cancelled", cancelledAt: NOW }) }));
  expect(early).toContain("cancelled before it started");
  expect(early).not.toContain("Standings");
});

test("past tournaments show their date, size, players, champion and final standings", () => {
  const cancelled = pastOne({ tournamentId: "tournament-9" as PastTournament["tournamentId"], state: "cancelled", champion: null, standings: [] });
  const html = page({ current: null, past: [pastOne(), cancelled] });
  expect(read(html)).toContain("2v2, played by Ada, Bea and Cal. Finished on 15 January 2027 at 14:03. Champion: Bea.");
  expect(read(html)).toContain("so it has no champion.");
  expect(cellsIn(html).slice(1).map((cells) => cells.slice(0, 2))).toEqual([["1", "Bea"], ["2", "Ada"], ["3", "Cal"]]);
});

test("a check is owed only when the server says so, once for each step", () => {
  expect(checkDue(undefined)).toBeNull();
  expect(checkDue(null)).toBeNull();
  expect(checkDue(running())).toBeNull();
  const due = running({ needsCheck: true });
  expect(checkDue(due)).not.toBeNull();
  // The same step again is the same text, so the effect does not run again.
  expect(checkDue({ ...due, cancel: { votes: [{ ...ADA, at: NOW }], votesNeeded: 2 } } as Tournament)).toBe(checkDue(due));
  // The next step, once the final is there, is a new one.
  expect(checkDue({ ...due, fixtures: [...due.fixtures, fixture(3, ADA, BEA, { stage: "final" })] })).not.toBe(checkDue(due));
  expect(read(page({ current: due }))).toContain("The server is working out what comes next…");
});

test("the PvP destination has three pages, and shows the one that is open", () => {
  const shown = (open: "challenges" | "tournament") => {
    serverSays({ current: null, opening: opening(), past: [] });
    return renderToStaticMarkup(
      <PvpPages page={open} onPage={() => undefined} now={NOW}>
        The lobby
      </PvpPages>,
    );
  };
  expect(pressable(shown("challenges"))).toEqual(["Challenge", "Tournament", "Record"]);
  expect(read(shown("challenges"))).toContain("The lobby");
  expect(read(shown("challenges"))).not.toContain("How a tournament works");
  expect(read(shown("tournament"))).toContain("How a tournament works");
  expect(read(shown("tournament"))).not.toContain("The lobby");
});

test("a tournament match that was started is an accepted challenge with no wager, so the draft takes over", () => {
  const accepted = challenges({ outgoing: offer({ state: "accepted", wager: 0, yourTurn: false, answerBy: null, acceptedAt: NOW }) });
  const draft = { ...DRAFT_NOT_BEGUN, wager: 0 };
  expect(pvpStep({ challenges: accepted, draft, match: null }, [])).toEqual({ step: "draft", draft, closes: null });
  expect(pvpStep({ challenges: accepted, draft, match: matchOver() }, []).step).toBe("draft");
});

test("the tournament files import nothing from the game rules or the content", () => {
  const folder = dirname(fileURLToPath(import.meta.url));
  for (const name of ["PvpTournament.tsx", "PvpPages.tsx", "tournamentWords.ts"]) {
    expect(readFileSync(join(folder, name), "utf8")).not.toMatch(/from "[^"]*(packages|content)\//);
  }
});
