// @vitest-environment edge-runtime
import { expect, test, vi } from "vitest";
import { BODY_PARTS, LONGEST_CREATURE_NAME, type Creature } from "../packages/contracts/src/index.ts";
import { STARTING_PLAIN_STATS } from "../packages/game-rules/src/creature/class-and-stats.ts";
import { api } from "./_generated/api";
import { TEST_EX_EXTRA_STRENGTH } from "./test.classes";
import { emptyGame, newPlayerWithNothing as newPlayer } from "./test.setup";

// These tests use the made-up classes, so a change to one of Jason's real ones never breaks them.
vi.mock("./classes", async () => ({ CLASSES: (await import("./test.classes")).TEST_CLASSES }));
vi.mock("./encounterTables", async () => ({ ENCOUNTER_TABLES: (await import("./test.encounterTables")).TEST_ENCOUNTER_TABLES }));

type Game = ReturnType<typeof emptyGame>;
type Colour = "red" | "blue" | "green";

/** Five genes: skill number 1 of one made-up class for each part, in the order crown, eyes, arms, mantle, tail. */
function genes(colours: Colour[]): Creature["genes"] {
  const entries = BODY_PARTS.map((part, i) => [part, { skillId: `placeholder-${colours[i]}-${part}-1`, ex: false, exPoints: 0 }]);
  return Object.fromEntries(entries) as Creature["genes"];
}
const allRed = genes(["red", "red", "red", "red", "red"]);

/** Puts a creature straight into the database for a player. Nothing in the game gives creatures out yet. */
async function give(t: Game, displayName: string, creature: Partial<Omit<Creature, "ownerId" | "parentIds">> = {}) {
  return t.run(async (ctx) => {
    const players = await ctx.db.query("players").collect();
    const owner = players.find((player) => player.displayName === displayName)!;
    return ctx.db.insert("creatures", {
      ownerId: owner._id,
      genes: allRed,
      origin: "captured",
      parentIds: [],
      breedCount: 0,
      createdAt: 1,
      ...creature,
    });
  });
}

test("a player sees their creature with its class, purity, stats and five skills in body-part order", async () => {
  const t = emptyGame();
  const tala = await newPlayer(t, "tala");
  const id = await give(t, "tala", { genes: genes(["red", "red", "blue", "red", "red"]), origin: "starter" });

  const [creature, ...others] = (await tala.query(api.creatures.list, {}))!;
  expect(others).toEqual([]);
  expect(creature).toMatchObject({
    id,
    origin: "starter",
    readable: true,
    classId: "placeholder-red",
    className: "Placeholder Red",
    matchingParts: 4,
    purity: 0.8,
    // The made-up classes have no bonus, so these are the plain stats and the plain chance of a lucky hit.
    stats: { ...STARTING_PLAIN_STATS, luck: 0.1 },
    teamHealingShare: 0,
  });
  expect(creature.parts.map((part) => part.part)).toEqual(["crown", "eyes", "arms", "mantle", "tail"]);
  expect(creature.parts.map((part) => part.skill?.name)).toEqual([
    "Placeholder Red Crown 1",
    "Placeholder Red Eyes 1",
    "Placeholder Blue Arms 1",
    "Placeholder Red Mantle 1",
    "Placeholder Red Tail 1",
  ]);
  expect(creature.parts[2]).toEqual({
    part: "arms",
    skillId: "placeholder-blue-arms-1",
    skill: {
      name: "Placeholder Blue Arms 1",
      description: "Made-up words of Placeholder Blue Arms 1.",
      target: "oneEnemy",
      cost: 2,
      effects: [{ effect: "strike", strength: 25 }],
      classId: "placeholder-blue",
      rare: false,
      artAssetKey: "placeholder-blue-arms-1",
    },
    ex: false,
    exPoints: 0,
    exPointsNeeded: 100,
  });
});

