import { describe, expect, test } from "vitest";
import { seededRandom } from "../random";
import { applyEffect, empowerAdjustment, exposeAdjustment, STARTING_BATTLE_RULES, type Battle, type BattleRules } from "./battle";
import { combineAdjustments, type DamageAdjustment, type HitToAdjust } from "./damage";
import { creature, eventsOf, noSuddenDeath, of, play, rest, rules, rulesWith, start, testSkill } from "./test-kit";

// Every creature, skill and stat here is a placeholder. None of it is real content.
const STRIKE = "placeholder-red-arms-1"; // Strike 30, one enemy
const FLURRY = "placeholder-red-arms-4"; // Flurry 54, shared over 3 hits, one enemy
const SHIELD = "placeholder-red-mantle-1"; // Shield 25, itself
const STRIKE_40 = testSkill("test-strike-40", { target: "oneEnemy", effects: [{ effect: "strike", strength: 40 }] });

const duel = (luck = 0, more = {}) =>
  start(
    creature("me", "left", [STRIKE, FLURRY, STRIKE_40], { speed: 21, luck }, more),
    creature("foe", "right", [STRIKE, SHIELD], { speed: 20, health: 100000 }),
  );
const damageOf = (battle: Battle, skillId: string, withRules: BattleRules = rules, random = seededRandom(1)) =>
  eventsOf(play(battle, skillId, "foe", withRules, random).events, "damage")[0];
/** The duel, with "me" empowered by 20 percent and the foe exposed by 15 percent. */
const empoweredAndExposed = (luck = 0) => {
  const empowered = applyEffect(duel(luck), "me", { kind: "empower", size: 20, turns: 3, byId: "me", skillId: null }, rules);
  return applyEffect(empowered.battle, "foe", { kind: "expose", size: 15, turns: 3, byId: "me", skillId: null }, rules).battle;
};

describe("combining damage adjustments", () => {
  test('"add": the shares are added together, then applied once', () => {
    expect(combineAdjustments([0.15, 0.1], "add")).toBeCloseTo(1.25);
    expect(combineAdjustments([0.15, -0.13], "add")).toBeCloseTo(1.02);
  });

  test('"multiply": each share is applied on top of the last', () => {
    expect(combineAdjustments([0.15, 0.1], "multiply")).toBeCloseTo(1.265);
    expect(combineAdjustments([0.15, -0.13], "multiply")).toBeCloseTo(1.0005);
  });

  test("with no adjustment, or shares of zero, the damage is unchanged", () => {
    for (const how of ["add", "multiply"] as const) {
      expect(combineAdjustments([], how)).toBe(1);
      expect(combineAdjustments([0, 0], how)).toBe(1);
    }
  });

  test("adjustments can remove a hit's damage, and can never turn it into healing", () => {
    expect(combineAdjustments([-0.6, -0.7], "add")).toBe(0);
    expect(combineAdjustments([-1.5], "multiply")).toBe(0);
  });

  test("a share that is not a number is refused", () => {
    expect(() => combineAdjustments([Number.NaN], "add")).toThrow("makes no sense");
  });

  test("the starting setting is to add", () => {
    expect(rules.settings.combineAdjustments).toBe("add");
  });
});

