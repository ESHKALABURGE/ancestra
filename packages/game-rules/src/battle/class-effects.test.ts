import { describe, expect, test } from "vitest";
import { seededRandom, type Random } from "../random";
import {
  applyEffect,
  checkClassEffect,
  classEffectRules,
  EFFECT_DAMAGE_ADJUSTMENTS,
  legalMoves,
  PLAIN_ATTACK_ID,
  playMove,
  STAND_IN_SMALL_POISON_STRENGTH,
  startBattle,
  startBattleWithEvents,
  STARTING_CLASS_EFFECTS,
  TEAM_HEALING_ID,
  teamHealing,
  type Battle,
  type BattleCreature,
  type BattleEvent,
  type BattleRules,
  type ClassEffectSettings,
  type MoveResult,
  type NewEffect,
} from "./battle";
import type { Stats } from "./damage";
import { creature, effectsOn, eventsOf, of, play, rest, rules, speedOf, start, testSkill } from "./test-kit";

// Every creature, skill and stat here is a placeholder. Only the class ids and the class effect
// settings are real: they are Jason's (docs/design/creatures.md sections 3.2 and 3.4).
// With the placeholder stats a hit does its skill's strength as damage, and nobody has a lucky hit.
const STRIKE = "placeholder-red-arms-1"; // Strike 30, one enemy
const FLURRY = "placeholder-red-arms-4"; // Flurry 18, three hits, one enemy
const SWEEP = "placeholder-blue-arms-2"; // Sweep 15, all enemies
const HEAL = "placeholder-red-eyes-1"; // Heal 20, one ally
const SHIELD = "placeholder-red-mantle-1"; // Shield 25 for 2 turns, itself
const POISON = "placeholder-green-arms-1"; // Damage over time 8 for 3 turns, one enemy
const SKILLS = [STRIKE, FLURRY, SWEEP, HEAL, SHIELD, POISON];
const strikeOf = (strength: number) =>
  testSkill(`test-strike-${strength}`, { target: "oneEnemy", effects: [{ effect: "strike", strength }] });

/** The battle rules with these class effects in place of the starting ones. */
function rulesWithClassEffects(settings: ClassEffectSettings): BattleRules {
  const classEffects = classEffectRules(settings);
  return {
    ...rules,
    damageAdjustments: [...EFFECT_DAMAGE_ADJUSTMENTS, classEffects.damageAdjustment],
    atBattleStart: [classEffects.atBattleStart],
    afterTurnThatHit: [teamHealing, classEffects.afterTurnThatHit],
  };
}
/** The starting rules, but every chance always comes up. For tests about what must never happen. */
const always = rulesWithClassEffects(
  Object.fromEntries(
    Object.entries(STARTING_CLASS_EFFECTS).map(([classId, setting]) => [
      classId,
      setting.kind === "chanceOnHit" ? { ...setting, chance: 1 } : setting,
    ]),
  ),
);
/** The battle rules as they were before this card: no class effect and nothing asked of any creature. */
const quiet: BattleRules = {
  ...rules,
  damageAdjustments: EFFECT_DAMAGE_ADJUSTMENTS,
  atBattleStart: [],
  afterTurnThatHit: [],
};

const SEEDS = Array.from({ length: 2000 }, (_, index) => index + 1);
const wentOff = (events: readonly BattleEvent[], effectId: string): number =>
  eventsOf(events, "builtInEffect").filter((event) => event.effectId === effectId).length;

/** Plays the same move once for every seed, and gives the share of those turns in which the effect went off. */
function shareThatWentOff(battle: Battle, skillId: string, targetId: string | undefined, effectId: string): number {
  const times = SEEDS.filter((seed) => wentOff(play(battle, skillId, targetId, rules, seededRandom(seed)).events, effectId) > 0);
  return times.length / SEEDS.length;
}

/** Plays the move with the first seed for which the effect went off, or for which it did not. */
function playWhere(battle: Battle, skillId: string, targetId: string | undefined, effectId: string, goesOff: boolean): MoveResult {
  for (const seed of SEEDS) {
    const result = play(battle, skillId, targetId, rules, seededRandom(seed));
    if (wentOff(result.events, effectId) > 0 === goesOff) return result;
  }
  throw new Error(`No seed was found for ${effectId}.`);
}

/** A battle put together by hand: the same battle with one creature's Health set. */
const withHealth = (battle: Battle, id: string, health: number): Battle => ({
  ...battle,
  fighters: battle.fighters.map((fighter) => (fighter.id === id ? { ...fighter, health } : fighter)),
});
/** Puts an effect on a creature through the battle rules, as if the enemy "foe" had done it. */
const withEffect = (battle: Battle, id: string, effect: Pick<NewEffect, "kind" | "size" | "turns">): Battle =>
  applyEffect(battle, id, { ...effect, byId: "foe", skillId: null }, rules).battle;
