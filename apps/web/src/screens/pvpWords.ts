import type { FunctionReturnType } from "convex/server";
import type { api } from "../../../../convex/_generated/api";

// Everything the PvP screens say about challenges, the draft, how a match ended and the record, in a player's
// words. The design is docs/design/pvp.md sections 1 and 2. Nothing here works out a result, a chance or a
// limit: each function only puts what the server sent into a sentence. The one thing read from the browser is
// its clock, to say how long is left until a moment the server named. Whether anything is in time is always
// decided by the server.

/** The server's answers, as the PvP screens are sent them. */
export type Challenges = NonNullable<FunctionReturnType<typeof api.challenges.mine>>;
export type Challenge = NonNullable<Challenges["incoming"]>;
export type WagerLimits = Challenges["wagerLimits"];
export type Challengeable = NonNullable<FunctionReturnType<typeof api.challenges.challengeable>>;
export type ChallengeablePlayer = Challengeable["players"][number];
export type DraftView = NonNullable<FunctionReturnType<typeof api.draft.mine>>;
export type DraftBegun = Exclude<DraftView, { state: "notBegun" }>;
export type DraftForfeit = NonNullable<DraftBegun["forfeit"]>;
export type MatchView = NonNullable<FunctionReturnType<typeof api.matches.view>>;
export type MatchBegun = Exclude<MatchView, { status: "notStarted" }>;
export type MatchResult = NonNullable<MatchBegun["result"]>;
export type RecordView = NonNullable<FunctionReturnType<typeof api.record.mine>>;
export type RecordContest = RecordView["recent"][number];
/** One of the two players of a draft or a match: "A" or "B". */
export type Side = DraftBegun["youAre"];

// ---------------------------------------------------------------------------------------------------------------
// Small words used everywhere
// ---------------------------------------------------------------------------------------------------------------

/** "3v3". */
export const versus = (size: number) => `${size}v${size}`;
/** "10 energy". */
export const energy = (amount: number) => `${amount} energy`;
const counted = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;
const secondsWord = (seconds: number) => counted(seconds, "second", "seconds");
/** "1v1", "1v1 or 2v2", "1v1, 2v2 or 3v3". */
export function sizesWords(sizes: readonly number[]): string {
  const names = sizes.map(versus);
  return names.length <= 1 ? (names[0] ?? "") : `${names.slice(0, -1).join(", ")} or ${names[names.length - 1]}`;
}

const two = (part: number) => String(part).padStart(2, "0");
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** A moment the server named as a time on the player's own clock: "14:03:20". */
export function timeOfDay(moment: number): string {
  const at = new Date(moment);
  return `${two(at.getHours())}:${two(at.getMinutes())}:${two(at.getSeconds())}`;
}

/** A moment the server named as a day and a time on the player's own clock: "15 January 2027 at 14:03". */
export function dayAndTime(moment: number): string {
  const at = new Date(moment);
  return `${at.getDate()} ${MONTHS[at.getMonth()]} ${at.getFullYear()} at ${two(at.getHours())}:${two(at.getMinutes())}`;
}

/** Whole seconds from this clock's now until a moment the server named, never below zero. For showing only. */
export const secondsLeft = (until: number, now: number) => Math.max(0, Math.ceil((until - now) / 1000));
/** True once a moment the server named has passed by this clock. The server alone decides what that means. */
export const hasPassed = (until: number, now: number) => now >= until;

/** Who did something: the player reading the screen, or the other player. */
type Who = "you" | "them";
/** Who won, as the server said it: the player reading, the other player, or nobody. */
export type Winner = Who | null;

// ---------------------------------------------------------------------------------------------------------------
// The lobby: wager limits, who can be challenged, and offers (2.1 to 2.4)
// ---------------------------------------------------------------------------------------------------------------

/** The two wager caps and where the player stands against the daily one, as the server sent them. */
export function wagerLimitWords(limits: WagerLimits): string[] {
  const perMatch =
    limits.perMatchCap === null
      ? "There is no limit on what you can wager on one match."
      : `The most you can wager on one match is ${energy(limits.perMatchCap)}.`;
  const perDay =
    limits.perDayCap === null || limits.leftToday === null
      ? `There is no limit on what you can wager in one day. You have wagered ${energy(limits.wageredToday)} today.`
      : `The most you can wager in one day is ${energy(limits.perDayCap)}. You have wagered ${energy(limits.wageredToday)} today, so you can wager ${energy(limits.leftToday)} more.`;
  return [perMatch, perDay, "A wager can also never be more energy than either player has. Zero is always allowed."];
}

