// @vitest-environment edge-runtime
import { expect, test, vi } from "vitest";
import { BODY_PARTS, type Creature } from "../packages/contracts/src/index.ts";
import { api } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { teamOf } from "./team";
import { emptyGame, newPlayerWithNothing as newPlayer, signUp } from "./test.setup";

// These tests use the made-up classes, so a change to one of Jason's real ones never breaks them.
vi.mock("./classes", async () => ({ CLASSES: (await import("./test.classes")).TEST_CLASSES }));
vi.mock("./encounterTables", async () => ({ ENCOUNTER_TABLES: (await import("./test.encounterTables")).TEST_ENCOUNTER_TABLES }));

type Game = ReturnType<typeof emptyGame>;

/** Five made-up genes. Which ones does not matter to a team. */
const madeUpGenes = Object.fromEntries(
  BODY_PARTS.map((part) => [part, { skillId: `placeholder-red-${part}-1`, ex: false, exPoints: 0 }]),
) as Creature["genes"];

/** Puts a creature straight into the database for a player. Nothing in the game gives creatures out yet. */
async function give(t: Game, displayName: string, creature: { createdAt?: number; releasedAt?: number } = {}) {
  return t.run(async (ctx) => {
    const players = await ctx.db.query("players").collect();
    const owner = players.find((player) => player.displayName === displayName)!;
    return ctx.db.insert("creatures", {
      ownerId: owner._id,
      genes: madeUpGenes,
      origin: "captured",
      parentIds: [],
      breedCount: 0,
      createdAt: 1,
      ...creature,
    });
  });
}

/** The team the battle cards would be given for this player: the ids of `teamOf`, in order. */
async function teamFor(t: Game, displayName: string) {
  return t.run(async (ctx) => {
    const players = await ctx.db.query("players").collect();
    const player = players.find((one) => one.displayName === displayName)!;
    return (await teamOf(ctx, player)).map((creature) => creature._id);
  });
}

/** Where each creature the player sees sits in their team, as the collection screen is told. */
async function positions(person: Awaited<ReturnType<typeof newPlayer>>) {
  const shown = (await person.query(api.creatures.list, {}))!;
  return Object.fromEntries(shown.map((creature) => [creature.id, creature.teamPosition]));
}

test("a team of one, two or three is saved and comes back in the order chosen", async () => {
  const t = emptyGame();
  const tala = await newPlayer(t, "tala");
  const first = await give(t, "tala", { createdAt: 1 });
  const second = await give(t, "tala", { createdAt: 2 });
  const third = await give(t, "tala", { createdAt: 3 });

  await tala.mutation(api.team.choose, { creatureIds: [second] });
  expect(await teamFor(t, "tala")).toEqual([second]);

  await tala.mutation(api.team.choose, { creatureIds: [third, first] });
  expect(await teamFor(t, "tala")).toEqual([third, first]);

  await tala.mutation(api.team.choose, { creatureIds: [second, third, first] });
  expect(await teamFor(t, "tala")).toEqual([second, third, first]);
  // The collection lists newest first, and says where each creature sits in the team.
  expect(await positions(tala)).toEqual({ [third]: 2, [second]: 1, [first]: 3 });
});

test("a second choice replaces the first", async () => {
  const t = emptyGame();
  const tala = await newPlayer(t, "tala");
  const first = await give(t, "tala");
  const second = await give(t, "tala");
  const third = await give(t, "tala");

  await tala.mutation(api.team.choose, { creatureIds: [first, second, third] });
  await tala.mutation(api.team.choose, { creatureIds: [third] });

  expect(await teamFor(t, "tala")).toEqual([third]);
  expect(await positions(tala)).toEqual({ [first]: null, [second]: null, [third]: 1 });
});

test("a player who has not chosen has an empty team, and no creature has a place in it", async () => {
  const t = emptyGame();
  const tala = await newPlayer(t, "tala");
  const only = await give(t, "tala");

  expect(await teamFor(t, "tala")).toEqual([]);
  expect(await positions(tala)).toEqual({ [only]: null });
});

test("more than three, none, and the same creature twice are refused, and the saved team stays", async () => {
  const t = emptyGame();
  const tala = await newPlayer(t, "tala");
  const [a, b, c, d] = [await give(t, "tala"), await give(t, "tala"), await give(t, "tala"), await give(t, "tala")];
  await tala.mutation(api.team.choose, { creatureIds: [a] });

  await expect(tala.mutation(api.team.choose, { creatureIds: [a, b, c, d] })).rejects.toThrow(
    "A team can have at most 3 creatures.",
  );
  await expect(tala.mutation(api.team.choose, { creatureIds: [] })).rejects.toThrow("A team needs at least 1 creature.");
  await expect(tala.mutation(api.team.choose, { creatureIds: [b, c, b] })).rejects.toThrow(
    "A creature can only be in your team once.",
  );
  expect(await teamFor(t, "tala")).toEqual([a]);
});

