import { describe, expect, test } from "vitest";
import { applyEffect, type Battle, type NewEffect } from "./battle";
import { skipTurn } from "./skipped-turn";
import { creature, effectsOn, endRound, eventsOf, frozen, noSuddenDeath, plentyOfMana, of, play, rest, rules, start } from "./test-kit";

// Every creature, skill and stat here is a placeholder. None of it is real content.
const STRIKE = "placeholder-red-arms-1"; // Strike 30, one enemy
const HEAL = "placeholder-red-crown-3"; // Heal 20, one ally: costs 2 mana
const SHIELD = "placeholder-red-mantle-1"; // Shield 25 for 2 rounds, itself
const STUN = "placeholder-red-crown-1"; // Stun, one enemy
const SKILLS = [STRIKE, HEAL, SHIELD, STUN];

const duel = (mine = {}, theirs = {}) =>
  start(creature("me", "left", SKILLS, { speed: 21, ...mine }), creature("foe", "right", SKILLS, { speed: 20, ...theirs }));
/** Speed 100 against Speed 10: every cycle runs fast, fast, slow (battle.md 1.2). */
const fastAndSlow = () =>
  start(creature("fast", "left", SKILLS, { speed: 100 }), creature("slow", "right", SKILLS, { speed: 10 }));
const poison: NewEffect = { kind: "damageOverTime", size: 8, turns: 3, byId: "me", skillId: null };
const put = (battle: Battle, id: string, effect: NewEffect) => applyEffect(battle, id, effect, rules).battle;
const TIMED_OUT = (creatureId: string) => ({ type: "turnLost", creatureId, reason: "timedOut" });

