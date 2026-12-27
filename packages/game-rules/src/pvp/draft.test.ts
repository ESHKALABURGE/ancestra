import { describe, expect, test } from "vitest";
import { LARGEST_TEAM, SMALLEST_TEAM } from "../battle/battle";
import { seededRandom } from "../random";
import {
  allPicksMade,
  canStillField,
  firstPickBy,
  flipForA,
  forfeitPayout,
  forfeitsNow,
  hasRunOut,
  isSecret,
  orderFor,
  otherSide,
  pickRefusal,
  picksOf,
  picksShownTo,
  sidesToPick,
  winnerByForfeit,
  withPick,
  type DraftNow,
  type DraftSettings,
  type DraftSide,
  type PickedCreature,
  type TeamStanding,
} from "./draft";

// The numbers from pvp.md section 2.5.
const settings: DraftSettings = {
  pickSeconds: 60,
  orders: { 1: "together", 2: ["A", "B", "B", "A"], 3: ["A", "B", "B", "A", "A", "B"] },
};

const NOON = 1_000_000;
const MINUTE = 60_000;

/** A draft that began at noon with no picks yet. */
const draftOf = (size: number, extra: Partial<DraftNow> = {}): DraftNow => ({
  size,
  state: "going",
  picks: [],
  pickBy: NOON + MINUTE,
  ...extra,
});

/** Plays picks in the order given, a second apart, each side picking creatures named after itself: "A1", "A2", "B1". */
function after(size: number, sides: DraftSide[], start: DraftNow = draftOf(size)): DraftNow {
  let draft = start;
  sides.forEach((side, index) => {
    const name = `${side}${picksOf(draft, side).length + 1}`;
    draft = withPick(draft, side, name, NOON + (index + 1) * 1000, settings);
  });
  return draft;
}

const creature = (id: string, extra: Partial<PickedCreature> = {}): PickedCreature => ({
  id,
  theirs: true,
  released: false,
  readable: true,
  ...extra,
});

/** A player with plenty of creatures left and every pick still theirs. */
const fine: TeamStanding = { picksStillTheirs: true, leftToPick: 5 };
const bothFine = { A: fine, B: fine };

describe("the coin flip for who is player A (pvp.md 2.5)", () => {
  test("one of the two players is A and the other is B", () => {
    expect(flipForA(["tala", "luis"], () => 0)).toEqual({ A: "tala", B: "luis" });
    expect(flipForA(["tala", "luis"], () => 0.49)).toEqual({ A: "tala", B: "luis" });
    expect(flipForA(["tala", "luis"], () => 0.5)).toEqual({ A: "luis", B: "tala" });
    expect(flipForA(["tala", "luis"], () => 0.99)).toEqual({ A: "luis", B: "tala" });
  });

  test("it does not depend on who challenged: each player is A about half the time (2.7)", () => {
    const random = seededRandom(7);
    let challengerWasA = 0;
    for (let flip = 0; flip < 1000; flip += 1) {
      if (flipForA(["challenger", "challenged"], random).A === "challenger") challengerWasA += 1;
    }
    expect(challengerWasA).toBeGreaterThan(400);
    expect(challengerWasA).toBeLessThan(600);
  });

  test("the other side of A is B", () => {
    expect(otherSide("A")).toBe("B");
    expect(otherSide("B")).toBe("A");
  });
});

