import { expect, test } from "vitest";
import {
  acceptCostWords,
  againstWords,
  canTry,
  coinFlipWords,
  contestWords,
  dayAndTime,
  draftForfeitWords,
  endedContestWords,
  energy,
  forfeitWarning,
  hasPassed,
  heldWagerWords,
  hiddenPickWords,
  highestWagerWords,
  lapseWords,
  matchResultWords,
  offerTimeWords,
  offerWords,
  pickOrderWords,
  picksMadeWords,
  pickTimeWords,
  playerLine,
  reasonIsOutOfDate,
  secondsLeft,
  sizesWords,
  theyHaveLockedIn,
  timedOutWords,
  timeOfDay,
  totalWords,
  turnTimeWords,
  turnWords,
  versus,
  wagerLimitWords,
  wagerOutcomeWords,
  whosePickWords,
  type ChallengeablePlayer,
  type DraftForfeit,
  type MatchResult,
  type RecordContest,
} from "./pvpWords";

// MADE-UP TEST CONTENT, in the shape the server sends. The reader is "you" and the other player is Bea.
// Moments are made on this computer's own clock, so the times read the same wherever the tests run.
const NOW = new Date(2027, 0, 15, 14, 3, 0).getTime();
const SECOND = 1000;
const YOU = "player-you" as ChallengeablePlayer["playerId"];
const BEA = { playerId: "player-bea" as ChallengeablePlayer["playerId"], displayName: "Bea" };

test("a size, an amount of energy and a list of sizes are said plainly", () => {
  expect(versus(3)).toBe("3v3");
  expect(energy(10)).toBe("10 energy");
  expect(sizesWords([1])).toBe("1v1");
  expect(sizesWords([1, 2])).toBe("1v1 or 2v2");
  expect(sizesWords([1, 2, 3])).toBe("1v1, 2v2 or 3v3");
  expect(sizesWords([])).toBe("");
});

test("a moment the server named is shown as a time, or a day and a time, on the player's own clock", () => {
  expect(timeOfDay(new Date(2027, 0, 15, 9, 5, 7).getTime())).toBe("09:05:07");
  expect(dayAndTime(new Date(2027, 11, 3, 9, 5, 59).getTime())).toBe("3 December 2027 at 09:05");
});

test("the seconds left are whole, rounded up, and never below zero", () => {
  expect(secondsLeft(NOW + 42 * SECOND, NOW)).toBe(42);
  expect(secondsLeft(NOW + 41_001, NOW)).toBe(42);
  expect(secondsLeft(NOW - SECOND, NOW)).toBe(0);
  expect(hasPassed(NOW, NOW)).toBe(true);
  expect(hasPassed(NOW + 1, NOW)).toBe(false);
});

test("the wager limits say both caps and what is left today, all in the server's numbers", () => {
  expect(wagerLimitWords({ perMatchCap: 30, perDayCap: 60, wageredToday: 25, leftToday: 35 })).toEqual([
    "The most you can wager on one match is 30 energy.",
    "The most you can wager in one day is 60 energy. You have wagered 25 energy today, so you can wager 35 energy more.",
    "A wager can also never be more energy than either player has. Zero is always allowed.",
  ]);
});

test("a cap the server does not have is said as no limit", () => {
  const [perMatch, perDay] = wagerLimitWords({ perMatchCap: null, perDayCap: null, wageredToday: 5, leftToday: null });
  expect(perMatch).toBe("There is no limit on what you can wager on one match.");
  expect(perDay).toBe("There is no limit on what you can wager in one day. You have wagered 5 energy today.");
});

const player = (details: Partial<ChallengeablePlayer> = {}): ChallengeablePlayer => ({
  ...BEA,
  canChallenge: true,
  reason: null,
  busyUntil: null,
  sizes: [1, 2, 3],
  highestWager: 20,
  ...details,
});