const poison = { kind: "damageOverTime", size: 5, turns: 3 } as const;

/** Rests, with nothing asked of any creature, until this creature has finished this many more turns of its own. */
function afterTurnsOf(battle: Battle, id: string, turns: number): MoveResult {
  let current = battle;
  const events: BattleEvent[] = [];
  for (let taken = 0; taken < turns; ) {
    if (current.actorId === id) taken += 1;
    const result = rest(current, quiet);
    current = result.battle;
    events.push(...result.events);
  }
  return { battle: current, events };
}

/** "me" of one class on the left moves first, against "foe" on the right with plenty of Health. */
const duel = (classId: string | undefined, mine: Partial<Stats> = {}, more: Partial<BattleCreature> = {}) =>
  start(
    creature("me", "left", SKILLS, { speed: 21, ...mine }, { classId, ...more }),
    creature("foe", "right", SKILLS, { speed: 20, health: 500 }),
  );

describe("the settings (creatures.md 3.4)", () => {
  test("each of the six classes has its effect as a setting, with Jason's numbers", () => {
    expect(STARTING_CLASS_EFFECTS).toEqual({
      emberoth: {
        kind: "moreDamageWhile",
        id: "flare-up",
        condition: { is: "healthBelowShare", share: 0.5 },
        moreDamageShare: 0.2,
      },
      gravorn: { kind: "atBattleStart", id: "standing-stones", effect: { effect: "shield", strength: 11, turns: 3 }, percentOfHealth: true },
      thalune: {
        kind: "chanceOnHit",
        id: "clear-water",
        chance: 0.2,
        effect: { effect: "cleanse" },
        landsOn: "mostHurtOnTeamWithSomethingToRemove",
      },
      zephyrn: {
        kind: "atBattleStart",
        id: "tailwind",
        effect: { effect: "speed", direction: "up", strength: 15, turns: 3 },
      },
      noctharn: {
        kind: "chanceOnHit",
        id: "venom-touch",
        chance: 0.4,
        effect: { effect: "damageOverTime", strength: STAND_IN_SMALL_POISON_STRENGTH, turns: 4 },
        landsOn: "anEnemyItHit",
      },
      briaroth: {
        kind: "chanceOnHit",
        id: "snagging-vines",
        chance: 0.5,
        effect: { effect: "speed", direction: "down", strength: 20, turns: 2 },
        landsOn: "anEnemyItHit",
      },
    });
  });

  test("a Wanderyn is not listed, and every setting that is listed passes the check", () => {
    expect(Object.keys(STARTING_CLASS_EFFECTS)).not.toContain("wanderyn");
    for (const [classId, setting] of Object.entries(STARTING_CLASS_EFFECTS)) {
      expect(checkClassEffect(classId, setting)).toBe(setting);
    }
  });

  test("the small poison is a stand-in: over its 4 turns it comes to a little under half of an ordinary attack", () => {
    // An ordinary attack has a strength of 30. The strength is for all 4 turns together.
    expect(STAND_IN_SMALL_POISON_STRENGTH / 30).toBe(0.4);
  });

  test("every fight uses them: they are in the starting rules", () => {
    // Empower and Expose, the class circle (#268), then the class effects' own adjustment.
    expect(rules.damageAdjustments).toHaveLength(EFFECT_DAMAGE_ADJUSTMENTS.length + 2);
    expect(rules.atBattleStart).toHaveLength(1);
    expect(rules.afterTurnThatHit).toHaveLength(2);
    expect(rules.afterTurnThatHit[0]).toBe(teamHealing);
  });
});