describe("the pick order for each size (2.5)", () => {
  test("1v1 is picked together in secret, 2v2 is A, B, B, A and 3v3 is A, B, B, A, A, B", () => {
    expect(orderFor(1, settings)).toBe("together");
    expect(orderFor(2, settings)).toEqual(["A", "B", "B", "A"]);
    expect(orderFor(3, settings)).toEqual(["A", "B", "B", "A", "A", "B"]);
    expect(isSecret(1, settings)).toBe(true);
    expect(isSecret(2, settings)).toBe(false);
    expect(isSecret(3, settings)).toBe(false);
  });

  test("every size is a team the battle rules can field, and a size with no order is a mistake", () => {
    for (const size of Object.keys(settings.orders).map(Number)) {
      expect(size).toBeGreaterThanOrEqual(SMALLEST_TEAM);
      expect(size).toBeLessThanOrEqual(LARGEST_TEAM);
    }
    expect(() => orderFor(4, settings)).toThrow("There is no pick order for a match of 4 against 4.");
  });

  test("A has the last pick in 2v2 and B has the last pick in 3v3 (2.7)", () => {
    expect((orderFor(2, settings) as DraftSide[]).at(-1)).toBe("A");
    expect((orderFor(3, settings) as DraftSide[]).at(-1)).toBe("B");
  });

  test("an order that does not give each player exactly the size is a mistake", () => {
    const short: DraftSettings = { ...settings, orders: { 2: ["A", "B", "B"] } };
    const lopsided: DraftSettings = { ...settings, orders: { 2: ["A", "A", "A", "B"] } };
    expect(() => orderFor(2, short)).toThrow("The pick order for 2 against 2 must give each player exactly 2 picks.");
    expect(() => orderFor(2, lopsided)).toThrow("The pick order for 2 against 2 must give each player exactly 2 picks.");
    expect(() => orderFor(1, { ...settings, pickSeconds: 0 })).toThrow("The time for a pick must be above zero.");
  });
});

describe("whose pick it is after any number of picks (2.5)", () => {
  test("in 2v2 the picks go A, B, B, A", () => {
    const sides: DraftSide[] = ["A", "B", "B", "A"];
    for (let made = 0; made < sides.length; made += 1) {
      expect(sidesToPick(after(2, sides.slice(0, made)), settings)).toEqual([sides[made]]);
    }
    expect(sidesToPick(after(2, sides), settings)).toEqual([]);
  });

  test("in 3v3 the picks go A, B, B, A, A, B", () => {
    const sides: DraftSide[] = ["A", "B", "B", "A", "A", "B"];
    for (let made = 0; made < sides.length; made += 1) {
      expect(sidesToPick(after(3, sides.slice(0, made)), settings)).toEqual([sides[made]]);
    }
    expect(sidesToPick(after(3, sides), settings)).toEqual([]);
  });

  test("in 1v1 it is both players' pick at once, and then only the one who has not picked", () => {
    expect(sidesToPick(draftOf(1), settings)).toEqual(["A", "B"]);
    expect(sidesToPick(after(1, ["B"]), settings)).toEqual(["A"]);
    expect(sidesToPick(after(1, ["A"]), settings)).toEqual(["B"]);
    expect(sidesToPick(after(1, ["A", "B"]), settings)).toEqual([]);
  });

  test("it is nobody's pick in a draft that was forfeited", () => {
    expect(sidesToPick(draftOf(3, { state: "forfeited", pickBy: undefined }), settings)).toEqual([]);
  });

  test("each player's picks are kept in the order they made them", () => {
    const draft = after(3, ["A", "B", "B", "A", "A", "B"]);
    expect(picksOf(draft, "A")).toEqual(["A1", "A2", "A3"]);
    expect(picksOf(draft, "B")).toEqual(["B1", "B2", "B3"]);
  });
});

describe("when the draft is complete (2.5)", () => {
  test("it is complete on the last pick and not before", () => {
    expect(after(1, ["A"]).state).toBe("going");
    expect(after(1, ["A", "B"]).state).toBe("complete");
    expect(after(2, ["A", "B", "B"]).state).toBe("going");
    expect(after(2, ["A", "B", "B", "A"]).state).toBe("complete");
    expect(after(3, ["A", "B", "B", "A", "A"]).state).toBe("going");
    expect(after(3, ["A", "B", "B", "A", "A", "B"]).state).toBe("complete");
    expect(allPicksMade(after(3, ["A", "B", "B", "A", "A"]))).toBe(false);
    expect(allPicksMade(after(3, ["A", "B", "B", "A", "A", "B"]))).toBe(true);
  });

  test("a complete draft waits for no pick and has no time running", () => {
    expect(after(2, ["A", "B", "B", "A"]).pickBy).toBeUndefined();
  });
});

