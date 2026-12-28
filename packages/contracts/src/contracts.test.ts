import { describe, expect, test } from "vitest";
import {
  activityLogSchema,
  creatureClassSchema,
  creatureSchema,
  LONGEST_CREATURE_NAME,
  encounterSchema,
  objectionSchema,
  playerSchema,
  regionSchema,
  TILE_TYPES,
  tileAt,
  worldMapSchema,
  taskSchema,
  WORLD_SIZE,
} from "./index.ts";

const ok = (schema: { safeParse: (value: unknown) => { success: boolean } }, value: unknown) =>
  schema.safeParse(value).success;
const position = { region: { x: 1, y: 1 }, map: { x: 1, y: 1 }, tile: { x: 7, y: 7 } };

describe("player", () => {
  const player = {
    displayName: "Test",
    resetTime: "03:00",
    timeZone: "Asia/Manila",
    day: "2026-12-27",
    energy: 20,
    quietMovesLeft: 0,
    position,
    visitedMaps: ["1,1/1,1"],
    bossesBeaten: [],
    discovered: [{ skillId: "a", ex: false }],
    teamIds: [],
    createdAt: 0,
  };
  test("can owe energy, but not quiet moves", () => {
    expect(ok(playerSchema, player)).toBe(true);
    expect(ok(playerSchema, { ...player, energy: -5 })).toBe(true);
    expect(ok(playerSchema, { ...player, closedRegions: [{ regionId: "locked-region", until: 1 }] })).toBe(true);
    expect(ok(playerSchema, { ...player, closedRegions: [{ regionId: "locked-region" }] })).toBe(false);
    expect(ok(playerSchema, { ...player, quietMovesLeft: -1 })).toBe(false);
  });
  test("is on a day that exists", () => {
    expect(ok(playerSchema, { ...player, day: "2026-02-30" })).toBe(false);
  });
  test("has a real reset time and at most three creatures in the team", () => {
    expect(ok(playerSchema, { ...player, resetTime: "25:00" })).toBe(false);
    expect(ok(playerSchema, { ...player, teamIds: ["a", "b", "c", "d"] })).toBe(false);
  });
  test("must stand on a tile that exists", () => {
    const off = { ...position, tile: { x: WORLD_SIZE.tiles, y: 0 } };
    expect(ok(playerSchema, { ...player, position: off })).toBe(false);
  });
});

describe("tasks and ticks", () => {
  test("a task belongs to one of the six life skills and has a rhythm", () => {
    const task = { id: "run-1", lifeSkillId: "running", activity: "Jog", label: "Jog", rhythm: "daily" };
    expect(ok(taskSchema, task)).toBe(true);
    expect(ok(taskSchema, { ...task, lifeSkillId: "chess" })).toBe(false);
    expect(ok(taskSchema, { ...task, rhythm: "yearly" })).toBe(false);
  });
  test("a task may say which level opens it, and one that does not say is still fine", () => {
    const task = { id: "run-1", lifeSkillId: "running", activity: "Jog", label: "Jog", rhythm: "daily" };
    expect(taskSchema.parse(task).opensAtLevel).toBeUndefined();
    expect(taskSchema.parse({ ...task, opensAtLevel: 99 }).opensAtLevel).toBe(99);
    for (const wrong of [0, 100, 1.5, "10"]) expect(ok(taskSchema, { ...task, opensAtLevel: wrong })).toBe(false);
  });
  test("a branch counts on 1 to 6 days a week, and may leave it out", () => {
    const task = { id: "run-1", lifeSkillId: "running", activity: "Jog", branch: "Race", label: "Jog", rhythm: "daily" };
    for (const right of [undefined, 1, 6]) expect(ok(taskSchema, { ...task, perWeek: right })).toBe(true);
    for (const wrong of [0, 7, 1.5]) expect(ok(taskSchema, { ...task, perWeek: wrong })).toBe(false);
  });
  test("a tick keeps what it paid, and stays on record when removed", () => {
    const log = {
      playerId: "p",
      taskId: "run-1",
      lifeSkillId: "running",
      rhythm: "daily",
      day: "2026-12-27",
      period: "2026-12-27",
      xp: 1,
      energy: 1,
      loggedAt: 0,
    };
    expect(ok(activityLogSchema, log)).toBe(true);
    expect(ok(activityLogSchema, { ...log, removedAt: 1 })).toBe(true);
    expect(ok(activityLogSchema, { ...log, xp: -5 })).toBe(false);
    expect(ok(activityLogSchema, { ...log, energy: 0.5 })).toBe(false);
    expect(ok(activityLogSchema, { ...log, day: "yesterday" })).toBe(false);
  });
  test("an objection has a reason, and may be answered and withdrawn", () => {
    const objection = { logId: "l", objectorId: "p", reason: "You were at home.", objectedAt: 0 };
    expect(ok(objectionSchema, objection)).toBe(true);
    expect(ok(objectionSchema, { ...objection, reason: "" })).toBe(false);
    expect(ok(objectionSchema, { ...objection, reply: { text: "I ran indoors.", repliedAt: 1 }, withdrawnAt: 2 })).toBe(true);
    expect(ok(objectionSchema, { ...objection, reply: { text: "", repliedAt: 1 } })).toBe(false);
  });
});

