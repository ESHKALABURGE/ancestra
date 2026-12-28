import { describe, expect, test } from "vitest";
import { seededRandom } from "../random";
import {
  cancelPassed,
  cancelVoteRefusal,
  cancelVotesNeeded,
  championOf,
  coinFlipsNeeded,
  concedeRefusal,
  creaturesLost,
  finalistsOf,
  finalStandingsOf,
  finalWinsNeeded,
  fixtureStartRefusal,
  flipCoins,
  groupPairings,
  groupResultsOf,
  groupStageComplete,
  hasGroupStage,
  joinRefusal,
  leaveRefusal,
  nextStep,
  openRefusal,
  standingsOf,
  startRefusal,
  takeBackVoteRefusal,
  type FixtureNow,
  type FixtureStatus,
  type GroupResult,
  type TournamentNow,
  type TournamentSettings,
  type TournamentState,
} from "./tournament";

// The numbers of the design (docs/design/pvp.md section 3.1).
const SETTINGS: TournamentSettings = { fewestEntrants: 2, mostEntrants: 4, pointsForWin: 1, finalMatches: 1 };
const BEST_OF_THREE: TournamentSettings = { ...SETTINGS, finalMatches: 3 };
const SIZES = [1, 2, 3];
const NO_FLIPS = new Map<string, number>();

const FOUR = ["tala", "luis", "mira", "noel"];
const THREE = ["tala", "luis", "mira"];
const TWO = ["tala", "luis"];

/** A tournament of 3v3 matches that Tala opened. */
const tournament = (state: TournamentState, entrantIds: string[] = FOUR): TournamentNow => ({ state, openedById: "tala", size: 3, entrantIds });

/**
 * A finished group match that `winner` won. `winnerLost` is how many creatures the winner lost on the way;
 * the loser lost all three.
 */
const won = (winner: string, loser: string, winnerLost = 0): GroupResult => ({ players: [winner, loser], winnerId: winner, lost: [winnerLost, 3] });
/** A group match both players forfeited at the same moment: nobody won, and each counts as losing every creature. */
const nobodyWon = (one: string, two: string): GroupResult => ({ players: [one, two], winnerId: null, lost: [3, 3] });

const places = (standings: ReturnType<typeof standingsOf>) => standings.map((row) => [row.position, row.playerId, row.tieBreak]);

describe("opening, joining, leaving and starting (3.2)", () => {
  test("any player with enough creatures opens one, at a size the game has, unless one is already open or running", () => {
    expect(openRefusal(null, 3, SIZES, 3)).toBeNull();
    expect(openRefusal(null, 1, SIZES, 1)).toBeNull();
    expect(openRefusal("open", 3, SIZES, 3)).toBe("oneIsOpen");
    expect(openRefusal("running", 3, SIZES, 3)).toBe("oneIsRunning");
    expect(openRefusal(null, 4, SIZES, 9)).toBe("noSuchSize");
    expect(openRefusal(null, 0, SIZES, 9)).toBe("noSuchSize");
    expect(openRefusal(null, 3, SIZES, 2)).toBe("tooFewCreatures");
    // A tournament that is over does not stand in the way of a new one.
    expect(openRefusal("finished", 3, SIZES, 3)).toBeNull();
    expect(openRefusal("cancelled", 3, SIZES, 3)).toBeNull();
  });

  test("a player joins while it is open, if it has room and they own enough creatures for its size", () => {
    expect(joinRefusal(tournament("open", ["tala"]), "luis", 3, SETTINGS)).toBeNull();
    expect(joinRefusal(tournament("open", THREE), "noel", 3, SETTINGS)).toBeNull();
    expect(joinRefusal(tournament("open", THREE), "luis", 3, SETTINGS)).toBe("alreadyIn");
    expect(joinRefusal(tournament("open", FOUR), "ines", 3, SETTINGS)).toBe("full");
    expect(joinRefusal(tournament("open", ["tala"]), "luis", 2, SETTINGS)).toBe("tooFewCreatures");
    expect(joinRefusal(tournament("running", THREE), "noel", 3, SETTINGS)).toBe("started");
    expect(joinRefusal(tournament("finished", THREE), "noel", 3, SETTINGS)).toBe("finished");
    expect(joinRefusal(tournament("cancelled", THREE), "noel", 3, SETTINGS)).toBe("cancelled");
  });

  test("a player leaves while it is open, but not the player who opened it", () => {
    expect(leaveRefusal(tournament("open", THREE), "luis")).toBeNull();
    expect(leaveRefusal(tournament("open", THREE), "noel")).toBe("notIn");
    expect(leaveRefusal(tournament("open", THREE), "tala")).toBe("openedIt");
    expect(leaveRefusal(tournament("running", THREE), "luis")).toBe("started");
    expect(leaveRefusal(tournament("finished", THREE), "luis")).toBe("finished");
    expect(leaveRefusal(tournament("cancelled", THREE), "luis")).toBe("cancelled");
  });

  test("only the player who opened it starts it, once at least one other player has joined", () => {
    expect(startRefusal(tournament("open", TWO), "tala", SETTINGS)).toBeNull();
    expect(startRefusal(tournament("open", FOUR), "tala", SETTINGS)).toBeNull();
    expect(startRefusal(tournament("open", TWO), "luis", SETTINGS)).toBe("notTheOpener");
    expect(startRefusal(tournament("open", ["tala"]), "tala", SETTINGS)).toBe("tooFewEntrants");
    expect(startRefusal(tournament("running", TWO), "tala", SETTINGS)).toBe("started");
    expect(startRefusal(tournament("finished", TWO), "tala", SETTINGS)).toBe("finished");
    expect(startRefusal(tournament("cancelled", TWO), "tala", SETTINGS)).toBe("cancelled");
  });
});