describe("damage adjustments in a battle", () => {
  test("Empower and Expose are the first two", () => {
    expect(rules.damageAdjustments.slice(0, 2)).toEqual([empowerAdjustment, exposeAdjustment]);
  });

  test("both ways of combining them", () => {
    // Strike 40 with +20% and +15%: added, 40 x 1.35 = 54. One on top of the other, 40 x 1.2 x 1.15 = 55.2.
    expect(damageOf(empoweredAndExposed(), "test-strike-40").amount).toBe(54);
    expect(damageOf(empoweredAndExposed(), "test-strike-40", rulesWith({ combineAdjustments: "multiply" })).amount).toBe(55);
  });

  test("an adjustment is given the attacker, the target, the battle and the skill", () => {
    const seen: HitToAdjust[] = [];
    const spying: DamageAdjustment = (hit) => {
      seen.push(hit);
      return 0;
    };
    const battle = duel();
    play(battle, STRIKE, "foe", { ...rules, damageAdjustments: [spying] });
    expect(seen).toHaveLength(1);
    expect(seen[0].attacker).toMatchObject({ id: "me", side: "left" });
    // It is a picture of the battle just before the hit lands.
    expect(seen[0].target).toMatchObject({ id: "foe", health: 100000 });
    expect(seen[0].battle.fighters).toEqual([seen[0].attacker, seen[0].target]);
    expect(seen[0].battle.actorId).toBe("me");
    expect(seen[0].skillId).toBe(STRIKE);
  });

  test("an adjustment that changes what it is given cannot change the battle", () => {
    const meddling: DamageAdjustment = (hit) => {
      hit.target.health = 1;
      (hit.battle as { winner: string | null }).winner = "left";
      return 0;
    };
    const { battle } = play(duel(), STRIKE, "foe", { ...rules, damageAdjustments: [meddling] });
    expect(of(battle, "foe").health).toBe(99970);
    expect(battle.winner).toBeNull();
  });

  test("a later card adds its own adjustment to the list, and reads what it needs from the creatures", () => {
    // A made-up class rule: red deals a tenth more for each matching part beyond two.
    const madeUpClassRule: DamageAdjustment = ({ attacker }) =>
      attacker.classId === "placeholder-red" ? 0.1 * Math.max(0, (attacker.matchingParts ?? 0) - 2) : 0;
    const withIt: BattleRules = { ...rules, damageAdjustments: [...rules.damageAdjustments, madeUpClassRule] };
    const pure = duel(0, { classId: "placeholder-red", matchingParts: 5 });
    expect(of(pure, "me")).toMatchObject({ classId: "placeholder-red", matchingParts: 5 });
    expect(damageOf(pure, STRIKE, withIt).amount).toBe(39);
    expect(damageOf(duel(0, { classId: "placeholder-blue", matchingParts: 5 }), STRIKE, withIt).amount).toBe(30);
    expect(damageOf(duel(), STRIKE, withIt).amount).toBe(30);
  });

  test("an adjustment can make a hit smaller", () => {
    const weaker: BattleRules = { ...rules, damageAdjustments: [() => -0.5] };
    expect(damageOf(duel(), STRIKE, weaker).amount).toBe(15);
    const none: BattleRules = { ...rules, damageAdjustments: [() => -3] };
    // A hit always does at least 1 (creatures.md 6.2).
    expect(damageOf(duel(), STRIKE, none)).toMatchObject({ amount: 1, healthLost: 1 });
  });

  test("the base formula is still one function that can be swapped", () => {
    expect(damageOf(empoweredAndExposed(), STRIKE, { ...rules, damage: () => 100 }).amount).toBe(135);
  });
});

describe("lucky hits", () => {
  /** "me" strikes again and again with one random source. Returns each hit. */
  // The full mark is small here, so "me", who is a little faster, never gets two turns in a row in these long fights.
  const turnAbout: BattleRules = { ...noSuddenDeath, turnOrder: { ...noSuddenDeath.turnOrder, fullMark: 100 } };
  function strikes(luck: number, count: number, seed: number, withRules: BattleRules = turnAbout) {
    const random = seededRandom(seed);
    let battle = duel(luck);
    const hits = [];
    for (let i = 0; i < count; i += 1) {
      const result = play(battle, STRIKE, "foe", withRules, random);
      hits.push(eventsOf(result.events, "damage")[0]);
      battle = rest(result.battle, withRules).battle;
    }
    return hits;
  }

  test("with a chance of 0, no hit is lucky", () => {
    const hits = strikes(0, 30, 3);
    expect(hits.every((hit) => !hit.lucky && hit.amount === 30)).toBe(true);
  });

  test("with a chance of 1, every hit is lucky and does one and a half times its damage", () => {
    const hits = strikes(1, 30, 3);
    expect(hits.every((hit) => hit.lucky && hit.amount === 45)).toBe(true);
  });

  test("with a fixed seed, the same hits are lucky every time", () => {
    const hits = strikes(0.5, 40, 7);
    // The stand-in formula draws nothing, so each hit draws exactly one number, for luck.
    const draws = seededRandom(7);
    const expected = Array.from({ length: 40 }, () => draws() < 0.5);
    expect(hits.map((hit) => hit.lucky)).toEqual(expected);
    expect(expected).toContain(true);
    expect(expected).toContain(false);
    expect(hits.map((hit) => hit.amount)).toEqual(expected.map((lucky) => (lucky ? 45 : 30)));
    expect(strikes(0.5, 40, 7)).toEqual(hits);
  });

  test("a creature with no Luck bonus lands one about 1 time in 10", () => {
    const lucky = strikes(0.1, 400, 11).filter((hit) => hit.lucky).length;
    expect(lucky).toBeGreaterThan(20);
    expect(lucky).toBeLessThan(60);
  });

  test("a lucky hit is applied after the adjustments", () => {
    // Strike 40, +20% and +15% added, then one and a half times: 40 x 1.35 x 1.5 = 81.
    expect(damageOf(empoweredAndExposed(1), "test-strike-40")).toMatchObject({ amount: 81, lucky: true });
  });

  test("how much a lucky hit multiplies is a setting", () => {
    expect(rules.settings.luckyHitMultiplier).toBe(1.5);
    expect(strikes(1, 1, 3, rulesWith({ luckyHitMultiplier: 2 }))[0].amount).toBe(60);
  });

  test("each hit of a Flurry is lucky or not on its own", () => {
    const random = seededRandom(5);
    const hits = eventsOf(play(duel(0.5), FLURRY, "foe", rules, random).events, "damage");
    const draws = seededRandom(5);
    expect(hits.map((hit) => hit.lucky)).toEqual([draws() < 0.5, draws() < 0.5, draws() < 0.5]);
  });

  test("a creature's Luck must be a chance from 0 to 1", () => {
    expect(() => duel(10)).toThrow("Luck from 0 to 1");
    expect(() => duel(-0.1)).toThrow("Luck from 0 to 1");
  });
});

