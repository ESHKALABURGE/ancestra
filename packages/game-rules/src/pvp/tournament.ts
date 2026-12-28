// The tournament: who may open, join, leave, start and cancel one, which matches it has, how its players are
// ranked, who plays the final and who is the champion.
// The rules are in docs/design/pvp.md section 3 (D-36, settles #64). Section numbers below point there.
//
// Nothing here knows about the database. The server looks the tournament and its finished matches up and
// passes in what these rules need. The numbers live with the server's tournament settings.
//
// A tournament match is an ordinary live match (3.3), so nothing here plays one. These rules only read how
// each match ended: who won it, and how many creatures each of the two players lost.
import type { Random } from "../random.ts";

export interface TournamentSettings {
  /** The fewest players a tournament can start with (3.1: "two to four entrants"). */
  fewestEntrants: number;
  /** The most players a tournament can have (3.1). */
  mostEntrants: number;
  /** What a win is worth in the group stage (3.1: "A win is worth one point"). */
  pointsForWin: number;
  /**
   * How many matches the final is at most (3.1: "The final is a single match. That is one setting; best of
   * three is the obvious later change"). It must be odd. The title goes to the first finalist to win more
   * than half of them.
   */
  finalMatches: number;
}

/** How many players the final is between (3.1: "the top two"). */
export const FINALISTS = 2;

/** Where a tournament stands. */
export type TournamentState =
  /** Opened, and waiting for players to join (3.2). */
  | "open"
  /** Started: its matches are being played. */
  | "running"
  /** The final has been won. It has a champion and its final standings (3.5). */
  | "finished"
  /** Its entrants agreed to cancel it. It has no champion (3.2). */
  | "cancelled";

/** What the rules need to know about a tournament. `Player` is whatever names a player. */
export interface TournamentNow<Player extends string = string> {
  state: TournamentState;
  /** The player who opened it. Only they can start it (3.2). */
  openedById: Player;
  /** How many creatures each player brings to every match: 1 for 1v1, up to 3 for 3v3 (3.2). */
  size: number;
  /** Its players, in the order they joined. The player who opened it is first. */
  entrantIds: readonly Player[];
}

/** The two parts of a tournament (3.1). */
export type Stage = "group" | "final";

// ---------------------------------------------------------------------------------------------------------------
// Opening, joining, leaving and starting (3.2)
// ---------------------------------------------------------------------------------------------------------------

/** Each reason a player may not open a tournament. The server turns it into a sentence for the player. */
export type OpenRefusal = "oneIsOpen" | "oneIsRunning" | "noSuchSize" | "tooFewCreatures";

/**
 * Why this player may not open a tournament of this size right now, or null when they may (3.2).
 *
 * `current` is the state of the tournament that is open or running, or null when there is none: only one
 * tournament runs at a time. `sizes` are the match sizes the game has. `creatures` is how many creatures the
 * player owns that can fight: the player who opens a tournament is its first entrant, so they need enough.
 */
export function openRefusal(
  current: TournamentState | null,
  size: number,
  sizes: readonly number[],
  creatures: number,
): OpenRefusal | null {
  if (current === "open") return "oneIsOpen";
  if (current === "running") return "oneIsRunning";
  if (!sizes.includes(size)) return "noSuchSize";
  if (creatures < size) return "tooFewCreatures";
  return null;
}

/** Each reason a tournament can no longer be changed in some way because of where it stands. */
export type StateRefusal = "notStarted" | "started" | "finished" | "cancelled";

/** Why a tournament is not open for joining any more, or null while it is. */
function notOpen(tournament: Pick<TournamentNow, "state">): "started" | "finished" | "cancelled" | null {
  if (tournament.state === "open") return null;
  return tournament.state === "running" ? "started" : tournament.state;
}

/** Why a tournament is not running, or null while it is. */
function notRunning(tournament: Pick<TournamentNow, "state">): "notStarted" | "finished" | "cancelled" | null {
  if (tournament.state === "running") return null;
  return tournament.state === "open" ? "notStarted" : tournament.state;
}

