// Challenging another player and agreeing a wager: who may be challenged, what a challenge may offer,
// who may answer it and how, and when an offer has run out.
// The rules are in docs/design/pvp.md section 2 (D-73, settles #61). Section numbers below point there.
//
// Nothing here knows about the database. The server looks the two players up and passes in what these rules
// need. The numbers live with the server's challenge settings.
//
// "You" is always the player who is acting (sending, countering or accepting) and "they" is the other one,
// so the same checks serve every step.

export interface ChallengeSettings {
  /** The match sizes a challenge can name: 1 for 1v1, 2 for 2v2, 3 for 3v3 (2.2). */
  sizes: readonly number[];
  /** How long an offer waits for its answer before it lapses, in seconds (2.3). */
  offerSeconds: number;
  /**
   * The most one player may wager on one match (2.2, D-35). Null while no cap is set:
   * a wager is then limited only by energy and by the daily cap.
   */
  perMatchCap: number | null;
  /**
   * The most one player may wager in one day of their own, over all their matches (2.2, D-35, D-78).
   * Null while no cap is set. What a player has left of it is worked out in ./wagerCaps.ts.
   */
  perDayCap: number | null;
}

/** What the rules need to know about one of the two players at this moment. */
export interface Contender {
  id: string;
  /** True while they are online (2.1, D-33). */
  online: boolean;
  /** True while they have a fight they have not finished (2.1). */
  inFight: boolean;
  /**
   * True from the moment a challenge of theirs is accepted until its match is over.
   * That covers the draft and the match itself (2.1, 2.4).
   */
  inMatch: boolean;
  /** True while they are part of a challenge nobody has accepted yet, whoever sent it (2.1). */
  inChallenge: boolean;
  /** How many creatures they own, have not released, and that can fight (2.2). */
  creatures: number;
  /** The energy they have right now. Below zero is energy owed. */
  energy: number;
  /** How much more they may wager today under the daily cap (2.2, D-35). Null while there is no daily cap. */
  leftOfDailyCap: number | null;
}

/** What a challenge names (2.2). */
export interface Offer {
  /** How many creatures each player brings. */
  size: number;
  /** The energy each player puts in. */
  wager: number;
}

/** Each reason you may not be in a challenge with them at all (2.1). */
export type WhoRefusal =
  | "yourself"
  | "youInFight"
  | "youInMatch"
  | "youInChallenge"
  | "theyAreOffline"
  | "theyInFight"
  | "theyInMatch"
  | "theyInChallenge";

/** Each reason a size cannot be offered (2.2). */
export type SizeRefusal = "noSuchSize" | "youHaveTooFewCreatures" | "theyHaveTooFewCreatures";

/** Each reason a wager cannot be offered (2.2). */
export type WagerRefusal =
  | "wagerNotWhole"
  | "wagerAbovePerMatchCap"
  | "wagerAboveYourEnergy"
  | "wagerAboveTheirEnergy"
  | "wagerAboveYourDailyCap"
  | "wagerAboveTheirDailyCap";

/** Each reason a new challenge is refused. The server turns it into a sentence for the player. */
export type ChallengeRefusal = WhoRefusal | SizeRefusal | WagerRefusal;

/** Each reason an offer that was fine when it was made can no longer be accepted (2.2, 2.4). */
export type ReadyRefusal = "youInFight" | "theyAreOffline" | "theyInFight" | SizeRefusal | WagerRefusal;

/**
 * Why you may not challenge them right now, or null when you may (2.1).
 *
 * Anyone else who is online and not already in a fight, a draft or another challenge can be challenged.
 * A player has at most one challenge open at a time, so the same three things stop you from sending one.
 * Your own reasons come first, in the order written here; the first that applies is returned.
 */
export function whoRefusal(you: Contender, they: Contender): WhoRefusal | null {
  if (you.id === they.id) return "yourself";
  if (you.inFight) return "youInFight";
  if (you.inMatch) return "youInMatch";
  if (you.inChallenge) return "youInChallenge";
  if (!they.online) return "theyAreOffline";
  if (they.inFight) return "theyInFight";
  if (they.inMatch) return "theyInMatch";
  if (they.inChallenge) return "theyInChallenge";
  return null;
}

/**
 * Why this size cannot be offered, or null when it can (2.2).
 * Both players bring exactly that many creatures, so both must own at least that many.
 */