/**
 * True when the server's reason was an open challenge whose time has passed by this clock. Nothing tells the
 * screen when an offer lapses, so the reason it was sent may be out of date, and the player may try.
 */
export const reasonIsOutOfDate = (player: Pick<ChallengeablePlayer, "busyUntil">, now: number) =>
  player.busyUntil !== null && hasPassed(player.busyUntil, now);

/** True when the form may offer this player: the server says so, or its reason is out of date. The server still decides. */
export const canTry = (player: Pick<ChallengeablePlayer, "canChallenge" | "busyUntil" | "sizes">, now: number) =>
  player.sizes.length > 0 && (player.canChallenge || reasonIsOutOfDate(player, now));

/** What the list of players says about one of them: that they can be challenged, or the server's reason why not. */
export function playerLine(player: Omit<ChallengeablePlayer, "playerId" | "displayName">, now: number): string {
  if (player.canChallenge) {
    return `Can be challenged at ${sizesWords(player.sizes)}. The highest wager the two of you could agree right now is ${energy(player.highestWager)}.`;
  }
  const reason = player.reason ?? "The server did not say why.";
  if (player.busyUntil === null) return `Cannot be challenged right now. ${reason}`;
  if (reasonIsOutOfDate(player, now)) return `${reason} That challenge has run out of time by now, so you can try.`;
  return `Cannot be challenged right now. ${reason} That challenge lapses at ${timeOfDay(player.busyUntil)} if nobody answers it.`;
}

/** What the form says about the wager for the chosen player. */
export const highestWagerWords = (name: string, highestWager: number) =>
  `You and ${name} could agree at most ${energy(highestWager)} right now.`;

/** How long an offer waits, as the server's setting. */
export const offerTimeWords = (offerSeconds: number) =>
  `An offer waits ${secondsWord(offerSeconds)} for an answer and then lapses. Declining or letting it lapse costs nothing.`;

/** What an offer is about, in a few words. Where there is room, the whole sentence is `offerWords`. */
export function offerHeadline(challenge: Pick<Challenge, "opponent" | "yourTurn">, sentByYou: boolean): string {
  const name = challenge.opponent.displayName;
  if (!challenge.yourTurn) return `Waiting for ${name}`;
  return sentByYou ? `${name} wants another wager` : `${name} challenges you`;
}

/** One offer on the table: who it is with, the size, the wager, and whose answer it is waiting for. */
export function offerWords(challenge: Pick<Challenge, "opponent" | "size" | "wager" | "yourTurn">, sentByYou: boolean): string {
  const name = challenge.opponent.displayName;
  const terms = `${versus(challenge.size)}, wager ${energy(challenge.wager)} each`;
  if (sentByYou) {
    return challenge.yourTurn
      ? `${name} countered your challenge. The offer is now ${terms}. It is waiting for your answer.`
      : `You challenged ${name}. The offer is ${terms}. It is waiting for ${name}'s answer.`;
  }
  return challenge.yourTurn
    ? `${name} challenges you. The offer is ${terms}. It is waiting for your answer.`
    : `${name} challenged you and you countered. The offer is now ${terms}. It is waiting for ${name}'s answer.`;
}

/** When an offer lapses, with what is left by this clock. */
export function lapseWords(answerBy: number | null, now: number): string {
  if (answerBy === null) return "";
  if (hasPassed(answerBy, now)) return "This offer has run out of time. It cost nothing.";
  return `It lapses at ${timeOfDay(answerBy)} if nobody answers: ${secondsWord(secondsLeft(answerBy, now))} left.`;
}

/** What accepting an offer does, said before the player accepts (2.4). */
export const acceptCostWords = (wager: number) =>
  wager === 0
    ? "Nothing is wagered. Once you accept, leaving the draft or the match is a forfeit and counts as a loss."
    : `If you accept, ${energy(wager)} is held from each of you at once, and the winner takes both. Once you accept, leaving the draft or the match is a forfeit.`;

