import { describe, expect, test } from "vitest";
import { seededRandom } from "../random";
import {
  changeSpeed,
  defeat,
  startTurnOrder,
  STARTING_TURN_ORDER_SETTINGS as settings,
  takeNextTurn,
  upcomingTurns,
  type BattleEntrant,
  type TurnOrder,
} from "./turn-order";

// Made-up creatures for these tests only. None of these Speeds are real stats.
const entrant = (id: string, speed: number): BattleEntrant => ({ id, speed });
const start = (...entrants: BattleEntrant[]) => startTurnOrder(entrants, seededRandom(1));
const of = (order: TurnOrder, id: string) => order.combatants.find((combatant) => combatant.id === id)!;

/** Plays `count` turns and returns who acted, how many ticks passed before each, and the battle after. */
function play(order: TurnOrder, count: number) {
  const actors: string[] = [];
  const ticks: number[] = [];
  let current = order;
  for (let i = 0; i < count; i += 1) {
    const turn = takeNextTurn(current, settings);
    actors.push(turn.actorId);
    ticks.push(turn.ticks);
    current = turn.order;
  }
  return { actors, ticks, order: current };
}

describe("bars fill at Speed (battle.md 1.1)", () => {
  test("the worked example: Speed 25 acts every 4 ticks and Speed 20 every 5", () => {
    const { actors, ticks } = play(start(entrant("quick", 25), entrant("steady", 20)), 9);
    let clock = 0;
    const turnsBy20: Record<string, number> = { quick: 0, steady: 0 };
    actors.forEach((actor, i) => {
      clock += ticks[i];
      if (clock <= 20) turnsBy20[actor] += 1;
    });
    expect(turnsBy20).toEqual({ quick: 5, steady: 4 });
  });

  test("all bars start empty, so the first turn goes to the fastest", () => {
    const order = start(entrant("slow", 10), entrant("fast", 40), entrant("middle", 25));
    expect(order.combatants.every((combatant) => combatant.bar === 0)).toBe(true);
    expect(takeNextTurn(order, settings).actorId).toBe("fast");
  });

  test("a creature's bar goes back to empty when it acts", () => {
    const turn = takeNextTurn(start(entrant("a", 30), entrant("b", 20)), settings);
    expect(of(turn.order, "a").bar).toBe(0);
    expect(of(turn.order, "a").turnsTaken).toBe(1);
    expect(of(turn.order, "b").bar).toBe(80);
  });

  test("several creatures full on the same tick act one after another with no tick in between", () => {
    const { actors, ticks } = play(start(entrant("a", 50), entrant("b", 50), entrant("c", 50)), 3);
    expect([...actors].sort()).toEqual(["a", "b", "c"]);
    expect(ticks).toEqual([2, 0, 0]);
  });

  test("the starting battle is not changed by taking a turn", () => {
    const order = start(entrant("a", 30), entrant("b", 20));
    takeNextTurn(order, settings);
    expect(of(order, "a").bar).toBe(0);
    expect(of(order, "a").turnsTaken).toBe(0);
  });
});

describe("the guardrail: nobody laps twice (battle.md 1.2)", () => {
  test("a very fast creature takes two turns, then waits for the slow one", () => {
    // The fast creature's bar is full again every tick, however full it gets.
    const { actors } = play(start(entrant("fast", 100), entrant("slow", 10)), 8);
    expect(actors).toEqual(["fast", "fast", "slow", "fast", "slow", "fast", "slow", "fast"]);
  });

  test("no creature ever takes a third turn before every living creature has had one", () => {
    let order = start(entrant("a", 97), entrant("b", 31), entrant("c", 12), entrant("d", 5));
    for (let i = 0; i < 200; i += 1) {
      order = takeNextTurn(order, settings).order;
      const counts = order.combatants.map((combatant) => combatant.turnsTaken);
      expect(Math.max(...counts) - Math.min(...counts)).toBeLessThanOrEqual(2);
    }
  });

  test("a bar that is held back stops at exactly full", () => {
    // After two turns the fast creature is held. It would reach 800 by the time the slow one acts.
    const { order } = play(start(entrant("fast", 100), entrant("slow", 10)), 3);
    expect(of(order, "slow").turnsTaken).toBe(1);
    expect(of(order, "fast").bar).toBe(settings.fullMark);
  });

  test("a held creature acts as soon as the rule allows", () => {
    const { actors, ticks } = play(start(entrant("fast", 100), entrant("slow", 10)), 4);
    expect(actors[3]).toBe("fast");
    expect(ticks[3]).toBe(0);
  });

  test("only living creatures are counted: when the slow one is defeated the fast one is free", () => {
    const held = play(start(entrant("fast", 100), entrant("slow", 10)), 2).order;
    const turn = takeNextTurn(defeat(held, "slow"), settings);
    expect(turn.actorId).toBe("fast");
    expect(turn.ticks).toBe(1);
  });
});

