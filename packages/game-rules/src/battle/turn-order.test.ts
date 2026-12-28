import { describe, expect, test } from "vitest";
import { seededRandom } from "../random";
import {
  changeSpeed,
  defeat,
  startTurnOrder,
  STARTING_TURN_ORDER_SETTINGS,
  takeNextTurn,
  upcomingTurns,
  type BattleEntrant,
  type TurnOrder,
  type TurnOrderSettings,
} from "./turn-order";

// Made-up creatures for these tests only. None of these Speeds are real stats. The full mark is a small one, so the
// sums can be followed by hand. The last tests use the real one.
const settings: TurnOrderSettings = { ...STARTING_TURN_ORDER_SETTINGS, fullMark: 100 };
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

/**
 * Plays `count` turns and splits them into cycles the way battle.md 1.2 words it: a cycle ends
 * each time every living creature has had a turn. It keeps its own tally, so it does not lean
 * on the count the turn order keeps for itself.
 */
function playInCycles(order: TurnOrder, count: number) {
  const cycles: Record<string, number>[] = [];
  let turnsInCycle: Record<string, number> = {};
  let current = order;
  for (let i = 0; i < count; i += 1) {
    const turn = takeNextTurn(current, settings);
    current = turn.order;
    turnsInCycle[turn.actorId] = (turnsInCycle[turn.actorId] ?? 0) + 1;
    const living = current.combatants.filter((combatant) => !combatant.defeated);
    if (living.every((combatant) => (turnsInCycle[combatant.id] ?? 0) >= 1)) {
      cycles.push(turnsInCycle);
      turnsInCycle = {};
    }
  }
  return { cycles, unfinished: turnsInCycle, order: current };
}

