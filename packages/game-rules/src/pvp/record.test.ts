import { describe, expect, test } from "vitest";
import {
  mostRecent,
  opponentIn,
  recordOf,
  resultFor,
  tookPart,
  type ContestEnding,
  type FinishedContest,
  type RecordSettings,
} from "./record";

// The stand-in the server uses, and the other reading.
const lossForBoth: RecordSettings = { whenBothForfeit: "lossForBoth" };
const forNeither: RecordSettings = { whenBothForfeit: "countsForNeither" };
const BOTH_SETTINGS = [lossForBoth, forNeither];

const NOON = 1_000_000;
const MINUTE = 60_000;

/** A finished 3v3 contest between two players with 20 wagered, which `winner` won. */
const contest = (
  winner: string,
  loser: string,
  how: ContestEnding = "played",
  extra: Partial<FinishedContest> = {},
): FinishedContest => ({
  playerAId: winner,
  playerBId: loser,
  how,
  winnerId: winner,
  loserId: loser,
  endedAt: NOON,
  size: 3,
  wager: 20,
  ...extra,
});

/** A contest both players forfeited at the same moment, so nobody won. */
const nobodyWon = (a: string, b: string, how: ContestEnding = "draftForfeited"): FinishedContest =>
  contest(a, b, how, { winnerId: null, loserId: null });

describe("what one contest counts as", () => {
  test("a played match is a win for the winner and a loss for the loser (2.6)", () => {
    for (const settings of BOTH_SETTINGS) {
      expect(resultFor(contest("tala", "luis"), "tala", settings)).toBe("win");
      expect(resultFor(contest("tala", "luis"), "luis", settings)).toBe("loss");
    }
  });

  test("it does not matter which of the two the coin made player A", () => {
    const luisIsA = contest("tala", "luis", "played", { playerAId: "luis", playerBId: "tala" });
    expect(resultFor(luisIsA, "tala", lossForBoth)).toBe("win");
    expect(resultFor(luisIsA, "luis", lossForBoth)).toBe("loss");
  });

  test("a forfeited match is a loss for the player who forfeited and a win for the other (1.2)", () => {
    // Luis gave up, could not field a team, or timed out: the reason is not even passed in.
    const forfeited = contest("tala", "luis", "matchForfeited");
    expect(resultFor(forfeited, "luis", lossForBoth)).toBe("loss");
    expect(resultFor(forfeited, "tala", lossForBoth)).toBe("win");
  });

  test("a draft forfeited before the match began counts the same as a forfeited match (2.4, 2.5, 1.2)", () => {
    const left = contest("tala", "luis", "draftForfeited");
    expect(resultFor(left, "luis", lossForBoth)).toBe("loss");
    expect(resultFor(left, "tala", lossForBoth)).toBe("win");
    expect(recordOf([left], "tala", lossForBoth).total).toEqual({ wins: 1, losses: 0 });
    expect(recordOf([left], "luis", lossForBoth).total).toEqual({ wins: 0, losses: 1 });
  });

  test("a match with nothing wagered counts like any other (2.6)", () => {
    const friendly = contest("tala", "luis", "played", { wager: 0 });
    expect(resultFor(friendly, "tala", lossForBoth)).toBe("win");
    expect(resultFor(friendly, "luis", lossForBoth)).toBe("loss");
    expect(recordOf([friendly], "tala", lossForBoth)).toEqual(recordOf([contest("tala", "luis", "played", { wager: 50 })], "tala", lossForBoth));
  });

  test("the size of the match makes no difference", () => {
    for (const size of [1, 2, 3]) {
      expect(recordOf([contest("tala", "luis", "played", { size })], "tala", lossForBoth).total).toEqual({ wins: 1, losses: 0 });
    }
  });

  test("when both forfeit at once the stand-in gives each of them a loss and nobody a win", () => {
    for (const how of ["draftForfeited", "matchForfeited"] as const) {
      const both = nobodyWon("tala", "luis", how);
      expect(resultFor(both, "tala", lossForBoth)).toBe("loss");
      expect(resultFor(both, "luis", lossForBoth)).toBe("loss");
      expect(recordOf([both], "tala", lossForBoth)).toEqual({ total: { wins: 0, losses: 1 }, against: [{ opponentId: "luis", wins: 0, losses: 1 }] });
      expect(recordOf([both], "luis", lossForBoth)).toEqual({ total: { wins: 0, losses: 1 }, against: [{ opponentId: "tala", wins: 0, losses: 1 }] });
    }
  });

  test("with the other reading it counts for neither of them, and they still have a row against each other", () => {
    const both = nobodyWon("tala", "luis");
    expect(resultFor(both, "tala", forNeither)).toBe("none");
    expect(resultFor(both, "luis", forNeither)).toBe("none");
    expect(recordOf([both], "tala", forNeither)).toEqual({ total: { wins: 0, losses: 0 }, against: [{ opponentId: "luis", wins: 0, losses: 0 }] });
  });

  test("under neither reading does both forfeiting give anyone a win, however often it is done", () => {
    const many = Array.from({ length: 25 }, () => nobodyWon("tala", "luis"));
    for (const settings of BOTH_SETTINGS) {
      expect(recordOf(many, "tala", settings).total.wins).toBe(0);
      expect(recordOf(many, "luis", settings).total.wins).toBe(0);
    }
  });

  test("a player who was not in the contest has no result in it", () => {
    expect(tookPart(contest("tala", "luis"), "tala")).toBe(true);
    expect(tookPart(contest("tala", "luis"), "mira")).toBe(false);
    expect(() => resultFor(contest("tala", "luis"), "mira", lossForBoth)).toThrow("That player was not in this contest.");
    expect(() => opponentIn(contest("tala", "luis"), "mira")).toThrow("That player was not in this contest.");
    expect(opponentIn(contest("tala", "luis"), "tala")).toBe("luis");
    expect(opponentIn(contest("tala", "luis"), "luis")).toBe("tala");
  });

  test("a contest that cannot be is refused, so it is never counted wrongly", () => {
    const wrong: Partial<FinishedContest>[] = [
      { playerBId: "tala" },
      { winnerId: "mira" },
      { loserId: "mira" },
      { loserId: "tala" },
      { winnerId: null },
      { loserId: null },
    ];
    for (const change of wrong) {
      const broken = contest("tala", "luis", "matchForfeited", change);
      expect(() => resultFor(broken, "tala", lossForBoth)).toThrow();
      expect(() => recordOf([broken], "tala", lossForBoth)).toThrow();
    }
    // A match played to the end always has a winner: only a forfeit by both can leave none.
    expect(() => resultFor(nobodyWon("tala", "luis", "played"), "tala", lossForBoth)).toThrow("A match that was played to the end has a winner.");
  });
});

