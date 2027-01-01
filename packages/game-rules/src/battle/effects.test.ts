import { describe, expect, test } from "vitest";
import { applyEffect, legalMoves, PLAIN_ATTACK_ID, type Battle, type NewEffect } from "./battle";
import type { Stats } from "./damage";
import { effectOn } from "./state";
import {
  creature,
  effectsOn,
  endRound,
  eventsOf,
  frozen,
  plentyOfMana,
  of,
  play,
  rest,
  restUntil,
  rules,
  rulesWith,
  speedOf,
  start,
  testSkill,
} from "./test-kit";

// Every creature, skill and stat here is a placeholder. None of it is real content.
// Speeds stay between 20 and 24, so every creature acts once per round, fastest first.
const STRIKE = "placeholder-red-arms-1"; // Strike 30, one enemy
const HEAL = "placeholder-red-crown-3"; // Heal 20, one ally
const SHIELD = "placeholder-red-mantle-1"; // Shield 25 for 2 rounds, itself
const TEAM_SHIELD = "placeholder-red-mantle-2"; // Shield 15 for 2 rounds, all allies
const STUN = "placeholder-red-crown-1"; // Stun, one enemy
const PROVOKE = "placeholder-red-crown-2"; // Provoke for 2 rounds, itself
const EMPOWER = "placeholder-red-crown-4"; // Empower 20 for 2 rounds, one ally
const STRIKE_AND_EXPOSE = "placeholder-red-arms-3"; // Strike 40, then Expose 15 for 2 rounds, one enemy
const SPEED_UP = "placeholder-red-tail-1"; // Speed up 20 for 2 rounds, itself
const SPEED_DOWN = "placeholder-red-tail-2"; // Speed down 20 for 2 rounds, one enemy
const SWEEP = "placeholder-blue-arms-2"; // Sweep 15, all enemies
const RECOVERY = "placeholder-blue-mantle-1"; // Recovery 8 for 3 rounds, one ally
const INVISIBLE = "placeholder-blue-tail-1"; // Invisible, itself
const CLEANSE = "placeholder-green-mantle-3"; // Cleanse, one ally
const POISON = "placeholder-green-arms-1"; // Damage over time 8 for 3 rounds, one enemy
const EVERY_SKILL = [
  STRIKE,
  HEAL,
  SHIELD,
  TEAM_SHIELD,
  STUN,
  PROVOKE,
  EMPOWER,
  STRIKE_AND_EXPOSE,
  SPEED_UP,
  SPEED_DOWN,
  SWEEP,
  RECOVERY,
  INVISIBLE,
  CLEANSE,
  POISON,
];

/** "me" on the left moves first, then "foe" on the right, turn about. */
const duel = (mine: Partial<Stats> = {}, theirs: Partial<Stats> = {}) =>
  start(creature("me", "left", EVERY_SKILL, { speed: 21, ...mine }), creature("foe", "right", EVERY_SKILL, { speed: 20, ...theirs }));
/** "a" then "b" on the left, then "foe" on the right. */
const twoOnOne = (a: Partial<Stats> = {}, b: Partial<Stats> = {}, foe: Partial<Stats> = {}) =>
  start(
    creature("a", "left", EVERY_SKILL, { speed: 22, ...a }),
    creature("b", "left", EVERY_SKILL, { speed: 21, ...b }),
    creature("foe", "right", EVERY_SKILL, { speed: 20, ...foe }),
  );
const effect = (kind: NewEffect["kind"], size: number, turns: number | null, byId = "foe"): NewEffect => ({
  kind,
  size,
  turns,
  byId,
  skillId: null,
});
const put = (battle: Battle, targetId: string, ...effects: NewEffect[]) =>
  effects.reduce((current, next) => applyEffect(current, targetId, next, rules).battle, battle);

describe("Heal", () => {
  test("restores points of Health at once, whatever the target's full Health is", () => {
    let battle = duel({ health: 200 });
    battle = rest(battle).battle;
    battle = play(battle, STRIKE, "me").battle;
    battle = rest(battle).battle;
    battle = play(battle, STRIKE, "me").battle;
    expect(of(battle, "me").health).toBe(140);
    const { battle: after, events } = play(battle, HEAL, "me");
    // A strength of 20 is 20 points.
    expect(eventsOf(events, "heal")).toEqual([
      { type: "heal", byId: "me", skillId: HEAL, targetId: "me", amount: 20, healthLeft: 160 },
    ]);
    expect(of(after, "me").health).toBe(160);
  });

  test("never restores past full Health", () => {
    let battle = duel();
    battle = rest(battle).battle;
    battle = play(battle, PLAIN_ATTACK_ID, "me").battle;
    const { battle: after, events } = play(battle, HEAL, "me");
    expect(eventsOf(events, "heal")[0]).toMatchObject({ amount: 10, healthLeft: 100 });
    expect(of(after, "me").health).toBe(100);
  });

  test("can be aimed at a teammate", () => {
    let battle = twoOnOne();
    battle = restUntil(battle, "foe").battle;
    battle = play(battle, STRIKE, "b").battle;
    const { battle: after } = play(battle, HEAL, "b");
    expect(of(after, "b").health).toBe(90);
  });
});

