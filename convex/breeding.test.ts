// @vitest-environment edge-runtime
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { BODY_PARTS, type Creature } from "../packages/contracts/src/index.ts";
import {
  breedOffspring,
  STARTING_INHERITANCE_SETTINGS,
  type Genes,
  type Parent,
} from "../packages/game-rules/src/breeding/inheritance.ts";
import { hatchHours } from "../packages/game-rules/src/breeding/limits.ts";
import { seededRandom } from "../packages/game-rules/src/random.ts";
import { api } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { wholePercents } from "./breeding";
import { BREEDING_SETTINGS, BREEDING_ENERGY_COST as COST } from "./breedingSettings";
import { TEST_CLASSES } from "./test.classes";
import { emptyGame, newPlayerWithNothing, setTotalLevel, signUp } from "./test.setup";
import { UNLOCKS } from "./unlocks";

// These tests use the made-up classes, so a change to one of Jason's real ones never breaks them.
vi.mock("./classes", async () => ({ CLASSES: (await import("./test.classes")).TEST_CLASSES }));
vi.mock("./encounterTables", async () => ({ ENCOUNTER_TABLES: (await import("./test.encounterTables")).TEST_ENCOUNTER_TABLES }));

/** The real switch, unless a test turns it. */
const rushing = vi.hoisted(() => ({ on: undefined as boolean | undefined }));
vi.mock("./testingHelp", async (real) => {
  const { RUSH_HATCH_ON } = await real<typeof import("./testingHelp")>();
  return {
    get RUSH_HATCH_ON() {
      return rushing.on ?? RUSH_HATCH_ON;
    },
  };
});

const HOUR = 60 * 60 * 1000;
const NOON = Date.parse("2026-12-27T12:00:00+08:00");
// How long an egg takes when all ten of its parents' genes are common, as they are here unless a test says otherwise.
const HATCH = BREEDING_SETTINGS.hatchHoursCommonest * HOUR;
// A minute after an egg started at noon has hatched.
const HATCHED = NOON + HATCH + 60 * 1000;
const SKILLS = TEST_CLASSES.flatMap((creatureClass) => creatureClass.skills);

beforeEach(() => void vi.useFakeTimers({ now: NOON, toFake: ["Date"] }));
afterEach(() => {
  rushing.on = undefined;
  vi.useRealTimers();
  vi.restoreAllMocks();
});

type Game = ReturnType<typeof emptyGame>;
type Colour = "red" | "blue" | "green";

/** Five genes: skill number 1 of one made-up class for each part, in the order crown, eyes, arms, mantle, tail. */
function genes(colours: Colour[]): Creature["genes"] {
  const entries = BODY_PARTS.map((part, i) => [part, { skillId: `placeholder-${colours[i]}-${part}-1`, ex: false, exPoints: 0 }]);
  return Object.fromEntries(entries) as Creature["genes"];
}
const allRed = genes(["red", "red", "red", "red", "red"]);
const allBlue = genes(["blue", "blue", "blue", "blue", "blue"]);
const skillIds = (from: Creature["genes"]) => Object.fromEntries(BODY_PARTS.map((part) => [part, from[part].skillId])) as Genes;

async function playerId(t: Game, displayName: string) {
  const players = await t.run((ctx) => ctx.db.query("players").collect());
  return players.find((player) => player.displayName === displayName)!._id;
}

/** A player who owns nothing and has just reached the level that opens breeding. */
async function newPlayer(t: Game, name: string) {
  const person = await newPlayerWithNothing(t, name);
  await setTotalLevel(t, name, UNLOCKS.breeding.level);
  return person;
}

/** Puts a creature straight into the database for a player. Nothing in the game gives creatures out yet. */
async function give(t: Game, displayName: string, creature: Partial<Omit<Creature, "ownerId" | "parentIds">> = {}) {
  const ownerId = await playerId(t, displayName);
  return t.run((ctx) =>
    ctx.db.insert("creatures", { ownerId, genes: allRed, origin: "captured", parentIds: [], breedCount: 0, createdAt: 1, ...creature }),
  );
}

/** Sets a player's energy straight in the database. */
async function setEnergy(t: Game, displayName: string, energy: number) {
  const id = await playerId(t, displayName);
  await t.run((ctx) => ctx.db.patch(id, { energy }));
}

/** A new player with enough energy for `eggs` eggs, one all-red creature and one all-blue one. */
async function breeder(t: Game, name: string, eggs = 1) {
  const person = await newPlayer(t, name);
  await setEnergy(t, name, COST * eggs);
  const red = await give(t, name, { genes: allRed });
  const blue = await give(t, name, { genes: allBlue });
  return { person, red, blue, pair: { firstId: red, secondId: blue } };
}

const creature = (t: Game, id: Id<"creatures">) => t.run(async (ctx) => (await ctx.db.get(id))!);
const allEggs = (t: Game) => t.run((ctx) => ctx.db.query("eggs").collect());
const allCreatures = (t: Game) => t.run((ctx) => ctx.db.query("creatures").collect());
/** The test database's own clock can run a moment ahead of the test's clock, so times are compared to the second. */
const expectAt = (time: number, expected: number) => expect(Math.abs(time - expected)).toBeLessThan(1000);

