import { describe, expect, test } from "vitest";
import { randomIndex, seededRandom } from "../random";
import { placeholderCreature } from "../placeholders/placeholder-creatures";
import {
  applyEffect,
  legalMoves,
  PLAIN_ATTACK_ID,
  REST_ID,
  playMove,
  startBattle,
  suddenDeathShare,
  turnQueueInRounds,
  type Battle,
  type BattleCreature,
  type BattleEvent,
  type BattleRules,
} from "./battle";
import {
  creature,
  effectsOn,
  endRound,
  eventsOf,
  frozen,
  noSuddenDeath,
  plentyOfMana,
  of,
  placeholderSkill,
  play,
  rest,
  rules,
  rulesWith,
  start,
} from "./test-kit";

// Every creature, skill and stat here is a placeholder. None of it is real content.
const STRIKE = "placeholder-red-arms-1"; // Strike 30, one enemy
const HEAL = "placeholder-red-crown-3"; // Heal 20, one ally
const SHIELD = "placeholder-red-mantle-1"; // Shield 25 for 2 rounds, itself
const STUN = "placeholder-red-crown-1"; // Stun, one enemy
const SKILLS = [STRIKE, HEAL, SHIELD, STUN];

const pair = (mine = {}, theirs = {}): BattleCreature[] => [
  creature("me", "left", SKILLS, { speed: 21, ...mine }),
  creature("foe", "right", SKILLS, { speed: 20, ...theirs }),
];
/** Sudden death from the second round: a tenth of full Health, and a twentieth more each round. */
const soon = rulesWith({ suddenDeath: { startsAfterRound: 1, firstDamageShare: 0.1, growthShare: 0.05 } });

describe("sudden death (battle.md 7.4)", () => {
  test("is nothing through the last quiet round, then starts and grows with every round", () => {
    const settings = { startsAfterRound: 10, firstDamageShare: 0.05, growthShare: 0.05 };
    for (let round = 1; round <= 10; round += 1) expect(suddenDeathShare(round, settings)).toBe(0);
    expect(suddenDeathShare(11, settings)).toBeCloseTo(0.05);
    expect(suddenDeathShare(12, settings)).toBeCloseTo(0.1);
    expect(suddenDeathShare(13, settings)).toBeCloseTo(0.15);
  });

  test("the start and the growth are settings", () => {
    expect(rules.settings.suddenDeath).toEqual({ startsAfterRound: 10, firstDamageShare: 0.05, growthShare: 0.05 });
  });

  test("with the starting settings nobody is hurt through round 10, and everybody loses 5% as round 11 ends", () => {
    let battle = start(...pair());
    while (battle.round < 11) {
      const ended = endRound(battle);
      expect(eventsOf(ended.events, "suddenDeathDamage")).toEqual([]);
      battle = ended.battle;
    }
    battle = endRound(battle).battle;
    expect(battle.fighters.map((fighter) => fighter.health)).toEqual([95, 95]);
  });

  test("everybody takes the damage together at the end of each round", () => {
    const first = endRound(startBattle(pair(), soon, seededRandom(1)), soon); // no sudden death yet
    expect(eventsOf(first.events, "suddenDeathDamage")).toEqual([]);
    const second = endRound(first.battle, soon);
    expect(eventsOf(second.events, "suddenDeathDamage")).toEqual([
      { type: "suddenDeathDamage", targetId: "me", amount: 10, healthLeft: 90, defeated: false },
      { type: "suddenDeathDamage", targetId: "foe", amount: 10, healthLeft: 90, defeated: false },
    ]);
    const third = endRound(second.battle, soon);
    expect(eventsOf(third.events, "suddenDeathDamage").map((event) => [event.targetId, event.amount, event.healthLeft])).toEqual([
      ["me", 15, 75],
      ["foe", 15, 75],
    ]);
  });

  test("it is a share of each creature's own full Health", () => {
    let battle = startBattle(pair({ health: 500 }), soon, seededRandom(1));
    battle = endRound(endRound(battle, soon).battle, soon).battle;
    expect(battle.fighters.map((fighter) => fighter.health)).toEqual([450, 90]);
  });

  test("no shield absorbs it", () => {
    let battle = startBattle(pair(), soon, seededRandom(1));
    battle = applyEffect(battle, "me", { kind: "shield", size: 25, turns: 5, byId: "me", skillId: null }, soon).battle;
    const { battle: after, events } = endRound(endRound(battle, soon).battle, soon);
    expect(eventsOf(events, "suddenDeathDamage")[0]).toMatchObject({ targetId: "me", amount: 10, healthLeft: 90 });
    expect(of(after, "me").effects[0]).toMatchObject({ kind: "shield", size: 25 });
  });

  test("it defeats creatures at the end of a round, and that can end the battle", () => {
    let battle = rest(startBattle(pair({}, { health: 1000 }), soon, seededRandom(1)), soon).battle;
    battle = play(battle, STRIKE, "me", soon).battle; // "me" is down to 70%, and the foe is at full Health
    let last: BattleEvent[] = [];
    while (battle.winner === null) {
      expect(battle.round).toBeLessThan(10);
      ({ battle, events: last } = endRound(battle, soon));
    }
    expect(battle.winner).toBe("right");
    expect(eventsOf(last, "suddenDeathDamage")[0]).toMatchObject({ targetId: "me", healthLeft: 0, defeated: true });
    expect(last.at(-1)).toEqual({ type: "ended", winner: "right" });
  });

  /** Two healers: each heals itself whenever it can, and otherwise uses its plain attack. */
  function healersFight(withRules: BattleRules, moves: number): Battle {
    let battle = startBattle(
      [creature("a", "left", [HEAL], { speed: 21 }), creature("b", "right", [HEAL], { speed: 20 })],
      withRules,
      seededRandom(1),
    );
    for (let move = 0; move < moves && battle.winner === null; move += 1) {
      const legal = legalMoves(battle, withRules);
      const heal = legal.find((candidate) => candidate.skillId === HEAL);
      const attack = legal.find((candidate) => candidate.skillId === PLAIN_ATTACK_ID)!;
      const chosen = heal ? { skillId: HEAL, targetId: battle.actorId! } : { skillId: PLAIN_ATTACK_ID, targetId: attack.targets![0] };
      battle = playMove(battle, chosen, withRules, seededRandom(1)).battle;
    }
    return battle;
  }

  test("without it, a fight between two healers never ends", () => {
    const battle = healersFight(noSuddenDeath, 1000);
    expect(battle.winner).toBeNull();
    expect(battle.movesPlayed).toBe(1000);
    expect(battle.fighters.every((fighter) => fighter.health >= 85)).toBe(true);
  });

  test("with it, the same fight ends", () => {
    const battle = healersFight(rules, 1000);
    expect(battle.winner).not.toBeNull();
    expect(battle.round).toBeGreaterThan(10);
    expect(battle.round).toBeLessThanOrEqual(20);
  });
});