describe("ties (battle.md 1.3)", () => {
  test("first, the bar that is further past the full mark, even if that creature is slower", () => {
    // By tick 6 the Speed 50 creature is exactly full and the Speed 35 one is 5 past full.
    const { actors, ticks } = play(start(entrant("fifty", 50), entrant("thirtyfive", 35)), 5);
    expect(actors).toEqual(["fifty", "thirtyfive", "fifty", "thirtyfive", "fifty"]);
    expect(ticks).toEqual([2, 1, 1, 2, 0]);
  });

  test("then, the higher current Speed", () => {
    // At tick 4 both bars are exactly full.
    const { actors, ticks } = play(start(entrant("twentyfive", 25), entrant("fifty", 50)), 3);
    expect(actors).toEqual(["fifty", "fifty", "twentyfive"]);
    expect(ticks).toEqual([2, 2, 0]);
  });

  test("then, the tie-break order drawn at the start", () => {
    for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
      const order = startTurnOrder([entrant("a", 20), entrant("b", 20), entrant("c", 20)], seededRandom(seed));
      expect(play(order, 3).actors).toEqual(order.tieBreakOrder);
    }
  });

  test("the tie-break order is random, lists every creature, and stays the same all battle", () => {
    const entrants = [entrant("a", 20), entrant("b", 20), entrant("c", 20)];
    const drawn = new Set<string>();
    for (let seed = 0; seed < 40; seed += 1) {
      const order = startTurnOrder(entrants, seededRandom(seed));
      expect([...order.tieBreakOrder].sort()).toEqual(["a", "b", "c"]);
      drawn.add(order.tieBreakOrder.join());
    }
    expect(drawn.size).toBeGreaterThan(1);

    const order = startTurnOrder(entrants, seededRandom(5));
    expect(play(order, 30).order.tieBreakOrder).toEqual(order.tieBreakOrder);
  });
});

describe("changing the order during a fight (battle.md 1.4)", () => {
  test("a new Speed fills the bar at the new rate from the next tick", () => {
    const order = changeSpeed(start(entrant("a", 20), entrant("b", 25)), "a", 50, settings);
    expect(of(order, "a").bar).toBe(0);
    const turn = takeNextTurn(order, settings);
    expect(turn.actorId).toBe("a");
    expect(turn.ticks).toBe(2);
  });

  test("Speed can never be lowered to zero", () => {
    for (const attempt of [0, -50, 0.0001]) {
      const order = changeSpeed(start(entrant("a", 20), entrant("b", 25)), "a", attempt, settings);
      expect(of(order, "a").speed).toBe(20 * settings.lowestSpeedShare);
      expect(of(order, "a").speed).toBeGreaterThan(0);
    }
  });

  test("a creature slowed as far as it can go still gets its turn", () => {
    const order = changeSpeed(start(entrant("a", 20), entrant("b", 100)), "a", 0, settings);
    expect(play(order, 3).actors).toEqual(["b", "b", "a"]);
  });

  test("Speed can be raised, and lowered again, but never below the lowest allowed", () => {
    let order = changeSpeed(start(entrant("a", 20)), "a", 60, settings);
    expect(of(order, "a").speed).toBe(60);
    order = changeSpeed(order, "a", 12, settings);
    expect(of(order, "a").speed).toBe(12);
    order = changeSpeed(order, "a", 3, settings);
    expect(of(order, "a").speed).toBe(10);
  });
});

describe("a defeated creature (battle.md 1.1, step 7)", () => {
  test("leaves the order at once and never acts again", () => {
    const order = defeat(start(entrant("a", 90), entrant("b", 20), entrant("c", 15)), "a");
    expect(play(order, 12).actors).not.toContain("a");
  });

  test("its bar is ignored and stops filling", () => {
    const order = defeat(start(entrant("a", 90), entrant("b", 20)), "a");
    expect(of(play(order, 4).order, "a").bar).toBe(0);
  });

  test("with nobody left, asking for a turn is an error", () => {
    const order = defeat(start(entrant("a", 90)), "a");
    expect(() => takeNextTurn(order, settings)).toThrow("Nobody is left");
  });
});

describe("the upcoming turn order for the screen (battle.md 1.5)", () => {
  test("matches what then happens, and does not change the battle", () => {
    const order = start(entrant("a", 97), entrant("b", 31), entrant("c", 12));
    const before = JSON.stringify(order);
    const upcoming = upcomingTurns(order, settings, 10);
    expect(JSON.stringify(order)).toBe(before);
    expect(upcoming).toEqual(play(order, 10).actors);
  });

  test("is empty when nobody is left", () => {
    expect(upcomingTurns(defeat(start(entrant("a", 10)), "a"), settings, 5)).toEqual([]);
  });
});

describe("bad input is refused", () => {
  test("a battle needs creatures, each with its own id and a Speed above zero", () => {
    expect(() => startTurnOrder([], seededRandom(1))).toThrow("at least one");
    expect(() => start(entrant("a", 10), entrant("a", 20))).toThrow("its own id");
    expect(() => start(entrant("a", 0))).toThrow("above zero");
    expect(() => start(entrant("a", Number.NaN))).toThrow("above zero");
  });

  test("settings that would stop the battle are refused", () => {
    const order = start(entrant("a", 10));
    expect(() => takeNextTurn(order, { fullMark: 0, lowestSpeedShare: 0.5 })).toThrow("full mark");
    expect(() => changeSpeed(order, "a", 5, { fullMark: 100, lowestSpeedShare: 0 })).toThrow("lowest Speed");
  });

  test("a battle that holds a creature with no Speed is refused, not left running for ever", () => {
    const order = start(entrant("a", 10), entrant("b", 20));
    const broken = { ...order, combatants: order.combatants.map((c) => (c.id === "a" ? { ...c, speed: 0 } : c)) };
    expect(() => takeNextTurn(broken, settings)).toThrow("no Speed");
    expect(takeNextTurn(defeat(broken, "a"), settings).actorId).toBe("b");
  });

  test("an unknown creature is refused", () => {
    const order = start(entrant("a", 10));
    expect(() => defeat(order, "ghost")).toThrow("ghost");
    expect(() => changeSpeed(order, "ghost", 5, settings)).toThrow("ghost");
  });
});