describe("settings outside the three kinds are refused", () => {
  const refused: [string, unknown][] = [
    ["nothing at all", null],
    ["a kind that is not one of the three", { kind: "whenDefeated", id: "last-gasp", effect: { effect: "heal", strength: 10 } }],
    ["no kind", { id: "nameless", effect: { effect: "stun" } }],
    [
      "something that happens when it is hit",
      { kind: "chanceOnHit", id: "thorns", chance: 0.5, effect: { effect: "stun" }, landsOn: "whoeverHitIt" },
    ],
    [
      "more than its kind allows",
      { kind: "atBattleStart", id: "both", effect: { effect: "shield", strength: 10, turns: 2 }, chance: 0.5 },
    ],
    ["an effect that is not on the menu", { kind: "atBattleStart", id: "revive", effect: { effect: "revive" } }],
    ["a hit at the start of a battle", { kind: "atBattleStart", id: "ambush", effect: { effect: "sweep", strength: 10 } }],
    ["a heal at the start of a battle", { kind: "atBattleStart", id: "fresh", effect: { effect: "heal", strength: 10 } }],
    [
      "starting a battle with a harmful effect",
      { kind: "atBattleStart", id: "slow-start", effect: { effect: "speed", direction: "down", strength: 10, turns: 2 } },
    ],
    [
      "an extra hit when it hits",
      { kind: "chanceOnHit", id: "echo", chance: 0.5, effect: { effect: "strike", strength: 10 }, landsOn: "anEnemyItHit" },
    ],
    [
      "a helpful effect on an enemy",
      { kind: "chanceOnHit", id: "gift", chance: 0.5, effect: { effect: "shield", strength: 10, turns: 2 }, landsOn: "anEnemyItHit" },
    ],
    [
      "anything but a Cleanse for the creature with something to remove",
      {
        kind: "chanceOnHit",
        id: "ward",
        chance: 0.5,
        effect: { effect: "shield", strength: 10, turns: 2 },
        landsOn: "mostHurtOnTeamWithSomethingToRemove",
      },
    ],
    ["a chance of nothing", { kind: "chanceOnHit", id: "never", chance: 0, effect: { effect: "stun" }, landsOn: "anEnemyItHit" }],
    ["a chance above 1", { kind: "chanceOnHit", id: "surely", chance: 1.5, effect: { effect: "stun" }, landsOn: "anEnemyItHit" }],
    [
      "more damage while something is true of somebody else",
      { kind: "moreDamageWhile", id: "bully", condition: { is: "targetHealthBelowShare", share: 0.5 }, moreDamageShare: 0.2 },
    ],
    [
      "less damage",
      { kind: "moreDamageWhile", id: "tired", condition: { is: "healthBelowShare", share: 0.5 }, moreDamageShare: -0.2 },
    ],
    [
      "a Health share that makes no sense",
      { kind: "moreDamageWhile", id: "odd", condition: { is: "healthBelowShare", share: 2 }, moreDamageShare: 0.2 },
    ],
    ["no name", { kind: "atBattleStart", effect: { effect: "shield", strength: 10, turns: 2 } }],
  ];

  test.each(refused)("%s", (_what, setting) => {
    expect(() => checkClassEffect("made-up", setting)).toThrow("The class effect of made-up is not allowed");
    expect(() => classEffectRules({ "made-up": setting } as ClassEffectSettings)).toThrow("is not allowed");
  });
});

describe("Emberoth, Flare Up: more damage while below half of its Health", () => {
  const HALF = strikeOf(50);
  const ONE = strikeOf(1);
  const fight = (classId: string | undefined) =>
    start(
      creature("me", "left", [STRIKE], { speed: 21 }, { classId }),
      creature("foe", "right", [HALF, ONE], { speed: 20, health: 500 }),
    );
  /** The damage of each of my three Strikes: at full Health, at exactly half, and one Health below half. */
  function strikes(classId: string | undefined): number[] {
    const amounts: number[] = [];
    let battle = fight(classId);
    for (const reply of [HALF.id, ONE.id, null]) {
      const mine = play(battle, STRIKE, "foe");
      amounts.push(eventsOf(mine.events, "damage")[0].amount);
      battle = reply === null ? mine.battle : play(mine.battle, reply, "me").battle;
    }
    expect(of(battle, "me").health).toBe(49);
    return amounts;
  }

  test("the bonus switches on exactly below half Health: not at full, not at half, 20% more below it", () => {
    expect(strikes("emberoth")).toEqual([30, 30, 36]);
  });

  test("it is one damage adjustment, so nothing is told apart from the bigger hit", () => {
    const hurt = withHealth(fight("emberoth"), "me", 49);
    expect(play(hurt, STRIKE, "foe").events.map((event) => event.type)).toEqual(["skillUsed", "damage"]);
  });

  test("another class, a Wanderyn and a creature with no class hit the same at any Health", () => {
    for (const classId of ["zephyrn", "wanderyn", undefined]) expect(strikes(classId)).toEqual([30, 30, 30]);
  });
});

describe("Gravorn, Standing Stones: starts each battle with a Shield", () => {
  const creatures = [
    creature("me", "left", SKILLS, { speed: 20, health: 200 }, { classId: "gravorn" }),
    creature("foe", "right", SKILLS, { speed: 22 }),
  ];

  test("the Shield is 11% of its full Health for 3 turns, and the start of the battle tells it", () => {
    const { battle, events } = startBattleWithEvents(creatures, rules, seededRandom(1));
    expect(events).toEqual([
      { type: "builtInEffect", byId: "me", effectId: "standing-stones" },
      { type: "effectApplied", byId: "me", skillId: null, targetId: "me", effect: "shield", size: 22, turns: 3 },
    ]);
    expect(of(battle, "me").effects).toMatchObject([{ kind: "shield", size: 22, turnsLeft: 3 }]);
    expect(effectsOn(battle, "foe")).toEqual([]);
    expect(startBattle(creatures, rules, seededRandom(1))).toEqual(battle);
  });

  test("it is there on the first turn, before the Gravorn has moved, and it absorbs like any Shield", () => {
    const battle = start(...creatures);
    expect(battle.actorId).toBe("foe");
    const { battle: after, events } = play(battle, STRIKE, "me");
    expect(eventsOf(events, "damage")[0]).toMatchObject({ amount: 30, absorbed: 22, healthLost: 8 });
    expect(of(after, "me").health).toBe(192);
  });

  test("it lasts for 3 of the Gravorn's own turns, then it is gone", () => {
    const battle = start(...creatures);
    expect(effectsOn(afterTurnsOf(battle, "me", 2).battle, "me")).toEqual(["shield"]);
    const third = afterTurnsOf(battle, "me", 3);
    expect(effectsOn(third.battle, "me")).toEqual([]);
    expect(eventsOf(third.events, "effectExpired")).toEqual([{ type: "effectExpired", targetId: "me", effect: "shield" }]);
  });
});

