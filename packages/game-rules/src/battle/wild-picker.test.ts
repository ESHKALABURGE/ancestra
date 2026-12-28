import { describe, expect, test } from "vitest";
import type { CreatureSkill } from "../../../contracts/src/index.ts";
import { PLACEHOLDER_SKILLS } from "../placeholders/placeholder-classes";
import { randomIndex, seededRandom, shuffled, type Random } from "../random";
import {
  applyEffect,
  effectOn,
  legalMoves,
  living,
  otherSide,
  PLAIN_ATTACK_ID,
  playMove,
  REST_ID,
  startBattle,
  turnQueue,
  type Battle,
  type BattleCreature,
  type BattleEvent,
  type EffectKind,
  type Fighter,
  type Move,
  type MoveResult,
} from "./battle";
import { creature, frozen, of, placeholderSkill, play, rules, start, testSkill } from "./test-kit";
import {
  pickWildMove,
  STARTING_WILD_PICKER_SETTINGS,
  WILD_STYLES,
  type WildBehaviour,
  type WildPickerExtras,
  type WildStyle,
} from "./wild-picker";

// Every creature, skill and stat here is a placeholder. None of it is real content.
// Section numbers point at docs/design/battle.md.
const STRIKE = "placeholder-red-arms-1"; // Strike 30, one enemy. It costs 2 mana.
const FLURRY = "placeholder-red-arms-4"; // Flurry, 3 hits of 18, one enemy. It costs 4 mana.
const HEAL = "placeholder-red-eyes-1"; // Heal 20, one ally
const SHIELD = "placeholder-red-mantle-1"; // Shield, itself
const TEAM_SHIELD = "placeholder-red-mantle-2"; // Shield, all allies
const ALLY_SHIELD = "placeholder-blue-mantle-2"; // Shield, one ally
const STUN = "placeholder-red-crown-1"; // Stun, one enemy. It costs 3 mana.
const PROVOKE = "placeholder-red-crown-2"; // Provoke, itself
const SPEED_UP = "placeholder-red-tail-1"; // Speed up, itself
const SLOW = "placeholder-red-tail-2"; // Speed down, one enemy
const SLOW_ALL = "placeholder-blue-crown-1"; // Speed down, all enemies
const SHARPNESSES = [0, 0.5, 1];

const WILD = "wild";
const TEAM = "team";

/**
 * Three wild creatures against a team of three, at the wild creature w1's first turn.
 * The three enemies are told apart on purpose: p1 is listed first, p2 has the least Health,
 * and p3 is the one whose turn comes soonest.
 */
function scene(w1Skills: readonly (string | CreatureSkill)[], w1More: Partial<BattleCreature> = {}): Battle {
  const battle = start(
    creature("w1", WILD, w1Skills, { speed: 30 }, w1More),
    creature("w2", WILD, [STRIKE], { speed: 10 }),
    creature("w3", WILD, [STRIKE], { speed: 9, health: 60 }),
    creature("p1", TEAM, [STRIKE], { speed: 20 }),
    creature("p2", TEAM, [STRIKE], { speed: 21, health: 60 }),
    creature("p3", TEAM, [STRIKE], { speed: 22 }),
  );
  expect(turnQueue(battle, rules, 4)).toEqual(["w1", "p3", "p2", "p1"]);
  return battle;
}

/** The same battle with some of one creature's details changed, for setting a test up. */
function withFighter(battle: Battle, id: string, changes: Partial<Fighter>): Battle {
  return { ...battle, fighters: battle.fighters.map((fighter) => (fighter.id === id ? { ...fighter, ...changes } : fighter)) };
}
/** Puts Provoke, Invisible or Stun on a creature by the real rules. */
function put(battle: Battle, id: string, kind: EffectKind): Battle {
  const turns = kind === "stun" ? null : kind === "invisible" ? rules.settings.invisibleTurns : 2;
  return applyEffect(battle, id, { kind, size: 0, turns, byId: id, skillId: null }, rules).battle;
}

const smart = (battle: Battle, style: WildStyle, extras?: WildPickerExtras): Move =>
  pickWildMove(battle, rules, { style, sharpness: 1 }, seededRandom(1), extras);

