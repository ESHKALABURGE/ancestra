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
  type Battle,
  type BattleCreature,
  type BattleEvent,
  type BattleRules,
} from "./battle";
import {
  creature,
  effectsOn,
  eventsOf,
  frozen,
  noSuddenDeath,
  plentyOfMana,
  of,
  play,
  rest,
  rules,
  rulesWith,
  start,
} from "./test-kit";

// Every creature, skill and stat here is a placeholder. None of it is real content.
const STRIKE = "placeholder-red-arms-1"; // Strike 30, one enemy
const HEAL = "placeholder-red-eyes-1"; // Heal 20, one ally
const SHIELD = "placeholder-red-mantle-1"; // Shield 25 for 2 turns, itself
const STUN = "placeholder-red-crown-1"; // Stun, one enemy
const SKILLS = [STRIKE, HEAL, SHIELD, STUN];

const pair = (mine = {}, theirs = {}): BattleCreature[] => [
  creature("me", "left", SKILLS, { speed: 21, ...mine }),
  creature("foe", "right", SKILLS, { speed: 20, ...theirs }),
];
/** Sudden death from the third turn of the battle: a tenth of full Health, and a twentieth more each turn. */
const soon = rulesWith({ suddenDeath: { startsAfterTurns: 2, firstDamageShare: 0.1, growthShare: 0.05 } });

describe("sudden death (battle.md 7.4)", () => {
  test("starts after a set number of turns in the battle, and grows with every turn after that", () => {
    const settings = { startsAfterTurns: 60, firstDamageShare: 0.05, growthShare: 0.01 };
    expect(suddenDeathShare(1, settings)).toBe(0);
    expect(suddenDeathShare(60, settings)).toBe(0);
    expect(suddenDeathShare(61, settings)).toBeCloseTo(0.05);
    expect(suddenDeathShare(62, settings)).toBeCloseTo(0.06);
    expect(suddenDeathShare(71, settings)).toBeCloseTo(0.15);
  });

  test("the start and the growth are settings", () => {
    expect(rules.settings.suddenDeath).toEqual({ startsAfterTurns: 60, firstDamageShare: 0.05, growthShare: 0.01 });
  });

  test("every creature takes the damage at the start of each of its turns", () => {
    let battle = startBattle(pair(), soon, seededRandom(1));
    const first = rest(battle, soon); // turn 1 is mine, turn 2 the foe's: no sudden death yet
    expect(eventsOf(first.events, "suddenDeathDamage")).toEqual([]);
    const second = rest(first.battle, soon); // turn 3 is mine
    expect(eventsOf(second.events, "suddenDeathDamage")).toEqual([
      { type: "suddenDeathDamage", targetId: "me", amount: 10, healthLeft: 90, defeated: false },
    ]);
    const third = rest(second.battle, soon); // turn 4 is the foe's
    expect(eventsOf(third.events, "suddenDeathDamage")).toEqual([
      { type: "suddenDeathDamage", targetId: "foe", amount: 15, healthLeft: 85, defeated: false },
    ]);
    battle = rest(third.battle, soon).battle; // turn 5 is mine
    expect(of(battle, "me").health).toBe(70);
  });

  test("it is a share of each creature's own full Health", () => {
    let battle = startBattle(pair({ health: 500 }), soon, seededRandom(1));
    battle = rest(rest(battle, soon).battle, soon).battle;
    expect(of(battle, "me").health).toBe(450);
  });

  test("no shield absorbs it", () => {
    let battle = startBattle(pair(), soon, seededRandom(1));
    battle = play(battle, SHIELD, undefined, soon).battle;
    const { battle: after, events } = rest(battle, soon);
    expect(eventsOf(events, "suddenDeathDamage")[0]).toMatchObject({ targetId: "me", amount: 10, healthLeft: 90 });
    expect(of(after, "me").effects[0]).toMatchObject({ kind: "shield", size: 25 });
  });

  test("it defeats a creature at the start of its turn, and that can end the battle", () => {
    let battle = startBattle(pair({ health: 100 }, { health: 1000 }), soon, seededRandom(1));
    let last: BattleEvent[] = [];
    while (battle.winner === null) {
      expect(battle.turnsStarted).toBeLessThan(40);
      ({ battle, events: last } = rest(battle, soon));
    }
    expect(battle.winner).toBe("right");
    expect(last.slice(-2)).toEqual([
      expect.objectContaining({ type: "suddenDeathDamage", targetId: "me", healthLeft: 0, defeated: true }),
      { type: "ended", winner: "right" },
    ]);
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
    expect(battle.turnsStarted).toBeGreaterThan(60);
    expect(battle.turnsStarted).toBeLessThan(160);
    expect(battle.fighters.filter((fighter) => fighter.defeated)).toHaveLength(1);
  });
});