describe("Zephyrn, Tailwind: starts each battle faster", () => {
  const creatures = [
    creature("me", "left", SKILLS, { speed: 20 }, { classId: "zephyrn" }),
    creature("foe", "right", SKILLS, { speed: 22 }),
  ];

  test("it has 15% more Speed for 3 turns, and the start of the battle tells it", () => {
    const { battle, events } = startBattleWithEvents(creatures, rules, seededRandom(1));
    expect(events).toEqual([
      { type: "builtInEffect", byId: "me", effectId: "tailwind" },
      { type: "effectApplied", byId: "me", skillId: null, targetId: "me", effect: "speedUp", size: 15, turns: 3 },
    ]);
    expect(speedOf(battle, "me")).toBeCloseTo(23);
    expect(speedOf(battle, "foe")).toBe(22);
  });

  test("it is there on the first turn: the Zephyrn moves before a creature it would otherwise follow", () => {
    expect(start(...creatures).actorId).toBe("me");
    expect(startBattle(creatures, quiet, seededRandom(1)).actorId).toBe("foe");
  });

  test("it lasts for 3 of the Zephyrn's own turns, then its Speed is normal again", () => {
    const battle = start(...creatures);
    const second = afterTurnsOf(battle, "me", 2).battle;
    expect(effectsOn(second, "me")).toEqual(["speedUp"]);
    expect(speedOf(second, "me")).toBeCloseTo(23);
    const third = afterTurnsOf(battle, "me", 3).battle;
    expect(effectsOn(third, "me")).toEqual([]);
    expect(speedOf(third, "me")).toBe(20);
  });
});

describe("Noctharn, Venom Touch: a chance to poison when it hits", () => {
  test("when it goes off, the enemy it hit gets the small poison for 4 turns", () => {
    const { battle, events } = playWhere(duel("noctharn"), STRIKE, "foe", "venom-touch", true);
    expect(events.slice(0, 4)).toEqual([
      { type: "skillUsed", byId: "me", skillId: STRIKE, ex: false, targetId: "foe" },
      expect.objectContaining({ type: "damage", targetId: "foe", amount: 30 }),
      { type: "builtInEffect", byId: "me", effectId: "venom-touch" },
      { type: "effectApplied", byId: "me", skillId: null, targetId: "foe", effect: "damageOverTime", size: 3, turns: 4 },
    ]);
    // The poison hurts at the start of each of the enemy's next four turns. The first of those
    // turns has already started here. Six of the enemy's turns later it has still hurt four times.
    const all = [...events, ...afterTurnsOf(battle, "foe", 6).events];
    expect(eventsOf(all, "damageOverTime").map((event) => [event.targetId, event.byId, event.amount])).toEqual(
      Array.from({ length: 4 }, () => ["foe", "me", 3]),
    );
    expect(eventsOf(all, "effectExpired")).toEqual([{ type: "effectExpired", targetId: "foe", effect: "damageOverTime" }]);
  });

  test("when it does not go off, the turn is an ordinary one", () => {
    const { battle, events } = playWhere(duel("noctharn"), STRIKE, "foe", "venom-touch", false);
    expect(events.map((event) => event.type)).toEqual(["skillUsed", "damage"]);
    expect(effectsOn(battle, "foe")).toEqual([]);
  });

  test("over many turns it goes off about 40% of the time", () => {
    expect(shareThatWentOff(duel("noctharn"), STRIKE, "foe", "venom-touch")).toBeCloseTo(0.4, 1);
  });

  test("the same effect does not stack: a stronger poison already there stays", () => {
    const poisoned = withEffect(duel("noctharn"), "foe", { kind: "damageOverTime", size: 9, turns: 2 });
    const { battle, events } = playWhere(poisoned, STRIKE, "foe", "venom-touch", true);
    expect(eventsOf(events, "effectRefreshed")).toEqual([
      { type: "effectRefreshed", byId: "me", skillId: null, targetId: "foe", effect: "damageOverTime", size: 9, turns: 2 },
    ]);
    expect(of(battle, "foe").effects.filter((effect) => effect.kind === "damageOverTime")).toHaveLength(1);
  });
});

