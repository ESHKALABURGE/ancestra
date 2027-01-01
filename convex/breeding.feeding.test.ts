// @vitest-environment edge-runtime
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { BODY_PARTS, type Creature } from "../packages/contracts/src/index.ts";
import { api } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { BREEDING_ENERGY_COST } from "./breedingSettings";
import { emptyGame, newPlayerWithNothing, setTotalLevel } from "./test.setup";
import { UNLOCKS } from "./unlocks";

// Feeding creatures to an egg on the server (docs/design/breeding-ex.md 1.6), with the made-up classes.
vi.mock("./classes", async () => ({ CLASSES: (await import("./test.classes")).TEST_CLASSES }));
vi.mock("./encounterTables", async () => ({ ENCOUNTER_TABLES: (await import("./test.encounterTables")).TEST_ENCOUNTER_TABLES }));

const NOON = Date.parse("2026-12-27T12:00:00+08:00");
beforeEach(() => void vi.useFakeTimers({ now: NOON, toFake: ["Date"] }));
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const RARE = { part: "arms" as const, skillId: "placeholder-red-arms-4" };
const all = (colour: string) => Object.fromEntries(BODY_PARTS.map((part) => [part, { skillId: `placeholder-${colour}-${part}-1`, ex: false, exPoints: 0 }])) as Creature["genes"];

/** A player with two parents, one creature in the team and three to feed. */
async function kitchen() {
  const t = emptyGame();
  const person = await newPlayerWithNothing(t, "tala");
  await setTotalLevel(t, "tala", UNLOCKS.breeding.level);
  const player = await t.run(async (ctx) => (await ctx.db.query("players").collect())[0]!);
  const give = (colour: string, more: object = {}): Promise<Id<"creatures">> =>
    t.run((ctx) => ctx.db.insert("creatures", { ownerId: player._id, genes: all(colour), origin: "captured", parentIds: [], breedCount: 0, createdAt: 1, ...more }));
  const [firstId, secondId, inTeam] = [await give("red"), await give("blue"), await give("red")];
  const food = [await give("green"), await give("green"), await give("green")];
  await t.run((ctx) => ctx.db.patch(player._id, { energy: BREEDING_ENERGY_COST * 3, teamIds: [inTeam] }));
  const row = (id: Id<"creatures">) => t.run(async (ctx) => (await ctx.db.get(id))!);
  return { t, person, pair: { firstId, secondId }, inTeam, food, give, row, eggs: () => t.run((ctx) => ctx.db.query("eggs").collect()) };
}

test("fed creatures are gone for good, and the egg remembers them", async () => {
  const { person, pair, food, row, eggs } = await kitchen();
  await person.mutation(api.breeding.start, { ...pair, fed: food.map((id) => ({ id, part: "crown" as const })) });
  for (const id of food) expect((await row(id)).releasedAt).toBeDefined();
  expect((await eggs())[0]!.fedIds).toEqual(food);
  expect((await person.query(api.creatures.list, {}))!.map(({ id }) => id)).not.toContain(food[0]);
});

test("the chances are told before anything is paid, and looking takes nothing", async () => {
  const { person, pair, food, row, eggs } = await kitchen();
  const crown = async (count: number) => {
    const preview = await person.query(api.breeding.preview, { ...pair, fed: food.slice(0, count).map((id) => ({ id, part: "crown" as const })) });
    return preview!.parts.find(({ part }) => part === "crown")!.parents.find(({ from }) => from === "fed")?.percent ?? 0;
  };
  // A little less than 20, 40 and 60, because a mutation can still change it.
  const shown = [await crown(0), await crown(1), await crown(2), await crown(3)];
  expect(shown[0]).toBe(0);
  for (const [count, percent] of shown.entries()) expect(Math.abs(percent - count * 20)).toBeLessThanOrEqual(6);
  expect((await row(food[0]!)).releasedAt).toBeUndefined();
  expect(await eggs()).toEqual([]);
});

test("what may not be fed is refused, and nothing is taken", async () => {
  const { t, person, pair, inTeam, food, give, row, eggs } = await kitchen();
  const fourth = await give("green");
  const gone = await give("green", { releasedAt: 1 });
  await newPlayerWithNothing(t, "ben");
  const ben = await t.run(async (ctx) => (await ctx.db.query("players").collect()).find(({ displayName }) => displayName === "ben")!._id);
  const crown = (...ids: Id<"creatures">[]) => ids.map((id) => ({ id, part: "crown" as const }));
  const tries: [ReturnType<typeof crown>, string][] = [
    [crown(...food, fourth), "at most 3"],
    [crown(food[0]!, food[0]!), "only be fed once"],
    [crown(pair.firstId), "A parent cannot be fed"],
    [crown(inTeam), "in your team"],
    [crown(gone), "creatures you own"],
    [crown(await give("green", { ownerId: ben })), "creatures you own"],
  ];
  for (const [fed, words] of tries) await expect(person.mutation(api.breeding.start, { ...pair, fed })).rejects.toThrow(words);
  await expect(person.mutation(api.breeding.start, { ...pair, rarePart: "crown" })).rejects.toThrow("Feed at least one");
  expect(await eggs()).toEqual([]);
  expect((await row(food[0]!)).releasedAt).toBeUndefined();
  expect((await row(pair.firstId)).breedCount).toBe(0);
});