test("an egg takes longer when the parents' parts are rarer, and the server holds it to that time (3.4)", async () => {
  const t = emptyGame();
  const { person: tala, red, blue, pair } = await breeder(t, "tala");
  const swap = (from: Creature["genes"], part: "crown" | "eyes" | "arms", skillId: string) => ({ ...from, [part]: { ...from[part], skillId } });
  // Two rare genes and one uncommon one among the ten: 48 hours more, times the average of 1, 1, a half and seven zeros.
  await t.run(async (ctx) => {
    await ctx.db.patch(red, { genes: swap(swap(allRed, "arms", "placeholder-red-arms-4"), "crown", "placeholder-red-crown-2") });
    await ctx.db.patch(blue, { genes: swap(allBlue, "eyes", "placeholder-blue-eyes-3") });
  });
  const hours = 24 + (48 * 2.5) / 10;
  expect((await tala.query(api.breeding.pair, pair))!.hatchHours).toBeCloseTo(hours);

  const { eggId, hatchesAt } = await tala.mutation(api.breeding.start, pair);
  expectAt(hatchesAt, NOON + hours * HOUR);
  // A day is no longer enough.
  vi.setSystemTime(HATCHED);
  await expect(tala.mutation(api.breeding.collect, { eggId })).rejects.toThrow();
  vi.setSystemTime(NOON + hours * HOUR + 60_000);
  await tala.mutation(api.breeding.collect, { eggId });
  expect(await allCreatures(t)).toHaveLength(3);
});

test("with the real classes an egg takes from 24 to 72 hours: the rarest level is the one the skills use", async () => {
  const { CLASSES } = await vi.importActual<typeof import("./classes")>("./classes");
  const levels = CLASSES.flatMap((creatureClass) => creatureClass.skills).map((skill) => skill.tier);
  expect([Math.min(...levels), Math.max(...levels)]).toEqual([1, BREEDING_SETTINGS.rarestLevel]);
  const tenOf = (level: number) => Array.from({ length: 10 }, () => level);
  expect([1, 2, 3].map((level) => hatchHours(tenOf(level), BREEDING_SETTINGS))).toEqual([24, 48, 72]);
});

test("a full breed: pay, wait a day, collect a creature with both parents, no EX and its class worked out", async () => {
  const t = emptyGame();
  const { person: tala, red, blue, pair } = await breeder(t, "tala");
  await setEnergy(t, "tala", 100);

  // Before paying, the screen is told the cost, the exact time and one word for the mutation chance (3.2, 3.4).
  expect(await tala.query(api.breeding.pair, pair)).toEqual({
    mayBreed: true,
    reason: null,
    energyCost: COST,
    hatchHours: 24,
    mutationChance: "Low",
  });

  const started = await tala.mutation(api.breeding.start, pair);
  expect(started.nest).toBe(1);
  expectAt(started.hatchesAt, NOON + HATCH);

  // The energy is taken and written down as spent, and each parent has used one breed (3.1, 3.5).
  expect(await tala.query(api.players.me, {})).toMatchObject({ energy: 100 - COST });
  expect(await t.run((ctx) => ctx.db.query("playerDays").collect())).toMatchObject([{ energyEarned: 0, energySpent: COST }]);
  expect((await creature(t, red)).breedCount).toBe(1);
  expect((await creature(t, blue)).breedCount).toBe(1);

  const waiting = (await tala.query(api.breeding.nests, {}))!;
  expect(waiting.freeNests).toBe(4);
  expect(waiting.energyCost).toBe(COST);
  expect(waiting.breedsPerCreature).toBe(5);
  expect(waiting.nests.map((nest) => nest.nest)).toEqual([1, 2, 3, 4, 5]);
  expect(waiting.nests[0].egg).toEqual({
    id: started.eggId,
    parents: [
      { id: red, released: false, className: "Placeholder Red" },
      { id: blue, released: false, className: "Placeholder Blue" },
    ],
    hatchesAt: started.hatchesAt,
    pausedWithLeft: null,
    pausedReason: null,
  });
  expect(waiting.nests.slice(1).map((nest) => nest.egg)).toEqual([null, null, null, null]);
  expect(waiting.creatures).toEqual([
    { id: red, breedsLeft: 4 },
    { id: blue, breedsLeft: 4 },
  ]);
  // Nothing has joined the collection yet.
  expect(await tala.query(api.creatures.list, {})).toHaveLength(2);

  vi.setSystemTime(HATCHED);
  const [egg] = await allEggs(t);
  const hatched = await tala.mutation(api.breeding.collect, { eggId: started.eggId });

  const saved = await creature(t, hatched.creatureId);
  expect(saved).toMatchObject({ origin: "bred", parentIds: [red, blue], breedCount: 0 });
  expectAt(saved.createdAt, HATCHED);
  expect(saved.releasedAt).toBeUndefined();
  for (const part of BODY_PARTS) expect(saved.genes[part]).toEqual({ skillId: egg.genes[part], ex: false, exPoints: 0 });

  // Its class and purity are worked out, and the collection agrees with what collecting said (D-22).
  const [newest, ...parents] = (await tala.query(api.creatures.list, {}))!;
  expect(parents).toHaveLength(2);
  expect(newest).toMatchObject({ id: hatched.creatureId, origin: "bred", readable: true });
  if (!hatched.readable || !newest.readable) throw new Error("the new creature should be readable");
  const { classId, className, matchingParts, purity } = newest;
  expect(hatched).toEqual({ creatureId: hatched.creatureId, readable: true, classId, className, matchingParts, purity });

  // The nest is free again, and the new creature can breed five times itself.
  const after = (await tala.query(api.breeding.nests, {}))!;
  expect(after.freeNests).toBe(5);
  expect(after.creatures).toContainEqual({ id: hatched.creatureId, breedsLeft: 5 });
  expect(await allEggs(t)).toEqual([]);
});