describe("Shield", () => {
  test("absorbs damage before Health, and is gone once it has absorbed all it can", () => {
    const shielded = play(duel(), SHIELD);
    // 25 percent of 100 Health.
    expect(eventsOf(shielded.events, "effectApplied")).toEqual([
      { type: "effectApplied", byId: "me", skillId: SHIELD, targetId: "me", effect: "shield", size: 25, turns: 2 },
    ]);
    const hit = play(shielded.battle, STRIKE, "me");
    expect(eventsOf(hit.events, "damage")[0]).toMatchObject({ amount: 30, absorbed: 25, healthLost: 5, healthLeft: 95 });
    expect(eventsOf(hit.events, "effectRemoved")).toEqual([
      { type: "effectRemoved", targetId: "me", effect: "shield", reason: "usedUp", byId: null, skillId: null },
    ]);
    expect(effectsOn(hit.battle, "me")).toEqual([]);
  });

  test("keeps what is left for the next hit", () => {
    let battle = play(duel(), SHIELD).battle;
    const first = play(battle, PLAIN_ATTACK_ID, "me");
    expect(eventsOf(first.events, "damage")[0]).toMatchObject({ amount: 10, absorbed: 10, healthLost: 0, healthLeft: 100 });
    expect(of(first.battle, "me").effects[0]).toMatchObject({ kind: "shield", size: 15 });
    battle = rest(first.battle).battle;
    const second = play(battle, PLAIN_ATTACK_ID, "me", rulesWith({ plainAttackStrength: 20 }));
    expect(eventsOf(second.events, "damage")[0]).toMatchObject({ amount: 20, absorbed: 15, healthLost: 5, healthLeft: 95 });
  });

  test("expires after the rounds it lasts, and the round it landed in counts", () => {
    const shielded = play(duel(), SHIELD).battle;
    expect(of(shielded, "me").effects[0].turnsLeft).toBe(2);
    const first = endRound(shielded);
    expect(of(first.battle, "me").effects[0].turnsLeft).toBe(1);
    expect(eventsOf(first.events, "effectExpired")).toEqual([]);
    const last = endRound(first.battle);
    expect(eventsOf(last.events, "effectExpired")).toEqual([{ type: "effectExpired", targetId: "me", effect: "shield" }]);
    expect(of(play(restUntil(last.battle, "foe").battle, STRIKE, "me").battle, "me").health).toBe(70);
  });

  test("a skill aimed at all allies shields every one of them", () => {
    const { battle } = play(twoOnOne(), TEAM_SHIELD);
    expect(effectsOn(battle, "a")).toEqual(["shield"]);
    expect(effectsOn(battle, "b")).toEqual(["shield"]);
    expect(effectsOn(battle, "foe")).toEqual([]);
  });
});

describe("Recovery", () => {
  test("restores a little Health at the end of each round, for the rounds it lasts", () => {
    let battle = duel();
    battle = rest(battle).battle;
    battle = play(battle, STRIKE, "me").battle;
    const cast = play(battle, RECOVERY, "me");
    // 24 points in all, shared over 3 rounds.
    expect(eventsOf(cast.events, "effectApplied")[0]).toMatchObject({ effect: "recovery", size: 8, turns: 3 });
    battle = cast.battle;
    const healthAfterEachRound: number[] = [];
    for (let turn = 0; turn < 4; turn += 1) {
      const foeTurn = rest(battle); // the foe's turn, and then the end of the round
      healthAfterEachRound.push(of(foeTurn.battle, "me").health);
      if (turn < 3) {
        expect(eventsOf(foeTurn.events, "recovery")).toEqual([
          { type: "recovery", byId: "me", skillId: RECOVERY, targetId: "me", amount: 8, healthLeft: 78 + 8 * turn },
        ]);
      } else {
        expect(eventsOf(foeTurn.events, "recovery")).toEqual([]);
      }
      battle = rest(foeTurn.battle).battle;
    }
    expect(healthAfterEachRound).toEqual([78, 86, 94, 94]);
  });
});

describe("Damage over time", () => {
  test("hurts the creature at the end of each round, for the rounds it lasts", () => {
    const cast = play(duel(), POISON, "foe");
    expect(cast.events).toEqual([
      { type: "skillUsed", byId: "me", skillId: POISON, ex: false, targetId: "foe" },
      { type: "effectApplied", byId: "me", skillId: POISON, targetId: "foe", effect: "damageOverTime", size: 8, turns: 3 },
    ]);
    expect(of(cast.battle, "foe").health).toBe(100);
    const first = endRound(cast.battle);
    expect(eventsOf(first.events, "damageOverTime")).toEqual([
      { type: "damageOverTime", byId: "me", skillId: POISON, targetId: "foe", amount: 8, absorbed: 0, healthLost: 8, healthLeft: 92, defeated: false },
    ]);
    let battle = first.battle;
    const health = [of(battle, "foe").health];
    for (let round = 0; round < 3; round += 1) {
      battle = endRound(battle).battle;
      health.push(of(battle, "foe").health);
    }
    expect(health).toEqual([92, 84, 76, 76]);
    expect(effectsOn(battle, "foe")).toEqual([]);
  });

  test("a creature defeated by it at the end of a round loses the battle for its side if it was the last", () => {
    const { battle, events } = endRound(play(duel({}, { health: 8 }), POISON, "foe").battle);
    expect(events.slice(-3).map((event) => event.type)).toEqual(["roundEnded", "damageOverTime", "ended"]);
    expect(eventsOf(events, "damageOverTime")[0]).toMatchObject({ healthLeft: 0, defeated: true });
    expect(battle.winner).toBe("left");
    expect(battle.actorId).toBeNull();
  });

  test("a creature defeated by it still had its turn in that round, and is out of the next one", () => {
    const battle = start(
      creature("me", "left", EVERY_SKILL, { speed: 22 }),
      creature("weak", "right", EVERY_SKILL, { speed: 21, health: 8 }),
      creature("foe", "right", EVERY_SKILL, { speed: 20 }),
    );
    const cast = play(battle, POISON, "weak").battle;
    expect(cast.actorId).toBe("weak");
    const { battle: after, events } = endRound(cast);
    expect(eventsOf(events, "damageOverTime")[0]).toMatchObject({ targetId: "weak", defeated: true });
    expect(of(after, "weak").defeated).toBe(true);
    expect(after.winner).toBeNull();
    expect([after.round, after.actorId]).toEqual([2, "me"]);
    expect(rest(after).battle.actorId).toBe("foe");
  });

  test("is worked out when it lands, with every damage adjustment and no lucky hit (creatures.md 6.4)", () => {
    // Every hit by "me" is lucky, and the foe is exposed. A Strike shows both. The poison shows only the second.
    const battle = put(duel({ luck: 1 }), "foe", effect("expose", 50, 5, "me"));
    expect(eventsOf(play(battle, STRIKE, "foe").events, "damage")[0]).toMatchObject({ amount: 68, lucky: true });
    expect(eventsOf(endRound(play(battle, POISON, "foe").battle).events, "damageOverTime")[0]).toMatchObject({ amount: 12 });
  });
});

