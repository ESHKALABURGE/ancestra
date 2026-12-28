import { describe, expect, test } from "vitest";
import type { CreatureSkill } from "../../../contracts/src/index.ts";
import { seededRandom } from "../random";
import {
  costOf,
  legalMoves,
  legalTargets,
  PLAIN_ATTACK_ID,
  plainAttack,
  rarityOf,
  REST_ID,
  startBattle,
  type Battle,
} from "./battle";
import { creature, eventsOf, of, placeholderSkill, play, rest, restUntil, rules, rulesWith, start, testSkill } from "./test-kit";

// Every creature, skill and stat here is a placeholder. None of it is real content.
const STRIKE = "placeholder-red-arms-1"; // Strike 30, one enemy: common, and only attacks one enemy
const HEAL = "placeholder-red-eyes-1"; // Heal 20, one ally: common
const STRIKE_AND_EXPOSE = "placeholder-red-arms-3"; // tier 2
const FLURRY = "placeholder-red-arms-4"; // tier 3 and marked rare
const SHIELD = "placeholder-red-mantle-1"; // Shield, itself: common
const STUN = "placeholder-red-crown-1"; // Stun, one enemy: common
const SWEEP = "placeholder-blue-arms-2"; // Sweep, all enemies: tier 2
const INVISIBLE = "placeholder-blue-tail-1"; // Invisible, itself: common
const DEAR = testSkill("dear", { target: "oneEnemy", effects: [{ effect: "strike", strength: 60 }], cost: 6 });
const settings = rules.settings;

const twoOnTwo = (skills: readonly (string | CreatureSkill)[] = [STUN, HEAL, STRIKE, SHIELD, SWEEP]) =>
  start(
    creature("me", "left", skills, { speed: 23 }),
    creature("friend", "left", skills, { speed: 22 }),
    creature("foe1", "right", skills, { speed: 21 }),
    creature("foe2", "right", skills, { speed: 20 }),
  );
const duel = (mine: readonly (string | CreatureSkill)[], theirs: readonly (string | CreatureSkill)[] = [STRIKE]) =>
  start(creature("me", "left", mine, { speed: 21 }), creature("foe", "right", theirs, { speed: 20 }));
const ready = (battle: Battle) => legalMoves(battle, rules).map((move) => move.skillId);

describe("the moves a creature may play", () => {
  test("every skill it can pay for and the plain attack, each with the targets it may choose", () => {
    expect(legalMoves(twoOnTwo(), rules)).toEqual([
      { skillId: STUN, targets: ["foe1", "foe2"] },
      { skillId: HEAL, targets: ["me", "friend"] },
      { skillId: STRIKE, targets: ["foe1", "foe2"] },
      { skillId: SHIELD, targets: null },
      { skillId: SWEEP, targets: null },
      { skillId: PLAIN_ATTACK_ID, targets: ["foe1", "foe2"] },
    ]);
  });

  test("a skill it cannot pay for is left out, and playing it is refused", () => {
    // The first turn has 5 mana.
    const battle = duel([FLURRY, DEAR, STRIKE]);
    expect(ready(battle)).toEqual([FLURRY, STRIKE, PLAIN_ATTACK_ID]);
    expect(() => play(battle, "dear", "foe")).toThrow("does not have enough mana");
  });

  test("it is never empty while the battle is going: the plain attack is always there", () => {
    expect(legalMoves(duel([DEAR]), rules)).toEqual([{ skillId: PLAIN_ATTACK_ID, targets: ["foe"] }]);
  });

  test("it is empty once the battle is over", () => {
    const over = play(duel([STRIKE], [STRIKE]), STRIKE, "foe", { ...rules, damage: () => 1000 }).battle;
    expect(over.winner).toBe("left");
    expect(legalMoves(over, rules)).toEqual([]);
  });

  test("a move that is not listed is refused", () => {
    const battle = twoOnTwo();
    expect(() => play(battle, "no-such-skill")).toThrow("does not have the skill");
    expect(() => play(battle, STRIKE)).toThrow("legal target");
    expect(() => play(battle, STRIKE, "friend")).toThrow("legal target");
    expect(() => play(battle, PLAIN_ATTACK_ID, "me")).toThrow("legal target");
    expect(() => play(battle, SWEEP, "foe1")).toThrow("does not take a chosen target");
  });

  test("the targets of one skill can still be asked for, whether or not it can be paid for", () => {
    const battle = twoOnTwo([STUN, HEAL, STRIKE, SWEEP, DEAR]);
    expect(ready(battle)).not.toContain("dear");
    expect(legalTargets(battle, "dear")).toEqual(["foe1", "foe2"]);
    expect(legalTargets(battle, PLAIN_ATTACK_ID)).toEqual(["foe1", "foe2"]);
    expect(legalTargets(battle, SWEEP)).toBeNull();
    expect(() => legalTargets(battle, "no-such-skill")).toThrow("does not have the skill");
  });
});

