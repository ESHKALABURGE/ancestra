// @vitest-environment edge-runtime
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { BODY_PARTS, type Creature } from "../packages/contracts/src/index.ts";
import { api } from "./_generated/api";
import type { Doc, Id } from "./_generated/dataModel";
import { BREEDING_ENERGY_COST } from "./breedingSettings";
import { EGGS_PER_ECHO } from "./echoes";
import { TEST_BOSS_ENCOUNTERS } from "./test.bossEncounters";
import { emptyGame, newPlayerWithNothing, setTotalLevel } from "./test.setup";
import { ULTRAS } from "./ultras";
import { UNLOCKS } from "./unlocks";

// The awakened boss and its echo (docs/decisions/2027-01-01-the-awakened-boss.md). The boss here is the made-up one that
// only tests use, standing on the boss's tile of region 2 and marked as awakened.
const ready = vi.hoisted(() => ({ bosses: [] as unknown[] }));
vi.mock("./bossEncounters", () => ({ BOSS_ENCOUNTERS: ready.bosses }));
vi.mock("./classes", async () => ({ CLASSES: (await import("./test.classes")).TEST_CLASSES }));
vi.mock("./encounterTables", () => ({ ENCOUNTER_TABLES: [] }));
vi.mock("../packages/game-rules/src/encounter/boss-limits.ts", async (importOriginal) =>
  (await import("./test.bossEncounters")).withTestBossLimits(await importOriginal<typeof import("../packages/game-rules/src/encounter/boss-limits.ts")>()),
);

const BOSS = "region-2-boss";
const bossTile = { region: { x: 0, y: 1 }, map: { x: 0, y: 1 }, tile: { x: 7, y: 5 } };
const { level: LEVEL, name: NAME } = UNLOCKS["awakened-boss"];
const TOMORROW = Date.parse("2027-01-06T12:00:00+08:00");