describe("Stun", () => {
  test("the target loses its next turn, which passes by itself and still counts as a turn taken", () => {
    const { battle, events } = play(duel(), STUN, "foe");
    expect(events).toEqual([
      { type: "skillUsed", byId: "me", skillId: STUN, ex: false, targetId: "foe" },
      { type: "effectApplied", byId: "me", skillId: STUN, targetId: "foe", effect: "stun", size: 0, turns: null },
      { type: "turnLost", creatureId: "foe", reason: "stun" },
      { type: "effectExpired", targetId: "foe", effect: "stun" },
      // The lost turn was the last one of the round.
      { type: "roundEnded", round: 1 },
    ]);
    expect(battle.actorId).toBe("me");
    expect(battle.movesPlayed).toBe(1);
    expect(battle.turnsStarted).toBe(3);
    expect(battle.turnOrder.combatants.find((combatant) => combatant.id === "foe")!.turnsTaken).toBe(1);
    expect(effectsOn(battle, "foe")).toEqual([]);
  });

  test("a stunned creature cannot be stunned again until it has taken a real turn", () => {
    const first = play(duel(), STUN, "foe", plentyOfMana);
    expect(eventsOf(first.events, "turnLost")).toHaveLength(1);
    // The foe has lost one turn and has not had a real one since.
    const second = play(first.battle, STUN, "foe", plentyOfMana);
    expect(eventsOf(second.events, "effectDidNothing")).toEqual([
      { type: "effectDidNothing", byId: "me", skillId: STUN, targetId: "foe", effect: "stun", reason: "cannotBeStunnedYet" },
    ]);
    expect(eventsOf(second.events, "turnLost")).toEqual([]);
    expect(second.battle.actorId).toBe("foe");
    // After its real turn it can be stunned again.
    const afterRealTurn = rest(second.battle, plentyOfMana).battle;
    const third = play(afterRealTurn, STUN, "foe", plentyOfMana);
    expect(eventsOf(third.events, "turnLost")).toHaveLength(1);
  });

  test("a creature that is already stunned is not stunned twice", () => {
    const first = play(twoOnOne(), STUN, "foe");
    const second = play(first.battle, STUN, "foe");
    expect(eventsOf(second.events, "effectDidNothing")[0]).toMatchObject({ reason: "cannotBeStunnedYet" });
    expect(eventsOf(second.events, "turnLost")).toHaveLength(1);
    expect(second.battle.actorId).toBe("a");
  });

  test("the round still ends for a stunned creature: its timers go down too", () => {
    const battle = play(put(duel(), "foe", effect("shield", 25, 3)), STUN, "foe").battle; // the foe loses its turn, the last one of the round
    expect(battle.round).toBe(2);
    expect(of(battle, "foe").effects.map((active) => [active.kind, active.turnsLeft])).toEqual([["shield", 2]]);
  });
});

describe("Provoke", () => {
  const twoOnTwo = () =>
    start(
      creature("me", "left", EVERY_SKILL, { speed: 23 }),
      creature("friend", "left", EVERY_SKILL, { speed: 22 }),
      creature("guard", "right", EVERY_SKILL, { speed: 21 }),
      creature("foe", "right", EVERY_SKILL, { speed: 20 }),
    );
  const provoked = () => {
    let battle = restUntil(twoOnTwo(), "guard").battle;
    battle = play(battle, PROVOKE).battle;
    return restUntil(battle, "me").battle;
  };
  const targetsOf = (battle: Battle, skillId: string) =>
    legalMoves(battle, rules).find((move) => move.skillId === skillId)!.targets;

  test("enemies that choose a single target must choose the provoking creature", () => {
    const before = restUntil(twoOnTwo(), "me").battle;
    expect(targetsOf(before, STRIKE)).toEqual(["guard", "foe"]);
    const battle = provoked();
    expect(targetsOf(battle, STRIKE)).toEqual(["guard"]);
    expect(targetsOf(battle, STUN)).toEqual(["guard"]);
    expect(targetsOf(battle, PLAIN_ATTACK_ID)).toEqual(["guard"]);
    expect(() => play(battle, STRIKE, "foe")).toThrow("legal target");
    expect(of(play(battle, STRIKE, "guard").battle, "guard").health).toBe(70);
  });

  test("it does not narrow who an ally may choose", () => {
    expect(targetsOf(provoked(), HEAL)).toEqual(["me", "friend"]);
  });

  test("skills that hit all enemies ignore it", () => {
    const battle = provoked();
    expect(targetsOf(battle, SWEEP)).toBeNull();
    const { events } = play(battle, SWEEP);
    expect(eventsOf(events, "damage").map((event) => event.targetId)).toEqual(["guard", "foe"]);
  });

  test("it lasts for the rounds it says, then every enemy can be chosen again", () => {
    let battle = provoked(); // it landed in round 1, and this is round 2
    expect(targetsOf(battle, STRIKE)).toEqual(["guard"]);
    battle = restUntil(rest(battle).battle, "friend").battle;
    battle = restUntil(endRound(battle).battle, "me").battle; // both rounds are over
    expect(targetsOf(battle, STRIKE)).toEqual(["guard", "foe"]);
  });

  test("when two creatures provoke, either may be chosen", () => {
    let battle = restUntil(twoOnTwo(), "guard").battle;
    battle = play(battle, PROVOKE).battle;
    battle = play(battle, PROVOKE).battle;
    expect(targetsOf(battle, STRIKE)).toEqual(["guard", "foe"]);
  });
});