describe("cancelling (3.2)", () => {
  test("more than half of the entrants must agree, and with two entrants either one can cancel", () => {
    expect([1, 2, 3, 4].map(cancelVotesNeeded)).toEqual([1, 1, 2, 3]);

    // Two entrants: either one.
    expect(cancelPassed(2, 0)).toBe(false);
    expect(cancelPassed(2, 1)).toBe(true);
    // Three entrants: one is not more than half, two are.
    expect(cancelPassed(3, 1)).toBe(false);
    expect(cancelPassed(3, 2)).toBe(true);
    // Four entrants: two are exactly half, which is not more than half. Three are.
    expect(cancelPassed(4, 2)).toBe(false);
    expect(cancelPassed(4, 3)).toBe(true);
    expect(cancelPassed(4, 4)).toBe(true);
    // Open, and nobody has joined yet: the player who opened it cancels it alone.
    expect(cancelPassed(1, 1)).toBe(true);
    expect(() => cancelVotesNeeded(0)).toThrow();
  });

  test("only an entrant votes, once, while it is open or running, and only a vote that was given is taken back", () => {
    for (const state of ["open", "running"] as const) {
      expect(cancelVoteRefusal(tournament(state, THREE), [], "luis")).toBeNull();
      expect(cancelVoteRefusal(tournament(state, THREE), ["luis"], "luis")).toBe("alreadyVoted");
      expect(cancelVoteRefusal(tournament(state, THREE), ["luis"], "mira")).toBeNull();
      expect(cancelVoteRefusal(tournament(state, THREE), [], "noel")).toBe("notIn");
      expect(takeBackVoteRefusal(tournament(state, THREE), ["luis"], "luis")).toBeNull();
      expect(takeBackVoteRefusal(tournament(state, THREE), ["luis"], "mira")).toBe("notVoted");
      expect(takeBackVoteRefusal(tournament(state, THREE), ["luis"], "noel")).toBe("notIn");
    }
    for (const state of ["finished", "cancelled"] as const) {
      expect(cancelVoteRefusal(tournament(state, THREE), [], "luis")).toBe(state);
      expect(takeBackVoteRefusal(tournament(state, THREE), ["luis"], "luis")).toBe(state);
    }
  });
});