test("a creature that does not exist is refused", async () => {
  const t = emptyGame();
  const tala = await newPlayer(t, "tala");
  const kept = await give(t, "tala");
  const gone = await give(t, "tala");
  await t.run((ctx) => ctx.db.delete(gone));

  await expect(tala.mutation(api.team.choose, { creatureIds: [kept, gone] })).rejects.toThrow(
    "That creature does not exist.",
  );
  // Something that is not a creature at all: not an id, or the id of another kind of thing.
  await expect(tala.mutation(api.team.choose, { creatureIds: ["not-a-creature"] })).rejects.toThrow(
    "That creature does not exist.",
  );
  const [player] = await t.run((ctx) => ctx.db.query("players").collect());
  await expect(tala.mutation(api.team.choose, { creatureIds: [player._id] })).rejects.toThrow(
    "That creature does not exist.",
  );
  expect(await teamFor(t, "tala")).toEqual([]);
});

test("a released creature is refused", async () => {
  const t = emptyGame();
  const tala = await newPlayer(t, "tala");
  const kept = await give(t, "tala");
  const released = await give(t, "tala", { releasedAt: 5 });

  await expect(tala.mutation(api.team.choose, { creatureIds: [kept, released] })).rejects.toThrow(
    "You have released that creature, so it cannot be in your team.",
  );
  expect(await teamFor(t, "tala")).toEqual([]);
});

test("two players cannot use each other's creatures, and each has their own team", async () => {
  const t = emptyGame();
  const tala = await newPlayer(t, "tala");
  const luis = await newPlayer(t, "luis");
  const talas = await give(t, "tala");
  const luiss = await give(t, "luis");

  await expect(tala.mutation(api.team.choose, { creatureIds: [luiss] })).rejects.toThrow(
    "You can only put your own creatures in your team.",
  );
  await expect(luis.mutation(api.team.choose, { creatureIds: [luiss, talas] })).rejects.toThrow(
    "You can only put your own creatures in your team.",
  );

  await tala.mutation(api.team.choose, { creatureIds: [talas] });
  await luis.mutation(api.team.choose, { creatureIds: [luiss] });
  expect(await teamFor(t, "tala")).toEqual([talas]);
  expect(await teamFor(t, "luis")).toEqual([luiss]);
  expect(await positions(tala)).toEqual({ [talas]: 1 });
  expect(await positions(luis)).toEqual({ [luiss]: 1 });
});

test("someone signed out, or with no player yet, is refused", async () => {
  const t = emptyGame();
  await newPlayer(t, "tala");
  const talas = await give(t, "tala");

  await expect(t.mutation(api.team.choose, { creatureIds: [talas] })).rejects.toThrow("Please sign in again.");
  const noPlayerYet = await signUp(t, "luis");
  await expect(noPlayerYet.mutation(api.team.choose, { creatureIds: [talas] })).rejects.toThrow("Please sign in again.");
  expect(await teamFor(t, "tala")).toEqual([]);
});

test("a creature released after it was chosen drops out of the team when it is read", async () => {
  const t = emptyGame();
  const tala = await newPlayer(t, "tala");
  const [a, b, c] = [await give(t, "tala"), await give(t, "tala"), await give(t, "tala")];
  await tala.mutation(api.team.choose, { creatureIds: [a, b, c] });

  await t.run((ctx) => ctx.db.patch(b, { releasedAt: 9 }));

  // The others keep their order and close the gap.
  expect(await teamFor(t, "tala")).toEqual([a, c]);
  expect(await positions(tala)).toEqual({ [a]: 1, [c]: 2 });
});

test("a creature that is no longer theirs, or no longer exists, drops out of the team when it is read", async () => {
  const t = emptyGame();
  const tala = await newPlayer(t, "tala");
  const luis = await newPlayer(t, "luis");
  const [a, b, c] = [await give(t, "tala"), await give(t, "tala"), await give(t, "tala")];
  await tala.mutation(api.team.choose, { creatureIds: [a, b, c] });

  await t.run(async (ctx) => {
    const players = await ctx.db.query("players").collect();
    await ctx.db.patch(a, { ownerId: players.find((player) => player.displayName === "luis")!._id });
    await ctx.db.delete(c);
  });

  expect(await teamFor(t, "tala")).toEqual([b]);
  expect(await positions(tala)).toEqual({ [b]: 1 });
  // It is not in the new owner's team either, until they choose it.
  expect(await teamFor(t, "luis")).toEqual([]);
  expect(await positions(luis)).toEqual({ [a]: null });
});

test("a team that has lost every creature reads as empty, and the next choice puts the saved list right", async () => {
  const t = emptyGame();
  const tala = await newPlayer(t, "tala");
  const [a, b] = [await give(t, "tala"), await give(t, "tala")];
  await tala.mutation(api.team.choose, { creatureIds: [a] });
  await t.run((ctx) => ctx.db.patch(a, { releasedAt: 9 }));
  expect(await teamFor(t, "tala")).toEqual([]);

  await tala.mutation(api.team.choose, { creatureIds: [b] });

  expect(await teamFor(t, "tala")).toEqual([b]);
  const [player] = await t.run((ctx) => ctx.db.query("players").collect());
  expect(player.teamIds).toEqual([b satisfies Id<"creatures">]);
});