test("every gene comes from a parent or a mutation, and matches the rule for the seed kept with the egg", async () => {
  const t = emptyGame();
  const tala = await newPlayer(t, "tala");
  await setEnergy(t, "tala", COST * 4);
  // A red creature with one blue part and a creature of no class, so the two parents differ on most parts.
  const firstGenes = genes(["red", "red", "red", "blue", "red"]);
  const secondGenes = genes(["blue", "green", "red", "green", "blue"]);
  const firstId = await give(t, "tala", { genes: firstGenes, breedCount: 1 });
  const secondId = await give(t, "tala", { genes: secondGenes });

  // The same pair fills four nests, which uses the first parent's last four breeds.
  // Each egg is rolled with the breed counts the parents had just before it.
  for (let past = 0; past < 4; past += 1) {
    const { eggId } = await tala.mutation(api.breeding.start, { firstId, secondId });
    const egg = (await allEggs(t)).find((row) => row._id === eggId)!;
    const first: Parent = { genes: skillIds(firstGenes), purity: 4, breedCount: 1 + past };
    const second: Parent = { genes: skillIds(secondGenes), purity: 0, breedCount: past };
    const replay = breedOffspring(first, second, SKILLS, STARTING_INHERITANCE_SETTINGS, seededRandom(egg.seed));

    expect(egg.genes).toEqual(replay.genes);
    for (const part of BODY_PARTS) {
      const fromParent = egg.genes[part] === first.genes[part] || egg.genes[part] === second.genes[part];
      expect(fromParent || replay.mutatedParts.includes(part)).toBe(true);
    }
  }

  // What hatches is exactly what was saved with each egg.
  vi.setSystemTime(HATCHED);
  for (const egg of await allEggs(t)) {
    const { creatureId } = await tala.mutation(api.breeding.collect, { eggId: egg._id });
    expect(skillIds((await creature(t, creatureId)).genes)).toEqual(egg.genes);
  }
});

test("a mutation the seed rolls is saved with the egg and hatches", async () => {
  const red: Parent = { genes: skillIds(allRed), purity: 5, breedCount: 0 };
  const blue: Parent = { genes: skillIds(allBlue), purity: 5, breedCount: 0 };
  const roll = (seed: number) => breedOffspring(red, blue, SKILLS, STARTING_INHERITANCE_SETTINGS, seededRandom(seed));
  let seed = 0;
  while (roll(seed).mutatedParts.length === 0) seed += 1;
  const expected = roll(seed);
  const [mutated] = expected.mutatedParts;

  const t = emptyGame();
  const { person: tala, pair } = await breeder(t, "tala");
  // The server makes its own seed. Here the dice are fixed so that it makes this one.
  vi.spyOn(Math, "random").mockReturnValue(seed / 2 ** 32);
  const { eggId } = await tala.mutation(api.breeding.start, pair);
  vi.restoreAllMocks();

  const [egg] = await allEggs(t);
  expect(egg.seed).toBe(seed);
  expect(egg.genes).toEqual(expected.genes);
  expect([red.genes[mutated], blue.genes[mutated]]).not.toContain(egg.genes[mutated]);

  vi.setSystemTime(HATCHED);
  const { creatureId } = await tala.mutation(api.breeding.collect, { eggId });
  expect((await creature(t, creatureId)).genes[mutated]).toEqual({ skillId: expected.genes[mutated], ex: false, exPoints: 0 });
});

test("an offspring starts with no EX, whatever its parents had (1.3)", async () => {
  const t = emptyGame();
  const tala = await newPlayer(t, "tala");
  await setEnergy(t, "tala", COST);
  const ex = (from: Creature["genes"]) =>
    Object.fromEntries(BODY_PARTS.map((part) => [part, { ...from[part], ex: true, exPoints: 100 }])) as Creature["genes"];
  const firstId = await give(t, "tala", { genes: ex(allRed) });
  const secondId = await give(t, "tala", { genes: ex(allBlue) });

  const { eggId } = await tala.mutation(api.breeding.start, { firstId, secondId });
  vi.setSystemTime(HATCHED);
  const { creatureId } = await tala.mutation(api.breeding.collect, { eggId });
  for (const gene of Object.values((await creature(t, creatureId)).genes)) expect(gene).toMatchObject({ ex: false, exPoints: 0 });
});

test("someone else's creature, or one that does not exist, is refused and nothing changes", async () => {
  const t = emptyGame();
  const { person: tala, red } = await breeder(t, "tala");
  const luis = await breeder(t, "luis");
  const gone = await give(t, "tala");
  await t.run((ctx) => ctx.db.delete(gone));

  const refused = "You can only breed creatures you own.";
  for (const pair of [
    { firstId: red, secondId: luis.red },
    { firstId: luis.red, secondId: red },
    { firstId: luis.red, secondId: luis.blue },
    { firstId: red, secondId: gone },
  ]) {
    await expect(tala.mutation(api.breeding.start, pair)).rejects.toThrow(refused);
    expect(await tala.query(api.breeding.pair, pair)).toEqual({
      mayBreed: false,
      reason: refused,
      energyCost: COST,
      hatchHours: null,
      mutationChance: null,
    });
  }
  expect(await allEggs(t)).toEqual([]);
  expect((await allCreatures(t)).map((row) => row.breedCount)).toEqual([0, 0, 0, 0]);
  expect(await tala.query(api.players.me, {})).toMatchObject({ energy: COST });
  expect(await luis.person.query(api.players.me, {})).toMatchObject({ energy: COST });
});

test("a released creature cannot breed (3.6)", async () => {
  const t = emptyGame();
  const { person: tala, red } = await breeder(t, "tala");
  const released = await give(t, "tala", { releasedAt: 5 });

  const refused = "A creature you have released cannot breed.";
  await expect(tala.mutation(api.breeding.start, { firstId: red, secondId: released })).rejects.toThrow(refused);
  await expect(tala.mutation(api.breeding.start, { firstId: released, secondId: red })).rejects.toThrow(refused);
  expect(await tala.query(api.breeding.pair, { firstId: red, secondId: released })).toMatchObject({ mayBreed: false, reason: refused });
  expect(await allEggs(t)).toEqual([]);
});

test("a creature cannot breed with itself", async () => {
  const t = emptyGame();
  const { person: tala, red } = await breeder(t, "tala");

  const refused = "Choose two different creatures.";
  await expect(tala.mutation(api.breeding.start, { firstId: red, secondId: red })).rejects.toThrow(refused);
  expect(await tala.query(api.breeding.pair, { firstId: red, secondId: red })).toEqual({
    mayBreed: false,
    reason: refused,
    energyCost: COST,
    hatchHours: null,
    mutationChance: null,
  });
  expect(await allEggs(t)).toEqual([]);
  expect((await creature(t, red)).breedCount).toBe(0);
});