// ---------------------------------------------------------------------------------------------------------------
// Wagers, forfeits and warnings, for the draft and the match alike (1.2, 2.4, 2.6)
// ---------------------------------------------------------------------------------------------------------------

/** The wager while it is held. */
export const heldWagerWords = (wager: number) =>
  wager === 0 ? "Nothing is wagered." : `Wager: ${energy(wager)} each, already held from both of you. The winner takes both.`;

/** The warning beside the button that forfeits: what pressing it costs. `act` is "Leaving the draft" or "Giving up". */
export const forfeitWarning = (act: string, wager: number, name: string) =>
  wager === 0
    ? `${act} forfeits the match: it counts as a loss for you and a win for ${name}. Nothing is wagered.`
    : `${act} forfeits the match: you lose, and ${name} takes both wagers, ${energy(wager)} from each player.`;

/** Asked before a player leaves a draft, gives up a match or concedes one (#332). `act` is what it cannot undo. */
export const sureWords = (act: string) => `Are you sure? ${act} cannot be undone.`;

/** What happened to the two held wagers, from who the server says won (2.6). */
export function wagerOutcomeWords(wager: number, winner: Winner, name: string): string {
  if (wager === 0) return "Nothing was wagered, so no energy moved.";
  if (winner === "you") {
    return `You took both wagers, ${energy(wager)} from each player. Like all energy, it is gone at your next daily reset.`;
  }
  if (winner === "them") return `${name} took both wagers, ${energy(wager)} from each player.`;
  return `Each of you got your own ${energy(wager)} back.`;
}

/** Who forfeited and what they did, then who won, as the server said it. */
function forfeitSentences(by: readonly { who: Who; did: string }[], winner: Winner, name: string): string[] {
  const lines = by.map(({ who, did }) => `${who === "you" ? "You" : name} ${did}.`);
  if (winner === null) return [...lines, "Both of you forfeited at the same moment, so nobody won."];
  return [...lines, winner === "you" ? "That is a forfeit, so you won." : `That is a forfeit, so ${name} won.`];
}

// ---------------------------------------------------------------------------------------------------------------
// The draft (2.5)
// ---------------------------------------------------------------------------------------------------------------

const otherSide = (side: Side): Side => (side === "A" ? "B" : "A");

/** The result of the coin flip. */
export function coinFlipWords(view: Pick<DraftBegun, "youAre" | "opponent">): string {
  const name = view.opponent.displayName;
  return view.youAre === "A"
    ? `The server flipped a coin: you are player A and ${name} is player B.`
    : `The server flipped a coin: ${name} is player A and you are player B.`;
}

/** The order of the picks, or that both pick in secret. */
export function pickOrderWords(view: Pick<DraftBegun, "order" | "youAre" | "opponent">): string {
  if (view.order === null) {
    return "Both of you pick in secret at the same time. The two creatures are shown together once both of you have picked.";
  }
  const names = view.order.map((side) => (side === view.youAre ? "you" : view.opponent.displayName));
  return `The order of the picks: ${names.join(", ")}. A pick is shown to the other player as soon as it is made.`;
}

/** How many picks each player has made, as the server counted them. */
export function picksMadeWords(view: Pick<DraftBegun, "picksMade" | "youAre" | "opponent" | "size">): string {
  const yours = view.picksMade[view.youAre];
  const theirs = view.picksMade[otherSide(view.youAre)];
  return `You have picked ${yours} of ${view.size}. ${view.opponent.displayName} has picked ${theirs} of ${view.size}.`;
}

/** True when the other player has made every pick they have, as the server counted them. */
export const theyHaveLockedIn = (view: Pick<DraftBegun, "picksMade" | "youAre" | "size">) =>
  view.picksMade[otherSide(view.youAre)] >= view.size;

/** Whose pick it is. */
export function whosePickWords(view: Pick<DraftBegun, "yourPick" | "secret" | "picksMade" | "youAre" | "opponent" | "size">): string {
  const name = view.opponent.displayName;
  if (!view.secret) return view.yourPick ? "It is your pick." : `It is ${name}'s pick. Waiting for ${name}.`;
  if (!view.yourPick) return `You have locked in your pick. Waiting for ${name}.`;
  return theyHaveLockedIn(view)
    ? `Pick your creature now. ${name} has locked in a pick.`
    : `Pick your creature now. ${name} has not picked yet.`;
}