/** True when `legalMoves` lists this move, or it is Rest, which is always allowed: exactly what `playMove` accepts. */
function isLegal(battle: Battle, move: Move): boolean {
  if (move.skillId === REST_ID) return move.targetId === undefined;
  const legal = legalMoves(battle, rules).find((candidate) => candidate.skillId === move.skillId);
  if (legal === undefined) return false;
  return legal.targets === null ? move.targetId === undefined : move.targetId !== undefined && legal.targets.includes(move.targetId);
}

describe("sharpness (2.1, 2.2)", () => {
  // The Hunter's smart choice here is its Strike on p2. A random choice is that same move one time in six.
  const battle = scene([STRIKE]);
  const smartMove: Move = { skillId: STRIKE, targetId: "p2" };
  const SEEDS = 3000;
  const picks = (wild: WildBehaviour, from: Battle = battle) =>
    Array.from({ length: SEEDS }, (_, seed) => pickWildMove(from, rules, wild, seededRandom(seed + 1)));
  const share = (moves: Move[], wanted: Move) =>
    moves.filter((move) => move.skillId === wanted.skillId && move.targetId === wanted.targetId).length / moves.length;

  test("at 1 the creature always makes its smart choice", () => {
    expect(smart(battle, "hunter")).toEqual(smartMove);
    expect(share(picks({ style: "hunter", sharpness: 1 }), smartMove)).toBe(1);
  });

  test("at 0 the creature is fully random: every legal move turns up, each as often as the others", () => {
    const moves = picks({ style: "hunter", sharpness: 0 });
    for (const skillId of [STRIKE, PLAIN_ATTACK_ID]) {
      for (const targetId of ["p1", "p2", "p3"]) {
        expect(share(moves, { skillId, targetId })).toBeGreaterThan(1 / 6 - 0.03);
        expect(share(moves, { skillId, targetId })).toBeLessThan(1 / 6 + 0.03);
      }
    }
  });

  test("a random choice picks the skill first and then its target, so a skill with no target to choose is as likely as any other", () => {
    const moves = picks({ style: "hunter", sharpness: 0 }, scene([STRIKE, SHIELD]));
    expect(share(moves, { skillId: SHIELD })).toBeGreaterThan(1 / 3 - 0.03);
    expect(share(moves, { skillId: SHIELD })).toBeLessThan(1 / 3 + 0.03);
    expect(share(moves, { skillId: STRIKE, targetId: "p1" })).toBeGreaterThan(1 / 9 - 0.03);
    expect(share(moves, { skillId: STRIKE, targetId: "p1" })).toBeLessThan(1 / 9 + 0.03);
  });

  test.each([0.25, 0.5, 0.75])("at %f the share of smart choices is close to the sharpness", (sharpness) => {
    const seen = share(picks({ style: "hunter", sharpness }), smartMove);
    // A random choice lands on the smart move one time in six. Taking those out leaves the smart choices.
    const byChance = 1 / 6;
    const smartShare = (seen - byChance) / (1 - byChance);
    expect(smartShare).toBeGreaterThan(sharpness - 0.03);
    expect(smartShare).toBeLessThan(sharpness + 0.03);
  });

  test("a sharpness outside 0 to 1 is refused", () => {
    for (const sharpness of [-0.1, 1.1, Number.NaN]) {
      expect(() => pickWildMove(battle, rules, { style: "hunter", sharpness }, seededRandom(1))).toThrow("from 0 to 1");
    }
  });

  test("a style that does not exist is refused", () => {
    const wild = { style: "sleepy" as WildStyle, sharpness: 1 };
    expect(() => pickWildMove(battle, rules, wild, seededRandom(1))).toThrow("no wild style");
  });

  test("a battle that is over is refused", () => {
    let duel = start(creature("w1", WILD, [STRIKE], { speed: 30 }), creature("p1", TEAM, [STRIKE], { health: 10 }));
    duel = play(duel, STRIKE, "p1").battle;
    expect(duel.winner).toBe(WILD);
    expect(() => smart(duel, "hunter")).toThrow("The battle is over.");
  });
});

