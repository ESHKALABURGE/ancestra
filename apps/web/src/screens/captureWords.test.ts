import { expect, test } from "vitest";
import {
  attemptWords,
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
  priceMarks,
  priceWords,
  ROLLING,
  TOO_LITTLE_ENERGY,
  TRY_OR_LEAVE,
} from "./captureWords";

test("the step opens by saying what can be done: try each creature once, or leave it", () => {
  expect(captureLead(1)).toBe("Catch it?");
  expect(captureLead(2)).toBe("Catch them?");
  expect(TRY_OR_LEAVE).toBe("Each one gets one try.");
});

test("before the player pays, the step says that every try costs energy whatever comes of it, what makes it dearer, and that a boost is never certain", () => {
  expect(GAMBLE_RULES).toBe("Every try costs energy, caught or not. New and rare skills cost more. A boost can raise the chance, but is never certain.");
});

test("the four words for the chance are explained in their order, lowest first", () => {
  expect(HINT_RULE).toBe("From the lowest chance to the highest: Slim, Fair, Good, Strong.");
});

test("the short fixed lines", () => {
  expect(ROLLING).toBe("Making the roll…");
  expect([CAUGHT, GOT_AWAY, LEFT_BEHIND]).toEqual(["Caught", "Got away", "Left behind"]);
});

test("the player's energy", () => {
  expect(energyWords(12)).toBe("You have 12 energy.");
  expect(energyWords(0)).toBe("You have 0 energy.");
});

test("a choice says how many boosts, the word for the chance and what it costs", () => {
  expect(choiceLabel({ boosts: 0, hint: "Fair", energy: 15 })).toBe("No boost: Fair, 15 energy");
  expect(choiceLabel({ boosts: 1, hint: "Good", energy: 5 })).toBe("1 boost: Good, 5 energy");
  expect(choiceLabel({ boosts: 2, hint: "Good", energy: 15 })).toBe("2 boosts: Good, 15 energy");
  expect(choiceLabel({ boosts: 3, hint: "Strong", energy: 35 })).toBe("3 boosts: Strong, 35 energy");
});

test("why a try costs what it costs is a few marks, and a ? is only ever counted", () => {
  const price = { energy: 45, newSkills: 2, unknownSkills: 1, rareSkills: 3 };
  expect(priceMarks(price)).toEqual(["2 new", "1 ?", "3 rare"]);
  expect(priceWords(price)).toBe("A try costs 45 energy: 2 new, 1 unknown, 3 rare.");
  const known = { energy: 5, newSkills: 0, unknownSkills: 0, rareSkills: 0 };
  expect(priceMarks(known)).toEqual(["nothing new"]);
  expect(priceWords(known)).toBe("A try costs 5 energy: nothing new.");
  expect(TOO_LITTLE_ENERGY).toBe("Not enough energy. Do a task, or leave it.");
});

test("a choice's spoken name says which creature it is for", () => {
  expect(choiceSpokenName("Wild Cedar 2", { boosts: 1, hint: "Good", energy: 5 })).toBe("Try to capture Wild Cedar 2. 1 boost: Good, 5 energy");
});

test("a choice the player cannot pay for says why, with the server's numbers when the energy is known", () => {
  expect(cannotPayWords(35, 20)).toBe("You do not have enough energy: it costs 35 and you have 20.");
  expect(cannotPayWords(5, 0)).toBe("You do not have enough energy: it costs 5 and you have 0.");
  expect(cannotPayWords(35, null)).toBe("You do not have enough energy.");
});

test("next to its mark, a creature that was tried says where it is now, or what the miss cost", () => {
  expect(attemptWords({ energySpent: 0, caught: true })).toBe("It is with your creatures now.");
  expect(attemptWords({ energySpent: 5, caught: true })).toBe("It is with your creatures now.");
  expect(attemptWords({ energySpent: 0, caught: false })).toBe("");
  expect(attemptWords({ energySpent: 35, caught: false })).toBe("35 energy spent.");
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
    ROLLING,
    attemptWords({ energySpent: 0, caught: true }),
    attemptWords({ energySpent: 0, caught: false }),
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
