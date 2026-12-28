import { afterFight, type Walker, type WorldRules } from "../walking.ts";

// Running away from a wild or boss fight (card #199). The designs are docs/design/battle.md section 4.1 and
// docs/design/world.md section 2.1.
//
// What running away costs, and whether a player can pay it, is the map's rule: `afterFight` in ../walking.ts.
// Nothing is worked out again here. This only asks that rule the question ahead of time, so the screen can be
// told whether the choice is offered, and its cost, before the player presses anything.

/** Whether a player can run away from a fight right now, and what it costs. */
export interface RunAwayOffer {
  /** True when the player can pay the running cost. When false the choice is not offered, and the server refuses it. */
  offered: boolean;
  /** What running away costs, in energy, whether or not they can pay it (world.md 5.2). */
  energy: number;
}

/**
 * What the map would charge this player for running away now, by the same rule that charges it when they do.
 * Not offered when that rule says they cannot pay.
 */
export function runAwayOffer(walker: Walker, rules: Omit<WorldRules, "isOpen">): RunAwayOffer {
  return { offered: afterFight(walker, "fled", rules) !== null, energy: rules.settings.runAwayEnergy };
}