describe("the plain attack", () => {
  test("is a small Strike on one enemy, and its strength is a setting", () => {
    expect(plainAttack(settings)).toEqual({
      id: "plain-attack",
      target: "oneEnemy",
      effects: [{ effect: "strike", strength: settings.plainAttackStrength }],
    });
    expect(settings.plainAttackStrength).toBeLessThan(25);
    const { battle, events } = play(duel([STRIKE]), PLAIN_ATTACK_ID, "foe");
    expect(events[0]).toEqual({ type: "skillUsed", byId: "me", skillId: "plain-attack", ex: false, targetId: "foe" });
    expect(of(battle, "foe").health).toBe(90);
    const stronger = play(duel([STRIKE]), PLAIN_ATTACK_ID, "foe", rulesWith({ plainAttackStrength: 20 }));
    expect(of(stronger.battle, "foe").health).toBe(80);
  });

  test("is always there, turn after turn, and it costs nothing and gives nothing", () => {
    let battle = duel([HEAL]);
    for (let turn = 0; turn < 6; turn += 1) {
      expect(ready(battle)).toContain(PLAIN_ATTACK_ID);
      const { id, mana } = of(battle, battle.actorId!);
      const next = play(battle, PLAIN_ATTACK_ID, legalTargets(battle, PLAIN_ATTACK_ID)![0]);
      expect(eventsOf(next.events, "manaGained")).toEqual([]);
      if (next.battle.actorId !== id) expect(of(next.battle, id).mana).toBe(mana);
      battle = next.battle;
    }
  });

  test("is not a gene: no skill may use its id, and it cannot be EX", () => {
    const fake = testSkill(PLAIN_ATTACK_ID, { target: "oneEnemy", effects: [{ effect: "strike", strength: 99 }] });
    expect(() => start(creature("a", "left", [fake]), creature("b", "right", [STRIKE]))).toThrow("the id of the plain attack");
    expect(() =>
      start(creature("a", "left", [STRIKE], {}, { exSkillIds: [PLAIN_ATTACK_ID] }), creature("b", "right", [STRIKE])),
    ).toThrow("does not have the EX skill");
  });
});

describe("what a skill costs (7.2)", () => {
  test.each([
    ["a skill that says what it costs", { ...placeholderSkill(STRIKE), cost: 5 }, 5],
    ["a skill that says it costs nothing", { ...placeholderSkill(FLURRY), cost: 0 }, 0],
    ["a common skill that does not say", placeholderSkill(STRIKE), 2],
    ["an uncommon skill that does not say", placeholderSkill(STRIKE_AND_EXPOSE), 4],
    ["a rare skill that does not say", { ...placeholderSkill(FLURRY), cost: undefined }, 6],
    ["a common Stun that does not say", placeholderSkill(STUN), 3],
    ["a common Invisible that does not say", placeholderSkill(INVISIBLE), 3],
  ])("%s", (_name, skill, cost) => {
    expect(costOf(skill, settings)).toBe(cost);
  });

  test("STAND-IN for #136: tier 1 is common, tier 2 uncommon, tier 3 or a rare mark is rare", () => {
    expect(rarityOf({ tier: 1, rare: false }, settings)).toBe("common");
    expect(rarityOf({ tier: 2, rare: false }, settings)).toBe("uncommon");
    expect(rarityOf({ tier: 3, rare: false }, settings)).toBe("rare");
    expect(rarityOf({ tier: 5, rare: false }, settings)).toBe("rare");
    expect(rarityOf({ tier: 1, rare: true }, settings)).toBe("rare");
  });
});