describe("the matches (3.1, 3.3)", () => {
  test("four entrants play six group matches: everyone plays everyone once", () => {
    const pairings = groupPairings(FOUR, SETTINGS);
    expect(pairings).toEqual([
      // In rounds, so the two matches of each line can be played at the same time.
      ["tala", "luis"], ["mira", "noel"],
      ["tala", "mira"], ["luis", "noel"],
      ["tala", "noel"], ["luis", "mira"],
    ]);
    for (const player of FOUR) expect(pairings.filter((pair) => pair.includes(player))).toHaveLength(3);
    expect(hasGroupStage(4)).toBe(true);
  });

  test("three entrants play three group matches", () => {
    expect(groupPairings(THREE, SETTINGS)).toEqual([
      ["tala", "luis"],
      ["tala", "mira"],
      ["luis", "mira"],
    ]);
    expect(hasGroupStage(3)).toBe(true);
  });

  test("two entrants have no group stage: there is only the final", () => {
    expect(groupPairings(TWO, SETTINGS)).toEqual([]);
    expect(hasGroupStage(2)).toBe(false);
    expect(nextStep(TWO, [], NO_FLIPS, SETTINGS)).toEqual({ step: "addFinal", players: ["tala", "luis"] });
  });

  test("a tournament has two to four entrants, each of them once", () => {
    expect(() => groupPairings(["tala"], SETTINGS)).toThrow("2 to 4 players");
    expect(() => groupPairings([...FOUR, "ines"], SETTINGS)).toThrow("2 to 4 players");
    expect(() => groupPairings(["tala", "tala", "luis"], SETTINGS)).toThrow("once");
  });

  test("either of a match's two players starts it or concedes it, while the tournament runs and the match has not been started", () => {
    const players = ["tala", "luis"] as const;
    const fixture = (status: FixtureStatus) => ({ players, status });
    for (const refusalOf of [fixtureStartRefusal, concedeRefusal]) {
      expect(refusalOf(tournament("running"), fixture("notStarted"), "tala")).toBeNull();
      expect(refusalOf(tournament("running"), fixture("notStarted"), "luis")).toBeNull();
      expect(refusalOf(tournament("running"), fixture("notStarted"), "mira")).toBe("notYourMatch");
      expect(refusalOf(tournament("running"), null, "tala")).toBe("noSuchMatch");
      expect(refusalOf(tournament("running"), fixture("drafting"), "tala")).toBe("matchStarted");
      expect(refusalOf(tournament("running"), fixture("playing"), "tala")).toBe("matchStarted");
      expect(refusalOf(tournament("running"), fixture("finished"), "tala")).toBe("matchOver");
      expect(refusalOf(tournament("running"), fixture("conceded"), "tala")).toBe("matchOver");
      expect(refusalOf(tournament("open"), fixture("notStarted"), "tala")).toBe("notStarted");
      expect(refusalOf(tournament("finished"), fixture("finished"), "tala")).toBe("finished");
      expect(refusalOf(tournament("cancelled"), fixture("notStarted"), "tala")).toBe("cancelled");
    }
  });
});

describe("creatures lost in one match, for the knockout difference (3.4)", () => {
  test("a match played to the end counts the creatures that were knocked out on each side", () => {
    expect(creaturesLost(3, [1, 3], [false, false])).toEqual([1, 3]);
    expect(creaturesLost(1, [0, 1], [false, false])).toEqual([0, 1]);
  });

  test("a forfeit counts as losing every creature, whatever the battle says, and the other player's losses stand", () => {
    // Player two gave up a 3v3 having lost one creature and knocked out two.
    expect(creaturesLost(3, [2, 1], [false, true])).toEqual([2, 3]);
    // A forfeit in the draft, or a conceded match: there was no battle.
    expect(creaturesLost(3, null, [true, false])).toEqual([3, 0]);
    expect(creaturesLost(2, null, [false, true])).toEqual([0, 2]);
  });

  test("when both forfeit at once, both count as losing every creature", () => {
    expect(creaturesLost(3, null, [true, true])).toEqual([3, 3]);
  });

  test("a count that cannot be is refused out loud", () => {
    expect(() => creaturesLost(3, [4, 0], [false, false])).toThrow();
    expect(() => creaturesLost(3, [-1, 0], [false, false])).toThrow();
    expect(() => creaturesLost(0, null, [true, false])).toThrow();
  });
});