describe("Speed up or down", () => {
  test("Speed up raises a creature's Speed for the rounds it lasts, then its Speed goes back", () => {
    let battle = play(duel(), SPEED_UP).battle;
    for (const round of [1, 2]) {
      expect(battle.round).toBe(round);
      expect(speedOf(battle, "me")).toBeCloseTo(25.2);
      battle = endRound(battle).battle;
    }
    expect(effectsOn(battle, "me")).toEqual([]);
    expect(speedOf(battle, "me")).toBe(21);
  });

  test("Speed down lowers it", () => {
    const { battle, events } = play(duel(), SPEED_DOWN, "foe");
    expect(eventsOf(events, "effectApplied")[0]).toMatchObject({ effect: "speedDown", size: 20, turns: 2, targetId: "foe" });
    expect(speedOf(battle, "foe")).toBeCloseTo(16);
  });

  test("Speed never goes below the lowest allowed Speed", () => {
    const battle = put(duel(), "foe", effect("speedDown", 80, 2, "me"));
    expect(speedOf(battle, "foe")).toBe(10);
  });

  test("Speed up and Speed down are two effects that sit side by side", () => {
    const battle = put(duel(), "foe", effect("speedDown", 20, 2, "me"), effect("speedUp", 50, 2));
    expect(effectsOn(battle, "foe")).toEqual(["speedDown", "speedUp"]);
    expect(speedOf(battle, "foe")).toBeCloseTo(26);
  });
});