export function sizeRefusal(size: number, you: Contender, they: Contender, settings: ChallengeSettings): SizeRefusal | null {
  checkSettings(settings);
  if (!settings.sizes.includes(size)) return "noSuchSize";
  if (you.creatures < size) return "youHaveTooFewCreatures";
  if (they.creatures < size) return "theyHaveTooFewCreatures";
  return null;
}

/** The sizes you could offer them right now, smallest first (2.2). */
export function sizesOnOffer(you: Contender, they: Contender, settings: ChallengeSettings): number[] {
  checkSettings(settings);
  return [...settings.sizes].sort((a, b) => a - b).filter((size) => sizeRefusal(size, you, they, settings) === null);
}

/**
 * Why this wager cannot be offered, or null when it can (2.2).
 *
 * A wager is a whole number of energy. Zero is always allowed, even for a player who owes energy.
 * Above zero it can never be more than the per-match cap, either player's energy at that moment,
 * or what either player has left of the daily cap. The first reason that applies, in that order, is returned.
 */
export function wagerRefusal(wager: number, you: Contender, they: Contender, settings: ChallengeSettings): WagerRefusal | null {
  checkSettings(settings);
  if (!Number.isInteger(wager) || wager < 0) return "wagerNotWhole";
  if (wager === 0) return null;
  if (settings.perMatchCap !== null && wager > settings.perMatchCap) return "wagerAbovePerMatchCap";
  if (wager > you.energy) return "wagerAboveYourEnergy";
  if (wager > they.energy) return "wagerAboveTheirEnergy";
  if (you.leftOfDailyCap !== null && wager > you.leftOfDailyCap) return "wagerAboveYourDailyCap";
  if (they.leftOfDailyCap !== null && wager > they.leftOfDailyCap) return "wagerAboveTheirDailyCap";
  return null;
}

/** The largest wager the two of you could agree right now (2.2). Never below zero, since zero is always allowed. */
export function highestWager(you: Contender, they: Contender, settings: ChallengeSettings): number {
  checkSettings(settings);
  const limits = [you.energy, they.energy];
  for (const limit of [settings.perMatchCap, you.leftOfDailyCap, they.leftOfDailyCap]) {
    if (limit !== null) limits.push(limit);
  }
  return Math.max(0, Math.floor(Math.min(...limits)));
}

/**
 * Why you may not send them this challenge right now, or null when you may.
 * Who is checked first (2.1), then the size, then the wager (2.2).
 */
export function challengeRefusal(
  you: Contender,
  they: Contender,
  offer: Offer,
  settings: ChallengeSettings,
): ChallengeRefusal | null {
  return (
    whoRefusal(you, they) ?? sizeRefusal(offer.size, you, they, settings) ?? wagerRefusal(offer.wager, you, they, settings)
  );
}

/**
 * Why an offer can no longer be accepted although it was fine when it was made, or null when it still can.
 *
 * Up to a minute passes between an offer and its answer. In that time the other player may have closed the
 * game (2.1), and either player may have walked into a fight (2.1), released a creature (2.2) or spent energy
 * (2.2). Everything is checked again at the moment of accepting, because that is when both wagers are held (2.4).
 */
export function readyRefusal(you: Contender, they: Contender, offer: Offer, settings: ChallengeSettings): ReadyRefusal | null {
  if (you.inFight) return "youInFight";
  if (!they.online) return "theyAreOffline";
  if (they.inFight) return "theyInFight";
  return sizeRefusal(offer.size, you, they, settings) ?? wagerRefusal(offer.wager, you, they, settings);
}

/** Where a challenge stands. It is open until someone accepts it; a declined, withdrawn or lapsed one is gone (2.3). */
export type ChallengeState = "open" | "accepted";

/** What the rules need to know about a challenge to judge an answer to it. */
export interface ChallengeNow {
  challengerId: string;
  challengedId: string;
  state: ChallengeState;
  /** The wager on offer right now. */
  wager: number;
  /** Who must answer the offer on the table. Missing once the challenge is accepted. */
  awaitingId?: string;
  /** The moment the offer on the table lapses, in milliseconds. Missing once the challenge is accepted. */
  answerBy?: number;
}

/** The moment an offer made at `offeredAt` lapses, in milliseconds (2.3). */
export function answerBy(offeredAt: number, settings: ChallengeSettings): number {
  checkSettings(settings);
  return offeredAt + settings.offerSeconds * 1000;
}

/**
 * True once an offer has had no answer for the whole time allowed (2.3).
 * An answer has to arrive before that moment: one that arrives exactly on it is too late.
 */
