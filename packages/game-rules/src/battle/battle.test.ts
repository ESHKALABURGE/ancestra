import { describe, expect, test } from "vitest";
import { PLACEHOLDER_SKILLS } from "../placeholders/placeholder-classes";
import { placeholderCreature } from "../placeholders/placeholder-creatures";
import { seededRandom } from "../random";
import {
  legalTargets,
  playMove,
  startBattle,
  STARTING_BATTLE_RULES,
  turnQueue,
  type Battle,
  type BattleCreature,
  type BattleRules,
  type Move,
} from "./battle";
import type { Stats } from "./damage";

// Every creature, skill and stat here is a placeholder. None of it is real content.
// The effects, waits, lucky hits, adjustments and sudden death have their own test files beside this one.
// A hit moves up or down a little at random (damage.test.ts). Here it does not, so a test can say exactly what it does.
const rules: BattleRules = { ...STARTING_BATTLE_RULES, settings: { ...STARTING_BATTLE_RULES.settings, damageSpread: 0 } };
const STRIKE = "placeholder-red-arms-1"; // Strike, strength 30, one enemy. It never waits.
const HEAL = "placeholder-red-eyes-1"; // Heal, one ally
const SHIELD = "placeholder-red-mantle-1"; // Shield, itself
const SWEEP = "placeholder-blue-arms-2"; // Sweep, strength 15, all enemies
const FLURRY = "placeholder-red-arms-4"; // Flurry, 3 hits of strength 18, one enemy
const STRIKE_AND_EXPOSE = "placeholder-red-arms-3"; // Strike 40, then Expose

const red = (id: string, side: string, stats: Partial<Stats> = {}) => placeholderCreature(id, side, "red", stats);
/** A red placeholder creature that also carries some extra placeholder skills. */
function redWith(id: string, side: string, extraSkillIds: string[], stats: Partial<Stats> = {}): BattleCreature {
  const base = red(id, side, stats);
  const extra = extraSkillIds.map((skillId) => PLACEHOLDER_SKILLS.find((skill) => skill.id === skillId)!);
  return { ...base, skills: [...base.skills, ...extra] };
}
const start = (...creatures: BattleCreature[]) => startBattle(creatures, rules, seededRandom(1));
const play = (battle: Battle, move: Move) => playMove(battle, move, rules, seededRandom(1));
/** The creature whose turn it is shields itself, which hurts nobody. No skill waits here, so it can do so every turn. */
const noWaits: BattleRules = {
  ...rules,
  settings: {
    ...rules.settings,
    waits: { commonSingleAttack: 0, common: 0, uncommon: 0, rare: 0, stun: 0, cleanseWholeTeam: 0, invisible: 0, invisibleOnRare: 0 },
  },
};
const pass = (battle: Battle) => playMove(battle, { skillId: SHIELD }, noWaits, seededRandom(1)).battle;
const of = (battle: Battle, id: string) => battle.fighters.find((fighter) => fighter.id === id)!;

/** Each creature in turn strikes the first enemy still standing, until the battle ends. */
function fightToTheEnd(battle: Battle): Battle {
  let current = battle;
  while (current.winner === null) {
    expect(current.movesPlayed).toBeLessThan(500);
    current = play(current, { skillId: STRIKE, targetId: legalTargets(current, STRIKE)![0] }).battle;
  }
  return current;
}