describe("creatures", () => {
  const gene = { skillId: "a", ex: false, exPoints: 0 };
  const creature = {
    ownerId: "p",
    genes: { crown: gene, eyes: gene, arms: gene, mantle: gene, tail: gene },
    origin: "bred",
    parentIds: ["x", "y"],
    breedCount: 0,
    createdAt: 0,
  };
  test("have all five genes, and either two parents or none", () => {
    expect(ok(creatureSchema, creature)).toBe(true);
    expect(ok(creatureSchema, { ...creature, origin: "captured", parentIds: [] })).toBe(true);
    expect(ok(creatureSchema, { ...creature, parentIds: ["x"] })).toBe(false);
    const { tail: _tail, ...four } = creature.genes;
    expect(ok(creatureSchema, { ...creature, genes: four })).toBe(false);
  });
  test("may have a name of their own, which is never blank or too long", () => {
    const named = (name: unknown) => ok(creatureSchema, { ...creature, name });
    expect(named(undefined)).toBe(true);
    expect(named("Sir Rocksalot")).toBe(true);
    expect(named("a".repeat(LONGEST_CREATURE_NAME))).toBe(true);
    expect(named("a".repeat(LONGEST_CREATURE_NAME + 1))).toBe(false);
    expect(named("")).toBe(false);
    expect(named("   ")).toBe(false);
  });
  test("have parents only when they were bred", () => {
    expect(ok(creatureSchema, { ...creature, parentIds: [] })).toBe(false);
    expect(ok(creatureSchema, { ...creature, origin: "captured" })).toBe(false);
    expect(ok(creatureSchema, { ...creature, origin: "starter" })).toBe(false);
    expect(ok(creatureSchema, { ...creature, origin: "starter", parentIds: [] })).toBe(true);
  });
  test("name one region when caught, none for a starter, and each region once when bred (#429)", () => {
    const from = (origin: string, regionIds: string[]) =>
      ok(creatureSchema, { ...creature, origin, parentIds: origin === "bred" ? ["x", "y"] : [], regionIds });
    expect(from("captured", ["a"])).toBe(true);
    expect(from("captured", [])).toBe(false);
    expect(from("captured", ["a", "b"])).toBe(false);
    expect(from("starter", [])).toBe(true);
    expect(from("starter", ["a"])).toBe(false);
    expect(from("bred", [])).toBe(true);
    expect(from("bred", ["a", "b"])).toBe(true);
    expect(from("bred", ["a", "a"])).toBe(false);
  });

  const skill = {
    id: "red-arms-1",
    classId: "red",
    part: "arms",
    name: "Test",
    tier: 1,
    rare: false,
    target: "oneEnemy",
    effects: [{ effect: "strike", strength: 30 }],
    exEffects: [{ effect: "strike", strength: 33 }],
  };
  const creatureClass = { id: "red", name: "Red", theme: "Test", bonus: { attack: 10 }, skills: [skill] };
  test("an ordinary skill has one or two effects from the menu", () => {
    const withEffects = (effects: unknown[]) => ({ ...creatureClass, skills: [{ ...skill, effects }] });
    expect(ok(creatureClassSchema, creatureClass)).toBe(true);
    expect(ok(creatureClassSchema, withEffects([]))).toBe(false);
    expect(ok(creatureClassSchema, withEffects([{ effect: "stun" }, { effect: "stun" }, { effect: "stun" }]))).toBe(false);
    expect(ok(creatureClassSchema, withEffects([{ effect: "teleport" }]))).toBe(false);
  });
  test("a skill costs from 0 to 10 mana, and one made before mana says nothing", () => {
    const costing = (cost?: unknown) => ok(creatureClassSchema, { ...creatureClass, skills: [{ ...skill, cost }] });
    for (const cost of [undefined, 0, 4, 10]) expect(costing(cost)).toBe(true);
    for (const cost of [-1, 11, 2.5, "2"]) expect(costing(cost)).toBe(false);
  });

  test("Mana gives from 1 to 4, and nothing takes mana away", () => {
    const giving = (strength: number) => ok(creatureClassSchema, { ...creatureClass, skills: [{ ...skill, effects: [{ effect: "mana", strength }] }] });
    for (const strength of [1, 2, 3, 4]) expect(giving(strength)).toBe(true);
    for (const strength of [-1, 0, 5, 1.5]) expect(giving(strength)).toBe(false);
  });

  test("a rare skill may have up to four effects, in its normal and its EX version", () => {
    const stuns = (count: number) => Array(count).fill({ effect: "stun" });
    const allowed = (rare: boolean, effects: unknown[], exEffects: unknown[]) =>
      ok(creatureClassSchema, { ...creatureClass, skills: [{ ...skill, rare, effects, exEffects }] });
    for (const count of [1, 2, 3, 4]) expect(allowed(true, stuns(count), stuns(count))).toBe(true);
    expect(allowed(true, [], stuns(1))).toBe(false);
    expect(allowed(true, stuns(5), stuns(4))).toBe(false);
    expect(allowed(true, stuns(4), stuns(5))).toBe(false);
    expect(allowed(false, stuns(2), stuns(2))).toBe(true);
    expect(allowed(false, stuns(2), stuns(3))).toBe(false);
  });
  test("damage over time may say whether it is burn or poison, and nothing else", () => {
    const withKind = (kind?: string) => ({
      ...creatureClass,
      skills: [{ ...skill, effects: [{ effect: "damageOverTime", strength: 30, turns: 3, ...(kind && { kind }) }] }],
    });
    expect(ok(creatureClassSchema, withKind())).toBe(true);
    expect(ok(creatureClassSchema, withKind("burn"))).toBe(true);
    expect(ok(creatureClassSchema, withKind("poison"))).toBe(true);
    expect(ok(creatureClassSchema, withKind("rot"))).toBe(false);
    expect(creatureClassSchema.parse(withKind("burn")).skills[0].effects[0]).toMatchObject({ kind: "burn" });
  });
  test("a skill may have a combo, and only one that makes sense", () => {
    const strike = [{ effect: "strike", strength: 30 }];
    const heal = [{ effect: "heal", strength: 10 }];
    const combo = { who: "target", has: "burn", makes: "hit", byPercent: 50 };
    const withCombo = (change: object, skillChange: object = {}) => ({
      ...creatureClass,
      skills: [{ ...skill, target: "oneEnemy", effects: strike, exEffects: strike, strongerIf: { ...combo, ...change }, ...skillChange }],
    });
    expect(ok(creatureClassSchema, withCombo({}))).toBe(true);
    expect(creatureClassSchema.parse(withCombo({})).skills[0].strongerIf).toEqual(combo);
    for (const wrong of [
      { who: "friend" },
      { has: "damageOverTime" },
      { has: "speed" },
      { makes: "burn" },
      { byPercent: 0 },
      { byPercent: 0.5 },
      { byPercent: 101 },
      { byPercent: undefined },
      { andAlso: "poison" },
    ]) {
      expect(ok(creatureClassSchema, withCombo(wrong)), JSON.stringify(wrong)).toBe(false);
    }
    // Both versions need the part that gets stronger.
    expect(ok(creatureClassSchema, withCombo({ makes: "heal" }))).toBe(false);
    expect(ok(creatureClassSchema, withCombo({}, { exEffects: heal }))).toBe(false);
    // A heal on the user, looked for on "the target", needs one chosen enemy.
    const healing = { effects: heal, exEffects: heal };
    expect(ok(creatureClassSchema, withCombo({ makes: "heal" }, healing))).toBe(true);
    expect(ok(creatureClassSchema, withCombo({ makes: "heal" }, { ...healing, target: "allEnemies" }))).toBe(false);
    expect(ok(creatureClassSchema, withCombo({ makes: "heal", who: "self" }, { ...healing, target: "allEnemies" }))).toBe(true);
  });
  test("a skill may say in plain words what it and its EX version do", () => {
    const withWords = (words: object) => ({ ...creatureClass, skills: [{ ...skill, ...words }] });
    expect(ok(creatureClassSchema, withWords({ description: "Hits one enemy.", exDescription: "Hits harder." }))).toBe(true);
    expect(ok(creatureClassSchema, withWords({ description: "" }))).toBe(false);
  });
  test("a skill may carry its origin story, which is kept when the file is read", () => {
    const withOrigin = (originStory: string) => ({ ...creatureClass, skills: [{ ...skill, originStory }] });
    const story = "The first campfire was lit here.";
    expect(creatureClassSchema.parse(withOrigin(story)).skills[0]?.originStory).toBe(story);
    expect(ok(creatureClassSchema, creatureClass)).toBe(true);
    expect(ok(creatureClassSchema, withOrigin(""))).toBe(false);
  });
  test("a class file holds only its own skills", () => {
    expect(ok(creatureClassSchema, { ...creatureClass, skills: [{ ...skill, classId: "blue" }] })).toBe(false);
  });
});

