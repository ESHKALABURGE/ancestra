// @vitest-environment edge-runtime
import { expect, test } from "vitest";
import { BODY_PARTS, type Creature } from "../packages/contracts/src/index.ts";
import { api, internal } from "./_generated/api";
import type { Doc, Id } from "./_generated/dataModel";
import { regionsOfFight, regionsOfParents } from "./creatureRegions";
import { ENCOUNTER_TABLES } from "./encounterTables";
import { emptyGame, newPlayer, playerWithStarter } from "./test.setup";
import { WORLD } from "./world";


type Game = ReturnType<typeof emptyGame>;
const genes = Object.fromEntries(
  BODY_PARTS.map((part) => [part, { skillId: `emberoth-${part}-1`, ex: false, exPoints: 0 }]),
) as Creature["genes"];

const player = (t: Game) => t.run(async (ctx) => (await ctx.db.query("players").first())!);
const regionsOf = (t: Game, id: Id<"creatures">) => t.run(async (ctx) => (await ctx.db.get(id))!.regionIds ?? null);

/** Puts a creature straight into the database, by default one saved before it had any regions. */
async function give(t: Game, change: Partial<Doc<"creatures">>) {
  const { _id: ownerId } = await player(t);
  return t.run((ctx) =>
    ctx.db.insert("creatures", { ownerId, genes, origin: "captured", parentIds: [], breedCount: 0, createdAt: 1, ...change }),
  );
}

/** An older caught creature, with the won fight and the try it came from. The fight's place on the map is region 1. */
async function caughtIn(t: Game, kind: "wild" | "boss", encounterRef: string) {
  const { _id: playerId, position } = await player(t);
  const creatureId = await give(t, {});
  await t.run(async (ctx) => {
    const encounterId = await ctx.db.insert("encounters", { playerId, kind, encounterRef, position, teamIds: [], seed: 1, startedAt: 1 });
    await ctx.db.insert("captureAttempts", { encounterId, playerId, wildId: "w", boosts: 0, energySpent: 0, caught: true, creatureId, triedAt: 1 });
  });
  return creatureId;
}

test("every encounter table and every boss on the map belongs to a region in the world", () => {
  const ids = WORLD.map((region) => region.id);
  for (const { id, regionId } of ENCOUNTER_TABLES) {
    expect(ids).toContain(regionId);
    expect(regionsOfFight({ kind: "wild", encounterRef: id })).toEqual([regionId]);
  }
  for (const region of WORLD) {
    for (const { boss } of region.maps) {
      if (boss) expect(regionsOfFight({ kind: "boss", encounterRef: boss.bossRef })).toEqual([region.id]);
    }
  }
  expect(regionsOfFight({ kind: "wild", encounterRef: "gone" })).toBeUndefined();
  expect(regionsOfFight({ kind: "boss", encounterRef: "gone" })).toBeUndefined();
});

test("a child has every region of both parents once, and none at all while a parent's are not known", () => {
  const from = (...regionIds: string[]) => ({ regionIds });
  expect(regionsOfParents([from(), from()])).toEqual([]);
  expect(regionsOfParents([from("b"), from("a", "b")])).toEqual(["a", "b"]);
  expect(regionsOfParents([from("a"), {}])).toBeUndefined();
  expect(regionsOfParents([from("a"), null])).toBeUndefined();
});

test("a starter creature is saved with no region", async () => {
  const t = emptyGame();
  await playerWithStarter(t, "tala");
  const { teamIds } = await player(t);
  expect(await regionsOf(t, teamIds[0] as Id<"creatures">)).toEqual([]);
});

test("an egg hatches into a creature with the regions of both its parents, even when one has been released", async () => {
  const t = emptyGame();
  const tala = await newPlayer(t, "tala");
  const { _id: ownerId } = await player(t);
  const first = await give(t, { regionIds: ["region-2"], releasedAt: 2 });
  const second = await give(t, { origin: "bred", parentIds: [first, first], regionIds: ["locked-region", "region-2"] });
  const eggId = await t.run((ctx) =>
    ctx.db.insert("eggs", {
      ownerId,
      nest: 1,
      parentIds: [first, second],
      genes: Object.fromEntries(BODY_PARTS.map((part) => [part, `emberoth-${part}-1`])) as Doc<"eggs">["genes"],
      seed: 1,
      hatchesAt: 0,
    }),
  );
  const { creatureId } = await tala.mutation(api.breeding.collect, { eggId });
  expect(await regionsOf(t, creatureId)).toEqual(["locked-region", "region-2"]);
});

test("older creatures are filled in from their fight, parents before children, and running it again changes nothing", async () => {
  const t = emptyGame();
  await newPlayer(t, "tala");
  const starter = await give(t, { origin: "starter" });
  const wild = await caughtIn(t, "wild", "locked-region-land");
  const escort = await caughtIn(t, "boss", "region-2-boss");
  const child = await give(t, { origin: "bred", parentIds: [starter, wild] });
  const grandchild = await give(t, { origin: "bred", parentIds: [child, escort] });
  const plain = await give(t, { origin: "bred", parentIds: [starter, starter] });
  // One with no try saved, and its child: nobody can say where they come from, so neither is guessed.
  const lost = await give(t, {});
  const ofLost = await give(t, { origin: "bred", parentIds: [lost, wild] });

  expect(await t.mutation(internal.creatureRegions.fillIn, {})).toEqual({ filled: 6, unknown: 2 });
  expect(await regionsOf(t, starter)).toEqual([]);
  expect(await regionsOf(t, wild)).toEqual(["locked-region"]);
  expect(await regionsOf(t, escort)).toEqual(["region-2"]);
  expect(await regionsOf(t, child)).toEqual(["locked-region"]);
  expect(await regionsOf(t, grandchild)).toEqual(["locked-region", "region-2"]);
  expect(await regionsOf(t, plain)).toEqual([]);
  expect(await regionsOf(t, lost)).toBeNull();
  expect(await regionsOf(t, ofLost)).toBeNull();
  expect(await t.mutation(internal.creatureRegions.fillIn, {})).toEqual({ filled: 0, unknown: 2 });
});
