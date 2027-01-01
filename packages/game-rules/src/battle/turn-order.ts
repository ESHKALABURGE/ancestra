// Turn order: who acts next in a battle.
// The rules are in docs/design/battle.md section 1 (D-61). Section numbers below point there.
// The two-turn limit is counted per cycle (1.2, card #267).
// Not built: moving a bar directly (1.4). No version 1 skill effect uses it.
import { shuffled, type Random } from "../random";

export interface TurnOrderSettings {
  /** A bar is full when it reaches this (1.1, step 3). */
  fullMark: number;
  /**
   * The lowest Speed an effect can push a creature to, as a share of its normal Speed.
   * Decided as one half in docs/design/creatures.md section 3.3 (card #18).
   * It must be above zero, so no creature can ever be slowed to a stop (1.4).
   */
  lowestSpeedShare: number;
}

/** The most turns one creature may take in a cycle (1.2). */
const MOST_TURNS_IN_A_CYCLE = 2;

/**
 * Starting settings (#138). The full mark is far above any creature's Speed on purpose. Speeds are around 100, so a bar
 * takes about 100 ticks to fill and 1% more Speed really is about 1% more turns. With a full mark of 100 every bar was
 * full after one tick or two: more Speed never gave an extra turn, and being slowed by 1% halved a creature's turns.
 */
export const STARTING_TURN_ORDER_SETTINGS: TurnOrderSettings = {
  fullMark: 10_000,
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
  /** Turns taken in this battle. A skipped turn counts. The two-turn limit does not read this. */
  turnsTaken: number;
  /**
   * Turns taken in the cycle now running. A skipped turn counts (1.2).
   * It goes back to zero each time every living creature has had a turn.
   */
  turnsThisCycle: number;
  defeated: boolean;
}

export interface TurnOrder {
  combatants: readonly Combatant[];
  /** Drawn once at the start, fixed for the whole battle, and shown to both sides (1.3, step 3). */
  tieBreakOrder: readonly string[];
  /** How many cycles are over. The battle calls a cycle a round, and ends it after the turn that closed it (1.2). */
  cyclesFinished: number;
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
      turnsThisCycle: 0,
      defeated: false,
    })),
    tieBreakOrder: shuffled(
      entrants.map((entrant) => entrant.id),
      random,
    ),
    cyclesFinished: 0,
  };
}

/**
 * Moves the battle forward to the next turn and takes it.
 * The creature that acts has its bar emptied and its turn counted, so a turn that is
 * then skipped by an effect still counts as a turn taken (1.2).
 */
export function takeNextTurn(order: TurnOrder, settings: TurnOrderSettings): TurnTaken {
  checkSettings(settings);
  if (order.combatants.every((combatant) => combatant.defeated)) {
    throw new Error("Nobody is left to take a turn.");
  }
  // A finished cycle is always closed already by the last turn or defeat. Closing it again here
  // only matters for a battle put together by hand, where every creature could otherwise be held.
  const closed = withFinishedCycleClosed(order);
  const combatants = closed.combatants.map((combatant) => ({ ...combatant }));
  // Without this check a creature at Speed zero could never fill its bar, and the guardrail
  // would then hold every other creature for good (1.4).
  for (const combatant of combatants) {
    if (!combatant.defeated && !(combatant.speed > 0)) {
      throw new Error(`Creature ${combatant.id} has no Speed, so the battle cannot move on.`);
    }
  }
  let ticks = 0;
  for (;;) {
    // A creature held back by the guardrail keeps its bar at exactly full (1.2).
    for (const combatant of combatants) {
      if (!combatant.defeated && !turnAllowed(combatant) && combatant.bar >= settings.fullMark) {
        combatant.bar = settings.fullMark;
      }
    }
    const ready = combatants.filter(
      (combatant) => !combatant.defeated && turnAllowed(combatant) && combatant.bar >= settings.fullMark,
    );
    if (ready.length > 0) {
      const actor = ready.sort((a, b) => tieLadder(a, b, order.tieBreakOrder))[0];
      const afterTurn = combatants.map((combatant) =>
        combatant.id === actor.id
          ? { ...combatant, bar: 0, turnsTaken: combatant.turnsTaken + 1, turnsThisCycle: combatant.turnsThisCycle + 1 }
          : combatant,
      );
      // If that was the last living creature still to act, the cycle ends here and a new one starts.
      return { order: withFinishedCycleClosed({ ...closed, combatants: afterTurn }), actorId: actor.id, ticks };
    }
    // One tick: every living creature's bar goes up by its current Speed (1.1, step 2).
    for (const combatant of combatants) {
      const held = !turnAllowed(combatant) && combatant.bar >= settings.fullMark;
      if (!combatant.defeated && !held) combatant.bar += combatant.speed;
    }
    ticks += 1;
  }
}

/** A turn still to come: whose it is, and the round it is in. The first round is 1. */
export interface UpcomingTurn {
  id: string;
  round: number;
}

/** The next `count` turns if nothing else changes, for the turn-order display (1.5). */
export function upcomingTurns(order: TurnOrder, settings: TurnOrderSettings, count: number): string[] {
  return upcomingTurnsInRounds(order, settings, count).map((turn) => turn.id);
}

/** The same turns, each with the round it is in, so a screen can show where the next round starts. */
export function upcomingTurnsInRounds(order: TurnOrder, settings: TurnOrderSettings, count: number): UpcomingTurn[] {
  const upcoming: UpcomingTurn[] = [];
  let current = order;
  while (upcoming.length < count && current.combatants.some((combatant) => !combatant.defeated)) {
    const turn = takeNextTurn(current, settings);
    upcoming.push({ id: turn.actorId, round: withFinishedCycleClosed(current).cyclesFinished + 1 });
    current = turn.order;
  }
  return upcoming;
}

/**
 * A defeated creature leaves the order at once and its bar is ignored (1.1, step 7).
 * The cycle is worked out again without it: if it was the only living creature that had
 * not yet acted, the cycle ends here and a new one starts (1.2).
 */
export function defeat(order: TurnOrder, id: string): TurnOrder {
  find(order, id);
  return withFinishedCycleClosed({
    ...order,
    combatants: order.combatants.map((combatant) => (combatant.id === id ? { ...combatant, defeated: true } : combatant)),
  });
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
 * The guardrail (1.2): a creature may take a turn only if it has taken fewer than two in
 * this cycle. So in one cycle nobody takes a third turn before every living creature has had one.
 */
function turnAllowed(combatant: Combatant): boolean {
  return combatant.turnsThisCycle < MOST_TURNS_IN_A_CYCLE;
}

/**
 * Ends the cycle if every living creature has had a turn in it, by setting every count for
 * the cycle back to zero and counting one more finished cycle (1.2). Otherwise nothing changes.
 */
function withFinishedCycleClosed(order: TurnOrder): TurnOrder {
  const living = order.combatants.filter((combatant) => !combatant.defeated);
  const finished = living.length > 0 && living.every((combatant) => combatant.turnsThisCycle >= 1);
  if (!finished) return order;
  return {
    ...order,
    combatants: order.combatants.map((combatant) => ({ ...combatant, turnsThisCycle: 0 })),
    cyclesFinished: order.cyclesFinished + 1,
  };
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