export function hasLapsed(challenge: ChallengeNow, now: number): boolean {
  return challenge.state === "open" && challenge.answerBy !== undefined && now >= challenge.answerBy;
}

/** True while a challenge still counts: it is accepted, or it is open and has not lapsed (2.1, 2.3). */
export function isLive(challenge: ChallengeNow, now: number): boolean {
  return !hasLapsed(challenge, now);
}

/** Each reason a player may not answer a challenge. */
export type AnswerRefusal = "notPartOfIt" | "alreadyAccepted" | "lapsed" | "notYourTurn";

/**
 * Why this player may not accept, decline or counter right now, or null when they may (2.3).
 * Only the player the offer on the table is waiting for can answer it, and only before it lapses.
 */
export function answerRefusal(challenge: ChallengeNow, playerId: string, now: number): AnswerRefusal | null {
  if (playerId !== challenge.challengerId && playerId !== challenge.challengedId) return "notPartOfIt";
  if (challenge.state === "accepted") return "alreadyAccepted";
  if (hasLapsed(challenge, now)) return "lapsed";
  if (playerId !== challenge.awaitingId) return "notYourTurn";
  return null;
}

/** Each reason a player may not accept an offer. */
export type AcceptRefusal = AnswerRefusal | "offerChanged";

/**
 * Why this player may not accept the offer they say they saw, or null when they may (2.3).
 *
 * `seenWager` is the wager the player was looking at when they accepted. If a counter-offer arrived in
 * between, the two differ and nothing is agreed: both players must agree the same wager (D-35).
 */
export function acceptRefusal(challenge: ChallengeNow, playerId: string, seenWager: number, now: number): AcceptRefusal | null {
  return answerRefusal(challenge, playerId, now) ?? (seenWager === challenge.wager ? null : "offerChanged");
}

/** Each reason a player may not counter an offer. */
export type CounterRefusal = AnswerRefusal | "sameWager" | WagerRefusal;

/**
 * Why this player may not counter with this wager, or null when they may (2.3).
 * A counter is a different wager; the size stays as first offered. The new wager must itself be allowed (2.2).
 */
export function counterRefusal(
  challenge: ChallengeNow,
  you: Contender,
  they: Contender,
  wager: number,
  now: number,
  settings: ChallengeSettings,
): CounterRefusal | null {
  const refusal = answerRefusal(challenge, you.id, now);
  if (refusal) return refusal;
  if (wager === challenge.wager) return "sameWager";
  return wagerRefusal(wager, you, they, settings);
}

/** Each reason a player may not withdraw a challenge. */
export type WithdrawRefusal = "notPartOfIt" | "alreadyAccepted" | "lapsed" | "yourTurnToAnswer";

/**
 * Why this player may not withdraw the offer on the table, or null when they may.
 * Only the player who made that offer can take it back, and only while it is still waiting for its answer.
 * The player it is waiting for declines instead.
 */
export function withdrawRefusal(challenge: ChallengeNow, playerId: string, now: number): WithdrawRefusal | null {
  if (playerId !== challenge.challengerId && playerId !== challenge.challengedId) return "notPartOfIt";
  if (challenge.state === "accepted") return "alreadyAccepted";
  if (hasLapsed(challenge, now)) return "lapsed";
  if (playerId === challenge.awaitingId) return "yourTurnToAnswer";
  return null;
}

/** The other player of a challenge. */
export function otherPlayer(challenge: Pick<ChallengeNow, "challengerId" | "challengedId">, playerId: string): string {
  return playerId === challenge.challengerId ? challenge.challengedId : challenge.challengerId;
}

function checkSettings(settings: ChallengeSettings): void {
  const wholeAndAboveZero = (count: number) => Number.isInteger(count) && count > 0;
  if (settings.sizes.length === 0 || !settings.sizes.every(wholeAndAboveZero)) {
    throw new Error("The match sizes must be whole numbers above zero, and there must be at least one.");
  }
  if (!(settings.offerSeconds > 0)) throw new Error("The time to answer an offer must be above zero.");
  if (settings.perMatchCap !== null && !(Number.isInteger(settings.perMatchCap) && settings.perMatchCap >= 0)) {
    throw new Error("The per-match wager cap must be a whole number from zero up, or null while there is none.");
  }
  if (settings.perDayCap !== null && !(Number.isInteger(settings.perDayCap) && settings.perDayCap >= 0)) {
    throw new Error("The per-day wager cap must be a whole number from zero up, or null while there is none.");
  }
}