describe("Briaroth, Snagging Vines: a chance to slow when it hits", () => {
  test("when it goes off, the enemy it hit is 20% slower for 2 of its turns", () => {
    const { battle, events } = playWhere(duel("briaroth"), STRIKE, "foe", "snagging-vines", true);
    expect(events.slice(2)).toEqual([
      { type: "builtInEffect", byId: "me", effectId: "snagging-vines" },
      { type: "effectApplied", byId: "me", skillId: null, targetId: "foe", effect: "speedDown", size: 20, turns: 2 },
    ]);
    expect(speedOf(battle, "foe")).toBe(16);
    expect(speedOf(afterTurnsOf(battle, "foe", 1).battle, "foe")).toBe(16);
    const second = afterTurnsOf(battle, "foe", 2).battle;
    expect(effectsOn(second, "foe")).toEqual([]);
    expect(speedOf(second, "foe")).toBe(20);
  });

  test("over many turns it goes off about half of the time", () => {
    expect(shareThatWentOff(duel("briaroth"), STRIKE, "foe", "snagging-vines")).toBeCloseTo(0.5, 1);
  });
});

describe("Thalune, Clear Water: a chance to Cleanse its team when it hits", () => {
  /** "me" the Thalune moves first, with "a" and "b" on its team, against "foe". */
  const team = () =>
    start(
      creature("me", "left", SKILLS, { speed: 23 }, { classId: "thalune" }),
      creature("a", "left", SKILLS, { speed: 22 }),
      creature("b", "left", SKILLS, { speed: 21 }),
      creature("foe", "right", SKILLS, { speed: 20, health: 500 }),
    );

  test("it cleanses the most hurt creature on its team that has something to remove", () => {
    // "b" is the most hurt and has nothing to remove. "a" is more hurt than "me", and both have something.
    let battle = withHealth(withHealth(team(), "a", 60), "b", 30);
    battle = withEffect(withEffect(battle, "a", poison), "me", { kind: "speedDown", size: 10, turns: 3 });
    const { battle: after, events } = playWhere(battle, STRIKE, "foe", "clear-water", true);
    expect(events.slice(2)).toEqual([
      { type: "builtInEffect", byId: "me", effectId: "clear-water" },
      { type: "effectRemoved", targetId: "a", effect: "damageOverTime", reason: "cleansed", byId: "me", skillId: null },
    ]);
    expect(effectsOn(after, "a")).toEqual([]);
    expect(effectsOn(after, "me")).toEqual(["speedDown"]);
  });

  test("it removes every harmful effect from that creature, and leaves the helpful ones", () => {
    let battle = withEffect(withEffect(team(), "a", poison), "a", { kind: "expose", size: 10, turns: 3 });
    battle = withEffect(battle, "a", { kind: "shield", size: 10, turns: 3 });
    const { battle: after } = play(battle, STRIKE, "foe", always);
    expect(effectsOn(after, "a")).toEqual(["shield"]);
  });

  test("the Thalune itself counts as a creature on its team", () => {
    const { battle, events } = play(withEffect(team(), "me", poison), STRIKE, "foe", always);
    expect(eventsOf(events, "effectRemoved")).toMatchObject([{ targetId: "me", effect: "damageOverTime", byId: "me" }]);
    expect(effectsOn(battle, "me")).toEqual([]);
  });

  test("when nobody on the team has something to remove, nothing happens", () => {
    const hurt = withHealth(team(), "a", 60);
    expect(play(hurt, STRIKE, "foe", always).events.map((event) => event.type)).toEqual(["skillUsed", "damage"]);
    expect(shareThatWentOff(hurt, STRIKE, "foe", "clear-water")).toBe(0);
  });

  test("a harmful effect on an enemy is not something to remove", () => {
    const battle = withEffect(team(), "foe", poison);
    expect(wentOff(play(battle, STRIKE, "foe", always).events, "clear-water")).toBe(0);
  });

  test("over many turns it goes off about 20% of the time", () => {
    expect(shareThatWentOff(withEffect(team(), "a", poison), STRIKE, "foe", "clear-water")).toBeCloseTo(0.2, 1);
  });
});