/** Each reason a player may not join a tournament. */
export type JoinRefusal = "started" | "finished" | "cancelled" | "alreadyIn" | "full" | "tooFewCreatures";

/**
 * Why this player may not join right now, or null when they may (3.2). A tournament can be joined until it
 * is started, while it has room, by a player who owns enough creatures that can fight for its size.
 */
export function joinRefusal<Player extends string>(
  tournament: TournamentNow<Player>,
  playerId: Player,
  creatures: number,
  settings: TournamentSettings,
): JoinRefusal | null {
  checkSettings(settings);
  const closed = notOpen(tournament);
  if (closed) return closed;
  if (tournament.entrantIds.includes(playerId)) return "alreadyIn";
  if (tournament.entrantIds.length >= settings.mostEntrants) return "full";
  if (creatures < tournament.size) return "tooFewCreatures";
  return null;
}

/** Each reason a player may not leave a tournament. */
export type LeaveRefusal = "started" | "finished" | "cancelled" | "notIn" | "openedIt";

/**
 * Why this player may not leave right now, or null when they may. A player can leave until the tournament
 * is started. After that they concede their matches or vote to cancel it (3.2, 3.3).
 *
 * The player who opened it cannot leave, because only they can start it. They cancel it instead (3.2).
 */
export function leaveRefusal<Player extends string>(tournament: TournamentNow<Player>, playerId: Player): LeaveRefusal | null {
  const closed = notOpen(tournament);
  if (closed) return closed;
  if (!tournament.entrantIds.includes(playerId)) return "notIn";
  if (tournament.openedById === playerId) return "openedIt";
  return null;
}

/** Each reason a player may not start a tournament. */
export type StartRefusal = "started" | "finished" | "cancelled" | "notTheOpener" | "tooFewEntrants";

/**
 * Why this player may not start the tournament right now, or null when they may (3.2: "The player who opened
 * it starts it once at least one other player has joined").
 */
export function startRefusal<Player extends string>(
  tournament: TournamentNow<Player>,
  playerId: Player,
  settings: TournamentSettings,
): StartRefusal | null {
  checkSettings(settings);
  const closed = notOpen(tournament);
  if (closed) return closed;
  if (tournament.openedById !== playerId) return "notTheOpener";
  if (tournament.entrantIds.length < settings.fewestEntrants) return "tooFewEntrants";
  return null;
}

// ---------------------------------------------------------------------------------------------------------------
// Cancelling (3.2)
// ---------------------------------------------------------------------------------------------------------------

/**
 * How many entrants must agree before a tournament is cancelled (3.2): more than half of them. With only two
 * entrants, either one can cancel it. A tournament with one entrant, which nobody has joined yet, is cancelled
 * by that one player.
 */
export function cancelVotesNeeded(entrants: number): number {
  if (!Number.isInteger(entrants) || entrants < 1) throw new Error("A tournament has at least one entrant.");
  return entrants <= FINALISTS ? 1 : Math.floor(entrants / 2) + 1;
}

/** True once enough entrants have agreed to cancel (3.2). `votes` is how many of the entrants agree. */
export const cancelPassed = (entrants: number, votes: number): boolean => votes >= cancelVotesNeeded(entrants);

/** Each reason a player may not vote to cancel, or take their vote back. */
export type VoteRefusal = "finished" | "cancelled" | "notIn" | "alreadyVoted" | "notVoted";

function voteRefusal<Player extends string>(tournament: TournamentNow<Player>, playerId: Player): VoteRefusal | null {
  if (tournament.state === "finished" || tournament.state === "cancelled") return tournament.state;
  return tournament.entrantIds.includes(playerId) ? null : "notIn";
}

/**
 * Why this player may not vote to cancel right now, or null when they may (3.2). Only its entrants vote, each
 * once, and only while it is open or running. `voterIds` are the players who agree so far.
 */
export function cancelVoteRefusal<Player extends string>(
  tournament: TournamentNow<Player>,
  voterIds: readonly Player[],
  playerId: Player,
): VoteRefusal | null {
  return voteRefusal(tournament, playerId) ?? (voterIds.includes(playerId) ? "alreadyVoted" : null);
}