describe("Hunter (2.3): attacks the enemy with the least Health left", () => {
  test("it goes for the enemy with the least Health left, with its strongest ready attack", () => {
    // The Flurry is worth 54 in all, shared by its 3 hits, which beats the Strike of 30.
    expect(smart(scene([HEAL, STRIKE, FLURRY]), "hunter")).toEqual({ skillId: FLURRY, targetId: "p2" });
  });

  test("several small hits count for what they do together, not for each hit again (creatures.md 6.4)", () => {
    const small = testSkill("small", { target: "oneEnemy", effects: [{ effect: "flurry", strength: 24, hits: 3 }] });
    expect(smart(scene([small, STRIKE]), "hunter")).toMatchObject({ skillId: STRIKE });
  });

  test("burn and poison count with all they do over their turns, on their own or next to a hit", () => {
    const poison = (strength: number) => ({ effect: "damageOverTime", kind: "poison", strength, turns: 4 }) as const;
    const strong = testSkill("strong-poison", { target: "oneEnemy", effects: [poison(36)] });
    const weak = testSkill("weak-poison", { target: "oneEnemy", effects: [poison(24)] });
    const both = testSkill("hit-and-poison", { target: "oneEnemy", effects: [{ effect: "strike", strength: 20 }, poison(12)] });
    expect(smart(scene([STRIKE, strong]), "hunter")).toEqual({ skillId: "strong-poison", targetId: "p2" });
    expect(smart(scene([STRIKE, weak]), "hunter")).toEqual({ skillId: STRIKE, targetId: "p2" });
    expect(smart(scene([STRIKE, both]), "hunter")).toEqual({ skillId: "hit-and-poison", targetId: "p2" });
  });

  test("the least Health left is counted as it stands now, not as each creature started", () => {
    const battle = withFighter(scene([STRIKE]), "p3", { health: 12 });
    expect(smart(battle, "hunter")).toEqual({ skillId: STRIKE, targetId: "p3" });
  });

  test("it saves up for its strongest attack when that is worth more than anything it could do now", () => {
    const big = testSkill("big", { target: "oneEnemy", effects: [{ effect: "strike", strength: 90 }], cost: 7 });
    const battle = scene([STRIKE, big]);
    expect(of(battle, "w1").mana).toBe(5);
    expect(smart(battle, "hunter")).toEqual({ skillId: REST_ID });
    expect(smart(withFighter(battle, "w1", { mana: 7 }), "hunter")).toEqual({ skillId: "big", targetId: "p2" });
  });

  test("it does not save up for an attack that is hardly stronger than a cheap one", () => {
    const dear = testSkill("dear", { target: "oneEnemy", effects: [{ effect: "strike", strength: 40 }], cost: 7 });
    expect(smart(scene([STRIKE, dear]), "hunter")).toEqual({ skillId: STRIKE, targetId: "p2" });
    expect(smart(withFighter(scene([STRIKE, dear]), "w1", { mana: 7 }), "hunter")).toEqual({ skillId: STRIKE, targetId: "p2" });
  });

  test("while saving up it uses a skill that gives as much mana as resting would, on itself or on its friends", () => {
    const big = testSkill("big", { target: "oneEnemy", effects: [{ effect: "strike", strength: 90 }], cost: 7 });
    const give = (target: "self" | "oneAlly" | "allAllies", strength: number, cost: number) => testSkill("give", { target, effects: [{ effect: "mana", strength }], cost });
    const choice = (skill: CreatureSkill) => smart(withFighter(scene([big, skill]), "w2", { mana: 1 }), "hunter");
    expect(choice(give("self", 2, 0))).toEqual({ skillId: "give" });
    expect(choice(give("self", 1, 0))).toEqual({ skillId: REST_ID });
    expect(choice(give("oneAlly", 2, 0))).toEqual({ skillId: "give", targetId: "w2" });
    expect(choice(give("allAllies", 3, 4))).toEqual({ skillId: "give" });
    expect(choice(give("allAllies", 2, 4))).toEqual({ skillId: REST_ID });
  });

  test("a combo counts when it would work on that enemy, and not when it would not", () => {
    const combo = testSkill("combo", {
      target: "oneEnemy",
      effects: [{ effect: "strike", strength: 25 }],
      strongerIf: { who: "target", has: "provoke", makes: "hit", byPercent: 50 },
    });
    const battle = scene([STRIKE, combo]);
    expect(smart(battle, "hunter")).toEqual({ skillId: STRIKE, targetId: "p2" });
    expect(smart(put(battle, "p2", "provoke"), "hunter")).toEqual({ skillId: "combo", targetId: "p2" });
  });

  test("with no attack skill ready it uses the plain attack", () => {
    expect(smart(scene([HEAL, SHIELD]), "hunter")).toEqual({ skillId: PLAIN_ATTACK_ID, targetId: "p2" });
  });

  test("an attack that hits every enemy counts, and takes no chosen target", () => {
    const bigSweep = testSkill("big-sweep", { target: "allEnemies", effects: [{ effect: "sweep", strength: 40 }] });
    expect(smart(scene([STRIKE, bigSweep]), "hunter")).toEqual({ skillId: "big-sweep" });
  });

  test("an EX skill is weighed by its EX version", () => {
    const grows = testSkill("grows", {
      target: "oneEnemy",
      effects: [{ effect: "strike", strength: 10 }],
      exEffects: [{ effect: "strike", strength: 50 }],
    });
    expect(smart(scene([STRIKE, grows]), "hunter")).toEqual({ skillId: STRIKE, targetId: "p2" });
    expect(smart(scene([STRIKE, grows], { exSkillIds: ["grows"] }), "hunter")).toEqual({ skillId: "grows", targetId: "p2" });
  });

  test("a provoking enemy must be chosen, whatever Health the others have", () => {
    expect(smart(put(scene([STRIKE]), "p1", "provoke"), "hunter")).toEqual({ skillId: STRIKE, targetId: "p1" });
  });

  test("an invisible enemy cannot be chosen, so it takes the least Health among the rest", () => {
    const battle = withFighter(put(scene([STRIKE]), "p2", "invisible"), "p3", { health: 80 });
    expect(smart(battle, "hunter")).toEqual({ skillId: STRIKE, targetId: "p3" });
  });
});

