import { expect, test } from "vitest";
import type { BattleEffectType } from "../ui-kit";
import { actOf, moveKind, stanceOf, type Mover, type PlayedMove } from "./fightMoves";

const mover = (id: string, side: Mover["side"], more: Partial<Mover> = {}): Mover => ({ id, side, health: 50, fullHealth: 50, defeated: false, effects: [], ...more });
const CREATURES = [mover("a", "player"), mover("b", "player"), mover("x", "wild"), mover("y", "wild")];
const [A, B, X, Y] = CREATURES;
const fx = (effectType: BattleEffectType, targetIds: string[], hits: Record<string, number> = {}, more: Partial<PlayedMove> = {}): PlayedMove => ({
  key: 4,
  attackerId: "a",
  targetIds,
  partSlot: "tail",
  effectType,
  shake: "medium",
  impactMs: 700,
  popups: Object.fromEntries(Object.entries(hits).map(([id, times]) => [id, Array.from({ length: times }, () => ({ tone: "damage" }))])),
  ...more,
});

test("the kind of a move comes from what it does and to whom, not from its name", () => {
  expect(moveKind(fx("strike", ["x"], { x: 1 }), CREATURES)).toBe("strike");
  expect(moveKind(fx("strike", ["x", "y"], { x: 1, y: 1 }), CREATURES)).toBe("sweep");
  expect(moveKind(fx("flurry", ["x"], { x: 3 }), CREATURES)).toBe("flurry");
  // A burn that starts with a hit is a blow. One that only creeps in is not.
  expect(moveKind(fx("dot", ["x"], { x: 1 }), CREATURES)).toBe("strike");
  expect(moveKind(fx("dot", ["x"]), CREATURES)).toBe("hex");
  expect(moveKind(fx("speed", ["x"]), CREATURES)).toBe("hex");
  expect(moveKind(fx("speed", ["a", "b"]), CREATURES)).toBe("rouse");
  expect(moveKind(fx("shield", ["b"]), CREATURES)).toBe("guard");
  expect(moveKind(fx("invisible", ["a"]), CREATURES)).toBe("hide");
  expect(moveKind(fx("provoke", ["x", "y"]), CREATURES)).toBe("taunt");
  for (const mends of ["heal", "recovery", "cleanse", "mana"] as const) expect(moveKind(fx(mends, ["b"]), CREATURES)).toBe("mend");
});

test("whoever acts, whoever is hit and whoever is helped all move at the moment the effect lands", () => {
  const move = fx("strike", ["x", "b", "y"], { x: 2 });
  const act = (who: Mover) => actOf(who, { fx: move, creatures: CREATURES, slot: 0 });
  expect(act(A)).toEqual({ key: "move-4", name: "move", at: 700, kind: "flurry", part: "tail" });
  expect(act(X)).toEqual({ key: "hurt-4", name: "hurt", at: 700, hits: 2, force: 1.1 });
  expect(act(B)).toEqual({ key: "felt-4", name: "blessed", at: 700 });
  expect(act(Y)).toEqual({ key: "felt-4", name: "hexed", at: 700 });
  expect(actOf(B, { fx: fx("strike", ["x"], { x: 1 }), creatures: CREATURES, slot: 1 })).toBeNull();
});

test("Rest and a burn have their own, and only between two moves", () => {
  expect(actOf(A, { fx: null, creatures: CREATURES, resting: { key: 9, id: "a" }, slot: 0 })).toEqual({ key: "rest-9", name: "rest", at: 0 });
  expect(actOf(B, { fx: null, creatures: CREATURES, resting: { key: 9, id: "a" }, slot: 1 })).toBeNull();
  const ticks = { x: { key: 3, list: [] } };
  expect(actOf(X, { fx: null, creatures: CREATURES, ticks, slot: 0 })).toEqual({ key: "tick-3", name: "flinch", at: 0 });
  expect(actOf(X, { fx: fx("strike", ["y"]), creatures: CREATURES, ticks, slot: 0 })).toBeNull();
});

test("the team that won jumps, one after the other and after the last blow. Nobody jumps over a beaten player", () => {
  const down = (one: Mover) => ({ ...one, defeated: true });
  const won = [A, down(B), down(X), down(Y)];
  expect(actOf(A, { fx: null, creatures: won, slot: 0 })?.name).toBe("cheer");
  expect(actOf(won[1], { fx: null, creatures: won, slot: 1 })).toBeNull();
  expect(actOf(A, { fx: fx("strike", ["x"]), creatures: won, slot: 0 })?.name).toBe("move");
  expect(actOf(X, { fx: null, creatures: [down(A), down(B), X, Y], slot: 0 })).toBeNull();
});

test("how a creature stands says how it is", () => {
  expect(stanceOf(A)).toBe("calm");
  expect(stanceOf({ ...A, health: 12 })).toBe("weary");
  expect(stanceOf({ ...A, health: 12, effects: [{ kind: "stun" }] })).toBe("stunned");
  expect(stanceOf({ ...A, health: 0, defeated: true, effects: [{ kind: "stun" }] })).toBe("down");
});

test("where the teams stand in rows, whoever hits goes to the other one, and whoever is hit is pushed away from it", () => {
  const played = fx("strike", ["x"], { x: 1 });
  const ways = { a: { x: -0.6, y: -0.8 }, x: { x: -0.6, y: 0.8 } };
  expect(actOf(A, { fx: played, creatures: CREATURES, slot: 0, ways })).toMatchObject({ name: "move", toward: ways.a });
  expect(actOf(X, { fx: played, creatures: CREATURES, slot: 0, ways })).toMatchObject({ name: "hurt", toward: ways.x });
  expect(actOf(A, { fx: played, creatures: CREATURES, slot: 0 })).not.toHaveProperty("toward");
});
