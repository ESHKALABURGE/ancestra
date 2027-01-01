// @vitest-environment edge-runtime
import { afterEach, expect, test, vi } from "vitest";
import economy from "../content/economy.json";
import awakenedBoss from "../content/encounters/locked-region-practice-boss.json";
import practiceBoss from "../content/encounters/region-2-practice-boss.json";
import { BODY_PARTS, type Creature } from "../packages/contracts/src/index.ts";
import { PLAIN_ATTACK_ID, type BattleEvent, type Move } from "../packages/game-rules/src/battle/battle.ts";
import { WILD_STYLES } from "../packages/game-rules/src/battle/wild-picker.ts";
import { captureChance, STARTING_CAPTURE_SETTINGS } from "../packages/game-rules/src/capture/capture.ts";
import { bossEncounterProblems, type BossEncounter } from "../packages/game-rules/src/encounter/boss-encounter.ts";
import { checkBossEncounter, STARTING_BOSS_LIMITS } from "../packages/game-rules/src/encounter/boss-limits.ts";
import { PLACEHOLDER_BOSS, PLACEHOLDER_BOSS_SKILL } from "../packages/game-rules/src/placeholders/placeholder-boss.ts";
import { seededRandom } from "../packages/game-rules/src/random.ts";
import { findMap } from "../packages/game-rules/src/worldMap.ts";
import { api, internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { battleIn, type BattleView } from "./battles";
import { BOSS_ENCOUNTERS } from "./bossEncounters";
import { BOSS_ENTRY_ENERGY as ENTRY_COST } from "./bossSettings";
import type { CaptureView } from "./capture";
import { TEST_BOSS_ENCOUNTERS, TEST_BOSS_IDS } from "./test.bossEncounters";
import { TEST_CLASSES } from "./test.classes";
import { TEST_TABLE_IDS } from "./test.encounterTables";
import { emptyGame, newPlayerWithNothing as newPlayer, shownPrice } from "./test.setup";
import { WORLD } from "./world";
import { WALKING } from "./walkSettings";

// Boss fights on the server (card #115). The design is docs/design/battle.md section 3 (D-63, D-18, D-19, D-81).
//
// These tests use made-up classes, encounter tables and bosses, so a change to a real one never breaks them. The real
// practice boss has its own tests (convex/practiceBoss.test.ts). The bosses here are the plain stand-in boss and changed copies of it
// (convex/test.bossEncounters.ts). Nothing here is the real boss, which nobody has read.
vi.mock("./classes", async () => ({ CLASSES: (await import("./test.classes")).TEST_CLASSES }));
vi.mock("./encounterTables", async () => ({
  ENCOUNTER_TABLES: (await import("./test.encounterTables")).TEST_ENCOUNTER_TABLES,
}));
vi.mock("./bossEncounters", async () => ({
  BOSS_ENCOUNTERS: (await import("./test.bossEncounters")).TEST_BOSS_ENCOUNTERS,
}));
vi.mock("../packages/game-rules/src/encounter/boss-limits.ts", async (importOriginal) =>
  (await import("./test.bossEncounters")).withTestBossLimits(await importOriginal<typeof import("../packages/game-rules/src/encounter/boss-limits.ts")>()),
);
// No real region has a modifier yet. Here Region 2 makes the made-up red class deal twice the damage, so one
// test can meet a boss group that ends the fight before the player's first turn.
const RED_IN_REGION_2 = vi.hoisted(() => ({ classId: "placeholder-red", damagePercent: 100 }));
vi.mock("./world", async (importOriginal) => {
  const real = await importOriginal<typeof import("./world")>();
  const WORLD = real.WORLD.map((region) => (region.id === "region-2" ? { ...region, modifier: RED_IN_REGION_2 } : region));
  return { ...real, WORLD };
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

type Game = ReturnType<typeof emptyGame>;
type Genes = Creature["genes"];
type NotStarted = Extract<BattleView, { status: "notStarted" }>;
type Started = Exclude<BattleView, NotStarted>;

// The sentences a player is told. Written out here, so a change to any of them is a change someone chose.
const NO_BOSS_FIGHTS = "Boss fights cannot be fought yet.";
const MUST_BE_PLAYED = "This fight has to be played. Start the battle to fight it.";
const cannotPay = (energy: number) => `Fighting this boss costs ${ENTRY_COST} energy and you have ${energy}. Earn more energy, or run away.`;
const FOUGHT_TODAY = "You have already fought this boss today. You can fight it again from 03:00, when your next day starts.";
const BOSS_NOT_CAPTURED = "The boss cannot be captured. Only its escorts can.";
const NOT_WON = "You can only capture after a fight you won.";
const NOTHING_TO_CAPTURE = "There was nothing to capture in that fight.";

/** Three made-up red creatures beat the stand-in boss and its escorts with this seed. One alone loses to them. */
const SEED = 3;
/** What a player in these tests starts a fight with, unless the test says otherwise. */
const PURSE = { energy: 3 * ENTRY_COST };

const REGION_1 = { x: 1, y: 1 };
const REGION_2 = { x: 0, y: 1 };
/** The boss's own tile, on the far map of Region 2 (content/regions/region-2.json), and the same tile in Region 1. */
const bossTile = (region: { x: number; y: number }) => ({ region, map: { x: 0, y: 1 }, tile: { x: 7, y: 5 } });
/** Where a loss leads when the dice are at their highest: the last of the map's entrances, which is a side one. */
const entranceOf = (region: { x: number; y: number }) => ({ ...bossTile(region), tile: findMap(WORLD, bossTile(region)).sideEntrances.at(-1)! });
const highestRoll = () => vi.spyOn(Math, "random").mockReturnValue(0.99);

/** Five genes: one numbered skill of one made-up class on every part. */
const genes = (colour: "red" | "blue" | "green", number = 1): Genes =>
  Object.fromEntries(
    BODY_PARTS.map((part) => [part, { skillId: `placeholder-${colour}-${part}-${number}`, ex: false, exPoints: 0 }]),
  ) as Genes;

const entryOf = (bossId: string) => TEST_BOSS_ENCOUNTERS.find((entry) => (entry as BossEncounter).id === bossId) as BossEncounter;
/** The number in one place of a seed's run of random numbers, counted from 0. */
function numberAt(seed: number, place: number) {
  const random = seededRandom(seed);
  for (let skipped = 0; skipped < place; skipped += 1) random();
  return random();
}

interface SetUp {
  name?: string;
  /** The player's team, one set of genes for each creature. Left out, it is three made-up red creatures. */
  team?: Genes[];
  purse?: { energy: number };
}

/** A new player with a team, standing nowhere in particular with something to pay with. */
async function aPlayer(setUp: SetUp = {}, t: Game = emptyGame()) {
  const name = setUp.name ?? "tala";
  const person = await newPlayer(t, name);
  const playerId = await t.run(async (ctx) => {
    const players = await ctx.db.query("players").collect();
    return players.find((one) => one.displayName === name)!._id;
  });
  const creatureIds: Id<"creatures">[] = [];
  for (const creatureGenes of setUp.team ?? [genes("red"), genes("red"), genes("red")]) {
    creatureIds.push(
      await t.run((ctx) =>
        ctx.db.insert("creatures", { ownerId: playerId, genes: creatureGenes, origin: "captured", parentIds: [], breedCount: 0, createdAt: 1 }),
      ),
    );
  }
  if (creatureIds.length > 0) await person.mutation(api.team.choose, { creatureIds });
  await t.run((ctx) => ctx.db.patch(playerId, setUp.purse ?? PURSE));

  const player = () => t.run(async (ctx) => (await ctx.db.get(playerId))!);
  const team = () => t.run((ctx) => Promise.all(creatureIds.map(async (id) => (await ctx.db.get(id))!)));
  /** All the energy the player has been recorded as spending, on every day. */
  const energySpent = async () => {
    const days = await t.run((ctx) => ctx.db.query("playerDays").collect());
    return days.filter((day) => day.playerId === playerId).reduce((sum, day) => sum + day.energySpent, 0);
  };
  return { t, person, name, playerId, creatureIds, player, team, energySpent };
}
type APlayer = Awaited<ReturnType<typeof aPlayer>>;

interface FightSetUp {
  seed?: number;
  region?: { x: number; y: number };
  kind?: "boss" | "wild";
}

/**
 * Opens a fight for a player the way the map hands one over (docs/design/world.md section 2.2): one row in
 * `encounters`, with the team as it is now. How the boss's tile opens one is tested in bossTile.test.ts.
 */
async function meet(who: APlayer, encounterRef: string, setUp: FightSetUp = {}) {
  const { t, person, playerId } = who;
  const position = bossTile(setUp.region ?? REGION_1);
  const encounterId = await t.run(async (ctx) => {
    const { teamIds } = (await ctx.db.get(playerId))!;
    await ctx.db.patch(playerId, { position });
    return ctx.db.insert("encounters", {
      playerId,
      kind: setUp.kind ?? "boss",
      encounterRef,
      position,
      teamIds,
      seed: setUp.seed ?? SEED,
      startedAt: Date.now(),
    });
  });
  const fight = () => t.run(async (ctx) => (await ctx.db.get(encounterId))!);
  const saved = () =>
    t.run(async (ctx) => (await ctx.db.query("battles").collect()).find((battle) => battle.encounterId === encounterId)!);
  const battles = () => t.run(async (ctx) => (await ctx.db.query("battles").collect()).filter((battle) => battle.encounterId === encounterId));
  /** What the battle screen is told about this fight, open or over. */
  const view = () => person.query(api.battles.view, { encounterId });
  const started = async () => (await view()) as Started;
  const start = () => person.mutation(api.battles.start, {});
  const captureView = () => person.query(api.capture.view, { encounterId }) as Promise<CaptureView | null>;
  const attempt = async (wildId: string, boosts = 0) =>
    person.mutation(api.capture.attempt, { encounterId, wildId, boosts, price: await shownPrice(person, encounterId, wildId, boosts) });
  return { ...who, encounterId, fight, saved, battles, view, started, start, captureView, attempt };
}
type AFight = Awaited<ReturnType<typeof meet>>;

/** A new player standing in a boss fight that has not started. */
const atTheBoss = async (bossId: string = TEST_BOSS_IDS.bossAndTwoEscorts, setUp: SetUp & FightSetUp = {}, t?: Game) =>
  meet(await aPlayer(setUp, t), bossId, setUp);

/** Stops the clock at this moment, in the players' own time zone. Their day turns over at 03:00. */
function setClock(moment: string) {
  if (!vi.isFakeTimers()) vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(Date.parse(`${moment}:00+08:00`));
}

/** Ends every day that is over, as the timer does, and gives this player something to pay with again. */
async function wakeUp(who: APlayer, purse = PURSE) {
  await who.t.mutation(internal.reset.endFinishedDays, {});
  await who.t.run((ctx) => ctx.db.patch(who.playerId, purse));
}

/** Uses the creature's attack on the first enemy it may choose, or the plain attack. */
function attack(view: Started): Move {
  const moves = view.turn!.moves;
  const chosen = moves.find((move) => /-arms-[12]$/.test(move.skillId)) ?? moves.find((move) => move.skillId === PLAIN_ATTACK_ID)!;
  return { skillId: chosen.skillId, targetId: chosen.targets![0] };
}

/** Starts the battle and plays it to its end. Returns how it ended, and everything a browser was sent on the way. */
async function playToTheEnd(fight: AFight) {
  const sent: unknown[] = [await fight.start()];
  for (let count = 0; count < 300; count += 1) {
    const view = await fight.started();
    sent.push(view);
    if (view.status === "over") return { result: view.result, sent };
    const answer = await fight.person.mutation(api.battles.move, attack(view));
    sent.push(answer);
  }
  throw new Error("The fight did not end.");
}

/** Every skill a wild creature has been seen to use, as "creature skill". */
const seenUsed = (events: readonly BattleEvent[]) =>
  new Set(events.flatMap((event) => (event.type === "skillUsed" && event.byId.startsWith("wild-") ? [`${event.byId} ${event.skillId}`] : [])));

// ---------------------------------------------------------------------------------------------------------------
// Where a boss comes from
// ---------------------------------------------------------------------------------------------------------------

test("the only bosses that can be read are the practice world's, and no made-up one is listed for players", async () => {
  const real = await vi.importActual<typeof import("./bossEncounters")>("./bossEncounters");
  expect(real.BOSS_ENCOUNTERS).toEqual([practiceBoss, awakenedBoss]);
  // The made-up bosses are in this test's list and nowhere else.
  expect(BOSS_ENCOUNTERS).toBe(TEST_BOSS_ENCOUNTERS);
});

test("the made-up bosses are what they say they are, by the same automatic check the server uses", () => {
  const check = (bossId: string) => checkBossEncounter(entryOf(bossId), TEST_CLASSES, STARTING_BOSS_LIMITS);
  for (const bossId of [
    TEST_BOSS_IDS.bossAndTwoEscorts,
    TEST_BOSS_IDS.bossAndOneEscort,
    TEST_BOSS_IDS.hardHitters,
    TEST_BOSS_IDS.ordinarySkillsOnly,
  ]) {
    expect(check(bossId), bossId).toEqual({ passes: true, problems: [] });
  }
  expect(check(TEST_BOSS_IDS.unreadable).problems).toEqual(["A boss group has from 1 to 3 creatures."]);
  // This one can be read. It is only outside the limits.
  expect(bossEncounterProblems(entryOf(TEST_BOSS_IDS.outsideLimits), TEST_CLASSES)).toEqual([]);
  expect(check(TEST_BOSS_IDS.outsideLimits).problems).toEqual(["The group's sharpness is 0.1. A boss's sharpness is from 0.5 to 1."]);
});

test("a boss fight starts from its entry: the group is the one written out, whatever the seed, and the boss is marked", async () => {
  const entry = entryOf(TEST_BOSS_IDS.bossAndTwoEscorts);
  const fight = await atTheBoss();
  expect(await fight.view()).toEqual({
    status: "notStarted",
    encounterId: fight.encounterId,
    kind: "boss",
    canStart: true,
    runAway: { offered: true, energy: WALKING.runAwayEnergy },
    entryCost: { energy: ENTRY_COST, canPay: true },
  });
  // Asking to win it without playing is refused.
  await expect(fight.person.mutation(api.fights.fight, {})).rejects.toThrow(MUST_BE_PLAYED);

  expect(await fight.start()).toEqual({ encounterId: fight.encounterId });
  const saved = await fight.saved();
  // The wild side is the entry's creatures, in the entry's order, with their genes and styles and its sharpness.
  expect(saved.wild).toEqual(entry.creatures.map(({ genes: written, style }, index) => ({ id: `wild-${index + 1}`, genes: written, style })));
  expect(saved.sharpness).toBe(entry.sharpness);
  expect(saved.bossId).toBe("wild-1");
  expect(battleIn(saved).fighters.map((fighter) => fighter.id)).toEqual([...fight.creatureIds, "wild-1", "wild-2", "wild-3"]);

  const view = await fight.started();
  expect(view).toMatchObject({ status: "going", kind: "boss", bossId: "wild-1", result: null });
  expect(view.creatures.map((creature) => [creature.id, creature.side, creature.className])).toEqual([
    ...fight.creatureIds.map((id) => [id, "player", "Placeholder Red"]),
    ["wild-1", "wild", "Placeholder Red"],
    ["wild-2", "wild", "Placeholder Blue"],
    ["wild-3", "wild", "Placeholder Green"],
  ]);
  // It is one of the player's creatures' turn, as in any fight.
  expect(view.creatures.find((creature) => creature.id === view.turn!.creatureId)!.side).toBe("player");

  // Another seed meets exactly the same group: nothing about it is drawn.
  const other = await atTheBoss(TEST_BOSS_IDS.bossAndTwoEscorts, { name: "amihan", seed: 987654 }, fight.t);
  await other.start();
  expect((await other.saved()).wild).toEqual(saved.wild);
  expect((await other.saved()).bossId).toBe("wild-1");
  // The seed still gives everything random in the battle: here, who moves first when everyone is as fast.
  expect((await other.started()).tieBreakOrder.map((id) => id.startsWith("wild-"))).not.toEqual(
    view.tieBreakOrder.map((id) => id.startsWith("wild-")),
  );
});

test("the same seed and the same choices give the same boss fight", async () => {
  const once = await atTheBoss();
  const again = await atTheBoss();
  expect((await playToTheEnd(once)).result).toBe("win");
  expect((await playToTheEnd(again)).result).toBe("win");
  const [first, second] = [await once.saved(), await again.saved()];
  expect(second.randomDraws).toBe(first.randomDraws);
  // The players' creatures have their own ids, so the fights are compared by what the wild side did.
  const wildEvents = (events: unknown[]) => (events as BattleEvent[]).filter((event) => event.type === "skillUsed" && event.byId.startsWith("wild-"));
  expect(wildEvents(second.events)).toEqual(wildEvents(first.events));
});

test("a boss that cannot be found or read stays unstartable, and nothing is charged", async () => {
  const t = emptyGame();
  const names = ["tala", "amihan", "dalisay"];
  const bosses = ["no-such-boss", TEST_BOSS_IDS.unreadable, TEST_BOSS_IDS.outsideLimits];
  for (const [index, bossId] of bosses.entries()) {
    const fight = await atTheBoss(bossId, { name: names[index] }, t);
    expect(await fight.view()).toMatchObject({ status: "notStarted", kind: "boss", canStart: false });
    await expect(fight.start()).rejects.toThrow(NO_BOSS_FIGHTS);
    expect(await fight.battles()).toEqual([]);
    expect((await fight.fight()).outcome).toBeUndefined();
    expect(await fight.player()).toMatchObject(PURSE);
    expect(await fight.energySpent()).toBe(0);
  }
});

// ---------------------------------------------------------------------------------------------------------------
// The entry cost (battle.md 3.3, D-81)
// ---------------------------------------------------------------------------------------------------------------

test("starting a boss fight costs its entry energy once, however often it is started or looked at again", async () => {
  const fight = await atTheBoss();
  // Stepping onto the tile and looking costs nothing.
  await fight.view();
  expect(await fight.player()).toMatchObject(PURSE);
  expect(await fight.energySpent()).toBe(0);

  await fight.start();
  expect(await fight.player()).toMatchObject({ energy: PURSE.energy - ENTRY_COST });
  expect(await fight.energySpent()).toBe(ENTRY_COST);

  // Closing and reopening the app, pressing Fight again, and playing on: none of it charges again.
  await fight.start();
  await fight.view();
  await fight.person.mutation(api.battles.move, attack(await fight.started()));
  await fight.start();
  expect(await fight.battles()).toHaveLength(1);
  expect(await fight.player()).toMatchObject({ energy: PURSE.energy - ENTRY_COST });
  expect(await fight.energySpent()).toBe(ENTRY_COST);
});

test("the entry cost is less than a day's energy, and the screen is told it before the player presses Fight", async () => {
  const aDay = economy.energyScale.typicalActiveDayBenchmark;
  expect(ENTRY_COST).toBeGreaterThan(0);
  expect(ENTRY_COST).toBeLessThan(aDay);
  const fight = await atTheBoss();
  expect((await fight.view()) as NotStarted).toMatchObject({ entryCost: { energy: ENTRY_COST, canPay: true } });
  // A wild fight costs nothing to enter, so its view says nothing about a cost.
  const wild = await meet(await aPlayer({ name: "amihan" }, fight.t), TEST_TABLE_IDS.threeHunters, { kind: "wild" });
  expect(await wild.view()).not.toHaveProperty("entryCost");
});

test("a player who cannot pay the entry cost is refused in plain words, and can still turn back", async () => {
  const fight = await atTheBoss(TEST_BOSS_IDS.bossAndTwoEscorts, { purse: { energy: ENTRY_COST - 1 } });
  expect((await fight.view()) as NotStarted).toMatchObject({ canStart: true, entryCost: { energy: ENTRY_COST, canPay: false } });
  await expect(fight.start()).rejects.toThrow(cannotPay(ENTRY_COST - 1));
  expect(await fight.battles()).toEqual([]);
  expect((await fight.fight()).outcome).toBeUndefined();
  expect(await fight.player()).toMatchObject({ energy: ENTRY_COST - 1 });
  expect(await fight.energySpent()).toBe(0);

  // Turning back before the battle starts costs the running cost and nothing else: the player never entered.
  await fight.person.mutation(api.fights.runAway, {});
  expect((await fight.fight()).outcome).toMatchObject({ result: "fled" });
  expect(await fight.player()).toMatchObject({ energy: ENTRY_COST - 1 - WALKING.runAwayEnergy, bossesBeaten: [] });

  // With exactly the cost, the fight starts and leaves nothing.
  const exact = await atTheBoss(TEST_BOSS_IDS.bossAndTwoEscorts, { name: "amihan", purse: { energy: ENTRY_COST } }, fight.t);
  await exact.start();
  expect(await exact.player()).toMatchObject({ energy: 0 });

  // A player who owes energy is told they have none, not a number below zero.
  const owing = await atTheBoss(TEST_BOSS_IDS.bossAndTwoEscorts, { name: "dalisay", purse: { energy: -5 } }, fight.t);
  await expect(owing.start()).rejects.toThrow(cannotPay(0));
});

test("a team that cannot fight is told so before anything is charged", async () => {
  const fight = await atTheBoss(TEST_BOSS_IDS.bossAndTwoEscorts, { team: [] });
  await expect(fight.start()).rejects.toThrow("You have no creature in your team.");
  expect(await fight.player()).toMatchObject(PURSE);
  expect(await fight.energySpent()).toBe(0);
  expect(await fight.battles()).toEqual([]);
});

test("running away from a boss fight gives nothing back, and never counts as beating the boss", async () => {
  const fight = await atTheBoss();
  await fight.start();
  await fight.person.mutation(api.battles.move, attack(await fight.started()));
  expect((await fight.started()).runAway).toEqual({ offered: true, energy: WALKING.runAwayEnergy });
  const teamBefore = await fight.team();

  await fight.person.mutation(api.fights.runAway, {});
  expect((await fight.fight()).outcome).toMatchObject({ result: "fled", endedBy: "played" });
  // The entry cost stays paid. Running cost what it always costs, and the player stays on the tile.
  expect(await fight.player()).toMatchObject({
    energy: PURSE.energy - ENTRY_COST - WALKING.runAwayEnergy,
    position: bossTile(REGION_1),
    bossesBeaten: [],
  });
  expect(await fight.energySpent()).toBe(ENTRY_COST + WALKING.runAwayEnergy);
  // Nothing was earned, and nothing can be captured.
  expect(await fight.team()).toEqual(teamBefore);
  expect(await fight.started()).toMatchObject({ status: "over", result: "fled", exAwards: [], bossId: "wild-1" });
  expect(await fight.captureView()).toBeNull();
  await expect(fight.attempt("wild-2")).rejects.toThrow(NOT_WON);

  // Trying again is a new fight, and costs the entry again (world.md 2.4).
  const again = await meet(fight, TEST_BOSS_IDS.bossAndTwoEscorts);
  await again.start();
  expect(await again.player()).toMatchObject({ energy: PURSE.energy - 2 * ENTRY_COST - WALKING.runAwayEnergy });
  expect(await again.energySpent()).toBe(2 * ENTRY_COST + WALKING.runAwayEnergy);
});

// ---------------------------------------------------------------------------------------------------------------
// Winning and losing
// ---------------------------------------------------------------------------------------------------------------

test("a boss fight played to a win: the first win is recorded once, and it gives the boss's own EX value", async () => {
  const bossId = TEST_BOSS_IDS.bossAndOneEscort;
  const entry = entryOf(bossId);
  // No made-up encounter table gives this value, so it can only have come from the boss entry.
  expect(entry.exValue).toBe(7);
  const fight = await atTheBoss(bossId);
  expect((await fight.player()).bossesBeaten).toEqual([]);

  expect((await playToTheEnd(fight)).result).toBe("win");
  expect((await fight.fight()).outcome).toMatchObject({ result: "win", endedBy: "played" });
  // A win leaves the player on the tile and costs nothing more than the entry.
  expect(await fight.player()).toMatchObject({ bossesBeaten: [bossId], position: bossTile(REGION_1), energy: PURSE.energy - ENTRY_COST });
  expect(await fight.energySpent()).toBe(ENTRY_COST);

  // EX: every creature of the team earned the boss's EX value on one gene, through the usual award. No bonus.
  const over = await fight.started();
  expect(over).toMatchObject({ status: "over", result: "win", endedBy: "played", bossId: "wild-1" });
  expect(over.exAwards.map((award) => award.creatureId).sort()).toEqual([...fight.creatureIds].sort());
  for (const award of over.exAwards) expect(award).toMatchObject({ points: entry.exValue, exPoints: entry.exValue, becameEx: false });
  for (const creature of await fight.team()) {
    expect(BODY_PARTS.reduce((sum, part) => sum + creature.genes[part].exPoints, 0)).toBe(entry.exValue);
  }
});

test("a second win is not recorded twice, and fighting again the next day costs the same and gives the same", async () => {
  setClock("2026-12-27T20:00");
  const bossId = TEST_BOSS_IDS.bossAndTwoEscorts;
  const entry = entryOf(bossId);
  const first = await atTheBoss(bossId, { purse: { energy: 2 * ENTRY_COST } });
  expect((await playToTheEnd(first)).result).toBe("win");
  expect((await first.player()).bossesBeaten).toEqual([bossId]);
  const firstAwards = (await first.started()).exAwards;
  const firstOffer = await first.captureView();
  const firstTry = await first.attempt("wild-2");
  expect(firstTry.wildId).toBe("wild-2");

  // The boss is still on its tile. The next day the same player walks onto it again: a new fight against the same boss.
  setClock("2026-12-28T20:00");
  await wakeUp(first, { energy: 2 * ENTRY_COST });
  const second = await meet(first, bossId);
  expect((await second.view()) as NotStarted).toMatchObject({ canStart: true, entryCost: { energy: ENTRY_COST, canPay: true } });
  expect((await playToTheEnd(second)).result).toBe("win");

  // The same cost, charged again.
  expect(await second.player()).toMatchObject({ energy: ENTRY_COST, bossesBeaten: [bossId] });
  expect(await second.energySpent()).toBe(2 * ENTRY_COST + firstTry.energySpent);
  // The same EX: the boss's value for each creature, and nothing extra for a first win or a repeat.
  const secondAwards = (await second.started()).exAwards;
  expect(firstAwards).toHaveLength(3);
  expect(secondAwards).toHaveLength(3);
  for (const award of [...firstAwards, ...secondAwards]) expect(award.points).toBe(entry.exValue);
  for (const creature of await second.team()) {
    expect(BODY_PARTS.reduce((sum, part) => sum + creature.genes[part].exPoints, 0)).toBe(2 * entry.exValue);
  }
  // The same capture rolls: both escorts are offered again, each with the same chances, and never the boss. The price
  // follows what the player can see by now, so it is not compared (docs/design/capture.md section 7).
  const secondOffer = await second.captureView();
  expect(secondOffer!.creatures.map((creature) => creature.id)).toEqual(["wild-2", "wild-3"]);
  expect(secondOffer!.creatures.map((creature) => creature.choices!.map((choice) => [choice.boosts, choice.hint]))).toEqual(
    firstOffer!.creatures.map((creature) => creature.choices!.map((choice) => [choice.boosts, choice.hint])),
  );
  // Each fight has its own rolls: trying an escort in the first fight used up nothing here.
  expect((await second.attempt("wild-2")).wildId).toBe("wild-2");
});

test("until a player has beaten the boss they can try it again the same day, as often as they can pay", async () => {
  setClock("2026-12-27T20:00");
  const who = await aPlayer({ team: [genes("red")], purse: { energy: 3 * ENTRY_COST } });
  for (const left of [2, 1, 0]) {
    const fight = await meet(who, TEST_BOSS_IDS.bossAndTwoEscorts);
    expect(((await fight.view()) as NotStarted).entryCost).toEqual({ energy: ENTRY_COST, canPay: true });
    expect((await playToTheEnd(fight)).result).toBe("loss");
    expect(await who.player()).toMatchObject({ energy: left * ENTRY_COST, bossesBeaten: [] });
  }
  // What stops them is the energy, not a daily limit.
  const broke = await meet(who, TEST_BOSS_IDS.bossAndTwoEscorts);
  await expect(broke.start()).rejects.toThrow(cannotPay(0));
});

test("the day of the first win counts as that day's fight, and the next opens at the player's own reset", async () => {
  setClock("2026-12-27T20:00");
  const bossId = TEST_BOSS_IDS.bossAndTwoEscorts;
  const first = await atTheBoss(bossId);
  expect((await playToTheEnd(first)).result).toBe("win");
  const spent = await first.energySpent();

  // Straight after the win, and after midnight but before their reset: refused, and nothing is taken or started.
  const again = await meet(first, bossId);
  for (const moment of ["2026-12-27T20:00", "2026-12-28T02:59"]) {
    setClock(moment);
    const before = await again.player();
    expect(((await again.view()) as NotStarted).entryCost).toEqual({ energy: ENTRY_COST, canPay: true, opensAgainAt: "03:00" });
    await expect(again.start()).rejects.toThrow(FOUGHT_TODAY);
    expect(await again.player()).toEqual(before);
    expect(await again.energySpent()).toBe(spent);
    expect(await again.battles()).toEqual([]);
  }

  setClock("2026-12-28T03:00");
  await wakeUp(first);
  const nextDay = await meet(first, bossId);
  expect(((await nextDay.view()) as NotStarted).entryCost).toEqual({ energy: ENTRY_COST, canPay: true });
  await nextDay.start();
  expect(await nextDay.energySpent()).toBe(spent + ENTRY_COST);
});

test("once the boss is beaten, a fight that is lost or run from is that day's fight, and turning back is not", async () => {
  setClock("2026-12-27T20:00");
  const bossId = TEST_BOSS_IDS.bossAndTwoEscorts;
  const purse = { energy: 5 * ENTRY_COST };
  const who = await aPlayer({ team: [genes("red")], purse });
  await who.t.run((ctx) => ctx.db.patch(who.playerId, { bossesBeaten: [bossId] }));

  // Turning back before pressing Fight is not entering, so the day's fight is still there.
  await meet(who, bossId);
  await who.person.mutation(api.fights.runAway, {});
  const lost = await meet(who, bossId);
  expect((await playToTheEnd(lost)).result).toBe("loss");
  const afterLoss = await meet(who, bossId);
  await expect(afterLoss.start()).rejects.toThrow(FOUGHT_TODAY);
  await who.person.mutation(api.fights.runAway, {});

  // The limit is for that boss only. A wild fight, or a boss they have not beaten, is as open as ever.
  const wild = await meet(who, TEST_TABLE_IDS.threeHunters, { kind: "wild" });
  await wild.start();
  if (!(await wild.fight()).outcome) await who.person.mutation(api.fights.runAway, {});
  const other = await meet(who, TEST_BOSS_IDS.bossAndOneEscort);
  await other.start();
  if (!(await other.fight()).outcome) await who.person.mutation(api.fights.runAway, {});
  // Those later battles do not hide the one they had with the beaten boss.
  const stillClosed = await meet(who, bossId);
  await expect(stillClosed.start()).rejects.toThrow(FOUGHT_TODAY);

  // The next day, running away from the battle uses the day's fight too. Coming back to it first does not.
  setClock("2026-12-28T20:00");
  await wakeUp(who, purse);
  const left = await meet(who, bossId);
  await left.start();
  await left.start();
  expect(await left.battles()).toHaveLength(1);
  await who.person.mutation(api.fights.runAway, {});
  const afterRunning = await meet(who, bossId);
  await expect(afterRunning.start()).rejects.toThrow(FOUGHT_TODAY);
});

test("a boss fight played to a loss records nothing, gives nothing, and keeps the entry cost", async () => {
  const fight = await atTheBoss(TEST_BOSS_IDS.bossAndTwoEscorts, { team: [genes("red")] });
  const teamBefore = await fight.team();
  highestRoll();
  expect((await playToTheEnd(fight)).result).toBe("loss");

  expect((await fight.fight()).outcome).toMatchObject({ result: "loss", endedBy: "played" });
  // A loss sends the player to an entrance of the map, and the entry cost is not given back (4.4).
  expect(await fight.player()).toMatchObject({ bossesBeaten: [], position: entranceOf(REGION_1), energy: PURSE.energy - ENTRY_COST });
  expect(await fight.energySpent()).toBe(ENTRY_COST);
  expect(await fight.team()).toEqual(teamBefore);
  expect(await fight.started()).toMatchObject({ status: "over", result: "loss", exAwards: [] });
  expect(await fight.captureView()).toBeNull();
  await expect(fight.attempt("wild-2")).rejects.toThrow(NOT_WON);
});

test("a boss group that ends the fight before the player's first turn still costs the entry", async () => {
  // In Region 2 the made-up red class hits twice as hard here, and this group is all red and always smart.
  const fight = await atTheBoss(TEST_BOSS_IDS.hardHitters, { team: [genes("blue")], region: REGION_2 });
  highestRoll();
  await fight.start();
  const over = await fight.started();
  expect(over).toMatchObject({ status: "over", result: "loss", endedBy: "played" });
  // The player never had a turn: nothing in the fight was done by their creature.
  expect(over.events.some((event) => event.type === "skillUsed" && event.byId === fight.creatureIds[0])).toBe(false);
  // The step that started the battle also ended the fight. The cost it took is still taken.
  expect(await fight.player()).toMatchObject({ energy: PURSE.energy - ENTRY_COST, position: entranceOf(REGION_2), bossesBeaten: [] });
  expect(await fight.energySpent()).toBe(ENTRY_COST);
});

test("a boss fight left open at the daily reset is a loss: nothing is recorded and nothing is given", async () => {
  vi.useFakeTimers({ now: Date.parse("2026-12-27T20:00:00+08:00"), toFake: ["Date"] });
  const fight = await atTheBoss();
  await fight.start();
  await fight.person.mutation(api.battles.move, attack(await fight.started()));
  const teamBefore = await fight.team();

  vi.setSystemTime(Date.parse("2026-12-28T03:00:00+08:00"));
  highestRoll();
  await fight.t.mutation(internal.reset.endFinishedDays, {});
  expect((await fight.fight()).outcome).toMatchObject({ result: "loss", endedBy: "reset" });
  expect(await fight.player()).toMatchObject({ bossesBeaten: [], energy: 0, position: entranceOf(REGION_1) });
  expect(await fight.team()).toEqual(teamBefore);
  expect(await fight.started()).toMatchObject({ status: "over", result: "loss", endedBy: "reset", exAwards: [] });
  expect(await fight.captureView()).toBeNull();
  // The cost was recorded on the day it was paid, and is not given back on the new one.
  expect(await fight.energySpent()).toBe(ENTRY_COST);
});

// ---------------------------------------------------------------------------------------------------------------
// Capture (D-18, D-19)
// ---------------------------------------------------------------------------------------------------------------

test("a won boss fight offers its escorts and never the boss", async () => {
  const fight = await atTheBoss();
  expect((await playToTheEnd(fight)).result).toBe("win");
  const saved = await fight.saved();
  expect(saved.bossId).toBe("wild-1");

  // The boss is not listed at all. The escorts are, each with its choices.
  const offer = (await fight.captureView())!;
  expect(offer.creatures.map((creature) => [creature.id, creature.className])).toEqual([
    ["wild-2", "Placeholder Blue"],
    ["wild-3", "Placeholder Green"],
  ]);
  for (const creature of offer.creatures) {
    expect(creature.attempt).toBeNull();
    expect(creature.choices!.map((choice) => choice.boosts)).toEqual([0, 1, 2, 3]);
  }
  // Asked with no fight named, it is the same answer.
  expect(await fight.person.query(api.capture.view, {})).toEqual(offer);

  // A try on the boss is refused in its own words, with boosts or without, and nothing is taken or saved.
  const before = await fight.player();
  await expect(fight.attempt("wild-1")).rejects.toThrow(BOSS_NOT_CAPTURED);
  await expect(fight.attempt("wild-1", 3)).rejects.toThrow(BOSS_NOT_CAPTURED);
  await expect(fight.person.mutation(api.capture.attempt, { wildId: "wild-1", boosts: 0 })).rejects.toThrow(BOSS_NOT_CAPTURED);
  expect(await fight.player()).toEqual(before);
  expect(await fight.t.run((ctx) => ctx.db.query("captureAttempts").collect())).toEqual([]);

  // Each escort gets the normal roll: its own number from the fight's seed, against the chance of a creature
  // with one rare part under the boss entry's capture modifier, which is neutral.
  const chance = captureChance({ difficulty: "normal", modifier: entryOf(TEST_BOSS_IDS.bossAndTwoEscorts).captureModifier, boosts: 0 }, STARTING_CAPTURE_SETTINGS);
  const owned = async () => (await fight.t.run((ctx) => ctx.db.query("creatures").collect())).filter((creature) => creature.ownerId === fight.playerId);
  const ownedBefore = (await owned()).length;
  let caughtCount = 0;
  for (const [place, wildId] of [[1, "wild-2"], [2, "wild-3"]] as const) {
    const result = await fight.attempt(wildId);
    expect(result.caught).toBe(numberAt(SEED, saved.randomDraws + place) < chance);
    if (result.caught) {
      caughtCount += 1;
      // What was caught is the escort, gene for gene, with no EX. None of its skills is the boss's own.
      const caught = (await owned()).find((creature) => creature._id === result.creatureId)!;
      expect(BODY_PARTS.map((part) => caught.genes[part].skillId)).toEqual(BODY_PARTS.map((part) => saved.wild[place].genes[part].skillId));
      expect(BODY_PARTS.map((part) => caught.genes[part].skillId)).not.toContain(PLACEHOLDER_BOSS_SKILL.id);
    }
  }
  expect(await owned()).toHaveLength(ownedBefore + caughtCount);
  // The boss is still refused once the escorts have been tried, and it is still not listed.
  await expect(fight.attempt("wild-1")).rejects.toThrow(BOSS_NOT_CAPTURED);
  expect((await fight.captureView())!.creatures.map((creature) => creature.id)).toEqual(["wild-2", "wild-3"]);
  // No creature a player owns carries the boss's own skill.
  for (const creature of await owned()) {
    expect(BODY_PARTS.map((part) => creature.genes[part].skillId)).not.toContain(PLACEHOLDER_BOSS_SKILL.id);
  }
});

test("a boss with only skills a player could have is still never offered", async () => {
  // Nothing about this boss's genes would stop a capture. Only the mark on the saved battle does.
  const fight = await atTheBoss(TEST_BOSS_IDS.ordinarySkillsOnly);
  expect((await playToTheEnd(fight)).result).toBe("win");
  expect((await fight.saved()).bossId).toBe("wild-1");
  expect((await fight.captureView())!.creatures.map((creature) => creature.id)).toEqual(["wild-2", "wild-3"]);
  await expect(fight.attempt("wild-1")).rejects.toThrow(BOSS_NOT_CAPTURED);
  await fight.attempt("wild-2");
  await fight.attempt("wild-3");
  await expect(fight.attempt("wild-1")).rejects.toThrow(BOSS_NOT_CAPTURED);
  const tries = await fight.t.run((ctx) => ctx.db.query("captureAttempts").collect());
  expect(tries.map((one) => one.wildId).sort()).toEqual(["wild-2", "wild-3"]);
});

test("the energy gamble works on an escort as on any wild creature", async () => {
  const fight = await atTheBoss();
  expect((await playToTheEnd(fight)).result).toBe("win");
  const before = await fight.player();
  const result = await fight.attempt("wild-3", 1);
  expect(result).toMatchObject({ wildId: "wild-3", boosts: 1 });
  expect(result.energySpent).toBeGreaterThan(0);
  expect((await fight.player()).energy).toBe(before.energy - result.energySpent);
  expect(await fight.energySpent()).toBe(ENTRY_COST + result.energySpent);
});

test("a boss fight whose battle does not say which creature is the boss offers nothing", async () => {
  const fight = await atTheBoss();
  expect((await playToTheEnd(fight)).result).toBe("win");
  // Not something the game can do: the mark is taken away by hand, to show what capture does without it.
  await fight.t.run(async (ctx) => {
    const { _id, _creationTime, bossId: _bossId, ...rest } = (await ctx.db.query("battles").collect()).find(
      (battle) => battle.encounterId === fight.encounterId,
    )!;
    await ctx.db.replace(_id, rest);
  });
  expect(await fight.captureView()).toBeNull();
  for (const wildId of ["wild-1", "wild-2", "wild-3"]) await expect(fight.attempt(wildId)).rejects.toThrow(NOTHING_TO_CAPTURE);
});

// ---------------------------------------------------------------------------------------------------------------
// The boss's own skills, and what a browser is sent
// ---------------------------------------------------------------------------------------------------------------

test("a boss can use a skill of its own that no class has", async () => {
  const own = PLACEHOLDER_BOSS_SKILL.id;
  expect(TEST_CLASSES.flatMap((creatureClass) => creatureClass.skills).some((skill) => skill.id === own)).toBe(false);

  const fight = await atTheBoss();
  await playToTheEnd(fight);
  const saved = await fight.saved();
  const used = (saved.events as BattleEvent[]).filter((event) => event.type === "skillUsed" && event.skillId === own);
  expect(used.length).toBeGreaterThan(0);
  // Only the boss ever used it.
  for (const event of used) expect(event).toMatchObject({ byId: "wild-1" });
  // Once it has been seen, the screen is told what it was, as for any wild creature's skill.
  const over = await fight.started();
  expect(over.creatures.find((creature) => creature.id === "wild-1")!.skills).toContainEqual({
    skillId: own,
    name: PLACEHOLDER_BOSS_SKILL.name,
    part: PLACEHOLDER_BOSS_SKILL.part,
    ex: false,
    target: PLACEHOLDER_BOSS_SKILL.target,
    effects: PLACEHOLDER_BOSS_SKILL.effects,
    cost: expect.any(Number),
    // It is in no class file, so there is no picture of it to name.
    classId: PLACEHOLDER_BOSS_SKILL.classId,
    rare: PLACEHOLDER_BOSS_SKILL.rare,
  });
});

test("a browser is sent nothing about a boss group that it would not be sent about a wild group", async () => {
  // The team's skills are ones no creature of the boss group has, so a skill id in an answer can only be the group's.
  const team = [genes("red", 2), genes("red", 2), genes("red", 2)];
  const fight = await atTheBoss(TEST_BOSS_IDS.bossAndTwoEscorts, { team });
  const wild = await meet(await aPlayer({ name: "amihan", team }, fight.t), TEST_TABLE_IDS.threeHunters, { kind: "wild" });
  const entry = entryOf(TEST_BOSS_IDS.bossAndTwoEscorts);
  const groupSkills = entry.creatures.map((creature) => BODY_PARTS.map((part) => creature.genes[part].skillId));

  // Before the battle: the same fields as a wild fight, and the entry cost. Only a wild fight shows who stands there (battle.md 3.5).
  const keys = (answer: object | null) => Object.keys(answer!).sort();
  expect(keys(await fight.view())).toEqual([...keys(await wild.view()).filter((key) => key !== "wild"), "entryCost"].sort());
  expect(JSON.stringify(await fight.view())).not.toContain("placeholder");

  const { sent } = await playToTheEnd(fight);
  await wild.start();
  const [bossView, wildView] = [await fight.started(), await wild.started()];
  // In the battle: the same fields as a wild fight, and which creature is the boss.
  expect(keys(bossView)).toEqual([...keys(wildView), "bossId"].sort());
  for (const creature of bossView.creatures) expect(keys(creature)).toEqual(keys(wildView.creatures[0]));

  let views = 0;
  for (const answer of sent) {
    const text = JSON.stringify(answer);
    // Never: a style, the sharpness, the genes, the seed, or anything else of the entry.
    for (const hidden of [...WILD_STYLES, "sharpness", "genes", "seed", "style", "ownSkills", "captureModifier", "exValue", "randomDraws"]) {
      expect(text).not.toContain(`"${hidden}"`);
    }
    if (typeof answer !== "object" || answer === null || !("creatures" in answer)) continue;
    views += 1;
    const view = answer as Started;
    const from = view.eventsFrom;
    expect(from).toBe(0);
    // A skill is discovered when any creature is seen to use it (#197), so what counts is the skill, not who used it.
    const seen = new Set([...seenUsed(view.events)].map((used) => used.split(" ")[1]));
    view.creatures.forEach((creature, index) => {
      if (creature.side !== "wild") return;
      const place = index - team.length;
      // Five cards, one for each body part, the boss's included. A card is the real one only once its skill has
      // been seen used. Until then it is a "?" card that carries the body part and its look, and nothing else.
      expect(creature.skills.map((skill) => skill.part)).toEqual([...BODY_PARTS]);
      creature.skills.forEach((skill, part) => {
        const skillId = groupSkills[place][part];
        if (seen.has(skillId)) {
          expect(skill.hidden ? null : skill.skillId).toBe(skillId);
        } else {
          expect(skill).toEqual({
            hidden: true,
            key: `hidden:${creature.id}:${BODY_PARTS[part]}`,
            part: BODY_PARTS[part],
            partVisual: { part: BODY_PARTS[part], classId: expect.any(String), rare: expect.any(Boolean) },
          });
          // And a skill that has not been seen used is nowhere in the answer.
          expect(text).not.toContain(skillId);
        }
        expect("cost" in skill).toBe(!skill.hidden);
      });
    });
  }
  expect(views).toBeGreaterThan(2);

  // The capture step says nothing about the boss, and no skill, gene, chance or level of an escort.
  const captureText = JSON.stringify(await fight.captureView());
  if (bossView.result === "win") {
    expect(captureText).not.toContain("wild-1");
    for (const hidden of ["skillId", "genes", "bossId", "modifier", "level", "chance", ...groupSkills.flat()]) {
      expect(captureText).not.toContain(hidden);
    }
  } else {
    expect(captureText).toBe("null");
  }
});

test("the stand-in boss is made up, and says so", () => {
  expect(PLACEHOLDER_BOSS.id.startsWith("placeholder-")).toBe(true);
  for (const id of Object.values(TEST_BOSS_IDS)) expect(id.startsWith("test-")).toBe(true);
});
