// @vitest-environment edge-runtime
import { afterEach, expect, test, vi } from "vitest";
import { encounterSchema } from "../packages/contracts/src/index.ts";
import { findMap } from "../packages/game-rules/src/worldMap.ts";
import type { Doc } from "./_generated/dataModel";
import { api, internal } from "./_generated/api";
import { BOSS_ENTRY_ENERGY } from "./bossSettings";
import { finishFight, openFight } from "./fightEnd";
import { emptyGame, newPlayer, playerWithStarter, winOpenFight } from "./test.setup";
import { WORLD } from "./world";

// These tests are about a fight before and after its battle, so its creatures do not matter and there is no table.
vi.mock("./encounterTables", () => ({ ENCOUNTER_TABLES: [] }));
vi.mock("./bossEncounters", () => ({ BOSS_ENCOUNTERS: [] }));

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

const place = { region: { x: 1, y: 1 }, map: { x: 1, y: 1 }, tile: { x: 2, y: 2 } };
/** A player two steps into a map with an open fight, started the real way: by walking with the dice at 0. */
async function inAFight(change: Partial<Doc<"players">> = {}) {
  const t = emptyGame();
  const tala = await playerWithStarter(t, "tala");
  const player = () => t.run(async (ctx) => (await ctx.db.query("players").first())!);
  const { _id } = await player();
  await t.run((ctx) => ctx.db.patch(_id, { energy: 20, position: { ...place, tile: { x: 1, y: 2 } } }));
  vi.spyOn(Math, "random").mockReturnValue(0);
  await tala.mutation(api.walk.move, { direction: "right" });
  await t.run((ctx) => ctx.db.patch(_id, change));
  const fights = () => t.run((ctx) => ctx.db.query("encounters").collect());
  return { t, tala, player, fights };
}

test("a step can start a fight, which carries the agreed fields and stops you walking", async () => {
  const { tala, player, fights } = await inAFight();
  const { _id: playerId, teamIds } = await player();
  expect(await fights()).toMatchObject([{ playerId, kind: "wild", position: place, teamIds }]);
  // The tile names the table: the start map has land here, and region 1 has two tables.
  expect((await fights())[0].encounterRef).toBe("region-1-land");
  expect(encounterSchema.safeParse((await fights())[0]).success).toBe(true);
  expect(await tala.query(api.walk.here, {})).toMatchObject({ fight: { kind: "wild" }, canMove: false });
  await expect(tala.mutation(api.walk.move, { direction: "up" })).rejects.toThrow("Finish your fight");
});

test("a player who owns no creature can still walk, and never meets a fight", async () => {
  const { t, tala, player, fights } = await inAFight();
  await winOpenFight(t, "tala");
  await t.run(async (ctx) => {
    await ctx.db.patch((await ctx.db.query("players").first())!._id, { teamIds: [], quietMovesLeft: 0 });
    await ctx.db.delete((await ctx.db.query("creatures").first())!._id);
  });
  await tala.mutation(api.walk.move, { direction: "right" });
  expect((await player()).position.tile).toEqual({ x: 3, y: 2 });
  expect(await fights()).toHaveLength(1);
});

test("no fight wins by itself: asking for it is refused and the fight stays open", async () => {
  const { tala, player, fights } = await inAFight();
  const before = await player();
  await expect(tala.mutation(api.fights.fight, {})).rejects.toThrow("There is nothing to fight here yet.");
  expect((await fights())[0].outcome).toBeUndefined();
  expect(await player()).toEqual(before);
  // The player is not stuck: they can run away.
  await tala.mutation(api.fights.runAway, {});
  expect((await fights())[0].outcome).toMatchObject({ result: "fled" });
});

test("after a win you stay put, and the fight cannot be finished twice", async () => {
  const { t, tala, player, fights } = await inAFight();
  await winOpenFight(t, "tala");
  expect(await player()).toMatchObject({ position: place, energy: 19, quietMovesLeft: 0 });
  expect((await fights())[0].outcome).toMatchObject({ result: "win", endedBy: "played" });
  await expect(tala.mutation(api.fights.fight, {})).rejects.toThrow("no fight");
  await tala.mutation(api.walk.move, { direction: "up" });
});

test("a loss sends you to one of the map's entrances, and the server's dice pick which (#371)", async () => {
  const { entrance, sideEntrances } = findMap(WORLD, place);
  for (const [roll, tile] of [[0, entrance], [0.3, sideEntrances[0]], [0.99, sideEntrances.at(-1)]] as const) {
    const { t, player } = await inAFight();
    const saved = await player();
    vi.spyOn(Math, "random").mockReturnValue(roll);
    await t.run(async (ctx) => finishFight(ctx, saved, (await openFight(ctx, saved._id))!, "loss", "played"));
    expect(await player()).toMatchObject({ position: { ...place, tile }, energy: 19 });
  }
});

