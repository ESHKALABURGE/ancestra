import { beforeEach, expect, test, vi } from "vitest";
import * as kit from "../ui-kit";
import { hitTimesOf, moveOfBeat, moveOfCard, useFightSounds, type SoundingBeat } from "./useFightSounds";

// The hooks are played by hand, as in moments/useFightMoments.test.ts: a render, then the effects whose inputs changed.
const hooks = vi.hoisted(() => ({ at: 0, slots: [] as { current?: unknown; deps?: readonly unknown[]; stop?: () => void }[], todo: [] as (() => void)[] }));
vi.mock("react", async (original) => ({
  ...(await original<typeof import("react")>()),
  useRef: (initial: unknown) => (hooks.slots[hooks.at++] ??= { current: initial }),
  useEffect: (effect: () => (() => void) | void, deps: readonly unknown[]) => {
    const slot = (hooks.slots[hooks.at++] ??= {});
    if (slot.deps?.every((one, i) => Object.is(one, deps[i]))) return;
    slot.deps = deps;
    slot.stop?.();
    slot.stop = undefined;
    hooks.todo.push(() => (slot.stop = effect() || undefined));
  },
}));
const stop = vi.hoisted(() => vi.fn());
vi.mock("../ui-kit", async (original) => ({
  ...(await original<typeof import("../ui-kit")>()),
  playMove: vi.fn(() => stop),
  playHurt: vi.fn(() => stop),
  playFall: vi.fn(() => stop),
  playFightSound: vi.fn(() => stop),
  prepareMove: vi.fn(),
}));

type Fight = Parameters<typeof useFightSounds>[0];
const look = (fight: Fight) => {
  hooks.at = 0;
  useFightSounds(fight);
  hooks.todo.splice(0).forEach((run) => run());
};
const creature = (id: string, side: string, classId: string, more: object = {}): Fight["shown"][number] => ({ id, side, classId, health: 50, fullHealth: 100, mana: 4, fullMana: 10, defeated: false, effects: [], skills: [], ...more });
const shown = [creature("m", "player", "gravorn"), creature("w", "wild", "thalune"), creature("v", "wild", "made-up")];
const damage = (times: number) => Array.from({ length: times }, () => ({ text: "-5", tone: "damage" as const }));
const beat: SoundingBeat = { key: 1, skillId: "made-up-slap", artKey: undefined, partSlot: "arms", attackerId: "m", targetIds: ["w"], rootClassId: "gravorn", effectType: "strike", popups: { w: damage(1) } } as unknown as SoundingBeat;
const quiet: Fight = { fightId: "f", fx: null, shown, gains: {}, ticks: {}, events: [], left: "player" };

beforeEach(() => {
  vi.clearAllMocks();
  hooks.slots = [];
});

test("a move is heard once, from the side it comes from, and whoever it strikes just after it lands", () => {
  look(quiet);
  look({ ...quiet, fx: beat });
  look({ ...quiet, fx: beat, shown: [...shown] });
  expect(kit.playMove).toHaveBeenCalledTimes(1);
  const [move, timing] = vi.mocked(kit.playMove).mock.calls[0]!;
  expect(move).toMatchObject({ seed: "made-up-slap", classId: "gravorn", part: "arms", effects: ["strike"] });
  expect(timing).toMatchObject({ from: -1, to: 1 });
  expect(kit.playHurt).toHaveBeenCalledTimes(1);
  const [classId, ms, side] = vi.mocked(kit.playHurt).mock.calls[0]!;
  expect([classId, side]).toEqual(["thalune", 1]);
  expect(ms).toBeGreaterThan(timing.hits[0]!);
  expect(ms! - timing.hits[0]!).toBeLessThan(60);
});

test("a move that heals hurts nobody, and one skipped before it lands is stopped", () => {
  look({ ...quiet, fx: { ...beat, popups: { w: [{ text: "+5", tone: "heal" }] } } });
  expect(kit.playHurt).not.toHaveBeenCalled();
  look(quiet);
  expect(stop).toHaveBeenCalled();
});

