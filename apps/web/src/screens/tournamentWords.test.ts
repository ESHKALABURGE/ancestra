import { expect, test } from "vitest";
import { ADA, BEA, CAL, NOW, SECOND } from "./pvpTestKit";
import { timeOfDay } from "./pvpWords";
import { finished, fixture, level, no, pastOne, result, row, running, tournament, YES } from "./tournamentTestKit";
import {
  cancelWords,
  concedeWarning,
  endedWords,
  fixtureName,
  fixtureWords,
  FORMAT_WORDS,
  joinedWords,
  namesWords,
  pastWords,
  readyWords,
  stageWords,
  STANDING_HEADINGS,
  standingCells,
  startNow,
  tieWords,
  type FixtureResult,
} from "./tournamentWords";

const DAN = { playerId: "player-dan" as typeof ADA.playerId, displayName: "Dan" };

test("names are listed in plain words", () => {
  expect([[], [ADA], [ADA, BEA], [ADA, BEA, CAL]].map(namesWords)).toEqual(["", "Ada", "Ada and Bea", "Ada, Bea and Cal"]);
});

test("the format says everyone meets once, a win is a point, the top two play a final, nothing is wagered, and it counts on the record", () => {
  expect(FORMAT_WORDS).toEqual([
    "Everyone plays everyone once, and a win is worth one point. The top two then play one final for the title. With only two players there is just the final.",
    "There is no energy wager and no deadline. Each match is an ordinary match with a fresh draft.",
    "Every match also counts on both players' ordinary win and loss record, one that was conceded included.",
  ]);
});

test("an open tournament says who opened it, its size, who has joined and how many are needed", () => {
  expect(joinedWords(tournament({ size: 2, openedBy: BEA, entrants: [BEA, ADA] }))).toEqual([
    "Bea opened a 2v2 tournament. Every match in it is 2v2.",
    "Joined so far, 2 of at most 4: Bea and Ada. It needs at least 2 players to start.",
  ]);
});

test("a match is named by its place, its stage and its players", () => {
  expect(fixtureName(fixture(0, ADA, BEA))).toBe("Match 1, group stage: Ada against Bea");
  expect(fixtureName(fixture(6, CAL, ADA, { stage: "final" }))).toBe("Match 7, the final: Cal against Ada");
});

test("a match that is not over says where it stands", () => {
  const said = (status: "notStarted" | "drafting" | "playing", state: "running" | "cancelled" = "running") => fixtureWords(fixture(0, ADA, BEA, { status }), state);
  expect(said("notStarted")).toBe("Not started.");
  expect(said("drafting")).toBe("The players are picking their teams.");
  expect(said("playing")).toBe("Being played now.");
  expect(said("notStarted", "cancelled")).toBe("It was not played.");
});

test("a match played to the end says who won, the creatures each lost, and when", () => {
  expect(fixtureWords(fixture(0, ADA, BEA, { status: "finished", result: result(BEA, ADA) }, [3, 1]), "running")).toBe(
    "Finished. Bea won. It was played to the end. Creatures lost: Ada 3, Bea 1. It ended on 15 January 2027 at 14:03.",
  );
});

test("every way to forfeit is said in words, with who won", () => {
  const said = (how: FixtureResult["how"], reason: FixtureResult["forfeitedBy"][number]["reason"]) =>
    fixtureWords(fixture(0, ADA, BEA, { status: "finished", result: result(ADA, BEA, { how, forfeitedBy: [{ playerId: BEA.playerId, reason }] }) }, [0, 3]), "running").split(" Creatures lost")[0];
  expect(said("draftForfeited", "missedPick")).toBe("Finished. Bea did not pick in time in the draft. That is a forfeit, so Ada won.");
  expect(said("draftForfeited", "left")).toBe("Finished. Bea left the draft. That is a forfeit, so Ada won.");
  expect(said("draftForfeited", "cannotField")).toBe("Finished. Bea could no longer bring a full team in the draft. That is a forfeit, so Ada won.");
  expect(said("matchForfeited", "cannotField")).toBe("Finished. Bea could not field a full team when the match was to start. That is a forfeit, so Ada won.");
  expect(said("matchForfeited", "gaveUp")).toBe("Finished. Bea gave up. That is a forfeit, so Ada won.");
  expect(said("matchForfeited", "timedOut")).toBe("Finished. Bea let too many turns in a row run out of time. That is a forfeit, so Ada won.");
  expect(said("conceded", "conceded")).toBe("Conceded. Bea conceded. It was not played, and Ada has the win.");
});