describe("Guardian (2.3): helps the ally who needs it most, otherwise attacks the enemy that last hit an ally", () => {
  /**
   * w1 has moved, then all three enemies have hit, and it is w1's turn again.
   * w2 is at 40 of 100 Health and w3 at 30 of 60, so w2 has the smaller share left.
   * p1 hit last. p2 still has the least Health of the enemies.
   */
  function afterTheTeamHasHit(w1Skills: readonly string[]): { battle: Battle; events: BattleEvent[]; firstMove: number } {
    let battle = scene(w1Skills);
    const events: BattleEvent[] = [];
    const then = (result: MoveResult) => {
      events.push(...result.events);
      battle = result.battle;
    };
    then(play(battle, PLAIN_ATTACK_ID, "p3")); // w1
    const firstMove = events.length;
    then(play(battle, STRIKE, "w2")); // p3
    then(play(battle, STRIKE, "w3")); // p2
    then(play(battle, STRIKE, "w2")); // p1
    expect(battle.actorId).toBe("w1");
    expect([of(battle, "w1").health, of(battle, "w2").health, of(battle, "w3").health]).toEqual([100, 40, 30]);
    return { battle, events, firstMove };
  }

  test("it uses its helping skill on the hurt ally with the smallest share of Health left", () => {
    const { battle, events } = afterTheTeamHasHit([STRIKE, HEAL]);
    expect(smart(battle, "guardian", { eventsSoFar: events })).toEqual({ skillId: HEAL, targetId: "w2" });
  });

  test("a skill that helps the whole team counts, and takes no chosen target", () => {
    const { battle, events } = afterTheTeamHasHit([STRIKE, TEAM_SHIELD]);
    expect(smart(battle, "guardian", { eventsSoFar: events })).toEqual({ skillId: TEAM_SHIELD });
  });

  test("with more than one helping skill ready it reaches for Heal before Shield", () => {
    expect(STARTING_WILD_PICKER_SETTINGS.guardianReachesFor).toEqual(["heal", "shield", "recovery"]);
    const { battle, events } = afterTheTeamHasHit([ALLY_SHIELD, HEAL]);
    expect(smart(battle, "guardian", { eventsSoFar: events })).toEqual({ skillId: HEAL, targetId: "w2" });
    const shieldFirst = { ...STARTING_WILD_PICKER_SETTINGS, guardianReachesFor: ["shield", "heal"] as const };
    expect(smart(battle, "guardian", { eventsSoFar: events, settings: shieldFirst })).toEqual({
      skillId: ALLY_SHIELD,
      targetId: "w2",
    });
  });

  test("a skill it can only use on itself helps only when it is the one who is hurt", () => {
    const { battle, events } = afterTheTeamHasHit([STRIKE, SHIELD]);
    expect(smart(battle, "guardian", { eventsSoFar: events })).toEqual({ skillId: STRIKE, targetId: "p1" });
    const hurtItself = withFighter(battle, "w1", { health: 50 });
    expect(smart(hurtItself, "guardian", { eventsSoFar: events })).toEqual({ skillId: SHIELD });
  });

  test("how hurt an ally must be is a setting", () => {
    const { battle, events } = afterTheTeamHasHit([STRIKE, HEAL]);
    const onlyBelowAQuarter = { ...STARTING_WILD_PICKER_SETTINGS, hurtBelowHealthShare: 0.25 };
    expect(smart(battle, "guardian", { eventsSoFar: events, settings: onlyBelowAQuarter })).toEqual({
      skillId: STRIKE,
      targetId: "p1",
    });
  });

  test("with nobody hurt it attacks the enemy that last hit one of its allies", () => {
    const { battle, events } = afterTheTeamHasHit([STRIKE, HEAL]);
    const allWell = withFighter(withFighter(battle, "w2", { health: 100 }), "w3", { health: 60 });
    expect(smart(allWell, "guardian", { eventsSoFar: events })).toEqual({ skillId: STRIKE, targetId: "p1" });
  });

  test("without the mana for its helping skill it attacks the enemy that last hit one of its allies", () => {
    const { battle, events } = afterTheTeamHasHit([STRIKE, HEAL]);
    const dear = { ...placeholderSkill(HEAL), cost: 10 };
    const short = withFighter(battle, "w1", { skills: [placeholderSkill(STRIKE), dear], mana: 5 });
    expect(smart(short, "guardian", { eventsSoFar: events })).toEqual({ skillId: STRIKE, targetId: "p1" });
  });

  test("with no helping skill at all it attacks the enemy that last hit one of its allies", () => {
    const { battle, events } = afterTheTeamHasHit([STRIKE]);
    expect(smart(battle, "guardian", { eventsSoFar: events })).toEqual({ skillId: STRIKE, targetId: "p1" });
  });

  test("before any enemy has hit, it falls back to the Hunter choice", () => {
    const { battle, events, firstMove } = afterTheTeamHasHit([STRIKE]);
    // Only w1's own first hit has happened in these events. A hit by its own side does not count.
    expect(smart(battle, "guardian", { eventsSoFar: events.slice(0, firstMove) })).toEqual({ skillId: STRIKE, targetId: "p2" });
    expect(smart(battle, "guardian")).toEqual({ skillId: STRIKE, targetId: "p2" });
    expect(smart(scene([STRIKE]), "guardian", { eventsSoFar: [] })).toEqual({ skillId: STRIKE, targetId: "p2" });
  });

  test("when the enemy that hit last cannot be chosen, it falls back to the Hunter choice", () => {
    const { battle, events } = afterTheTeamHasHit([STRIKE]);
    expect(smart(put(battle, "p3", "provoke"), "guardian", { eventsSoFar: events })).toEqual({ skillId: STRIKE, targetId: "p3" });
    expect(smart(put(battle, "p1", "invisible"), "guardian", { eventsSoFar: events })).toEqual({ skillId: STRIKE, targetId: "p2" });
  });
});

