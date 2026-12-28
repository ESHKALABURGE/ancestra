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
  const [turn] = turnsIn([uses("a", "x"), hit("a", "x", 10), hit("a", "x", 12), hit("a", "y", 5)], ["a", "x", "y"]);
  expect(turn).toMatchObject({ byId: "a", kind: "skill", skillId: "blow" });
  expect(turn.reached).toEqual([
    { id: "x", amount: -22, defeated: false },
    { id: "y", amount: -5, defeated: false },
  ]);
  expect(turnsIn([uses("a", "x", "plain-attack")], ["a", "x"])[0].kind).toBe("plain");
});

test("a burn at the start belongs to the turn of the creature that burns, also when it beats it", () => {
  const turns = turnsIn([uses("a", "x"), burns("x", 14), rests("x"), uses("a", "x"), burns("x", 14, true), uses("a", "y")], ["a", "x", "y"]);
  expect(turns.map(({ byId, kind, lostAtStart }) => [byId, kind, lostAtStart])).toEqual([
    ["a", "skill", 0],
    ["x", "rest", 14],
    ["a", "skill", 0],
    ["x", "fell", 14],
    ["a", "skill", 0],
  ]);
  // The one whose turn has begun and who still has to choose has done nothing yet.
  expect(turnsIn([burns("x", 14)], ["a", "x"])[0].kind).toBeNull();
});

test("a round is over once everybody who still stands has had a turn", () => {
  const rounds = (events: BattleEvent[]) => turnsIn(events, ["a", "x", "y"]).map(({ round }) => round);
  expect(rounds([rests("a"), rests("x"), rests("a"), rests("y"), rests("a")])).toEqual([1, 1, 1, 1, 2]);
  // Nobody waits for one that is beaten.
  expect(rounds([rests("x"), uses("a", "y"), hit("a", "y", 60, true), rests("x")])).toEqual([1, 1, 2]);
  const lost: BattleEvent = { type: "turnLost", creatureId: "y", reason: "stun" };
  expect(turnsIn([rests("a"), rests("x"), lost, rests("a")], ["a", "x", "y"]).map(({ kind, round }) => [kind, round])).toEqual([["rest", 1], ["rest", 1], ["stunned", 1], ["rest", 2]]);
});

test("what happens before anybody's first turn is nobody's", () => {
  const own = { type: "builtInEffect", byId: "x", effectId: "standing-stones" } as BattleEvent;
  expect(turnsIn([own, rests("a")], ["a", "x"]).map(({ byId }) => byId)).toEqual([null, "a"]);
  expect(turnsIn([], ["a", "x"])).toEqual([]);
});

test("the arrow points at the others, and at the creature itself only when it did it for itself", () => {
  expect(drawnTargets("a", [{ id: "a" }, { id: "x" }])).toEqual([{ id: "x" }]);
  expect(drawnTargets("a", [{ id: "a" }])).toEqual([{ id: "a" }]);
});
