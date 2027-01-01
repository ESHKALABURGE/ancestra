import { describe, expect, test } from "vitest";
import { seededRandom } from "../random";
import {
  applyEffect,
  startBattle,
  startBattleWithEvents,
  type BattleCreature,
  type BattleRules,
  type BattleStartHook,
  type BuiltInAction,
  type TurnThatHit,
  type TurnThatHitHook,
} from "./battle";
import { creature, effectsOn, endRound, eventsOf, of, play, rest, rulesWith, rules, start } from "./test-kit";

// The two questions the battle rules ask about what a creature does by itself: at the start of a
// battle, and after its own turn in which it hit an enemy. Every hook here is made up for the test.
// What the real ones do is tested in class-effects.test.ts.
const STRIKE = "placeholder-red-arms-1"; // Strike 30, one enemy
const FLURRY = "placeholder-red-arms-4"; // Flurry 18, three hits, one enemy
const HEAL = "placeholder-red-crown-3"; // Heal 20, one ally
const SHIELD = "placeholder-red-mantle-1"; // Shield 25 for 2 rounds, itself
const STUN = "placeholder-red-crown-1"; // Stun, one enemy
const POISON = "placeholder-green-arms-1"; // Damage over time 8 for 3 rounds, one enemy
const SKILLS = [STRIKE, FLURRY, HEAL, SHIELD, STUN, POISON];

/** The starting rules, with only these hooks. */
const withHooks = (hooks: Partial<Pick<BattleRules, "atBattleStart" | "afterTurnThatHit">>): BattleRules => ({
  ...rules,
  atBattleStart: [],
  afterTurnThatHit: [],
  ...hooks,
});
/** "me" on the left moves first, then "foe" on the right. */
const pair = (theirs = {}): BattleCreature[] => [
  creature("me", "left", SKILLS, { speed: 21 }),
  creature("foe", "right", SKILLS, { speed: 20, ...theirs }),
];
/** A hook that does these things after every turn that hit. */
const does = (...actions: BuiltInAction[]): TurnThatHitHook => () => ({ effectId: "test-effect", actions });