describe("a chance is rolled once per turn, on a turn in which the creature hits an enemy", () => {
  /** "me" moves first, against three enemies. */
  const oneOnThree = (classId: string | undefined, first: Partial<Stats> = {}) =>
    start(
      creature("me", "left", SKILLS, { speed: 24 }, { classId }),
      creature("f1", "right", SKILLS, { speed: 22, health: 500, ...first }),
      creature("f2", "right", SKILLS, { speed: 21, health: 500 }),
      creature("f3", "right", SKILLS, { speed: 20, health: 500 }),
    );
  /** How many numbers one move draws from the battle's random source. */
  function draws(battle: Battle, skillId: string, targetId?: string): number {
    const source = seededRandom(1);
    let count = 0;
    const counting: Random = () => {
      count += 1;
      return source();
    };
    play(battle, skillId, targetId, rules, counting);
    return count;
  }

  test("a Flurry of three hits rolls once: it goes off at most once, and about 40% of the time", () => {
    const battle = duel("noctharn");
    const { events } = play(battle, FLURRY, "foe", always);
    expect(eventsOf(events, "damage")).toHaveLength(3);
    expect(wentOff(events, "venom-touch")).toBe(1);
    expect(eventsOf(events, "effectApplied")).toHaveLength(1);
    // Three separate rolls of 40% would go off in about 78% of turns.
    expect(shareThatWentOff(battle, FLURRY, "foe", "venom-touch")).toBeCloseTo(0.4, 1);
  });

  test("a Sweep that hits three enemies rolls once, and one of the enemies it hit is picked at random", () => {
    const battle = oneOnThree("noctharn");
    const picked = new Map<string, number>();
    for (const seed of SEEDS.slice(0, 600)) {
      const { events } = play(battle, SWEEP, undefined, always, seededRandom(seed));
      expect(eventsOf(events, "damage")).toHaveLength(3);
      expect(wentOff(events, "venom-touch")).toBe(1);
      const landed = eventsOf(events, "effectApplied");
      expect(landed).toHaveLength(1);
      picked.set(landed[0].targetId, (picked.get(landed[0].targetId) ?? 0) + 1);
    }
    expect([...picked.keys()].sort()).toEqual(["f1", "f2", "f3"]);
    for (const times of picked.values()) expect(times / 600).toBeCloseTo(1 / 3, 1);
    expect(shareThatWentOff(battle, SWEEP, undefined, "venom-touch")).toBeCloseTo(0.4, 1);
  });

  test("an enemy the Sweep defeated is never picked", () => {
    const battle = oneOnThree("briaroth", { health: 10 });
    for (const seed of SEEDS.slice(0, 200)) {
      const { events } = play(battle, SWEEP, undefined, always, seededRandom(seed));
      expect(eventsOf(events, "effectApplied").map((event) => event.targetId)).not.toContain("f1");
      expect(eventsOf(events, "effectDidNothing")).toEqual([]);
    }
  });

  test("the plain attack can set it off", () => {
    const { events } = playWhere(duel("noctharn"), PLAIN_ATTACK_ID, "foe", "venom-touch", true);
    expect(eventsOf(events, "effectApplied")).toMatchObject([{ targetId: "foe", effect: "damageOverTime", skillId: null }]);
    expect(shareThatWentOff(duel("briaroth"), PLAIN_ATTACK_ID, "foe", "snagging-vines")).toBeCloseTo(0.5, 1);
  });

  test("damage over time is not a hit: a turn that only poisons never sets it off, and neither does the poison", () => {
    for (const classId of ["noctharn", "briaroth", "thalune"]) {
      const battle = withEffect(duel(classId), "me", poison);
      const { events } = play(battle, POISON, "foe", always);
      // The enemy's turn has started by now, so its poison has already hurt it once.
      expect(eventsOf(events, "damageOverTime")).toMatchObject([{ targetId: "foe", byId: "me", amount: 8 }]);
      expect(eventsOf(events, "builtInEffect")).toEqual([]);
      expect(draws(battle, POISON, "foe")).toBe(0);
    }
  });

  test("a turn that only heals or only shields never sets it off", () => {
    for (const classId of ["noctharn", "briaroth", "thalune"]) {
      const battle = withEffect(withHealth(duel(classId), "me", 50), "me", poison);
      expect(play(battle, HEAL, "me", always).events.map((event) => event.type)).toEqual(["skillUsed", "heal"]);
      expect(play(battle, SHIELD, undefined, always).events.map((event) => event.type)).toEqual(["skillUsed", "effectApplied"]);
      expect(draws(battle, HEAL, "me")).toBe(0);
    }
  });

  test("the numbers drawn do not depend on the chance or on how the roll falls", () => {
    // One number for each hit's luck. A chance that lands on an enemy then draws two (the roll and
    // the pick), and Clear Water draws one (the roll). A creature with no chance effect draws none.
    expect(draws(duel(undefined), STRIKE, "foe")).toBe(1);
    expect(draws(duel("wanderyn"), STRIKE, "foe")).toBe(1);
    expect(draws(duel("emberoth"), STRIKE, "foe")).toBe(1);
    expect(draws(duel("noctharn"), STRIKE, "foe")).toBe(3);
    expect(draws(duel("noctharn"), FLURRY, "foe")).toBe(5);
    expect(draws(oneOnThree("briaroth"), SWEEP)).toBe(5);
    expect(draws(duel("thalune"), STRIKE, "foe")).toBe(2);
  });
});

