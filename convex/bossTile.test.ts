// @vitest-environment edge-runtime
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import lockedRegion from "../content/regions/locked-region.json";
import { BODY_PARTS, type Creature } from "../packages/contracts/src/index.ts";
import type { Direction } from "../packages/game-rules/src/walking.ts";
import { api } from "./_generated/api";
import type { Doc } from "./_generated/dataModel";
import { BOSS_ENTRY_ENERGY as PRICE } from "./bossSettings";
import { TEST_BOSS_ENCOUNTERS } from "./test.bossEncounters";
import { emptyGame, newPlayer } from "./test.setup";
import { UNLOCKS } from "./unlocks";

/** What a player in these tests starts with: enough for the fight and for a few steps, at 1 energy each. */
const PURSE = PRICE + 25;

// The boss's tile (card #381, docs/design/world.md section 2.2). The boss is the made-up one that only tests use,
// under the name the map gives its boss. `ready.bosses` is the whole list of bosses, so a test can empty it.
const ready = vi.hoisted(() => ({ bosses: [] as unknown[] }));
vi.mock("./bossEncounters", () => ({ BOSS_ENCOUNTERS: ready.bosses }));
vi.mock("./classes", async () => ({ CLASSES: (await import("./test.classes")).TEST_CLASSES }));
vi.mock("./encounterTables", () => ({ ENCOUNTER_TABLES: [] }));
vi.mock("../packages/game-rules/src/encounter/boss-limits.ts", async (importOriginal) =>
  (await import("./test.bossEncounters")).withTestBossLimits(await importOriginal<typeof import("../packages/game-rules/src/encounter/boss-limits.ts")>()),
);

const BOSS = "region-2-boss";
/** With the dice here, no step starts a wild fight. */
const NO_WILD_FIGHT = 0.99;
const bossMap = { region: { x: 0, y: 1 }, map: { x: 0, y: 1 } };
const bossTile = { ...bossMap, tile: { x: 7, y: 5 } };
const besideIt = { ...bossMap, tile: { x: 7, y: 6 } };
const wayIntoRegion3 = { region: { x: 0, y: 1 }, map: { x: 1, y: 0 }, tile: { x: 7, y: 0 } };

beforeEach(() => {
  ready.bosses.splice(0, Infinity, { ...(TEST_BOSS_ENCOUNTERS[0] as object), id: BOSS });
  vi.spyOn(Math, "random").mockReturnValue(NO_WILD_FIGHT);
});
afterEach(() => vi.restoreAllMocks());

const redGenes = Object.fromEntries(
  BODY_PARTS.map((part) => [part, { skillId: `placeholder-red-${part}-1`, ex: false, exPoints: 0 }]),
) as Creature["genes"];

/** A player one step below the boss's tile, with a team of made-up red creatures. Three of them beat this boss, and one does not. */
async function belowTheBoss({ team = 3, energy = PURSE } = {}) {
  const t = emptyGame();
  const tala = await newPlayer(t, "tala");
  const player = () => t.run(async (ctx) => (await ctx.db.query("players").first())!);
  const set = async (change: Partial<Doc<"players">>) => {
    const { _id } = await player();
    await t.run((ctx) => ctx.db.patch(_id, change));
  };
  const { _id: ownerId } = await player();
  const teamIds = await t.run((ctx) =>
    Promise.all(
      Array.from({ length: team }, () =>
        ctx.db.insert("creatures", { ownerId, genes: redGenes, origin: "captured", parentIds: [], breedCount: 0, createdAt: 1 }),
      ),
    ),
  );
  await set({ teamIds, position: besideIt, energy });
  const fights = () => t.run((ctx) => ctx.db.query("encounters").collect());
  const here = async () => (await tala.query(api.walk.here, {}))!;
  const step = (direction: Direction) => tala.mutation(api.walk.move, { direction });
  /** Presses Fight, with the dice that decide who wins in these tests. */
  const fight = async () => {
    vi.mocked(Math.random).mockReturnValue(3 / 2 ** 32);
    return tala.mutation(api.bossTile.fight, {}).finally(() => vi.mocked(Math.random).mockReturnValue(NO_WILD_FIGHT));
  };
  /** Plays the open fight to its end with the first attack on offer each time. */
  const play = async (encounterId: Doc<"encounters">["_id"]) => {
    for (let count = 0; count < 300; count += 1) {
      const view = await tala.query(api.battles.view, { encounterId });
      if (view?.status !== "going") return view?.status === "over" ? view.result : null;
      const { moves } = view.turn!;
      const move = moves.find(({ skillId }) => skillId.includes("-arms-")) ?? moves.find(({ targets }) => targets)!;
      await tala.mutation(api.battles.move, { skillId: move.skillId, targetId: move.targets![0] });
    }
    throw new Error("The fight did not end.");
  };
  return { t, tala, player, set, fights, here, step, fight, play };
}