describe("the time for a pick (2.5)", () => {
  test("the first pick has 60 seconds from when the draft begins", () => {
    expect(firstPickBy(NOON, settings)).toBe(NOON + MINUTE);
    expect(firstPickBy(NOON, { ...settings, pickSeconds: 5 })).toBe(NOON + 5000);
  });

  test("in 2v2 and 3v3 every pick gets a fresh 60 seconds from the pick before it", () => {
    const one = withPick(draftOf(3), "A", "A1", NOON + 10_000, settings);
    expect(one.pickBy).toBe(NOON + 10_000 + MINUTE);
    // B picks twice in a row and has 60 seconds for each.
    const two = withPick(one, "B", "B1", NOON + 30_000, settings);
    expect(two.pickBy).toBe(NOON + 30_000 + MINUTE);
  });

  test("in 1v1 both players have the same 60 seconds: one picking does not start it again", () => {
    const one = withPick(draftOf(1), "A", "A1", NOON + 50_000, settings);
    expect(one.pickBy).toBe(NOON + MINUTE);
  });

  test("a pick runs out at the end of its time, and a pick exactly on that moment is too late", () => {
    expect(hasRunOut(draftOf(2), NOON + MINUTE - 1)).toBe(false);
    expect(hasRunOut(draftOf(2), NOON + MINUTE)).toBe(true);
    expect(hasRunOut(draftOf(2), NOON + 10 * MINUTE)).toBe(true);
  });

  test("nothing runs out in a draft that is complete or forfeited", () => {
    expect(hasRunOut(after(1, ["A", "B"]), NOON + 10 * MINUTE)).toBe(false);
    expect(hasRunOut(draftOf(2, { state: "forfeited", pickBy: undefined }), NOON + 10 * MINUTE)).toBe(false);
  });
});

describe("what a legal pick is (2.5)", () => {
  test("a player picks one of their own creatures when it is their pick", () => {
    expect(pickRefusal(draftOf(3), "A", creature("A1"), NOON, settings)).toBeNull();
    expect(pickRefusal(draftOf(1), "A", creature("A1"), NOON, settings)).toBeNull();
    expect(pickRefusal(draftOf(1), "B", creature("B1"), NOON, settings)).toBeNull();
  });

  test("a player cannot pick out of turn", () => {
    expect(pickRefusal(draftOf(3), "B", creature("B1"), NOON, settings)).toBe("notYourPick");
    expect(pickRefusal(after(3, ["A"]), "A", creature("A2"), NOON, settings)).toBe("notYourPick");
    // B has two picks in a row.
    expect(pickRefusal(after(3, ["A", "B"]), "B", creature("B2"), NOON, settings)).toBeNull();
  });

  test("in 1v1 a player who has picked cannot pick again", () => {
    expect(pickRefusal(after(1, ["A"]), "A", creature("other"), NOON, settings)).toBe("notYourPick");
    expect(pickRefusal(after(1, ["A"]), "B", creature("B1"), NOON, settings)).toBeNull();
  });

  test("a pick after its time is refused", () => {
    expect(pickRefusal(draftOf(3), "A", creature("A1"), NOON + MINUTE - 1, settings)).toBeNull();
    expect(pickRefusal(draftOf(3), "A", creature("A1"), NOON + MINUTE, settings)).toBe("ranOut");
    expect(pickRefusal(draftOf(1), "B", creature("B1"), NOON + MINUTE, settings)).toBe("ranOut");
  });

  test("only the player's own creature can be picked, and one that does not exist is refused the same way", () => {
    expect(pickRefusal(draftOf(3), "A", creature("B1", { theirs: false }), NOON, settings)).toBe("notYourCreature");
    expect(pickRefusal(draftOf(3), "A", null, NOON, settings)).toBe("notYourCreature");
  });

  test("a released creature cannot be picked", () => {
    expect(pickRefusal(draftOf(3), "A", creature("A1", { released: true }), NOON, settings)).toBe("released");
  });

  test("the same creature cannot be picked twice", () => {
    const draft = after(2, ["A", "B", "B"]);
    expect(pickRefusal(draft, "A", creature("A1"), NOON, settings)).toBe("alreadyPicked");
    expect(pickRefusal(draft, "A", creature("A2"), NOON, settings)).toBeNull();
    expect(pickRefusal(after(2, ["A", "B"]), "B", creature("B1"), NOON, settings)).toBe("alreadyPicked");
  });

  test("a creature the game cannot read cannot be picked, because it could not fight", () => {
    expect(pickRefusal(draftOf(3), "A", creature("A1", { readable: false }), NOON, settings)).toBe("cannotBeRead");
  });

  test("nothing can be picked once the draft is complete or forfeited", () => {
    expect(pickRefusal(after(1, ["A", "B"]), "A", creature("A2"), NOON, settings)).toBe("draftComplete");
    const forfeited = draftOf(3, { state: "forfeited", pickBy: undefined });
    expect(pickRefusal(forfeited, "A", creature("A1"), NOON, settings)).toBe("draftForfeited");
  });

  test("when several reasons apply, the first in the list is given", () => {
    const wrong = creature("A1", { theirs: false, released: true, readable: false });
    expect(pickRefusal(draftOf(3), "B", wrong, NOON + MINUTE, settings)).toBe("notYourPick");
    expect(pickRefusal(draftOf(3), "A", wrong, NOON + MINUTE, settings)).toBe("ranOut");
    expect(pickRefusal(draftOf(3), "A", wrong, NOON, settings)).toBe("notYourCreature");
    expect(pickRefusal(draftOf(3), "A", { ...wrong, theirs: true }, NOON, settings)).toBe("released");
  });
});