test("a creature breeds a fifth time and never a sixth (3.1)", async () => {
  const t = emptyGame();
  const { person: tala, red, blue, pair } = await breeder(t, "tala", 2);
  await t.run((ctx) => ctx.db.patch(red, { breedCount: 4 }));
  expect((await tala.query(api.breeding.nests, {}))!.creatures).toContainEqual({ id: red, breedsLeft: 1 });

  await tala.mutation(api.breeding.start, pair);
  expect((await creature(t, red)).breedCount).toBe(5);
  expect((await creature(t, blue)).breedCount).toBe(1);
  expect((await tala.query(api.breeding.nests, {}))!.creatures).toContainEqual({ id: red, breedsLeft: 0 });

  const refused = "A creature can breed 5 times, and one of these has no breeds left.";
  await expect(tala.mutation(api.breeding.start, pair)).rejects.toThrow(refused);
  await expect(tala.mutation(api.breeding.start, { firstId: blue, secondId: red })).rejects.toThrow(refused);
  expect(await tala.query(api.breeding.pair, pair)).toMatchObject({ mayBreed: false, reason: refused });
  // The refused tries cost nothing and used no breed from the other parent.
  expect(await allEggs(t)).toHaveLength(1);
  expect((await creature(t, blue)).breedCount).toBe(1);
  expect(await tala.query(api.players.me, {})).toMatchObject({ energy: COST });
});

test("the fifth nest can be filled, the sixth egg is refused, and collecting frees that nest (3.3)", async () => {
  const t = emptyGame();
  const { person: tala, pair } = await breeder(t, "tala", 7);
  const other = { firstId: await give(t, "tala"), secondId: await give(t, "tala", { genes: allBlue }) };

  // One creature can be a parent of several eggs at once.
  const eggs = [];
  for (let nest = 1; nest <= 5; nest += 1) {
    const started = await tala.mutation(api.breeding.start, pair);
    expect(started.nest).toBe(nest);
    eggs.push(started.eggId);
  }
  expect((await tala.query(api.breeding.nests, {}))!.freeNests).toBe(0);

  const refused = "All 5 of your nests are full. Collect a hatched egg to free one.";
  await expect(tala.mutation(api.breeding.start, other)).rejects.toThrow(refused);
  expect(await tala.query(api.breeding.pair, other)).toMatchObject({ mayBreed: false, reason: refused, hatchHours: 24 });
  expect(await allEggs(t)).toHaveLength(5);
  expect(await tala.query(api.players.me, {})).toMatchObject({ energy: COST * 2 });

  // A hatched egg stays in its nest, and the nest stays full, until it is collected.
  vi.setSystemTime(HATCHED);
  expect((await tala.query(api.breeding.nests, {}))!.freeNests).toBe(0);
  await expect(tala.mutation(api.breeding.start, other)).rejects.toThrow(refused);

  await tala.mutation(api.breeding.collect, { eggId: eggs[2] });
  const view = (await tala.query(api.breeding.nests, {}))!;
  expect(view.freeNests).toBe(1);
  expect(view.nests.map((nest) => nest.egg?.id ?? null)).toEqual([eggs[0], eggs[1], null, eggs[3], eggs[4]]);

  // The other eggs keep their nests, and the next egg goes in the free one. A new day has begun, so it needs new energy.
  await setEnergy(t, "tala", COST);
  expect((await tala.mutation(api.breeding.start, other)).nest).toBe(3);
});

test("a player who cannot pay is refused, and energy never goes below zero for an egg (3.5)", async () => {
  const t = emptyGame();
  const { person: tala, red, pair } = await breeder(t, "tala");
  await setEnergy(t, "tala", COST - 1);

  const refused = `Breeding costs ${COST} energy and you have ${COST - 1}.`;
  await expect(tala.mutation(api.breeding.start, pair)).rejects.toThrow(refused);
  expect(await tala.query(api.breeding.pair, pair)).toMatchObject({ mayBreed: false, reason: refused, hatchHours: 24 });
  expect(await allEggs(t)).toEqual([]);
  expect((await creature(t, red)).breedCount).toBe(0);
  expect(await tala.query(api.players.me, {})).toMatchObject({ energy: COST - 1 });
  expect(await t.run((ctx) => ctx.db.query("playerDays").collect())).toEqual([]);

  // With exactly the price the egg is paid for, and the player is left with nothing.
  await setEnergy(t, "tala", COST);
  await tala.mutation(api.breeding.start, pair);
  expect(await tala.query(api.players.me, {})).toMatchObject({ energy: 0 });
});

test("two quick presses with energy for one egg make one egg", async () => {
  const t = emptyGame();
  const { person: tala, red, pair } = await breeder(t, "tala");

  const tries = await Promise.allSettled([tala.mutation(api.breeding.start, pair), tala.mutation(api.breeding.start, pair)]);
  expect(tries.map((result) => result.status).sort()).toEqual(["fulfilled", "rejected"]);
  expect(await allEggs(t)).toHaveLength(1);
  expect((await creature(t, red)).breedCount).toBe(1);
  expect(await tala.query(api.players.me, {})).toMatchObject({ energy: 0 });
});

test("energy from a day that has ended cannot pay for an egg", async () => {
  const t = emptyGame();
  const { person: tala, pair } = await breeder(t, "tala");

  vi.setSystemTime(NOON + 24 * HOUR);
  const refused = `Breeding costs ${COST} energy and you have 0.`;
  expect(await tala.query(api.breeding.pair, pair)).toMatchObject({ mayBreed: false, reason: refused });
  await expect(tala.mutation(api.breeding.start, pair)).rejects.toThrow(refused);
});

