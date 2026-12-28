import type { FunctionReturnType } from "convex/server";
import type { api } from "../../../../convex/_generated/api";
import { dayAndTime, reasonIsOutOfDate, timeOfDay, versus, type ChallengeablePlayer } from "./pvpWords";

// Everything the tournament screen says, in a player's words. The design is docs/design/pvp.md section 3.
// Nothing here works out points, an order, a tie or who is in the final: each function only puts what the
// server sent into a sentence, in the order the server sent it.
//
// The server does not say which player is reading, only which matches are theirs, so everyone is named.

/** The server's answers, as the tournament screen is sent them. */
export type Tournament = NonNullable<FunctionReturnType<typeof api.tournaments.current>>;
/** The part of it that calls a player from any page. */
export type TournamentCall = NonNullable<FunctionReturnType<typeof api.tournaments.forCalls>>;
export type Opening = NonNullable<FunctionReturnType<typeof api.tournaments.opening>>;
export type PastTournament = NonNullable<FunctionReturnType<typeof api.tournaments.past>>[number];
export type Allowed = Tournament["you"]["join"];
export type Fixture = Tournament["fixtures"][number];
export type FixtureResult = NonNullable<Fixture["result"]>;
export type StandingRow = Tournament["standings"][number];

/** "Ada", "Ada and Bea", "Ada, Bea and Cal". */
export function namesWords(players: readonly { displayName: string }[]): string {
  const names = players.map((player) => player.displayName);
  return names.length <= 1 ? (names[0] ?? "") : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}

// ---------------------------------------------------------------------------------------------------------------
// The format, opening and joining (3.1 to 3.3)
// ---------------------------------------------------------------------------------------------------------------

/** How a tournament works. */
export const FORMAT_WORDS = [
  "Everyone plays everyone once, and a win is worth one point. The top two then play one final for the title. With only two players there is just the final.",
  "There is no energy wager and no deadline. Each match is an ordinary match with a fresh draft.",
  "Every match also counts on both players' ordinary win and loss record, one that was conceded included.",
];

export const OPENING_WORDS =
  "The size is used for every match. Only the sizes you own enough creatures for are listed. You are the first player in the tournament you open.";

/** Who opened a tournament, its size and who has joined. */
export function joinedWords(view: Pick<Tournament, "openedBy" | "size" | "entrants" | "fewestEntrants" | "mostEntrants">): string[] {
  return [
    `${view.openedBy.displayName} opened a ${versus(view.size)} tournament. Every match in it is ${versus(view.size)}.`,
    `Joined so far, ${view.entrants.length} of at most ${view.mostEntrants}: ${namesWords(view.entrants)}. It needs at least ${view.fewestEntrants} players to start.`,
  ];
}

/** Said beside the button that starts the tournament. */
export const START_WORDS = "Nobody can join or leave once it has started.";

// ---------------------------------------------------------------------------------------------------------------
// The matches (3.3)
// ---------------------------------------------------------------------------------------------------------------

/** What one match is called: its place in the server's list, its stage and its two players. */
export function fixtureName(fixture: Pick<Fixture, "fixture" | "stage" | "players">): string {
  const [one, two] = fixture.players;
  return `Match ${fixture.fixture + 1}, ${fixture.stage === "final" ? "the final" : "group stage"}: ${one.displayName} against ${two.displayName}`;
}

const DID: Record<Exclude<FixtureResult["forfeitedBy"][number]["reason"], "cannotField">, string> = {
  missedPick: "did not pick in time in the draft",
  left: "left the draft",
  gaveUp: "gave up",
  timedOut: "let too many turns in a row run out of time",
  conceded: "conceded",
};

/** Who won a match and how. */
function resultWords(fixture: Pick<Fixture, "stage" | "players">, result: FixtureResult): string {
  const nameOf = (playerId: string | null) => fixture.players.find((player) => player.playerId === playerId)?.displayName ?? "";
  const forfeits = result.forfeitedBy.map(({ playerId, reason }) => {
    const did = reason !== "cannotField" ? DID[reason] : result.how === "draftForfeited" ? "could no longer bring a full team in the draft" : "could not field a full team when the match was to start";
    return `${nameOf(playerId)} ${did}.`;
  });
  if (result.winnerId === null) {
    const then = fixture.stage === "final" ? "The final is played again." : "Neither gets a point.";
    return [...forfeits, `Both forfeited at the same moment, so nobody won. ${then}`].join(" ");
  }
  const winner = nameOf(result.winnerId);
  if (result.how === "played") return `Finished. ${winner} won. It was played to the end.`;
  if (result.how === "conceded") return `Conceded. ${forfeits.join(" ")} It was not played, and ${winner} has the win.`;
  return `Finished. ${forfeits.join(" ")} That is a forfeit, so ${winner} won.`;
}