describe("a player's record", () => {
  // Tala beat Luis twice and lost to him once. Luis gave up against Mira. Mira left a draft against Tala.
  // Tala and Jun both missed their pick in a 1v1. Luis and Mira have a played match of their own.
  const season: FinishedContest[] = [
    contest("tala", "luis", "played", { endedAt: NOON }),
    contest("luis", "tala", "played", { endedAt: NOON + MINUTE, wager: 0 }),
    contest("tala", "luis", "matchForfeited", { endedAt: NOON + 2 * MINUTE }),
    contest("mira", "luis", "matchForfeited", { endedAt: NOON + 3 * MINUTE }),
    contest("tala", "mira", "draftForfeited", { endedAt: NOON + 4 * MINUTE, playerAId: "mira", playerBId: "tala" }),
    nobodyWon("tala", "jun"),
    contest("luis", "mira", "played", { endedAt: NOON + 6 * MINUTE, size: 1 }),
  ];

  test("totals and a row against each other player", () => {
    expect(recordOf(season, "tala", lossForBoth)).toEqual({
      total: { wins: 3, losses: 2 },
      against: [
        { opponentId: "luis", wins: 2, losses: 1 },
        { opponentId: "mira", wins: 1, losses: 0 },
        { opponentId: "jun", wins: 0, losses: 1 },
      ],
    });
    expect(recordOf(season, "luis", lossForBoth)).toEqual({
      total: { wins: 2, losses: 3 },
      against: [
        { opponentId: "tala", wins: 1, losses: 2 },
        { opponentId: "mira", wins: 1, losses: 1 },
      ],
    });
    expect(recordOf(season, "mira", lossForBoth)).toEqual({
      total: { wins: 1, losses: 2 },
      against: [
        { opponentId: "luis", wins: 1, losses: 1 },
        { opponentId: "tala", wins: 0, losses: 1 },
      ],
    });
    expect(recordOf(season, "jun", lossForBoth)).toEqual({ total: { wins: 0, losses: 1 }, against: [{ opponentId: "tala", wins: 0, losses: 1 }] });
  });

  test("the rows always add up to the totals, and one player's row is the mirror of the other's", () => {
    const everyone = ["tala", "luis", "mira", "jun"];
    for (const settings of BOTH_SETTINGS) {
      for (const player of everyone) {
        const record = recordOf(season, player, settings, everyone);
        expect(record.against.reduce((sum, row) => sum + row.wins, 0)).toBe(record.total.wins);
        expect(record.against.reduce((sum, row) => sum + row.losses, 0)).toBe(record.total.losses);
      }
    }
    // Where every contest has a winner, my wins against you are your losses against me.
    const decided = season.filter((each) => each.winnerId !== null);
    for (const player of everyone) {
      for (const row of recordOf(decided, player, lossForBoth, everyone).against) {
        const theirs = recordOf(decided, row.opponentId, lossForBoth, everyone).against.find((each) => each.opponentId === player)!;
        expect({ wins: theirs.wins, losses: theirs.losses }).toEqual({ wins: row.losses, losses: row.wins });
      }
    }
  });

  test("every win in the game is somebody's loss, and both forfeiting adds two losses and no win", () => {
    const everyone = ["tala", "luis", "mira", "jun"];
    const totals = everyone.map((player) => recordOf(season, player, lossForBoth).total);
    const wins = totals.reduce((sum, total) => sum + total.wins, 0);
    const losses = totals.reduce((sum, total) => sum + total.losses, 0);
    expect(wins).toBe(6);
    expect(losses).toBe(wins + 2);
  });

  test("the order of the contests does not change the counts", () => {
    const backwards = [...season].reverse();
    for (const player of ["tala", "luis", "mira", "jun"]) {
      expect(recordOf(backwards, player, lossForBoth).total).toEqual(recordOf(season, player, lossForBoth).total);
    }
  });

  test("players named as opponents get a row of zeros if the two have never met, in the order they were named", () => {
    expect(recordOf(season, "jun", lossForBoth, ["luis", "mira", "tala"])).toEqual({
      total: { wins: 0, losses: 1 },
      against: [
        { opponentId: "luis", wins: 0, losses: 0 },
        { opponentId: "mira", wins: 0, losses: 0 },
        { opponentId: "tala", wins: 0, losses: 1 },
      ],
    });
    // Somebody met who was not named still gets a row, after the ones who were.
    expect(recordOf(season, "tala", lossForBoth, ["mira"]).against.map((row) => row.opponentId)).toEqual(["mira", "luis", "jun"]);
  });

  test("a player never has a row against themselves, and one who has never played has only zeros", () => {
    expect(recordOf(season, "tala", lossForBoth, ["tala", "luis"]).against.map((row) => row.opponentId)).toEqual(["luis", "mira", "jun"]);
    expect(recordOf(season, "ana", lossForBoth, ["tala", "ana"])).toEqual({
      total: { wins: 0, losses: 0 },
      against: [{ opponentId: "tala", wins: 0, losses: 0 }],
    });
    expect(recordOf([], "tala", lossForBoth)).toEqual({ total: { wins: 0, losses: 0 }, against: [] });
  });

  test("the same list works for a part of the game, such as the matches of one tournament", () => {
    const groupStage = season.filter((each) => each.how !== "draftForfeited");
    expect(recordOf(groupStage, "tala", lossForBoth, ["luis", "mira"])).toEqual({
      total: { wins: 2, losses: 1 },
      against: [
        { opponentId: "luis", wins: 2, losses: 1 },
        { opponentId: "mira", wins: 0, losses: 0 },
      ],
    });
  });

  test("working out a record changes nothing it was given", () => {
    const before = JSON.stringify(season);
    recordOf(season, "tala", lossForBoth, ["luis"]);
    mostRecent(season, 3);
    expect(JSON.stringify(season)).toBe(before);
  });
});