describe("Invisible", () => {
  const targetsOf = (battle: Battle, skillId: string) =>
    legalMoves(battle, rules).find((move) => move.skillId === skillId)!.targets;

  test("for the round it hides in and the next one, the creature cannot be chosen as a target by its enemies", () => {
    const cast = play(twoOnOne(), INVISIBLE);
    expect(eventsOf(cast.events, "effectApplied")[0]).toMatchObject({ effect: "invisible", targetId: "a", turns: 2 });
    let battle = restUntil(cast.battle, "foe").battle;
    expect(targetsOf(battle, STRIKE)).toEqual(["b"]);
    expect(targetsOf(battle, PLAIN_ATTACK_ID)).toEqual(["b"]);
    expect(() => play(battle, STRIKE, "a")).toThrow("legal target");
    battle = restUntil(endRound(battle).battle, "foe").battle;
    expect(battle.round).toBe(2);
    expect(targetsOf(battle, STRIKE)).toEqual(["b"]);
    // It ends with the second round.
    const next = endRound(battle);
    expect(eventsOf(next.events, "effectExpired")).toEqual([{ type: "effectExpired", targetId: "a", effect: "invisible" }]);
    expect(targetsOf(restUntil(next.battle, "foe").battle, STRIKE)).toEqual(["a", "b"]);
  });

  test("its own side can still choose it", () => {
    const battle = play(twoOnOne(), INVISIBLE).battle;
    expect(battle.actorId).toBe("b");
    expect(targetsOf(battle, HEAL)).toEqual(["a", "b"]);
  });

  test("rule 1: it does nothing in a one-creature team", () => {
    const { battle, events } = play(duel(), INVISIBLE);
    expect(eventsOf(events, "effectDidNothing")).toEqual([
      { type: "effectDidNothing", byId: "me", skillId: INVISIBLE, targetId: "me", effect: "invisible", reason: "lastTargetable" },
    ]);
    expect(effectsOn(battle, "me")).toEqual([]);
  });

  test("rule 1: the last creature on a side that can be targeted cannot become invisible", () => {
    const first = play(twoOnOne(), INVISIBLE);
    expect(effectsOn(first.battle, "a")).toEqual(["invisible"]);
    const second = play(first.battle, INVISIBLE);
    expect(eventsOf(second.events, "effectDidNothing")[0]).toMatchObject({ targetId: "b", reason: "lastTargetable" });
    expect(effectsOn(second.battle, "b")).toEqual([]);
  });

  test("rule 1: when its last targetable teammate falls, an invisible creature can be seen again", () => {
    let battle = play(twoOnOne({}, { health: 10 }), INVISIBLE).battle;
    battle = rest(battle).battle;
    const { battle: after, events } = play(battle, STRIKE, "b");
    expect(of(after, "b").defeated).toBe(true);
    expect(eventsOf(events, "effectRemoved")).toEqual([
      { type: "effectRemoved", targetId: "a", effect: "invisible", reason: "lastTargetable", byId: null, skillId: null },
    ]);
    expect(effectsOn(after, "a")).toEqual([]);
  });

  test("rule 2: it must be targetable for one full round before it can be invisible again", () => {
    let battle = play(twoOnOne(), INVISIBLE, undefined, plentyOfMana).battle; // a hides in the first round
    battle = endRound(endRound(battle, plentyOfMana).battle, plentyOfMana).battle; // the second is over: it is seen again
    expect([battle.round, battle.actorId]).toEqual([3, "a"]);
    expect(effectsOn(battle, "a")).toEqual([]);
    // A teammate cannot hide it again straight away.
    const byAlly = applyEffect(battle, "a", effect("invisible", 0, 2, "b"), plentyOfMana);
    expect(byAlly.events).toEqual([
      { type: "effectDidNothing", byId: "b", skillId: null, targetId: "a", effect: "invisible", reason: "mustBeSeenFirst" },
    ]);
    // Nor can it hide itself in the third round, which is the full round it must be seen for.
    const third = play(battle, INVISIBLE, undefined, plentyOfMana);
    expect(eventsOf(third.events, "effectDidNothing")[0]).toMatchObject({ reason: "mustBeSeenFirst" });
    // In the fourth it can.
    battle = endRound(third.battle, plentyOfMana).battle;
    expect([battle.round, battle.actorId]).toEqual([4, "a"]);
    expect(effectsOn(play(battle, INVISIBLE, undefined, plentyOfMana).battle, "a")).toEqual(["invisible"]);
  });

  test("rule 2: a creature that is already invisible is not hidden for longer", () => {
    const battle = play(twoOnOne(), INVISIBLE).battle;
    const again = applyEffect(battle, "a", effect("invisible", 0, 1, "b"), rules);
    expect(again.events[0]).toMatchObject({ type: "effectDidNothing", reason: "mustBeSeenFirst" });
    expect(of(again.battle, "a").effects).toEqual(of(battle, "a").effects);
  });

  test("rule 3: Sweep still hits it and damage over time still hurts it", () => {
    let battle = restUntil(twoOnOne(), "foe").battle;
    battle = play(battle, POISON, "a").battle; // a is poisoned, and the round ends
    expect(of(battle, "a").health).toBe(92);
    battle = play(battle, INVISIBLE).battle;
    battle = restUntil(battle, "foe").battle;
    expect(targetsOf(battle, STRIKE)).toEqual(["b"]);
    const { events } = play(battle, SWEEP);
    expect(eventsOf(events, "damage").map((event) => event.targetId)).toEqual(["a", "b"]);
    expect(eventsOf(events, "damageOverTime")[0]).toMatchObject({ targetId: "a", amount: 8 });
  });

  describe("rule 5: a skill that hides the whole team leaves its user in sight", () => {
    const VEIL = testSkill("veil", {
      target: "allAllies",
      effects: [{ effect: "invisible" }, { effect: "empowerExpose", kind: "empower", strength: 20, turns: 2 }],
    });
    const team = (...speeds: number[]) =>
      start(
        ...speeds.map((speed, index) => creature("abc"[index], "left", [VEIL, STRIKE], { speed })),
        creature("foe", "right", [STRIKE], { speed: 20 }),
      );

    test("its friends hide, and the rest of the skill still reaches everyone", () => {
      const { battle, events } = play(team(23, 22, 21), "veil");
      expect(eventsOf(events, "effectApplied").map(({ targetId, effect }) => `${targetId} ${effect}`)).toEqual([
        "b invisible",
        "c invisible",
        "a empower",
        "b empower",
        "c empower",
      ]);
      expect(eventsOf(events, "effectDidNothing")).toEqual([]);
      expect(battle.fighters.filter((fighter) => effectOn(fighter, "invisible")).map((fighter) => fighter.id)).toEqual(["b", "c"]);
    });

    test("even when a friend cannot hide yet", () => {
      const battle = team(23, 22, 21);
      const seen = { ...battle, fighters: battle.fighters.map((one) => (one.id === "b" ? { ...one, roundsUntilItCanHide: 1 } : one)) };
      const after = play(seen, "veil").battle;
      expect(["a", "b", "c"].filter((id) => effectsOn(after, id).includes("invisible"))).toEqual(["c"]);
    });

    test("alone, nobody hides, and the battle says so", () => {
      const { battle, events } = play(team(23), "veil");
      expect(eventsOf(events, "effectDidNothing")).toMatchObject([{ targetId: "a", effect: "invisible", reason: "lastTargetable" }]);
      expect(effectsOn(battle, "a")).toEqual(["empower"]);
    });
  });

  test("rule 4: Invisible removes Provoke from the creature it lands on", () => {
    let battle = play(twoOnOne(), PROVOKE, undefined, plentyOfMana).battle;
    battle = restUntil(battle, "a", plentyOfMana).battle;
    const { battle: after, events } = play(battle, INVISIBLE, undefined, plentyOfMana);
    expect(events.slice(1)).toEqual([
      { type: "effectRemoved", targetId: "a", effect: "provoke", reason: "cancelled", byId: "a", skillId: INVISIBLE },
      { type: "effectApplied", byId: "a", skillId: INVISIBLE, targetId: "a", effect: "invisible", size: 0, turns: 2 },
    ]);
    expect(effectsOn(after, "a")).toEqual(["invisible"]);
  });

  test("rule 4: Provoke removes Invisible from the creature it lands on", () => {
    let battle = play(twoOnOne(), INVISIBLE, undefined, plentyOfMana).battle;
    battle = restUntil(battle, "a", plentyOfMana).battle;
    expect(effectsOn(battle, "a")).toEqual(["invisible"]);
    const { battle: after, events } = play(battle, PROVOKE, undefined, plentyOfMana);
    expect(events.slice(1)).toEqual([
      { type: "effectRemoved", targetId: "a", effect: "invisible", reason: "cancelled", byId: "a", skillId: PROVOKE },
      { type: "effectApplied", byId: "a", skillId: PROVOKE, targetId: "a", effect: "provoke", size: 0, turns: 2 },
    ]);
    expect(effectsOn(after, "a")).toEqual(["provoke"]);
  });

  test("rule 2 still holds when Provoke ended the invisibility: the round it ended in is not a full round of being seen", () => {
    let battle = play(twoOnOne(), INVISIBLE, undefined, plentyOfMana).battle;
    battle = restUntil(battle, "a", plentyOfMana).battle;
    battle = play(battle, PROVOKE, undefined, plentyOfMana).battle; // the second round: Provoke ends the invisibility
    battle = restUntil(battle, "a", plentyOfMana).battle;
    const third = play(battle, INVISIBLE, undefined, plentyOfMana);
    expect(eventsOf(third.events, "effectDidNothing")[0]).toMatchObject({ reason: "mustBeSeenFirst" });
    battle = restUntil(third.battle, "a", plentyOfMana).battle;
    expect(effectsOn(play(battle, INVISIBLE, undefined, plentyOfMana).battle, "a")).toEqual(["invisible"]);
  });
});

