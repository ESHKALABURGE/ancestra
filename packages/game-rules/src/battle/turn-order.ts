// Turn order: who acts next in a battle.
// The rules are in docs/design/battle.md section 1 (D-61). Section numbers below point there.
// Not built: moving a bar directly (1.4). No version 1 skill effect uses it.
import { shuffled, type Random } from "../random";

export interface TurnOrderSettings {
  /** A bar is full when it reaches this (1.1, step 3). */
  fullMark: number;
  /**
   * STAND-IN for card #18 (Jason's stat list).
   * The lowest Speed an effect can push a creature to, as a share of its normal Speed.
   * It must be above zero, so no creature can ever be slowed to a stop (1.4).
   */
  lowestSpeedShare: number;
}

/** Starting settings. To be tuned after playing (1.7). */
export const STARTING_TURN_ORDER_SETTINGS: TurnOrderSettings = {
  fullMark: 100,
  lowestSpeedShare: 0.5,
};

/** A creature entering a battle. */
export interface BattleEntrant {
  id: string;
  /** Its Speed as the battle starts. */
  speed: number;
}

export interface Combatant {
  id: string;
  /** Its Speed when the battle started. The lowest allowed Speed is worked out from this. */
  normalSpeed: number;
  /** Its Speed right now, after any effects. */
  speed: number;
  /** How full its turn bar is. */
  bar: number;
  /** Turns taken in this battle. A skipped turn counts (1.2). */
  turnsTaken: number;
  defeated: boolean;
}

export interface TurnOrder {
  combatants: readonly Combatant[];
  /** Drawn once at the start, fixed for the whole battle, and shown to both sides (1.3, step 3). */
  tieBreakOrder: readonly string[];
}

export interface TurnTaken {
  /** The battle after this turn: the actor's bar is empty and its turn is counted. */
  order: TurnOrder;
  actorId: string;
  /** How many ticks passed before this turn. 0 means it followed the last turn at once. */
  ticks: number;
}

/** Starts a battle: every bar empty, no turns taken, and the tie-break order drawn (1.1 step 6, 1.3). */
export function startTurnOrder(entrants: readonly BattleEntrant[], random: Random): TurnOrder {
  if (entrants.length === 0) throw new Error("A battle needs at least one creature.");
  const ids = new Set(entrants.map((entrant) => entrant.id));
  if (ids.size !== entrants.length) throw new Error("Every creature in a battle needs its own id.");
  for (const entrant of entrants) {
    if (!Number.isFinite(entrant.speed) || entrant.speed <= 0) {
      throw new Error(`Creature ${entrant.id} needs a Speed above zero.`);
    }
  }
  return {
    combatants: entrants.map((entrant) => ({
      id: entrant.id,
      normalSpeed: entrant.speed,
      speed: entrant.speed,
      bar: 0,
      turnsTaken: 0,
      defeated: false,
    })),
    tieBreakOrder: shuffled(
      entrants.map((entrant) => entrant.id),
      random,
    ),
  };
}

/**
 * Moves the battle forward to the next turn and takes it.
 * The creature that acts has its bar emptied and its turn counted, so a turn that is
 * then skipped by an effect still counts as a turn taken (1.2).
 */
