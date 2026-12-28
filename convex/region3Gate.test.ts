// @vitest-environment edge-runtime
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import lockedRegion from "../content/regions/locked-region.json";
import { BODY_PARTS, type Creature, LIFE_SKILL_IDS } from "../packages/contracts/src/index.ts";
import type { Direction } from "../packages/game-rules/src/walking.ts";
import { api } from "./_generated/api";
import { newKey, seal, type SealedFile } from "./sealedFile.ts";
import { TEST_BOSS_ENCOUNTERS } from "./test.bossEncounters";
import { emptyGame, newPlayer } from "./test.setup";
import { UNLOCKS } from "./unlocks";

// The whole way into region 3 (card #116, D-32): the total level, and a win over the boss that guards it. The boss
// is the made-up one that only tests use. Here it is a sealed file, opened by the server as the real one will be.
const sealed = vi.hoisted(() => ({ bosses: {} as Record<string, SealedFile> }));
vi.mock("./bosses", async (importOriginal) => {
  const real = await importOriginal<typeof import("./bosses")>();
  return { ...real, openBoss: (bossRef: string) => real.openBoss(bossRef, sealed.bosses) };
});
vi.mock("./classes", async () => ({ CLASSES: (await import("./test.classes")).TEST_CLASSES }));
vi.mock("./encounterTables", () => ({ ENCOUNTER_TABLES: [] }));
vi.mock("../packages/game-rules/src/encounter/boss-limits.ts", async (importOriginal) =>
  (await import("./test.bossEncounters")).withTestBossLimits(await importOriginal<typeof import("../packages/game-rules/src/encounter/boss-limits.ts")>()),
);
// The practice boss has the same name and comes first in the practice world, so here there is none.
vi.mock("./bossEncounters", () => ({ BOSS_ENCOUNTERS: [] }));

const BOSS = "region-2-boss";
const { level: LEVEL } = UNLOCKS["locked-region"];
const NEEDS_BOTH = `That region is locked. It opens at total level ${LEVEL} and after you beat the boss that guards it.`;
const NEEDS_LEVEL = `That region is locked. It opens at total level ${LEVEL}.`;
const region2 = { x: 0, y: 1 };
const region3 = { x: 0, y: 0 };
const bossMap = { region: region2, map: { x: 0, y: 1 } };
/** The map of region 2 with the way into region 3 in the middle of its top edge. */
const gateMap = { region: region2, map: { x: 1, y: 0 } };
/** With the dice here, no step starts a wild fight. */
const NO_WILD_FIGHT = 0.99;