describe("at the start of a battle", () => {
  test("each creature is asked once, in the order given, before anybody's first turn", () => {
    const asked: unknown[] = [];
    const hook: BattleStartHook = ({ creature: asking, battle }) => {
      asked.push([asking.id, battle.actorId, battle.turnsStarted, battle.fighters.includes(asking)]);
      return null;
    };
    startBattle(pair(), withHooks({ atBattleStart: [hook] }), seededRandom(1));
    expect(asked).toEqual([
      ["me", null, 0, true],
      ["foe", null, 0, true],
    ]);
  });

  test("what it asks for is told in the events, and is there on the first turn", () => {
    const hook: BattleStartHook = ({ creature: asking }) =>
      asking.id === "foe"
        ? { effectId: "test-start", actions: [{ do: "addEffect", targetId: "foe", effect: { kind: "shield", size: 10, turns: 2 } }] }
        : null;
    const withIt = withHooks({ atBattleStart: [hook] });
    const { battle, events } = startBattleWithEvents(pair(), withIt, seededRandom(1));
    expect(events).toEqual([
      { type: "builtInEffect", byId: "foe", effectId: "test-start" },
      { type: "effectApplied", byId: "foe", skillId: null, targetId: "foe", effect: "shield", size: 10, turns: 2 },
    ]);
    expect(battle.actorId).toBe("me");
    expect(eventsOf(play(battle, STRIKE, "foe", withIt).events, "damage")[0]).toMatchObject({ absorbed: 10, healthLost: 20 });
    expect(startBattle(pair(), withIt, seededRandom(1))).toEqual(battle);
  });

  test("an effect that starts a battle counts the first round", () => {
    const hook: BattleStartHook = ({ creature: asking }) => ({
      effectId: "test-start",
      actions: [{ do: "addEffect", targetId: asking.id, effect: { kind: "empower", size: 10, turns: 1 } }],
    });
    const withIt = withHooks({ atBattleStart: [hook] });
    const battle = startBattle(pair(), withIt, seededRandom(1));
    expect(effectsOn(battle, "me")).toEqual(["empower"]);
    // The creature's own turn does not end it. The round does.
    expect(effectsOn(rest(battle, withIt).battle, "me")).toEqual(["empower"]);
    expect(effectsOn(endRound(battle, withIt).battle, "me")).toEqual([]);
  });

  test("it follows the effect rules: the same effect does not stack, and the stronger one stays", () => {
    const shield = (size: number): BattleStartHook => ({ creature: asking }) =>
      asking.id === "me"
        ? { effectId: `test-shield-${size}`, actions: [{ do: "addEffect", targetId: "me", effect: { kind: "shield", size, turns: 2 } }] }
        : null;
    const { battle, events } = startBattleWithEvents(pair(), withHooks({ atBattleStart: [shield(20), shield(10)] }), seededRandom(1));
    expect(events.map((event) => event.type)).toEqual(["builtInEffect", "effectApplied", "builtInEffect", "effectDidNothing"]);
    expect(of(battle, "me").effects).toMatchObject([{ kind: "shield", size: 20 }]);
  });

  test("it follows the effect rules: the last creature that can be targeted cannot start invisible", () => {
    const hide: BattleStartHook = ({ creature: asking }) => ({
      effectId: "test-hide",
      actions: [{ do: "addEffect", targetId: asking.id, effect: { kind: "invisible", size: 0, turns: 1 } }],
    });
    const { battle, events } = startBattleWithEvents(pair(), withHooks({ atBattleStart: [hide] }), seededRandom(1));
    expect(eventsOf(events, "effectDidNothing")).toMatchObject([
      { byId: "me", skillId: null, targetId: "me", effect: "invisible", reason: "lastTargetable" },
      { byId: "foe", skillId: null, targetId: "foe", effect: "invisible", reason: "lastTargetable" },
    ]);
    expect(battle.fighters.flatMap((fighter) => fighter.effects)).toEqual([]);
  });

  test("it follows the effect rules: a creature stunned as the battle starts loses its first turn", () => {
    const stun: BattleStartHook = ({ creature: asking }) =>
      asking.id === "me"
        ? { effectId: "test-stun", actions: [{ do: "addEffect", targetId: "me", effect: { kind: "stun", size: 0, turns: null } }] }
        : null;
    const { battle, events } = startBattleWithEvents(pair(), withHooks({ atBattleStart: [stun] }), seededRandom(1));
    expect(events.map((event) => event.type)).toEqual(["builtInEffect", "effectApplied", "turnLost", "effectExpired"]);
    expect(battle.actorId).toBe("foe");
  });

  test("it is handed a copy: changing what it is given changes nothing", () => {
    const meddling: BattleStartHook = ({ creature: asking, battle }) => {
      (asking as { health: number }).health = 1;
      (battle as { winner: string | null }).winner = "right";
      return null;
    };
    const battle = startBattle(pair(), withHooks({ atBattleStart: [meddling] }), seededRandom(1));
    expect(battle).toEqual(startBattle(pair(), withHooks({}), seededRandom(1)));
  });
});