/** Why this player may not take their vote to cancel back right now, or null when they may. */
export function takeBackVoteRefusal<Player extends string>(
  tournament: TournamentNow<Player>,
  voterIds: readonly Player[],
  playerId: Player,
): VoteRefusal | null {
  return voteRefusal(tournament, playerId) ?? (voterIds.includes(playerId) ? null : "notVoted");
}

// ---------------------------------------------------------------------------------------------------------------
// The matches (3.1, 3.3)
// ---------------------------------------------------------------------------------------------------------------

/** True when a tournament of this many players has a group stage (3.1: "With two entrants there is only the final"). */
export const hasGroupStage = (entrants: number): boolean => entrants > FINALISTS;

/**
 * The matches of the group stage: each entrant plays every other entrant once (3.1). Four entrants play six
 * matches and three play three. Two play none: they go straight to the final.
 *
 * There is no deadline for a match (3.3), so they may be played in any order. The list is in rounds: nobody is in two
 * matches of a round, so with four players two matches can be played at the same time and nobody has to wait.
 */
export function groupPairings<Player extends string>(entrantIds: readonly Player[], settings: TournamentSettings): [Player, Player][] {
  checkEntrants(entrantIds, settings);
  if (!hasGroupStage(entrantIds.length)) return [];
  let left = entrantIds.flatMap((one, index) => entrantIds.slice(index + 1).map((two): [Player, Player] => [one, two]));
  const inRounds: [Player, Player][] = [];
  while (left.length > 0) {
    const busy = new Set<Player>();
    const round = left.filter((pair) => {
      if (pair.some((player) => busy.has(player))) return false;
      pair.forEach((player) => busy.add(player));
      return true;
    });
    inRounds.push(...round);
    left = left.filter((pair) => !round.includes(pair));
  }
  return inRounds;
}

/** Where one match of a tournament stands. */
export type FixtureStatus =
  /** Neither of its two players has started it. */
  | "notStarted"
  /** Started: its two players are picking their teams (2.5). */
  | "drafting"
  /** Both teams are picked: the match is being played, or is ready to be. */
  | "playing"
  /** Over: it was played to the end, or forfeited in the draft or in the match. */
  | "finished"
  /** Over: a player conceded it before it was started (3.3). */
  | "conceded";

/** Each reason a player may not start one of the tournament's matches. */
export type FixtureStartRefusal = "notStarted" | "finished" | "cancelled" | "noSuchMatch" | "notYourMatch" | "matchStarted" | "matchOver";

/**
 * Why this player may not start this match right now, or null when they may (3.3: "Either of the two players
 * starts it"). `fixture` is null when the tournament has no such match. Whether the two players are free to
 * play is the server's to check, the same way as for any challenge (2.1).
 */
export function fixtureStartRefusal<Player extends string>(
  tournament: Pick<TournamentNow<Player>, "state">,
  fixture: { players: readonly [Player, Player]; status: FixtureStatus } | null,
  playerId: Player,
): FixtureStartRefusal | null {
  const idle = notRunning(tournament);
  if (idle) return idle;
  if (!fixture) return "noSuchMatch";
  if (!fixture.players.includes(playerId)) return "notYourMatch";
  if (fixture.status === "drafting" || fixture.status === "playing") return "matchStarted";
  if (fixture.status !== "notStarted") return "matchOver";
  return null;
}

/** Each reason a player may not concede one of the tournament's matches. */
export type ConcedeRefusal = FixtureStartRefusal;

/**
 * Why this player may not concede this match right now, or null when they may (3.3: "A player may concede a
 * match that has not been played; it counts as a forfeit"). A match that has been started is forfeited in the
 * draft or in the match itself instead (1.2, 2.5).
 */
export const concedeRefusal: typeof fixtureStartRefusal = fixtureStartRefusal;