export function takeNextTurn(order: TurnOrder, settings: TurnOrderSettings): TurnTaken {
  checkSettings(settings);
  let combatants = order.combatants.map((combatant) => ({ ...combatant }));
  if (combatants.every((combatant) => combatant.defeated)) {
    throw new Error("Nobody is left to take a turn.");
  }
  // Without this check a creature at Speed zero could never fill its bar, and the guardrail
  // would then hold every other creature for good (1.4).
  for (const combatant of combatants) {
    if (!combatant.defeated && !(combatant.speed > 0)) {
      throw new Error(`Creature ${combatant.id} has no Speed, so the battle cannot move on.`);
    }
  }
  let ticks = 0;
  for (;;) {
    const allowed = turnAllowed(combatants);
    // A creature held back by the guardrail keeps its bar at exactly full (1.2).
    for (const combatant of combatants) {
      if (!combatant.defeated && !allowed(combatant) && combatant.bar >= settings.fullMark) {
        combatant.bar = settings.fullMark;
      }
    }
    const ready = combatants.filter(
      (combatant) => !combatant.defeated && allowed(combatant) && combatant.bar >= settings.fullMark,
    );
    if (ready.length > 0) {
      const actor = ready.sort((a, b) => tieLadder(a, b, order.tieBreakOrder))[0];
      combatants = combatants.map((combatant) =>
        combatant.id === actor.id ? { ...combatant, bar: 0, turnsTaken: combatant.turnsTaken + 1 } : combatant,
      );
      return { order: { ...order, combatants }, actorId: actor.id, ticks };
    }
    // One tick: every living creature's bar goes up by its current Speed (1.1, step 2).
    for (const combatant of combatants) {
      const held = !allowed(combatant) && combatant.bar >= settings.fullMark;
      if (!combatant.defeated && !held) combatant.bar += combatant.speed;
    }
    ticks += 1;
  }
}

/** The next `count` turns if nothing else changes, for the turn-order display (1.5). */
export function upcomingTurns(order: TurnOrder, settings: TurnOrderSettings, count: number): string[] {
  const upcoming: string[] = [];
  let current = order;
  while (upcoming.length < count && current.combatants.some((combatant) => !combatant.defeated)) {
    const turn = takeNextTurn(current, settings);
    upcoming.push(turn.actorId);
    current = turn.order;
  }
  return upcoming;
}

/** A defeated creature leaves the order at once and its bar is ignored (1.1, step 7). */
export function defeat(order: TurnOrder, id: string): TurnOrder {
  find(order, id);
  return {
    ...order,
    combatants: order.combatants.map((combatant) =>
      combatant.id === id ? { ...combatant, defeated: true } : combatant,
    ),
  };
}

/**
 * Sets a creature's Speed. Its bar fills at the new rate from the next tick (1.4).
 * Speed can never go below the lowest allowed Speed, so it can never reach zero.
 */
export function changeSpeed(order: TurnOrder, id: string, speed: number, settings: TurnOrderSettings): TurnOrder {
  checkSettings(settings);
  if (!Number.isFinite(speed)) throw new Error("Speed must be a number.");
  const target = find(order, id);
  const lowest = target.normalSpeed * settings.lowestSpeedShare;
  return {
    ...order,
    combatants: order.combatants.map((combatant) =>
      combatant.id === id ? { ...combatant, speed: Math.max(speed, lowest) } : combatant,
    ),
  };
}

/**
 * The guardrail (1.2): a creature may take a turn only if its count is less than
 * the lowest count among living creatures plus two.
 */
function turnAllowed(combatants: readonly Combatant[]): (combatant: Combatant) => boolean {
  const living = combatants.filter((combatant) => !combatant.defeated);
  const lowest = Math.min(...living.map((combatant) => combatant.turnsTaken));
  return (combatant) => combatant.turnsTaken < lowest + 2;
}

/** Who goes first when several bars are full at once (1.3). A bar held at full has no lead. */
function tieLadder(a: Combatant, b: Combatant, tieBreakOrder: readonly string[]): number {
  if (a.bar !== b.bar) return b.bar - a.bar;
  if (a.speed !== b.speed) return b.speed - a.speed;
  return tieBreakOrder.indexOf(a.id) - tieBreakOrder.indexOf(b.id);
}

function find(order: TurnOrder, id: string): Combatant {
  const combatant = order.combatants.find((candidate) => candidate.id === id);
  if (!combatant) throw new Error(`No creature with id ${id} is in this battle.`);
  return combatant;
}

function checkSettings(settings: TurnOrderSettings): void {
  if (!(settings.fullMark > 0)) throw new Error("The full mark must be above zero.");
  if (!(settings.lowestSpeedShare > 0 && settings.lowestSpeedShare <= 1)) {
    throw new Error("The lowest Speed share must be above zero and no more than one.");
  }
}