test("a player who can be challenged is shown with the sizes and the highest wager the server sent", () => {
  expect(playerLine(player(), NOW)).toBe(
    "Can be challenged at 1v1, 2v2 or 3v3. The highest wager the two of you could agree right now is 20 energy.",
  );
  expect(playerLine(player({ sizes: [1], highestWager: 0 }), NOW)).toBe(
    "Can be challenged at 1v1. The highest wager the two of you could agree right now is 0 energy.",
  );
});

test("a player who cannot be challenged is shown with the server's reason", () => {
  const busy = player({ canChallenge: false, reason: "Bea is in a match right now." });
  expect(playerLine(busy, NOW)).toBe("Cannot be challenged right now. Bea is in a match right now.");
  expect(canTry(busy, NOW)).toBe(false);
});

test("a player who is busy with an open challenge is shown with when it lapses, and can be tried once that time has passed", () => {
  const inChallenge = player({ canChallenge: false, reason: "Bea is in another challenge right now.", busyUntil: NOW + 30 * SECOND });
  expect(playerLine(inChallenge, NOW)).toBe(
    "Cannot be challenged right now. Bea is in another challenge right now. That challenge lapses at 14:03:30 if nobody answers it.",
  );
  expect(reasonIsOutOfDate(inChallenge, NOW)).toBe(false);
  expect(canTry(inChallenge, NOW)).toBe(false);

  const later = NOW + 30 * SECOND;
  expect(playerLine(inChallenge, later)).toBe(
    "Bea is in another challenge right now. That challenge has run out of time by now, so you can try.",
  );
  expect(reasonIsOutOfDate(inChallenge, later)).toBe(true);
  expect(canTry(inChallenge, later)).toBe(true);
});

test("a player with no size on offer is never put in the form", () => {
  expect(canTry(player({ sizes: [] }), NOW)).toBe(false);
  expect(canTry(player(), NOW)).toBe(true);
});

test("the form says the highest wager and how long an offer waits, in the server's numbers", () => {
  expect(highestWagerWords(20)).toBe("Up to 20 energy.");
  expect(offerTimeWords(60)).toBe(
    "An offer waits 60 seconds for an answer and then lapses. Declining or letting it lapse costs nothing.",
  );
});

test("an offer says who it is with, the size, the wager and whose answer it waits for", () => {
  const offer = { opponent: BEA, size: 3, wager: 10 };
  expect(offerWords({ ...offer, yourTurn: true }, false)).toBe(
    "Bea challenges you. The offer is 3v3, wager 10 energy each. It is waiting for your answer.",
  );
  expect(offerWords({ ...offer, yourTurn: false }, false)).toBe(
    "Bea challenged you and you countered. The offer is now 3v3, wager 10 energy each. It is waiting for Bea's answer.",
  );
  expect(offerWords({ ...offer, yourTurn: false }, true)).toBe(
    "You challenged Bea. The offer is 3v3, wager 10 energy each. It is waiting for Bea's answer.",
  );
  expect(offerWords({ ...offer, yourTurn: true }, true)).toBe(
    "Bea countered your challenge. The offer is now 3v3, wager 10 energy each. It is waiting for your answer.",
  );
});

test("an offer says how long is left to answer, and that it has run out once the time has passed", () => {
  expect(lapseWords(NOW + 42 * SECOND, NOW)).toBe("42 seconds left to answer.");
  expect(lapseWords(NOW + SECOND, NOW)).toBe("1 second left to answer.");
  expect(lapseWords(NOW, NOW)).toBe("This offer has run out.");
  expect(lapseWords(null, NOW)).toBe("");
});

test("before accepting, the player is told the wager and that leaving afterwards is a loss", () => {
  expect(acceptCostWords(10)).toBe("10 energy each, and the winner takes both. Leaving after you accept is a loss.");
  expect(acceptCostWords(0)).toBe("Leaving after you accept is a loss.");
});

