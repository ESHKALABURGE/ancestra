import { describe, expect, test } from "vitest";
import { STARTING_CREATURE_STAT_SETTINGS, statsFor } from "../creature/class-and-stats";
import { seededRandom } from "../random";
import { applyEffect, playMove, PLAIN_ATTACK_ID, STARTING_BATTLE_RULES, startBattle, type Battle, type BattleCreature } from "./battle";
import { hitDamage } from "./damage";
import { normalEffects, realNumbers } from "./real-numbers";
import { rulesForWildFight } from "./region-modifier";
import { creature, effectsOn, rest, rules, testSkill } from "./test-kit";

// MADE-UP TEST CONTENT. Not real game content.
const LASH = testSkill("lash", { target: "oneEnemy", effects: [{ effect: "strike", strength: 10 }, { effect: "damageOverTime", kind: "burn", strength: 20, turns: 2 }], cost: 0 });
const FLURRY = testSkill("flurry", { target: "oneEnemy", effects: [{ effect: "flurry", strength: 30, hits: 3 }], cost: 0 });
const CHEER = testSkill("cheer", { target: "self", effects: [{ effect: "empowerExpose", kind: "empower", strength: 20, turns: 2 }], cost: 0 });
const MEND = testSkill("mend", { target: "oneAlly", effects: [{ effect: "heal", strength: 25 }], cost: 0 });
const ROCK = testSkill("rock", { target: "oneEnemy", effects: [{ effect: "strike", strength: 20 }, { effect: "shield", strength: 15, turns: 2 }], cost: 0, strongerIf: { who: "self", has: "shield", makes: "hit", byPercent: 50 } });
const PREY = testSkill("prey", { target: "oneEnemy", effects: [{ effect: "strike", strength: 20 }], cost: 0, strongerIf: { who: "target", has: "burn", makes: "hit", byPercent: 50 } });

/** Four parts of Emberoth: Attack 136.5. */
const { stats } = statsFor("emberoth", 4, STARTING_CREATURE_STAT_SETTINGS);
const SKILLS = [LASH, FLURRY, CHEER, MEND, ROCK];
const fight = (more: Partial<BattleCreature> = {}, skills = SKILLS, enemy = {}): Battle =>
  startBattle([creature("mine", "player", skills, { ...stats, speed: 200 }, more), creature("wild", "wild", [LASH], enemy)], rules, seededRandom(1));
const strengths = (effects: readonly object[]) => effects.map((effect) => ("strength" in effect ? effect.strength : null));
const now = (battle: Battle, skillId: string, of = rules) => {
  const { effects, normal, causes } = realNumbers(battle, "mine", skillId, of);
  return { now: strengths(effects), normal: strengths(normal), causes };
};
const plain = (...numbers: number[]) => ({ now: numbers, normal: numbers, causes: [] });

describe("the normal number", () => {
  test("is the strength with the creature's own Attack, and nothing is said about it", () => {
    expect(now(fight(), "lash")).toEqual(plain(14, 27));
    expect(now(fight(), PLAIN_ATTACK_ID)).toEqual(plain(14));
    expect(strengths(normalEffects(stats, LASH.effects, rules))).toEqual([14, 27]);
    // A softer creature does less than what is written on the skill.
    const { stats: soft } = statsFor("gravorn", 4, STARTING_CREATURE_STAT_SETTINGS);
    expect(strengths(normalEffects(soft, LASH.effects, rules))).toEqual([9, 18]);
  });

  test("equals the average real hit against a Defense of 100, before luck", () => {
    const real = STARTING_BATTLE_RULES;
    expect(real.settings.damageSpread).toBeGreaterThan(0);
    const battle = fight({}, SKILLS, { defense: 100 });
    const [attacker, target] = battle.fighters.map((fighter) => ({ ...fighter, stats: { ...fighter.stats, luck: 0 } }));
    const random = seededRandom(7);
    for (const [skillId, strength, hits] of [["lash", 10, 1], ["flurry", 30, 3], [PLAIN_ATTACK_ID, 10, 1]] as [string, number, number][]) {
      let total = 0;
      const times = 4000;
      for (let time = 0; time < times * hits; time += 1) total += hitDamage({ attacker, target, battle, skillId, strength: strength / hits }, real, random).amount;
      expect(Math.abs(total / times - Number(now(battle, skillId, real).normal[0]))).toBeLessThan(0.6);
    }
  });

  test("heals, shields, percents and mana are the same on every creature", () => {
    expect(now(fight(), "mend")).toEqual(plain(25));
    expect(now(fight(), "cheer")).toEqual(plain(20));
  });
});

