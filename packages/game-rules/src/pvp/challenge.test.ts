import { describe, expect, test } from "vitest";
import { LARGEST_TEAM, SMALLEST_TEAM } from "../battle/battle";
import {
  acceptRefusal,
  answerBy,
  answerRefusal,
  challengeRefusal,
  counterRefusal,
  hasLapsed,
  highestWager,
  isLive,
  otherPlayer,
  readyRefusal,
  sizeRefusal,
  sizesOnOffer,
  wagerRefusal,
  whoRefusal,
  withdrawRefusal,
  type ChallengeNow,
  type ChallengeSettings,
  type Contender,
} from "./challenge";

// The numbers from pvp.md section 2, with no wager caps, as the game starts with.
const settings: ChallengeSettings = { sizes: [1, 2, 3], offerSeconds: 60, perMatchCap: null, perDayCap: null };
const capped: ChallengeSettings = { ...settings, perMatchCap: 25 };

const contender = (id: string, extra: Partial<Contender> = {}): Contender => ({
  id,
  online: true,
  inFight: false,
  inMatch: false,
  inChallenge: false,
  creatures: 3,
  energy: 100,
  leftOfDailyCap: null,
  ...extra,
});
const you = (extra: Partial<Contender> = {}) => contender("you", extra);
const they = (extra: Partial<Contender> = {}) => contender("they", extra);

const NOON = 1_000_000;
/** An offer made at noon by "a" that is waiting for "b". */
const open = (extra: Partial<ChallengeNow> = {}): ChallengeNow => ({
  challengerId: "a",
  challengedId: "b",
  state: "open",
  wager: 10,
  awaitingId: "b",
  answerBy: NOON + 60_000,
  ...extra,
});
const accepted: ChallengeNow = { challengerId: "a", challengedId: "b", state: "accepted", wager: 10 };

describe("who can be challenged (pvp.md 2.1)", () => {
  test("any other player who is online and free can be challenged", () => {
    expect(whoRefusal(you(), they())).toBeNull();
  });

  test("a player cannot challenge themselves", () => {
    expect(whoRefusal(you(), you())).toBe("yourself");
  });

  test("a player who is not online cannot be challenged", () => {
    expect(whoRefusal(you(), they({ online: false }))).toBe("theyAreOffline");
  });

  test("a player in a fight, a draft or match, or another challenge cannot be challenged", () => {
    expect(whoRefusal(you(), they({ inFight: true }))).toBe("theyInFight");
    expect(whoRefusal(you(), they({ inMatch: true }))).toBe("theyInMatch");
    expect(whoRefusal(you(), they({ inChallenge: true }))).toBe("theyInChallenge");
  });

  test("a player has at most one challenge open, and cannot send one from a fight or a match", () => {
    expect(whoRefusal(you({ inChallenge: true }), they())).toBe("youInChallenge");
    expect(whoRefusal(you({ inFight: true }), they())).toBe("youInFight");
    expect(whoRefusal(you({ inMatch: true }), they())).toBe("youInMatch");
  });

  test("when several reasons apply, your own come first", () => {
    const busy = { online: false, inFight: true, inMatch: true, inChallenge: true };
    expect(whoRefusal(you(busy), they(busy))).toBe("youInFight");
    expect(whoRefusal(you({ inMatch: true, inChallenge: true }), they(busy))).toBe("youInMatch");
    expect(whoRefusal(you({ inChallenge: true }), they(busy))).toBe("youInChallenge");
    expect(whoRefusal(you(), they(busy))).toBe("theyAreOffline");
    expect(whoRefusal(you(), they({ ...busy, online: true }))).toBe("theyInFight");
    expect(whoRefusal(you(), they({ inMatch: true, inChallenge: true }))).toBe("theyInMatch");
  });
});