describe("Disruptor (2.3): goes after the enemy whose turn is coming soonest", () => {
  test("it slows the enemy whose turn is coming soonest", () => {
    expect(smart(scene([STRIKE, SLOW]), "disruptor")).toEqual({ skillId: SLOW, targetId: "p3" });
  });

  test("the soonest turn is read from the order as it stands now", () => {
    // Slowing p3 to its lowest Speed puts p2 in front of it.
    const slowed = applyEffect(
      scene([STRIKE, SLOW]),
      "p3",
      { kind: "speedDown", size: 50, turns: 2, byId: "w1", skillId: null },
      rules,
    ).battle;
    expect(turnQueue(slowed, rules, 2)).toEqual(["w1", "p2"]);
    expect(smart(slowed, "disruptor")).toEqual({ skillId: SLOW, targetId: "p2" });
  });

  test("a skill that slows every enemy counts, and takes no chosen target", () => {
    expect(smart(scene([STRIKE, SLOW_ALL]), "disruptor")).toEqual({ skillId: SLOW_ALL });
  });

  test("with more than one such skill ready it reaches for Stun before Speed down", () => {
    expect(STARTING_WILD_PICKER_SETTINGS.disruptorReachesFor).toEqual(["stun", "speed"]);
    const battle = scene([SLOW, STUN]);
    expect(smart(battle, "disruptor")).toEqual({ skillId: STUN, targetId: "p3" });
    const slowFirst = { ...STARTING_WILD_PICKER_SETTINGS, disruptorReachesFor: ["speed", "stun"] as const };
    expect(smart(battle, "disruptor", { settings: slowFirst })).toEqual({ skillId: SLOW, targetId: "p3" });
  });

  test("it does not waste a Stun on an enemy that cannot be stunned right now", () => {
    const stunned = put(scene([STUN, SLOW]), "p3", "stun");
    // A stunned creature keeps its place in the order: its lost turn is a turn.
    expect(turnQueue(stunned, rules, 2)).toEqual(["w1", "p3"]);
    expect(smart(stunned, "disruptor")).toEqual({ skillId: SLOW, targetId: "p3" });
    expect(smart(put(scene([STUN, STRIKE]), "p3", "stun"), "disruptor")).toEqual({ skillId: STRIKE, targetId: "p3" });
  });

  test("with no such skill it attacks that enemy all the same", () => {
    expect(smart(scene([HEAL, STRIKE, FLURRY]), "disruptor")).toEqual({ skillId: FLURRY, targetId: "p3" });
  });

  test("a skill that speeds up or provokes is not one that slows an enemy", () => {
    expect(smart(scene([SPEED_UP, PROVOKE, STRIKE]), "disruptor")).toEqual({ skillId: STRIKE, targetId: "p3" });
  });

  test("without the mana for its slowing skill it attacks that enemy", () => {
    const short = scene([{ ...placeholderSkill(SLOW), cost: 10 }, STRIKE]);
    expect(smart(short, "disruptor")).toEqual({ skillId: STRIKE, targetId: "p3" });
  });

  test("when the soonest enemy cannot be chosen, it goes after the soonest one it may choose", () => {
    expect(smart(put(scene([SLOW]), "p1", "provoke"), "disruptor")).toEqual({ skillId: SLOW, targetId: "p1" });
    expect(smart(put(scene([SLOW]), "p3", "invisible"), "disruptor")).toEqual({ skillId: SLOW, targetId: "p2" });
  });
});