describe("a number that something on the creature changes", () => {
  test("Empower shows up with its size and its skill, on hits and on burns, and is gone when it ends", () => {
    let battle = playMove(fight(), { skillId: "cheer" }, rules, seededRandom(2)).battle;
    expect(now(battle, "lash")).toEqual({ now: [16, 33], normal: [14, 27], causes: [{ kind: "empower", percent: 20, byId: "mine", skillId: "cheer" }] });
    // It is only on hits: healing stays, and is given no cause.
    expect(now(battle, "mend")).toEqual(plain(25));
    for (let turn = 0; turn < 12 && effectsOn(battle, "mine").length > 0; turn += 1) battle = rest(battle).battle;
    expect(effectsOn(battle, "mine")).toEqual([]);
    expect(now(battle, "lash")).toEqual(plain(14, 27));
  });

  test("a class effect says its name while it is true", () => {
    const battle = fight({ classId: "emberoth", matchingParts: 4 });
    expect(now(battle, "lash")).toEqual(plain(14, 27));
    const hurt = { ...battle, fighters: battle.fighters.map((fighter) => ({ ...fighter, health: 10 })) };
    expect(now(hurt, "lash")).toEqual({ now: [16, 33], normal: [14, 27], causes: [{ kind: "classEffect", percent: 20, effectId: "flare-up" }] });
  });

  test("a region makes it more or less, for its own class only", () => {
    const less = rulesForWildFight(rules, { classId: "emberoth", damagePercent: -10 });
    expect(now(fight({ classId: "emberoth" }), "lash", less)).toEqual({ now: [12, 25], normal: [14, 27], causes: [{ kind: "region", percent: -10 }] });
    expect(now(fight({ classId: "gravorn" }), "lash", less)).toEqual(plain(14, 27));
  });

  test("a combo that something on the creature sets off counts, with who put it there", () => {
    const battle = applyEffect(fight(), "mine", { kind: "shield", size: 5, turns: 2, byId: "mine", skillId: "rock" }, rules).battle;
    expect(now(fight(), "rock")).toEqual(plain(27, 15));
    expect(now(battle, "rock")).toEqual({ now: [41, 15], normal: [27, 15], causes: [{ kind: "combo", has: "shield", percent: 50, byId: "mine", skillId: "rock" }] });
  });

  test("two things at once are both named, and added up the way a hit adds them", () => {
    const battle = applyEffect(fight({ classId: "emberoth" }), "mine", { kind: "empower", size: 20, turns: 2, byId: "mine", skillId: "cheer" }, rules).battle;
    const { now: numbers, causes } = now(battle, "lash", rulesForWildFight(rules, { classId: "emberoth", damagePercent: 10 }));
    expect(numbers).toEqual([18, 35]);
    expect(causes.map(({ kind, percent }) => [kind, percent])).toEqual([["empower", 20], ["region", 10]]);
  });

  test("what belongs to the enemy changes nothing: Expose, a shield, a burn for a combo, its class and its Defense", () => {
    let battle = fight({ classId: "emberoth" }, [LASH, PREY], { defense: 300 });
    battle = { ...battle, fighters: battle.fighters.map((fighter) => (fighter.id === "wild" ? { ...fighter, classId: "briaroth" } : fighter)) };
    for (const kind of ["expose", "shield", "burn"] as const) battle = applyEffect(battle, "wild", { kind, size: 50, turns: 3, byId: "mine", skillId: "lash" }, rules).battle;
    expect(now(battle, "lash")).toEqual(plain(14, 27));
    expect(now(battle, "prey")).toEqual(plain(27));
  });

  test("the battle it is asked about stays as it was", () => {
    const battle = fight();
    const before = structuredClone(battle);
    realNumbers(battle, "mine", "lash", rules);
    expect(battle).toEqual(before);
  });
});