describe("Thalune's healing (creatures.md 3.2): a share of the Health its hits took goes to its team", () => {
  const FIFTY = strikeOf(50);
  const FIVE = strikeOf(5);
  /** "me" moves first with "a" on its team, against two enemies. "a" starts at half of its Health. */
  const fight = (share: number | undefined, classId: string | undefined = "thalune") =>
    withHealth(
      start(
        creature("me", "left", [FIFTY, FIVE, SWEEP, POISON], { speed: 23 }, { classId, teamHealingShare: share }),
        creature("a", "left", SKILLS, { speed: 22, health: 200 }),
        creature("foe", "right", SKILLS, { speed: 21, health: 500 }),
        creature("f2", "right", SKILLS, { speed: 20, health: 500 }),
      ),
      "a",
      100,
    );

  test.each([
    [3, 0.06, 3],
    [4, 0.12, 6],
    [5, 0.18, 9],
  ])("with %i matching parts, a share of %f of a hit that took 50 Health heals %i", (_parts, share, healed) => {
    const { battle, events } = play(fight(share), FIFTY.id, "foe");
    expect(events.slice(1)).toEqual([
      expect.objectContaining({ type: "damage", targetId: "foe", healthLost: 50 }),
      { type: "builtInEffect", byId: "me", effectId: TEAM_HEALING_ID },
      { type: "heal", byId: "me", skillId: null, targetId: "a", amount: healed, healthLeft: 100 + healed },
    ]);
    expect(of(battle, "a").health).toBe(100 + healed);
  });

  test("it is not a chance, and it does not need the Thalune class: only the share", () => {
    const battle = fight(0.12, undefined);
    for (const seed of SEEDS.slice(0, 50)) {
      const { events } = play(battle, FIFTY.id, "foe", rules, seededRandom(seed));
      expect(eventsOf(events, "heal")).toMatchObject([{ targetId: "a", amount: 6 }]);
    }
  });

  test("the part of a hit that a shield absorbed does not heal", () => {
    const shielded = withEffect(fight(0.12), "foe", { kind: "shield", size: 25, turns: 3 });
    const { events } = play(shielded, FIFTY.id, "foe");
    expect(eventsOf(events, "damage")).toMatchObject([{ amount: 50, absorbed: 25, healthLost: 25 }]);
    expect(eventsOf(events, "heal")).toMatchObject([{ targetId: "a", amount: 3 }]);
  });

  test("a hit that a shield absorbed whole heals nothing", () => {
    const shielded = withEffect(fight(0.12), "foe", { kind: "shield", size: 80, turns: 3 });
    expect(play(shielded, FIFTY.id, "foe").events.map((event) => event.type)).toEqual(["skillUsed", "damage"]);
  });

  test("damage beyond what defeated the target does not heal", () => {
    const { events } = play(withHealth(fight(0.18), "foe", 10), FIFTY.id, "foe");
    expect(eventsOf(events, "damage")).toMatchObject([{ amount: 50, healthLost: 10, defeated: true }]);
    // 18% of the 10 Health taken is 1.8, which is 2 as a whole number.
    expect(eventsOf(events, "heal")).toMatchObject([{ targetId: "a", amount: 2 }]);
  });

  test("a Sweep heals once, by the share of everything its hits took", () => {
    const { events } = play(fight(0.18), SWEEP);
    expect(eventsOf(events, "damage")).toHaveLength(2);
    // 18% of 15 + 15 is 5.4, which is 5 as a whole number.
    expect(eventsOf(events, "heal")).toEqual([
      { type: "heal", byId: "me", skillId: null, targetId: "a", amount: 5, healthLeft: 105 },
    ]);
  });

  test("it goes to the creature with the smallest share of its Health left, the Thalune included", () => {
    // "a" has 100 of 200 left, which is half. With 40 of 100 left the Thalune is the more hurt.
    const { battle, events } = play(withHealth(fight(0.12), "me", 40), FIFTY.id, "foe");
    expect(eventsOf(events, "heal")).toMatchObject([{ byId: "me", targetId: "me", amount: 6, healthLeft: 46 }]);
    expect(of(battle, "a").health).toBe(100);
    // With 60 of 100 left it is "a" again.
    expect(eventsOf(play(withHealth(fight(0.12), "me", 60), FIFTY.id, "foe").events, "heal")).toMatchObject([{ targetId: "a" }]);
  });

  test("it never heals past full Health", () => {
    const { battle, events } = play(withHealth(fight(0.18), "a", 196), FIFTY.id, "foe");
    expect(eventsOf(events, "heal")).toMatchObject([{ targetId: "a", amount: 4, healthLeft: 200 }]);
    expect(of(battle, "a").health).toBe(200);
  });

  test("when nobody on the team is hurt, nothing happens", () => {
    const whole = withHealth(fight(0.18), "a", 200);
    expect(play(whole, FIFTY.id, "foe").events.map((event) => event.type)).toEqual(["skillUsed", "damage"]);
  });

  test("a share that comes to less than half a Health heals nothing", () => {
    // 6% of 5 is 0.3.
    expect(play(fight(0.06), FIVE.id, "foe").events.map((event) => event.type)).toEqual(["skillUsed", "damage"]);
  });

  test("damage over time does not heal", () => {
    const { events } = play(fight(0.18), POISON, "foe");
    expect(eventsOf(events, "heal")).toEqual([]);
    expect(eventsOf(events, "builtInEffect")).toEqual([]);
  });

  test("a creature with no share heals nobody, whatever its class", () => {
    for (const share of [undefined, 0]) {
      expect(eventsOf(play(fight(share), FIFTY.id, "foe").events, "heal")).toEqual([]);
    }
  });

  test("it is separate from Clear Water: both can happen in one turn, the healing first", () => {
    const { events } = play(withEffect(fight(0.12), "a", poison), FIFTY.id, "foe", always);
    expect(events.slice(2)).toEqual([
      { type: "builtInEffect", byId: "me", effectId: TEAM_HEALING_ID },
      { type: "heal", byId: "me", skillId: null, targetId: "a", amount: 6, healthLeft: 106 },
      { type: "builtInEffect", byId: "me", effectId: "clear-water" },
      { type: "effectRemoved", targetId: "a", effect: "damageOverTime", reason: "cleansed", byId: "me", skillId: null },
    ]);
  });

  test("a share below 0 or above 1 is refused", () => {
    for (const share of [-0.1, 1.5, Number.NaN]) {
      const creatures = [creature("me", "left", SKILLS, {}, { teamHealingShare: share }), creature("foe", "right", SKILLS)];
      expect(() => startBattle(creatures, rules, seededRandom(1))).toThrow("team healing share from 0 to 1");
    }
  });
});