describe("a battle of any size from 1v1 to 3v3", () => {
  const team = (side: string, size: number) =>
    Array.from({ length: size }, (_, i) => red(`${side}${i + 1}`, side, { speed: 20 + i }));

  test.each([
    [1, 1],
    [2, 2],
    [3, 3],
    [1, 3],
    [3, 1],
    [2, 3],
  ])("%i against %i runs from the first move to a winner", (left, right) => {
    const end = fightToTheEnd(start(...team("left", left), ...team("right", right)));
    const loser = end.winner === "left" ? "right" : "left";
    expect(end.fighters.filter((fighter) => fighter.side === loser).every((fighter) => fighter.defeated)).toBe(true);
    expect(end.fighters.some((fighter) => fighter.side === end.winner && !fighter.defeated)).toBe(true);
  });

  test("a team of none, or of four, is refused", () => {
    expect(() => start(...team("left", 4), ...team("right", 1))).toThrow("from 1 to 3");
    expect(() => start(...team("left", 2))).toThrow("exactly two sides");
  });

  test("a battle has exactly two sides", () => {
    expect(() => start(red("a", "left"), red("b", "right"), red("c", "third"))).toThrow("exactly two sides");
  });

  test("a creature needs at least one skill and Health above zero", () => {
    expect(() => start({ ...red("a", "left"), skills: [] }, red("b", "right"))).toThrow("no skills");
    expect(() => start(red("a", "left", { health: 0 }), red("b", "right"))).toThrow("Health");
  });

  test("every creature needs its own id", () => {
    expect(() => start(red("a", "left"), red("a", "right"))).toThrow("its own id");
  });

  test("every creature starts at full Health and nobody has won", () => {
    const battle = start(red("a", "left", { health: 80 }), red("b", "right"));
    expect(of(battle, "a").health).toBe(80);
    expect(of(battle, "b").health).toBe(100);
    expect(battle.winner).toBeNull();
    expect(battle.movesPlayed).toBe(0);
  });
});

describe("it uses the turn order", () => {
  test("the fastest creature moves first", () => {
    const battle = start(red("slow", "left", { speed: 10 }), red("fast", "right", { speed: 40 }));
    expect(battle.actorId).toBe("fast");
  });

  test("after a move, the turn passes to whoever is next by Speed", () => {
    let battle = start(red("a", "left", { speed: 50 }), red("b", "right", { speed: 35 }));
    const actors = [battle.actorId];
    for (let i = 0; i < 4; i += 1) {
      battle = pass(battle);
      actors.push(battle.actorId);
    }
    // The same order the turn order tests expect for Speeds of 50 and 35.
    expect(actors).toEqual(["a", "b", "a", "b", "a"]);
  });

  test("the two-turn guardrail holds in a battle, counted afresh each cycle", () => {
    let battle = start(red("fast", "left", { speed: 100 }), red("slow", "right", { speed: 10 }));
    const actors = [battle.actorId];
    for (let i = 0; i < 5; i += 1) {
      battle = pass(battle);
      actors.push(battle.actorId);
    }
    // Two turns for the fast creature, then the slow one, in every cycle (battle.md 1.2).
    expect(actors).toEqual(["fast", "fast", "slow", "fast", "fast", "slow"]);
  });

  test("a defeat that leaves nobody still to act starts a new cycle at once", () => {
    // The weak creature is knocked out before its first turn. By then the fast creature has had
    // two turns and is waiting, and the other two have had one each.
    let battle = start(
      red("fast", "left", { speed: 100 }),
      red("striker", "left", { speed: 40 }),
      red("weak", "right", { speed: 10, health: 30 }),
      red("other", "right", { speed: 45 }),
    );
    const actors = [battle.actorId];
    const moves: Move[] = [
      { skillId: SHIELD },
      { skillId: SHIELD },
      { skillId: SHIELD },
      { skillId: STRIKE, targetId: "weak" },
      { skillId: SHIELD },
      { skillId: SHIELD },
      { skillId: SHIELD },
      { skillId: SHIELD },
    ];
    for (const move of moves) {
      // No skill waits here, so a creature can shield itself on every turn it has.
      battle = playMove(battle, move, noWaits, seededRandom(1)).battle;
      actors.push(battle.actorId);
    }
    expect(of(battle, "weak").defeated).toBe(true);
    // The fast creature moves straight after the knock-out, and gets two turns in each cycle after it.
    expect(actors).toEqual(["fast", "fast", "other", "striker", "fast", "fast", "other", "striker", "fast"]);
  });

  test("the screen's queue starts with the creature moving now and matches what then happens", () => {
    let battle = start(red("a", "left", { speed: 31 }), red("b", "left", { speed: 12 }), red("c", "right", { speed: 23 }));
    const queue = turnQueue(battle, rules, 8);
    expect(queue[0]).toBe(battle.actorId);
    const actors = [battle.actorId];
    for (let i = 0; i < 7; i += 1) {
      battle = pass(battle);
      actors.push(battle.actorId);
    }
    expect(queue).toEqual(actors);
  });

  test("a defeated creature never moves again", () => {
    // The slow creature is knocked out before its first turn.
    let battle = start(
      red("a", "left", { speed: 50 }),
      red("weak", "right", { speed: 10, health: 30 }),
      red("other", "right", { speed: 20 }),
    );
    battle = play(battle, { skillId: STRIKE, targetId: "weak" }).battle;
    expect(of(battle, "weak").defeated).toBe(true);
    for (let i = 0; i < 12; i += 1) {
      expect(battle.actorId).not.toBe("weak");
      battle = pass(battle);
    }
    expect(turnQueue(battle, rules, 10)).not.toContain("weak");
  });
});