test("a held wager, and the warning beside a button that forfeits, say what is at stake", () => {
  expect(heldWagerWords(10)).toBe("Wager: 10 energy each.");
  expect(heldWagerWords(0)).toBe("No wager.");
  expect(forfeitWarning("Leaving the draft", 10, "Bea")).toBe("Leaving the draft is a loss, and Bea takes both wagers: 10 energy each.");
  expect(forfeitWarning("Giving up", 0, "Bea")).toBe("Giving up is a loss.");
});

test("what happened to the wagers follows who the server says won, and is nothing when there were none", () => {
  expect(wagerOutcomeWords(10, "you", "Bea")).toBe("You took both wagers: 10 energy each.");
  expect(wagerOutcomeWords(10, "them", "Bea")).toBe("Bea took both wagers: 10 energy each.");
  expect(wagerOutcomeWords(10, null, "Bea")).toBe("You both got your 10 energy back.");
  for (const winner of ["you", "them", null] as const) expect(wagerOutcomeWords(0, winner, "Bea")).toBe("");
});

const draft = { opponent: BEA, size: 3, wager: 10 };

test("the coin flip says who is player A", () => {
  expect(coinFlipWords({ ...draft, youAre: "A" })).toBe("The server flipped a coin: you are player A and Bea is player B.");
  expect(coinFlipWords({ ...draft, youAre: "B" })).toBe("The server flipped a coin: Bea is player A and you are player B.");
});

test("the order of the picks is said by player, and a secret draft says both pick at once", () => {
  expect(pickOrderWords({ ...draft, youAre: "B", order: ["A", "B", "B", "A", "A", "B"] })).toBe(
    "The order of the picks: Bea, you, you, Bea, Bea, you. A pick is shown to the other player as soon as it is made.",
  );
  expect(pickOrderWords({ ...draft, youAre: "A", order: ["A", "B", "B", "A"] })).toBe(
    "The order of the picks: you, Bea, Bea, you. A pick is shown to the other player as soon as it is made.",
  );
  expect(pickOrderWords({ ...draft, youAre: "A", order: null })).toBe(
    "Both of you pick in secret at the same time. The two creatures are shown together once both of you have picked.",
  );
});

test("the picks made are the server's counts", () => {
  expect(picksMadeWords({ ...draft, youAre: "B", picksMade: { A: 2, B: 1 } })).toBe("You have picked 1 of 3. Bea has picked 2 of 3.");
});

test("whose pick it is, in a draft with an order", () => {
  const open = { ...draft, youAre: "A", secret: false, picksMade: { A: 0, B: 0 } } as const;
  expect(whosePickWords({ ...open, yourPick: true })).toBe("It is your pick.");
  expect(whosePickWords({ ...open, yourPick: false })).toBe("It is Bea's pick. Waiting for Bea.");
});

test("whose pick it is, in a secret draft, never says what the other player picked", () => {
  const secret = { ...draft, size: 1, youAre: "A", secret: true } as const;
  expect(whosePickWords({ ...secret, yourPick: true, picksMade: { A: 0, B: 0 } })).toBe("Pick your creature now. Bea has not picked yet.");
  expect(whosePickWords({ ...secret, yourPick: true, picksMade: { A: 0, B: 1 } })).toBe("Pick your creature now. Bea has locked in a pick.");
  expect(whosePickWords({ ...secret, yourPick: false, picksMade: { A: 1, B: 0 } })).toBe("You have locked in your pick. Waiting for Bea.");
  expect(theyHaveLockedIn({ ...secret, picksMade: { A: 0, B: 1 } })).toBe(true);
  expect(hiddenPickWords({ ...secret, picksMade: { A: 0, B: 1 } })).toBe(
    "Bea has locked in a pick. You will see it once both of you have picked.",
  );
  expect(hiddenPickWords({ ...secret, picksMade: { A: 1, B: 0 } })).toBe(
    "Bea has not picked yet. You will see the pick once both of you have picked.",
  );
});