/** What the other player's team says while a secret pick is hidden. */
export const hiddenPickWords = (view: Pick<DraftBegun, "picksMade" | "youAre" | "opponent" | "size">) =>
  theyHaveLockedIn(view)
    ? `${view.opponent.displayName} has locked in a pick. You will see it once both of you have picked.`
    : `${view.opponent.displayName} has not picked yet. You will see the pick once both of you have picked.`;

/** How long a pick has, when this one ends, and what missing it costs. */
export function pickTimeWords(pickBy: number, pickSeconds: number, now: number): string {
  const left = hasPassed(pickBy, now) ? "The time is up." : `${secondsWord(secondsLeft(pickBy, now))} left.`;
  return `Each pick has ${secondsWord(pickSeconds)}. This pick ends at ${timeOfDay(pickBy)}. ${left} A pick that is not made in time forfeits the match.`;
}

const DRAFT_FORFEITS: Record<DraftForfeit["by"][number]["reason"], string> = {
  missedPick: "did not pick in time",
  left: "left the draft",
  cannotField: "could no longer bring a full team",
};

/** Who the server says won a forfeited draft. */
const draftWinner = (forfeit: Pick<DraftForfeit, "winnerId">, opponentId: string): Winner =>
  forfeit.winnerId === null ? null : forfeit.winnerId === opponentId ? "them" : "you";

/**
 * A forfeited draft: who forfeited, why, who won, and what happened to the wagers. While the forfeit is not
 * saved yet the wagers have not been paid, and the last line says so.
 */
export function draftForfeitWords(view: Pick<DraftBegun, "opponent" | "wager">, forfeit: DraftForfeit): string[] {
  const { playerId, displayName: name } = view.opponent;
  const winner = draftWinner(forfeit, playerId);
  const by = forfeit.by.map((each) => ({ who: each.playerId === playerId ? ("them" as const) : ("you" as const), did: DRAFT_FORFEITS[each.reason] }));
  const wagers = forfeit.saved ? wagerOutcomeWords(view.wager, winner, name) : "The server is settling the wagers now.";
  return [...forfeitSentences(by, winner, name), wagers];
}

// ---------------------------------------------------------------------------------------------------------------
// The match (1.1, 1.2, 2.6)
// ---------------------------------------------------------------------------------------------------------------

/** Whose turn it is, by player. `creature` is what the creature to move is called. */
export const turnWords = (yours: boolean, creature: string, name: string) =>
  yours
    ? `It is your turn: ${creature} is to move.`
    : `It is ${name}'s turn: ${creature} is to move. You can move again when it is one of your creatures' turn.`;

/** How long a turn has, when this one ends, and what happens if it runs out. */
export function turnTimeWords(endsAt: number, turnSeconds: number, now: number): string {
  const left = hasPassed(endsAt, now) ? "The time is up, so the server skips this turn." : `${secondsWord(secondsLeft(endsAt, now))} left.`;
  return `Each turn has ${secondsWord(turnSeconds)}. This turn ends at ${timeOfDay(endsAt)}. ${left} A turn that runs out of time is skipped.`;
}

/** Each player's timed-out turns in a row, against the number that forfeits. All three numbers are the server's. */
export function timedOutWords(inARow: Record<Side, number>, youAre: Side, toForfeit: number, name: string): string {
  return (
    `Turns in a row that ran out of time: you ${inARow[youAre]} of ${toForfeit}, ${name} ${inARow[otherSide(youAre)]} of ${toForfeit}. ` +
    `A player who lets ${counted(toForfeit, "turn", "turns")} in a row run out forfeits the match. One real move sets the count back to zero.`
  );
}

