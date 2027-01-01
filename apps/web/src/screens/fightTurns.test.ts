import { expect, test } from "vitest";
import type { BattleEvent } from "../../../../packages/game-rules/src/battle/state.ts";
import { drawnTargets, turnsIn } from "./fightTurns";

// MADE-UP TEST CONTENT.
const uses = (byId: string, targetId: string | null, skillId = "blow"): BattleEvent => ({ type: "skillUsed", byId, skillId, ex: false, targetId });
const hit = (byId: string, targetId: string, amount: number, defeated = false): BattleEvent =>
  ({ type: "damage", byId, skillId: "blow", targetId, amount, lucky: false, absorbed: 0, healthLost: amount, healthLeft: defeated ? 0 : 50, defeated }) as BattleEvent;
const burns = (targetId: string, amount: number, defeated = false): BattleEvent =>
  ({ type: "damageOverTime", byId: "a", skillId: "blow", targetId, kind: "burn", amount, absorbed: 0, healthLost: amount, healthLeft: defeated ? 0 : 40, defeated }) as BattleEvent;
const rests = (creatureId: string): BattleEvent => ({ type: "rested", creatureId, amount: 2, manaLeft: 7 });

test("a turn has who acted, with what, and what each creature it reached lost, added up over its blows", () => {
  const [turn] = turnsIn([uses("a", "x"), hit("a", "x", 10), hit("a", "x", 12), hit("a", "y", 5)]);
  expect(turn).toMatchObject({ byId: "a", kind: "skill", skillId: "blow" });
  expect(turn.reached).toEqual([
    { id: "x", amount: -22, defeated: false },
    { id: "y", amount: -5, defeated: false },
  ]);
  expect(turnsIn([uses("a", "x", "plain-attack")])[0].kind).toBe("plain");
});

test("the end of a round is a row of its own, with what everybody lost and won back in it", () => {
  const ends: BattleEvent = { type: "roundEnded", round: 1 };
  const falls = { type: "suddenDeathDamage", targetId: "y", amount: 9, healthLeft: 0, defeated: true } as BattleEvent;
  const heals = { type: "recovery", byId: "a", skillId: null, targetId: "a", amount: 5, healthLeft: 45 } as BattleEvent;
  const turns = turnsIn([uses("a", "x"), rests("x"), ends, burns("x", 14), heals, falls, rests("a")]);
  expect(turns.map(({ byId, kind, ends: end, round }) => [byId, kind, end, round])).toEqual([
    ["a", "skill", false, 1],
    ["x", "rest", false, 1],
    [null, null, true, 1],
    ["a", "rest", false, 2],
  ]);
  expect(turns[2].reached).toEqual([
    { id: "x", amount: -14, defeated: false },
    { id: "a", amount: 5, defeated: false },
    { id: "y", amount: -9, defeated: true },
  ]);
});

test("a turn belongs to the round that the server says is going on, also one that was lost", () => {
  const lost: BattleEvent = { type: "turnLost", creatureId: "y", reason: "stun" };
  const ends = (round: number): BattleEvent => ({ type: "roundEnded", round });
  expect(turnsIn([rests("a"), lost, ends(1), rests("a"), ends(2), rests("a")]).filter(({ ends: end }) => !end).map(({ kind, round }) => [kind, round])).toEqual([
    ["rest", 1],
    ["stunned", 1],
    ["rest", 2],
    ["rest", 3],
  ]);
});

test("what happens before anybody's first turn is nobody's", () => {
  const own = { type: "builtInEffect", byId: "x", effectId: "standing-stones" } as BattleEvent;
  expect(turnsIn([own, rests("a")]).map(({ byId }) => byId)).toEqual([null, "a"]);
  expect(turnsIn([])).toEqual([]);
});

test("the arrow points at the others, and at the creature itself only when it did it for itself", () => {
  expect(drawnTargets("a", [{ id: "a" }, { id: "x" }])).toEqual([{ id: "x" }]);
  expect(drawnTargets("a", [{ id: "a" }])).toEqual([{ id: "a" }]);
});