test("a pick's time says the seconds allowed, when it ends, what is left, and what missing it costs", () => {
  expect(pickTimeWords(NOW + 42 * SECOND, 60, NOW)).toBe(
    "Each pick has 60 seconds. This pick ends at 14:03:42. 42 seconds left. A pick that is not made in time forfeits the match.",
  );
  expect(pickTimeWords(NOW, 45, NOW)).toBe(
    "Each pick has 45 seconds. This pick ends at 14:03:00. The time is up. A pick that is not made in time forfeits the match.",
  );
});

const forfeit = (by: DraftForfeit["by"], winnerId: DraftForfeit["winnerId"], saved = true): DraftForfeit => ({
  by,
  winnerId,
  at: saved ? NOW : null,
  saved,
});

test("a draft forfeited by the other player says who, why, that you won, and that you took the wagers", () => {
  expect(draftForfeitWords(draft, forfeit([{ playerId: BEA.playerId, reason: "left" }], YOU))).toEqual([
    "Bea left the draft.",
    "You won.",
    "You took both wagers: 10 energy each.",
  ]);
});

test("a draft you forfeited says each reason in plain words", () => {
  const said = (reason: DraftForfeit["by"][number]["reason"]) => draftForfeitWords(draft, forfeit([{ playerId: YOU, reason }], BEA.playerId));
  expect(said("missedPick")).toEqual([
    "You did not pick in time.",
    "Bea won.",
    "Bea took both wagers: 10 energy each.",
  ]);
  expect(said("left")[0]).toBe("You left the draft.");
  expect(said("cannotField")[0]).toBe("You could no longer bring a full team.");
  // With no wager there is no line about one, not even an empty one.
  expect(draftForfeitWords({ ...draft, wager: 0 }, forfeit([{ playerId: YOU, reason: "left" }], BEA.playerId))).toEqual(["You left the draft.", "Bea won."]);
});

test("a draft both players forfeited says nobody won and each got their own wager back", () => {
  const both = forfeit([{ playerId: YOU, reason: "missedPick" }, { playerId: BEA.playerId, reason: "missedPick" }], null);
  expect(draftForfeitWords(draft, both)).toEqual([
    "You did not pick in time.",
    "Bea did not pick in time.",
    "Nobody won.",
    "You both got your 10 energy back.",
  ]);
});

test("a forfeit that is not saved yet does not say the wagers were paid", () => {
  const unsaved = forfeit([{ playerId: BEA.playerId, reason: "missedPick" }], YOU, false);
  expect(draftForfeitWords(draft, unsaved)).toEqual([
    "Bea did not pick in time.",
    "You won.",
    "The server is settling the wagers now.",
  ]);
});

test("whose turn it is is said by player", () => {
  expect(turnWords(true, "Your Alder 1", "Bea")).toBe("It is your turn: Your Alder 1 is to move.");
  expect(turnWords(false, "Bea's Birch 2", "Bea")).toBe(
    "It is Bea's turn: Bea's Birch 2 is to move. You can move again when it is one of your creatures' turn.",
  );
});

test("a turn's time says the seconds allowed, when it ends, what is left, and that a turn out of time is skipped", () => {
  expect(turnTimeWords(NOW + 12 * SECOND, 30, NOW)).toBe(
    "Each turn has 30 seconds. This turn ends at 14:03:12. 12 seconds left. A turn that runs out of time is skipped.",
  );
  expect(turnTimeWords(NOW - SECOND, 20, NOW)).toBe(
    "Each turn has 20 seconds. This turn ends at 14:02:59. The time is up, so the server skips this turn. A turn that runs out of time is skipped.",
  );
});

test("the timed-out turns in a row are each player's own count against the server's number that forfeits", () => {
  expect(timedOutWords({ A: 2, B: 0 }, "A", 3, "Bea")).toBe(
    "Turns in a row that ran out of time: you 2 of 3, Bea 0 of 3. A player who lets 3 turns in a row run out forfeits the match. One real move sets the count back to zero.",
  );
  expect(timedOutWords({ A: 2, B: 1 }, "B", 4, "Bea")).toContain("you 1 of 4, Bea 2 of 4. A player who lets 4 turns");
});