type MatchForfeitReason = MatchResult["forfeitedBy"][number]["reason"];
/** What a player did to forfeit a match. `turns` is the server's number of timed-out turns that forfeits, when it was sent. */
const MATCH_FORFEITS: Record<MatchForfeitReason, (turns?: number) => string> = {
  gaveUp: () => "gave up",
  timedOut: (turns) =>
    turns === undefined ? "let too many turns in a row run out of time" : `let ${counted(turns, "turn", "turns")} in a row run out of time`,
  cannotField: () => "could not field a full team when the match was to start",
};

/** How a match ended: who won and how, then what happened to the wagers. */
export function matchResultWords(view: Pick<MatchBegun, "opponent" | "wager" | "timedOutTurnsToForfeit">, result: MatchResult): string[] {
  const { playerId, displayName: name } = view.opponent;
  const winner: Winner = result.youWon === null ? null : result.youWon ? "you" : "them";
  const wagers = wagerOutcomeWords(view.wager, winner, name);
  if (result.how === "played") {
    const played =
      winner === "you"
        ? `You won. Every one of ${name}'s creatures was defeated.`
        : winner === "them"
          ? `${name} won. Every one of your creatures was defeated.`
          : "The match is over. Nobody won.";
    return [played, wagers];
  }
  const by = result.forfeitedBy.map((each) => ({
    who: each.playerId === playerId ? ("them" as const) : ("you" as const),
    did: MATCH_FORFEITS[each.reason](view.timedOutTurnsToForfeit),
  }));
  return [...forfeitSentences(by, winner, name), wagers];
}

/** What the result says about creatures and progress after any match (2.6). */
export const AFTER_MATCH = "Every creature is back at full Health. A PvP match gives no EX and no capture.";

// ---------------------------------------------------------------------------------------------------------------
// The record (2.6)
// ---------------------------------------------------------------------------------------------------------------

const winsAndLosses = (tally: { wins: number; losses: number }) =>
  `${counted(tally.wins, "win", "wins")} and ${counted(tally.losses, "loss", "losses")}`;

/** A player's wins and losses against everyone, as the server counted them. */
export const totalWords = (record: Pick<RecordView, "total" | "yours" | "player">) =>
  `${record.yours ? "You have" : `${record.player.displayName} has`} ${winsAndLosses(record.total)} in all.`;

/** One row of a record: the wins and losses against one other player. */
export const againstWords = (row: RecordView["against"][number]) => `Against ${row.displayName}: ${winsAndLosses(row)}.`;

/** What a player did to forfeit a contest on the record. The same reason can end a draft or a match. */
function recordForfeitWords(how: RecordContest["how"], reason: RecordContest["forfeitedBy"][number]["reason"]): string {
  if (reason === "missedPick") return "did not pick in time in the draft";
  if (reason === "left") return "left the draft";
  if (reason === "conceded") return "conceded the tournament match before it was started";
  if (reason === "cannotField") return how === "draftForfeited" ? "could no longer bring a full team in the draft" : MATCH_FORFEITS.cannotField();
  return MATCH_FORFEITS[reason]();
}

/**
 * One finished contest on a record, told from the side of the player whose record it is: what it counts as,
 * against whom, the size and the wager, how it ended, and when. What it counts as is the server's word.
 */
export function contestWords(contest: RecordContest, record: Pick<RecordView, "player" | "yours"> | { yours: true; wager?: false }): string {
  const subject = record.yours ? "You" : record.player.displayName;
  const opponent = contest.opponent.displayName;
  const forfeiters = contest.forfeitedBy.map((each) => ({
    name: each.playerId === contest.opponent.playerId ? opponent : subject,
    did: recordForfeitWords(contest.how, each.reason),
  }));
  const both = forfeiters.length > 1;
  const counts =
    contest.result === "win"
      ? `${subject} won against ${opponent}`
      : contest.result === "none"
        ? `${subject} and ${opponent} both forfeited, so it counts for neither`
        : both
          ? `${subject} and ${opponent} both forfeited, so it counts as a loss for each`
          : `${subject} lost to ${opponent}`;
  const how = contest.how === "played" ? "It was played to the end." : forfeiters.map(({ name, did }) => `${name} ${did}.`).join(" ");
  const wager = "wager" in record ? "" : `, wager ${energy(contest.wager)} each`;
  return `${counts}: ${versus(contest.size)}${wager}. ${how} It ended on ${dayAndTime(contest.endedAt)}.`;
}