test("running away costs 2 energy, and is refused without the energy", async () => {
  const rich = await inAFight();
  await rich.tala.mutation(api.fights.runAway, {});
  expect(await rich.player()).toMatchObject({ position: place, energy: 17 });
  expect((await rich.fights())[0].outcome).toMatchObject({ result: "fled" });

  const poor = await inAFight({ energy: 1 });
  await expect(poor.tala.mutation(api.fights.runAway, {})).rejects.toThrow("enough energy");
  expect((await poor.fights())[0].outcome).toBeUndefined();
});

test("a fight still open at the daily reset is a loss", async () => {
  vi.useFakeTimers({ now: Date.parse("2026-12-27T20:00:00+08:00"), toFake: ["Date"] });
  const { t, player, fights } = await inAFight();
  vi.setSystemTime(Date.parse("2026-12-28T03:00:00+08:00"));
  await t.mutation(internal.reset.endFinishedDays, {});
  expect((await fights())[0].outcome).toMatchObject({ result: "loss", endedBy: "reset" });
  expect(await player()).toMatchObject({ day: "2026-12-28", energy: 0, position: { tile: { x: 7, y: 7 } } });
});

test("beating a boss is remembered for the region gate", async () => {
  const { t, player } = await inAFight();
  await t.run(async (ctx) => {
    const fight = (await ctx.db.query("encounters").first())!;
    await ctx.db.patch(fight._id, { kind: "boss", encounterRef: "region-2-boss" });
  });
  await winOpenFight(t, "tala");
  expect((await player()).bossesBeaten).toEqual(["region-2-boss"]);
});

// ---------------------------------------------------------------------------------------------------------------
// What the app tells a player who was not watching
// ---------------------------------------------------------------------------------------------------------------

/** Leaves the player's open fight until their day has ended. Nobody has the app open. */
async function leftOverNight(t: ReturnType<typeof emptyGame>) {
  vi.setSystemTime(Date.parse("2026-12-28T03:00:00+08:00"));
  await t.mutation(internal.reset.endFinishedDays, {});
}
const EVENING = { now: Date.parse("2026-12-27T20:00:00+08:00"), toFake: ["Date" as const] };

test("a fight the daily reset ended is told, until the player has fought again", async () => {
  vi.useFakeTimers(EVENING);
  const { t, tala, player, fights } = await inAFight();
  expect(await tala.query(api.fights.endedWithoutYou, {})).toEqual([]);
  await leftOverNight(t);
  const [{ _id: id, position, teamIds }] = await fights();
  const endedAt = Date.parse("2026-12-28T03:00:00+08:00");
  expect(await tala.query(api.fights.endedWithoutYou, {})).toEqual([{ about: "fight", id, kind: "wild", endedAt, entryEnergy: 0 }]);

  // Once it has been told, no other phone or browser tells it again. Nobody else can say so for this player.
  const luis = await newPlayer(t, "luis");
  await luis.mutation(api.toldEndings.add, { ids: [id] });
  expect(await tala.query(api.fights.endedWithoutYou, {})).toHaveLength(1);
  const toldRow = async () => t.run(async (ctx) => (await ctx.db.query("toldEndings").collect()).at(-1)!._id);
  await tala.mutation(api.toldEndings.add, { ids: [id] });
  expect(await tala.query(api.fights.endedWithoutYou, {})).toEqual([]);
  const row = await toldRow();
  await t.run((ctx) => ctx.db.delete(row));

  // A newer fight that is still open hides nothing. One the player has finished was their own doing, and is the newest.
  const { _id: playerId } = await player();
  vi.setSystemTime(endedAt + 60_000);
  await t.run((ctx) =>
    ctx.db.insert("encounters", { playerId, kind: "wild", encounterRef: "region-1-land", position, teamIds, seed: 1, startedAt: Date.now() }),
  );
  expect(await tala.query(api.fights.endedWithoutYou, {})).toHaveLength(1);
  await winOpenFight(t, "tala");
  expect(await tala.query(api.fights.endedWithoutYou, {})).toEqual([]);
});

test("a boss fight the daily reset ended says what entering cost, only if it was entered", async () => {
  vi.useFakeTimers(EVENING);
  const { t, tala, player, fights } = await inAFight();
  const [{ _id: encounterId }] = await fights();
  await t.run((ctx) => ctx.db.patch(encounterId, { kind: "boss", encounterRef: "region-2-boss" }));
  await leftOverNight(t);
  expect(await tala.query(api.fights.endedWithoutYou, {})).toMatchObject([{ kind: "boss", entryEnergy: 0 }]);
  const { _id: playerId } = await player();
  await t.run((ctx) =>
    ctx.db.insert("battles", { encounterId, playerId, wild: [], sharpness: 0, bossId: "wild-1", battle: {}, events: [], randomDraws: 0 }),
  );
  expect(await tala.query(api.fights.endedWithoutYou, {})).toMatchObject([{ kind: "boss", entryEnergy: BOSS_ENTRY_ENERGY }]);
});

test("someone who is signed out is told nothing", async () => {
  expect(await emptyGame().query(api.fights.endedWithoutYou, {})).toBeNull();
});