describe("Erratic (2.3): has no smart choice", () => {
  const battle = scene([STRIKE, HEAL, SLOW]);
  const SEEDS = 200;

  test("it is always random, whatever the sharpness", () => {
    for (let seed = 1; seed <= SEEDS; seed += 1) {
      const atOne = pickWildMove(battle, rules, { style: "erratic", sharpness: 1 }, seededRandom(seed));
      const atNone = pickWildMove(battle, rules, { style: "erratic", sharpness: 0 }, seededRandom(seed));
      // With the same seed it picks exactly what any creature picks when its roll fails.
      const failedRoll = pickWildMove(battle, rules, { style: "hunter", sharpness: 0 }, seededRandom(seed));
      expect(atOne).toEqual(atNone);
      expect(atOne).toEqual(failedRoll);
    }
  });

  test("at sharpness 1 it still uses every skill and every target (2.4: fights are not fully predictable)", () => {
    const seen = new Set<string>();
    for (let seed = 1; seed <= SEEDS; seed += 1) {
      const move = pickWildMove(battle, rules, { style: "erratic", sharpness: 1 }, seededRandom(seed));
      seen.add(`${move.skillId} ${move.targetId}`);
    }
    // Strike, Speed down and the plain attack on three enemies each, and Heal on three allies.
    expect(seen.size).toBe(12);
  });
});