describe("the size: 1v1, 2v2 or 3v3 (2.2)", () => {
  test("the three sizes can be offered and no other", () => {
    for (const size of [1, 2, 3]) expect(sizeRefusal(size, you(), they(), settings)).toBeNull();
    for (const size of [0, 4, -1, 1.5, Number.NaN]) expect(sizeRefusal(size, you(), they(), settings)).toBe("noSuchSize");
  });

  test("every size is a team the battle rules can field", () => {
    for (const size of settings.sizes) {
      expect(size).toBeGreaterThanOrEqual(SMALLEST_TEAM);
      expect(size).toBeLessThanOrEqual(LARGEST_TEAM);
    }
  });

  test("a size can only be offered if both players own enough creatures", () => {
    expect(sizeRefusal(3, you({ creatures: 3 }), they({ creatures: 3 }), settings)).toBeNull();
    expect(sizeRefusal(3, you({ creatures: 2 }), they(), settings)).toBe("youHaveTooFewCreatures");
    expect(sizeRefusal(3, you(), they({ creatures: 2 }), settings)).toBe("theyHaveTooFewCreatures");
    expect(sizeRefusal(1, you({ creatures: 0 }), they(), settings)).toBe("youHaveTooFewCreatures");
    // More creatures than the size is fine: the draft picks from them.
    expect(sizeRefusal(1, you({ creatures: 9 }), they({ creatures: 1 }), settings)).toBeNull();
  });

  test("the sizes on offer are the ones both players can field, smallest first", () => {
    expect(sizesOnOffer(you(), they(), settings)).toEqual([1, 2, 3]);
    expect(sizesOnOffer(you({ creatures: 2 }), they(), settings)).toEqual([1, 2]);
    expect(sizesOnOffer(you(), they({ creatures: 1 }), settings)).toEqual([1]);
    expect(sizesOnOffer(you({ creatures: 0 }), they(), settings)).toEqual([]);
    expect(sizesOnOffer(you(), they(), { ...settings, sizes: [3, 1, 2] })).toEqual([1, 2, 3]);
  });
});