describe("a little chance", () => {
  const withSpread = rulesWith({ damageSpread: 0.1 });

  test("it is up to 10% either way in every fight", () => {
    expect(STARTING_BATTLE_RULES.settings.damageSpread).toBe(0.1);
  });

  test("a hit moves up and down within that, evenly, and never past it", () => {
    const random = seededRandom(5);
    // 100 points of strength between equal creatures, so the amount is the percent.
    const big: BattleRules = { ...withSpread, damage: () => 100 };
    const amounts = Array.from({ length: 2000 }, () => damageOf(duel(), STRIKE, big, random).amount);
    expect(Math.min(...amounts)).toBe(90);
    expect(Math.max(...amounts)).toBe(110);
    expect(amounts.reduce((total, amount) => total + amount, 0) / amounts.length).toBeCloseTo(100, 0);
  });

  test("the same seed gives the same hit", () => {
    expect(damageOf(duel(), STRIKE, withSpread, seededRandom(9))).toEqual(damageOf(duel(), STRIKE, withSpread, seededRandom(9)));
  });

  test("Jason's worked example: 39 to 48 as Emberoth with 4 parts hits a Briaroth with a strength of 30", () => {
    // 126 Attack against 100 Defense, and 15% for the class circle.
    const hits = Array.from({ length: 2000 }, (_, seed) => {
      const battle = start(
        creature("me", "left", [STRIKE], { attack: 126, defense: 100, speed: 101 }, { classId: "emberoth" }),
        creature("foe", "right", [STRIKE], { attack: 95, defense: 100, speed: 100 }, { classId: "briaroth" }),
      );
      return damageOf(battle, STRIKE, withSpread, seededRandom(seed)).amount;
    });
    expect([Math.min(...hits), Math.max(...hits)]).toEqual([39, 48]);
  });
});

describe("a shield absorbs after everything else", () => {
  test("the adjustments and the lucky hit are worked out first, and the shield takes its part of the result", () => {
    let battle = rest(empoweredAndExposed(1)).battle;
    battle = play(battle, SHIELD).battle; // 25 percent of 100000 Health
    const smallShield = applyEffect(battle, "foe", { kind: "shield", size: 30000, turns: 2, byId: "foe", skillId: null }, rules);
    expect(of(smallShield.battle, "foe").effects.find((effect) => effect.kind === "shield")!.size).toBe(30000);
    const hit = damageOf(smallShield.battle, "test-strike-40", { ...rules, damage: () => 40000 });
    // 40000 x 1.35 x 1.5 = 81000. The shield takes 30000 of it.
    expect(hit).toMatchObject({ amount: 81000, lucky: true, absorbed: 30000, healthLost: 51000, healthLeft: 49000 });
  });
});