describe("standings and ties (3.4)", () => {
  test("before a match is played everyone is level at the top, with nothing to set them apart", () => {
    const standings = standingsOf(FOUR, [], NO_FLIPS, SETTINGS);
    expect(places(standings)).toEqual([
      [1, "tala", "stillTied"],
      [1, "luis", "stillTied"],
      [1, "mira", "stillTied"],
      [1, "noel", "stillTied"],
    ]);
    expect(standings[0]).toEqual({
      playerId: "tala",
      position: 1,
      played: 0,
      wins: 0,
      losses: 0,
      points: 0,
      knockedOut: 0,
      lost: 0,
      knockoutDifference: 0,
      tiedWith: ["luis", "mira", "noel"],
      tieBreak: "stillTied",
      coinFlip: null,
    });
  });

  test("players are ranked by points, and a win is one point", () => {
    // Tala beats everyone, Luis beats Mira and Noel, Mira beats Noel.
    const results = [won("tala", "luis"), won("tala", "mira"), won("tala", "noel"), won("luis", "mira"), won("luis", "noel"), won("mira", "noel")];
    const standings = standingsOf(FOUR, results, NO_FLIPS, SETTINGS);
    expect(places(standings)).toEqual([
      [1, "tala", null],
      [2, "luis", null],
      [3, "mira", null],
      [4, "noel", null],
    ]);
    expect(standings.map((row) => [row.played, row.wins, row.losses, row.points])).toEqual([
      [3, 3, 0, 3],
      [3, 2, 1, 2],
      [3, 1, 2, 1],
      [3, 0, 3, 0],
    ]);
    expect(standings.every((row) => row.tiedWith.length === 0 && row.coinFlip === null)).toBe(true);
    // The order the results come in does not matter, and nor does the order the players joined in.
    expect(places(standingsOf([...FOUR].reverse(), [...results].reverse(), NO_FLIPS, SETTINGS))).toEqual(places(standings));
  });

  test("a win is worth whatever the setting says", () => {
    const standings = standingsOf(THREE, [won("tala", "luis")], NO_FLIPS, { ...SETTINGS, pointsForWin: 3 });
    expect(standings[0]).toMatchObject({ playerId: "tala", points: 3 });
  });

  test("step 1: exactly two players level are set apart by the match between them, whatever their knockout difference", () => {
    // Tala and Luis have two wins each, and Luis beat Tala. Mira and Noel have one each, and Mira beat Noel.
    const pairs = [
      won("luis", "tala", 2),
      won("tala", "mira"),
      won("tala", "noel"),
      won("luis", "mira", 2),
      won("noel", "luis"),
      won("mira", "noel", 2),
    ];
    const paired = standingsOf(FOUR, pairs, NO_FLIPS, SETTINGS);
    expect(paired.map((row) => row.points)).toEqual([2, 2, 1, 1]);
    expect(places(paired)).toEqual([
      [1, "luis", "headToHead"],
      [2, "tala", "headToHead"],
      [3, "mira", "headToHead"],
      [4, "noel", "headToHead"],
    ]);
    const by = Object.fromEntries(paired.map((row) => [row.playerId, row]));
    // The head to head went against the knockout difference both times.
    expect(by.tala.knockoutDifference).toBeGreaterThan(by.luis.knockoutDifference);
    expect(by.noel.knockoutDifference).toBeGreaterThan(by.mira.knockoutDifference);
    expect(by.luis.tiedWith).toEqual(["tala"]);
    expect(by.mira.tiedWith).toEqual(["noel"]);
  });

  test("step 1 is skipped while the two have not played each other yet, and when nobody won their match", () => {
    // Tala and Luis have one win each and have not met. Tala lost no creature, Luis lost one.
    const notMet = standingsOf(FOUR, [won("tala", "mira"), won("luis", "noel", 1)], NO_FLIPS, SETTINGS);
    expect(places(notMet).slice(0, 2)).toEqual([
      [1, "tala", "knockoutDifference"],
      [2, "luis", "knockoutDifference"],
    ]);

    // Three entrants. Tala and Luis both forfeited their match at once, and each beat Mira: level on one point.
    const results = [nobodyWon("tala", "luis"), won("luis", "mira", 1), won("tala", "mira", 2)];
    const standings = standingsOf(THREE, results, NO_FLIPS, SETTINGS);
    expect(places(standings)).toEqual([
      [1, "luis", "knockoutDifference"],
      [2, "tala", "knockoutDifference"],
      [3, "mira", null],
    ]);
  });

  test("step 2: three players level are set apart by knockout difference, and the matches between them are NOT looked at", () => {
    // Each of the three won one and lost one, in a ring: Tala beat Luis, Luis beat Mira, Mira beat Tala.
    // Tala won without losing a creature, and knocked one out when she lost: +3 and -2. Luis lost outright and
    // won losing one: -3 and +2. Mira knocked one out when she lost and won losing one: -2 and +2.
    const results: GroupResult[] = [
      { players: ["tala", "luis"], winnerId: "tala", lost: [0, 3] },
      { players: ["luis", "mira"], winnerId: "luis", lost: [1, 3] },
      { players: ["mira", "tala"], winnerId: "mira", lost: [1, 3] },
    ];
    const standings = standingsOf(THREE, results, NO_FLIPS, SETTINGS);
    expect(standings.map((row) => [row.playerId, row.points, row.knockedOut, row.lost, row.knockoutDifference])).toEqual([
      ["tala", 1, 4, 3, 1],
      ["mira", 1, 4, 4, 0],
      ["luis", 1, 3, 4, -1],
    ]);
    expect(places(standings)).toEqual([
      [1, "tala", "knockoutDifference"],
      [2, "mira", "knockoutDifference"],
      [3, "luis", "knockoutDifference"],
    ]);
    // Head to head would have put Mira above Tala, whom she beat, and Luis above Mira. It does not apply to three.
    expect(standings[0].tiedWith).toEqual(["luis", "mira"]);
    expect(coinFlipsNeeded(standings)).toEqual([]);
  });

  test("step 2 counts only what it is given: the group stage", () => {
    // `groupResultsOf` hands the standings the group matches only, so a final never changes a knockout difference.
    const fixtures: FixtureNow[] = [
      { stage: "group", players: ["tala", "luis"], result: { winnerId: "tala", lost: [0, 3] } },
      { stage: "group", players: ["tala", "mira"], result: null },
      { stage: "final", players: ["tala", "luis"], result: { winnerId: "luis", lost: [3, 0] } },
    ];
    expect(groupResultsOf(fixtures)).toEqual([{ players: ["tala", "luis"], winnerId: "tala", lost: [0, 3] }]);
  });

  test("a forfeit in the knockout difference: the player who forfeited lost every creature", () => {
    // Tala beat Luis in a played match, losing one. Mira conceded to Tala. Luis forfeited to Mira in the draft.
    const results: GroupResult[] = [
      { players: ["tala", "luis"], winnerId: "tala", lost: creaturesLost(3, [1, 3], [false, false]) },
      { players: ["tala", "mira"], winnerId: "tala", lost: creaturesLost(3, null, [false, true]) },
      { players: ["luis", "mira"], winnerId: "mira", lost: creaturesLost(3, null, [true, false]) },
    ];
    const by = Object.fromEntries(standingsOf(THREE, results, NO_FLIPS, SETTINGS).map((row) => [row.playerId, row]));
    expect(by.tala).toMatchObject({ points: 2, knockedOut: 6, lost: 1, knockoutDifference: 5 });
    expect(by.mira).toMatchObject({ points: 1, knockedOut: 3, lost: 3, knockoutDifference: 0 });
    expect(by.luis).toMatchObject({ points: 0, knockedOut: 1, lost: 6, knockoutDifference: -5 });
  });

  test("a group match nobody won gives neither a point, counts as played and not won, and is not played again", () => {
    const results = [nobodyWon("tala", "luis"), won("tala", "mira"), won("mira", "luis")];
    const by = Object.fromEntries(standingsOf(THREE, results, NO_FLIPS, SETTINGS).map((row) => [row.playerId, row]));
    expect(by.tala).toMatchObject({ played: 2, wins: 1, losses: 1, points: 1, knockoutDifference: 3 });
    expect(by.luis).toMatchObject({ played: 2, wins: 0, losses: 2, points: 0, knockoutDifference: -3 });
    // All three group matches are over, so the tournament moves on to the final without another match.
    const fixtures: FixtureNow[] = results.map(({ players, winnerId, lost }) => ({ stage: "group", players, result: { winnerId, lost } }));
    expect(groupStageComplete(fixtures)).toBe(true);
    expect(nextStep(THREE, fixtures, NO_FLIPS, SETTINGS).step).toBe("addFinal");
  });

  test("step 3: players level on points and on knockout difference wait for the coin, and share a position until it is flipped", () => {
    // A ring of clean wins: one point and a knockout difference of nothing each.
    const ring = [won("tala", "luis"), won("luis", "mira"), won("mira", "tala")];
    const waiting = standingsOf(THREE, ring, NO_FLIPS, SETTINGS);
    expect(places(waiting)).toEqual([
      [1, "tala", "stillTied"],
      [1, "luis", "stillTied"],
      [1, "mira", "stillTied"],
    ]);
    expect(coinFlipsNeeded(waiting)).toEqual([["tala", "luis", "mira"]]);
    // Nobody is in the final while the tie that decides it stands.
    expect(finalistsOf(waiting)).toBeNull();
  });

  test("step 3: the saved coin flip settles it, the higher number first, and the same numbers always give the same order", () => {
    const ring = [won("tala", "luis"), won("luis", "mira"), won("mira", "tala")];
    const flips = new Map([
      ["tala", 0.25],
      ["luis", 0.75],
      ["mira", 0.5],
    ]);
    const standings = standingsOf(THREE, ring, flips, SETTINGS);
    expect(places(standings)).toEqual([
      [1, "luis", "coinFlip"],
      [2, "mira", "coinFlip"],
      [3, "tala", "coinFlip"],
    ]);
    expect(standings.map((row) => row.coinFlip)).toEqual([0.75, 0.5, 0.25]);
    expect(coinFlipsNeeded(standings)).toEqual([]);
    expect(finalistsOf(standings)).toEqual(["luis", "mira"]);
    // Read again, and with the entrants and results in another order: nothing changes.
    expect(standingsOf(THREE, ring, flips, SETTINGS)).toEqual(standings);
    expect(places(standingsOf([...THREE].reverse(), [...ring].reverse(), flips, SETTINGS))).toEqual(places(standings));
  });

  test("the ladder is walked in order: with three level, knockout difference first, then the coin for two it leaves level, never their own match", () => {
    // Tala, Luis and Mira each beat Noel and beat one another in a ring: two points each.
    // Tala's ring win cost her two creatures and Luis's cost him one, which leaves Luis and Mira level on
    // knockout difference too (+4 each) and Tala behind them (+1).
    const results = [won("tala", "noel"), won("luis", "noel"), won("mira", "noel"), won("tala", "luis", 2), won("luis", "mira", 1), won("mira", "tala")];
    const flips = new Map([
      ["luis", 0.1],
      ["mira", 0.9],
    ]);
    const before = standingsOf(FOUR, results, NO_FLIPS, SETTINGS);
    expect(places(before)).toEqual([
      [1, "luis", "stillTied"],
      [1, "mira", "stillTied"],
      [3, "tala", "knockoutDifference"],
      [4, "noel", null],
    ]);
    expect(coinFlipsNeeded(before)).toEqual([["luis", "mira"]]);
    // The top two are known even while their order is not: the final is between them either way.
    expect(finalistsOf(before)).toEqual(["luis", "mira"]);

    // Luis beat Mira, but that match does not settle it: three were level, so step 1 does not apply.
    expect(places(standingsOf(FOUR, results, flips, SETTINGS))).toEqual([
      [1, "mira", "coinFlip"],
      [2, "luis", "coinFlip"],
      [3, "tala", "knockoutDifference"],
      [4, "noel", null],
    ]);
  });

  test("a coin flip is used only where the tie needs it", () => {
    // Everyone has a saved number, but the table is settled on points alone.
    const flips = new Map(FOUR.map((player, index) => [player, index / 10]));
    const results = [won("tala", "luis"), won("tala", "mira"), won("tala", "noel"), won("luis", "mira"), won("luis", "noel"), won("mira", "noel")];
    const standings = standingsOf(FOUR, results, flips, SETTINGS);
    expect(places(standings).map((place) => place[1])).toEqual(FOUR);
    expect(standings.every((row) => row.coinFlip === null && row.tieBreak === null)).toBe(true);
  });

  test("two separate ties each get their own coin flip", () => {
    // Tala and Luis have not met and are level on two wins; Mira and Noel have not met and are level on none.
    const results = [won("tala", "mira"), won("tala", "noel"), won("luis", "mira"), won("luis", "noel")];
    const standings = standingsOf(FOUR, results, NO_FLIPS, SETTINGS);
    expect(coinFlipsNeeded(standings)).toEqual([
      ["tala", "luis"],
      ["mira", "noel"],
    ]);
  });

  test("the coin gives each player of a tie a different number, and the same dice give the same numbers", () => {
    const ties = [
      ["tala", "luis"],
      ["mira", "noel", "ines"],
    ];
    const flips = flipCoins(ties, seededRandom(65));
    expect(flips.map((flip) => flip.playerId)).toEqual(["tala", "luis", "mira", "noel", "ines"]);
    expect(new Set(flips.map((flip) => flip.number)).size).toBe(5);
    expect(flipCoins(ties, seededRandom(65))).toEqual(flips);

    // Dice that land the same way twice are thrown again, so a tie never stays standing.
    const stuck = [0.5, 0.5, 0.5, 0.2];
    const drawn = flipCoins([["tala", "luis"]], () => stuck.shift()!);
    expect(drawn).toEqual([
      { playerId: "tala", number: 0.5 },
      { playerId: "luis", number: 0.2 },
    ]);
    expect(() => flipCoins([["tala", "luis"]], () => 0.5)).toThrow();
  });

  test("with two entrants nobody is ranked before the final: both are level at the top", () => {
    const standings = standingsOf(TWO, [], NO_FLIPS, SETTINGS);
    expect(places(standings)).toEqual([
      [1, "tala", null],
      [1, "luis", null],
    ]);
    expect(finalistsOf(standings)).toEqual(["tala", "luis"]);
    expect(() => standingsOf(TWO, [won("tala", "luis")], NO_FLIPS, SETTINGS)).toThrow("no group stage");
  });

  test("results that cannot be are refused out loud", () => {
    expect(() => standingsOf(THREE, [won("tala", "noel")], NO_FLIPS, SETTINGS)).toThrow("two of its entrants");
    expect(() => standingsOf(THREE, [won("tala", "luis"), won("luis", "tala")], NO_FLIPS, SETTINGS)).toThrow("once");
    expect(() => standingsOf(THREE, [{ players: ["tala", "luis"], winnerId: "mira", lost: [0, 3] }], NO_FLIPS, SETTINGS)).toThrow("one of its two players");
    expect(() => standingsOf(THREE, [], NO_FLIPS, { ...SETTINGS, finalMatches: 2 })).toThrow("odd");
    expect(() => standingsOf(THREE, [], NO_FLIPS, { ...SETTINGS, fewestEntrants: 1 })).toThrow("at least 2");
  });
});