describe("the same battle, settings and seed always give the same move (2.2)", () => {
  test.each(WILD_STYLES)("%s: the same seed gives the same move", (style) => {
    const battle = scene([STRIKE, HEAL, SLOW, STUN, FLURRY]);
    for (const sharpness of SHARPNESSES) {
      for (let seed = 1; seed <= 50; seed += 1) {
        const pick = () => pickWildMove(battle, rules, { style, sharpness }, seededRandom(seed));
        expect(pick()).toEqual(pick());
      }
    }
  });

  test("a whole battle played twice with the same seed plays out the same way", () => {
    const everyStyle = (id: string): WildBehaviour => ({ style: WILD_STYLES[Number(id.slice(-1)) % 4], sharpness: 0.5 });
    const first = playOut(7, [3, 3], everyStyle);
    const second = playOut(7, [3, 3], everyStyle);
    expect(second.moves).toEqual(first.moves);
    expect(second.battle).toEqual(first.battle);
    expect(playOut(8, [3, 3], everyStyle).moves).not.toEqual(first.moves);
  });
});

describe("the picker does not change the battle it is given", () => {
  test.each(WILD_STYLES)("%s: a frozen battle and frozen events are left as they were", (style) => {
    const battle = frozen(put(put(scene([STRIKE, HEAL, SLOW, STUN, FLURRY]), "p1", "provoke"), "w2", "stun"));
    const eventsSoFar = frozen(play(scene([STRIKE]), PLAIN_ATTACK_ID, "p3").events);
    const before = JSON.stringify(battle);
    for (const sharpness of SHARPNESSES) {
      for (let seed = 1; seed <= 20; seed += 1) {
        pickWildMove(battle, rules, { style, sharpness }, seededRandom(seed), { eventsSoFar });
      }
    }
    expect(JSON.stringify(battle)).toBe(before);
  });
});

/** A team of made-up creatures, each with one to five placeholder skills, some of them EX. */
function randomTeam(side: string, size: number, random: Random): BattleCreature[] {
  return Array.from({ length: size }, (_, index) => {
    const skills = shuffled(PLACEHOLDER_SKILLS, random).slice(0, 1 + randomIndex(random, 5));
    return creature(
      `${side}${index + 1}`,
      side,
      skills,
      { health: 60 + randomIndex(random, 81), speed: 15 + randomIndex(random, 16), luck: 0.1 },
      { exSkillIds: skills.filter(() => random() < 0.3).map((skill) => skill.id) },
    );
  });
}

/** What the creatures choosing found in front of them, counted over a whole battle. */
interface Met {
  picks: number;
  aSkillTooDear: number;
  onlyThePlainAttack: number;
  aProvokingEnemy: number;
  anInvisibleEnemy: number;
}
const nothingMet = (): Met => ({ picks: 0, aSkillTooDear: 0, onlyThePlainAttack: 0, aProvokingEnemy: 0, anInvisibleEnemy: 0 });

/**
 * Plays a battle between two random teams to the end, every creature played by the picker.
 * Everything random comes from the one seed, as it does on the server. Every battle the picker is
 * given is frozen first, and every move it returns is checked and then played by the real rules.
 */
function playOut(
  seed: number,
  sizes: readonly [number, number],
  behaviourOf: (id: string) => WildBehaviour,
  met: Met = nothingMet(),
): { battle: Battle; moves: Move[] } {
  const random = seededRandom(seed);
  let battle = startBattle([...randomTeam("left", sizes[0], random), ...randomTeam("right", sizes[1], random)], rules, random);
  const eventsSoFar: BattleEvent[] = [];
  const moves: Move[] = [];
  while (battle.winner === null) {
    if (moves.length > 2000) throw new Error("The battle did not end.");
    const actor = of(battle, battle.actorId!);
    const enemies = living(battle, otherSide(battle, actor.side));
    met.picks += 1;
    if (legalMoves(battle, rules).length <= actor.skills.length) met.aSkillTooDear += 1;
    if (legalMoves(battle, rules).length === 1) met.onlyThePlainAttack += 1;
    if (enemies.some((enemy) => effectOn(enemy, "provoke"))) met.aProvokingEnemy += 1;
    if (enemies.some((enemy) => effectOn(enemy, "invisible"))) met.anInvisibleEnemy += 1;

    const move = pickWildMove(frozen(battle), rules, behaviourOf(actor.id), random, { eventsSoFar });
    if (!isLegal(battle, move)) throw new Error(`The picker chose a move that is not legal: ${JSON.stringify(move)}.`);
    const result = playMove(battle, move, rules, random);
    eventsSoFar.push(...result.events);
    moves.push(move);
    battle = result.battle;
  }
  return { battle, moves };
}