beforeEach(async () => {
  const key = newKey();
  vi.stubEnv("BOSS_FILE_KEY", key);
  sealed.bosses = { [BOSS]: await seal({ ...(TEST_BOSS_ENCOUNTERS[0] as object), id: BOSS }, key) };
  vi.spyOn(Math, "random").mockReturnValue(NO_WILD_FIGHT);
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

const redGenes = Object.fromEntries(
  BODY_PARTS.map((part) => [part, { skillId: `placeholder-red-${part}-1`, ex: false, exPoints: 0 }]),
) as Creature["genes"];

/** A player at the entrance of the boss's map, who has been to the gate's map too, with a team that can beat the made-up boss. */
async function aTraveller() {
  const t = emptyGame();
  const tala = await newPlayer(t, "tala");
  const player = () => t.run(async (ctx) => (await ctx.db.query("players").first())!);
  const { _id: playerId } = await player();
  const teamIds = await t.run((ctx) =>
    Promise.all(
      [1, 2, 3].map(() =>
        ctx.db.insert("creatures", { ownerId: playerId, genes: redGenes, origin: "captured", parentIds: [], breedCount: 0, createdAt: 1 }),
      ),
    ),
  );
  await t.run((ctx) =>
    ctx.db.patch(playerId, { teamIds, energy: 200, position: { ...bossMap, tile: { x: 7, y: 7 } }, visitedMaps: ["0,1/0,1", "0,1/1,0"] }),
  );
  const setTotalLevel = async (total: number) => {
    const { levelFromXp } = await import("../packages/game-rules/src/levels.ts");
    let xp = 0;
    while (levelFromXp(xp).level + LIFE_SKILL_IDS.length - 1 < total) xp += 5;
    await t.run(async (ctx) => {
      const row = await ctx.db.query("playerLifeSkills").first();
      if (row) await ctx.db.patch(row._id, { xp });
      else await ctx.db.insert("playerLifeSkills", { playerId, lifeSkillId: "running", xp });
    });
  };
  const here = async () => (await tala.query(api.walk.here, {}))!;
  const walk = async (direction: Direction, steps: number) => {
    for (let taken = 0; taken < steps; taken += 1) await tala.mutation(api.walk.move, { direction });
  };
  /** Travels to the gate's map and walks to its top edge, one step from region 3. */
  const toTheGate = async () => {
    await tala.mutation(api.walk.travel, gateMap);
    await walk("up", 7);
  };
  const beatTheBoss = async () => {
    await walk("up", 2);
    vi.mocked(Math.random).mockReturnValue(3 / 2 ** 32);
    const { encounterId } = await tala.mutation(api.bossTile.fight, {});
    vi.mocked(Math.random).mockReturnValue(NO_WILD_FIGHT);
    for (let count = 0; count < 300; count += 1) {
      const view = await tala.query(api.battles.view, { encounterId });
      if (view?.status !== "going") {
        expect(view).toMatchObject({ status: "over", result: "win" });
        await tala.mutation(api.capture.leaveRest, { encounterId });
        return encounterId;
      }
      const { moves } = view.turn!;
      const move = moves.find(({ skillId }) => skillId.includes("-arms-")) ?? moves.find(({ targets }) => targets)!;
      await tala.mutation(api.battles.move, { skillId: move.skillId, targetId: move.targets![0] });
    }
    throw new Error("The fight did not end.");
  };
  const region3OnTheMap = async () => (await tala.query(api.walk.worldMap, {}))!.regions.find(({ id }) => id === "locked-region")!;
  return { t, tala, player, setTotalLevel, here, walk, toTheGate, beatTheBoss, region3OnTheMap };
}

test("region 3 opens only once a player has the level and has beaten its boss, and shuts again if the level is lost", async () => {
  const { tala, setTotalLevel, here, walk, toTheGate, beatTheBoss, region3OnTheMap } = await aTraveller();

  // The level alone does not open it.
  await setTotalLevel(LEVEL);
  await toTheGate();
  await expect(walk("up", 1)).rejects.toThrow(NEEDS_BOTH);
  expect(await region3OnTheMap()).toMatchObject({ open: false, gate: { level: LEVEL, bossBeaten: false } });

  // Nor does the boss alone.
  await setTotalLevel(LEVEL - 1);
  await tala.mutation(api.walk.travel, bossMap);
  await beatTheBoss();
  await toTheGate();
  await expect(walk("up", 1)).rejects.toThrow(NEEDS_LEVEL);
  expect(await region3OnTheMap()).toMatchObject({ open: false, gate: { bossBeaten: true } });

  // Both do.
  await setTotalLevel(LEVEL);
  expect(await region3OnTheMap()).toMatchObject({ open: true });
  await walk("up", 1);
  expect(await here()).toMatchObject({ regionLabel: lockedRegion.label, position: { region: region3, map: { x: 1, y: 2 } } });

  // A map there can now be travelled to, until the level is lost. The boss does not have to be beaten again.
  const inRegion3 = { region: region3, map: { x: 1, y: 2 } };
  await tala.mutation(api.walk.travel, gateMap);
  await setTotalLevel(LEVEL - 1);
  expect((await region3OnTheMap()).maps.every(({ travelCost }) => travelCost === null)).toBe(true);
  await expect(tala.mutation(api.walk.travel, inRegion3)).rejects.toThrow("That region is locked.");
  await setTotalLevel(LEVEL);
  await tala.mutation(api.walk.travel, inRegion3);
  expect((await here()).regionLabel).toBe(lockedRegion.label);
});

test("starting the boss fight opens its sealed file on the server, and nothing sealed reaches the browser before it is used", async () => {
  const { t, tala, walk } = await aTraveller();
  await walk("up", 2);
  const { encounterId } = await tala.mutation(api.bossTile.fight, {});
  const { creatures, ownSkills } = TEST_BOSS_ENCOUNTERS[0] as { creatures: { genes: Creature["genes"] }[]; ownSkills: { id: string }[] };
  const saved = await t.run(async (ctx) => (await ctx.db.query("battles").first())!);
  expect(saved.wild.map(({ genes }) => genes)).toEqual(creatures.map(({ genes }) => genes));

  const view = await tala.query(api.battles.view, { encounterId });
  const used = JSON.stringify((view as { events: unknown[] }).events);
  for (const { id } of ownSkills) if (!used.includes(id)) expect(JSON.stringify(view)).not.toContain(id);
});

test("a boss file this server cannot open is not ready: the tile does nothing, and nobody is told or logged why", async () => {
  const said = (["log", "warn", "error"] as const).map((kind) => vi.spyOn(console, kind));
  const { t, tala, player, here, walk } = await aTraveller();
  await walk("up", 2);
  expect((await here()).bossOffer).not.toBeNull();
  // The wrong key, no key, and what is inside not being a boss at all.
  const key = newKey();
  const notABoss = await seal("not a boss", key);
  const broken: [string, Record<string, SealedFile>][] = [
    [newKey(), sealed.bosses],
    ["", sealed.bosses],
    [key, { [BOSS]: notABoss }],
    [key, {}],
  ];
  for (const [wrongKey, bosses] of broken) {
    vi.stubEnv("BOSS_FILE_KEY", wrongKey);
    sealed.bosses = bosses;
    expect(await here()).toMatchObject({ canMove: true, bossOffer: null });
    await expect(tala.mutation(api.bossTile.fight, {})).rejects.toThrow("There is no boss to fight here.");
    await walk("down", 1);
    await walk("up", 1);
  }
  // Only the ten steps were paid for.
  expect(await player()).toMatchObject({ energy: 190 });
  expect(await t.run((ctx) => ctx.db.query("encounters").collect())).toEqual([]);
  for (const spy of said) expect(spy).not.toHaveBeenCalled();
});