/** An egg that has hatched, with a rare skill waiting in it. */
async function withOffer() {
  const game = await kitchen();
  const { eggId, hatchesAt } = await game.person.mutation(api.breeding.start, { ...game.pair, fed: [{ id: game.food[0]!, part: "crown" }] });
  await game.t.run((ctx) => ctx.db.patch(eggId, { offer: RARE }));
  // Nothing about it is told while it waits in the nest.
  expect(JSON.stringify(await game.person.query(api.breeding.nests, {}))).not.toContain(RARE.skillId);
  vi.setSystemTime(hatchesAt + 60_000);
  const { creatureId } = await game.person.mutation(api.breeding.collect, { eggId });
  return { ...game, creatureId };
}

test("a rare skill that comes is only offered: taking it changes that part, without EX, and it is asked once", async () => {
  const { person, creatureId, row } = await withOffer();
  const before = (await row(creatureId)).genes;
  expect(before.arms.skillId).not.toBe(RARE.skillId);
  expect((await person.query(api.creatures.list, {}))!.find(({ id }) => id === creatureId)!.rareOffer).toMatchObject(RARE);
  await person.mutation(api.breeding.answerRare, { creatureId, take: true });
  const after = await row(creatureId);
  expect(after.genes).toEqual({ ...before, arms: { skillId: RARE.skillId, ex: false, exPoints: 0 } });
  expect(after.rareOffer).toBeUndefined();
  await expect(person.mutation(api.breeding.answerRare, { creatureId, take: true })).rejects.toThrow("no rare skill");
});

test("passing leaves the creature as it hatched, and nobody else can answer", async () => {
  const { t, person, creatureId, row } = await withOffer();
  const before = (await row(creatureId)).genes;
  const ben = await newPlayerWithNothing(t, "ben");
  await expect(ben.mutation(api.breeding.answerRare, { creatureId, take: true })).rejects.toThrow("not one of your creatures");
  await person.mutation(api.breeding.answerRare, { creatureId, take: false });
  const after = await row(creatureId);
  expect(after.genes).toEqual(before);
  expect(after.rareOffer).toBeUndefined();
});

test("the last creature that can never lock cannot be fed", async () => {
  const { t, person, pair, inTeam, food, row, eggs } = await kitchen();
  await setTotalLevel(t, "tala", UNLOCKS["locked-region"].level);
  await t.run(async (ctx) => {
    for (const id of [pair.firstId, pair.secondId, inTeam, food[1]!, food[2]!]) await ctx.db.patch(id, { regionIds: ["locked-region"] });
  });
  await expect(person.mutation(api.breeding.start, { ...pair, fed: [{ id: food[0]!, part: "crown" }] })).rejects.toThrow("Keep at least one creature");
  expect((await row(food[0]!)).releasedAt).toBeUndefined();
  await person.mutation(api.breeding.start, { ...pair, fed: [{ id: food[1]!, part: "crown" }] });
  expect(await eggs()).toHaveLength(1);
});

describe("gold parts (breeding-ex.md 1.7)", () => {
  /** Two parents that together have a rare skill on three parts: the most a pair of two-rare creatures leaves to choose from, and one more. */
  async function rich() {
    const k = await kitchen();
    const gene = (skillId: string) => ({ skillId, ex: false, exPoints: 0 });
    await k.t.run(async (ctx) => {
      await ctx.db.patch(k.pair.firstId, { genes: { ...all("red"), arms: gene("placeholder-red-arms-4") } });
      await ctx.db.patch(k.pair.secondId, { genes: { ...all("blue"), mantle: gene("placeholder-blue-mantle-5"), tail: gene("placeholder-green-tail-3") } });
    });
    return k;
  }

  test("with rare skills on three parts the player has to choose two, and the third cannot hatch rare", async () => {
    const { person, pair, eggs } = await rich();
    const before = (await person.query(api.breeding.preview, pair))!;
    expect(before.gold).toEqual({ parts: [], choices: ["arms", "mantle", "tail"], most: 2, ultras: [] });
    await expect(person.mutation(api.breeding.start, pair)).rejects.toThrow("Choose the gold parts");
    await expect(person.mutation(api.breeding.start, { ...pair, gold: ["arms"] })).rejects.toThrow("Choose the gold parts");
    await expect(person.mutation(api.breeding.start, { ...pair, gold: ["arms", "crown"] })).rejects.toThrow("Choose the gold parts");
    expect(await eggs()).toEqual([]);

    const gold = ["arms", "tail"] as const;
    const preview = (await person.query(api.breeding.preview, { ...pair, gold: [...gold] }))!;
    expect(preview.gold.parts).toEqual(gold);
    const percentOf = (skillId: string) => preview.parts.flatMap(({ parents }) => parents).find((one) => one.skillId === skillId)!.percent;
    expect(percentOf("placeholder-red-arms-4")).toBeGreaterThan(40);
    expect(percentOf("placeholder-blue-mantle-5")).toBe(0);
    for (const { parents, other } of preview.parts) expect(parents.reduce((sum, { percent }) => sum + percent, other?.percent ?? 0)).toBe(100);

    await person.mutation(api.breeding.start, { ...pair, gold: [...gold] });
    expect((await eggs())[0]!.genes.mantle).not.toBe("placeholder-blue-mantle-5");
  });

  test("with two or fewer there is nothing to choose, and they are gold by themselves", async () => {
    const { t, person, pair, eggs } = await rich();
    await t.run((ctx) => ctx.db.patch(pair.firstId, { genes: all("red") }));
    expect((await person.query(api.breeding.preview, pair))!.gold).toEqual({ parts: ["mantle", "tail"], choices: [], most: 2, ultras: [] });
    await person.mutation(api.breeding.start, pair);
    expect(await eggs()).toHaveLength(1);
  });
});