describe("the most recent contests", () => {
  const at = (minutes: number, winner = "tala") => contest(winner, "luis", "played", { endedAt: NOON + minutes * MINUTE });

  test("newest first, whatever order they were given in", () => {
    const mixed = [at(2), at(5), at(1), at(4), at(3)];
    expect(mostRecent(mixed, 10).map((each) => each.endedAt)).toEqual([5, 4, 3, 2, 1].map((minutes) => NOON + minutes * MINUTE));
  });

  test("at most as many as asked for, and the newest ones", () => {
    const mixed = [at(2), at(5), at(1), at(4), at(3)];
    expect(mostRecent(mixed, 2).map((each) => each.endedAt)).toEqual([NOON + 5 * MINUTE, NOON + 4 * MINUTE]);
    expect(mostRecent(mixed, 0)).toEqual([]);
    expect(mostRecent([], 10)).toEqual([]);
  });

  test("contests that ended at the very same moment keep the order they came in", () => {
    const same = [at(1, "tala"), at(1, "luis"), at(2, "mira")];
    expect(mostRecent(same, 10).map((each) => each.winnerId)).toEqual(["mira", "tala", "luis"]);
  });

  test("how many to show must be a whole number from 0 up", () => {
    for (const count of [-1, 1.5, Number.NaN, Number.POSITIVE_INFINITY]) expect(() => mostRecent([at(1)], count)).toThrow();
  });
});