describe("which picks a player may see (2.5)", () => {
  test("in 2v2 and 3v3 a pick is shown to the other player as soon as it is made", () => {
    const draft = after(3, ["A", "B", "B"]);
    expect(picksShownTo(draft, "A", settings)).toEqual(draft.picks);
    expect(picksShownTo(draft, "B", settings)).toEqual(draft.picks);
  });

  test("in 1v1 a player sees only their own pick until both are in, and then both are revealed together", () => {
    const one = after(1, ["B"]);
    expect(picksShownTo(one, "B", settings)).toEqual([{ side: "B", creatureId: "B1" }]);
    expect(picksShownTo(one, "A", settings)).toEqual([]);
    const both = after(1, ["B", "A"]);
    expect(picksShownTo(both, "A", settings)).toEqual(both.picks);
    expect(picksShownTo(both, "B", settings)).toEqual(both.picks);
  });

  test("a 1v1 pick stays hidden when the draft is forfeited before both are in", () => {
    const forfeited: DraftNow = { ...after(1, ["A"]), state: "forfeited", pickBy: undefined };
    expect(picksShownTo(forfeited, "B", settings)).toEqual([]);
  });
});

describe("who forfeits (2.5, D-16)", () => {
  test("nobody forfeits while the time has not run out and both can bring a full team", () => {
    expect(forfeitsNow(draftOf(3), bothFine, NOON + MINUTE - 1, settings)).toEqual([]);
  });

  test("the player whose pick it is forfeits when the time runs out", () => {
    expect(forfeitsNow(draftOf(3), bothFine, NOON + MINUTE, settings)).toEqual([{ side: "A", reason: "missedPick" }]);
    const waitingForB = after(3, ["A"]);
    expect(forfeitsNow(waitingForB, bothFine, waitingForB.pickBy!, settings)).toEqual([{ side: "B", reason: "missedPick" }]);
  });

  test("in 1v1 only a player who has not picked forfeits, and both do when neither picked", () => {
    expect(forfeitsNow(after(1, ["A"]), bothFine, NOON + MINUTE, settings)).toEqual([{ side: "B", reason: "missedPick" }]);
    expect(forfeitsNow(draftOf(1), bothFine, NOON + MINUTE, settings)).toEqual([
      { side: "A", reason: "missedPick" },
      { side: "B", reason: "missedPick" },
    ]);
  });

  test("a player who released a creature they picked can no longer bring a full team, and forfeits (3.3)", () => {
    const gone: TeamStanding = { picksStillTheirs: false, leftToPick: 5 };
    expect(canStillField(after(3, ["A"]), "A", gone)).toBe(false);
    expect(forfeitsNow(after(3, ["A"]), { A: gone, B: fine }, NOON, settings)).toEqual([{ side: "A", reason: "cannotField" }]);
  });

  test("a player with too few creatures left to finish their team forfeits (3.3)", () => {
    const draft = after(3, ["A", "B", "B"]);
    expect(canStillField(draft, "A", { picksStillTheirs: true, leftToPick: 2 })).toBe(true);
    expect(canStillField(draft, "A", { picksStillTheirs: true, leftToPick: 1 })).toBe(false);
    expect(canStillField(draft, "B", { picksStillTheirs: true, leftToPick: 1 })).toBe(true);
    expect(canStillField(draft, "B", { picksStillTheirs: true, leftToPick: 0 })).toBe(false);
    // A player who has picked their whole team needs nothing more.
    expect(canStillField(after(2, ["A", "B", "B"]), "B", { picksStillTheirs: true, leftToPick: 0 })).toBe(true);
    const none: TeamStanding = { picksStillTheirs: true, leftToPick: 0 };
    expect(forfeitsNow(draftOf(1), { A: none, B: none }, NOON, settings)).toEqual([
      { side: "A", reason: "cannotField" },
      { side: "B", reason: "cannotField" },
    ]);
  });

  test("one player missing a pick while the other lost a creature is a forfeit by both", () => {
    const gone: TeamStanding = { picksStillTheirs: false, leftToPick: 5 };
    const waitingForB = after(3, ["A"]);
    expect(forfeitsNow(waitingForB, { A: gone, B: fine }, waitingForB.pickBy!, settings)).toEqual([
      { side: "A", reason: "cannotField" },
      { side: "B", reason: "missedPick" },
    ]);
  });

  test("nobody forfeits a draft that is already complete or forfeited", () => {
    const gone: TeamStanding = { picksStillTheirs: false, leftToPick: 0 };
    expect(forfeitsNow(after(1, ["A", "B"]), { A: gone, B: gone }, NOON + 10 * MINUTE, settings)).toEqual([]);
    const forfeited = draftOf(3, { state: "forfeited", pickBy: undefined });
    expect(forfeitsNow(forfeited, { A: gone, B: gone }, NOON + 10 * MINUTE, settings)).toEqual([]);
  });
});