test("when both forfeit nobody won: no point in the group stage, and the final is played again", () => {
  const both = result(null, null, { how: "draftForfeited", forfeitedBy: [{ playerId: ADA.playerId, reason: "missedPick" }, { playerId: BEA.playerId, reason: "missedPick" }] });
  const said = (stage: "group" | "final") => fixtureWords(fixture(0, ADA, BEA, { stage, status: "finished", result: both }, [3, 3]), "running");
  expect(said("group")).toContain("Ada did not pick in time in the draft. Bea did not pick in time in the draft. Both forfeited at the same moment, so nobody won. Neither gets a point.");
  expect(said("final")).toContain("so nobody won. The final is played again.");
});

test("a start the server refuses stays refused, unless the challenge in the way has run out of time by now", () => {
  const start = no("Bea is in another challenge right now.");
  const line = { reason: start.reason, busyUntil: NOW + 30 * SECOND };
  expect(startNow(YES, undefined, NOW)).toEqual(YES);
  expect(startNow(start, undefined, NOW)).toEqual(start);
  expect(startNow(start, line, NOW)).toEqual(start);
  expect(startNow(start, line, NOW + 30 * SECOND)).toEqual({
    allowed: true,
    reason: "Bea is in another challenge right now. That challenge has run out of time by now, so you can try.",
  });
  // Another reason is never overruled.
  expect(startNow(no("This match has already started."), line, NOW + 30 * SECOND).allowed).toBe(false);
  expect(startNow(start, { reason: start.reason, busyUntil: null }, NOW).allowed).toBe(false);
});

test("conceding warns that it is a loss and cannot be taken back", () => {
  expect(concedeWarning("Bea")).toBe(
    "Conceding counts as a loss for you and a win for Bea, in this tournament and on your ordinary win and loss records. In the tournament it counts as if you had lost every creature. It cannot be taken back.",
  );
});

test("the matches say what they are waiting for", () => {
  expect(stageWords(running())).toBe("The final is added here once every group match is over.");
  expect(stageWords(running({ groupStageComplete: true, needsCheck: true }))).toBe("The server is working out what comes next…");
  expect(stageWords(running({ groupStageComplete: true }))).toBeNull();
  expect(stageWords(finished())).toBeNull();
});

test("a line of the standings is the server's numbers, one for each heading", () => {
  const cells = standingCells(row(CAL, 3, { played: 9, wins: 8, losses: 7, points: 6, knockedOut: 5, lost: 4, knockoutDifference: -2 }));
  expect(cells).toEqual([3, "Cal", 9, 8, 7, 6, 5, 4, -2]);
  expect(cells).toHaveLength(STANDING_HEADINGS.length);
});

test("no tie, no sentence", () => {
  expect(tieWords([row(ADA, 1), row(BEA, 2)], true)).toEqual([]);
});

test("a tie of two settled by the match between them names who won it, when the matches are known", () => {
  const rows = level(row(BEA, 1, { tieBreak: "headToHead" }), row(ADA, 2, { tieBreak: "headToHead" }));
  const matches = [fixture(0, ADA, CAL, { result: result(ADA, CAL) }), fixture(1, ADA, BEA, { result: result(BEA, ADA) })];
  expect(tieWords(rows, false, matches)).toEqual(["Bea and Ada are level on 1 point so far. Bea won the match between them, which puts Bea ahead."]);
  expect(tieWords(rows, true)).toEqual(["Bea and Ada finished the group stage level on 1 point. The result of the match between them settled it."]);
  // The final can turn the order round. The sentence still names who won the group match.
  expect(tieWords([...rows].reverse(), true, matches)[0]).toContain("Bea won the match between them, which put Bea ahead.");
});

test("a tie settled by knockout difference shows every difference", () => {
  const rows = level(
    row(ADA, 1, { knockoutDifference: 2, tieBreak: "knockoutDifference" }),
    row(BEA, 2, { knockoutDifference: 0, tieBreak: "knockoutDifference" }),
    row(CAL, 3, { knockoutDifference: -2, tieBreak: "knockoutDifference" }),
  );
  expect(tieWords(rows, true)).toEqual([
    "Ada, Bea and Cal finished the group stage level on 1 point. Knockout difference sets them apart, the higher first: Ada 2, Bea 0, Cal -2.",
  ]);
});