describe("the end of a round", () => {
  const poison = { kind: "damageOverTime", size: 8, turns: 3, byId: "foe", skillId: null } as const;
  const recovery = { kind: "recovery", size: 20, turns: 3, byId: "me", skillId: null } as const;
  const stun = { kind: "stun", size: 0, turns: null, byId: "me", skillId: null } as const;
  const empower = { kind: "empower", size: 10, turns: 1, byId: "me", skillId: null } as const;
  const put = (battle: Battle, id: string, ...effects: Parameters<typeof applyEffect>[2][]) =>
    effects.reduce((current, effect) => applyEffect(current, id, effect, rules).battle, battle);

  test("in order: the round ends, then damage over time, Recovery, sudden death, and what runs out", () => {
    const atOnce = rulesWith({ suddenDeath: { startsAfterRound: 0, firstDamageShare: 0.1, growthShare: 0.05 } });
    const battle = put(startBattle(pair(), atOnce, seededRandom(1)), "me", empower, recovery, poison);
    const { battle: after, events } = endRound(battle, atOnce);
    expect(events.slice(events.findIndex((event) => event.type === "roundEnded"))).toEqual([
      { type: "roundEnded", round: 1 },
      { type: "damageOverTime", byId: "foe", skillId: null, targetId: "me", amount: 8, absorbed: 0, healthLost: 8, healthLeft: 92, defeated: false },
      { type: "recovery", byId: "me", skillId: null, targetId: "me", amount: 8, healthLeft: 100 },
      { type: "suddenDeathDamage", targetId: "me", amount: 10, healthLeft: 90, defeated: false },
      { type: "suddenDeathDamage", targetId: "foe", amount: 10, healthLeft: 90, defeated: false },
      { type: "effectExpired", targetId: "me", effect: "empower" },
    ]);
    expect([after.round, after.actorId]).toEqual([2, "me"]);
  });

  test("nothing ticks before it: a turn in the middle of a round only gives its creature mana", () => {
    const battle = put(start(...pair()), "foe", poison, { ...recovery, byId: "foe" });
    const { battle: after, events } = rest(battle); // me; the foe still has to act
    expect(events.map((event) => event.type)).toEqual(["skillUsed", "damage"]);
    expect([after.round, after.actorId, of(after, "foe").health]).toEqual([1, "foe", 100]);
  });

  test("a creature defeated by damage over time is out before its recovery", () => {
    const battle = put(start(...pair({}, { health: 8 })), "foe", { ...poison, byId: "me" }, { ...recovery, byId: "foe" });
    const { battle: after, events } = endRound(battle);
    expect(eventsOf(events, "damageOverTime")[0]).toMatchObject({ targetId: "foe", defeated: true });
    expect(eventsOf(events, "recovery")).toEqual([]);
    expect(after.winner).toBe("left");
  });

  test("a shield absorbs damage over time", () => {
    const battle = put(start(...pair()), "foe", { ...poison, byId: "me" }, { kind: "shield", size: 5, turns: 3, byId: "foe", skillId: null });
    const { battle: after, events } = endRound(battle);
    expect(eventsOf(events, "damageOverTime")[0]).toMatchObject({ amount: 8, absorbed: 5, healthLost: 3, healthLeft: 97 });
    expect(eventsOf(events, "effectRemoved")[0]).toMatchObject({ effect: "shield", reason: "usedUp" });
    expect(effectsOn(after, "foe")).toEqual(["damageOverTime"]);
  });

  test("a stunned creature loses its turn, and is then hurt and healed as the round ends", () => {
    const battle = put(start(...pair({}, { health: 200 })), "foe", { ...poison, byId: "me" }, { ...recovery, byId: "foe" }, stun);
    const { battle: after, events } = rest(battle);
    expect(events.slice(2).map((event) => event.type)).toEqual(["turnLost", "effectExpired", "roundEnded", "damageOverTime", "recovery"]);
    expect(after.actorId).toBe("me");
    expect(of(after, "foe").effects.map((effect) => [effect.kind, effect.turnsLeft])).toEqual([
      ["damageOverTime", 2],
      ["recovery", 2],
    ]);
  });

  test("a stunned creature's turn passes by itself, and one move returns everything that happened", () => {
    const battle = start(
      creature("a", "left", SKILLS, { speed: 23 }),
      creature("b", "left", SKILLS, { speed: 22 }),
      creature("foe1", "right", SKILLS, { speed: 21 }),
      creature("foe2", "right", SKILLS, { speed: 20 }),
    );
    const first = play(battle, STUN, "foe1");
    expect(first.battle.actorId).toBe("b");
    const second = play(first.battle, STUN, "foe2");
    // Both enemies lose their turns one after the other, the round ends, and it is "a" to move again.
    expect(second.events).toEqual([
      { type: "skillUsed", byId: "b", skillId: STUN, ex: false, targetId: "foe2" },
      { type: "effectApplied", byId: "b", skillId: STUN, targetId: "foe2", effect: "stun", size: 0, turns: null },
      { type: "turnLost", creatureId: "foe1", reason: "stun" },
      { type: "effectExpired", targetId: "foe1", effect: "stun" },
      { type: "turnLost", creatureId: "foe2", reason: "stun" },
      { type: "effectExpired", targetId: "foe2", effect: "stun" },
      { type: "roundEnded", round: 1 },
    ]);
    expect(second.battle.actorId).toBe("a");
    expect(second.battle.movesPlayed).toBe(2);
    expect(second.battle.turnsStarted).toBe(5);
  });

  test("a round is over after the turn of the last creature that had not acted, and a fast one has had two turns in it", () => {
    let battle = start(creature("fast", "left", SKILLS, { speed: 100 }), creature("slow", "right", SKILLS, { speed: 10 }));
    const told: [string | null, number, number[]][] = [];
    for (let turn = 0; turn < 6; turn += 1) {
      const { actorId, round } = battle;
      const result = rest(battle);
      told.push([actorId, round, eventsOf(result.events, "roundEnded").map((event) => event.round)]);
      battle = result.battle;
    }
    expect(told).toEqual([
      ["fast", 1, []],
      ["fast", 1, []],
      ["slow", 1, [1]],
      ["fast", 2, []],
      ["fast", 2, []],
      ["slow", 2, [2]],
    ]);
    expect(battle.round).toBe(3);
  });

  test("defeating the only creature still to act ends the round after that turn", () => {
    let battle = start(
      creature("me", "left", SKILLS, { speed: 23 }),
      creature("foe", "right", SKILLS, { speed: 22 }),
      creature("friend", "left", SKILLS, { speed: 21 }),
      creature("weak", "right", SKILLS, { speed: 20, health: 10 }),
    );
    battle = rest(rest(battle).battle).battle;
    expect(battle.actorId).toBe("friend");
    const { battle: after, events } = play(battle, STRIKE, "weak");
    expect(events.map((event) => event.type)).toEqual(["skillUsed", "damage", "roundEnded"]);
    expect([after.round, after.actorId]).toEqual([2, "me"]);
  });

  describe("when the last creatures of both sides fall in it together", () => {
    const allFall = rulesWith({ suddenDeath: { startsAfterRound: 0, firstDamageShare: 1, growthShare: 0 } });
    const begin = (theirs = {}, mine = {}) => startBattle(pair(mine, theirs), allFall, seededRandom(1));

    test("the side with the larger share of its Health before it wins", () => {
      const foeHurt = endRound(play(begin(), STRIKE, "foe", allFall).battle, allFall);
      expect(foeHurt.battle.fighters.every((fighter) => fighter.defeated)).toBe(true);
      expect(foeHurt.battle.winner).toBe("left");
      expect(foeHurt.events.at(-1)).toEqual({ type: "ended", winner: "left" });
      expect(play(rest(begin(), allFall).battle, STRIKE, "me", allFall).battle.winner).toBe("right");
    });

    test("it is the share that counts, not the points", () => {
      // "me" has 970 of 1000 left, and the foe all of its 100.
      const { battle } = play(rest(begin({}, { health: 1000 }), allFall).battle, STRIKE, "me", allFall);
      expect(battle.fighters.every((fighter) => fighter.defeated)).toBe(true);
      expect(battle.winner).toBe("right");
    });

    test("with equal shares, the tie-break order that was drawn at the start decides", () => {
      const winners = new Set<string | null>();
      for (let seed = 1; seed <= 20; seed += 1) {
        const battle = startBattle(pair(), allFall, seededRandom(seed));
        const { winner } = endRound(battle, allFall).battle;
        expect(winner).toBe(of(battle, battle.turnOrder.tieBreakOrder[0]).side);
        winners.add(winner);
      }
      expect([...winners].sort()).toEqual(["left", "right"]);
    });
  });

  test("the queue says which round each coming turn is in, also while the last creature of a round chooses", () => {
    const battle = start(...pair());
    const queue = (from: Battle) => turnQueueInRounds(from, rules, 5).map(({ id, round }) => `${id} ${round}`);
    expect(queue(battle)).toEqual(["me 1", "foe 1", "me 2", "foe 2", "me 3"]);
    expect(queue(rest(battle).battle)).toEqual(["foe 1", "me 2", "foe 2", "me 3", "foe 3"]);
    const fast = start(creature("fast", "left", SKILLS, { speed: 100 }), creature("slow", "right", SKILLS, { speed: 10 }));
    expect(queue(fast)).toEqual(["fast 1", "fast 1", "slow 1", "fast 2", "fast 2"]);
  });

  test("the creature that is up can always move", () => {
    let battle = start(...pair());
    for (let move = 0; move < 30 && battle.winner === null; move += 1) {
      expect(legalMoves(battle, rules).length).toBeGreaterThan(0);
      expect(effectsOn(battle, battle.actorId!)).not.toContain("stun");
      battle = play(battle, STUN, battle.actorId === "me" ? "foe" : "me", plentyOfMana).battle;
    }
  });
});