/**
 * How many creatures each of the two players lost in one finished match, for the knockout difference (3.4).
 *
 * `defeated` is how many of each player's creatures were knocked out in the battle, or null when there was
 * no battle. `forfeited` says which of the two forfeited or conceded: "A forfeit counts as losing every
 * creature", so that player lost all `size` of theirs, whatever the battle says. The other player's losses
 * stay as the battle left them.
 */
export function creaturesLost(
  size: number,
  defeated: readonly [number, number] | null,
  forfeited: readonly [boolean, boolean],
): [number, number] {
  if (!Number.isInteger(size) || size < 1) throw new Error("A match size must be a whole number above zero.");
  const each = (index: 0 | 1): number => {
    const count = defeated?.[index] ?? 0;
    if (!Number.isInteger(count) || count < 0 || count > size) throw new Error("A player loses between none and all of their creatures.");
    return forfeited[index] ? size : count;
  };
  return [each(0), each(1)];
}

// ---------------------------------------------------------------------------------------------------------------
// Standings and ties (3.4)
// ---------------------------------------------------------------------------------------------------------------

/** How one finished match ended, as far as the standings need it. */
export interface FixtureResult<Player extends string = string> {
  /**
   * Who won. Null when nobody did: both players forfeited at the same moment (see `standingsOf` and `nextStep`
   * for what that means).
   */
  winnerId: Player | null;
  /** How many creatures each of the two players lost, in the order of the match's `players` (see `creaturesLost`). */
  lost: readonly [number, number];
}

/** One finished match of the group stage. */
export interface GroupResult<Player extends string = string> extends FixtureResult<Player> {
  players: readonly [Player, Player];
}

/** Each step of the tie ladder (3.4), in order. */
export type TieBreak =
  /** Exactly two players were level on points, and one of them won the match between them. */
  | "headToHead"
  /** Their knockout difference across the group stage set them apart. */
  | "knockoutDifference"
  /** A coin flip by the server set them apart. */
  | "coinFlip";

/** One player's line in the standings. */
export interface Standing<Player extends string = string> {
  playerId: Player;
  /** 1 for the top. Players whose tie still stands share a position. */
  position: number;
  /** Group matches of theirs that are over, and how many of those they won and did not win. */
  played: number;
  wins: number;
  losses: number;
  points: number;
  /** Creatures of other players they knocked out, and creatures of their own they lost, across the group stage. */
  knockedOut: number;
  lost: number;
  /** `knockedOut` minus `lost`. */
  knockoutDifference: number;
  /** The other players who are level with them on points. Empty when nobody is. */
  tiedWith: Player[];
  /**
   * What put them where they are among the players level with them on points. Null when nobody is level with
   * them. "stillTied" while nothing has set them apart yet: the tie waits for more results or for the coin.
   */
  tieBreak: TieBreak | "stillTied" | null;
  /** The number the coin gave them, when that is what placed them. Null otherwise. The higher number is placed first. */
  coinFlip: number | null;
}

interface Tier<Player extends string> {
  players: Player[];
  tieBreak: TieBreak | "stillTied";
}

/**
 * The standings of the group stage, top first (3.4).
 *
 * Players are ranked by points. Players level on points are set apart by the tie ladder, in this order:
 * 1. If EXACTLY two players are level, the result of the match between them. With three or more level this
 *    step is skipped, and it is not tried again on two of them who are still level after step 2.
 * 2. Knockout difference across the group stage: creatures knocked out, minus own creatures lost.
 * 3. A coin flip by the server. `coinFlips` are the numbers the server drew and saved, by player; the higher
 *    number is placed first. Because they are saved, the order never changes between two reads. Players who
 *    need the coin and have no number yet share a position, with "stillTied".
 *
 * `results` are the group matches that are over, in any order. Players level on points and on everything
 * else come in the order they joined, which says nothing about who is ahead.
 *
 * Nobody wins a group match only when both players forfeit at the same moment. Neither gets a point, it counts as
 * a match played and not won for both, and it is not played again (3.3). "A forfeit counts as losing every creature"
 * applies to both of them, so the knockout difference of each is unchanged by it.
 *
 * With two entrants there is no group stage (3.1), so nobody is ranked: both are at the top, level, and go
 * straight to the final.
 */
