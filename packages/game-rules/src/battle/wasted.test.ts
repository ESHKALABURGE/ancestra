import { describe, expect, test } from "vitest";
import { applyEffect, legalMoves, PLAIN_ATTACK_ID, type Battle, type NewEffect } from "./battle";
import { creature, eventsOf, of, play, rules, start, testSkill } from "./test-kit";
import { wastedBy } from "./wasted";

// Every creature, skill and stat here is a placeholder. None of it is real content.
const slow = testSkill("test-slow", { target: "oneEnemy", effects: [{ effect: "speed", direction: "down", strength: 10, turns: 4 }] });
const hitAndSlow = testSkill("test-hit-and-slow", { target: "oneEnemy", effects: [{ effect: "strike", strength: 10 }, { effect: "speed", direction: "down", strength: 10, turns: 4 }] });
const slowAll = testSkill("test-slow-all", { target: "allEnemies", effects: [{ effect: "speed", direction: "down", strength: 10, turns: 4 }] });
const hitAndHeal = testSkill("test-hit-and-heal", { target: "oneEnemy", effects: [{ effect: "strike", strength: 10 }, { effect: "heal", strength: 10 }] });
const stun = testSkill("test-stun", { target: "oneEnemy", effects: [{ effect: "stun" }] });
const cleanse = testSkill("test-cleanse", { target: "self", effects: [{ effect: "cleanse" }] });

const fight = (...skills: ReturnType<typeof testSkill>[]) =>
  start(creature("me", "left", skills, { speed: 22 }), creature("one", "right", [slow], { speed: 21 }), creature("two", "right", [slow], { speed: 20 }));
const put = (battle: Battle, targetId: string, kind: NewEffect["kind"], size: number, turns: number | null) => applyEffect(battle, targetId, { kind, size, turns, byId: "me", skillId: null }, rules).battle;
const wasted = (battle: Battle, skillId: string) => wastedBy(battle, legalMoves(battle, rules).find((move) => move.skillId === skillId)!, rules);

describe("what a move would waste", () => {
  test("nothing, while all of it works, and never for the plain attack", () => {
    const battle = fight(slow);
    expect(wasted(battle, slow.id)).toEqual([]);
    expect(wasted(battle, PLAIN_ATTACK_ID)).toEqual([]);
  });

  test("a weaker slow is wasted on the one that has a stronger one, and on nobody else", () => {
    const battle = put(fight(slow), "one", "speedDown", 20, 1);
    expect(wasted(battle, slow.id)).toEqual([{ aimedAt: "one", whole: true, effects: [{ onId: "one", effect: "speed", reason: "strongerAlreadyThere" }] }]);
  });

  test("one just as strong is not wasted: it restarts the timer", () => {
    expect(wasted(put(fight(slow), "one", "speedDown", 10, 1), slow.id)).toEqual([]);
  });

  test("when the hit still lands, only a part is wasted", () => {
    const battle = put(fight(hitAndSlow), "one", "speedDown", 20, 1);
    expect(wasted(battle, hitAndSlow.id)).toMatchObject([{ aimedAt: "one", whole: false, effects: [{ effect: "speed" }] }]);
  });

  test("a skill on everybody is wasted whole only when it does nothing on any of them", () => {
    const first = put(fight(slowAll), "one", "speedDown", 20, 2);
    expect(wasted(first, slowAll.id)).toMatchObject([{ aimedAt: null, whole: false, effects: [{ onId: "one" }] }]);
    expect(wasted(put(first, "two", "speedDown", 20, 2), slowAll.id)).toMatchObject([{ aimedAt: null, whole: true, effects: [{ onId: "one" }, { onId: "two" }] }]);
  });

  test("a heal at full Health, a second stun and a cleanse of nothing are wasted too", () => {
    const battle = put(fight(hitAndHeal, stun, cleanse), "one", "stun", 0, null);
    expect(wasted(battle, hitAndHeal.id)).toMatchObject([{ aimedAt: "one", effects: [{ onId: "me", effect: "heal", reason: "fullHealth" }] }, { aimedAt: "two" }]);
    expect(wasted(battle, stun.id)).toMatchObject([{ aimedAt: "one", whole: true, effects: [{ reason: "cannotBeStunnedYet" }] }]);
    expect(wasted(battle, cleanse.id)).toMatchObject([{ aimedAt: null, whole: true, effects: [{ onId: "me", reason: "nothingToRemove" }] }]);
  });

  test("what is left out because the hit defeats the creature is not a waste", () => {
    const battle = fight(hitAndSlow);
    const nearly: Battle = { ...battle, fighters: battle.fighters.map((one) => (one.id === "one" ? { ...one, health: 1 } : one)) };
    expect(wasted(nearly, hitAndSlow.id)).toEqual([]);
  });

  test("it says what then really happens, and asking changes nothing", () => {
    const battle = put(fight(slow), "one", "speedDown", 20, 1);
    const before = structuredClone(battle);
    const [{ effects }] = wasted(battle, slow.id);
    expect(battle).toEqual(before);
    const { battle: after, events } = play(battle, slow.id, "one");
    expect(eventsOf(events, "effectDidNothing")).toMatchObject(effects.map(({ onId, effect, reason }) => ({ targetId: onId, effect, reason })));
    expect(of(after, "one").effects).toMatchObject([{ kind: "speedDown", size: 20 }]);
  });
});