test("each gene shows its own EX points, and an EX gene shows what its EX version does", async () => {
  const t = emptyGame();
  const tala = await newPlayer(t, "tala");
  await give(t, "tala", {
    genes: {
      ...allRed,
      arms: { skillId: "placeholder-red-arms-1", ex: true, exPoints: 100 },
      mantle: { skillId: "placeholder-red-mantle-1", ex: false, exPoints: 35 },
    },
  });

  const [creature] = (await tala.query(api.creatures.list, {}))!;
  const [crown, , arms, mantle] = creature.parts;
  expect(crown).toMatchObject({ ex: false, exPoints: 0, exPointsNeeded: 100 });
  expect(arms).toMatchObject({ ex: true, exPoints: 100, exPointsNeeded: 100 });
  // Every skill says what it does, and only an EX one says what EX adds.
  expect(arms.skill).toMatchObject({
    description: "Made-up words of Placeholder Red Arms 1.",
    exDescription: "Made-up EX words of Placeholder Red Arms 1.",
  });
  expect(mantle.skill?.description).toBe("Made-up words of Placeholder Red Mantle 1.");
  expect(mantle.skill).not.toHaveProperty("exDescription");
  expect(arms.skill?.effects).toEqual([{ effect: "strike", strength: 30 + TEST_EX_EXTRA_STRENGTH }]);
  expect(mantle).toMatchObject({ ex: false, exPoints: 35, exPointsNeeded: 100 });
  expect(mantle.skill?.effects).toEqual([{ effect: "shield", strength: 25, turns: 2 }]);
});

test("a creature with no three parts from one class is a Wanderyn", async () => {
  const t = emptyGame();
  const tala = await newPlayer(t, "tala");
  await give(t, "tala", { genes: genes(["red", "red", "blue", "blue", "green"]) });

  const [creature] = (await tala.query(api.creatures.list, {}))!;
  expect(creature).toMatchObject({
    readable: true,
    classId: "wanderyn",
    className: "Wanderyn",
    matchingParts: 0,
    purity: 0,
    stats: { ...STARTING_PLAIN_STATS, luck: 0.1 },
  });
});

test("released creatures are hidden, and the rest come newest first", async () => {
  const t = emptyGame();
  const tala = await newPlayer(t, "tala");
  const middle = await give(t, "tala", { createdAt: 20 });
  const oldest = await give(t, "tala", { createdAt: 10 });
  const newest = await give(t, "tala", { createdAt: 30 });
  await give(t, "tala", { createdAt: 40, releasedAt: 50 });

  const shown = (await tala.query(api.creatures.list, {}))!;
  expect(shown.map((creature) => creature.id)).toEqual([newest, middle, oldest]);
});

test("two players each see only their own creatures", async () => {
  const t = emptyGame();
  const tala = await newPlayer(t, "tala");
  const luis = await newPlayer(t, "luis");
  const talas = await give(t, "tala");
  const luiss = await give(t, "luis");

  expect((await tala.query(api.creatures.list, {}))!.map((creature) => creature.id)).toEqual([talas]);
  expect((await luis.query(api.creatures.list, {}))!.map((creature) => creature.id)).toEqual([luiss]);
});

test("a new player owns nothing, and someone signed out is told nothing", async () => {
  const t = emptyGame();
  const tala = await newPlayer(t, "tala");
  const luis = await newPlayer(t, "luis");
  await give(t, "tala");

  expect(await luis.query(api.creatures.list, {})).toEqual([]);
  expect(await t.query(api.creatures.list, {})).toBeNull();
});

test("a creature with a skill the class list does not have is still listed, and so is everything else", async () => {
  const t = emptyGame();
  const tala = await newPlayer(t, "tala");
  const fine = await give(t, "tala", { createdAt: 1 });
  const gone = await give(t, "tala", {
    createdAt: 2,
    genes: { ...allRed, tail: { skillId: "a-skill-taken-out-of-the-game", ex: false, exPoints: 40 } },
  });
  // A real skill, but saved on the wrong part: the class cannot be worked out from that either.
  const misplaced = await give(t, "tala", {
    createdAt: 3,
    genes: { ...allRed, crown: { skillId: "placeholder-red-tail-1", ex: false, exPoints: 0 } },
  });

  const shown = (await tala.query(api.creatures.list, {}))!;
  expect(shown.map((creature) => [creature.id, creature.readable])).toEqual([
    [misplaced, false],
    [gone, false],
    [fine, true],
  ]);
  const broken = shown[1];
  expect(broken).not.toHaveProperty("classId");
  expect(broken).not.toHaveProperty("stats");
  expect(broken.origin).toBe("captured");
  // The parts that are known still show, and the missing one keeps its saved id and EX points.
  expect(broken.parts.map((part) => part.skill?.name ?? null)).toEqual([
    "Placeholder Red Crown 1",
    "Placeholder Red Eyes 1",
    "Placeholder Red Arms 1",
    "Placeholder Red Mantle 1",
    null,
  ]);
  expect(broken.parts[4]).toEqual({
    part: "tail",
    skillId: "a-skill-taken-out-of-the-game",
    skill: null,
    ex: false,
    exPoints: 40,
    exPointsNeeded: 100,
  });
  expect(shown[0].parts[0].skill).toBeNull();
});