test("an egg cannot be collected before its time, and can from the moment it hatches", async () => {
  const t = emptyGame();
  const { person: tala, pair } = await breeder(t, "tala");
  const { eggId, hatchesAt } = await tala.mutation(api.breeding.start, pair);

  const refused = "This egg has not hatched yet.";
  await expect(tala.mutation(api.breeding.collect, { eggId })).rejects.toThrow(refused);
  vi.setSystemTime(hatchesAt - 1);
  await expect(tala.mutation(api.breeding.collect, { eggId })).rejects.toThrow(refused);
  expect(await allEggs(t)).toHaveLength(1);
  expect(await allCreatures(t)).toHaveLength(2);

  vi.setSystemTime(hatchesAt);
  await tala.mutation(api.breeding.collect, { eggId });
  expect(await allCreatures(t)).toHaveLength(3);
});

test("collecting again, or twice at once, never makes a second creature or a different one", async () => {
  const t = emptyGame();
  const { person: tala, pair } = await breeder(t, "tala", 2);
  const first = await tala.mutation(api.breeding.start, pair);
  const second = await tala.mutation(api.breeding.start, pair);
  const saved = await allEggs(t);
  vi.setSystemTime(HATCHED);

  const { creatureId } = await tala.mutation(api.breeding.collect, { eggId: first.eggId });
  const refused = "That egg is not in your nests. You may have collected it already.";
  await expect(tala.mutation(api.breeding.collect, { eggId: first.eggId })).rejects.toThrow(refused);
  expect(await allCreatures(t)).toHaveLength(3);
  expect(skillIds((await creature(t, creatureId)).genes)).toEqual(saved[0].genes);

  const tries = await Promise.allSettled([
    tala.mutation(api.breeding.collect, { eggId: second.eggId }),
    tala.mutation(api.breeding.collect, { eggId: second.eggId }),
  ]);
  expect(tries.map((result) => result.status).sort()).toEqual(["fulfilled", "rejected"]);
  expect(await allCreatures(t)).toHaveLength(4);
  expect(await allEggs(t)).toEqual([]);
});

test("starting again does not roll an egg again: the first egg keeps its seed and its genes", async () => {
  const t = emptyGame();
  const { person: tala, pair } = await breeder(t, "tala", 3);
  await tala.mutation(api.breeding.start, pair);
  const [before] = await allEggs(t);

  // Each new start is a new egg that is paid for and uses a breed. None of them touches the first.
  await tala.mutation(api.breeding.start, pair);
  await tala.mutation(api.breeding.start, pair);
  vi.setSystemTime(NOON + 10 * HOUR);
  await tala.query(api.breeding.nests, {});
  const [after, ...others] = await allEggs(t);
  expect(after).toEqual(before);
  expect(others).toHaveLength(2);
  expect(await tala.query(api.players.me, {})).toMatchObject({ energy: 0 });
});

test("two players never see or touch each other's nests", async () => {
  const t = emptyGame();
  const tala = await breeder(t, "tala");
  const luis = await breeder(t, "luis");
  const { eggId } = await tala.person.mutation(api.breeding.start, tala.pair);
  const extra = { firstId: await give(t, "tala"), secondId: await give(t, "tala") };
  await setEnergy(t, "tala", COST * 4);
  for (let nest = 2; nest <= 5; nest += 1) await tala.person.mutation(api.breeding.start, extra);

  const talas = (await tala.person.query(api.breeding.nests, {}))!;
  const luiss = (await luis.person.query(api.breeding.nests, {}))!;
  expect(talas.freeNests).toBe(0);
  expect(talas.creatures.map((row) => row.id)).toEqual([tala.red, tala.blue, extra.firstId, extra.secondId]);
  expect(luiss.freeNests).toBe(5);
  expect(luiss.nests.map((nest) => nest.egg)).toEqual([null, null, null, null, null]);
  expect(luiss.creatures.map((row) => row.id)).toEqual([luis.red, luis.blue]);

  // Tala's full nests do not stop Luis, whose first egg goes in his own first nest.
  expect((await luis.person.mutation(api.breeding.start, luis.pair)).nest).toBe(1);
  expect((await luis.person.query(api.breeding.nests, {}))!.freeNests).toBe(4);
  expect((await tala.person.query(api.breeding.nests, {}))!.freeNests).toBe(0);

  // Luis cannot collect Tala's egg, hatched or not, and is told no more than if it did not exist.
  const refused = "That egg is not in your nests. You may have collected it already.";
  await expect(luis.person.mutation(api.breeding.collect, { eggId })).rejects.toThrow(refused);
  vi.setSystemTime(HATCHED);
  await expect(luis.person.mutation(api.breeding.collect, { eggId })).rejects.toThrow(refused);
  expect(await luis.person.query(api.creatures.list, {})).toHaveLength(2);
  expect(await allEggs(t)).toHaveLength(6);

  // The egg is still Tala's to collect.
  await tala.person.mutation(api.breeding.collect, { eggId });
  expect(await tala.person.query(api.creatures.list, {})).toHaveLength(5);
});

test("someone signed out, or with no player yet, is refused and told nothing", async () => {
  const t = emptyGame();
  const { pair, person: tala } = await breeder(t, "tala");
  const { eggId } = await tala.mutation(api.breeding.start, pair);
  vi.setSystemTime(HATCHED);

  await expect(t.mutation(api.breeding.start, pair)).rejects.toThrow("Please sign in again.");
  await expect(t.mutation(api.breeding.collect, { eggId })).rejects.toThrow("Please sign in again.");
  expect(await t.query(api.breeding.nests, {})).toBeNull();
  expect(await t.query(api.breeding.pair, pair)).toBeNull();

  const noPlayer = await signUp(t, "luis");
  await expect(noPlayer.mutation(api.breeding.start, pair)).rejects.toThrow("Please sign in again.");
  await expect(noPlayer.mutation(api.breeding.collect, { eggId })).rejects.toThrow("Please sign in again.");
  expect(await noPlayer.query(api.breeding.nests, {})).toBeNull();
  expect(await noPlayer.query(api.breeding.pair, pair)).toBeNull();
  expect(await allEggs(t)).toHaveLength(1);
  expect(await allCreatures(t)).toHaveLength(2);
});