export function standingsOf<Player extends string>(
  entrantIds: readonly Player[],
  results: readonly GroupResult<Player>[],
  coinFlips: ReadonlyMap<Player, number>,
  settings: TournamentSettings,
): Standing<Player>[] {
  checkEntrants(entrantIds, settings);
  const rows = new Map(
    entrantIds.map((playerId): [Player, Omit<Standing<Player>, "position" | "tiedWith" | "tieBreak" | "coinFlip">] => [
      playerId,
      { playerId, played: 0, wins: 0, losses: 0, points: 0, knockedOut: 0, lost: 0, knockoutDifference: 0 },
    ]),
  );
  const rowOf = (playerId: Player) => {
    const row = rows.get(playerId);
    if (!row) throw new Error("A tournament match is between two of its entrants.");
    return row;
  };

  const met = new Set<string>();
  for (const result of results) {
    const [one, two] = result.players;
    const pair = [one, two].sort().join(" ");
    if (one === two || met.has(pair)) throw new Error("In the group stage each entrant plays every other entrant once.");
    met.add(pair);
    if (result.winnerId !== null && !result.players.includes(result.winnerId)) throw new Error("A match is won by one of its two players.");
    for (const index of [0, 1] as const) {
      const row = rowOf(result.players[index]);
      row.played += 1;
      row.lost += result.lost[index];
      row.knockedOut += result.lost[1 - index];
      row.knockoutDifference = row.knockedOut - row.lost;
      if (result.winnerId === row.playerId) {
        row.wins += 1;
        row.points += settings.pointsForWin;
      } else {
        row.losses += 1;
      }
    }
  }

  if (!hasGroupStage(entrantIds.length)) {
    if (results.length > 0) throw new Error("A tournament of two has no group stage.");
    return entrantIds.map((playerId) => ({ ...rowOf(playerId), position: 1, tiedWith: [], tieBreak: null, coinFlip: null }));
  }

  /** The players level on some number, highest number first, each group in the order they joined. */
  const levelOn = (players: readonly Player[], number: (playerId: Player) => number): Player[][] =>
    [...new Set(players.map(number))].sort((a, b) => b - a).map((value) => players.filter((playerId) => number(playerId) === value));

  const byTheCoin = (level: Player[]): Tier<Player>[] => {
    const drawn = level.map((playerId) => coinFlips.get(playerId));
    const settled = drawn.every((draw) => draw !== undefined) && new Set(drawn).size === level.length;
    if (!settled) return [{ players: level, tieBreak: "stillTied" }];
    return [...level].sort((a, b) => coinFlips.get(b)! - coinFlips.get(a)!).map((playerId) => ({ players: [playerId], tieBreak: "coinFlip" }));
  };

  /** The tie ladder, for players level on points. */
  const setApart = (level: Player[]): Tier<Player>[] => {
    if (level.length === 2) {
      const between = results.find((result) => level.every((playerId) => result.players.includes(playerId)));
      if (between && between.winnerId !== null) {
        const winnerId = between.winnerId;
        return [winnerId, ...level.filter((playerId) => playerId !== winnerId)].map((playerId) => ({ players: [playerId], tieBreak: "headToHead" }));
      }
    }
    return levelOn(level, (playerId) => rowOf(playerId).knockoutDifference).flatMap((same) =>
      same.length === 1 ? [{ players: same, tieBreak: "knockoutDifference" as const }] : byTheCoin(same),
    );
  };

  const standings: Standing<Player>[] = [];
  for (const level of levelOn(entrantIds, (playerId) => rowOf(playerId).points)) {
    for (const tier of level.length === 1 ? [{ players: level, tieBreak: null }] : setApart(level)) {
      const position = standings.length + 1;
      for (const playerId of tier.players) {
        standings.push({
          ...rowOf(playerId),
          position,
          tiedWith: level.filter((other) => other !== playerId),
          tieBreak: tier.tieBreak,
          coinFlip: tier.tieBreak === "coinFlip" ? coinFlips.get(playerId)! : null,
        });
      }
    }
  }
  return standings;
}