describe("regions", () => {
  const tiles = Array(15).fill(".".repeat(15));
  const maps = Array.from({ length: 9 }, (_, i) => ({ map: { x: i % 3, y: Math.floor(i / 3) }, entrance: { x: 7, y: 7 }, tiles }));
  const region = { id: "region-1", label: "Region 1", cell: { x: 1, y: 1 }, access: { kind: "open" }, maps };
  test("have nine maps, each in its own place", () => {
    expect(ok(regionSchema, region)).toBe(true);
    expect(ok(regionSchema, { ...region, maps: maps.slice(1) })).toBe(false);
    expect(ok(regionSchema, { ...region, maps: [maps[1], ...maps.slice(1)] })).toBe(false);
  });
  test("a locked one names the boss and the unlock that open it", () => {
    expect(ok(regionSchema, { ...region, access: { kind: "gated" } })).toBe(false);
    expect(ok(regionSchema, { ...region, access: { kind: "gated", bossRef: "b", unlockId: "u" } })).toBe(true);
  });
});

test("an unfinished fight has no outcome yet, and a finished one says how it ended", () => {
  const fight = { playerId: "p", kind: "wild", encounterRef: "e", position, teamIds: ["a"], seed: 1, startedAt: 0 };
  expect(ok(encounterSchema, fight)).toBe(true);
  expect(ok(encounterSchema, { ...fight, outcome: { result: "fled", endedBy: "played", endedAt: 1 } })).toBe(true);
  expect(ok(encounterSchema, { ...fight, outcome: { result: "draw", endedBy: "played", endedAt: 1 } })).toBe(false);
});

