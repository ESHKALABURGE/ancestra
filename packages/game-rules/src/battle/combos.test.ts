import { describe, expect, test } from "vitest";
import type { CreatureSkill, StrongerIf } from "../../../contracts/src/index.ts";
import { applyEffect, type Battle, type EffectKind } from "./battle";
import { creature, eventsOf, frozen, of, play, rules, start, testSkill } from "./test-kit";

// Combos (docs/design/battle.md 7.2 and 7.3). Every creature and skill here is made up.
// Attack equals Defense, so a hit of strength 20 does 20.

const combo = (who: StrongerIf["who"], has: StrongerIf["has"], makes: StrongerIf["makes"], byPercent = 50): StrongerIf => ({ who, has, makes, byPercent });

/** "me" moves first with the one skill given. "pal" is on its side, "foe" and "foe2" are against it. */
function scene(skill: CreatureSkill, ex = false): Battle {
  const battle = start(
    creature("me", "left", [skill], { speed: 23 }, ex ? { exSkillIds: [skill.id] } : {}),
    creature("pal", "left", [skill], { speed: 22 }),
    creature("foe", "right", [skill], { speed: 21 }),
    creature("foe2", "right", [skill], { speed: 20 }),
  );
  // Everyone is hurt, so a heal has room.
  return { ...battle, fighters: battle.fighters.map((fighter) => ({ ...fighter, health: 50 })) };
}
const put = (battle: Battle, id: string, kind: EffectKind, size = 0): Battle =>
  applyEffect(battle, id, { kind, size, turns: 3, byId: id, skillId: null }, rules).battle;

const damage = (battle: Battle, targetId?: string) =>
  Object.fromEntries(eventsOf(play(battle, "it", targetId).events, "damage").map((event) => [event.targetId, event.amount]));
const heals = (battle: Battle, targetId?: string) =>
  Object.fromEntries(eventsOf(play(battle, "it", targetId).events, "heal").map((event) => [event.targetId, event.amount]));
const landed = (battle: Battle, targetId?: string) =>
  eventsOf(play(battle, "it", targetId).events, "effectApplied").map((event) => [event.targetId, event.effect, event.size]);

describe("who a combo looks at", () => {
  const strike = (strongerIf: StrongerIf) => testSkill("it", { target: "oneEnemy", effects: [{ effect: "strike", strength: 20 }], strongerIf });

  test("one enemy: the hit is stronger only when that enemy has the effect", () => {
    const battle = scene(strike(combo("target", "burn", "hit")));
    expect(damage(battle, "foe")).toEqual({ foe: 20 });
    const burning = put(battle, "foe", "burn", 1);
    expect(damage(burning, "foe")).toEqual({ foe: 30 });
    expect(damage(burning, "foe2")).toEqual({ foe2: 20 });
    // Poison is not burn, and neither is damage over time with no label.
    expect(damage(put(battle, "foe", "poison", 1), "foe")).toEqual({ foe: 20 });
    expect(damage(put(battle, "foe", "damageOverTime", 1), "foe")).toEqual({ foe: 20 });
  });

  test("the user: the effect must be on the user, and the percent is the skill's own", () => {
    const battle = scene(strike(combo("self", "speedUp", "hit", 100)));
    expect(damage(put(battle, "foe", "speedUp", 10), "foe")).toEqual({ foe: 20 });
    expect(damage(put(battle, "me", "speedUp", 10), "foe")).toEqual({ foe: 40 });
  });

  test("every enemy: each one is judged by itself", () => {
    const sweep = testSkill("it", { target: "allEnemies", effects: [{ effect: "sweep", strength: 20 }], strongerIf: combo("target", "poison", "hit") });
    expect(damage(put(scene(sweep), "foe2", "poison", 1))).toEqual({ foe: 20, foe2: 30 });
  });

  test("the whole team: each friend is judged by itself, for a heal at once and one each turn", () => {
    const wave = testSkill("it", {
      target: "allAllies",
      effects: [{ effect: "heal", strength: 10 }, { effect: "recovery", strength: 30, turns: 3 }],
      strongerIf: combo("target", "recovery", "heal"),
    });
    const battle = put(scene(wave), "pal", "recovery", 1);
    expect(heals(battle)).toEqual({ me: 10, pal: 15 });
    expect(of(play(battle, "it").battle, "me").effects).toMatchObject([{ kind: "recovery", size: 10 }]);
    expect(of(play(battle, "it").battle, "pal").effects).toMatchObject([{ kind: "recovery", size: 15 }]);
  });

  test("one friend, and the user itself", () => {
    const strongerIf = combo("target", "recovery", "heal");
    const one = scene(testSkill("it", { target: "oneAlly", effects: [{ effect: "heal", strength: 10 }], strongerIf }));
    expect(heals(put(one, "pal", "recovery", 1), "pal")).toEqual({ pal: 15 });
    expect(heals(put(one, "me", "recovery", 1), "pal")).toEqual({ pal: 10 });
    const own = scene(testSkill("it", { target: "self", effects: [{ effect: "shield", strength: 10, turns: 2 }], strongerIf: combo("self", "recovery", "shield") }));
    expect(landed(own)).toEqual([["me", "shield", 10]]);
    expect(landed(put(own, "me", "recovery", 1))).toEqual([["me", "shield", 15]]);
  });

  test("a heal or a shield on the user looks at the enemy that was chosen", () => {
    const drain = testSkill("it", {
      target: "oneEnemy",
      effects: [{ effect: "strike", strength: 20 }, { effect: "heal", strength: 10 }],
      strongerIf: combo("target", "poison", "heal"),
    });
    const battle = scene(drain);
    const poisoned = put(battle, "foe", "poison", 1);
    expect(heals(poisoned, "foe")).toEqual({ me: 15 });
    expect(damage(poisoned, "foe")).toEqual({ foe: 20 });
    expect(heals(poisoned, "foe2")).toEqual({ me: 10 });
    expect(heals(put(battle, "me", "poison", 1), "foe")).toEqual({ me: 10 });
  });
});