describe("Cleanse", () => {
  test("removes every harmful effect from an ally, and nothing that helps it", () => {
    const battle = put(
      duel(),
      "me",
      effect("damageOverTime", 8, 3),
      effect("speedDown", 20, 2),
      effect("expose", 15, 2),
      effect("stun", 0, null),
      effect("shield", 25, 2, "me"),
      effect("recovery", 8, 3, "me"),
      effect("speedUp", 20, 2, "me"),
      effect("provoke", 0, 2, "me"),
      effect("empower", 20, 2, "me"),
    );
    expect(speedOf(battle, "me")).toBeCloseTo(21);
    const { battle: after, events } = play(battle, CLEANSE, "me");
    const removed = eventsOf(events, "effectRemoved");
    expect(removed.map((event) => event.effect)).toEqual(["damageOverTime", "speedDown", "expose", "stun"]);
    expect(removed.every((event) => event.reason === "cleansed" && event.byId === "me" && event.skillId === CLEANSE)).toBe(true);
    expect(effectsOn(after, "me")).toEqual(["shield", "recovery", "speedUp", "provoke", "empower"]);
    expect(speedOf(after, "me")).toBeCloseTo(25.2);
  });

  test("says so when there is nothing harmful to remove", () => {
    const { events } = play(duel(), CLEANSE, "me");
    expect(eventsOf(events, "effectDidNothing")).toEqual([
      { type: "effectDidNothing", byId: "me", skillId: CLEANSE, targetId: "me", effect: "cleanse", reason: "nothingToRemove" },
    ]);
  });

  test("a cleansed Stun does not cost the turn", () => {
    let battle = rest(twoOnOne()).battle; // a
    battle = rest(battle).battle; // b
    battle = play(battle, STUN, "b").battle; // foe stuns b, then a's turn starts
    expect(battle.actorId).toBe("a");
    const { battle: after, events } = play(battle, CLEANSE, "b");
    expect(eventsOf(events, "effectRemoved")[0]).toMatchObject({ effect: "stun", reason: "cleansed" });
    expect(eventsOf(events, "turnLost")).toEqual([]);
    expect(after.actorId).toBe("b");
  });
});

describe("Empower or expose", () => {
  test("Empower: the creature deals more damage for the rounds it lasts", () => {
    let battle = put(duel({}, { health: 1000 }), "me", effect("empower", 20, 2, "me"));
    const damage: number[] = [];
    for (let round = 0; round < 3; round += 1) {
      const strike = play(battle, STRIKE, "foe");
      damage.push(eventsOf(strike.events, "damage")[0].amount);
      battle = endRound(strike.battle).battle;
    }
    // 20 percent more in this round and the next, then back to a plain 30.
    expect(damage).toEqual([36, 36, 30]);
  });

  test("an Empower skill used in a creature's own turn is there for its next turn", () => {
    const battle = endRound(play(duel({}, { health: 1000 }), EMPOWER, "me").battle).battle;
    expect(eventsOf(play(battle, STRIKE, "foe").events, "damage")[0].amount).toBe(36);
  });

  test("Expose: the creature takes more damage for the rounds it lasts", () => {
    const battle = put(duel({}, { health: 1000 }), "foe", effect("expose", 50, 2, "me"));
    expect(eventsOf(play(battle, STRIKE, "foe").events, "damage")[0].amount).toBe(45);
  });

  test("a skill can strike and then expose, and the next hit is the bigger one", () => {
    const first = play(duel({}, { health: 1000 }), STRIKE_AND_EXPOSE, "foe", plentyOfMana);
    expect(eventsOf(first.events, "damage")[0].amount).toBe(40);
    expect(eventsOf(first.events, "effectApplied")[0]).toMatchObject({ effect: "expose", size: 15, turns: 2, targetId: "foe" });
    const second = play(rest(first.battle, plentyOfMana).battle, STRIKE_AND_EXPOSE, "foe", plentyOfMana);
    expect(eventsOf(second.events, "damage")[0].amount).toBe(46);
  });
});

describe("the same effect does not stack", () => {
  const shield = (size: number, turns: number) => effect("shield", size, turns, "me");

  test("when a weaker one lands, the stronger one stays exactly as it was, and the battle says so (#361)", () => {
    let battle = put(duel(), "foe", shield(25, 2));
    battle = restUntil(rest(battle).battle, "me").battle; // a round has ended
    expect(of(battle, "foe").effects[0]).toMatchObject({ size: 25, turnsLeft: 1 });
    const { battle: after, events } = applyEffect(battle, "foe", shield(10, 3), rules);
    expect(events).toEqual([
      { type: "effectDidNothing", byId: "me", skillId: null, targetId: "foe", effect: "shield", reason: "strongerAlreadyThere" },
    ]);
    expect(of(after, "foe").effects).toEqual(of(battle, "foe").effects);
  });

  test("when one just as strong lands, the timer restarts", () => {
    let battle = put(duel(), "foe", shield(25, 2));
    battle = restUntil(rest(battle).battle, "me").battle;
    const { battle: after, events } = applyEffect(battle, "foe", shield(25, 2), rules);
    expect(events).toMatchObject([{ type: "effectRefreshed", size: 25, turns: 2 }]);
    expect(of(after, "foe").effects[0]).toMatchObject({ size: 25, turnsLeft: 2 });
  });

  test("a small poison used every round cannot keep a big burn or poison going past its own rounds", () => {
    for (const big of ["damageOverTime", "poison"] as const) {
      let battle = put(duel({}, { health: 1000 }), "foe", effect(big, 28, 2, "me"));
      const hurt: number[] = [];
      for (let round = 0; round < 4; round += 1) {
        const ended = endRound(put(battle, "foe", effect("poison", 3, 2, "me")));
        hurt.push(...eventsOf(ended.events, "damageOverTime").map((event) => event.amount));
        battle = ended.battle;
      }
      expect(hurt, big).toEqual([28, 28, 3, 3]);
    }
  });

  test("when a stronger one lands, it takes the place of the weaker one", () => {
    const battle = put(duel(), "foe", shield(25, 2));
    const { battle: after, events } = applyEffect(battle, "foe", shield(40, 1), rules);
    expect(events[0]).toMatchObject({ type: "effectRefreshed", size: 40, turns: 1 });
    expect(of(after, "foe").effects).toHaveLength(1);
    expect(of(after, "foe").effects[0]).toMatchObject({ size: 40, turns: 1, turnsLeft: 1 });
  });

  test("with equal strength, the longer one stays", () => {
    const battle = put(duel(), "foe", shield(25, 3), shield(25, 2));
    expect(of(battle, "foe").effects).toHaveLength(1);
    expect(of(battle, "foe").effects[0]).toMatchObject({ size: 25, turns: 3, turnsLeft: 3 });
  });

  test("a shield is as strong as what it can still absorb", () => {
    let battle = play(duel(), SHIELD).battle; // 25
    battle = play(battle, PLAIN_ATTACK_ID, "me").battle; // 10 left
    const { battle: after } = play(battle, TEAM_SHIELD, undefined, plentyOfMana); // 15
    expect(of(after, "me").effects).toHaveLength(1);
    expect(of(after, "me").effects[0]).toMatchObject({ kind: "shield", size: 15 });
  });

  test("two skills with the same effect leave the stronger one on the creature", () => {
    let battle = play(duel(), SHIELD).battle;
    battle = rest(battle).battle;
    const { battle: after, events } = play(battle, TEAM_SHIELD);
    expect(eventsOf(events, "effectDidNothing")[0]).toMatchObject({ effect: "shield", targetId: "me", reason: "strongerAlreadyThere" });
    expect(of(after, "me").effects).toMatchObject([{ kind: "shield", size: 25 }]);
  });

  test("different effects sit side by side", () => {
    const battle = put(duel(), "foe", shield(25, 2), effect("recovery", 8, 3), effect("empower", 20, 2), effect("expose", 15, 2));
    expect(effectsOn(battle, "foe")).toEqual(["shield", "recovery", "empower", "expose"]);
  });
});