describe("a Wanderyn and a creature with no class get nothing", () => {
  // "constructor" is here because a careless lookup would find something under that name.
  test.each([["wanderyn"], [undefined], ["placeholder-red"], ["constructor"]])("class %s", (classId) => {
    const creatures = [
      creature("me", "left", SKILLS, { speed: 21 }, { classId }),
      creature("foe", "right", SKILLS, { speed: 20, health: 500 }),
    ];
    const started = startBattleWithEvents(creatures, always, seededRandom(1));
    expect(started.events).toEqual([]);
    expect(started.battle).toEqual(startBattle(creatures, quiet, seededRandom(1)));
    for (const [skillId, targetId] of [[STRIKE, "foe"], [FLURRY, "foe"], [SWEEP, undefined], [PLAIN_ATTACK_ID, "foe"]] as const) {
      const hurt = withHealth(started.battle, "me", 10);
      expect(play(hurt, skillId, targetId, always, seededRandom(3))).toEqual(play(hurt, skillId, targetId, quiet, seededRandom(3)));
    }
  });
});

describe("with nothing asked of any creature, a fight is the fight it was before", () => {
  /** Plays a whole fight with one random source: each creature uses its first ready skill on its first target. */
  function wholeFight(creatures: BattleCreature[], withRules: BattleRules): BattleEvent[] {
    const random = seededRandom(11);
    const started = startBattleWithEvents(creatures, withRules, random);
    const events = [...started.events];
    let battle = started.battle;
    while (battle.winner === null) {
      const move = legalMoves(battle, withRules)[0];
      const result = playMove(battle, move.targets ? { skillId: move.skillId, targetId: move.targets[0] } : { skillId: move.skillId }, withRules, random);
      battle = result.battle;
      events.push(...result.events);
    }
    return events;
  }
  const teams = (classIds: (string | undefined)[]) =>
    classIds.map((classId, index) =>
      creature(`c${index}`, index < 3 ? "left" : "right", SKILLS, { speed: 20 + index, luck: 0.3 }, { classId }),
    );

  test("creatures with no class effect fight the same with the starting rules as with empty lists", () => {
    const creatures = teams([undefined, "wanderyn", undefined, undefined, "wanderyn", undefined]);
    const events = wholeFight(creatures, rules);
    expect(events).toEqual(wholeFight(creatures, quiet));
    expect(eventsOf(events, "builtInEffect")).toEqual([]);
    expect(eventsOf(events, "damage").some((event) => event.lucky)).toBe(true);
  });

  test("the six classes fight differently, and the same seed still gives the same fight", () => {
    const creatures = teams(["emberoth", "gravorn", "thalune", "zephyrn", "noctharn", "briaroth"]);
    const events = wholeFight(creatures, rules);
    expect(events).toEqual(wholeFight(creatures, rules));
    expect(events).not.toEqual(wholeFight(creatures, quiet));
    expect(new Set(eventsOf(events, "builtInEffect").map((event) => event.effectId))).toContain("standing-stones");
  });
});
