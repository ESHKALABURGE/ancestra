import { describe, expect, test } from "vitest";
import { seededRandom } from "../random";
import {
  legalMoves,
  legalTargets,
  PLAIN_ATTACK_ID,
  plainAttack,
  rarityOf,
  startBattle,
  waitFor,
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
const settings = rules.settings;

const twoOnTwo = (skills: readonly string[] = [STUN, HEAL, STRIKE, SHIELD, SWEEP]) =>
  start(
    creature("me", "left", skills, { speed: 23 }),
    creature("friend", "left", skills, { speed: 22 }),
    creature("foe1", "right", skills, { speed: 21 }),
    creature("foe2", "right", skills, { speed: 20 }),
  );
const duel = (mine: readonly string[], theirs: readonly string[] = [STRIKE]) =>
  start(creature("me", "left", mine, { speed: 21 }), creature("foe", "right", theirs, { speed: 20 }));
const ready = (battle: Battle) => legalMoves(battle, rules).map((move) => move.skillId);

describe("the moves a creature may play", () => {
  test("every ready skill and the plain attack, each with the targets it may choose", () => {
    expect(legalMoves(twoOnTwo(), rules)).toEqual([
      { skillId: STUN, targets: ["foe1", "foe2"] },
      { skillId: HEAL, targets: ["me", "friend"] },
      { skillId: STRIKE, targets: ["foe1", "foe2"] },
      { skillId: SHIELD, targets: null },
      { skillId: SWEEP, targets: null },
      { skillId: PLAIN_ATTACK_ID, targets: ["foe1", "foe2"] },
    ]);
  });

  test("every skill is ready when a battle starts", () => {
    const battle = twoOnTwo();
    expect(battle.fighters.every((fighter) => Object.keys(fighter.waits).length === 0)).toBe(true);
  });

  test("a skill that is waiting is left out, and playing it is refused", () => {
    let battle = play(duel([HEAL, STRIKE]), HEAL, "me").battle;
    battle = rest(battle).battle;
    expect(ready(battle)).toEqual([STRIKE, PLAIN_ATTACK_ID]);
    expect(() => play(battle, HEAL, "me")).toThrow("is not ready yet");
  });

  test("it is never empty while the battle is going: the plain attack is always there", () => {
    let battle = play(duel([HEAL]), HEAL, "me").battle;
    battle = rest(battle).battle;
    expect(legalMoves(battle, rules)).toEqual([{ skillId: PLAIN_ATTACK_ID, targets: ["foe"] }]);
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

  test("the targets of one skill can still be asked for, whether or not it is ready", () => {
    let battle = play(twoOnTwo(), HEAL, "me").battle;
    battle = restUntil(battle, "me").battle;
    expect(ready(battle)).not.toContain(HEAL);
    expect(legalTargets(battle, HEAL)).toEqual(["me", "friend"]);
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
    expect(of(battle, "foe").health).toBe(85);
    const stronger = play(duel([STRIKE]), PLAIN_ATTACK_ID, "foe", rulesWith({ plainAttackStrength: 20 }));
    expect(of(stronger.battle, "foe").health).toBe(80);
  });

  test("is always ready, turn after turn", () => {
    let battle = duel([HEAL]);
    for (let turn = 0; turn < 6; turn += 1) {
      expect(ready(battle)).toContain(PLAIN_ATTACK_ID);
      battle = play(battle, PLAIN_ATTACK_ID, legalTargets(battle, PLAIN_ATTACK_ID)![0]).battle;
    }
    expect(battle.fighters.every((fighter) => fighter.waits[PLAIN_ATTACK_ID] === undefined)).toBe(true);
  });

  test("is not a gene: no skill may use its id, and it cannot be EX", () => {
    const fake = testSkill(PLAIN_ATTACK_ID, { target: "oneEnemy", effects: [{ effect: "strike", strength: 99 }] });
    expect(() => start(creature("a", "left", [fake]), creature("b", "right", [STRIKE]))).toThrow("the id of the plain attack");
    expect(() =>
      start(creature("a", "left", [STRIKE], {}, { exSkillIds: [PLAIN_ATTACK_ID] }), creature("b", "right", [STRIKE])),
    ).toThrow("does not have the EX skill");
  });
});

describe("waiting times (Jason's table, #24)", () => {
  const common = (target: "oneEnemy" | "allEnemies" | "oneAlly" | "allAllies" | "self", ...names: string[]) =>
    testSkill("test", {
      target,
      effects: names.map((name) =>
        name === "flurry" ? { effect: "flurry", strength: 10, hits: 2 } : ({ effect: name, strength: 10, turns: 2 } as never),
      ) as never,
    });

  test.each([
    ["a common skill that only attacks one enemy", placeholderSkill(STRIKE), 0],
    ["a common Flurry on one enemy", common("oneEnemy", "flurry"), 0],
    ["a common skill that attacks all enemies", common("allEnemies", "sweep"), 1],
    ["a common skill that attacks one enemy and does something else too", common("oneEnemy", "strike", "damageOverTime"), 1],
    ["any other common skill", placeholderSkill(HEAL), 1],
    ["an uncommon skill", placeholderSkill(STRIKE_AND_EXPOSE), 2],
    ["a rare skill", placeholderSkill(FLURRY), 4],
    ["a skill with Stun", placeholderSkill(STUN), 5],
    ["a rare skill with Stun", { ...placeholderSkill(STUN), tier: 3, rare: true }, 5],
    ["a Cleanse on the whole team", common("allAllies", "cleanse"), 5],
    ["a Cleanse on one ally", placeholderSkill("placeholder-green-eyes-1"), 1],
    ["a skill with Invisible", placeholderSkill(INVISIBLE), 2],
    ["an uncommon skill with Invisible", placeholderSkill("placeholder-green-tail-2"), 2],
    ["a rare skill with Invisible", { ...placeholderSkill(INVISIBLE), rare: true }, 4],
  ])("%s", (_name, skill, wait) => {
    expect(waitFor(skill, settings)).toBe(wait);
  });

  test("the waits are settings, and the longest one that fits counts", () => {
    const longer = rulesWith({ waits: { ...settings.waits, rare: 7, invisible: 4, invisibleOnRare: 6 } }).settings;
    expect(waitFor(placeholderSkill(FLURRY), longer)).toBe(7);
    expect(waitFor(placeholderSkill(INVISIBLE), longer)).toBe(4);
    expect(waitFor({ ...placeholderSkill(INVISIBLE), rare: true }, longer)).toBe(7);
  });

  test("STAND-IN for #136: tier 1 is common, tier 2 uncommon, tier 3 or a rare mark is rare", () => {
    expect(rarityOf({ tier: 1, rare: false }, settings)).toBe("common");
    expect(rarityOf({ tier: 2, rare: false }, settings)).toBe("uncommon");
    expect(rarityOf({ tier: 3, rare: false }, settings)).toBe("rare");
    expect(rarityOf({ tier: 5, rare: false }, settings)).toBe("rare");
    expect(rarityOf({ tier: 1, rare: true }, settings)).toBe("rare");
  });

  test("a skill with no wait can be used every turn", () => {
    let battle = duel([STRIKE], [STRIKE]);
    for (let turn = 0; turn < 4; turn += 1) {
      expect(ready(battle)).toContain(STRIKE);
      battle = play(battle, STRIKE, legalTargets(battle, STRIKE)![0]).battle;
    }
  });

  /** For each of "me"'s turns after it uses the skill, whether the skill is ready. */
  function readyOnEachTurnAfter(skillId: string, targetId: string | undefined, turns: number): boolean[] {
    let battle = play(duel([skillId, STRIKE]), skillId, targetId).battle;
    const readyOnTurn: boolean[] = [];
    for (let turn = 0; turn < turns; turn += 1) {
      battle = restUntil(battle, "me").battle;
      readyOnTurn.push(ready(battle).includes(skillId));
      battle = rest(battle).battle;
    }
    return readyOnTurn;
  }

  test("a wait of 1 keeps the skill out of the creature's next turn, and it is ready on the one after", () => {
    expect(readyOnEachTurnAfter(HEAL, "me", 3)).toEqual([false, true, true]);
  });

  test("a wait counts the creature's own turns", () => {
    expect(readyOnEachTurnAfter(STRIKE_AND_EXPOSE, "foe", 4)).toEqual([false, false, true, true]);
    expect(readyOnEachTurnAfter(FLURRY, "foe", 5)).toEqual([false, false, false, false, true]);
    expect(readyOnEachTurnAfter(STUN, "foe", 6)).toEqual([false, false, false, false, false, true]);
  });

  test("the number of turns left is kept on the creature, for the screen", () => {
    const battle = play(duel([FLURRY, STRIKE]), FLURRY, "foe").battle;
    expect(of(battle, "me").waits).toEqual({ [FLURRY]: 4 });
    expect(of(restUntil(rest(battle).battle, "foe").battle, "me").waits).toEqual({ [FLURRY]: 3 });
  });

  test("a turn lost to Stun counts towards a wait", () => {
    let battle = play(duel([HEAL, STRIKE], [STUN]), HEAL, "me").battle; // me: Heal now waits one turn
    const stunned = play(battle, STUN, "me"); // foe stuns me, and my next turn is lost
    expect(eventsOf(stunned.events, "turnLost")).toEqual([{ type: "turnLost", creatureId: "me", reason: "stun" }]);
    battle = restUntil(stunned.battle, "me").battle;
    expect(ready(battle)).toContain(HEAL);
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

  test("nothing else changes: an EX skill waits as long as the normal one", () => {
    const battle = play(exStrike([HEAL]), HEAL, "me").battle;
    expect(of(battle, "me").waits).toEqual({ [HEAL]: 1 });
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