describe("the guardrail: two turns in a cycle at most (battle.md 1.2)", () => {
  test("a very fast creature takes two turns, then waits for the slow one, in every cycle", () => {
    // The fast creature's bar is full again every tick, however full it gets.
    const { actors } = play(start(entrant("fast", 100), entrant("slow", 10)), 9);
    expect(actors).toEqual(["fast", "fast", "slow", "fast", "fast", "slow", "fast", "fast", "slow"]);
  });

  test("a clearly faster creature gains exactly one extra turn in each cycle, and never more", () => {
    let order = start(entrant("fast", 100), entrant("slow", 10));
    for (let cycle = 1; cycle <= 12; cycle += 1) {
      // One cycle is three turns here: two for the fast creature and one for the slow one.
      order = play(order, 3).order;
      expect(of(order, "slow").turnsTaken).toBe(cycle);
      expect(of(order, "fast").turnsTaken - of(order, "slow").turnsTaken).toBe(cycle);
    }
  });

  test("the extra turns add up all fight long, they are not used up at the start", () => {
    // Counted over the whole battle, the fast creature could never be more than two turns ahead.
    const { order } = play(start(entrant("fast", 100), entrant("slow", 10)), 30);
    expect(of(order, "fast").turnsTaken).toBe(20);
    expect(of(order, "slow").turnsTaken).toBe(10);
  });

  test("in a cycle nobody takes a third turn before every living creature has had one", () => {
    const { cycles, unfinished } = playInCycles(
      start(entrant("a", 97), entrant("b", 31), entrant("c", 12), entrant("d", 5)),
      300,
    );
    expect(cycles.length).toBeGreaterThan(40);
    for (const turnsInCycle of [...cycles, unfinished]) {
      for (const turns of Object.values(turnsInCycle)) expect(turns).toBeLessThanOrEqual(2);
    }
    for (const turnsInCycle of cycles) {
      expect(Object.keys(turnsInCycle).sort()).toEqual(["a", "b", "c", "d"]);
      // The slowest creature is the one everybody waits for.
      expect(turnsInCycle.a).toBe(2);
      expect(turnsInCycle.d).toBe(1);
    }
  });

  test("creatures of nearly the same Speed are never held, and the quicker one still pulls ahead", () => {
    // Speed 25 acts every 4 ticks and Speed 20 every 5, as in the worked example in 1.1.
    const { order, ticks } = play(start(entrant("quick", 25), entrant("steady", 20)), 90);
    const clock = ticks.reduce((sum, passed) => sum + passed, 0);
    expect(of(order, "quick").turnsTaken).toBe(Math.floor(clock / 4));
    expect(of(order, "steady").turnsTaken).toBe(Math.floor(clock / 5));
  });

  test("the count the turn order keeps starts again from zero when a cycle ends", () => {
    let order = play(start(entrant("fast", 100), entrant("slow", 10)), 2).order;
    expect(of(order, "fast").turnsThisCycle).toBe(2);
    expect(of(order, "slow").turnsThisCycle).toBe(0);
    order = play(order, 1).order;
    expect(order.combatants.map((combatant) => combatant.turnsThisCycle)).toEqual([0, 0]);
  });

  test("a bar that is held back stops at exactly full", () => {
    // After two turns the fast creature is held. It would reach 800 by the time the slow one acts.
    const { order } = play(start(entrant("fast", 100), entrant("slow", 10)), 3);
    expect(of(order, "slow").turnsTaken).toBe(1);
    expect(of(order, "fast").bar).toBe(settings.fullMark);
  });

  test("a held creature's bar stays at exactly full for as long as it waits, in every cycle", () => {
    let order = start(entrant("fast", 100), entrant("middle", 40), entrant("slow", 10));
    let timesSeenHeld = 0;
    for (let i = 0; i < 150; i += 1) {
      order = takeNextTurn(order, settings).order;
      for (const combatant of order.combatants) {
        // A creature with two turns in the cycle is held. Its bar is empty just after its
        // second turn, and from the first tick after that it sits at exactly full.
        if (combatant.turnsThisCycle === 2 && combatant.bar > 0) {
          expect(combatant.bar).toBe(settings.fullMark);
          timesSeenHeld += 1;
        }
        expect(combatant.turnsThisCycle).toBeLessThanOrEqual(2);
      }
    }
    expect(timesSeenHeld).toBeGreaterThan(30);
  });

  test("a held creature acts as soon as the rule allows", () => {
    const { actors, ticks } = play(start(entrant("fast", 100), entrant("slow", 10)), 4);
    expect(actors[3]).toBe("fast");
    expect(ticks[3]).toBe(0);
  });

  test("a held bar has no lead: after the wait, the tie goes by Speed", () => {
    // Both faster creatures are held at exactly full when the slow one ends the cycle.
    const { actors, ticks } = play(start(entrant("fast", 100), entrant("middle", 40), entrant("slow", 10)), 7);
    expect(actors).toEqual(["fast", "fast", "middle", "middle", "slow", "fast", "middle"]);
    expect(ticks.slice(4)).toEqual([4, 0, 0]);
  });

  test("only living creatures are counted: when the slow one is defeated the fast one is free", () => {
    const held = play(start(entrant("fast", 100), entrant("slow", 10)), 2).order;
    const turn = takeNextTurn(defeat(held, "slow"), settings);
    expect(turn.actorId).toBe("fast");
    expect(turn.ticks).toBe(1);
  });

  test("a defeat part way through a cycle ends it, if that was the only creature still to act", () => {
    // The fast creature has had two turns and the middle one has had one. Only the slow one is left.
    const waiting = play(start(entrant("fast", 100), entrant("middle", 40), entrant("slow", 10)), 3).order;
    expect(of(waiting, "fast").bar).toBe(settings.fullMark);
    const after = defeat(waiting, "slow");
    expect(after.combatants.map((combatant) => combatant.turnsThisCycle)).toEqual([0, 0, 0]);

    // The held creature goes at once, and the new cycle runs without the defeated creature.
    const { actors, ticks } = play(after, 6);
    expect(ticks[0]).toBe(0);
    expect(actors).toEqual(["fast", "fast", "middle", "fast", "fast", "middle"]);
  });

  test("a defeat part way through a cycle does not end it while another creature has still to act", () => {
    // The fast creature has had two turns. The middle and slow ones have had none.
    const waiting = play(start(entrant("fast", 100), entrant("middle", 40), entrant("slow", 10)), 2).order;
    const after = defeat(waiting, "slow");
    expect(of(after, "fast").turnsThisCycle).toBe(2);

    // The fast creature is still held until the middle one has had its turn.
    const { actors, order } = play(after, 1);
    expect(actors).toEqual(["middle"]);
    expect(of(order, "fast").bar).toBe(settings.fullMark);
    expect(of(order, "fast").turnsThisCycle).toBe(0);
  });

  test("defeating a creature that has already acted leaves the cycle as it was", () => {
    const waiting = play(start(entrant("fast", 100), entrant("middle", 40), entrant("slow", 10)), 3).order;
    const after = defeat(waiting, "middle");
    expect(of(after, "fast").turnsThisCycle).toBe(2);
    expect(play(after, 3).actors).toEqual(["slow", "fast", "fast"]);
  });

  test("with defeats along the way, the limit still holds in every cycle", () => {
    let order = start(entrant("a", 97), entrant("b", 31), entrant("c", 12), entrant("d", 5));
    const survivors = ["a", "b", "c", "d"];
    for (const leaving of ["d", "b", "c"]) {
      const { cycles, unfinished, order: played } = playInCycles(order, 25);
      for (const turnsInCycle of [...cycles, unfinished]) {
        for (const turns of Object.values(turnsInCycle)) expect(turns).toBeLessThanOrEqual(2);
      }
      for (const turnsInCycle of cycles.slice(1)) {
        expect(Object.keys(turnsInCycle).sort()).toEqual(survivors);
      }
      order = defeat(played, leaving);
      survivors.splice(survivors.indexOf(leaving), 1);
    }
    // One creature left: every turn is a cycle of its own, so nothing ever holds it.
    expect(play(order, 5).ticks).toEqual([2, 2, 2, 2, 2]);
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

describe("what Speed does with the real full mark (battle.md 1.1, #138)", () => {
  /** How many turns a creature takes for each turn of five creatures with a Speed of 100. */
  function turnsAgainst100(normalSpeed: number, speedNow = normalSpeed): number {
    let order = start(entrant("me", normalSpeed), ...["a", "b", "c", "d", "e"].map((id) => entrant(id, 100)));
    order = changeSpeed(order, "me", speedNow, STARTING_TURN_ORDER_SETTINGS);
    for (let turn = 0; turn < 1200; turn += 1) order = takeNextTurn(order, STARTING_TURN_ORDER_SETTINGS).order;
    return of(order, "me").turnsTaken / of(order, "a").turnsTaken;
  }

  test("a little more Speed gives a few more turns: the smallest and the largest class bonus", () => {
    expect(turnsAgainst100(104)).toBeCloseTo(1.04, 1);
    expect(turnsAgainst100(112)).toBeCloseTo(1.12, 1);
    expect(turnsAgainst100(104)).toBeGreaterThan(1.01);
    expect(turnsAgainst100(112)).toBeGreaterThan(turnsAgainst100(104));
  });

  test("an effect of 20% or 50% changes the turns by about that much, up or down", () => {
    expect(turnsAgainst100(100, 120)).toBeCloseTo(1.2, 1);
    expect(turnsAgainst100(100, 150)).toBeCloseTo(1.5, 1);
    expect(turnsAgainst100(100, 80)).toBeCloseTo(0.8, 1);
    expect(turnsAgainst100(100, 50)).toBeCloseTo(0.5, 1);
    // A slow of 1% used to cost half of all turns.
    expect(turnsAgainst100(100, 99)).toBeGreaterThan(0.95);
  });
});