describe("the wager (2.2)", () => {
  test("zero is always allowed, even for a player with no energy or energy owed", () => {
    expect(wagerRefusal(0, you({ energy: 0 }), they({ energy: -5 }), settings)).toBeNull();
    expect(wagerRefusal(0, you({ leftOfDailyCap: 0 }), they({ leftOfDailyCap: 0 }), { ...settings, perMatchCap: 0 })).toBeNull();
  });

  test("a wager is a whole number from zero up", () => {
    for (const wager of [-1, 0.5, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(wagerRefusal(wager, you(), they(), settings)).toBe("wagerNotWhole");
    }
  });

  test("it can never be more than either player's energy at that moment", () => {
    expect(wagerRefusal(40, you({ energy: 40 }), they({ energy: 40 }), settings)).toBeNull();
    expect(wagerRefusal(41, you({ energy: 40 }), they(), settings)).toBe("wagerAboveYourEnergy");
    expect(wagerRefusal(41, you(), they({ energy: 40 }), settings)).toBe("wagerAboveTheirEnergy");
    expect(wagerRefusal(1, you({ energy: 0 }), they(), settings)).toBe("wagerAboveYourEnergy");
    expect(wagerRefusal(1, you(), they({ energy: -5 }), settings)).toBe("wagerAboveTheirEnergy");
  });

  test("it can never be more than the per-match cap, once there is one", () => {
    expect(wagerRefusal(100, you(), they(), settings)).toBeNull();
    expect(wagerRefusal(25, you(), they(), capped)).toBeNull();
    expect(wagerRefusal(26, you(), they(), capped)).toBe("wagerAbovePerMatchCap");
  });

  test("it can never be more than what either player has left of the daily cap, once there is one", () => {
    expect(wagerRefusal(15, you({ leftOfDailyCap: 15 }), they({ leftOfDailyCap: 15 }), settings)).toBeNull();
    expect(wagerRefusal(16, you({ leftOfDailyCap: 15 }), they(), settings)).toBe("wagerAboveYourDailyCap");
    expect(wagerRefusal(16, you(), they({ leftOfDailyCap: 15 }), settings)).toBe("wagerAboveTheirDailyCap");
    expect(wagerRefusal(1, you({ leftOfDailyCap: 0 }), they(), settings)).toBe("wagerAboveYourDailyCap");
  });

  test("when several limits are passed, the cap comes first, then energy, then the daily cap", () => {
    const poor = { energy: 5, leftOfDailyCap: 5 };
    expect(wagerRefusal(30, you(poor), they(poor), capped)).toBe("wagerAbovePerMatchCap");
    expect(wagerRefusal(20, you(poor), they(poor), capped)).toBe("wagerAboveYourEnergy");
    expect(wagerRefusal(20, you(), they(poor), capped)).toBe("wagerAboveTheirEnergy");
    expect(wagerRefusal(20, you({ leftOfDailyCap: 5 }), they({ leftOfDailyCap: 5 }), capped)).toBe("wagerAboveYourDailyCap");
  });

  test("the highest wager is the smallest of every limit, and never below zero", () => {
    expect(highestWager(you({ energy: 80 }), they({ energy: 60 }), settings)).toBe(60);
    expect(highestWager(you({ energy: 80 }), they({ energy: 60 }), capped)).toBe(25);
    expect(highestWager(you({ leftOfDailyCap: 10 }), they({ leftOfDailyCap: 7 }), capped)).toBe(7);
    expect(highestWager(you({ energy: -5 }), they(), settings)).toBe(0);
    expect(highestWager(you({ energy: 12.5 }), they(), settings)).toBe(12);
  });

  test("the highest wager is itself allowed, and one more is not", () => {
    const pairs: [Contender, Contender, ChallengeSettings][] = [
      [you({ energy: 80 }), they({ energy: 60 }), settings],
      [you({ energy: 80 }), they({ energy: 60 }), capped],
      [you({ leftOfDailyCap: 10 }), they({ leftOfDailyCap: 7 }), capped],
      [you({ energy: 0 }), they(), settings],
    ];
    for (const [first, second, used] of pairs) {
      const highest = highestWager(first, second, used);
      expect(wagerRefusal(highest, first, second, used)).toBeNull();
      expect(wagerRefusal(highest + 1, first, second, used)).not.toBeNull();
    }
  });
});

describe("a whole challenge", () => {
  test("who is checked first, then the size, then the wager", () => {
    const offer = { size: 3, wager: 500 };
    expect(challengeRefusal(you(), they(), { size: 3, wager: 100 }, settings)).toBeNull();
    expect(challengeRefusal(you({ creatures: 0 }), they({ inFight: true }), offer, settings)).toBe("theyInFight");
    expect(challengeRefusal(you({ creatures: 0 }), they(), offer, settings)).toBe("youHaveTooFewCreatures");
    expect(challengeRefusal(you(), they(), offer, settings)).toBe("wagerAboveYourEnergy");
  });

  test("an offer is checked again when it is accepted: a fight, a released creature or spent energy stops it (2.4)", () => {
    const offer = { size: 2, wager: 30 };
    // Both players are part of this challenge by then, which is not a reason to refuse.
    expect(readyRefusal(you({ inChallenge: true }), they({ inChallenge: true }), offer, settings)).toBeNull();
    expect(readyRefusal(you({ inFight: true }), they(), offer, settings)).toBe("youInFight");
    expect(readyRefusal(you(), they({ inFight: true }), offer, settings)).toBe("theyInFight");
    expect(readyRefusal(you(), they({ online: false }), offer, settings)).toBe("theyAreOffline");
    expect(readyRefusal(you(), they({ creatures: 1 }), offer, settings)).toBe("theyHaveTooFewCreatures");
    expect(readyRefusal(you({ creatures: 1 }), they(), offer, settings)).toBe("youHaveTooFewCreatures");
    expect(readyRefusal(you(), they({ energy: 29 }), offer, settings)).toBe("wagerAboveTheirEnergy");
    expect(readyRefusal(you({ energy: 29 }), they(), offer, settings)).toBe("wagerAboveYourEnergy");
    expect(readyRefusal(you(), they(), offer, capped)).toBe("wagerAbovePerMatchCap");
  });
});

describe("an offer lapses after 60 seconds (2.3)", () => {
  test("the time to answer is 60 seconds from the offer", () => {
    expect(answerBy(NOON, settings)).toBe(NOON + 60_000);
    expect(answerBy(NOON, { ...settings, offerSeconds: 90 })).toBe(NOON + 90_000);
  });

  test("an offer is live up to the last moment, and lapsed from the 60th second on", () => {
    expect(hasLapsed(open(), NOON)).toBe(false);
    expect(hasLapsed(open(), NOON + 59_999)).toBe(false);
    expect(hasLapsed(open(), NOON + 60_000)).toBe(true);
    expect(hasLapsed(open(), NOON + 3_600_000)).toBe(true);
    expect(isLive(open(), NOON + 59_999)).toBe(true);
    expect(isLive(open(), NOON + 60_000)).toBe(false);
  });

  test("an accepted challenge never lapses", () => {
    expect(hasLapsed(accepted, NOON + 3_600_000)).toBe(false);
    expect(isLive(accepted, NOON + 3_600_000)).toBe(true);
  });
});

describe("answering: accept, decline or counter (2.3)", () => {
  test("the player the offer is waiting for may answer, up to the last moment", () => {
    expect(answerRefusal(open(), "b", NOON)).toBeNull();
    expect(answerRefusal(open(), "b", NOON + 59_999)).toBeNull();
  });

  test("the player who made the offer cannot answer it themselves", () => {
    expect(answerRefusal(open(), "a", NOON)).toBe("notYourTurn");
  });

  test("after a counter the turn belongs to the other player", () => {
    const countered = open({ awaitingId: "a" });
    expect(answerRefusal(countered, "a", NOON)).toBeNull();
    expect(answerRefusal(countered, "b", NOON)).toBe("notYourTurn");
  });

  test("a player who is not part of a challenge cannot answer it, whatever its state", () => {
    expect(answerRefusal(open(), "c", NOON)).toBe("notPartOfIt");
    expect(answerRefusal(accepted, "c", NOON)).toBe("notPartOfIt");
    expect(answerRefusal(open(), "c", NOON + 60_000)).toBe("notPartOfIt");
  });

  test("a challenge cannot be answered twice", () => {
    expect(answerRefusal(accepted, "a", NOON)).toBe("alreadyAccepted");
    expect(answerRefusal(accepted, "b", NOON)).toBe("alreadyAccepted");
  });

  test("an offer past its time cannot be answered", () => {
    expect(answerRefusal(open(), "b", NOON + 60_000)).toBe("lapsed");
    expect(answerRefusal(open(), "a", NOON + 60_000)).toBe("lapsed");
  });

  test("accepting names the wager that was seen, and a different wager on the table agrees nothing", () => {
    expect(acceptRefusal(open(), "b", 10, NOON)).toBeNull();
    expect(acceptRefusal(open({ wager: 30 }), "b", 10, NOON)).toBe("offerChanged");
    // The other reasons come first.
    expect(acceptRefusal(open({ wager: 30 }), "a", 10, NOON)).toBe("notYourTurn");
    expect(acceptRefusal(open(), "b", 10, NOON + 60_000)).toBe("lapsed");
    expect(acceptRefusal(accepted, "b", 10, NOON)).toBe("alreadyAccepted");
    expect(acceptRefusal(open(), "c", 10, NOON)).toBe("notPartOfIt");
  });
});

describe("a counter is a different wager (2.3)", () => {
  const a = (extra: Partial<Contender> = {}) => contender("a", extra);
  const b = (extra: Partial<Contender> = {}) => contender("b", extra);

  test("the player whose turn it is may counter with any other wager that is allowed", () => {
    expect(counterRefusal(open(), b(), a(), 20, NOON, settings)).toBeNull();
    expect(counterRefusal(open(), b(), a(), 0, NOON, settings)).toBeNull();
  });

  test("the same wager is not a counter", () => {
    expect(counterRefusal(open(), b(), a(), 10, NOON, settings)).toBe("sameWager");
  });

  test("the new wager has the same limits as a first offer", () => {
    expect(counterRefusal(open(), b({ energy: 15 }), a(), 20, NOON, settings)).toBe("wagerAboveYourEnergy");
    expect(counterRefusal(open(), b(), a({ energy: 15 }), 20, NOON, settings)).toBe("wagerAboveTheirEnergy");
    expect(counterRefusal(open(), b(), a(), 26, NOON, capped)).toBe("wagerAbovePerMatchCap");
    expect(counterRefusal(open(), b(), a(), 2.5, NOON, settings)).toBe("wagerNotWhole");
  });

  test("who may answer is checked before the wager", () => {
    expect(counterRefusal(open(), a(), b(), 10, NOON, settings)).toBe("notYourTurn");
    expect(counterRefusal(open(), b(), a(), 20, NOON + 60_000, settings)).toBe("lapsed");
    expect(counterRefusal(accepted, b(), a(), 20, NOON, settings)).toBe("alreadyAccepted");
    expect(counterRefusal(open(), contender("c"), a(), 20, NOON, settings)).toBe("notPartOfIt");
  });
});

describe("withdrawing an offer", () => {
  test("the player who made the offer may take it back while it waits", () => {
    expect(withdrawRefusal(open(), "a", NOON)).toBeNull();
    expect(withdrawRefusal(open({ awaitingId: "a" }), "b", NOON + 59_999)).toBeNull();
  });

  test("the player it is waiting for declines instead", () => {
    expect(withdrawRefusal(open(), "b", NOON)).toBe("yourTurnToAnswer");
  });

  test("an accepted challenge cannot be withdrawn: from then on leaving is a forfeit (2.4)", () => {
    expect(withdrawRefusal(accepted, "a", NOON)).toBe("alreadyAccepted");
    expect(withdrawRefusal(accepted, "b", NOON)).toBe("alreadyAccepted");
  });

  test("a lapsed offer, or someone else's, cannot be withdrawn", () => {
    expect(withdrawRefusal(open(), "a", NOON + 60_000)).toBe("lapsed");
    expect(withdrawRefusal(open(), "c", NOON)).toBe("notPartOfIt");
  });
});

describe("the other player", () => {
  test("each player's opponent is the other one", () => {
    expect(otherPlayer(open(), "a")).toBe("b");
    expect(otherPlayer(open(), "b")).toBe("a");
  });
});

describe("settings that make no sense are refused", () => {
  test("each one says what is wrong", () => {
    expect(() => sizeRefusal(1, you(), they(), { ...settings, sizes: [] })).toThrow("match sizes");
    expect(() => sizesOnOffer(you(), they(), { ...settings, sizes: [1, 0] })).toThrow("match sizes");
    expect(() => answerBy(NOON, { ...settings, offerSeconds: 0 })).toThrow("time to answer");
    expect(() => wagerRefusal(1, you(), they(), { ...settings, perMatchCap: -1 })).toThrow("per-match wager cap");
    expect(() => highestWager(you(), they(), { ...settings, perMatchCap: 2.5 })).toThrow("per-match wager cap");
    expect(() => wagerRefusal(1, you(), they(), { ...settings, perDayCap: -1 })).toThrow("per-day wager cap");
    expect(() => highestWager(you(), they(), { ...settings, perDayCap: 2.5 })).toThrow("per-day wager cap");
  });
});