describe("the final and the champion (3.1, 3.5)", () => {
  const GROUP = [won("tala", "luis"), won("tala", "mira"), won("tala", "noel"), won("luis", "mira"), won("luis", "noel"), won("mira", "noel")];
  const groupFixtures: FixtureNow[] = GROUP.map(({ players, winnerId, lost }) => ({ stage: "group", players, result: { winnerId, lost } }));
  const final = (winnerId: string | null | undefined): FixtureNow => ({
    stage: "final",
    players: ["tala", "luis"],
    result: winnerId === undefined ? null : { winnerId, lost: winnerId === null ? [3, 3] : [0, 3] },
  });

  test("the final is between the top two, and is due only once every group match is over", () => {
    const oneLeft = groupFixtures.map((fixture, index): FixtureNow => (index === 5 ? { ...fixture, result: null } : fixture));
    expect(groupStageComplete(oneLeft)).toBe(false);
    expect(nextStep(FOUR, oneLeft, NO_FLIPS, SETTINGS)).toEqual({ step: "wait" });

    expect(groupStageComplete(groupFixtures)).toBe(true);
    expect(finalistsOf(standingsOf(FOUR, GROUP, NO_FLIPS, SETTINGS))).toEqual(["tala", "luis"]);
    expect(nextStep(FOUR, groupFixtures, NO_FLIPS, SETTINGS)).toEqual({ step: "addFinal", players: ["tala", "luis"] });
  });

  test("a tie at the end of the group stage is flipped for before the final is added", () => {
    const ring: FixtureNow[] = [won("tala", "luis"), won("luis", "mira"), won("mira", "tala")].map(({ players, winnerId, lost }) => ({
      stage: "group",
      players,
      result: { winnerId, lost },
    }));
    expect(nextStep(THREE, ring, NO_FLIPS, SETTINGS)).toEqual({ step: "flipCoins", ties: [["tala", "luis", "mira"]] });
    const flips = new Map(flipCoins([["tala", "luis", "mira"]], seededRandom(3)).map((flip) => [flip.playerId, flip.number]));
    const next = nextStep(THREE, ring, flips, SETTINGS);
    expect(next.step).toBe("addFinal");
    expect(next).toEqual({ step: "addFinal", players: finalistsOf(standingsOf(THREE, groupResultsOf(ring), flips, SETTINGS)) });
  });

  test("while the final is being played there is nothing to do, and its winner is the champion", () => {
    expect(nextStep(FOUR, [...groupFixtures, final(undefined)], NO_FLIPS, SETTINGS)).toEqual({ step: "wait" });

    // Luis was second in the group and wins the final: he is the champion and Tala is second.
    const finished = nextStep(FOUR, [...groupFixtures, final("luis")], NO_FLIPS, SETTINGS);
    expect(finished.step).toBe("finish");
    if (finished.step !== "finish") throw new Error("The tournament should be finished.");
    expect(finished.championId).toBe("luis");
    expect(finished.standings.map((row) => [row.position, row.playerId, row.points])).toEqual([
      [1, "luis", 2],
      [2, "tala", 3],
      [3, "mira", 1],
      [4, "noel", 0],
    ]);
  });

  test("the final is a single match: one setting", () => {
    expect(finalWinsNeeded(SETTINGS)).toBe(1);
    expect(championOf(["tala", "luis"], [], SETTINGS)).toBeNull();
    expect(championOf(["tala", "luis"], ["luis"], SETTINGS)).toBe("luis");

    // Best of three is the same rules with another number.
    expect(finalWinsNeeded(BEST_OF_THREE)).toBe(2);
    expect(championOf(["tala", "luis"], ["luis"], BEST_OF_THREE)).toBeNull();
    expect(championOf(["tala", "luis"], ["luis", "tala"], BEST_OF_THREE)).toBeNull();
    expect(championOf(["tala", "luis"], ["luis", "tala", "tala"], BEST_OF_THREE)).toBe("tala");
    expect(nextStep(FOUR, [...groupFixtures, final("luis")], NO_FLIPS, BEST_OF_THREE)).toEqual({ step: "addFinal", players: ["tala", "luis"] });
  });

  test("a final nobody won counts for neither finalist, and another match of the final is due", () => {
    expect(championOf(["tala", "luis"], [null], SETTINGS)).toBeNull();
    expect(nextStep(FOUR, [...groupFixtures, final(null)], NO_FLIPS, SETTINGS)).toEqual({ step: "addFinal", players: ["tala", "luis"] });
    // Played again, and won this time.
    const finished = nextStep(FOUR, [...groupFixtures, final(null), final("tala")], NO_FLIPS, SETTINGS);
    expect(finished).toMatchObject({ step: "finish", championId: "tala" });
  });

  test("with two entrants the winner of the final is first and the other is second", () => {
    const fixtures: FixtureNow[] = [{ stage: "final", players: ["tala", "luis"], result: { winnerId: "luis", lost: [3, 1] } }];
    const finished = nextStep(TWO, fixtures, NO_FLIPS, SETTINGS);
    expect(finished).toMatchObject({ step: "finish", championId: "luis" });
    if (finished.step !== "finish") throw new Error("The tournament should be finished.");
    expect(finished.standings.map((row) => [row.position, row.playerId, row.tieBreak])).toEqual([
      [1, "luis", null],
      [2, "tala", null],
    ]);
  });

  test("the final standings keep everyone below the finalists as the group stage left them", () => {
    const group = standingsOf(FOUR, GROUP, NO_FLIPS, SETTINGS);
    const standings = finalStandingsOf(group, ["tala", "luis"], "tala");
    expect(standings.map((row) => [row.position, row.playerId])).toEqual([
      [1, "tala"],
      [2, "luis"],
      [3, "mira"],
      [4, "noel"],
    ]);
    expect(standings.slice(2)).toEqual(group.slice(2));
    expect(() => finalStandingsOf(group, ["tala", "luis"], "mira")).toThrow("one of the two finalists");
  });
});