test("a player names a creature, changes the name and takes it away again", async () => {
  const t = emptyGame();
  const tala = await newPlayer(t, "tala");
  const creatureId = await give(t, "tala");
  const other = await give(t, "tala", { createdAt: 0 });
  const before = (await tala.query(api.creatures.list, {}))!;
  const saved = () => t.run(async (ctx) => (await ctx.db.get(creatureId))!);
  const unnamed = await saved();
  const rename = (name: string) => tala.mutation(api.creatures.rename, { creatureId, name });

  await rename("  Sir Rocksalot ");
  expect(await saved()).toEqual({ ...unnamed, name: "Sir Rocksalot" });
  const [named, untouched] = (await tala.query(api.creatures.list, {}))!;
  // The class is still sent beside the name.
  expect(named).toEqual({ ...before[0], name: "Sir Rocksalot" });
  expect(untouched).toEqual({ ...before[1], id: other });

  await rename("Ñandú 石 💎");
  expect((await saved()).name).toBe("Ñandú 石 💎");
  // Nothing typed, only spaces, and letters that are drawn as nothing all mean no name.
  for (const nothing of ["", "   ", "\u3164", "\u2800 \uFE0F"]) {
    await rename("Mossy");
    await rename(nothing);
    expect(await saved()).toEqual(unnamed);
  }
  expect(await tala.query(api.creatures.list, {})).toEqual(before);
});

test("a name that is too long, has a hidden character, or could pass for a \"?\" card or a class is refused", async () => {
  const t = emptyGame();
  const tala = await newPlayer(t, "tala");
  const creatureId = await give(t, "tala", { name: "Mossy" });
  const rename = (name: string) => tala.mutation(api.creatures.rename, { creatureId, name });

  await expect(rename("a".repeat(LONGEST_CREATURE_NAME + 1))).rejects.toThrow("Use a name of at most 24 letters.");
  // A line break, a tab, a null, a line separator, a zero-width space and a mark that turns the text around.
  for (const hidden of ["\n", "\r", "\t", "\u0000", "\u2028", "\u200B", "\u202E"]) {
    await expect(rename(`Mo${hidden}ssy`)).rejects.toThrow("A name has to be one line, with no hidden characters.");
  }
  for (const kept of ["?", "Crown: ?", "Crown: \uFF1F", "\u2753", "Mossy (Placeholder Blue)", "Mossy \uFF08Blue\uFF09"]) {
    await expect(rename(kept)).rejects.toThrow("A name cannot have a question mark or round brackets in it.");
  }
  expect((await tala.query(api.creatures.list, {}))![0].name).toBe("Mossy");

  await rename(` ${"a".repeat(LONGEST_CREATURE_NAME)} `);
  expect((await tala.query(api.creatures.list, {}))![0].name).toBe("a".repeat(LONGEST_CREATURE_NAME));
});

test("only the owner can name a creature, and not one they have released", async () => {
  const t = emptyGame();
  const tala = await newPlayer(t, "tala");
  const luis = await newPlayer(t, "luis");
  const talas = await give(t, "tala");
  const released = await give(t, "tala", { releasedAt: 50 });
  const gone = await give(t, "tala");
  await t.run((ctx) => ctx.db.delete(gone));

  await expect(luis.mutation(api.creatures.rename, { creatureId: talas, name: "Mine" })).rejects.toThrow("You can only name your own creatures.");
  // Someone else's released creature and one that does not exist get the same answer, so nobody can probe.
  await expect(luis.mutation(api.creatures.rename, { creatureId: released, name: "Mine" })).rejects.toThrow("You can only name your own creatures.");
  await expect(tala.mutation(api.creatures.rename, { creatureId: gone, name: "Mine" })).rejects.toThrow("You can only name your own creatures.");
  await expect(tala.mutation(api.creatures.rename, { creatureId: released, name: "Old" })).rejects.toThrow("You have released that creature, so it cannot be named.");
  await expect(t.mutation(api.creatures.rename, { creatureId: talas, name: "Mine" })).rejects.toThrow("Please sign in again.");
  const rows = await t.run((ctx) => ctx.db.query("creatures").collect());
  expect(rows.filter((row) => row.name !== undefined)).toEqual([]);
});