describe("a chosen move and target", () => {
  const threeVsTwo = () =>
    start(
      red("me", "left", { speed: 60 }),
      red("friend", "left", { speed: 12 }),
      red("foe1", "right", { speed: 11 }),
      red("foe2", "right", { speed: 10 }),
    );

  test("a skill aimed at one enemy can choose any enemy still standing", () => {
    expect(legalTargets(threeVsTwo(), STRIKE)).toEqual(["foe1", "foe2"]);
  });

  test("a skill aimed at one ally can choose a teammate or the creature itself", () => {
    expect(legalTargets(threeVsTwo(), HEAL)).toEqual(["me", "friend"]);
  });

  test("a skill aimed at a whole team or at the creature itself takes no chosen target", () => {
    const battle = start(redWith("me", "left", [SWEEP], { speed: 60 }), red("foe", "right"));
    expect(legalTargets(battle, SWEEP)).toBeNull();
    expect(legalTargets(battle, SHIELD)).toBeNull();
    expect(() => play(battle, { skillId: SWEEP, targetId: "foe" })).toThrow("does not take a chosen target");
  });

  test("the player's chosen target is the one that is hit", () => {
    const after = play(threeVsTwo(), { skillId: STRIKE, targetId: "foe2" }).battle;
    expect(of(after, "foe2").health).toBe(70);
    expect(of(after, "foe1").health).toBe(100);
  });

  test("a move with no target, an ally, or an unknown creature as its enemy target is refused", () => {
    const battle = threeVsTwo();
    expect(() => play(battle, { skillId: STRIKE })).toThrow("legal target");
    expect(() => play(battle, { skillId: STRIKE, targetId: "friend" })).toThrow("legal target");
    expect(() => play(battle, { skillId: STRIKE, targetId: "ghost" })).toThrow("legal target");
    expect(() => play(battle, { skillId: HEAL, targetId: "foe1" })).toThrow("legal target");
  });

  test("a defeated creature cannot be chosen", () => {
    let battle = start(red("me", "left", { speed: 100 }), red("weak", "right", { health: 30, speed: 10 }), red("foe", "right", { speed: 11 }));
    battle = play(battle, { skillId: STRIKE, targetId: "weak" }).battle;
    expect(battle.actorId).toBe("me");
    expect(legalTargets(battle, STRIKE)).toEqual(["foe"]);
    expect(() => play(battle, { skillId: STRIKE, targetId: "weak" })).toThrow("legal target");
  });

  test("a creature can only use its own skills", () => {
    expect(() => play(threeVsTwo(), { skillId: SWEEP })).toThrow("does not have the skill");
    expect(() => play(threeVsTwo(), { skillId: "no-such-skill" })).toThrow("does not have the skill");
  });
});