/** Where one match stands. Once it is over: who won, how, how many creatures each player lost, and when. */
export function fixtureWords(fixture: Pick<Fixture, "stage" | "players" | "status" | "result">, state: Tournament["state"]): string {
  if (fixture.result) {
    const lost = fixture.players.map((player) => `${player.displayName} ${player.creaturesLost ?? 0}`).join(", ");
    return `${resultWords(fixture, fixture.result)} Creatures lost: ${lost}. It ended on ${dayAndTime(fixture.result.endedAt)}.`;
  }
  if (fixture.status === "drafting") return "The players are picking their teams.";
  if (fixture.status === "playing") return "Being played now.";
  return state === "running" ? "Not started." : "It was not played.";
}

/**
 * Whether the player may start their match, and if not why, in the server's words. `opponent` is the server's
 * line about the other player from the list of who can be challenged.
 *
 * A match cannot be started while either player has a challenge open, and nothing tells the screen when that
 * challenge lapses. So when the same reason is on the opponent's line and its time has passed by this clock,
 * the player may try, as in the lobby. The server still decides.
 */
export function startNow(start: Allowed, opponent: Pick<ChallengeablePlayer, "reason" | "busyUntil"> | undefined, now: number): Allowed {
  const outOfDate = !start.allowed && opponent !== undefined && opponent.reason === start.reason && reasonIsOutOfDate(opponent, now);
  return outOfDate ? { allowed: true, reason: `${start.reason} That challenge has run out of time by now, so you can try.` } : start;
}

/**
 * Said beside the Ready button (3.3). A match starts when both of its players have pressed it, the second soon
 * enough after the first. `ready` is who is waiting, as the server says it. Nothing tells the screen when that
 * lapses, so one whose time has passed by this clock is not counted.
 */
export function readyWords(ready: Fixture["ready"], opponent: string, readySeconds: number, now: number): string {
  const waiting = ready && now < ready.until ? ready : null;
  if (waiting && !waiting.yours) {
    return `${waiting.displayName} is ready and is waiting for you until ${timeOfDay(waiting.until)}. Press Ready and the draft begins at once.`;
  }
  if (waiting) return `You are ready. The draft begins as soon as ${opponent} is too, if that is before ${timeOfDay(waiting.until)}.`;
  return `The match starts when you and ${opponent} have both pressed Ready within ${readySeconds} seconds of each other. The draft then begins at once, and a player who does not pick in time forfeits.`;
}

/** The warning beside the button that concedes a match. */
export const concedeWarning = (opponent: string) =>
  `Conceding counts as a loss for you and a win for ${opponent}, in this tournament and on your ordinary win and loss records. In the tournament it counts as if you had lost every creature. It cannot be taken back.`;

/** What the group stage and the final are waiting for. Null when there is nothing to say. */
export function stageWords(view: Pick<Tournament, "state" | "groupStageComplete" | "needsCheck">): string | null {
  if (view.state !== "running") return null;
  if (view.needsCheck) return "The server is working out what comes next…";
  return view.groupStageComplete ? null : "The final is added here once every group match is over.";
}

// ---------------------------------------------------------------------------------------------------------------
// The standings and ties (3.4)
// ---------------------------------------------------------------------------------------------------------------

/** The headings of the standings, in the order of `standingCells`. */
export const STANDING_HEADINGS = ["Position", "Player", "Played", "Won", "Lost", "Points", "Creatures knocked out", "Creatures lost", "Knockout difference"];

/** One player's line in the standings. Every number is the server's. */
export const standingCells = (row: StandingRow): (string | number)[] => [
  row.position,
  row.displayName,
  row.played,
  row.wins,
  row.losses,
  row.points,
  row.knockedOut,
  row.lost,
  row.knockoutDifference,
];

export const NO_GROUP_STAGE = "With two players there is no group stage, only the final, so nothing is counted here.";
export const GROUP_NUMBERS = "The numbers count group matches that are over. The final is not in them.";
export const FINAL_ORDER = "The final decided first and second place. Every number is from the group stage.";

/** The coin's numbers, short enough to read unless that would make two of them look the same. */
function coinNumbers(rows: readonly StandingRow[]): string {
  const short = rows.map((row) => (row.coinFlip ?? 0).toFixed(4));
  const shown = new Set(short).size === rows.length ? short : rows.map((row) => String(row.coinFlip));
  return rows.map((row, index) => `${row.displayName} ${shown[index]}`).join(", ");
}