test("stepping onto the boss's tile offers the fight with its price, and walking on costs nothing more", async () => {
  const { player, fights, here, step } = await belowTheBoss();
  expect((await here()).bossOffer).toBeNull();
  await step("up");
  expect(await here()).toMatchObject({ position: bossTile, fight: null, canMove: true, bossOffer: { energy: PRICE, canPay: true } });
  expect(await fights()).toEqual([]);
  await step("up");
  expect((await here()).bossOffer).toBeNull();
  expect(await player()).toMatchObject({ energy: PURSE - 2 });
  expect(await fights()).toEqual([]);
});

test("choosing to fight opens the boss's fight where the player stands, and charges its price once", async () => {
  const { tala, player, fights, here, step, fight } = await belowTheBoss();
  await step("up");
  const { encounterId } = await fight();
  const { _id: playerId, teamIds } = await player();
  expect(await fights()).toMatchObject([{ _id: encounterId, playerId, kind: "boss", encounterRef: BOSS, position: bossTile, teamIds }]);
  expect(await tala.query(api.battles.view, {})).toMatchObject({ status: "going", kind: "boss" });
  expect(await here()).toMatchObject({ fight: { kind: "boss" }, canMove: false, bossOffer: null });

  await expect(fight()).rejects.toThrow("Finish your fight first.");
  await tala.mutation(api.battles.start, {});
  expect(await player()).toMatchObject({ energy: PURSE - 1 - PRICE });
  expect(await fights()).toHaveLength(1);
});

test("a player without enough energy is told so before anything starts, and nothing is saved or charged", async () => {
  const { t, player, fights, here, step, fight } = await belowTheBoss({ energy: PRICE });
  await step("up");
  expect((await here()).bossOffer).toEqual({ energy: PRICE, canPay: false });
  const before = await player();
  await expect(fight()).rejects.toThrow(`Fighting this boss costs ${PRICE} energy and you have ${PRICE - 1}. Earn more energy first.`);
  expect(await player()).toEqual(before);
  expect(await fights()).toEqual([]);
  expect(await t.run((ctx) => ctx.db.query("battles").collect())).toEqual([]);
  await step("up");
});

test("a player with no team is told so, and nothing is saved or charged", async () => {
  const { player, fights, step, fight } = await belowTheBoss({ team: 0 });
  await step("up");
  await expect(fight()).rejects.toThrow("You need a creature in your team");
  expect(await player()).toMatchObject({ energy: PURSE - 1 });
  expect(await fights()).toEqual([]);
});

test("while no boss is ready the tile does nothing, and the player walks on as normal", async () => {
  const { player, fights, here, step, fight } = await belowTheBoss();
  // No boss at all, and one that does not pass its check.
  for (const bosses of [[], [{ id: BOSS, creatures: [] }]]) {
    ready.bosses.splice(0, Infinity, ...bosses);
    await step("up");
    expect(await here()).toMatchObject({ position: bossTile, fight: null, canMove: true, bossOffer: null });
    await expect(fight()).rejects.toThrow("There is no boss to fight here.");
    await step("down");
  }
  expect(await player()).toMatchObject({ position: besideIt, energy: PURSE - 4, bossesBeaten: [] });
  expect(await fights()).toEqual([]);
});

test("a player in a draft against another player is offered no boss fight and cannot start one, until it is over (#377)", async () => {
  const { t, tala, player, fights, here, step, fight } = await belowTheBoss();
  await step("up");
  expect((await here()).bossOffer).not.toBeNull();

  const luis = await newPlayer(t, "luis");
  const { teamIds } = await player();
  const luisId = await t.run(async (ctx) => {
    const { _id: ownerId } = (await ctx.db.query("players").collect()).find((one) => one.displayName === "luis")!;
    await ctx.db.insert("creatures", { ownerId, genes: redGenes, origin: "captured", parentIds: [], breedCount: 0, createdAt: 1 });
    return ownerId;
  });
  const { challengeId } = await tala.mutation(api.challenges.send, { playerId: luisId, size: 1, wager: 0 });
  await luis.mutation(api.challenges.accept, { challengeId, wager: 0 });
  await luis.mutation(api.draft.check, {});
  const { energy } = await player();
  expect(await here()).toMatchObject({ contest: { kind: "draft" }, bossOffer: null });
  await expect(fight()).rejects.toThrow("You are in a draft.");
  expect(await fights()).toEqual([]);
  expect(await player()).toMatchObject({ energy, teamIds });

  await luis.mutation(api.draft.leave, {});
  expect((await here()).bossOffer).not.toBeNull();
  await fight();
  expect(await fights()).toMatchObject([{ kind: "boss" }]);
});