test("the mutation word rises for mixed parents and for parents that have bred before (3.2)", async () => {
  const t = emptyGame();
  const tala = await newPlayer(t, "tala");
  const noClass = genes(["red", "red", "blue", "blue", "green"]);
  const pure = { firstId: await give(t, "tala"), secondId: await give(t, "tala", { genes: allBlue }) };
  const bred = {
    firstId: await give(t, "tala", { breedCount: 4 }),
    secondId: await give(t, "tala", { genes: allBlue, breedCount: 4 }),
  };
  const mixed = { firstId: await give(t, "tala", { genes: noClass }), secondId: await give(t, "tala", { genes: noClass }) };

  const word = async (pair: typeof pure) => (await tala.query(api.breeding.pair, pair))!.mutationChance;
  expect(await word(pure)).toBe("Low");
  expect(await word(bred)).toBe("Medium");
  expect(await word(mixed)).toBe("High");
  // The number itself is not part of this answer.
  expect(Object.keys((await tala.query(api.breeding.pair, pure))!).sort()).toEqual(
    ["energyCost", "hatchHours", "mayBreed", "mutationChance", "reason"].sort(),
  );
});

test("a creature with a skill the class list does not have cannot breed, and says so", async () => {
  const t = emptyGame();
  const { person: tala, red } = await breeder(t, "tala");
  const broken = await give(t, "tala", {
    genes: { ...allRed, tail: { skillId: "a-skill-taken-out-of-the-game", ex: false, exPoints: 0 } },
  });

  const refused = "One of these creatures has a skill the game does not know, so it cannot breed for now.";
  const pair = { firstId: red, secondId: broken };
  await expect(tala.mutation(api.breeding.start, pair)).rejects.toThrow(refused);
  expect(await tala.query(api.breeding.pair, pair)).toEqual({
    mayBreed: false,
    reason: refused,
    energyCost: COST,
    hatchHours: null,
    mutationChance: null,
  });
  expect(await allEggs(t)).toEqual([]);
  expect(await tala.query(api.players.me, {})).toMatchObject({ energy: COST });
});

test("releasing a parent does not affect an egg already in a nest (3.6)", async () => {
  const t = emptyGame();
  const { person: tala, red, blue, pair } = await breeder(t, "tala");
  const { eggId } = await tala.mutation(api.breeding.start, pair);
  await t.run((ctx) => ctx.db.patch(red, { releasedAt: NOON + HOUR }));

  const view = (await tala.query(api.breeding.nests, {}))!;
  expect(view.nests[0].egg?.parents).toEqual([
    { id: red, released: true, className: "Placeholder Red" },
    { id: blue, released: false, className: "Placeholder Blue" },
  ]);
  expect(view.creatures).toEqual([{ id: blue, breedsLeft: 4 }]);

  vi.setSystemTime(HATCHED);
  const { creatureId } = await tala.mutation(api.breeding.collect, { eggId });
  expect((await creature(t, creatureId)).parentIds).toEqual([red, blue]);
});

test("an egg whose skill left the game while it waited can still be collected", async () => {
  const t = emptyGame();
  const { person: tala, red, blue } = await breeder(t, "tala");
  const ownerId = await playerId(t, "tala");
  const eggId = await t.run((ctx) =>
    ctx.db.insert("eggs", {
      ownerId,
      nest: 1,
      parentIds: [red, blue],
      genes: { ...skillIds(allRed), tail: "a-skill-taken-out-of-the-game" },
      seed: 1,
      hatchesAt: NOON,
    }),
  );

  const hatched = await tala.mutation(api.breeding.collect, { eggId });
  expect(hatched).toEqual({ creatureId: hatched.creatureId, readable: false });
  expect((await creature(t, hatched.creatureId)).genes.tail.skillId).toBe("a-skill-taken-out-of-the-game");
  expect((await tala.query(api.breeding.nests, {}))!.freeNests).toBe(5);
});

test("an egg's parents are listed by the names they have now", async () => {
  const t = emptyGame();
  const { person: tala, red, blue, pair } = await breeder(t, "tala");
  await tala.mutation(api.breeding.start, pair);
  await tala.mutation(api.creatures.rename, { creatureId: red, name: "Mossy" });
  expect((await tala.query(api.breeding.nests, {}))!.nests[0].egg!.parents).toEqual([
    { id: red, released: false, name: "Mossy", className: "Placeholder Red" },
    { id: blue, released: false, className: "Placeholder Blue" },
  ]);
});

const LOCKED = `Breeding opens at total level ${UNLOCKS.breeding.level}.`;

/**
 * Removes a player's own tick the way the agreed shape says: the row is kept and marked, and its XP is taken back.
 * Nothing in the game removes a tick yet.
 */
async function removeTick(t: Game, taskId: string) {
  await t.run(async (ctx) => {
    const log = (await ctx.db.query("activityLogs").collect()).find((row) => row.taskId === taskId && row.removedAt === undefined)!;
    await ctx.db.patch(log._id, { removedAt: Date.now() });
    const skill = (await ctx.db.query("playerLifeSkills").collect()).find((row) => row.lifeSkillId === log.lifeSkillId)!;
    await ctx.db.patch(skill._id, { xp: skill.xp - log.xp });
  });
}

/** A player one level short of breeding, who then ticks golf for the last one and starts an egg at noon. */
async function justUnlocked(t: Game) {
  const { person: tala, pair } = await breeder(t, "tala");
  await setTotalLevel(t, "tala", UNLOCKS.breeding.level - 1);
  await tala.mutation(api.tasks.tick, { taskId: "golf-9-holes" });
  const { eggId } = await tala.mutation(api.breeding.start, pair);
  const nest = async () => (await tala.query(api.breeding.nests, {}))!.nests[0].egg!;
  return { tala, pair, eggId, nest };
}