describe("the move is always legal, in whole battles played to the end", () => {
  const SIZES: readonly (readonly [number, number])[] = [
    [3, 3],
    [1, 1],
    [2, 3],
    [3, 1],
    [1, 3],
  ];
  const cases = WILD_STYLES.flatMap((style) => SHARPNESSES.map((sharpness) => [style, sharpness] as const));

  test.each(cases)("%s at sharpness %f, wild against wild", (style, sharpness) => {
    const met = nothingMet();
    for (let seed = 1; seed <= 40; seed += 1) {
      // The left side is the style being tested. The right side takes each style in turn.
      const other = WILD_STYLES[seed % WILD_STYLES.length];
      const behaviourOf = (id: string): WildBehaviour =>
        id.startsWith("left") ? { style, sharpness } : { style: other, sharpness: 0.5 };
      const end = playOut(seed, SIZES[seed % SIZES.length], behaviourOf, met).battle;
      expect(end.winner).not.toBeNull();
    }
    // These battles really did put the picker in front of each awkward case.
    expect(met.picks).toBeGreaterThan(500);
    expect(met.aSkillTooDear).toBeGreaterThan(0);
    expect(met.onlyThePlainAttack).toBeGreaterThan(0);
    expect(met.aProvokingEnemy).toBeGreaterThan(0);
    expect(met.anInvisibleEnemy).toBeGreaterThan(0);
  });
});

describe("the move is legal in each awkward case, for every style and sharpness", () => {
  const every = [STUN, HEAL, FLURRY, SLOW, SHIELD];
  const situations: [string, () => Battle][] = [
    ["it cannot pay for some skills", () => withFighter(scene(every), "w1", { mana: 2 })],
    ["it can pay for nothing", () => withFighter(scene([STUN, FLURRY]), "w1", { mana: 0 })],
    ["an enemy is provoking", () => put(scene(every), "p1", "provoke")],
    ["two enemies are provoking", () => put(put(scene(every), "p1", "provoke"), "p3", "provoke")],
    ["an enemy is invisible", () => put(scene(every), "p2", "invisible")],
    ["two enemies are invisible", () => put(put(scene(every), "p2", "invisible"), "p3", "invisible")],
    ["one enemy is invisible and another provokes", () => put(put(scene(every), "p2", "invisible"), "p1", "provoke")],
    ["the wild creature fights alone against one (2.5)", () => start(creature("w1", WILD, every, { speed: 30 }), creature("p1", TEAM, [STRIKE]))],
  ];

  test.each(situations)("when %s", (_name, build) => {
    const battle = build();
    expect(battle.actorId).toBe("w1");
    for (const style of WILD_STYLES) {
      for (const sharpness of SHARPNESSES) {
        for (let seed = 1; seed <= 30; seed += 1) {
          const move = pickWildMove(battle, rules, { style, sharpness }, seededRandom(seed));
          expect(isLegal(battle, move)).toBe(true);
          expect(() => playMove(battle, move, rules, seededRandom(seed))).not.toThrow();
        }
      }
    }
  });

  test("with nothing it can pay for, it uses the plain attack or saves up", () => {
    const battle = withFighter(scene([STUN, FLURRY]), "w1", { mana: 0 });
    expect(legalMoves(battle, rules).map((move) => move.skillId)).toEqual([PLAIN_ATTACK_ID]);
    for (const style of WILD_STYLES) expect([PLAIN_ATTACK_ID, REST_ID]).toContain(smart(battle, style).skillId);
  });
});