/** The rows that share a value, together, in the order the server sent them. */
function together(rows: readonly StandingRow[], shared: (row: StandingRow) => string | number): StandingRow[][] {
  const groups = new Map<string | number, StandingRow[]>();
  for (const row of rows) groups.set(shared(row), [...(groups.get(shared(row)) ?? []), row]);
  return [...groups.values()];
}

/**
 * A sentence or two for every tie on points: how the server settled it, or that it still stands. `fixtures`
 * are the tournament's matches, to name who won the match between two players; past tournaments come without.
 * `over` is true once the group stage can no longer change.
 */
export function tieWords(standings: readonly StandingRow[], over: boolean, fixtures: readonly Fixture[] = []): string[] {
  const tied = standings.filter((row) => row.tiedWith.length > 0);
  return together(tied, (row) => [row.playerId, ...row.tiedWith].sort().join(" ")).map((level) => {
    const points = level[0].points;
    const said = [`${namesWords(level)} ${over ? "finished the group stage" : "are"} level on ${points} ${points === 1 ? "point" : "points"}${over ? "" : " so far"}.`];
    const by = (tieBreak: StandingRow["tieBreak"]) => level.filter((row) => row.tieBreak === tieBreak);

    if (by("headToHead").length > 0) {
      const between = fixtures.find((fixture) => fixture.stage === "group" && fixture.players.every((player) => level.some((row) => row.playerId === player.playerId)));
      const winner = level.find((row) => row.playerId === between?.result?.winnerId);
      said.push(winner ? `${winner.displayName} won the match between them, which ${over ? "put" : "puts"} ${winner.displayName} ahead.` : "The result of the match between them settled it.");
    }
    if (by("knockoutDifference").length > 0) {
      const differences = level.map((row) => `${row.displayName} ${row.knockoutDifference}`).join(", ");
      const whom = by("knockoutDifference").length === level.length ? "sets them apart" : `sets apart ${namesWords(by("knockoutDifference"))}`;
      said.push(`Knockout difference ${whom}, the higher first: ${differences}.`);
    }
    for (const rows of together(by("coinFlip"), (row) => row.knockoutDifference)) {
      said.push(`${namesWords(rows)} also had the same knockout difference, so the server flipped a coin, the higher number first: ${coinNumbers(rows)}.`);
    }
    for (const rows of together(by("stillTied"), (row) => row.position)) {
      said.push(`${namesWords(rows)} are still level. ${over ? "The server flips a coin to settle it." : "If the group stage ends that way, the server flips a coin."}`);
    }
    return said.join(" ");
  });
}

// ---------------------------------------------------------------------------------------------------------------
// Cancelling, and how it ended (3.2, 3.5)
// ---------------------------------------------------------------------------------------------------------------

/** How many votes cancel the tournament, and who has given one. */
export function cancelWords({ votes, votesNeeded }: Pick<Tournament["cancel"], "votesNeeded"> & { votes: readonly { displayName: string }[] }): string {
  const needed =
    votesNeeded === 1
      ? "Any one of its players can cancel this tournament."
      : `This tournament is cancelled as soon as ${votesNeeded} of its players vote for it, which is more than half.`;
  const soFar = votes.length === 0 ? "Nobody has voted to cancel." : `Votes so far, ${votes.length} of ${votesNeeded}: ${namesWords(votes)}.`;
  return `${needed} A cancelled tournament has no champion. ${soFar}`;
}

/** How a tournament ended. Empty while it has not. */
export function endedWords(view: Pick<Tournament, "state" | "size" | "champion" | "startedAt" | "finishedAt" | "cancelledAt">): string {
  if (view.state === "finished" && view.finishedAt !== null) {
    return `${view.champion?.displayName ?? "Nobody"} won the ${versus(view.size)} tournament. It finished on ${dayAndTime(view.finishedAt)}.`;
  }
  if (view.state === "cancelled" && view.cancelledAt !== null) {
    const when = view.startedAt === null ? " before it started" : "";
    return `This ${versus(view.size)} tournament was cancelled${when} on ${dayAndTime(view.cancelledAt)}. It has no champion.`;
  }
  return "";
}

/** One past tournament: its date, size, players and champion. */
export function pastWords(past: Pick<PastTournament, "state" | "size" | "entrants" | "champion" | "endedAt">): string {
  const when = dayAndTime(past.endedAt);
  const ended = past.state === "finished" ? `Finished on ${when}. Champion: ${past.champion?.displayName ?? "nobody"}.` : `Cancelled on ${when}, so it has no champion.`;
  return `${versus(past.size)}, played by ${namesWords(past.entrants)}. ${ended}`;
}