test("below the level breeding is refused, the screen is told which level it needs, and nothing is taken (D-14)", async () => {
  const t = emptyGame();
  const { person: tala, red, pair } = await breeder(t, "tala");
  await setTotalLevel(t, "tala", UNLOCKS.breeding.level - 1);

  await expect(tala.mutation(api.breeding.start, pair)).rejects.toThrow(LOCKED);
  expect(await tala.query(api.breeding.pair, pair)).toMatchObject({ mayBreed: false, reason: LOCKED });
  expect((await tala.query(api.breeding.nests, {}))!.locked).toBe(LOCKED);
  expect(await allEggs(t)).toEqual([]);
  expect((await creature(t, red)).breedCount).toBe(0);
  expect(await tala.query(api.players.me, {})).toMatchObject({ energy: COST });

  await setTotalLevel(t, "tala", UNLOCKS.breeding.level);
  expect((await tala.query(api.breeding.nests, {}))!.locked).toBeNull();
  await tala.mutation(api.breeding.start, pair);
});

test("an egg pauses each time breeding is locked, and carries on with the time it had left (3.4, D-68)", async () => {
  const t = emptyGame();
  const { tala, eggId, nest } = await justUnlocked(t);
  const refused = "This egg has not hatched yet.";

  // Locked after 10 hours, with 14 to go. Its first hatch time comes and goes, and it stays an egg.
  vi.setSystemTime(NOON + 10 * HOUR);
  await removeTick(t, "golf-9-holes");
  expectAt((await nest()).pausedWithLeft!, HATCH - 10 * HOUR);
  vi.setSystemTime(NOON + 30 * HOUR);
  expectAt((await nest()).pausedWithLeft!, HATCH - 10 * HOUR);
  await expect(tala.mutation(api.breeding.collect, { eggId })).rejects.toThrow(refused);

  // Open again 20 hours later, so it hatches 20 hours later. Another tick changes nothing.
  await tala.mutation(api.tasks.tick, { taskId: "tennis-serve-30" });
  await tala.mutation(api.tasks.tick, { taskId: "cooking-simple" });
  expect(await nest()).toMatchObject({ pausedWithLeft: null });
  expectAt((await nest()).hatchesAt, NOON + HATCH + 20 * HOUR);

  // Removing one of the two leaves breeding open. Removing the other locks it for 5 hours more.
  vi.setSystemTime(NOON + 35 * HOUR);
  await removeTick(t, "cooking-simple");
  expect(await nest()).toMatchObject({ pausedWithLeft: null });
  await removeTick(t, "tennis-serve-30");
  expectAt((await nest()).pausedWithLeft!, 9 * HOUR);
  vi.setSystemTime(NOON + 40 * HOUR);
  await tala.mutation(api.tasks.tick, { taskId: "golf-9-holes" });
  const { hatchesAt } = await nest();
  expectAt(hatchesAt, NOON + HATCH + 25 * HOUR);

  vi.setSystemTime(hatchesAt - 1);
  await expect(tala.mutation(api.breeding.collect, { eggId })).rejects.toThrow(refused);
  vi.setSystemTime(hatchesAt);
  await tala.mutation(api.breeding.collect, { eggId });
  expect(await allEggs(t)).toEqual([]);
});

test("an egg that had hatched before breeding locked can still be collected while it is locked", async () => {
  const t = emptyGame();
  const { tala, pair, eggId, nest } = await justUnlocked(t);
  vi.setSystemTime(HATCHED);
  await removeTick(t, "golf-9-holes");

  expect(await nest()).toMatchObject({ pausedWithLeft: null });
  await expect(tala.mutation(api.breeding.start, pair)).rejects.toThrow(LOCKED);
  await tala.mutation(api.breeding.collect, { eggId });
  expect(await tala.query(api.creatures.list, {})).toHaveLength(3);
});

test("a lock that was over before the egg was started does not slow it down", async () => {
  const t = emptyGame();
  const { person: tala, pair } = await breeder(t, "tala");
  await setTotalLevel(t, "tala", UNLOCKS.breeding.level - 1);
  await tala.mutation(api.tasks.tick, { taskId: "golf-9-holes" });
  await removeTick(t, "golf-9-holes");
  vi.setSystemTime(NOON + 2 * HOUR);
  await tala.mutation(api.tasks.tick, { taskId: "golf-9-holes" });

  const { hatchesAt } = await tala.mutation(api.breeding.start, pair);
  expectAt((await tala.query(api.breeding.nests, {}))!.nests[0].egg!.hatchesAt, hatchesAt);
});

test("for testing, an egg can be rushed: it is ready at once, costs nothing and hatches what was rolled", async () => {
  rushing.on = true;
  const t = emptyGame();
  const { person: tala, pair } = await breeder(t, "tala");
  const luis = await breeder(t, "luis");
  const { eggId } = await tala.mutation(api.breeding.start, pair);
  expect((await tala.query(api.breeding.nests, {}))!.rushHatch).toBe(true);
  const [rolled] = await allEggs(t);

  // Somebody else's egg gets the same answer as one that does not exist.
  await expect(luis.person.mutation(api.breeding.rushHatch, { eggId })).rejects.toThrow("That egg is not in your nests.");
  await expect(tala.mutation(api.breeding.collect, { eggId })).rejects.toThrow("This egg has not hatched yet.");

  await tala.mutation(api.breeding.rushHatch, { eggId });
  const [ready] = await allEggs(t);
  expect({ ...ready, hatchesAt: 0 }).toEqual({ ...rolled, hatchesAt: 0 });
  expect(await tala.query(api.players.me, {})).toMatchObject({ energy: 0 });
  await expect(tala.mutation(api.breeding.rushHatch, { eggId })).rejects.toThrow("This egg has hatched already.");

  const { creatureId } = await tala.mutation(api.breeding.collect, { eggId });
  expect(skillIds((await creature(t, creatureId)).genes)).toEqual(rolled.genes);
  await expect(tala.mutation(api.breeding.rushHatch, { eggId })).rejects.toThrow("That egg is not in your nests.");
});