describe("damage", () => {
  const duel = (attacker: Partial<Stats> = {}, defender: Partial<Stats> = {}, skills: string[] = []) =>
    start(redWith("me", "left", skills, { speed: 100, ...attacker }), red("foe", "right", { speed: 10, ...defender }));

  test("a Strike takes its damage from the target's Health", () => {
    const { battle, events } = play(duel(), { skillId: STRIKE, targetId: "foe" });
    expect(of(battle, "foe").health).toBe(70);
    expect(events).toEqual([
      { type: "skillUsed", byId: "me", skillId: STRIKE, ex: false, targetId: "foe" },
      {
        type: "damage",
        byId: "me",
        skillId: STRIKE,
        targetId: "foe",
        amount: 30,
        lucky: false,
        absorbed: 0,
        healthLost: 30,
        healthLeft: 70,
        defeated: false,
      },
    ]);
  });

  test("the attacker's and the defender's stats change the damage (stand-in formula)", () => {
    expect(of(play(duel({ attack: 20 }), { skillId: STRIKE, targetId: "foe" }).battle, "foe").health).toBe(40);
    expect(of(play(duel({}, { defense: 20 }), { skillId: STRIKE, targetId: "foe" }).battle, "foe").health).toBe(85);
  });

  test("a hit never does less than 1 (stand-in formula)", () => {
    expect(of(play(duel({}, { defense: 100000 }), { skillId: STRIKE, targetId: "foe" }).battle, "foe").health).toBe(99);
  });

  test("Health never goes below zero", () => {
    const { battle, events } = play(duel({ attack: 1000 }), { skillId: STRIKE, targetId: "foe" });
    expect(of(battle, "foe").health).toBe(0);
    expect(events[1]).toMatchObject({ amount: 3000, healthLost: 100, healthLeft: 0, defeated: true });
  });

  test("a Sweep hits every enemy still standing, and no ally", () => {
    let battle = start(
      redWith("me", "left", [SWEEP], { speed: 100 }),
      red("friend", "left", { speed: 9 }),
      red("weak", "right", { speed: 10, health: 30 }),
      red("foe2", "right", { speed: 11 }),
      red("foe3", "right", { speed: 12 }),
    );
    battle = play(battle, { skillId: STRIKE, targetId: "weak" }).battle;
    const { battle: after, events } = play(battle, { skillId: SWEEP });
    expect(events.map((event) => (event.type === "damage" ? event.targetId : event.type))).toEqual([
      "skillUsed",
      "foe2",
      "foe3",
    ]);
    expect(of(after, "foe2").health).toBe(85);
    expect(of(after, "foe3").health).toBe(85);
    expect(of(after, "friend").health).toBe(100);
    expect(of(after, "me").health).toBe(100);
  });

  test("a Flurry lands several hits in a row on one target", () => {
    const { battle, events } = play(duel({}, {}, [FLURRY]), { skillId: FLURRY, targetId: "foe" });
    const hits = events.filter((event) => event.type === "damage");
    expect(hits).toHaveLength(3);
    expect(hits.every((event) => event.amount === 18)).toBe(true);
    expect(of(battle, "foe").health).toBe(46);
  });

  test("a Flurry stops once its target is defeated", () => {
    const { events } = play(duel({}, { health: 20 }, [FLURRY]), { skillId: FLURRY, targetId: "foe" });
    expect(events.filter((event) => event.type === "damage")).toHaveLength(2);
  });

  test("the formula is one function that can be swapped", () => {
    const sevens: BattleRules = { ...rules, damage: () => 7 };
    const after = playMove(duel(), { skillId: STRIKE, targetId: "foe" }, sevens, seededRandom(1)).battle;
    expect(of(after, "foe").health).toBe(93);
  });

  test("the formula is given the hit and the battle's random source", () => {
    const seen: unknown[] = [];
    const spying: BattleRules = {
      ...rules,
      damage: (hit, random) => {
        seen.push(hit);
        return random() < 2 ? 1 : 0;
      },
    };
    const battle = duel({ attack: 12 }, { defense: 8 });
    playMove(battle, { skillId: STRIKE, targetId: "foe" }, spying, seededRandom(5));
    expect(seen).toEqual([{ attacker: of(battle, "me").stats, defender: of(battle, "foe").stats, strength: 30 }]);
  });

  test("a formula that gives an amount below zero, or no number at all, is refused", () => {
    for (const bad of [-5, Number.NaN, Number.POSITIVE_INFINITY]) {
      const broken: BattleRules = { ...rules, damage: () => bad };
      expect(() => playMove(duel(), { skillId: STRIKE, targetId: "foe" }, broken, seededRandom(1))).toThrow("makes no sense");
    }
  });

  test("an effect that does nothing says so and why, and the turn still passes", () => {
    const battle = duel();
    const { battle: after, events } = play(battle, { skillId: HEAL, targetId: "me" });
    expect(events).toEqual([
      { type: "skillUsed", byId: "me", skillId: HEAL, ex: false, targetId: "me" },
      { type: "effectDidNothing", byId: "me", skillId: HEAL, targetId: "me", effect: "heal", reason: "fullHealth" },
    ]);
    expect(after.fighters.map((fighter) => fighter.health)).toEqual([100, 100]);
    expect(after.movesPlayed).toBe(1);
  });

  test("on a skill with two effects, both run, in the order they are written", () => {
    const { battle, events } = play(duel({}, {}, [STRIKE_AND_EXPOSE]), { skillId: STRIKE_AND_EXPOSE, targetId: "foe" });
    expect(of(battle, "foe").health).toBe(60);
    expect(events.map((event) => event.type)).toEqual(["skillUsed", "damage", "effectApplied"]);
  });
});