test("a fight needs one to three creatures", () => {
  const fight = { playerId: "p", kind: "wild", encounterRef: "e", position, seed: 1, startedAt: 0 };
  expect(ok(encounterSchema, { ...fight, teamIds: [] })).toBe(false);
  expect(ok(encounterSchema, { ...fight, teamIds: ["a", "b", "c"] })).toBe(true);
  expect(ok(encounterSchema, { ...fight, teamIds: ["a", "b", "c", "d"] })).toBe(false);
});

test("a map holds all 225 of its tiles, each one a known type", () => {
  const map = { map: { x: 0, y: 0 }, entrance: { x: 7, y: 7 }, tiles: ["*~+=#T.........", ...Array(14).fill(".".repeat(15))] };
  expect(ok(worldMapSchema, map)).toBe(true);
  expect(ok(worldMapSchema, { ...map, tiles: undefined })).toBe(false);
  expect(ok(worldMapSchema, { ...map, tiles: map.tiles.slice(1) })).toBe(false);
  expect(ok(worldMapSchema, { ...map, tiles: ["..............", ...map.tiles.slice(1)] })).toBe(false);
  expect(ok(worldMapSchema, { ...map, tiles: ["?..............", ...map.tiles.slice(1)] })).toBe(false);
});

test("a map has a main entrance and any number of side ones (#370)", () => {
  const map = { map: { x: 0, y: 0 }, entrance: { x: 7, y: 7 }, tiles: Array(15).fill(".".repeat(15)) };
  expect(worldMapSchema.parse(map).sideEntrances).toEqual([]);
  expect(ok(worldMapSchema, { ...map, sideEntrances: [{ x: 0, y: 7 }, { x: 7, y: 14 }] })).toBe(true);
  expect(ok(worldMapSchema, { ...map, sideEntrances: [{ x: 15, y: 7 }] })).toBe(false);
  expect(ok(worldMapSchema, { ...map, entrance: undefined })).toBe(false);
});

test("a tile is found by its column and its row, and says what it does", () => {
  const map = worldMapSchema.parse({
    map: { x: 0, y: 0 },
    entrance: { x: 7, y: 7 },
    tiles: ["*~=#T..........", "..#............", ...Array(13).fill(".".repeat(15))],
  });
  expect([0, 1, 2, 3, 4, 5].map((x) => tileAt(map, { x, y: 0 }).label)).toEqual([
    "Wild growth",
    "Shallow water",
    "Deep water",
    "Rock",
    "Trees",
    "Open ground",
  ]);
  expect(tileAt(map, { x: 2, y: 1 })).toEqual({ label: "Rock", walk: false });
});

test("a safe path can be walked on, and has no creatures and no chance of a fight (#367)", () => {
  expect(TILE_TYPES["+"]).toEqual({ label: "Safe path", walk: true, creatures: null, encounterChance: 0 });
  for (const type of Object.values(TILE_TYPES)) {
    if (type.walk) expect(type.creatures === null).toBe(type.encounterChance === 0);
  }
});

test("wild growth has the same creatures as open ground and more fights, and a blocked tile has neither", () => {
  expect(TILE_TYPES["*"].creatures).toBe(TILE_TYPES["."].creatures);
  expect(TILE_TYPES["*"].encounterChance).toBeGreaterThan(TILE_TYPES["."].encounterChance);
  for (const type of Object.values(TILE_TYPES)) expect("encounterChance" in type).toBe(type.walk);
});