describe("it is repeatable and safe", () => {
  const colours = ["red", "blue", "green"] as const;
  /** A skill more for each colour, so that a battle also has healing, Cleanse and mana in it. */
  const more = { red: HEAL, blue: "placeholder-blue-mantle-3", green: "placeholder-green-mantle-3" };
  const teams = (): BattleCreature[] =>
    ["left", "right"].flatMap((side, sideIndex) =>
      colours.map((colour, i) => {
        const its = colours[(i + sideIndex) % 3];
        const made = placeholderCreature(`${side}-${colour}`, side, its, { speed: 20 + i + sideIndex, luck: 0.3 });
        return { ...made, skills: [...made.skills, placeholderSkill(more[its])], exSkillIds: [`placeholder-${its}-arms-1`] };
      }),
    );

  /** A whole battle where every move is picked at random from the legal ones. Every battle on the way is frozen. */
  function randomBattle(seed: number): { battle: Battle; events: BattleEvent[] } {
    const random = seededRandom(seed);
    let battle = frozen(startBattle(teams(), rules, random));
    const events: BattleEvent[] = [];
    while (battle.winner === null) {
      expect(legalMoves(battle, rules).length).toBeGreaterThan(0);
      const legal = [...legalMoves(battle, rules), { skillId: REST_ID, targets: null }];
      const move = legal[randomIndex(random, legal.length)];
      const targetId = move.targets === null ? undefined : move.targets[randomIndex(random, move.targets.length)];
      const result = playMove(battle, { skillId: move.skillId, targetId }, rules, random);
      battle = frozen(result.battle);
      events.push(...result.events);
      checkBattle(battle);
    }
    return { battle, events };
  }

  /** Things that must be true of any battle at any moment. */
  function checkBattle(battle: Battle): void {
    for (const fighter of battle.fighters) {
      expect(fighter.health).toBeGreaterThanOrEqual(0);
      expect(fighter.health).toBeLessThanOrEqual(fighter.stats.health);
      expect(fighter.defeated).toBe(fighter.health === 0);
      const kinds = fighter.effects.map((effect) => effect.kind);
      expect(new Set(kinds).size, "the same effect twice").toBe(kinds.length);
      expect(kinds.includes("invisible") && kinds.includes("provoke"), "Invisible with Provoke").toBe(false);
      if (fighter.defeated) expect(kinds).toEqual([]);
      for (const effect of fighter.effects) if (effect.turnsLeft !== null) expect(effect.turnsLeft).toBeGreaterThan(0);
      expect(fighter.mana).toBeGreaterThanOrEqual(0);
      expect(fighter.mana).toBeLessThanOrEqual(rules.settings.mana.full);
    }
    if (battle.winner !== null) return;
    for (const side of battle.sides) {
      const standing = battle.fighters.filter((fighter) => fighter.side === side && !fighter.defeated);
      expect(standing.some((fighter) => !fighter.effects.some((effect) => effect.kind === "invisible"))).toBe(true);
    }
    expect(effectsOn(battle, battle.actorId!)).not.toContain("stun");
  }

  test("the same seed and the same moves give the same battle and the same events", () => {
    const one = randomBattle(9);
    const two = randomBattle(9);
    expect(two.battle).toEqual(one.battle);
    expect(two.events).toEqual(one.events);
    expect(randomBattle(10).events).not.toEqual(one.events);
  });

  test("random battles with every placeholder skill, EX skills and lucky hits always end, and never break a rule", () => {
    const seen = new Set<string>();
    for (let seed = 1; seed <= 60; seed += 1) {
      const { battle, events } = randomBattle(seed);
      expect(battle.winner).not.toBeNull();
      expect(events.at(-1)).toEqual({ type: "ended", winner: battle.winner });
      expect(battle.round).toBeLessThanOrEqual(20);
      for (const event of events) seen.add(event.type);
    }
    // Between them, these battles show every kind of event there is.
    expect([...seen].sort()).toEqual(
      [
        "damage",
        "damageOverTime",
        "effectApplied",
        "effectDidNothing",
        "effectExpired",
        "effectRefreshed",
        "effectRemoved",
        "ended",
        "heal",
        "manaGained",
        "recovery",
        "rested",
        "roundEnded",
        "skillUsed",
        "suddenDeathDamage",
        "turnLost",
      ].sort(),
    );
  });

  test("the battle passed in is never changed", () => {
    const battle = start(...pair());
    const before = JSON.stringify(battle);
    play(battle, STUN, "foe");
    play(battle, SHIELD);
    rest(battle);
    expect(JSON.stringify(battle)).toBe(before);
    // A frozen battle can still be played: nothing tries to write to it.
    expect(() => play(frozen(battle), STRIKE, "foe")).not.toThrow();
  });
});
