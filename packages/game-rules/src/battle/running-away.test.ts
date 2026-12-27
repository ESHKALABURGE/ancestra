import { expect, test } from "vitest";
import { afterFight, type Walker, type WalkSettings } from "../walking.ts";
import { runAwayOffer } from "./running-away.ts";

// MADE-UP NUMBERS, only for these tests. The real ones are settings the map owns.
const settings: WalkSettings = { movesPerEnergy: 5, encounterChance: 0.1, quietMovesAfterFight: 5, runAwayMoves: 2 };
// Running away never moves the player, so the rule never looks at the world.
const rules = { world: [], settings };
const at = { x: 1, y: 1 };
const walker = (movesLeft: number, energy: number): Walker => ({
  position: { region: at, map: at, tile: at },
  energy,
  movesLeft,
  quietMovesLeft: 0,
});

test("running away is offered for nothing more when the paid moves cover it", () => {
  expect(runAwayOffer(walker(2, 0), rules)).toEqual({ offered: true, moves: 2, energy: 0 });
  expect(runAwayOffer(walker(7, 3), rules)).toEqual({ offered: true, moves: 2, energy: 0 });
});

test("with too few paid moves it is offered for the energy that buys more", () => {
  expect(runAwayOffer(walker(1, 1), rules)).toEqual({ offered: true, moves: 2, energy: 1 });
  expect(runAwayOffer(walker(0, 9), rules)).toEqual({ offered: true, moves: 2, energy: 1 });
  // A cost above one batch takes more than one energy.
  const dear = { world: [], settings: { ...settings, runAwayMoves: 7 } };
  expect(runAwayOffer(walker(1, 9), dear)).toEqual({ offered: true, moves: 7, energy: 2 });
});

test("it is not offered to a player who cannot pay, and the cost in moves is still told", () => {
  expect(runAwayOffer(walker(1, 0), rules)).toEqual({ offered: false, moves: 2, energy: null });
  expect(runAwayOffer(walker(0, 0), rules)).toEqual({ offered: false, moves: 2, energy: null });
  // Energy that is owed is not energy to spend.
  expect(runAwayOffer(walker(0, -3), rules)).toEqual({ offered: false, moves: 2, energy: null });
});

test("it always agrees with the rule that charges for running away", () => {
  for (let movesLeft = 0; movesLeft <= 6; movesLeft += 1) {
    for (let energy = -1; energy <= 3; energy += 1) {
      const from = walker(movesLeft, energy);
      const charged = afterFight(from, "fled", rules);
      expect(runAwayOffer(from, rules)).toEqual({
        offered: charged !== null,
        moves: settings.runAwayMoves,
        energy: charged ? charged.energySpent : null,
      });
    }
  }
});