test("the boss cannot be fought from any other tile", async () => {
  const { player, fights, fight } = await belowTheBoss();
  await expect(fight()).rejects.toThrow("There is no boss to fight here.");
  expect(await player()).toMatchObject({ energy: PURSE });
  expect(await fights()).toEqual([]);
});

test("winning from the tile is saved, and opens the way into region 3 for a player with the level", async () => {
  const { t, tala, player, set, here, step, fight, play } = await belowTheBoss({ energy: PURSE + PRICE });
  await t.run(async (ctx) => {
    const { _id: playerId } = (await ctx.db.query("players").first())!;
    await ctx.db.insert("playerLifeSkills", { playerId, lifeSkillId: "running", xp: 1_000_000 });
  });
  const region3 = async () => (await tala.query(api.walk.worldMap, {}))!.regions.find(({ id }) => id === "locked-region")!;
  await step("up");
  expect(await region3()).toMatchObject({ open: false, gate: { bossBeaten: false } });

  const { encounterId } = await fight();
  expect(await play(encounterId)).toBe("win");
  expect((await player()).bossesBeaten).toEqual([BOSS]);
  expect(await region3()).toMatchObject({ open: true, gate: { bossBeaten: true } });

  // The escorts come first. After that the boss is still there, at the same price, from the player's next day.
  expect((await here()).bossOffer).toBeNull();
  await expect(fight()).rejects.toThrow("Try or leave the wild creatures you beat first.");
  await tala.mutation(api.capture.leaveRest, { encounterId });
  expect((await here()).bossOffer).toEqual({ energy: PRICE, canPay: true, opensAgainAt: "03:00" });

  await set({ position: wayIntoRegion3 });
  await step("up");
  expect((await here()).regionLabel).toBe(lockedRegion.label);
});

test("a boss beaten today is offered again tomorrow, and pressing Fight before then saves and charges nothing", async () => {
  vi.useFakeTimers({ now: Date.parse("2026-12-28T12:00:00+08:00"), toFake: ["Date"] });
  try {
    const { tala, player, set, fights, here, step, fight, play } = await belowTheBoss();
    await step("up");
    const { encounterId } = await fight();
    expect(await play(encounterId)).toBe("win");
    await tala.mutation(api.capture.leaveRest, { encounterId });

    const { energy } = await player();
    await expect(fight()).rejects.toThrow("You have already fought this boss today. You can fight it again from 03:00");
    expect(await fights()).toHaveLength(1);
    expect(await player()).toMatchObject({ energy });

    vi.setSystemTime(Date.parse("2026-12-29T03:00:00+08:00"));
    // A new day starts with no energy, so they earn some first.
    expect((await here()).bossOffer).toEqual({ energy: PRICE, canPay: false });
    await tala.mutation(api.team.choose, { creatureIds: (await player()).teamIds });
    await set({ energy: PURSE });
    expect((await here()).bossOffer).toEqual({ energy: PRICE, canPay: true });
    await fight();
    expect(await fights()).toHaveLength(2);
  } finally {
    vi.useRealTimers();
  }
});

test("losing to the boss saves no win, keeps the price and leaves region 3 shut", async () => {
  const { player, set, here, step, fight, play } = await belowTheBoss({ team: 1 });
  await step("up");
  const { encounterId } = await fight();
  vi.spyOn(Math, "random").mockReturnValue(0);
  expect(await play(encounterId)).toBe("loss");
  expect(await player()).toMatchObject({ bossesBeaten: [], energy: PURSE - 1 - PRICE, position: { tile: { x: 7, y: 7 } } });
  expect((await here()).bossOffer).toBeNull();
  await set({ position: wayIntoRegion3 });
  await expect(step("up")).rejects.toThrow(`It opens at total level ${UNLOCKS["locked-region"].level} and after you beat the boss`);
});
