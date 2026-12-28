import { expect, test } from "vitest";
import {
  attemptWords,
  boostPricesWords,
  cannotPayWords,
  captureLead,
  CAUGHT,
  choiceLabel,
  choiceSpokenName,
  energyWords,
  GAMBLE_RULES,
  GOT_AWAY,
  HINT_RULE,
  LEFT_BEHIND,
  leaveRestSureWords,
  leftBehindWords,
  leftWords,
  NOTHING_LEFT,
  ROLLING,
  TRY_OR_LEAVE,
} from "./captureWords";

test("the step opens by saying what can be done: try each creature once, or leave it", () => {
  expect(captureLead(1)).toBe("You can try to capture the wild creature you beat.");
  expect(captureLead(2)).toBe("You can try to capture the wild creatures you beat.");
  expect(TRY_OR_LEAVE).toBe(
    "Each one gets one try. Try the ones you want and leave the rest. You can walk on once you have.",
  );
});

test("before the player pays, the step says that a plain try is free, that a boost is never certain and that the energy is spent either way", () => {
  expect(GAMBLE_RULES).toBe(
    "Trying with no boost is free. A boost costs energy and can raise the chance, but no number of boosts makes a capture certain. The energy is spent whether or not the capture works.",
  );
});

test("the four words for the chance are explained in their order, lowest first", () => {
  expect(HINT_RULE).toBe("The word on each choice is the chance with that many boosts. From lowest to highest: Slim, Fair, Good, Strong.");
});

test("the short fixed lines", () => {
  expect(NOTHING_LEFT).toBe("There is nothing left to capture from this fight.");
  expect(ROLLING).toBe("Making the roll…");
  expect([CAUGHT, GOT_AWAY, LEFT_BEHIND]).toEqual(["Caught", "Got away", "Left behind"]);
});

test("the boost prices are told as the server sent them", () => {
  expect(boostPricesWords([5, 10, 20])).toBe("Boosts cost 5, then 10, then 20 energy. Each choice shows the total for its boosts.");
  expect(boostPricesWords([25, 50])).toBe("Boosts cost 25, then 50 energy. Each choice shows the total for its boosts.");
  expect(boostPricesWords([5])).toBe("A boost costs 5 energy.");
  expect(boostPricesWords([])).toBeNull();
});

test("the player's energy", () => {
  expect(energyWords(12)).toBe("You have 12 energy.");
  expect(energyWords(0)).toBe("You have 0 energy.");
});

test("a choice says how many boosts, the word for the chance and what it costs", () => {
  expect(choiceLabel({ boosts: 0, hint: "Fair", energy: 0 })).toBe("No boost: Fair, free");
  expect(choiceLabel({ boosts: 1, hint: "Good", energy: 5 })).toBe("1 boost: Good, 5 energy");
  expect(choiceLabel({ boosts: 2, hint: "Good", energy: 15 })).toBe("2 boosts: Good, 15 energy");
  expect(choiceLabel({ boosts: 3, hint: "Strong", energy: 35 })).toBe("3 boosts: Strong, 35 energy");
  expect(choiceLabel({ boosts: 0, hint: "Slim", energy: 0 })).toBe("No boost: Slim, free");
});

test("a choice's spoken name says which creature it is for", () => {
  expect(choiceSpokenName("Wild Cedar 2", { boosts: 1, hint: "Good", energy: 5 })).toBe("Try to capture Wild Cedar 2. 1 boost: Good, 5 energy");
});

test("a choice the player cannot pay for says why, with the server's numbers when the energy is known", () => {
  expect(cannotPayWords(35, 20)).toBe("You do not have enough energy: it costs 35 and you have 20.");
  expect(cannotPayWords(5, 0)).toBe("You do not have enough energy: it costs 5 and you have 0.");
  expect(cannotPayWords(35, null)).toBe("You do not have enough energy.");
});

test("a creature that was caught says so, what went on it, and that it is now with the player's creatures", () => {
  expect(attemptWords("Wild Cedar 1", { boosts: 0, energySpent: 0, caught: true })).toBe(
    "You caught Wild Cedar 1! You tried with no boost, for no energy. It is now with your creatures.",
  );
  expect(attemptWords("Wild Cedar 1", { boosts: 1, energySpent: 5, caught: true })).toBe(
    "You caught Wild Cedar 1! You tried with 1 boost, for 5 energy. It is now with your creatures.",
  );
});

test("a creature that got away says so and what went on it", () => {
  expect(attemptWords("Wild Cedar 2", { boosts: 0, energySpent: 0, caught: false })).toBe(
    "Wild Cedar 2 got away. You tried with no boost, for no energy.",
  );
  expect(attemptWords("Wild Cedar 2", { boosts: 3, energySpent: 35, caught: false })).toBe(
    "Wild Cedar 2 got away. You tried with 3 boosts, for 35 energy.",
  );
});

test("a creature that was left behind says so in one sentence", () => {
  expect(leftBehindWords("Wild Cedar 3")).toBe("Wild Cedar 3 was left behind when your day ended.");
});

test("no sentence has a number for the chance", () => {
  const said = [
    captureLead(1),
    TRY_OR_LEAVE,
    GAMBLE_RULES,
    HINT_RULE,
    NOTHING_LEFT,
    ROLLING,
    choiceLabel({ boosts: 0, hint: "Fair", energy: 0 }),
    attemptWords("Wild Cedar", { boosts: 0, energySpent: 0, caught: true }),
    attemptWords("Wild Cedar", { boosts: 0, energySpent: 0, caught: false }),
    leftBehindWords("Wild Cedar"),
  ].join(" ");
  expect(said).not.toMatch(/\d|%|percent/);
});

test("leaving the rest asks first, and names what is being left", () => {
  expect(leaveRestSureWords(["Wild Cedar 1"])).toBe("Are you sure? You cannot try Wild Cedar 1 later.");
  expect(leaveRestSureWords(["Wild Cedar 1", "Wild Cedar 2"])).toBe("Are you sure? You cannot try Wild Cedar 1 or Wild Cedar 2 later.");
  expect(leaveRestSureWords(["Wild Cedar 1", "Wild Cedar 2", "Wild Dune 1"])).toBe("Are you sure? You cannot try Wild Cedar 1, Wild Cedar 2 or Wild Dune 1 later.");
  expect(leftWords("Wild Dune 1")).toBe("You left Wild Dune 1.");
});