/** The ties that only the coin can settle now (3.4, step 3): each is a list of players who share a position. */
export function coinFlipsNeeded<Player extends string>(standings: readonly Standing<Player>[]): Player[][] {
  const positions = [...new Set(standings.filter((row) => row.tieBreak === "stillTied").map((row) => row.position))];
  return positions.map((position) => standings.filter((row) => row.position === position).map((row) => row.playerId));
}

/**
 * The server's coin flip (3.4, step 3): one number for each player of each tie, never the same number twice
 * within a tie. The higher number is placed first. The server saves the numbers and shows them to everyone.
 */
export function flipCoins<Player extends string>(ties: readonly (readonly Player[])[], random: Random): { playerId: Player; number: number }[] {
  return ties.flatMap((tie) => {
    const numbers: number[] = [];
    for (const _player of tie) {
      let drawn = random();
      // Two equal numbers would leave the tie standing, so one of them is drawn again.
      for (let tries = 0; numbers.includes(drawn) && tries < 100; tries += 1) drawn = random();
      if (numbers.includes(drawn)) throw new Error("The coin kept landing the same way.");
      numbers.push(drawn);
    }
    return tie.map((playerId, index) => ({ playerId, number: numbers[index] }));
  });
}

/**
 * The two players of the final: the top two of the standings (3.1). Null while a tie that decides who they
 * are still stands. With two entrants it is simply the two of them.
 */
export function finalistsOf<Player extends string>(standings: readonly Standing<Player>[]): [Player, Player] | null {
  const top = standings.filter((row) => row.position <= FINALISTS);
  return top.length === FINALISTS ? [top[0].playerId, top[1].playerId] : null;
}

/** How many matches of the final a finalist must win to take the title: more than half of them (3.1). */
export function finalWinsNeeded(settings: TournamentSettings): number {
  checkSettings(settings);
  return Math.floor(settings.finalMatches / 2) + 1;
}

/**
 * The champion: the finalist who has won enough matches of the final (3.1, 3.5). Null while nobody has.
 * `winnerIds` are the winners of the final's matches that are over; null for one that nobody won.
 */
export function championOf<Player extends string>(
  finalists: readonly [Player, Player],
  winnerIds: readonly (Player | null)[],
  settings: TournamentSettings,
): Player | null {
  const needed = finalWinsNeeded(settings);
  return finalists.find((playerId) => winnerIds.filter((winnerId) => winnerId === playerId).length >= needed) ?? null;
}

/**
 * The final standings, which are kept for good (3.5): the champion, then the other finalist, then everyone
 * else as the group stage left them. Every other number on a line is still the group stage's.
 */
export function finalStandingsOf<Player extends string>(
  groupStandings: readonly Standing<Player>[],
  finalists: readonly [Player, Player],
  championId: Player,
): Standing<Player>[] {
  if (!finalists.includes(championId)) throw new Error("The champion is one of the two finalists.");
  const lineOf = (playerId: Player) => {
    const line = groupStandings.find((row) => row.playerId === playerId);
    if (!line) throw new Error("A finalist is one of the tournament's entrants.");
    return line;
  };
  const runnerUpId = finalists[0] === championId ? finalists[1] : finalists[0];
  return [
    { ...lineOf(championId), position: 1 },
    { ...lineOf(runnerUpId), position: 2 },
    ...groupStandings.filter((row) => !finalists.includes(row.playerId)),
  ];
}

// ---------------------------------------------------------------------------------------------------------------
// Moving on (3.1)
// ---------------------------------------------------------------------------------------------------------------

/** One match of a tournament as these rules read it. `result` is null until the match is over. */
export interface FixtureNow<Player extends string = string> {
  stage: Stage;
  players: readonly [Player, Player];
  result: FixtureResult<Player> | null;
}