describe("after a creature's own turn in which it hit an enemy", () => {
  /** A hook that remembers every turn it was asked about. */
  function spy(): { hook: TurnThatHitHook; turns: TurnThatHit[] } {
    const turns: TurnThatHit[] = [];
    return {
      turns,
      hook: (turn) => {
        turns.push(turn);
        return null;
      },
    };
  }

  test("it is asked once, during that turn, with every hit of the turn", () => {
    const { hook, turns } = spy();
    const withIt = withHooks({ afterTurnThatHit: [hook] });
    play(startBattle(pair(), withIt, seededRandom(1)), FLURRY, "foe", withIt);
    expect(turns).toHaveLength(1);
    expect(turns[0].actor.id).toBe("me");
    expect(turns[0].battle.actorId).toBe("me");
    expect(turns[0].skillId).toBe(FLURRY);
    expect(turns[0].hits.map((hit) => [hit.targetId, hit.amount, hit.healthLost])).toEqual([
      ["foe", 18, 18],
      ["foe", 18, 18],
      ["foe", 18, 18],
    ]);
    // It sees the battle after the hits have landed.
    expect(of(turns[0].battle, "foe").health).toBe(46);
  });

  test("it is not asked after a turn that hit nobody: a heal, a shield, a Stun or damage over time", () => {
    const { hook, turns } = spy();
    const withIt = withHooks({ afterTurnThatHit: [hook] });
    const battle = startBattle(pair(), withIt, seededRandom(1));
    play(battle, HEAL, "me", withIt);
    play(battle, SHIELD, undefined, withIt);
    play(battle, STUN, "foe", withIt);
    play(battle, POISON, "foe", withIt);
    expect(turns).toEqual([]);
  });

  test("it is not asked when damage over time, sudden death or a lost turn is all that happened", () => {
    const { hook, turns } = spy();
    const soon = rulesWith({ suddenDeath: { startsAfterRound: 0, firstDamageShare: 0.1, growthShare: 0 } });
    const withIt: BattleRules = { ...soon, atBattleStart: [], afterTurnThatHit: [hook] };
    let battle = startBattle(pair(), withIt, seededRandom(1));
    battle = applyEffect(battle, "foe", { kind: "damageOverTime", size: 5, turns: 3, byId: "me", skillId: null }, withIt).battle;
    // "me" stuns "foe". The turn of "foe" is then lost, and the round ends with its poison and sudden death.
    const { events } = play(battle, STUN, "foe", withIt);
    expect(events.map((event) => event.type)).toContain("suddenDeathDamage");
    expect(events.map((event) => event.type)).toContain("damageOverTime");
    expect(events.map((event) => event.type)).toContain("turnLost");
    expect(turns).toEqual([]);
  });

  test("it is not asked when the move ended the battle", () => {
    const { hook, turns } = spy();
    const withIt = withHooks({ afterTurnThatHit: [hook] });
    const { battle } = play(startBattle(pair({ health: 20 }), withIt, seededRandom(1)), STRIKE, "foe", withIt);
    expect(battle.winner).toBe("left");
    expect(turns).toEqual([]);
  });

  test("a hit that a shield absorbed whole is still a hit", () => {
    const { hook, turns } = spy();
    const withIt = withHooks({ afterTurnThatHit: [hook] });
    let battle = startBattle(pair(), withIt, seededRandom(1));
    battle = applyEffect(battle, "foe", { kind: "shield", size: 90, turns: 3, byId: "foe", skillId: null }, withIt).battle;
    play(battle, STRIKE, "foe", withIt);
    expect(turns[0].hits).toMatchObject([{ amount: 30, absorbed: 30, healthLost: 0 }]);
  });

  test("what it asks for is told in the events, before the turn ends", () => {
    const slow = does({ do: "addEffect", targetId: "foe", effect: { kind: "speedDown", size: 20, turns: 2 } });
    const withIt = withHooks({ afterTurnThatHit: [slow] });
    const { events } = play(startBattle(pair(), withIt, seededRandom(1)), STRIKE, "foe", withIt);
    expect(events.slice(2)).toEqual([
      { type: "builtInEffect", byId: "me", effectId: "test-effect" },
      { type: "effectApplied", byId: "me", skillId: null, targetId: "foe", effect: "speedDown", size: 20, turns: 2 },
    ]);
  });

  test("an effect it puts on the creature itself counts the round it landed in", () => {
    const guard = does({ do: "addEffect", targetId: "me", effect: { kind: "empower", size: 10, turns: 2 } });
    const withIt = withHooks({ afterTurnThatHit: [guard] });
    let battle = play(startBattle(pair(), withIt, seededRandom(1)), STRIKE, "foe", withIt).battle;
    expect(of(battle, "me").effects.map((effect) => [effect.kind, effect.turnsLeft])).toEqual([["empower", 2]]);
    battle = endRound(battle, withHooks({})).battle;
    expect(of(battle, "me").effects.map((effect) => [effect.kind, effect.turnsLeft])).toEqual([["empower", 1]]);
    expect(effectsOn(endRound(battle, withHooks({})).battle, "me")).toEqual([]);
  });

  test("it follows the effect rules: a creature cannot be stunned twice in a row", () => {
    const stun = does({ do: "addEffect", targetId: "foe", effect: { kind: "stun", size: 0, turns: null } });
    const withIt = withHooks({ afterTurnThatHit: [stun, stun] });
    const { events } = play(startBattle(pair(), withIt, seededRandom(1)), STRIKE, "foe", withIt);
    expect(eventsOf(events, "effectApplied")).toHaveLength(1);
    expect(eventsOf(events, "effectDidNothing")).toEqual([
      { type: "effectDidNothing", byId: "me", skillId: null, targetId: "foe", effect: "stun", reason: "cannotBeStunnedYet" },
    ]);
  });

  test("a Cleanse or a heal that has nothing to do says so, as it does on a skill", () => {
    const withIt = withHooks({
      afterTurnThatHit: [does({ do: "cleanse", targetId: "me" }, { do: "heal", targetId: "me", amount: 10 })],
    });
    const { events } = play(startBattle(pair(), withIt, seededRandom(1)), STRIKE, "foe", withIt);
    expect(eventsOf(events, "effectDidNothing")).toEqual([
      { type: "effectDidNothing", byId: "me", skillId: null, targetId: "me", effect: "cleanse", reason: "nothingToRemove" },
      { type: "effectDidNothing", byId: "me", skillId: null, targetId: "me", effect: "heal", reason: "fullHealth" },
    ]);
  });

  test("nothing it asks for reaches a creature that has been defeated", () => {
    const creatures = [...pair(), creature("gone", "right", SKILLS, { speed: 19, health: 20 })];
    const tryAll = does(
      { do: "heal", targetId: "gone", amount: 10 },
      { do: "cleanse", targetId: "gone" },
      { do: "addEffect", targetId: "gone", effect: { kind: "shield", size: 10, turns: 2 } },
    );
    const withIt = withHooks({ afterTurnThatHit: [tryAll] });
    const { battle, events } = play(startBattle(creatures, withIt, seededRandom(1)), STRIKE, "gone", withIt);
    expect(eventsOf(events, "effectDidNothing").map((event) => [event.effect, event.reason])).toEqual([
      ["heal", "targetDefeated"],
      ["cleanse", "targetDefeated"],
      ["shield", "targetDefeated"],
    ]);
    expect(of(battle, "gone")).toMatchObject({ health: 0, defeated: true, effects: [] });
  });

  test("a heal of less than nothing is refused", () => {
    const withIt = withHooks({ afterTurnThatHit: [does({ do: "heal", targetId: "me", amount: -5 })] });
    expect(() => play(startBattle(pair(), withIt, seededRandom(1)), STRIKE, "foe", withIt)).toThrow("zero or more");
  });

  test("it may draw from the battle's random source, after the hits have drawn theirs", () => {
    const drawn: number[] = [];
    const drawing: TurnThatHitHook = (_turn, _rules, random) => {
      drawn.push(random());
      return null;
    };
    const withIt = withHooks({ afterTurnThatHit: [drawing] });
    play(startBattle(pair(), withIt, seededRandom(1)), STRIKE, "foe", withIt, seededRandom(7));
    const same = seededRandom(7);
    same(); // the Strike's lucky hit
    expect(drawn).toEqual([same()]);
  });

  test("it is handed a copy: changing what it is given changes nothing", () => {
    const meddling: TurnThatHitHook = ({ actor, battle }) => {
      (actor as { health: number }).health = 1;
      (battle as { winner: string | null }).winner = "right";
      return null;
    };
    const battle = start(...pair());
    expect(play(battle, STRIKE, "foe", withHooks({ afterTurnThatHit: [meddling] }))).toEqual(
      play(battle, STRIKE, "foe", withHooks({})),
    );
  });
});