test("a tie settled by the coin shows both numbers", () => {
  const rows = level(
    row(ADA, 1, { knockoutDifference: 2, tieBreak: "knockoutDifference" }),
    row(CAL, 2, { knockoutDifference: -1, tieBreak: "coinFlip", coinFlip: 0.73128 }),
    row(BEA, 3, { knockoutDifference: -1, tieBreak: "coinFlip", coinFlip: 0.25 }),
  );
  expect(tieWords(rows, true)).toEqual([
    "Ada, Cal and Bea finished the group stage level on 1 point. Knockout difference sets apart Ada, the higher first: Ada 2, Cal -1, Bea -1. " +
      "Cal and Bea also had the same knockout difference, so the server flipped a coin, the higher number first: Cal 0.7313, Bea 0.2500.",
  ]);
  const close = level(row(ADA, 1, { tieBreak: "coinFlip", coinFlip: 0.500012 }), row(BEA, 2, { tieBreak: "coinFlip", coinFlip: 0.500011 }));
  expect(tieWords(close, true)[0]).toContain("Ada 0.500012, Bea 0.500011.");
});

test("a tie that still stands says so", () => {
  const rows = level(row(ADA, 1, { points: 2, tieBreak: "stillTied" }), row(BEA, 1, { points: 2, tieBreak: "stillTied" }));
  expect(tieWords(rows, false)).toEqual(["Ada and Bea are level on 2 points so far. Ada and Bea are still level. If the group stage ends that way, the server flips a coin."]);
  expect(tieWords(rows, true)[0]).toContain("Ada and Bea are still level. The server flips a coin to settle it.");
});

test("two ties at once are two sentences, in the server's order", () => {
  const top = level(row(DAN, 1, { points: 2, tieBreak: "headToHead" }), row(ADA, 2, { points: 2, tieBreak: "headToHead" }));
  const bottom = level(row(CAL, 3, { tieBreak: "headToHead" }), row(BEA, 4, { tieBreak: "headToHead" }));
  expect(tieWords([...top, ...bottom], true).map((line) => line.split(" finished")[0])).toEqual(["Dan and Ada", "Cal and Bea"]);
});

test("the votes to cancel are shown against the number needed", () => {
  expect(cancelWords({ votes: [], votesNeeded: 1 })).toBe(
    "Any one of its players can cancel this tournament. A cancelled tournament has no champion. Nobody has voted to cancel.",
  );
  expect(cancelWords({ votes: [BEA, CAL], votesNeeded: 3 })).toBe(
    "This tournament is cancelled as soon as 3 of its players vote for it, which is more than half. A cancelled tournament has no champion. Votes so far, 2 of 3: Bea and Cal.",
  );
});

test("how a tournament ended", () => {
  expect(endedWords(finished())).toBe("Ada won the 3v3 tournament. It finished on 15 January 2027 at 14:03.");
  expect(endedWords(running({ state: "cancelled", cancelledAt: NOW }))).toBe("This 3v3 tournament was cancelled on 15 January 2027 at 14:03. It has no champion.");
  expect(endedWords(tournament({ state: "cancelled", cancelledAt: NOW }))).toContain("was cancelled before it started on 15 January 2027");
  expect(endedWords(running())).toBe("");
});

test("a past tournament says its size, players, date and champion", () => {
  expect(pastWords(pastOne())).toBe("2v2, played by Ada, Bea and Cal. Finished on 15 January 2027 at 14:03. Champion: Bea.");
  expect(pastWords(pastOne({ state: "cancelled", champion: null }))).toBe("2v2, played by Ada, Bea and Cal. Cancelled on 15 January 2027 at 14:03, so it has no champion.");
});

test("the Ready button says who is waiting for whom, and until when", () => {
  const ready = (who: typeof ADA) => ({ ...who, yours: who === ADA, until: NOW + 42 * SECOND });
  const time = timeOfDay(NOW + 42 * SECOND);
  const nobody =
    "The match starts when you and Bea have both pressed Ready within 60 seconds of each other. The draft then begins at once, and a player who does not pick in time forfeits.";
  expect(readyWords(null, "Bea", 60, NOW)).toBe(nobody);
  expect(readyWords(ready(ADA), "Bea", 60, NOW)).toBe(`You are ready. The draft begins as soon as Bea is too, if that is before ${time}.`);
  expect(readyWords(ready(BEA), "Bea", 60, NOW)).toBe(`Bea is ready and is waiting for you until ${time}. Press Ready and the draft begins at once.`);
  // Once the time has passed by this clock, nobody is waiting any more, whatever the last answer said.
  expect(readyWords(ready(BEA), "Bea", 60, NOW + 42 * SECOND)).toBe(nobody);
});