describe("a skipped turn", () => {
  test("passes the turn with no move: an event says whose, and the next creature is up", () => {
    const battle = frozen(duel());
    const { battle: after, events } = skipTurn(battle, rules);
    expect(events).toEqual([TIMED_OUT("me")]);
    expect(after.actorId).toBe("foe");
    expect(after.winner).toBeNull();
    // Nobody was touched, and no move was played.
    expect(after.fighters.map((fighter) => fighter.health)).toEqual([100, 100]);
    expect(after.movesPlayed).toBe(0);
    expect(after.turnsStarted).toBe(2);
    // The battle passed in is not changed (it is frozen, so changing it would have thrown).
    expect(battle.actorId).toBe("me");
  });

  test("counts as a turn taken: the turn order is exactly what it would be after a real move", () => {
    let skipped = fastAndSlow();
    let moved = fastAndSlow();
    const order: (string | null)[] = [];
    for (let turn = 0; turn < 9; turn += 1) {
      // The bars, the turns taken, and the turns counted in this cycle are all the same.
      expect(skipped.turnOrder).toEqual(moved.turnOrder);
      expect(skipped.actorId).toBe(moved.actorId);
      order.push(skipped.actorId);
      skipped = skipTurn(skipped, noSuddenDeath).battle;
      moved = rest(moved, noSuddenDeath).battle;
    }
    // The guardrail holds as ever: the fast creature gets two turns a cycle and never a third.
    expect(order).toEqual(["fast", "fast", "slow", "fast", "fast", "slow", "fast", "fast", "slow"]);
    const fast = skipped.turnOrder.combatants.find((combatant) => combatant.id === "fast")!;
    expect(fast.turnsTaken).toBe(7);
  });

  test("only costs the skipper a turn: skipping never moves a creature up or down the order", () => {
    // One creature skips every turn of its own while the other really moves.
    let skipping = fastAndSlow();
    let moving = fastAndSlow();
    for (let turn = 0; turn < 9; turn += 1) {
      expect(skipping.turnOrder).toEqual(moving.turnOrder);
      expect(skipping.actorId).toBe(moving.actorId);
      skipping = skipping.actorId === "fast" ? skipTurn(skipping, noSuddenDeath).battle : rest(skipping, noSuddenDeath).battle;
      moving = rest(moving, noSuddenDeath).battle;
    }
  });

  test("keeps the mana the creature gained when the turn began, and gives nothing more", () => {
    let battle = play(duel(), HEAL, "me").battle; // me: 5 mana, and Heal costs 2
    expect(of(battle, "me").mana).toBe(3);
    battle = rest(battle).battle; // foe. My next turn begins, and gives me 2
    expect(of(battle, "me").mana).toBe(5);
    const { battle: after, events } = skipTurn(battle, rules); // me is skipped
    expect(of(after, "me").mana).toBe(5);
    expect(eventsOf(events, "rested")).toEqual([]);
  });

  test("can be the last turn of a round, which ends after it as after every turn: timers go down, and an effect can run out", () => {
    let battle = play(duel(), SHIELD).battle; // me shields itself for 2 rounds, this one counted
    const first = skipTurn(battle, rules); // the foe is skipped, and the round is over
    expect(first.events).toEqual([TIMED_OUT("foe"), { type: "roundEnded", round: 1 }]);
    expect(of(first.battle, "me").effects.map((effect) => [effect.kind, effect.turnsLeft])).toEqual([["shield", 1]]);
    battle = skipTurn(first.battle, rules).battle; // me is skipped: the round goes on
    expect(of(battle, "me").effects.map((effect) => [effect.kind, effect.turnsLeft])).toEqual([["shield", 1]]);
    const second = skipTurn(battle, rules); // the foe is skipped again
    expect(second.events).toEqual([
      TIMED_OUT("foe"),
      { type: "roundEnded", round: 2 },
      { type: "effectExpired", targetId: "me", effect: "shield" },
    ]);
    expect(effectsOn(second.battle, "me")).toEqual([]);
  });

  test("does not make damage over time hurt twice: it hurts once, when the round ends", () => {
    let battle = put(duel(), "foe", poison);
    battle = skipTurn(battle, rules).battle; // me is skipped
    expect(of(battle, "foe").health).toBe(100);
    const { battle: after, events } = skipTurn(battle, rules); // the foe is skipped, and the round ends
    expect(events.map((event) => event.type)).toEqual(["turnLost", "roundEnded", "damageOverTime"]);
    expect(of(after, "foe").health).toBe(92);
    expect(of(after, "foe").effects.map((effect) => [effect.kind, effect.turnsLeft])).toEqual([["damageOverTime", 2]]);
  });

  test("is not a real turn: a creature that cannot be stunned again yet still cannot", () => {
    let battle = play(duel(), STUN, "foe", plentyOfMana).battle; // the foe loses its turn to Stun
    battle = rest(battle, plentyOfMana).battle; // me
    battle = skipTurn(battle, plentyOfMana).battle; // the foe's next turn is skipped: not a real turn
    const again = play(battle, STUN, "foe", plentyOfMana);
    expect(eventsOf(again.events, "effectDidNothing")[0]).toMatchObject({ effect: "stun", reason: "cannotBeStunnedYet" });
    // After a real turn it can be stunned again.
    battle = rest(again.battle, plentyOfMana).battle; // foe, for real
    expect(eventsOf(play(battle, STUN, "foe", plentyOfMana).events, "turnLost")).toEqual([
      { type: "turnLost", creatureId: "foe", reason: "stun" },
    ]);
  });

  test("tells everything that follows: a stunned creature's turn passes by itself straight after", () => {
    let battle = start(
      creature("a", "left", SKILLS, { speed: 23 }),
      creature("b", "left", SKILLS, { speed: 22 }),
      creature("foe1", "right", SKILLS, { speed: 21 }),
      creature("foe2", "right", SKILLS, { speed: 20 }),
    );
    battle = play(battle, STUN, "foe1").battle; // a stuns foe1, and b is up
    const { battle: after, events } = skipTurn(battle, rules);
    expect(events).toEqual([
      TIMED_OUT("b"),
      { type: "turnLost", creatureId: "foe1", reason: "stun" },
      { type: "effectExpired", targetId: "foe1", effect: "stun" },
    ]);
    expect(after.actorId).toBe("foe2");
    // One real move so far. The skipped turn and the stunned one are turns, and neither is a move.
    expect(after.movesPlayed).toBe(1);
    expect(after.turnsStarted).toBe(4);
  });

  test("can be the last thing in a battle: the round ends after it, and defeats a creature", () => {
    const battle = rest(put(duel({}, { health: 5 }), "foe", poison)).battle; // me
    const { battle: after, events } = skipTurn(battle, rules); // the foe is skipped; the poison then defeats it
    expect(events.map((event) => event.type)).toEqual(["turnLost", "roundEnded", "damageOverTime", "ended"]);
    expect(after.winner).toBe("left");
    expect(after.actorId).toBeNull();
  });

  test("is refused once the battle is over", () => {
    const over = endRound(put(duel({}, { health: 5 }), "foe", poison)).battle;
    expect(over.winner).toBe("left");
    expect(() => skipTurn(over, rules)).toThrow("The battle is over.");
  });
});