describe("what a forfeit does to the two held wagers (1.2, 2.6)", () => {
  test("the player who did not forfeit wins and takes both wagers", () => {
    expect(forfeitPayout(20, ["A"])).toEqual({ A: 0, B: 40 });
    expect(forfeitPayout(20, ["B"])).toEqual({ A: 40, B: 0 });
    expect(winnerByForfeit(["A"])).toBe("B");
    expect(winnerByForfeit(["B"])).toBe("A");
  });

  test("when both forfeit at the same moment each ends with what they put in, and nobody wins", () => {
    expect(forfeitPayout(20, ["A", "B"])).toEqual({ A: 20, B: 20 });
    expect(forfeitPayout(20, ["B", "A"])).toEqual({ A: 20, B: 20 });
    expect(winnerByForfeit(["A", "B"])).toBeNull();
  });

  test("a wager of zero moves nothing", () => {
    expect(forfeitPayout(0, ["A"])).toEqual({ A: 0, B: 0 });
    expect(forfeitPayout(0, ["A", "B"])).toEqual({ A: 0, B: 0 });
  });

  test("a forfeit by nobody, or a wager that is not a whole number from zero up, is a mistake", () => {
    expect(() => forfeitPayout(20, [])).toThrow("A forfeit is by at least one player.");
    expect(() => forfeitPayout(-1, ["A"])).toThrow("A wager is a whole number of energy, from 0 up.");
    expect(() => forfeitPayout(2.5, ["A"])).toThrow("A wager is a whole number of energy, from 0 up.");
  });
});
