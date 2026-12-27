// The win and loss record: what each finished contest between two players counts as, for each of them,
// and a player's wins and losses in total and against each other player.
// The rules are in docs/design/pvp.md sections 1.2, 2.4, 2.5, 2.6, 2.7 and 3.3. Section numbers below point there.
//
// Nothing here knows about the database, and nothing here is saved. A record is always worked out again from
// the finished contests, which are saved already, so it can never disagree with them.
//
// What counts, and why:
// - A match played to the end: a win for the winner and a loss for the loser (2.6).
// - A forfeited match: a loss for the player who forfeited and a win for the other, whatever the reason
//   (1.2: "A forfeit is a loss. The other player wins"; 2.6: "forfeits ... included").
// - A draft forfeited before the match began: the same. Section 2.4 says "From this moment leaving is a
//   forfeit", 2.5 says "Missing a pick, or leaving during the draft, is a forfeit", and 1.2 says a forfeit is a
//   loss that the other player wins. If it did not count, a player could see the other team in the draft,
//   dislike it and leave with a clean record, which is the trick 2.7 closes for the wager.
// - A wager of zero changes nothing: the wager is never read here (2.6: "zero-wager matches included").
// - Both players forfeiting at the same moment, so nobody won: the design is silent. See `RecordSettings`.
// - Nothing else counts: a declined or lapsed challenge "leaves no record" (2.3), and a draft or a match that
//   is still going is not finished.

/**
 * How a contest ended.
 * - "played": the match was played until one side had no creature left.
 * - "matchForfeited": a player forfeited the match (1.2, 3.3).
 * - "draftForfeited": a player forfeited during the draft, so the match never began (2.4, 2.5).
 * - "conceded": a player conceded a tournament match before it was started. "It counts as a forfeit" (3.3).
 */
export type ContestEnding = "played" | "matchForfeited" | "draftForfeited" | "conceded";

/**
 * One finished contest between two players: an accepted challenge that has ended, in the draft or in the match.
 * `Player` is whatever names a player. The server uses its own player ids.
 */
export interface FinishedContest<Player extends string = string> {
  /** The two players, as the draft's coin flip named them. */
  playerAId: Player;
  playerBId: Player;
  how: ContestEnding;
  /**
   * Who won and who lost. Both are null in one case only: both players forfeited at the same moment,
   * so nobody won.
   */
  winnerId: Player | null;
  loserId: Player | null;
  /** When it ended, in milliseconds. */
  endedAt: number;
  /** How many creatures each player was to bring: 1 for 1v1, up to 3 for 3v3. */
  size: number;
  /** The energy held from each player. Zero is allowed, and counts like any other (2.6). */
  wager: number;
}

export interface RecordSettings {
  /**
   * What a contest counts as when both players forfeited at the same moment, so nobody won.
   * - "lossForBoth": a loss for each of them and a win for nobody.
   * - "countsForNeither": it is left off both records.
   * Neither reading gives anyone a win, so neither can be used to pad a record.
   */
  whenBothForfeit: "lossForBoth" | "countsForNeither";
}

/** What one contest counts as for one of its two players. "none" means it is left off their record. */
export type ContestResult = "win" | "loss" | "none";

/** Wins and losses. */
export interface Tally {
  wins: number;
  losses: number;
}

/** One player's wins and losses against one other player. */
export interface HeadToHead<Player extends string = string> extends Tally {
  opponentId: Player;
}

/** One player's record. */
export interface PlayerRecord<Player extends string = string> {
  /** Their wins and losses against everyone. */
  total: Tally;
  /** Their wins and losses against each other player. See `recordOf` for the order. */
  against: HeadToHead<Player>[];
}

type Players<Player extends string> = Pick<FinishedContest<Player>, "playerAId" | "playerBId">;

/** True when this player is one of the two players of the contest. */
export const tookPart = <Player extends string>(contest: Players<Player>, playerId: Player): boolean =>
  contest.playerAId === playerId || contest.playerBId === playerId;

/** The other player of a contest. */
export function opponentIn<Player extends string>(contest: Players<Player>, playerId: Player): Player {
  if (!tookPart(contest, playerId)) throw new Error("That player was not in this contest.");
  return contest.playerAId === playerId ? contest.playerBId : contest.playerAId;
}

/**
 * What one finished contest counts as for one of its two players.
 *
 * The winner has a win and the loser has a loss, however it ended and whatever was wagered. When nobody won,
 * both players forfeited at the same moment, and the setting decides.
 */
export function resultFor<Player extends string>(
  contest: FinishedContest<Player>,
  playerId: Player,
  settings: RecordSettings,
): ContestResult {
  checkContest(contest);
  if (!tookPart(contest, playerId)) throw new Error("That player was not in this contest.");
  if (contest.winnerId === playerId) return "win";
  if (contest.loserId === playerId) return "loss";
  return settings.whenBothForfeit === "lossForBoth" ? "loss" : "none";
}

/**
 * One player's wins and losses, in total and against each other player, from a list of finished contests.
 *
 * Contests the player was not in are skipped, so the same list can be used for every player in it. The order
 * of the list does not matter.
 *
 * `opponentIds` are players who get a row even if the two have never met, with zeros. The rows come in that
 * order, followed by anyone else the player has met, in the order they first appear in the list. The player
 * never gets a row against themselves.
 */
export function recordOf<Player extends string>(
  contests: readonly FinishedContest<Player>[],
  playerId: Player,
  settings: RecordSettings,
  opponentIds: readonly Player[] = [],
): PlayerRecord<Player> {
  const total: Tally = { wins: 0, losses: 0 };
  const rows = new Map<Player, HeadToHead<Player>>();
  const rowFor = (opponentId: Player): HeadToHead<Player> => {
    const row = rows.get(opponentId) ?? { opponentId, wins: 0, losses: 0 };
    rows.set(opponentId, row);
    return row;
  };
  for (const opponentId of opponentIds) if (opponentId !== playerId) rowFor(opponentId);

  for (const contest of contests) {
    if (!tookPart(contest, playerId)) continue;
    const row = rowFor(opponentIn(contest, playerId));
    const result = resultFor(contest, playerId, settings);
    if (result === "win") {
      total.wins += 1;
      row.wins += 1;
    } else if (result === "loss") {
      total.losses += 1;
      row.losses += 1;
    }
  }
  return { total, against: [...rows.values()] };
}

/**
 * The contests that ended last, newest first, at most `count` of them. Contests that ended at the very same
 * moment keep the order they were given in.
 */
export function mostRecent<Contest extends Pick<FinishedContest, "endedAt">>(contests: readonly Contest[], count: number): Contest[] {
  if (!Number.isInteger(count) || count < 0) throw new Error("How many contests to show must be a whole number, from 0 up.");
  return [...contests].sort((a, b) => b.endedAt - a.endedAt).slice(0, count);
}

/** A contest that cannot be: it would be counted wrongly, so it is refused out loud. */
function checkContest(contest: FinishedContest): void {
  const { playerAId, playerBId, winnerId, loserId } = contest;
  if (playerAId === playerBId) throw new Error("A contest is between two different players.");
  if (winnerId === null && loserId === null) {
    // Nobody won. Only a forfeit by both players at once ends that way: a played match always has a winner.
    if (contest.how === "played") throw new Error("A match that was played to the end has a winner.");
    return;
  }
  const players: (string | null)[] = [playerAId, playerBId];
  if (winnerId === loserId || !players.includes(winnerId) || !players.includes(loserId)) {
    throw new Error("A finished contest has one winner and one loser, who are its two players, or neither.");
  }
}
