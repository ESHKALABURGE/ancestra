import type { Allowed, Fixture, FixtureResult, Opening, PastTournament, StandingRow, Tournament } from "./tournamentWords";
import { ADA, BEA, CAL, NOW, SECOND } from "./pvpTestKit";

// FOR TESTS ONLY. MADE-UP TEST CONTENT, in the shape the server sends, shared by the tests of the tournament
// screen. Nothing here is game content and no screen imports it. The player reading is Ada.

export const HOUR = 3600 * SECOND;
export const YES: Allowed = { allowed: true, reason: null };
export const no = (reason: string): Allowed => ({ allowed: false, reason });

type Person = typeof ADA;

export const result = (winner: Person | null, loser: Person | null, details: Partial<FixtureResult> = {}): FixtureResult => ({
  how: "played",
  winnerId: winner && winner.playerId,
  loserId: loser && loser.playerId,
  forfeitedBy: [],
  endedAt: NOW,
  ...details,
});

/** One match, not started. It is Ada's when she is one of its two players. */
export const fixture = (place: number, one: Person, two: Person, details: Partial<Fixture> = {}, lost: [number, number] | null = null): Fixture => {
  const yours = one === ADA || two === ADA;
  return {
    fixture: place,
    stage: "group",
    players: [
      { ...one, creaturesLost: lost && lost[0] },
      { ...two, creaturesLost: lost && lost[1] },
    ],
    status: "notStarted",
    yours,
    ready: null,
    startedAt: null,
    draftId: null,
    matchId: null,
    result: null,
    start: yours ? YES : no("Only the two players of a match can start it."),
    concede: yours ? YES : no("You can only concede your own match."),
    ...details,
  };
};

export const row = (who: Person, position: number, details: Partial<StandingRow> = {}): StandingRow => ({
  ...who,
  position,
  played: 2,
  wins: 1,
  losses: 1,
  points: 1,
  knockedOut: 3,
  lost: 3,
  knockoutDifference: 0,
  tiedWith: [],
  tieBreak: null,
  coinFlip: null,
  ...details,
});
/** Rows that are all level with one another. */
export const level = (...rows: StandingRow[]): StandingRow[] =>
  rows.map((each) => ({ ...each, tiedWith: rows.filter((other) => other !== each).map((other) => other.playerId) }));

/** A 3v3 tournament of Ada, Bea and Cal that is open for joining. Ada opened it. */
export const tournament = (details: Partial<Tournament> = {}): Tournament => ({
  tournamentId: "tournament-1" as Tournament["tournamentId"],
  state: "open",
  size: 3,
  openedBy: ADA,
  entrants: [ADA, BEA, CAL],
  fewestEntrants: 2,
  mostEntrants: 4,
  you: {
    entered: true,
    join: no("You are already in this tournament."),
    leave: no("You opened this tournament, so you cannot leave it. You can cancel it instead."),
    start: YES,
    voteToCancel: YES,
    takeBackVote: no("You have not voted to cancel this tournament."),
  },
  fixtures: [],
  readySeconds: 60,
  groupStageComplete: false,
  standings: [],
  coinFlips: [],
  cancel: { votes: [], votesNeeded: 2 },
  champion: null,
  needsCheck: false,
  openedAt: NOW - 2 * HOUR,
  startedAt: null,
  finishedAt: null,
  cancelledAt: null,
  ...details,
});

/** The same one, started. Nothing has been played. */
export const running = (details: Partial<Tournament> = {}): Tournament =>
  tournament({
    state: "running",
    startedAt: NOW - HOUR,
    fixtures: [fixture(0, ADA, BEA), fixture(1, ADA, CAL), fixture(2, BEA, CAL)],
    standings: level(...[ADA, BEA, CAL].map((who) => row(who, 1, { played: 0, wins: 0, losses: 0, points: 0, knockedOut: 0, lost: 0, tieBreak: "stillTied" }))),
    ...details,
  });

/** The same one, won by Ada in a final against Bea. */
export const finished = (details: Partial<Tournament> = {}): Tournament =>
  running({
    state: "finished",
    fixtures: [
      fixture(0, ADA, BEA, { status: "finished", result: result(BEA, ADA) }, [3, 1]),
      fixture(1, ADA, CAL, { status: "finished", result: result(ADA, CAL) }, [0, 3]),
      fixture(2, BEA, CAL, { status: "finished", result: result(BEA, CAL) }, [2, 3]),
      fixture(3, BEA, ADA, { stage: "final", status: "finished", result: result(ADA, BEA) }, [3, 2]),
    ],
    groupStageComplete: true,
    standings: [
      row(ADA, 1, { knockedOut: 4, lost: 3, knockoutDifference: 1 }),
      row(BEA, 2, { wins: 2, losses: 0, points: 2, knockedOut: 6, lost: 3, knockoutDifference: 3 }),
      row(CAL, 3, { wins: 0, losses: 2, points: 0, knockedOut: 2, lost: 6, knockoutDifference: -4 }),
    ],
    champion: ADA,
    finishedAt: NOW,
    ...details,
  });

export const opening = (details: Partial<Opening> = {}): Opening => ({ open: YES, sizes: [1, 2, 3], fewestEntrants: 2, mostEntrants: 4, ...details });

export const pastOne = (details: Partial<PastTournament> = {}): PastTournament => ({
  tournamentId: "tournament-0" as PastTournament["tournamentId"],
  state: "finished",
  size: 2,
  entrants: [ADA, BEA, CAL],
  champion: BEA,
  standings: [row(BEA, 1), row(ADA, 2), row(CAL, 3)],
  openedAt: NOW - 3 * HOUR,
  startedAt: NOW - 2 * HOUR,
  endedAt: NOW,
  ...details,
});