test("a paused egg cannot be rushed, and one that was paused before is ready at once", async () => {
  rushing.on = true;
  const t = emptyGame();
  const { tala, eggId, nest } = await justUnlocked(t);
  vi.setSystemTime(NOON + 2 * HOUR);
  await removeTick(t, "golf-9-holes");
  await expect(tala.mutation(api.breeding.rushHatch, { eggId })).rejects.toThrow(LOCKED);
  expectAt((await nest()).pausedWithLeft!, HATCH - 2 * HOUR);

  vi.setSystemTime(NOON + 5 * HOUR);
  await tala.mutation(api.tasks.tick, { taskId: "tennis-serve-30" });
  await tala.mutation(api.breeding.rushHatch, { eggId });
  await tala.mutation(api.breeding.collect, { eggId });
  expect(await allEggs(t)).toEqual([]);
});

test("while rushing is switched off, the server refuses it and tells the screen not to show it", async () => {
  rushing.on = false;
  const t = emptyGame();
  const { person: tala, pair } = await breeder(t, "tala");
  const { eggId } = await tala.mutation(api.breeding.start, pair);
  const before = await allEggs(t);
  expect((await tala.query(api.breeding.nests, {}))!.rushHatch).toBe(false);
  await expect(tala.mutation(api.breeding.rushHatch, { eggId })).rejects.toThrow("Eggs cannot be rushed.");
  expect(await allEggs(t)).toEqual(before);
});

describe("the preview of an egg", () => {
  test("each part shows both parents' skills with their chance, and the classes with their purity", async () => {
    const t = emptyGame();
    const { person: tala, pair } = await breeder(t, "tala");
    const preview = (await tala.query(api.breeding.preview, pair))!;
    expect(preview.parts.map(({ part }) => part)).toEqual([...BODY_PARTS]);
    for (const { parents, other } of preview.parts) {
      expect(parents.map(({ from }) => from)).toEqual(["first", "second"]);
      expect(parents.reduce((sum, { percent }) => sum + percent, other?.percent ?? 0)).toBe(100);
    }
    expect(preview.parts[0]!.parents[0]).toMatchObject({ skillId: allRed.crown.skillId, name: "Placeholder Red Crown 1", look: { classId: "placeholder-red" } });
    expect(preview.classes).toEqual(
      expect.arrayContaining([
        { classId: "placeholder-red", className: "Placeholder Red", percent: 50, fewestParts: 3, mostParts: 5 },
        { classId: "placeholder-blue", className: "Placeholder Blue", percent: 50, fewestParts: 3, mostParts: 5 },
      ]),
    );
    expect(Number.isInteger(preview.mutationPercent)).toBe(true);
  });

  test("a skill only a mutation can bring is named when it is discovered. Any other is not said to be there", async () => {
    const t = emptyGame();
    const { person: tala, red, blue, pair } = await breeder(t, "tala");
    // The second skill of a part is a level up, so both parents can mutate back into the first one.
    const second = (colour: string) => genes([colour, colour, colour, colour, colour] as Colour[]);
    const up = (from: Creature["genes"]) => ({ ...from, crown: { ...from.crown, skillId: from.crown.skillId.replace("-1", "-2") } });
    await t.run(async (ctx) => {
      await ctx.db.patch(red, { genes: up(second("red")) });
      await ctx.db.patch(blue, { genes: up(second("blue")) });
    });
    const before = (await tala.query(api.breeding.preview, pair))!.parts[0]!.other!;
    expect(before).toMatchObject({ known: [], undiscovered: true });
    expect(before.percent).toBeGreaterThan(0);
    // Nothing about it reaches the browser, not even its id.
    expect(JSON.stringify(await tala.query(api.breeding.preview, pair))).not.toContain("red-crown-1");

    await give(t, "tala", { genes: allRed });
    const after = (await tala.query(api.breeding.preview, pair))!.parts[0]!.other!;
    expect(after.known.map(({ skillId }) => skillId)).toEqual(["placeholder-red-crown-1"]);
    expect(after.undiscovered).toBe(true);
    await give(t, "tala", { genes: allBlue });
    expect((await tala.query(api.breeding.preview, pair))!.parts[0]!.other).toMatchObject({ undiscovered: false });
  });

  test("there is none for the same creature twice, for somebody else's, or for nobody", async () => {
    const t = emptyGame();
    const { person: tala, red, pair } = await breeder(t, "tala");
    const { person: birch } = await breeder(t, "birch");
    expect(await tala.query(api.breeding.preview, { firstId: red, secondId: red })).toBeNull();
    expect(await birch.query(api.breeding.preview, pair)).toBeNull();
    expect(await t.query(api.breeding.preview, pair)).toBeNull();
  });

  test("it changes nothing and says nothing about an egg that is already there", async () => {
    const t = emptyGame();
    const { person: tala, pair } = await breeder(t, "tala", 2);
    const before = await tala.query(api.breeding.preview, pair);
    await tala.mutation(api.breeding.start, pair);
    const after = await tala.query(api.breeding.preview, pair);
    expect(after!.classes).toEqual(before!.classes);
    expect(await allEggs(t)).toHaveLength(1);
  });

  test("whole percents add up, whatever the shares are", () => {
    expect(wholePercents([1 / 3, 1 / 3, 1 / 3])).toEqual([34, 33, 33]);
    expect(wholePercents([0.5, 0.5], 97)).toEqual([49, 48]);
    expect(wholePercents([1])).toEqual([100]);
  });
});
