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
import { creature as placeholderCreature, frozen, of, placeholderSkill, play, rules, start, testSkill } from "./test-kit";
import {
  pickWildMove,
  WILD_STYLES,
  type WildBehaviour,
  type WildPickerExtras,
  type WildStyle,
} from "./wild-picker";
import { mindAt, WILD_MINDS, WILD_NOTICES } from "./wild-mind";

// Every creature, skill and stat here is a placeholder. None of it is real content.
// Section numbers point at docs/design/battle.md.
const STRIKE = "placeholder-red-arms-1"; // Strike 30, one enemy. It costs 2 mana.
const FLURRY = "placeholder-red-arms-4"; // Flurry, 3 hits of 18, one enemy. It costs 4 mana.
const HEAL = "placeholder-red-crown-3"; // Heal 20, one ally
const SHIELD = "placeholder-red-mantle-1"; // Shield, itself
const TEAM_SHIELD = "placeholder-red-mantle-2"; // Shield, all allies
const ALLY_SHIELD = "placeholder-blue-mantle-2"; // Shield, one ally
const STUN = "placeholder-red-crown-1"; // Stun, one enemy. It costs 3 mana.
const PROVOKE = "placeholder-red-crown-2"; // Provoke, itself
const SPEED_UP = "placeholder-red-tail-1"; // Speed up, itself
const SLOW = "placeholder-red-tail-2"; // Speed down, one enemy
const SLOW_ALL = "placeholder-blue-crown-1"; // Speed down, all enemies
const SHARPNESSES = [0, 0.5, 1];
const STYLES_WITH_A_CARE = ["hunter", "guardian", "disruptor"] as const;

// A wild creature takes an enemy for an ordinary one, with 100 Attack and Defense like in the real game. So these have that too.
const creature: typeof placeholderCreature = (id, side, skills, stats, more) =>
  placeholderCreature(id, side, skills, { attack: 100, defense: 100, ...stats }, more);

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
  const turns = kind === "stun" ? null : kind === "invisible" ? rules.settings.invisibleRounds : 2;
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