const match = { opponent: BEA, wager: 10, timedOutTurnsToForfeit: 3 };
const ended = (details: Partial<MatchResult>): MatchResult => ({
  how: "played",
  winnerId: YOU,
  loserId: BEA.playerId,
  forfeitedBy: [],
  endedAt: NOW,
  youWon: true,
  ...details,
});

test("a match played to the end says what happened to the wagers, and leaves who won to its title", () => {
  expect(matchResultWords(match, ended({}))).toEqual([
    "You took both wagers: 10 energy each.",
  ]);
  expect(matchResultWords(match, ended({ winnerId: BEA.playerId, loserId: YOU, youWon: false }))).toEqual([
    "Bea took both wagers: 10 energy each.",
  ]);
  expect(matchResultWords({ ...match, wager: 0 }, ended({}))).toEqual([]);
  expect(matchResultWords({ ...match, wager: 0 }, ended({ winnerId: null, loserId: null, youWon: null }))).toEqual(["Nobody won."]);
});

test("a forfeited match says who forfeited and how: gave up, timed out, or could not field a team", () => {
  const lost = (reason: MatchResult["forfeitedBy"][number]["reason"]) =>
    matchResultWords(match, ended({ how: "forfeited", winnerId: BEA.playerId, loserId: YOU, youWon: false, forfeitedBy: [{ playerId: YOU, reason }] }));
  expect(lost("gaveUp")).toEqual(["You gave up.", "Bea won.", "Bea took both wagers: 10 energy each."]);
  expect(lost("timedOut")[0]).toBe("You let 3 turns in a row run out of time.");
  expect(lost("cannotField")[0]).toBe("You could not field a full team when the match was to start.");

  const won = matchResultWords(match, ended({ how: "forfeited", forfeitedBy: [{ playerId: BEA.playerId, reason: "timedOut" }] }));
  expect(won.slice(0, 2)).toEqual(["Bea let 3 turns in a row run out of time.", "You won."]);
});

test("the number of timed-out turns in a result is the server's", () => {
  const result = ended({ how: "forfeited", forfeitedBy: [{ playerId: BEA.playerId, reason: "timedOut" }] });
  expect(matchResultWords({ ...match, timedOutTurnsToForfeit: 5 }, result)[0]).toBe("Bea let 5 turns in a row run out of time.");
});

test("a match both players forfeited says nobody won and each got their own wager back", () => {
  const both = ended({
    how: "forfeited",
    winnerId: null,
    loserId: null,
    youWon: null,
    forfeitedBy: [{ playerId: YOU, reason: "cannotField" }, { playerId: BEA.playerId, reason: "cannotField" }],
  });
  expect(matchResultWords(match, both)).toEqual([
    "You could not field a full team when the match was to start.",
    "Bea could not field a full team when the match was to start.",
    "Nobody won.",
    "You both got your 10 energy back.",
  ]);
});

const mine = { player: { playerId: YOU, displayName: "Ada" }, yours: true };
const theirs = { player: { playerId: YOU, displayName: "Ada" }, yours: false };
const contest = (details: Partial<RecordContest> = {}): RecordContest => ({
  draftId: "draft-1" as RecordContest["draftId"],
  matchId: "match-1" as RecordContest["matchId"],
  opponent: BEA,
  result: "win",
  how: "played",
  forfeitedBy: [],
  size: 3,
  wager: 10,
  endedAt: NOW,
  ...details,
});
const WHEN = "It ended on 15 January 2027 at 14:03.";