describe("how a battle ends", () => {
  test("it ends when the last creature on a side is defeated, and the other side wins", () => {
    const battle = start(red("me", "left", { speed: 100 }), red("foe", "right", { speed: 10, health: 30 }));
    const { battle: after, events } = play(battle, { skillId: STRIKE, targetId: "foe" });
    expect(after.winner).toBe("left");
    expect(after.actorId).toBeNull();
    expect(events.at(-1)).toEqual({ type: "ended", winner: "left" });
  });

  test("either side can win", () => {
    const battle = start(red("me", "left", { speed: 10, health: 30 }), red("foe", "right", { speed: 100 }));
    expect(play(battle, { skillId: STRIKE, targetId: "me" }).battle.winner).toBe("right");
  });

  test("it does not end while a side still has a creature standing", () => {
    const battle = start(
      red("me", "left", { speed: 100 }),
      red("weak", "right", { speed: 10, health: 30 }),
      red("foe", "right", { speed: 11 }),
    );
    const { battle: after, events } = play(battle, { skillId: STRIKE, targetId: "weak" });
    expect(after.winner).toBeNull();
    expect(after.actorId).not.toBeNull();
    expect(events.some((event) => event.type === "ended")).toBe(false);
  });

  test("a Sweep that defeats the whole enemy team ends it", () => {
    const battle = start(
      redWith("me", "left", [SWEEP], { speed: 100, attack: 100 }),
      red("foe1", "right", { speed: 10 }),
      red("foe2", "right", { speed: 11 }),
      red("foe3", "right", { speed: 12 }),
    );
    const { battle: after, events } = play(battle, { skillId: SWEEP });
    expect(after.winner).toBe("left");
    expect(events.filter((event) => event.type === "damage")).toHaveLength(3);
  });

  test("once it has ended, a skill's second effect does not run", () => {
    const battle = start(redWith("me", "left", [STRIKE_AND_EXPOSE], { speed: 100 }), red("foe", "right", { health: 40 }));
    const { events } = play(battle, { skillId: STRIKE_AND_EXPOSE, targetId: "foe" });
    expect(events.map((event) => event.type)).toEqual(["skillUsed", "damage", "ended"]);
  });

  test("once it has ended, no more moves can be played", () => {
    const over = fightToTheEnd(start(red("me", "left"), red("foe", "right")));
    expect(() => play(over, { skillId: STRIKE, targetId: "foe" })).toThrow("The battle is over");
    expect(() => legalTargets(over, STRIKE)).toThrow("The battle is over");
    expect(turnQueue(over, rules, 5)).toEqual([]);
  });

  test("the loser's creatures are all defeated and the count of moves is kept", () => {
    const over = fightToTheEnd(start(red("me", "left", { speed: 21 }), red("foe", "right", { speed: 20 })));
    // Each needs four Strikes of 30 to bring down 100 Health, and the faster one gets there first.
    expect(over.winner).toBe("left");
    expect(over.movesPlayed).toBe(7);
    expect(of(over, "foe").defeated).toBe(true);
    expect(of(over, "me").health).toBe(10);
  });
});

describe("it is repeatable and safe", () => {
  test("the same seed and the same moves give the same battle", () => {
    const creatures = [red("a", "left"), red("b", "left"), red("c", "right"), red("d", "right")];
    const one = fightToTheEnd(startBattle(creatures, rules, seededRandom(9)));
    const two = fightToTheEnd(startBattle(creatures, rules, seededRandom(9)));
    expect(one).toEqual(two);
  });

  test("the battle passed in is not changed by a move", () => {
    const battle = start(red("me", "left", { speed: 100 }), red("foe", "right"));
    const before = JSON.stringify(battle);
    play(battle, { skillId: STRIKE, targetId: "foe" });
    expect(JSON.stringify(battle)).toBe(before);
  });
});