describe("what a combo changes", () => {
  const burnAndHit = (order: "burnFirst" | "hitFirst") => {
    const burn = { effect: "damageOverTime", strength: 30, turns: 3, kind: "burn" } as const;
    const hit = { effect: "strike", strength: 20 } as const;
    return testSkill("it", { target: "oneEnemy", effects: order === "burnFirst" ? [burn, hit] : [hit, burn], strongerIf: combo("target", "burn", "hit") });
  };

  test("a skill never sets off its own combo, whatever the order of its effects", () => {
    for (const order of ["burnFirst", "hitFirst"] as const) {
      expect(damage(scene(burnAndHit(order)), "foe")).toEqual({ foe: 20 });
    }
  });

  test("only the named part is stronger: the burn on the same skill is not", () => {
    const { battle, events } = play(put(scene(burnAndHit("hitFirst")), "foe", "burn", 1), "it", "foe");
    expect(eventsOf(events, "damage")).toMatchObject([{ targetId: "foe", amount: 30 }]);
    expect(of(battle, "foe").effects).toMatchObject([{ kind: "burn", size: 10 }]);
  });

  test("it is added up with the other changes to a hit, and applied once (7.8)", () => {
    const strike = testSkill("it", { target: "oneEnemy", effects: [{ effect: "strike", strength: 20 }], strongerIf: combo("target", "burn", "hit") });
    expect(damage(put(put(scene(strike), "foe", "burn", 1), "me", "empower", 20), "foe")).toEqual({ foe: 34 });
  });

  test("every hit of a Flurry is stronger", () => {
    const flurry = testSkill("it", { target: "oneEnemy", effects: [{ effect: "flurry", strength: 20, hits: 2 }], strongerIf: combo("target", "burn", "hit") });
    const { events } = play(put(scene(flurry), "foe", "burn", 1), "it", "foe");
    expect(eventsOf(events, "damage").map((event) => event.amount)).toEqual([15, 15]);
  });

  test("it is the same for the EX version", () => {
    const skill = testSkill("it", {
      target: "oneEnemy",
      effects: [{ effect: "strike", strength: 20 }],
      exEffects: [{ effect: "strike", strength: 24 }],
      strongerIf: combo("target", "burn", "hit"),
    });
    expect(damage(scene(skill, true), "foe")).toEqual({ foe: 24 });
    expect(damage(put(scene(skill, true), "foe", "burn", 1), "foe")).toEqual({ foe: 36 });
  });

  test("an effect a class starts the battle with counts", () => {
    const strike = testSkill("it", { target: "oneEnemy", effects: [{ effect: "strike", strength: 20 }], strongerIf: combo("self", "speedUp", "hit") });
    const plain = start(creature("me", "left", [strike], { speed: 23 }), creature("foe", "right", [strike]));
    const zephyrn = start(creature("me", "left", [strike], { speed: 23 }, { classId: "zephyrn", matchingParts: 5 }), creature("foe", "right", [strike]));
    expect(damage(plain, "foe")).toEqual({ foe: 20 });
    expect(damage(zephyrn, "foe")).toEqual({ foe: 30 });
  });

  test("the battle passed in is not changed", () => {
    const battle = frozen(put(scene(burnAndHit("hitFirst")), "foe", "burn", 1));
    expect(() => play(battle, "it", "foe")).not.toThrow();
  });
});