describe("burn and poison (#374)", () => {
  const burn = (size: number, turns: number) => effect("burn", size, turns, "me");
  const poison = (size: number, turns: number) => effect("poison", size, turns, "me");
  const noLabel = (size: number, turns: number) => effect("damageOverTime", size, turns, "me");
  const onFoe = (battle: Battle) => of(battle, "foe").effects.map((active) => [active.kind, active.size, active.turnsLeft]);
  const lasting = (kind: "burn" | "poison", strength: number, turns: number) =>
    testSkill(`test-${kind}`, { target: "oneEnemy", effects: [{ effect: "damageOverTime", strength, turns, kind }] });

  test("a creature carries one of each, and each hurts it on its own timer", () => {
    let battle = start(
      creature("me", "left", [lasting("burn", 20, 2), lasting("poison", 9, 3)], { speed: 21 }),
      creature("foe", "right", EVERY_SKILL, { speed: 20 }),
    );
    const events = [];
    for (const move of ["test-burn", "test-poison", null, null, null]) {
      const mine = move ? play(battle, move, "foe") : rest(battle); // me
      events.push(...mine.events);
      const theirs = rest(mine.battle); // foe, and then the end of the round
      events.push(...theirs.events);
      battle = theirs.battle;
    }
    expect(eventsOf(events, "effectApplied").map((event) => [event.effect, event.size, event.turns])).toEqual([
      ["burn", 10, 2],
      ["poison", 3, 3],
    ]);
    expect(eventsOf(events, "damageOverTime").map((event) => [event.kind, event.skillId, event.amount, event.healthLeft])).toEqual([
      ["burn", "test-burn", 10, 90],
      ["burn", "test-burn", 10, 80],
      ["poison", "test-poison", 3, 77],
      ["poison", "test-poison", 3, 74],
      ["poison", "test-poison", 3, 71],
    ]);
    expect(eventsOf(events, "effectExpired").map((event) => event.effect)).toEqual(["burn", "poison"]);
  });

  test("a second burn meets the burn only, and a second poison the poison only", () => {
    const both = restUntil(rest(put(duel(), "foe", burn(10, 3), poison(4, 3))).battle, "me").battle; // a round has ended
    expect(onFoe(both)).toEqual([["burn", 10, 2], ["poison", 4, 2]]);
    // A weaker burn changes nothing, even though it is stronger than the poison. A stronger poison takes the poison's place.
    expect(onFoe(put(both, "foe", burn(6, 5)))).toEqual([["burn", 10, 2], ["poison", 4, 2]]);
    expect(onFoe(put(both, "foe", poison(8, 5)))).toEqual([["burn", 10, 2], ["poison", 8, 5]]);
  });

  test("one with no label counts as the same as either, whichever lands first", () => {
    expect(onFoe(put(duel(), "foe", noLabel(8, 3), burn(5, 2)))).toEqual([["damageOverTime", 8, 3]]);
    expect(onFoe(put(duel(), "foe", noLabel(8, 3), poison(9, 2)))).toEqual([["poison", 9, 2]]);
    expect(onFoe(put(duel(), "foe", burn(5, 2), noLabel(8, 3)))).toEqual([["damageOverTime", 8, 3]]);
    expect(onFoe(put(duel(), "foe", poison(9, 2), noLabel(8, 3)))).toEqual([["poison", 9, 2]]);
  });

  test("one with no label meets the stronger one on a creature that has both, so there are never three", () => {
    for (const both of [[burn(10, 3), poison(4, 3)], [poison(4, 3), burn(10, 3)]]) {
      const battle = put(duel(), "foe", ...both);
      expect(onFoe(put(battle, "foe", noLabel(6, 5))).sort()).toEqual([["burn", 10, 3], ["poison", 4, 3]]);
      expect(onFoe(put(battle, "foe", noLabel(12, 5))).sort()).toEqual([["damageOverTime", 12, 5], ["poison", 4, 3]]);
    }
  });

  test("a creature defeated by the first is not hurt by the second", () => {
    const { battle, events } = endRound(put(duel({}, { health: 10 }), "foe", burn(10, 3), poison(4, 3)));
    expect(eventsOf(events, "damageOverTime")).toMatchObject([{ kind: "burn", defeated: true }]);
    expect(battle.winner).toBe("left");
  });

  test("a shield absorbs them one after the other", () => {
    const { events } = endRound(put(duel(), "foe", burn(10, 3), poison(4, 3), effect("shield", 12, 2)));
    expect(eventsOf(events, "damageOverTime").map((event) => [event.kind, event.absorbed, event.healthLost])).toEqual([
      ["burn", 10, 0],
      ["poison", 2, 2],
    ]);
  });

  test("a Cleanse removes both, and says so for each", () => {
    const { battle, events } = play(put(duel(), "me", burn(10, 3), poison(4, 3)), CLEANSE, "me");
    expect(eventsOf(events, "effectRemoved").map((event) => event.effect)).toEqual(["burn", "poison"]);
    expect(effectsOn(battle, "me")).toEqual([]);
  });

  test("one that did nothing is named too", () => {
    const strikeAndBurn = testSkill("test-strike-and-burn", {
      target: "oneEnemy",
      effects: [{ effect: "strike", strength: 30 }, { effect: "damageOverTime", strength: 20, turns: 2, kind: "burn" }],
    });
    const battle = start(
      creature("me", "left", [strikeAndBurn], { speed: 22 }),
      creature("foe", "right", EVERY_SKILL, { speed: 21, health: 10 }),
      creature("other", "right", EVERY_SKILL, { speed: 20 }),
    );
    const { events } = play(battle, "test-strike-and-burn", "foe");
    expect(eventsOf(events, "effectDidNothing")).toMatchObject([{ effect: "burn", reason: "targetDefeated" }]);
  });
});

