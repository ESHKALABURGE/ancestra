import { expect, test } from "vitest";
import { afterFight, type Walker, type WalkSettings } from "../walking.ts";
import { runAwayOffer } from "./running-away.ts";

// MADE-UP NUMBERS, only for these tests. The real ones are settings the map owns.
const settings: WalkSettings = { stepEnergy: 1, quietMovesAfterFight: 5, runAwayEnergy: 3 };
// Running away never moves the player, so the rule never looks at the world.
const rules = { world: [], settings };
const at = { x: 1, y: 1 };
const walker = (energy: number): Walker => ({ position: { region: at, map: at, tile: at }, energy, quietMovesLeft: 0 });

test("running away is offered to a player who can pay for all of it", () => {
  expect(runAwayOffer(walker(3), rules)).toEqual({ offered: true, energy: 3 });
  expect(runAwayOffer(walker(9), rules)).toEqual({ offered: true, energy: 3 });
});

test("it is not offered to a player who cannot pay, and the cost is still told", () => {
  expect(runAwayOffer(walker(2), rules)).toEqual({ offered: false, energy: 3 });
  // Energy that is owed is not energy to spend.
  expect(runAwayOffer(walker(-3), rules)).toEqual({ offered: false, energy: 3 });
});

test("it always agrees with the rule that charges for running away", () => {
  for (let energy = -1; energy <= 6; energy += 1) {
    const charged = afterFight(walker(energy), "fled", rules);
    expect(runAwayOffer(walker(energy), rules)).toEqual({ offered: charged !== null, energy: charged?.energySpent ?? settings.runAwayEnergy });
  }
});