describe("sharpness (2.1, 2.2): how much of the fight it notices", () => {
  const battle = scene([STRIKE, FLURRY, HEAL]);
  const SEEDS = 400;
  /** How often a creature of this sharpness makes this choice. */
  const share = (from: Battle, sharpness: number, wanted: (move: Move) => boolean, style: WildStyle = "hunter") =>
    Array.from({ length: SEEDS }, (_, seed) => pickWildMove(from, rules, { style, sharpness }, seededRandom(seed + 1))).filter(wanted).length / SEEDS;

  test("at 1 it always makes the same choice, whatever the dice say", () => {
    const wanted = smart(battle, "hunter");
    expect(share(battle, 1, (move) => move.skillId === wanted.skillId && move.targetId === wanted.targetId)).toBe(1);
  });

  test("the sharper it is, the more often it sees that a small hit is enough", () => {
    // p1 has 8 Health left. Any attack defeats it, and only somebody who does not see that hits another one harder.
    const almost = withFighter(battle, "p1", { health: 8 });
    const sees = [0, 0.2, 0.5, 0.8, 1].map((sharpness) => share(almost, sharpness, (move) => move.targetId === "p1"));
    expect(sees).toEqual([...sees].sort((one, other) => one - other));
    expect(sees[0]).toBeLessThan(0.5);
    expect(sees[1]).toBeLessThan(0.8);
    expect(sees[3]).toBeGreaterThan(0.95);
  });

  test("even at 0 its mistakes are a beginner's and not dice: it likes a strong attack more than a weak one", () => {
    const weak = share(battle, 0, (move) => move.skillId === PLAIN_ATTACK_ID);
    const strong = share(battle, 0, (move) => move.skillId === STRIKE);
    expect(strong).toBeGreaterThan(2 * weak);
    // It stays with its small skills, although it holds enough mana for the big one.
    expect(share(battle, 0, (move) => move.skillId === FLURRY)).toBe(0);
    // It does not think of saving, so it never rests.
    expect(share(battle, 0, (move) => move.skillId === REST_ID)).toBe(0);
  });

  test("a beginner uses a stun that cannot land, and a sharp creature does not", () => {
    const stunned = put(scene([testSkill("cheap-stun", { target: "oneEnemy", effects: [{ effect: "stun" }], cost: 2 }), STRIKE]), "p3", "stun");
    const wasted = (move: Move) => move.skillId === "cheap-stun" && move.targetId === "p3";
    expect(share(stunned, 0, wasted, "disruptor")).toBeGreaterThan(0.1);
    expect(share(stunned, 1, wasted, "disruptor")).toBe(0);
  });

  test("a sharpness between two steps lies between them, and the steps go up", () => {
    const half = mindAt(0.35);
    expect(half.notices.finishing).toBeCloseTo((mindAt(0.2).notices.finishing + mindAt(0.5).notices.finishing) / 2);
    expect(half.misjudges).toBeCloseTo((mindAt(0.2).misjudges + mindAt(0.5).misjudges) / 2);
    expect(mindAt(0)).toEqual(WILD_MINDS[0]);
    expect(mindAt(1)).toEqual(WILD_MINDS[WILD_MINDS.length - 1]);
    WILD_MINDS.slice(1).forEach((mind, step) => {
      const below = WILD_MINDS[step];
      expect(mind.sharpness).toBeGreaterThan(below.sharpness);
      expect(mind.misjudges).toBeLessThan(below.misjudges);
      for (const notice of WILD_NOTICES) expect(mind.notices[notice]).toBeGreaterThanOrEqual(below.notices[notice]);
    });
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

describe("what every sharp creature does, whatever its style (2.2)", () => {
  const oneStrike = (id: string, strength: number, cost?: number) => testSkill(id, { target: "oneEnemy", effects: [{ effect: "strike", strength }], cost });

  test("it defeats somebody when it can, with no more mana than that takes", () => {
    const almost = withFighter(scene([FLURRY, STRIKE]), "p1", { health: 9 });
    for (const style of STYLES_WITH_A_CARE) expect(smart(almost, style)).toEqual({ skillId: PLAIN_ATTACK_ID, targetId: "p1" });
  });

  test("it saves up for a strong attack when that is worth more than what it could do now", () => {
    const battle = scene([STRIKE, oneStrike("big", 90, 7)]);
    expect(of(battle, "w1").mana).toBe(5);
    expect(smart(battle, "hunter").skillId).not.toBe("big");
    expect(smart(withFighter(scene([oneStrike("big", 90, 7)]), "w1", { mana: 3 }), "hunter")).toEqual({ skillId: REST_ID });
    expect(smart(withFighter(battle, "w1", { mana: 7 }), "hunter")).toEqual({ skillId: "big", targetId: "p2" });
  });

  test("it does not save up for an attack that is hardly stronger than a cheap one", () => {
    const battle = scene([STRIKE, oneStrike("dear", 40, 7)]);
    expect(smart(battle, "hunter")).toEqual({ skillId: STRIKE, targetId: "p2" });
    expect(smart(withFighter(battle, "w1", { mana: 7 }), "hunter")).toEqual({ skillId: STRIKE, targetId: "p2" });
  });

  test("it never rests with a full bar", () => {
    const full = withFighter(scene([oneStrike("small", 12, 9)]), "w1", { mana: 10 });
    for (const style of STYLES_WITH_A_CARE) expect(smart(full, style)).not.toEqual({ skillId: REST_ID });
  });

  test("it hits the enemy its class is strong against", () => {
    const battle = start(
      creature("w1", WILD, [STRIKE], { speed: 30 }, { classId: "thalune" }),
      creature("p1", TEAM, [STRIKE], { speed: 20 }, { classId: "gravorn" }),
      creature("p2", TEAM, [STRIKE], { speed: 21 }, { classId: "noctharn" }),
      creature("p3", TEAM, [STRIKE], { speed: 22 }, { classId: "emberoth" }),
    );
    expect(smart({ ...battle }, "guardian")).toEqual({ skillId: STRIKE, targetId: "p3" });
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

  test("it sets up its own combo first, and a friend's", () => {
    const burn = testSkill("burn", { target: "oneEnemy", effects: [{ effect: "damageOverTime", kind: "burn", strength: 24, turns: 3 }], cost: 2 });
    const poison = testSkill("poison", { target: "oneEnemy", effects: [{ effect: "damageOverTime", kind: "poison", strength: 24, turns: 3 }], cost: 2 });
    const onBurning = testSkill("on-burning", {
      target: "oneEnemy",
      effects: [{ effect: "strike", strength: 60 }],
      strongerIf: { who: "target", has: "burn", makes: "hit", byPercent: 100 },
      cost: 5,
    });
    // Alone, the two are worth the same, and the one listed first is used.
    expect(smart(scene([poison, burn]), "hunter").skillId).toBe("poison");
    expect(smart(withFighter(scene([poison, burn, onBurning]), "w1", { mana: 4 }), "hunter").skillId).toBe("burn");
    const friend = withFighter(scene([poison, burn]), "w2", { skills: [onBurning], mana: 6 });
    expect(smart(friend, "hunter").skillId).toBe("burn");
  });

  test("it does not put a second burn on an enemy that is burning", () => {
    const burn = testSkill("burn", { target: "oneEnemy", effects: [{ effect: "damageOverTime", kind: "burn", strength: 48, turns: 3 }], cost: 2 });
    const battle = start(creature("w1", WILD, [burn, STRIKE], { speed: 30 }), creature("p1", TEAM, [STRIKE]));
    expect(smart(battle, "hunter").skillId).toBe("burn");
    const burning = applyEffect(battle, "p1", { kind: "burn", size: 16, turns: 3, byId: "w1", skillId: "burn" }, rules).battle;
    expect(smart(burning, "hunter").skillId).toBe(STRIKE);
  });

  test("it does not waste a heal on somebody who is hardly hurt", () => {
    const scratched = withFighter(scene([HEAL, STRIKE]), "w2", { health: 97 });
    for (const style of STYLES_WITH_A_CARE) expect(smart(scratched, style).skillId).not.toBe(HEAL);
  });

  test("an EX skill is weighed by its EX version", () => {
    const grows = testSkill("grows", { target: "oneEnemy", effects: [{ effect: "strike", strength: 10 }], exEffects: [{ effect: "strike", strength: 50 }] });
    expect(smart(scene([STRIKE, grows]), "hunter")).toEqual({ skillId: STRIKE, targetId: "p2" });
    expect(smart(scene([STRIKE, grows], { exSkillIds: ["grows"] }), "hunter")).toEqual({ skillId: "grows", targetId: "p2" });
  });

  test("it obeys Provoke and Invisible", () => {
    expect(smart(put(scene([STRIKE]), "p1", "provoke"), "hunter")).toEqual({ skillId: STRIKE, targetId: "p1" });
    expect(smart(withFighter(put(scene([STRIKE]), "p2", "invisible"), "p3", { health: 50 }), "hunter")).toEqual({ skillId: STRIKE, targetId: "p3" });
  });
});

describe("it knows only what a player in its place could know", () => {
  test("nothing an enemy hides changes its choice: not its Attack, Defense, Speed, Luck, skills, EX or healing", () => {
    const every = [STRIKE, HEAL, SLOW, STUN, FLURRY];
    const battle = scene(every);
    const hidden = {
      stats: { ...of(battle, "p1").stats, attack: 999, defense: 1, speed: 1, luck: 1 },
      skills: [testSkill("secret", { target: "allEnemies", effects: [{ effect: "sweep", strength: 500 }] })],
      exSkillIds: ["secret"],
      matchingParts: 5,
      teamHealingShare: 1,
      manaGain: 9,
    };
    const other = withFighter(battle, "p1", hidden);
    for (const style of WILD_STYLES) {
      for (const sharpness of SHARPNESSES) {
        for (let seed = 1; seed <= 20; seed += 1) {
          const pick = (from: Battle) => pickWildMove(from, rules, { style, sharpness }, seededRandom(seed));
          expect(pick(other)).toEqual(pick(battle));
        }
      }
    }
  });
});

describe("each style cares about something else (2.3)", () => {
  const every = [STRIKE, HEAL, STUN];
  const hurtFriend = withFighter(scene(every), "w2", { health: 45 });

  test("with the same choices, each does what its style is about", () => {
    expect(smart(hurtFriend, "hunter")).toEqual({ skillId: STRIKE, targetId: "p2" });
    expect(smart(hurtFriend, "guardian")).toEqual({ skillId: HEAL, targetId: "w2" });
    expect(smart(hurtFriend, "disruptor")).toEqual({ skillId: STUN, targetId: "p3" });
  });

  test("a Hunter goes for the enemy with the least Health left, as it stands now", () => {
    expect(smart(scene([STRIKE]), "hunter").targetId).toBe("p2");
    expect(smart(withFighter(scene([STRIKE]), "p3", { health: 40, stats: of(scene([STRIKE]), "p2").stats }), "hunter").targetId).toBe("p3");
  });

  test("a Guardian helps the friend who needs it most, and hits whoever last hit its side", () => {
    expect(smart(withFighter(hurtFriend, "w3", { health: 12 }), "guardian")).toEqual({ skillId: HEAL, targetId: "w3" });
    const eventsSoFar = [{ type: "damage", byId: "p1", targetId: "w2" }] as BattleEvent[];
    const even = withFighter(scene([STRIKE]), "p2", { health: 100, stats: { ...of(scene([STRIKE]), "p1").stats } });
    expect(smart(even, "guardian", { eventsSoFar }).targetId).toBe("p1");
    // Its own side's hits do not count.
    expect(smart(even, "guardian", { eventsSoFar: [...eventsSoFar, { type: "damage", byId: "w3", targetId: "p3" } as BattleEvent] }).targetId).toBe("p1");
  });

  test("a Disruptor goes for the enemy that moves next, and stuns rather than slows", () => {
    expect(smart(scene([SLOW, STUN]), "disruptor")).toEqual({ skillId: STUN, targetId: "p3" });
    const stunned = put(scene([STUN, SLOW]), "p3", "stun");
    expect(smart(stunned, "disruptor")).not.toEqual({ skillId: STUN, targetId: "p3" });
  });

  test("an Erratic one is a Hunter one turn and a Guardian the next, so it is never fully predictable (2.4)", () => {
    const seen = new Set<string>();
    for (let seed = 1; seed <= 60; seed += 1) seen.add(JSON.stringify(pickWildMove(hurtFriend, rules, { style: "erratic", sharpness: 1 }, seededRandom(seed))));
    expect(seen).toEqual(new Set(STYLES_WITH_A_CARE.map((style) => JSON.stringify(smart(hurtFriend, style)))));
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

/** A team of made-up creatures, each with one to four placeholder skills, some of them EX. */
function randomTeam(side: string, size: number, random: Random): BattleCreature[] {
  return Array.from({ length: size }, (_, index) => {
    const skills = shuffled(PLACEHOLDER_SKILLS, random).slice(0, 1 + randomIndex(random, 4));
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
  }, 30_000);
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