/** What a running tournament is due next. */
export type NextStep<Player extends string = string> =
  /** Nothing: a match is still to be played. */
  | { step: "wait" }
  /** The group stage is over and these ties need the coin (3.4, step 3). Flip it, save it, and ask again. */
  | { step: "flipCoins"; ties: Player[][] }
  /** A match of the final is due between these two. Add it, and ask again. */
  | { step: "addFinal"; players: [Player, Player] }
  /** The final has been won. Save the champion and the final standings: the tournament is finished (3.5). */
  | { step: "finish"; championId: Player; standings: Standing<Player>[] };

/** The matches of the group stage that are over, as the standings read them. */
export function groupResultsOf<Player extends string>(fixtures: readonly FixtureNow<Player>[]): GroupResult<Player>[] {
  return fixtures.flatMap((fixture) => (fixture.stage === "group" && fixture.result ? [{ players: fixture.players, ...fixture.result }] : []));
}

/**
 * True once every match of the group stage is over (3.1). A tournament of two has no group stage, so it is
 * true for them from the start.
 */
export const groupStageComplete = (fixtures: readonly FixtureNow[]): boolean =>
  fixtures.every((fixture) => fixture.stage !== "group" || fixture.result !== null);

/**
 * What a running tournament is due next, from its matches as they stand (3.1). The server calls it, does the
 * one step it names, and calls it again until the answer is "wait" or "finish".
 *
 * - While a group match is still to be played, nothing.
 * - When the group stage is over, any tie that is left is settled by the coin, and then the final is added
 *   between the top two. With two entrants the final is due at once.
 * - When a match of the final is over, the champion is whoever has won enough of the final's matches.
 *
 * Nobody wins a match of the final only when both finalists forfeit at the same moment. That match counts for
 * neither and is played again, because a tournament must have a champion (3.3).
 */
export function nextStep<Player extends string>(
  entrantIds: readonly Player[],
  fixtures: readonly FixtureNow<Player>[],
  coinFlips: ReadonlyMap<Player, number>,
  settings: TournamentSettings,
): NextStep<Player> {
  if (!groupStageComplete(fixtures)) return { step: "wait" };
  const standings = standingsOf(entrantIds, groupResultsOf(fixtures), coinFlips, settings);
  const finals = fixtures.filter((fixture) => fixture.stage === "final");

  if (finals.length === 0) {
    const ties = hasGroupStage(entrantIds.length) ? coinFlipsNeeded(standings) : [];
    if (ties.length > 0) return { step: "flipCoins", ties };
    const players = finalistsOf(standings);
    if (!players) throw new Error("A finished group stage must have a top two.");
    return { step: "addFinal", players };
  }

  if (finals.some((fixture) => fixture.result === null)) return { step: "wait" };
  const finalists = finals[0].players;
  const championId = championOf(finalists, finals.map((fixture) => fixture.result!.winnerId), settings);
  if (championId === null) return { step: "addFinal", players: [finalists[0], finalists[1]] };
  return { step: "finish", championId, standings: finalStandingsOf(standings, finalists, championId) };
}

function checkSettings(settings: TournamentSettings): void {
  const whole = (count: number) => Number.isInteger(count) && count > 0;
  if (!whole(settings.fewestEntrants) || settings.fewestEntrants < FINALISTS) {
    throw new Error(`A tournament needs at least ${FINALISTS} players, to have a final.`);
  }
  if (!whole(settings.mostEntrants) || settings.mostEntrants < settings.fewestEntrants) {
    throw new Error("The most players a tournament can have must be at least the fewest.");
  }
  if (!(settings.pointsForWin > 0)) throw new Error("A win must be worth more than nothing.");
  if (!whole(settings.finalMatches) || settings.finalMatches % 2 === 0) {
    throw new Error("The final must be an odd number of matches, so that one finalist wins more than half of them.");
  }
}

function checkEntrants(entrantIds: readonly string[], settings: TournamentSettings): void {
  checkSettings(settings);
  if (entrantIds.length < settings.fewestEntrants || entrantIds.length > settings.mostEntrants) {
    throw new Error(`A tournament has ${settings.fewestEntrants} to ${settings.mostEntrants} players.`);
  }
  if (new Set(entrantIds).size !== entrantIds.length) throw new Error("A player is in a tournament once.");
}