beforeEach(() => {
  ready.bosses.splice(0, Infinity, { ...(TEST_BOSS_ENCOUNTERS[0] as object), id: BOSS, awakened: true });
  vi.useFakeTimers({ toFake: ["Date"], now: Date.parse("2027-01-05T12:00:00+08:00") });
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

const genesOf = (colour: string, change: Partial<Record<keyof Creature["genes"], string>> = {}) =>
  Object.fromEntries(BODY_PARTS.map((part) => [part, { skillId: change[part] ?? `placeholder-${colour}-${part}-1`, ex: false, exPoints: 0 }])) as Creature["genes"];

/** A player on the boss's tile. Three made-up red creatures beat this boss, and one does not. */
async function atTheBoss({ team = 3, level = LEVEL }: { team?: number; level?: number } = {}) {
  const t = emptyGame();
  const tala = await newPlayerWithNothing(t, "tala");
  await setTotalLevel(t, "tala", level);
  const player = () => t.run(async (ctx) => (await ctx.db.query("players").first())!);
  const { _id: ownerId } = await player();
  const give = (genes: Creature["genes"]): Promise<Id<"creatures">> => t.run((ctx) => ctx.db.insert("creatures", { ownerId, genes, origin: "captured", parentIds: [], breedCount: 0, createdAt: 1 }));
  const teamIds = await Promise.all(Array.from({ length: team }, () => give(genesOf("red"))));
  const set = (change: Partial<Doc<"players">>) => t.run((ctx) => ctx.db.patch(ownerId, change));
  await set({ teamIds, position: bossTile, energy: 200 });
  const offer = async () => (await tala.query(api.walk.here, {}))!.bossOffer;
  const fight = async () => {
    vi.spyOn(Math, "random").mockReturnValue(3 / 2 ** 32);
    return tala.mutation(api.bossTile.fight, {}).finally(() => vi.mocked(Math.random).mockRestore());
  };
  const playOut = async () => {
    const { encounterId } = await fight();
    for (let count = 0; count < 300; count += 1) {
      const view = await tala.query(api.battles.view, { encounterId });
      if (view?.status !== "going") {
        if (view?.status === "over" && view.result === "win") await tala.mutation(api.capture.leaveRest, { encounterId });
        if (view?.status !== "over") throw new Error("There is no fight.");
        return view;
      }
      const { moves } = view.turn!;
      const move = moves.find(({ skillId }) => skillId.includes("-arms-")) ?? moves.find(({ targets }) => targets)!;
      await tala.mutation(api.battles.move, { skillId: move.skillId, targetId: move.targets![0] });
    }
    throw new Error("The fight did not end.");
  };
  const echoes = () => t.run((ctx) => ctx.db.query("echoes").collect());
  /** The player's next day, with energy again and back on the boss's tile. */
  const nextDay = async () => {
    vi.setSystemTime(TOMORROW);
    await tala.mutation(api.team.choose, { creatureIds: teamIds });
    await set({ energy: 200, position: bossTile });
  };
  return { nextDay, t, tala, ownerId, player, give, set, offer, fight, playOut, echoes, teamIds };
}

describe("the awakened boss", () => {
  test("below its level the tile says which level it needs, and the fight is refused at no cost", async () => {
    const { offer, fight, player } = await atTheBoss({ level: LEVEL - 1 });
    expect(await offer()).toMatchObject({ awakened: true, lockedReason: `${NAME} opens at total level ${LEVEL}.` });
    await expect(fight()).rejects.toThrow(`opens at total level ${LEVEL}`);
    expect((await player()).energy).toBe(200);
  });

  test("a loss uses up the one try of the day, and the next day there is another", async () => {
    const { offer, fight, playOut, echoes, set, nextDay } = await atTheBoss({ team: 1 });
    expect(await offer()).not.toHaveProperty("lockedReason");
    expect((await playOut()).result).toBe("loss");
    expect(await echoes()).toEqual([]);
    await set({ position: bossTile });
    expect(await offer()).toMatchObject({ opensAgainAt: "03:00" });
    await expect(fight()).rejects.toThrow("already fought this boss today");
    await nextDay();
    expect(await offer()).not.toHaveProperty("opensAgainAt");
    await fight();
  });

  test("every win leaves one echo, and its skills can be read from then on", async () => {
    const { tala, playOut, echoes, ownerId, player, nextDay } = await atTheBoss();
    const over = await playOut();
    expect(over).toMatchObject({ result: "win", bossAwakened: true, echoWon: true });
    expect(await echoes()).toMatchObject([{ ownerId, eggsLeft: EGGS_PER_ECHO }]);
    const ultras = ULTRAS.skills.map(({ id }) => id);
    expect((await player()).discovered.map(({ skillId }) => skillId)).toEqual(expect.arrayContaining(ultras));
    const [echo] = (await tala.query(api.breeding.nests, {}))!.echoes;
    expect(echo).toMatchObject({ eggsLeft: EGGS_PER_ECHO, mostEggs: EGGS_PER_ECHO });
    expect(echo!.ultras.map(({ skillId }) => skillId).sort()).toEqual([...ultras].sort());
    // The collection has no page for them.
    expect(JSON.stringify(await tala.query(api.creatures.skillBook, {}))).not.toContain("ultra");

    await nextDay();
    await playOut();
    expect(await echoes()).toHaveLength(2);
  });

  test("any other boss leaves nothing", async () => {
    ready.bosses.splice(0, Infinity, { ...(TEST_BOSS_ENCOUNTERS[0] as object), id: BOSS });
    const { playOut, echoes } = await atTheBoss({ level: 1 });
    expect(await playOut()).not.toHaveProperty("echoWon");
    expect(await echoes()).toEqual([]);
  });
});

describe("breeding with an echo (breeding-ex.md 1.8)", () => {
  async function withEcho() {
    const game = await atTheBoss({ team: 1 });
    const { t, ownerId, give, set } = game;
    const fightId = await t.run((ctx) => ctx.db.insert("encounters", { playerId: ownerId, kind: "boss", encounterRef: BOSS, position: bossTile, teamIds: [], seed: 1, startedAt: 1, outcome: { result: "win", endedBy: "played", endedAt: 2 } }));
    const echoId = await t.run((ctx) => ctx.db.insert("echoes", { ownerId, encounterId: fightId, eggsLeft: EGGS_PER_ECHO }));
    const firstId = await give(genesOf("blue", { mantle: "placeholder-blue-mantle-5" }));
    await set({ energy: BREEDING_ENERGY_COST * 10 });
    const row = (id: Id<"creatures">) => t.run(async (ctx) => (await ctx.db.get(id))!);
    const eggs = () => t.run((ctx) => ctx.db.query("eggs").collect());
    return { ...game, echoId, firstId, row, eggs, echo: { id: echoId, part: "tail" as const } };
  }

  test("the egg has a plain half for the ultra skill, and everything else is the player's own creature", async () => {
    const { tala, firstId, echo } = await withEcho();
    expect(await tala.query(api.breeding.pair, { firstId, echo })).toMatchObject({ mayBreed: true, energyCost: BREEDING_ENERGY_COST });
    const preview = (await tala.query(api.breeding.preview, { firstId, echo }))!;
    const tail = preview.parts.find(({ part }) => part === "tail")!;
    expect(tail.parents.find(({ skillId }) => skillId === "practice-ultra-tail")).toMatchObject({ percent: 50 });
    expect(preview.gold).toMatchObject({ parts: ["mantle", "tail"], choices: [], most: 2 });
    for (const { part, parents } of preview.parts) if (part !== "tail") expect(parents).toMatchObject([{ from: "both" }]);
  });

  test("an egg costs the creature one breed and the echo one egg, and with the third the echo is gone", async () => {
    const { tala, firstId, echo, row, eggs, echoes, t } = await withEcho();
    const start = () => tala.mutation(api.breeding.start, { firstId, echo });
    await start();
    expect((await row(firstId)).breedCount).toBe(1);
    expect(await echoes()).toMatchObject([{ eggsLeft: EGGS_PER_ECHO - 1 }]);
    expect((await eggs())[0]).toMatchObject({ parentIds: [firstId, firstId], echoId: echo.id });
    expect((await tala.query(api.breeding.nests, {}))!.nests[0]!.egg!.parents).toMatchObject([{ id: firstId }, null]);
    await start();
    await start();
    expect((await tala.query(api.breeding.nests, {}))!.echoes).toEqual([]);
    await expect(start()).rejects.toThrow("has no eggs left");
    expect(await eggs()).toHaveLength(EGGS_PER_ECHO);

    // What hatches is a creature like any other, with at most one ultra part.
    vi.setSystemTime(Date.now() + 30 * 24 * 60 * 60 * 1000);
    for (const egg of await eggs()) await tala.mutation(api.breeding.collect, { eggId: egg._id });
    const born = (await t.run((ctx) => ctx.db.query("creatures").collect())).filter(({ origin }) => origin === "bred");
    expect(born).toHaveLength(EGGS_PER_ECHO);
    for (const { genes } of born) expect(BODY_PARTS.filter((part) => genes[part].skillId.startsWith("practice-ultra")).length).toBeLessThanOrEqual(1);
    expect((await tala.query(api.creatures.list, {}))!.every(({ readable }) => readable)).toBe(true);
  });

  test("nothing can be fed to the ultra skill's part, so its half stays a half", async () => {
    const { tala, firstId, echo, give, eggs, echoes } = await withEcho();
    const food = await give(genesOf("red"));
    await expect(tala.mutation(api.breeding.start, { firstId, echo, fed: [{ id: food, part: "tail" }] })).rejects.toThrow("for the ultra skill");
    await expect(tala.mutation(api.breeding.start, { firstId, echo, fed: [{ id: food, part: "crown" }], rarePart: "tail" })).rejects.toThrow("for the ultra skill");
    expect(await eggs()).toEqual([]);
    expect(await echoes()).toMatchObject([{ eggsLeft: EGGS_PER_ECHO }]);
    await tala.mutation(api.breeding.start, { firstId, echo, fed: [{ id: food, part: "crown" }] });
  });

  test("nobody can use an echo of somebody else", async () => {
    const { t, echo } = await withEcho();
    const ben = await newPlayerWithNothing(t, "ben");
    await setTotalLevel(t, "ben", LEVEL);
    const mine = await t.run(async (ctx) => {
      const { _id: ownerId } = (await ctx.db.query("players").collect()).find(({ displayName }) => displayName === "ben")!;
      await ctx.db.patch(ownerId, { energy: 200 });
      return ctx.db.insert("creatures", { ownerId, genes: genesOf("red"), origin: "captured", parentIds: [], breedCount: 0, createdAt: 1 });
    });
    await expect(ben.mutation(api.breeding.start, { firstId: mine, echo })).rejects.toThrow("That echo is not yours");
    expect((await ben.query(api.breeding.nests, {}))!.echoes).toEqual([]);
  });
});
