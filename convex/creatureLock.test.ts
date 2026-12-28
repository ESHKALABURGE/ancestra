// @vitest-environment edge-runtime
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { api } from "./_generated/api";
import type { Doc, Id } from "./_generated/dataModel";
import { teamForFight } from "./battles";
import { BREEDING_SETTINGS } from "./breedingSettings";
import { CHOOSE_A_TEAM, levelToUse } from "./creatureLock";
import { UNLOCKS } from "./standIns";
import { emptyGame, playerWithStarter, setTotalLevel, winOpenFight } from "./test.setup";
import { START, WORLD } from "./world";

const HOUR = 60 * 60 * 1000;
const NOON = Date.parse("2026-12-28T12:00:00+08:00");
beforeEach(() => {
  vi.useFakeTimers({ now: NOON, toFake: ["Date"] });
  // No step in this file starts a fight by itself.
  vi.spyOn(Math, "random").mockReturnValue(0.99);
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

type Game = ReturnType<typeof emptyGame>;
const { level } = UNLOCKS["locked-region"];
const LOCKED = `This creature is locked. You can use it again at total level ${level}.`;

const player = (t: Game) => t.run(async (ctx) => (await ctx.db.query("players").first())!);
const setPlayer = async (t: Game, change: Partial<Doc<"players">>) => {
  const { _id } = await player(t);
  await t.run((ctx) => ctx.db.patch(_id, change));
};
const allCreatures = (t: Game) => t.run((ctx) => ctx.db.query("creatures").collect());

/** Puts a creature straight into the database: by default one caught in region 3. It has the same parts as the starter. */
async function give(t: Game, change: Partial<Doc<"creatures">> = {}) {
  const { _id: ownerId } = await player(t);
  const [{ genes }] = await allCreatures(t);
  return t.run((ctx) =>
    ctx.db.insert("creatures", {
      ownerId, genes, origin: "captured", parentIds: [], regionIds: ["locked-region"], breedCount: 0, createdAt: 1, ...change,
    }),
  );
}

/**
 * A player who has region 3's level only because of the one task they ticked last. They own their starter, a creature
 * caught in region 3 and its child, and one caught in region 2.
 */
async function onOneTask(t: Game) {
  const tala = await playerWithStarter(t, "tala");
  await setTotalLevel(t, "tala", level);
  await t.run(async (ctx) => {
    const running = (await ctx.db.query("playerLifeSkills").first())!;
    await ctx.db.patch(running._id, { xp: running.xp - 1 });
  });
  const tick = () => tala.mutation(api.tasks.tick, { taskId: "sample-running" });
  await tick();
  const [starter] = (await player(t)).teamIds as Id<"creatures">[];
  const caught = await give(t);
  const child = await give(t, { origin: "bred", parentIds: [starter, caught] });
  const other = await give(t, { regionIds: ["region-2"] });
  await setPlayer(t, { energy: 500 });
  const entry = async () => {
    const entries = await t.run((ctx) => ctx.db.query("activityLogs").collect());
    return { entryId: entries.find((one) => one.removedAt === undefined)!._id };
  };
  const remove = async () => void (await tala.mutation(api.tasks.remove, await entry()));
  /** What the player is told before they confirm. */
  const warning = async () => (await tala.query(api.tasks.removalEffects, await entry()))!;
  const choose = (...creatureIds: string[]) => tala.mutation(api.team.choose, { creatureIds });
  return { tala, tick, remove, warning, choose, starter, caught, child, other };
}

test("only creatures from a region that needs a level can ever lock", () => {
  expect(levelToUse({ regionIds: [] })).toBe(0);
  expect(levelToUse({})).toBe(0);
  expect(levelToUse({ regionIds: ["region-1", "region-2"] })).toBe(0);
  expect(levelToUse({ regionIds: ["region-1", "locked-region"] })).toBe(level);
  expect(WORLD.filter(({ access }) => access.kind === "gated").map(({ id }) => id)).toEqual(["locked-region"]);
});

test("losing the level takes the region's creatures and their children out of the team, and keeps all of them", async () => {
  const t = emptyGame();
  const { tala, tick, remove, warning, choose, starter, caught, child, other } = await onOneTask(t);
  await choose(caught, starter, child);
  const before = await allCreatures(t);
  const lockedOnes = async () => (await tala.query(api.creatures.list, {}))!.filter((one) => one.locked !== null);
  expect(await lockedOnes()).toEqual([]);
  expect((await warning()).locks).toMatchObject([
    { id: caught, className: "Emberoth", level },
    { id: child, className: "Emberoth", level },
  ]);
  await remove();
  expect((await lockedOnes()).map((one) => [one.id, one.locked]).sort()).toEqual([[caught, LOCKED], [child, LOCKED]].sort());
  expect((await player(t)).teamIds).toEqual([starter]);
  expect(await allCreatures(t)).toEqual(before);

  await expect(choose(caught)).rejects.toThrow(LOCKED);
  await expect(choose(starter, child)).rejects.toThrow(LOCKED);
  const grandchild = await give(t, { origin: "bred", parentIds: [child, other] });
  await expect(choose(grandchild)).rejects.toThrow(LOCKED);
  await choose(starter, other);

  // They work again with the level, and the player puts them back themselves.
  await tick();
  expect((await player(t)).teamIds).toEqual([starter, other]);
  await choose(caught, child);
  expect((await player(t)).teamIds).toEqual([caught, child]);
});

test("a player whose whole team locked cannot take a step until they choose a creature that can fight", async () => {
  const t = emptyGame();
  const { tala, remove, choose, starter, caught } = await onOneTask(t);
  await choose(caught);
  await remove();
  expect((await player(t)).teamIds).toEqual([]);
  expect(await tala.query(api.walk.here, {})).toMatchObject({ canMove: false, needsTeam: CHOOSE_A_TEAM });
  await expect(tala.mutation(api.walk.move, { direction: "up" })).rejects.toThrow(CHOOSE_A_TEAM);
  expect((await player(t)).position).toEqual(START);

  await choose(starter);
  expect(await tala.query(api.walk.here, {})).toMatchObject({ canMove: true, needsTeam: null });
  await tala.mutation(api.walk.move, { direction: "up" });
  expect((await player(t)).position).not.toEqual(START);
});

test("a fight that is going is finished with the same team, and then the locked creature leaves it", async () => {
  const t = emptyGame();
  const { tala, remove, choose, starter, caught } = await onOneTask(t);
  await choose(caught, starter);
  const { _id: playerId, position, teamIds } = await player(t);
  const fightId = await t.run((ctx) =>
    ctx.db.insert("encounters", { playerId, kind: "wild", encounterRef: "none", position, teamIds, seed: 1, startedAt: NOON }),
  );
  await remove();
  expect((await player(t)).teamIds).toEqual([caught, starter]);
  const fighting = await t.run(async (ctx) => {
    const team = await teamForFight(ctx, (await ctx.db.get(playerId))!, (await ctx.db.get(fightId))!);
    return team.map((creature) => creature._id);
  });
  expect(fighting).toEqual([caught, starter]);

  await winOpenFight(t, "tala");
  expect((await player(t)).teamIds).toEqual([starter]);
});

test("a locked creature cannot breed, and nothing is taken for trying", async () => {
  const t = emptyGame();
  const { tala, tick, remove, caught, child, other } = await onOneTask(t);
  await remove();
  // Breeding itself is still open at this level.
  expect(level - 1).toBeGreaterThanOrEqual(UNLOCKS.breeding.level);
  const before = { energy: (await player(t)).energy, creatures: await allCreatures(t) };
  for (const pair of [{ firstId: caught, secondId: other }, { firstId: other, secondId: child }]) {
    expect(await tala.query(api.breeding.pair, pair)).toMatchObject({ mayBreed: false, reason: LOCKED });
    await expect(tala.mutation(api.breeding.start, pair)).rejects.toThrow(LOCKED);
  }
  expect({ energy: (await player(t)).energy, creatures: await allCreatures(t) }).toEqual(before);
  await tick();
  expect(await tala.query(api.breeding.pair, { firstId: caught, secondId: other })).toMatchObject({ mayBreed: true });
});

test("an egg whose child would be locked stops its timer and carries on later, while other eggs go on", async () => {
  const t = emptyGame();
  const { tala, tick, remove, warning, choose, starter, caught, other } = await onOneTask(t);
  const hatches = BREEDING_SETTINGS.hatchHoursCommonest * HOUR;
  const slow = await tala.mutation(api.breeding.start, { firstId: caught, secondId: starter });
  const plain = await tala.mutation(api.breeding.start, { firstId: other, secondId: starter });
  const eggs = async () => {
    const { nests } = (await tala.query(api.breeding.nests, {}))!;
    return [slow, plain].map(({ eggId }) => nests.find(({ egg }) => egg?.id === eggId)!.egg!);
  };

  // Half way through, the level is lost.
  vi.setSystemTime(NOON + hatches / 2);
  expect((await warning()).stopsEggs).toEqual([slow.nest]);
  await remove();
  const [paused, going] = await eggs();
  expect(Math.abs(paused.pausedWithLeft! - hatches / 2)).toBeLessThan(1000);
  expect(paused.pausedReason).toBe(`The creature inside comes from a region you lost. The egg goes on at total level ${level}.`);
  expect(going).toMatchObject({ pausedWithLeft: null, pausedReason: null });

  // Long after both should have hatched, only the other one has.
  vi.setSystemTime(NOON + 3 * hatches);
  await expect(tala.mutation(api.breeding.collect, { eggId: slow.eggId })).rejects.toThrow("not hatched");
  await tala.mutation(api.breeding.collect, { eggId: plain.eggId });

  // With the level back it needs the half it had left.
  await tick();
  vi.setSystemTime(NOON + 3 * hatches + hatches / 2 - 60_000);
  await expect(tala.mutation(api.breeding.collect, { eggId: slow.eggId })).rejects.toThrow("not hatched");
  vi.setSystemTime(NOON + 3 * hatches + hatches / 2 + 60_000);
  const { creatureId } = await tala.mutation(api.breeding.collect, { eggId: slow.eggId });

  // An egg that had hatched, or that was collected, is not in the warning. The child came from region 3 too, so it locks like its parent.
  expect(await warning()).toMatchObject({ stopsEggs: [], locks: [{ id: caught }, {}, { id: creatureId }] });
  await remove();
  await expect(choose(creatureId)).rejects.toThrow(LOCKED);
});