test("a record's totals and rows are the server's counts", () => {
  expect(totalWords({ ...mine, total: { wins: 8, losses: 1 } })).toBe("You have 8 wins and 1 loss in all.");
  expect(totalWords({ ...theirs, total: { wins: 1, losses: 0 } })).toBe("Ada has 1 win and 0 losses in all.");
  expect(againstWords({ ...BEA, wins: 2, losses: 3 })).toBe("Against Bea: 2 wins and 3 losses.");
});

test("a contest played to the end is told from the side of the player whose record it is", () => {
  expect(contestWords(contest(), mine)).toBe(`You won against Bea: 3v3, wager 10 energy each. It was played to the end. ${WHEN}`);
  expect(contestWords(contest({ result: "loss", size: 1, wager: 0 }), theirs)).toBe(
    `Ada lost to Bea: 1v1, wager 0 energy each. It was played to the end. ${WHEN}`,
  );
});

test("a forfeited contest says who forfeited and how, for every reason", () => {
  const byBea = (how: RecordContest["how"], reason: RecordContest["forfeitedBy"][number]["reason"]) =>
    contestWords(contest({ how, forfeitedBy: [{ playerId: BEA.playerId, reason }] }), mine);
  const start = "You won against Bea: 3v3, wager 10 energy each.";
  expect(byBea("matchForfeited", "gaveUp")).toBe(`${start} Bea gave up. ${WHEN}`);
  expect(byBea("matchForfeited", "timedOut")).toBe(`${start} Bea let too many turns in a row run out of time. ${WHEN}`);
  expect(byBea("matchForfeited", "cannotField")).toBe(`${start} Bea could not field a full team when the match was to start. ${WHEN}`);
  expect(byBea("draftForfeited", "missedPick")).toBe(`${start} Bea did not pick in time in the draft. ${WHEN}`);
  expect(byBea("draftForfeited", "left")).toBe(`${start} Bea left the draft. ${WHEN}`);
  expect(byBea("draftForfeited", "cannotField")).toBe(`${start} Bea could no longer bring a full team in the draft. ${WHEN}`);

  const byYou = contest({ result: "loss", how: "matchForfeited", forfeitedBy: [{ playerId: YOU, reason: "gaveUp" }] });
  expect(contestWords(byYou, mine)).toBe(`You lost to Bea: 3v3, wager 10 energy each. You gave up. ${WHEN}`);
  expect(contestWords(byYou, theirs)).toBe(`Ada lost to Bea: 3v3, wager 10 energy each. Ada gave up. ${WHEN}`);
});

test("a contest both players forfeited counts as the server says: a loss for each, or for neither", () => {
  const both: Partial<RecordContest> = {
    how: "draftForfeited",
    forfeitedBy: [{ playerId: YOU, reason: "missedPick" }, { playerId: BEA.playerId, reason: "missedPick" }],
  };
  expect(contestWords(contest({ ...both, result: "loss" }), mine)).toBe(
    `You and Bea both forfeited, so it counts as a loss for each: 3v3, wager 10 energy each. You did not pick in time in the draft. Bea did not pick in time in the draft. ${WHEN}`,
  );
  expect(contestWords(contest({ ...both, result: "none" }), mine)).toContain("You and Bea both forfeited, so it counts for neither: 3v3");
});

test("a contest that ended while the player was away says who won, who forfeited and how, and what happened to the wagers", () => {
  expect(endedContestWords(contest())).toEqual(["You won.", "You took both wagers: 10 energy each."]);
  const left = contest({ result: "loss", how: "draftForfeited", forfeitedBy: [{ playerId: YOU, reason: "left" }], wager: 0 });
  expect(endedContestWords(left)).toEqual(["Bea won.", "You left the draft."]);
  const both = contest({ result: "loss", how: "draftForfeited", forfeitedBy: [{ playerId: YOU, reason: "missedPick" }, { playerId: BEA.playerId, reason: "missedPick" }] });
  expect(endedContestWords(both)).toEqual([
    "Nobody won.",
    "You did not pick in time in the draft.",
    "Bea did not pick in time in the draft.",
    "You both got your 10 energy back.",
  ]);
});