describe("mana (7.2)", () => {
  const manaOf = (battle: Battle, id: string) => of(battle, id).mana;
  const cheap = testSkill("cheap", { target: "oneEnemy", effects: [{ effect: "strike", strength: 5 }], cost: 1 });

  test("every creature starts with 3, and gains 2 when its own turn begins", () => {
    const battle = duel([STRIKE]);
    expect([manaOf(battle, "me"), manaOf(battle, "foe")]).toEqual([5, 3]);
    expect(manaOf(rest(battle).battle, "foe")).toBe(5);
  });

  test("a skill is paid for when it is used, and each creature has its own mana", () => {
    const battle = play(duel([STRIKE]), STRIKE, "foe").battle;
    expect([manaOf(battle, "me"), manaOf(battle, "foe")]).toEqual([3, 5]);
  });

  test("a bar is never fuller than 10", () => {
    let battle = duel([cheap], [cheap]);
    for (let turn = 0; turn < 12; turn += 1) battle = play(battle, PLAIN_ATTACK_ID, legalTargets(battle, PLAIN_ATTACK_ID)![0]).battle;
    expect(battle.fighters.map(({ mana }) => mana)).toEqual([10, 10]);
  });

  test("a turn lost to Stun still gives its mana", () => {
    const battle = rest(duel([STRIKE], [STUN])).battle;
    expect(manaOf(battle, "me")).toBe(5);
    const stunned = play(battle, STUN, "me"); // foe stuns me, and my next turn is lost
    expect(eventsOf(stunned.events, "turnLost")).toEqual([{ type: "turnLost", creatureId: "me", reason: "stun" }]);
    expect(manaOf(stunned.battle, "me")).toBe(7);
  });

  test("a creature may gain more on each turn when the battle says so", () => {
    const battle = start(creature("me", "left", [STRIKE], { speed: 21 }, { manaGain: 3 }), creature("foe", "right", [STRIKE], { speed: 20 }));
    expect(manaOf(battle, "me")).toBe(6);
    expect(() => start(creature("me", "left", [STRIKE], {}, { manaGain: -1 }), creature("foe", "right", [STRIKE]))).toThrow("mana gain");
  });

  test("the start, the gain, and what Rest gives are settings", () => {
    const more = rulesWith({ mana: { ...settings.mana, start: 0, eachTurn: 1, rest: 5 } });
    const battle = startBattle([creature("me", "left", [STRIKE], { speed: 21 }), creature("foe", "right", [STRIKE])], more, seededRandom(1));
    expect(manaOf(battle, "me")).toBe(1);
    expect(manaOf(play(battle, REST_ID, undefined, more).battle, "me")).toBe(6);
  });
});

describe("Rest (7.2)", () => {
  test("ends the turn and gives 2 extra mana", () => {
    const { battle, events } = play(duel([STRIKE]), REST_ID);
    expect(events[0]).toEqual({ type: "rested", creatureId: "me", amount: 2, manaLeft: 7 });
    expect(of(battle, "me").mana).toBe(7);
    expect(battle.actorId).toBe("foe");
    expect(battle.movesPlayed).toBe(1);
  });

  test("is allowed on a full bar, and gives nothing", () => {
    const full = rulesWith({ mana: { ...settings.mana, start: 10 } });
    const battle = startBattle([creature("me", "left", [STRIKE], { speed: 21 }), creature("foe", "right", [STRIKE])], full, seededRandom(1));
    expect(play(battle, REST_ID).events[0]).toEqual({ type: "rested", creatureId: "me", amount: 0, manaLeft: 10 });
  });

  test("takes no target, and no skill may use its id", () => {
    expect(() => play(duel([STRIKE]), REST_ID, "foe")).toThrow();
    const fake = testSkill(REST_ID, { target: "self", effects: [{ effect: "heal", strength: 5 }] });
    expect(() => start(creature("a", "left", [fake]), creature("b", "right", [STRIKE]))).toThrow();
  });
});