describe("a skill with two effects", () => {
  const DRAIN = testSkill("test-drain", {
    target: "oneEnemy",
    effects: [
      { effect: "strike", strength: 30 },
      { effect: "heal", strength: 10 },
    ],
  });
  const ODD = testSkill("test-odd", {
    target: "self",
    effects: [
      { effect: "shield", strength: 10, turns: 2 },
      { effect: "strike", strength: 30 },
    ],
  });
  const mine = () =>
    start(creature("me", "left", [DRAIN, ODD], { speed: 21 }), creature("foe", "right", [STRIKE], { speed: 20 }));

  test("aimed at an enemy, an effect that helps lands on the creature using the skill", () => {
    let battle = rest(mine()).battle;
    battle = play(battle, STRIKE, "me").battle;
    const { battle: after, events } = play(battle, "test-drain", "foe");
    expect(of(after, "foe").health).toBe(70);
    expect(eventsOf(events, "heal")).toEqual([
      { type: "heal", byId: "me", skillId: "test-drain", targetId: "me", amount: 10, healthLeft: 80 },
    ]);
  });

  test("aimed at itself or an ally, an effect that harms has no enemy to land on and says so", () => {
    const { battle, events } = play(mine(), "test-odd");
    expect(effectsOn(battle, "me")).toEqual(["shield"]);
    expect(eventsOf(events, "effectDidNothing")).toEqual([
      { type: "effectDidNothing", byId: "me", skillId: "test-odd", targetId: null, effect: "strike", reason: "noEnemyChosen" },
    ]);
    expect(of(battle, "foe").health).toBe(100);
  });

  test("the second effect does nothing to a target the first one defeated", () => {
    const battle = start(
      creature("me", "left", EVERY_SKILL, { speed: 22 }),
      creature("weak", "right", EVERY_SKILL, { speed: 21, health: 40 }),
      creature("foe", "right", EVERY_SKILL, { speed: 20 }),
    );
    const { events } = play(battle, STRIKE_AND_EXPOSE, "weak");
    expect(events.map((event) => event.type)).toEqual(["skillUsed", "damage", "effectDidNothing"]);
    expect(events[2]).toMatchObject({ effect: "empowerExpose", targetId: "weak", reason: "targetDefeated" });
  });
});

describe("applyEffect", () => {
  test("puts an effect on a creature and tells what happened, without changing the battle it was given", () => {
    const battle = frozen(duel());
    const { battle: after, events } = applyEffect(battle, "foe", effect("shield", 20, 2, "me"), rules);
    expect(events).toEqual([
      { type: "effectApplied", byId: "me", skillId: null, targetId: "foe", effect: "shield", size: 20, turns: 2 },
    ]);
    expect(effectsOn(after, "foe")).toEqual(["shield"]);
    expect(effectsOn(battle, "foe")).toEqual([]);
  });

  test("an effect that lands on the creature whose turn it is starts its timer from that creature's next turn", () => {
    // It is "me" to move. A shield of one turn must still be there when the foe hits back.
    let battle = put(duel(), "me", effect("shield", 20, 1, "me"));
    battle = rest(battle).battle;
    expect(effectsOn(battle, "me")).toEqual(["shield"]);
    battle = rest(battle).battle; // foe
    battle = rest(battle).battle; // me: its one turn
    expect(effectsOn(battle, "me")).toEqual([]);
  });

  test("does nothing to a defeated creature", () => {
    const over = play(duel({}, { health: 30 }), STRIKE, "foe").battle;
    const { events } = applyEffect(over, "foe", effect("shield", 20, 2, "me"), rules);
    expect(events[0]).toMatchObject({ type: "effectDidNothing", reason: "targetDefeated" });
  });

  test("refuses an effect whose numbers make no sense", () => {
    expect(() => applyEffect(duel(), "foe", effect("shield", -5, 2), rules)).toThrow("size of zero or more");
    expect(() => applyEffect(duel(), "foe", effect("shield", 20, 0), rules)).toThrow("whole number of turns");
    expect(() => applyEffect(duel(), "foe", effect("shield", 20, null), rules)).toThrow("whole number of turns");
    expect(() => applyEffect(duel(), "foe", effect("stun", 0, 2), rules)).toThrow("Only Stun has none");
  });

  test("refuses a creature that is not in the battle", () => {
    expect(() => applyEffect(duel(), "ghost", effect("shield", 20, 2), rules)).toThrow("No creature with id ghost");
  });
});