test("several hits are heard as often as they are seen, on the picture's own clock", () => {
  const recipeOf = (times: number) => hitTimesOf({ ...beat, popups: { w: damage(times) } });
  expect(recipeOf(1).length).toBeGreaterThanOrEqual(1);
  expect(recipeOf(3).length).toBeGreaterThanOrEqual(recipeOf(1).length);
  for (const times of [1, 2, 3]) expect([...recipeOf(times)].sort((a, b) => a - b)).toEqual(recipeOf(times));
});

test("the plain attack sounds like the class of whoever strikes, and what a card says beats what the server guessed", () => {
  expect(moveOfBeat({ ...beat, skillId: "plain-attack" }, { classId: "zephyrn" })).toEqual({ plain: "zephyrn" });
  expect(moveOfBeat({ ...beat, skillId: "plain-attack" }, { classId: "made-up" })).toEqual({ plain: "wanderyn" });
  expect(moveOfBeat({ ...beat, effects: ["burn", "mana"] }, undefined)).toMatchObject({ effects: ["burn", "mana"] });
});

test("ultra beats and ultra server cards forward ultra: true and use ultra recipe hit timing", () => {
  const ultraBeat = { ...beat, skillId: "s1-ultra-arms", partSlot: "arms" as const, rare: true, ultra: true };
  expect(moveOfBeat(ultraBeat, { classId: "gravorn" })).toMatchObject({
    seed: "s1-ultra-arms",
    part: "arms",
    rare: true,
    ultra: true,
  });

  const ultraCardMove = moveOfCard(
    {
      skillId: "s1-ultra-crown",
      classId: "ultra",
      part: "crown",
      ex: true,
      effects: [{ effect: "sweep" }, { effect: "empowerExpose", kind: "empower" }],
    },
    "thalune",
  );
  expect(ultraCardMove).toMatchObject({
    seed: "s1-ultra-crown",
    classId: "thalune",
    part: "crown",
    rare: true,
    ultra: true,
    ex: true,
    effects: ["sweep", "empower"],
  });

  // Regular non-ultra cards omit ultra, and hidden cards return null.
  const regularCardMove = moveOfCard(
    { skillId: "s1-common-crown", classId: "emberoth", part: "crown", ex: false, effects: [{ effect: "strike" }] },
    "emberoth",
  );
  expect(regularCardMove).not.toMatchObject({ ultra: true });
  expect(moveOfCard({ hidden: true, part: "crown" }, "thalune")).toBeNull();

  // Ultra arms (twin-cross-slash, hitCount 2) resolves two paced hit times from AAA_ULTRA_VFX["ultra:arms"].
  const ultraArmHits = hitTimesOf({ ...ultraBeat, popups: { w: damage(1) } });
  expect(ultraArmHits).toHaveLength(2);
  expect(ultraArmHits[0]).toBe(Math.round(kit.AAA_ULTRA_VFX["ultra:arms"]!.impactMs * kit.VFX_PLAYBACK_PACE));
});

test("a creature falls once, and one that lay there when the fight was opened does not fall again", () => {
  const down = [shown[0]!, creature("w", "wild", "thalune", { defeated: true }), shown[2]!];
  look({ ...quiet, shown: down });
  expect(kit.playFall).not.toHaveBeenCalled();
  look({ ...quiet, fightId: "g" });
  look({ ...quiet, fightId: "g", shown: down });
  look({ ...quiet, fightId: "g", shown: [...down] });
  expect(vi.mocked(kit.playFall).mock.calls).toEqual([["thalune", 1]]);
});

test("mana, Rest, and what burns or poisons have their own sounds", () => {
  look(quiet);
  look({ ...quiet, gains: { m: { key: 1, amount: 1 } } });
  look({ ...quiet, gains: { m: { key: 2, amount: 3 } }, events: [{ type: "rested", creatureId: "m", amount: 3, manaLeft: 4 } as { type: string }] });
  look({ ...quiet, gains: { m: { key: 2, amount: 3 } }, ticks: { w: { key: 3, list: [{ kind: "burn", amount: 4 }] } } as unknown as Fight["ticks"] });
  expect(vi.mocked(kit.playFightSound).mock.calls.map(([name]) => name)).toEqual(["mana", "rest", "burnTick"]);
});