describe("the effect Mana (7.1)", () => {
  const giving = (target: "self" | "oneAlly" | "allAllies" | "oneEnemy", strength: number, cost: number) =>
    testSkill("give", { target, effects: target === "oneEnemy" ? [{ effect: "strike", strength: 5 }, { effect: "mana", strength }] : [{ effect: "mana", strength }], cost });
  const three = (skill: ReturnType<typeof giving>) =>
    start(
      creature("me", "left", [skill], { speed: 23 }),
      creature("friend1", "left", [STRIKE], { speed: 19 }),
      creature("friend2", "left", [STRIKE], { speed: 18 }),
      creature("foe", "right", [STRIKE], { speed: 20 }),
    );
  const bars = (battle: Battle) => ["me", "friend1", "friend2", "foe"].map((id) => of(battle, id).mana);

  test("on itself or on an attack it goes to the creature using the skill, after the cost", () => {
    expect(bars(play(three(giving("self", 1, 0)), "give").battle)).toEqual([6, 3, 3, 5]);
    expect(bars(play(three(giving("oneEnemy", 1, 3)), "give", "foe").battle)).toEqual([3, 3, 3, 5]);
  });

  test("on one friend it goes to that friend", () => {
    const { battle, events } = play(three(giving("oneAlly", 3, 2)), "give", "friend2");
    expect(bars(battle)).toEqual([3, 3, 6, 5]);
    expect(eventsOf(events, "manaGained")).toEqual([
      { type: "manaGained", byId: "me", skillId: "give", targetId: "friend2", amount: 3, manaLeft: 6 },
    ]);
  });

  test("on the whole team it goes to the teammates, and never back to the creature that paid", () => {
    expect(bars(play(three(giving("allAllies", 2, 4)), "give").battle)).toEqual([1, 5, 5, 5]);
  });

  test("a full bar takes no more, and the event says so", () => {
    const full = rulesWith({ mana: { ...settings.mana, start: 10 } });
    const battle = startBattle([creature("me", "left", [giving("oneAlly", 3, 0)], { speed: 23 }), creature("foe", "right", [STRIKE])], full, seededRandom(1));
    const { battle: after, events } = play(battle, "give", "me");
    expect(of(after, "me").mana).toBe(10);
    expect(eventsOf(events, "effectDidNothing")).toMatchObject([{ effect: "mana", reason: "fullMana" }]);
  });
});

describe("EX versions", () => {
  const exStrike = (exSkillIds: string[]) =>
    start(creature("me", "left", [STRIKE, HEAL], { speed: 21 }, { exSkillIds }), creature("foe", "right", [STRIKE], { speed: 20 }));

  test("an EX skill uses its EX effects in place of its normal ones", () => {
    // The placeholder EX version of Strike 30 is Strike 36.
    const normal = play(exStrike([]), STRIKE, "foe");
    expect(normal.events[0]).toMatchObject({ type: "skillUsed", ex: false });
    expect(eventsOf(normal.events, "damage")[0].amount).toBe(30);
    const ex = play(exStrike([STRIKE]), STRIKE, "foe");
    expect(ex.events[0]).toMatchObject({ type: "skillUsed", skillId: STRIKE, ex: true });
    expect(eventsOf(ex.events, "damage")[0].amount).toBe(36);
  });

  test("only the skills named are EX", () => {
    let battle = rest(exStrike([HEAL])).battle;
    battle = play(battle, STRIKE, "me").battle;
    expect(eventsOf(play(battle, STRIKE, "foe").events, "damage")[0].amount).toBe(30);
    // The placeholder EX version of Heal 20 is Heal 24.
    expect(eventsOf(play(battle, HEAL, "me").events, "heal")[0].amount).toBe(24);
  });

  test("an EX version can add a second effect", () => {
    const burning = testSkill("test-burning-strike", {
      target: "oneEnemy",
      effects: [{ effect: "strike", strength: 30 }],
      exEffects: [
        { effect: "strike", strength: 30 },
        { effect: "damageOverTime", strength: 5, turns: 2 },
      ],
    });
    const battle = start(
      creature("me", "left", [burning], { speed: 21 }, { exSkillIds: ["test-burning-strike"] }),
      creature("foe", "right", [STRIKE], { speed: 20 }),
    );
    const { events } = play(battle, "test-burning-strike", "foe");
    expect(events.map((event) => event.type)).toEqual(["skillUsed", "damage", "effectApplied", "damageOverTime"]);
  });

  test("nothing else changes: an EX skill costs as much as the normal one", () => {
    expect(of(play(exStrike([HEAL]), HEAL, "me").battle, "me").mana).toBe(of(play(exStrike([]), HEAL, "me").battle, "me").mana);
  });

  test("a creature cannot have an EX skill it does not have", () => {
    expect(() =>
      startBattle(
        [creature("a", "left", [STRIKE], {}, { exSkillIds: [HEAL] }), creature("b", "right", [STRIKE])],
        rules,
        seededRandom(1),
      ),
    ).toThrow("does not have the EX skill");
  });
});