describe("the start of a turn", () => {
  const poison = { kind: "damageOverTime", size: 8, turns: 3, byId: "foe", skillId: null } as const;
  const recovery = { kind: "recovery", size: 20, turns: 3, byId: "me", skillId: null } as const;
  const stun = { kind: "stun", size: 0, turns: null, byId: "me", skillId: null } as const;
  const put = (battle: Battle, id: string, ...effects: Parameters<typeof applyEffect>[2][]) =>
    effects.reduce((current, effect) => applyEffect(current, id, effect, rules).battle, battle);

  test("in order: sudden death, then damage over time, then recovery", () => {
    let battle = startBattle(pair(), soon, seededRandom(1));
    battle = put(battle, "me", poison, recovery);
    battle = rest(battle, soon).battle; // me; then the foe's turn starts
    const { battle: after, events } = rest(battle, soon); // foe; then my turn starts
    expect(events.slice(2)).toEqual([
      { type: "suddenDeathDamage", targetId: "me", amount: 10, healthLeft: 90, defeated: false },
      { type: "damageOverTime", byId: "foe", skillId: null, targetId: "me", amount: 8, absorbed: 0, healthLost: 8, healthLeft: 82, defeated: false },
      { type: "recovery", byId: "me", skillId: null, targetId: "me", amount: 18, healthLeft: 100 },
    ]);
    expect(after.actorId).toBe("me");
  });

  test("a creature defeated by damage over time is out before its recovery", () => {
    let battle = start(...pair({ health: 100 }, { health: 8 }));
    battle = put(battle, "foe", { ...poison, byId: "me" }, { ...recovery, byId: "foe" });
    const { battle: after, events } = rest(battle);
    expect(eventsOf(events, "damageOverTime")[0]).toMatchObject({ targetId: "foe", defeated: true });
    expect(eventsOf(events, "recovery")).toEqual([]);
    expect(after.winner).toBe("left");
  });

  test("a shield absorbs damage over time", () => {
    let battle = put(start(...pair()), "foe", { ...poison, byId: "me" }, { kind: "shield", size: 5, turns: 3, byId: "foe", skillId: null });
    const { events } = rest(battle);
    expect(eventsOf(events, "damageOverTime")[0]).toMatchObject({ amount: 8, absorbed: 5, healthLost: 3, healthLeft: 97 });
    expect(eventsOf(events, "effectRemoved")[0]).toMatchObject({ effect: "shield", reason: "usedUp" });
    battle = rest(battle).battle;
    expect(effectsOn(battle, "foe")).toEqual(["damageOverTime"]);
  });

  test("a stunned creature is still hurt and healed at the start of the turn it loses", () => {
    const battle = put(start(...pair({}, { health: 200 })), "foe", { ...poison, byId: "me" }, { ...recovery, byId: "foe" }, stun);
    const { battle: after, events } = rest(battle);
    expect(events.slice(2).map((event) => event.type)).toEqual(["damageOverTime", "recovery", "turnLost", "effectExpired"]);
    expect(after.actorId).toBe("me");
    // Its lost turn counted for the timers on it.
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
    // Both enemies lose their turns one after the other, and it is "a" to move again.
    expect(second.events).toEqual([
      { type: "skillUsed", byId: "b", skillId: STUN, ex: false, targetId: "foe2" },
      { type: "effectApplied", byId: "b", skillId: STUN, targetId: "foe2", effect: "stun", size: 0, turns: null },
      { type: "turnLost", creatureId: "foe1", reason: "stun" },
      { type: "effectExpired", targetId: "foe1", effect: "stun" },
      { type: "turnLost", creatureId: "foe2", reason: "stun" },
      { type: "effectExpired", targetId: "foe2", effect: "stun" },
    ]);
    expect(second.battle.actorId).toBe("a");
    expect(second.battle.movesPlayed).toBe(2);
    expect(second.battle.turnsStarted).toBe(5);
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
  const teams = (): BattleCreature[] =>
    ["left", "right"].flatMap((side, sideIndex) =>
      colours.map((colour, i) => ({
        ...placeholderCreature(`${side}-${colour}`, side, colours[(i + sideIndex) % 3], { speed: 20 + i + sideIndex, luck: 0.3 }),
        exSkillIds: [`placeholder-${colours[(i + sideIndex) % 3]}-arms-1`],
      })),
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
