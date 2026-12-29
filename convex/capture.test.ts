// @vitest-environment edge-runtime
import { afterEach, expect, test, vi } from "vitest";
import { BODY_PARTS, type Creature } from "../packages/contracts/src/index.ts";
import { PLAIN_ATTACK_ID, type Move } from "../packages/game-rules/src/battle/battle.ts";
import { captureChance, HINT_WORDS, hintFor, STARTING_CAPTURE_SETTINGS } from "../packages/game-rules/src/capture/capture.ts";
import { seededRandom } from "../packages/game-rules/src/random.ts";
import { api, internal } from "./_generated/api";
import type { Doc, Id } from "./_generated/dataModel";
import type { BattleView } from "./battles";
import type { CaptureView } from "./capture";
import { TEST_TABLE_IDS } from "./test.encounterTables";
import { emptyGame, newPlayerWithNothing as newPlayer, shownPrice, winOpenFight } from "./test.setup";

// The real class list and the real list of encounter tables are both empty for now, so these tests use made-up ones.
vi.mock("./classes", async () => ({ CLASSES: (await import("./test.classes")).TEST_CLASSES }));
// Two more made-up tables: the three Hunters again, once with a capture modifier of plus 20 points and once
// with minus 20. Nothing else about them differs, so the same seed gives the same fight on all three.
const MODIFIER_TABLES = vi.hoisted(() => ({ plus20: "test-capture-plus-20", minus20: "test-capture-minus-20" }));
vi.mock("./encounterTables", async () => {
  const { TEST_ENCOUNTER_TABLES, TEST_TABLE_IDS: ids } = await import("./test.encounterTables");
  const threeHunters = TEST_ENCOUNTER_TABLES.find((table) => table.id === ids.threeHunters)!;
  return {
    ENCOUNTER_TABLES: [
      ...TEST_ENCOUNTER_TABLES,
      { ...threeHunters, id: MODIFIER_TABLES.plus20, captureModifier: 0.2 },
      { ...threeHunters, id: MODIFIER_TABLES.minus20, captureModifier: -0.2 },
    ],
  };
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

type Game = ReturnType<typeof emptyGame>;
type Person = Awaited<ReturnType<typeof newPlayer>>;
type Colour = "red" | "blue" | "green";
type Genes = Creature["genes"];
type Going = Extract<BattleView, { status: "going" | "over" }>;

// The sentences a player is told. Written out here, so a change to any of them is a change someone chose.
const SIGN_IN = "Please sign in again.";
const NO_WON_FIGHT = "You have no won fight to capture from.";
const NOT_YOUR_FIGHT = "That fight is not yours.";
const NOT_OVER = "That fight is not over yet.";
const NOT_WON = "You can only capture after a fight you won.";
const NOTHING_TO_CAPTURE = "There was nothing to capture in that fight.";
const LEFT_BEHIND = "Those creatures were left behind when your day ended.";
const NOT_IN_THE_FIGHT = "That creature was not in this fight.";
const ALREADY_TRIED = "You have already tried to capture that creature. Each one gets one try.";
const WRONG_BOOSTS = "A capture takes from 0 to 3 boosts.";

/** Three made-up red creatures win the fight against three Hunters with this seed, and lose it with the other. */
const WINNING_SEED = 1;
const LOSING_SEED = 3;

/** Five genes: skill number 1 of one made-up class on every part. */
function genes(colour: Colour, change: Partial<Genes> = {}): Genes {
  const entries = BODY_PARTS.map((part) => [part, { skillId: `placeholder-${colour}-${part}-1`, ex: false, exPoints: 0 }]);
  return { ...(Object.fromEntries(entries) as Genes), ...change };
}

// The three made-up rare skills, each on a different part.
const RARE_SKILLS = [
  ["arms", "placeholder-red-arms-4"],
  ["eyes", "placeholder-blue-eyes-3"],
  ["tail", "placeholder-green-tail-3"],
] as const;
/** A made-up red creature with this many rare parts, from none to three: Easy, Normal, Hard, Very hard. */
const withRareParts = (count: number): Genes =>
  genes("red", Object.fromEntries(RARE_SKILLS.slice(0, count).map(([part, skillId]) => [part, { skillId, ex: false, exPoints: 0 }])));
const LEVELS = ["easy", "normal", "hard", "veryHard"] as const;

/** The chance the capture rule gives. Only ever used here to check the server against the rule. */
const chanceOf = (rareParts: number, boosts = 0, modifier = 0) =>
  captureChance({ difficulty: LEVELS[rareParts], modifier, boosts }, STARTING_CAPTURE_SETTINGS);
const hintsOf = (rareParts: number, modifier = 0) =>
  [0, 1, 2, 3].map((boosts) => hintFor({ difficulty: LEVELS[rareParts], modifier, boosts }, STARTING_CAPTURE_SETTINGS));

/** The number in one place of a seed's run of random numbers, counted from 0. */
function numberAt(seed: number, place: number) {
  const random = seededRandom(seed);
  for (let skipped = 0; skipped < place; skipped += 1) random();
  return random();
}

const REGION_1 = { x: 1, y: 1 };
const place = { region: REGION_1, map: { x: 1, y: 1 }, tile: { x: 2, y: 2 } };

async function playerOf(t: Game, displayName: string) {
  const players = await t.run((ctx) => ctx.db.query("players").collect());
  return players.find((player) => player.displayName === displayName)!;
}

/** Puts a creature straight into the database for a player, as their team to fight with. */
async function give(t: Game, displayName: string, creatureGenes: Genes) {
  const { _id: ownerId } = await playerOf(t, displayName);
  return t.run((ctx) =>
    ctx.db.insert("creatures", { ownerId, genes: creatureGenes, origin: "starter", parentIds: [], breedCount: 0, createdAt: 1 }),
  );
}

interface FightSetUp {
  /** Which made-up encounter table the fight uses. */
  table?: string;
  seed?: number;
  name?: string;
}

/** Walks a player into a fight the real way: one step with the dice at 0. Then points the fight at a table and a seed. */
async function stepIntoAFight(t: Game, person: Person, name: string, setUp: FightSetUp = {}) {
  const { _id } = await playerOf(t, name);
  await t.run((ctx) => ctx.db.patch(_id, { energy: 500, quietMovesLeft: 0, position: { ...place, tile: { x: 1, y: 2 } } }));
  vi.spyOn(Math, "random").mockReturnValue(0);
  await person.mutation(api.walk.move, { direction: "right" });
  vi.restoreAllMocks();
  return t.run(async (ctx) => {
    const fights = await ctx.db.query("encounters").collect();
    const fight = fights.find((one) => one.playerId === _id && !one.outcome)!;
    // One map next to the first one, where a group can be more than one creature (battle.md 2.5).
    await ctx.db.patch(fight._id, { position: { ...fight.position, map: { x: 0, y: 1 } }, encounterRef: setUp.table ?? TEST_TABLE_IDS.threeHunters, seed: setUp.seed ?? WINNING_SEED });
    return fight._id;
  });
}

/** Starts the battle of the player's open fight and plays it to its end, always attacking the first enemy. */
async function playToTheEnd(person: Person, encounterId: Id<"encounters">) {
  await person.mutation(api.battles.start, {});
  for (let count = 0; count < 300; count += 1) {
    const view = (await person.query(api.battles.view, { encounterId })) as Going;
    if (view.status === "over") return view.result;
    const moves = view.turn!.moves;
    const chosen = moves.find((move) => move.skillId.endsWith("-arms-1")) ?? moves.find((move) => move.skillId === PLAIN_ATTACK_ID)!;
    const move: Move = { skillId: chosen.skillId, targetId: chosen.targets![0] };
    const { result } = await person.mutation(api.battles.move, move);
    if (result) return result;
  }
  return null;
}

/** A new player with a team of three made-up red creatures, standing in an open fight that has not started. */
async function inAFight(setUp: FightSetUp = {}, t: Game = emptyGame()) {
  const name = setUp.name ?? "tala";
  const person = await newPlayer(t, name);
  const teamIds: Id<"creatures">[] = [];
  for (let count = 0; count < 3; count += 1) teamIds.push(await give(t, name, genes("red")));
  await person.mutation(api.team.choose, { creatureIds: teamIds });
  const encounterId = await stepIntoAFight(t, person, name, setUp);

  const player = () => playerOf(t, name);
  const fight = () => t.run(async (ctx) => (await ctx.db.get(encounterId))!);
  const saved = async () => (await t.run((ctx) => ctx.db.query("battles").collect())).find((battle) => battle.encounterId === encounterId)!;
  /** What the capture screen is told about this fight. */
  const view = () => person.query(api.capture.view, { encounterId });
  const attempt = async (wildId: string, boosts = 0) =>
    person.mutation(api.capture.attempt, { encounterId, wildId, boosts, price: await shownPrice(person, encounterId, wildId, boosts) });
  /** Every capture try saved for this fight. */
  const attempts = async () => (await t.run((ctx) => ctx.db.query("captureAttempts").collect())).filter((row) => row.encounterId === encounterId);
  /** The creatures this player owns that are not in the team they fight with. */
  const caught = async () => {
    const { _id } = await player();
    const rows = await t.run((ctx) => ctx.db.query("creatures").collect());
    return rows.filter((row) => row.ownerId === _id && !teamIds.includes(row._id));
  };
  const setEnergy = async (energy: number) => {
    const { _id } = await player();
    await t.run((ctx) => ctx.db.patch(_id, { energy }));
  };
  /** The energy this player is recorded as having spent today. */
  const spentToday = async () => {
    const { _id, day } = await player();
    const days = await t.run((ctx) => ctx.db.query("playerDays").collect());
    return days.find((row) => row.playerId === _id && row.day === day)?.energySpent ?? 0;
  };
  /** What each wild creature will roll: the numbers of the fight's seed straight after the ones the battle used. */
  const rolls = async () => {
    const { seed } = await fight();
    const { wild, randomDraws } = await saved();
    return wild.map((_, index) => numberAt(seed, randomDraws + index));
  };
  /**
   * Gives a finished fight the first seed whose capture rolls fit, so a test knows what each creature will roll.
   * Once a battle is over only the capture rolls read the seed, so the battle itself stays as it was played.
   */
  const withRolls = async (fits: (rolls: number[]) => boolean) => {
    const { wild, randomDraws } = await saved();
    for (let seed = 1; seed < 200000; seed += 1) {
      if (!fits(wild.map((_, index) => numberAt(seed, randomDraws + index)))) continue;
      await t.run((ctx) => ctx.db.patch(encounterId, { seed }));
      return;
    }
    throw new Error("No seed gives those rolls.");
  };
  /**
   * Changes what was fought, after the fight: each wild creature becomes a red one with this many rare parts.
   * The made-up tables hardly ever send a rare part, so this is how a test meets each capture level.
   */
  const setRareParts = async (rareParts: number[]) => {
    const row = await saved();
    const wild = row.wild.map((creature, index) => ({ ...creature, genes: withRareParts(rareParts[index]) }));
    await t.run((ctx) => ctx.db.patch(row._id, { wild }));
  };
  return { t, person, name, teamIds, encounterId, player, fight, saved, view, attempt, attempts, caught, setEnergy, spentToday, rolls, withRolls, setRareParts };
}

/** A new player who has just won a real fight against three wild creatures, played move by move. */
async function afterAWin(setUp: FightSetUp = {}, t: Game = emptyGame()) {
  const fight = await inAFight(setUp, t);
  expect(await playToTheEnd(fight.person, fight.encounterId)).toBe("win");
  return fight;
}
type Won = Awaited<ReturnType<typeof afterAWin>>;

test("a whole capture step: read it, try with and without boosts, a hit saves the creature and a miss saves nothing", async () => {
  const won = await afterAWin();
  await won.setEnergy(145);
  const spentBefore = await won.spentToday();

  // What the capture screen is told first: every wild creature of the fight, one word for each number of boosts,
  // and what a try costs with them. Three plain red creatures are Easy, which is 35%: Fair, then Good, and Strong with all three boosts.
  const untried = {
    classId: "placeholder-red",
    className: "Placeholder Red",
    attempt: null,
    choices: [
      { boosts: 0, hint: "Fair", energy: 10, canPay: true },
      { boosts: 1, hint: "Good", energy: 25, canPay: true },
      { boosts: 2, hint: "Strong", energy: 55, canPay: true },
      { boosts: 3, hint: "Strong", energy: 110, canPay: true },
    ],
  };
  const first = await won.view();
  expect(first).toEqual({
    encounterId: won.encounterId,
    leftBehind: false,
    leftByYou: false,
    boostPrices: [15, 30, 55],
    // The price is 5 to try, and 5 more for up to three skills that are new or still a "?".
    creatures: [
      { id: "wild-1", ...untried, price: { energy: 10, newSkills: 1, unknownSkills: 2, rareSkills: 0 } },
      { id: "wild-2", ...untried, price: { energy: 10, newSkills: 1, unknownSkills: 0, rareSkills: 0 } },
      { id: "wild-3", ...untried, price: { energy: 10, newSkills: 1, unknownSkills: 1, rareSkills: 0 } },
    ],
  });
  // With no fight named it is the last fight the player won.
  expect(await won.person.query(api.capture.view, {})).toEqual(first);

  // The first creature will miss even with one boost, the second will be caught by a plain try, and the third
  // rolls a number that a plain try misses and three boosts catch.
  await won.withRolls(([one, two, three]) => one >= chanceOf(0, 1) && two < chanceOf(0) && three >= chanceOf(0) && three < chanceOf(0, 3));
  const wild = (await won.saved()).wild;
  // What the fight itself left discovered: the team's own parts and every move that was used (battle.md 5.1).
  const discoveredBefore = (await won.player()).discovered;

  // A miss with a boost: the energy is gone, and nothing is saved.
  expect(await won.attempt("wild-1", 1)).toEqual({
    encounterId: won.encounterId,
    wildId: "wild-1",
    boosts: 1,
    energySpent: 25,
    caught: false,
    creatureId: null,
  });
  expect(await won.caught()).toEqual([]);
  expect((await won.player()).energy).toBe(120);
  expect((await won.player()).discovered).toEqual(discoveredBefore);
  expect(await won.spentToday()).toBe(spentBefore + 25);

  // A try without boosts costs energy too, and this one is caught.
  const plain = await won.attempt("wild-2");
  expect(plain).toMatchObject({ wildId: "wild-2", boosts: 0, energySpent: 10, caught: true });
  expect((await won.player()).energy).toBe(110);
  expect(await won.spentToday()).toBe(spentBefore + 35);

  // Catching that one gave the player a skill this one has as well, and the screen says so.
  expect((await won.view())!.creatures[2].price).toEqual({ energy: 10, newSkills: 0, unknownSkills: 1, rareSkills: 0 });
  // Three boosts cost 15, 30 and 55 on top of the try, and here they make the difference.
  const boosted = await won.attempt("wild-3", 3);
  expect(boosted).toMatchObject({ wildId: "wild-3", boosts: 3, energySpent: 110, caught: true });
  expect((await won.player()).energy).toBe(0);
  expect(await won.spentToday()).toBe(spentBefore + 145);

  // The two caught creatures are the player's now: captured, no parents, never bred, the genes they had in the wild.
  const { _id: ownerId, discovered } = await won.player();
  const kept = await won.caught();
  expect(kept.map((row) => row._id).sort()).toEqual([plain.creatureId, boosted.creatureId].sort());
  for (const [result, from] of [[plain, wild[1]], [boosted, wild[2]]] as const) {
    const row = kept.find((one) => one._id === result.creatureId)!;
    expect(row).toMatchObject({ ownerId, origin: "captured", parentIds: [], breedCount: 0, genes: from.genes });
    expect(row.releasedAt).toBeUndefined();
  }
  // They show in the collection, readable and outside the team. Health is never saved, so they are at full Health.
  const collection = (await won.person.query(api.creatures.list, {}))!;
  expect(collection).toHaveLength(5);
  for (const result of [plain, boosted]) {
    expect(collection.find((creature) => creature.id === result.creatureId)).toMatchObject({
      origin: "captured",
      readable: true,
      className: "Placeholder Red",
      teamPosition: null,
    });
  }
  expect(Object.keys(kept[0]).sort()).toEqual(["_creationTime", "_id", "breedCount", "createdAt", "genes", "origin", "ownerId", "parentIds", "regionIds"]);
  // Their parts count as discovered from now on, each listed once (capture.md 1). The two captures added the
  // parts that were not discovered yet to the end of the list, and nothing else.
  const caughtSkills = [...new Set([wild[1], wild[2]].flatMap((creature) => BODY_PARTS.map((part) => creature.genes[part].skillId)))];
  const alreadyKnown = new Set(discoveredBefore.map((entry) => entry.skillId));
  const added = caughtSkills.filter((skillId) => !alreadyKnown.has(skillId));
  expect(added.length).toBeGreaterThan(0);
  expect(discovered).toEqual([...discoveredBefore, ...added.map((skillId) => ({ skillId, ex: false }))]);
  expect(new Set(discovered.map((entry) => entry.skillId)).size).toBe(discovered.length);
  expect(discovered.every((entry) => entry.ex === false)).toBe(true);

  // One saved try for each creature, and the screen is told what happened to each.
  expect((await won.attempts()).map((row) => [row.wildId, row.boosts, row.energySpent, row.caught, row.creatureId ?? null])).toEqual([
    ["wild-1", 1, 25, false, null],
    ["wild-2", 0, 10, true, plain.creatureId],
    ["wild-3", 3, 110, true, boosted.creatureId],
  ]);
  expect((await won.view())!.creatures.map((creature) => [creature.id, creature.attempt, creature.choices])).toEqual([
    ["wild-1", { boosts: 1, energySpent: 25, caught: false, creatureId: null }, null],
    ["wild-2", { boosts: 0, energySpent: 10, caught: true, creatureId: plain.creatureId }, null],
    ["wild-3", { boosts: 3, energySpent: 110, caught: true, creatureId: boosted.creatureId }, null],
  ]);
  // The win itself is untouched.
  expect((await won.fight()).outcome).toMatchObject({ result: "win", endedBy: "played" });
});

test("a caught creature arrives with no EX, whatever it had in the wild", async () => {
  const won = await afterAWin({ table: TEST_TABLE_IDS.oneExHunter });
  // Every gene of this wild creature is EX. Here it is given EX points too, which no wild creature has.
  const row = await won.saved();
  const wildGenes = Object.fromEntries(BODY_PARTS.map((part) => [part, { ...row.wild[0].genes[part], exPoints: 70 }])) as Genes;
  expect(BODY_PARTS.every((part) => wildGenes[part].ex)).toBe(true);
  await won.t.run((ctx) => ctx.db.patch(row._id, { wild: [{ ...row.wild[0], genes: wildGenes }] }));

  // EX does not change the capture level: it is Easy, like any creature with no rare part.
  expect((await won.view())!.creatures[0].choices!.map((choice) => choice.hint)).toEqual(hintsOf(0));
  await won.withRolls(([roll]) => roll < chanceOf(0));
  const discoveredBefore = (await won.player()).discovered;
  const { caught, creatureId } = await won.attempt("wild-1");
  expect(caught).toBe(true);

  const [kept] = await won.caught();
  expect(kept._id).toBe(creatureId);
  // It is saved with the region its encounter table belongs to, not the one the fight stands in on the map (#429).
  expect(kept.regionIds).toEqual(["placeholder-region"]);
  for (const part of BODY_PARTS) {
    expect(kept.genes[part]).toEqual({ skillId: wildGenes[part].skillId, ex: false, exPoints: 0 });
  }
  // Only the plain versions are discovered by catching it: the player owns no EX version. The only EX versions
  // in the list are the ones the player saw this creature use in the fight (battle.md 5.1).
  const plainBefore = new Set(discoveredBefore.filter((entry) => !entry.ex).map((entry) => entry.skillId));
  const added = BODY_PARTS.map((part) => wildGenes[part].skillId).filter((skillId) => !plainBefore.has(skillId));
  expect(added.length).toBeGreaterThan(0);
  expect((await won.player()).discovered).toEqual([...discoveredBefore, ...added.map((skillId) => ({ skillId, ex: false }))]);
});

test("a try is refused in plain words, and a refused try changes nothing", async () => {
  const won = await afterAWin();
  await won.setEnergy(25);
  const before = { player: await won.player(), spent: await won.spentToday() };
  const { t, encounterId } = won;

  // Signed out.
  await expect(t.mutation(api.capture.attempt, { encounterId, wildId: "wild-1", boosts: 0 })).rejects.toThrow(SIGN_IN);
  // A player who has won nothing.
  const nobody = await newPlayer(t, "nobody");
  await expect(nobody.mutation(api.capture.attempt, { wildId: "wild-1", boosts: 0 })).rejects.toThrow(NO_WON_FIGHT);
  // Someone else's fight.
  await expect(nobody.mutation(api.capture.attempt, { encounterId, wildId: "wild-1", boosts: 0 })).rejects.toThrow(NOT_YOUR_FIGHT);
  // A creature that was not in the fight: one that never existed, and one of the player's own.
  await expect(won.attempt("wild-4")).rejects.toThrow(NOT_IN_THE_FIGHT);
  await expect(won.attempt(won.teamIds[0])).rejects.toThrow(NOT_IN_THE_FIGHT);
  // Too many boosts, fewer than none, and half a boost.
  for (const boosts of [4, -1, 1.5]) await expect(won.attempt("wild-1", boosts)).rejects.toThrow(WRONG_BOOSTS);
  // Boosts the player cannot pay for.
  await expect(won.attempt("wild-1", 2)).rejects.toThrow("That try costs 55 energy and you have 25.");
  await expect(won.attempt("wild-1", 3)).rejects.toThrow("That try costs 110 energy and you have 25.");
  expect((await won.view())!.creatures[0].choices!.map((choice) => choice.canPay)).toEqual([true, true, false, false]);
  // A page from before tries had a price sends none, and one that shows another price sends that one. Neither pays.
  await expect(won.person.mutation(api.capture.attempt, { encounterId, wildId: "wild-1", boosts: 0 })).rejects.toThrow(
    "A try costs energy now. Reload the game to see the price.",
  );
  for (const price of [0, 5, 15, -10, Number.NaN]) {
    await expect(won.person.mutation(api.capture.attempt, { encounterId, wildId: "wild-1", boosts: 0, price })).rejects.toThrow(
      "That try costs 10 energy now. Nothing was spent.",
    );
  }

  expect(await won.attempts()).toEqual([]);
  expect(await won.caught()).toEqual([]);
  expect(await won.player()).toEqual(before.player);
  expect(await won.spentToday()).toBe(before.spent);

  // A second try on the same creature, with the same boosts or with more.
  await won.attempt("wild-1", 1);
  const after = { player: await won.player(), attempts: await won.attempts(), caught: await won.caught() };
  await expect(won.attempt("wild-1", 1)).rejects.toThrow(ALREADY_TRIED);
  await expect(won.attempt("wild-1", 0)).rejects.toThrow(ALREADY_TRIED);
  await expect(won.person.mutation(api.capture.attempt, { wildId: "wild-1", boosts: 0 })).rejects.toThrow(ALREADY_TRIED);
  expect({ player: await won.player(), attempts: await won.attempts(), caught: await won.caught() }).toEqual(after);
});

test("only a fight that was won as a real battle offers anything", async () => {
  /** Nothing is shown, and a try is refused with this sentence. Asking without naming the fight finds no won fight. */
  const offersNothing = async (fight: Awaited<ReturnType<typeof inAFight>>, sentence: string) => {
    expect(await fight.view()).toBeNull();
    expect(await fight.person.query(api.capture.view, {})).toBeNull();
    await expect(fight.attempt("wild-1")).rejects.toThrow(sentence);
    await expect(fight.person.mutation(api.capture.attempt, { wildId: "wild-1", boosts: 0 })).rejects.toThrow(NO_WON_FIGHT);
    expect(await fight.attempts()).toEqual([]);
    expect(await fight.caught()).toEqual([]);
  };

  // A fight that has not started, and one still going.
  const going = await inAFight();
  await offersNothing(going, NOT_OVER);
  await going.person.mutation(api.battles.start, {});
  await offersNothing(going, NOT_OVER);

  // A fight that was lost.
  const lost = await inAFight({ seed: LOSING_SEED });
  expect(await playToTheEnd(lost.person, lost.encounterId)).toBe("loss");
  await offersNothing(lost, NOT_WON);

  // A fight the player ran from.
  const fled = await inAFight();
  await fled.person.mutation(api.battles.start, {});
  await fled.person.mutation(api.fights.runAway, {});
  await offersNothing(fled, NOT_WON);

  // A fight still going at the daily reset, which ends as a loss.
  vi.useFakeTimers({ now: Date.parse("2026-12-27T20:00:00+08:00"), toFake: ["Date"] });
  const reset = await inAFight();
  await reset.person.mutation(api.battles.start, {});
  vi.setSystemTime(Date.parse("2026-12-28T03:00:00+08:00"));
  await reset.t.mutation(internal.reset.endFinishedDays, {});
  expect((await reset.fight()).outcome).toMatchObject({ result: "loss", endedBy: "reset" });
  await offersNothing(reset, NOT_WON);
  vi.useRealTimers();

  // A boss fight whose boss is not in the game, even one that was won as a battle: with no boss entry there is
  // no telling the boss from its escorts, so nothing is offered (D-18). The real list of bosses is empty for now.
  // What a won boss fight with a real entry offers, its escorts and never the boss, is convex/bossFights.test.ts.
  const boss = await afterAWin();
  await boss.t.run((ctx) => ctx.db.patch(boss.encounterId, { kind: "boss", encounterRef: "region-2-boss" }));
  await offersNothing(boss, NOTHING_TO_CAPTURE);

  // A win with no battle behind it, which nothing in the game can make: there are no wild creatures.
  const unplayed = await inAFight({ table: "no-such-table" });
  await winOpenFight(unplayed.t, unplayed.name);
  await offersNothing(unplayed, NOTHING_TO_CAPTURE);
});

test("the same seed gives the same captures", async () => {
  // Two games, the same seed, the same moves: the fight is the same, so the capture rolls are too.
  const once = await afterAWin();
  const again = await afterAWin();
  expect((await again.saved()).randomDraws).toBe((await once.saved()).randomDraws);
  expect(await again.rolls()).toEqual(await once.rolls());

  const results = async (won: typeof once) => {
    const caught: boolean[] = [];
    for (const wildId of ["wild-1", "wild-2", "wild-3"]) caught.push((await won.attempt(wildId)).caught);
    return caught;
  };
  const first = await results(once);
  expect(await results(again)).toEqual(first);
  // And each is what the capture rule gives for the number that follows the battle's last one.
  expect(first).toEqual((await once.rolls()).map((roll) => roll < chanceOf(0)));
});

test("a creature's roll is fixed by the fight: no order, wait, refusal or second try can change it", async () => {
  const won = await afterAWin();
  await won.setEnergy(100);
  // The first creature rolls a number a plain try misses and three boosts would catch.
  await won.withRolls(([one]) => one >= chanceOf(0) && one < chanceOf(0, 3));
  const rolls = await won.rolls();
  const battleBefore = await won.saved();

  // Tried last to first, after a refused try and after asking the screen again: each gets its own number.
  await expect(won.attempt("wild-3", 9)).rejects.toThrow(WRONG_BOOSTS);
  await won.view();
  expect((await won.attempt("wild-3", 2)).caught).toBe(rolls[2] < chanceOf(0, 2));
  expect((await won.attempt("wild-2", 1)).caught).toBe(rolls[1] < chanceOf(0, 1));
  expect((await won.attempt("wild-1", 0)).caught).toBe(false);

  // The miss stands. Trying again with the boosts that would have caught it is refused, and costs nothing.
  const after = { player: await won.player(), attempts: await won.attempts(), caught: await won.caught() };
  await expect(won.attempt("wild-1", 3)).rejects.toThrow(ALREADY_TRIED);
  await expect(won.attempt("wild-1", 3)).rejects.toThrow(ALREADY_TRIED);
  expect({ player: await won.player(), attempts: await won.attempts(), caught: await won.caught() }).toEqual(after);
  expect((await won.view())!.creatures[0]).toMatchObject({ attempt: { boosts: 0, energySpent: 10, caught: false, creatureId: null }, choices: null, price: null });
  // The saved battle is as the fight left it: the capture rolls did not move its count of numbers used.
  expect(await won.saved()).toEqual(battleBefore);
});

test("two tries at once on one creature give one result", async () => {
  const won = await afterAWin();
  await won.setEnergy(100);
  const rolls = await won.rolls();

  const settled = await Promise.allSettled([won.attempt("wild-1", 0), won.attempt("wild-1", 3), won.attempt("wild-1", 3)]);
  const made = settled.flatMap((one) => (one.status === "fulfilled" ? [one.value] : []));
  const refused = settled.flatMap((one) => (one.status === "rejected" ? [one.reason as unknown] : []));
  expect(made).toHaveLength(1);
  expect(refused).toHaveLength(2);
  for (const reason of refused) expect(String(reason)).toContain(ALREADY_TRIED);

  // One saved try, paid for once, with the result its boosts give for the creature's one number.
  const [row] = await won.attempts();
  expect(await won.attempts()).toHaveLength(1);
  expect(made[0]).toMatchObject({ boosts: row.boosts, energySpent: row.energySpent, caught: row.caught });
  expect(row.caught).toBe(rolls[0] < chanceOf(0, row.boosts));
  expect((await won.player()).energy).toBe(100 - row.energySpent);
  expect(await won.caught()).toHaveLength(row.caught ? 1 : 0);
});

test("over many seeds a capture succeeds about as often as its chance, for every capture level", { timeout: 120_000 }, async () => {
  const FIGHTS = 120;

  /** Many copies of a won fight, each with its own seed, a table and three wild creatures of one capture level. */
  const copies = (won: Won, fight: Doc<"encounters">, battle: Doc<"battles">, firstSeed: number, table: string, rareParts: number) =>
    won.t.run(async (ctx) => {
      const made: { encounterId: Id<"encounters">; seed: number }[] = [];
      const { _id: _fightId, _creationTime: _fightTime, ...fightFields } = fight;
      const { _id: _battleId, _creationTime: _battleTime, ...battleFields } = battle;
      for (let seed = firstSeed; seed < firstSeed + FIGHTS; seed += 1) {
        const encounterId = await ctx.db.insert("encounters", { ...fightFields, encounterRef: table, seed });
        const wild = battle.wild.map((creature) => ({ ...creature, genes: withRareParts(rareParts) }));
        await ctx.db.insert("battles", { ...battleFields, encounterId, wild });
        made.push({ encounterId, seed });
      }
      return made;
    });

  const cases = [
    { name: "Easy", rareParts: 0, table: TEST_TABLE_IDS.threeHunters, modifier: 0, boosts: 0, chance: 0.35 },
    { name: "Normal", rareParts: 1, table: TEST_TABLE_IDS.threeHunters, modifier: 0, boosts: 0, chance: 0.25 },
    { name: "Hard", rareParts: 2, table: TEST_TABLE_IDS.threeHunters, modifier: 0, boosts: 0, chance: 0.17 },
    { name: "Very hard", rareParts: 3, table: TEST_TABLE_IDS.threeHunters, modifier: 0, boosts: 0, chance: 0.1 },
    // The table's capture modifier moves the chance: Hard with 20 points added is 37%.
    { name: "Hard on a kinder table", rareParts: 2, table: MODIFIER_TABLES.plus20, modifier: 0.2, boosts: 0, chance: 0.37 },
    // Boosts move it too: Hard with three boosts is the design's worked example, 74.2%.
    { name: "Hard with three boosts", rareParts: 2, table: TEST_TABLE_IDS.threeHunters, modifier: 0, boosts: 3, chance: 0.74232 },
  ];
  for (const [index, one] of cases.entries()) {
    // The chance written above is the one the capture rule gives.
    const chance = chanceOf(one.rareParts, one.boosts, one.modifier);
    expect(chance, one.name).toBeCloseTo(one.chance);
    // Each level gets a game of its own, so no try has to read past the hundreds of fights before it.
    const won = await afterAWin();
    await won.setEnergy(1_000_000);
    const battle = await won.saved();
    let caught = 0;
    let tries = 0;
    let unlikeTheRule = 0;
    for (const { encounterId, seed } of await copies(won, await won.fight(), battle, index * 10_000 + 1, one.table, one.rareParts)) {
      for (const [wildPlace, wildId] of ["wild-1", "wild-2", "wild-3"].entries()) {
        const result = await won.person.mutation(api.capture.attempt, { encounterId, wildId, boosts: one.boosts, price: await shownPrice(won.person, encounterId, wildId, one.boosts) });
        tries += 1;
        if (result.caught) caught += 1;
        // Every single result is what the capture rule gives for that fight's own number.
        if (result.caught !== numberAt(seed, battle.randomDraws + wildPlace) < chance) unlikeTheRule += 1;
      }
    }
    expect(tries, one.name).toBe(FIGHTS * 3);
    expect(unlikeTheRule, one.name).toBe(0);
    expect(caught / tries, one.name).toBeGreaterThan(one.chance - 0.06);
    expect(caught / tries, one.name).toBeLessThan(one.chance + 0.06);
  }
});

test("the word follows the capture level, the table's capture modifier and the boosts", async () => {
  const hints = (view: CaptureView | null) => view!.creatures.map((creature) => creature.choices!.map((choice) => choice.hint));

  // Easy is 35%, Normal 25% and Hard 17%, and each boost closes a quarter of the gap to 90%.
  const won = await afterAWin();
  await won.setRareParts([0, 1, 2]);
  expect(hints(await won.view())).toEqual([
    ["Fair", "Good", "Strong", "Strong"],
    ["Fair", "Good", "Strong", "Strong"],
    ["Slim", "Good", "Good", "Strong"],
  ]);
  // Very hard is 10%, and three or more rare parts are all Very hard.
  await won.setRareParts([3, 3, 0]);
  const veryHard = hints(await won.view());
  expect(veryHard[0]).toEqual(hintsOf(3));
  expect(veryHard[0][0]).toBe("Slim");
  expect(veryHard[1]).toEqual(veryHard[0]);

  // A table with 20 points added: Easy becomes 55%. With 20 taken away it becomes 15%.
  const kinder = await afterAWin({ table: MODIFIER_TABLES.plus20 });
  expect(hints(await kinder.view())).toEqual([0, 1, 2].map(() => ["Good", "Strong", "Strong", "Strong"]));
  const harsher = await afterAWin({ table: MODIFIER_TABLES.minus20 });
  expect(hints(await harsher.view())).toEqual([0, 1, 2].map(() => ["Slim", "Good", "Good", "Strong"]));
  // The modifier moves every level on its table, and the answer is always the capture rule's own word.
  await kinder.setRareParts([1, 2, 3]);
  expect(hints(await kinder.view())).toEqual([hintsOf(1, 0.2), hintsOf(2, 0.2), hintsOf(3, 0.2)]);
});

test("nothing sent to the browser gives away the chance or the roll", async () => {
  // Every capture level, on a plain table and on one with a capture modifier, before and after the tries.
  const sent: unknown[] = [];
  for (const [table, modifier, rareParts] of [
    [TEST_TABLE_IDS.threeHunters, 0, [0, 1, 2]],
    [MODIFIER_TABLES.plus20, 0.2, [3, 2, 0]],
  ] as const) {
    const won = await afterAWin({ table });
    await won.setEnergy(100);
    await won.setRareParts([...rareParts]);
    // The first creature is tried plain and caught, and the second is tried with one boost and missed, so both
    // answers are in what was sent.
    await won.withRolls(([one, two]) => one < chanceOf(rareParts[0], 0, modifier) && two >= chanceOf(rareParts[1], 1, modifier));
    sent.push(await won.view(), await won.person.query(api.capture.view, {}));
    for (const [boosts, wildId] of ["wild-1", "wild-2", "wild-3"].entries()) {
      sent.push(await won.attempt(wildId, boosts), await won.view());
    }
  }
  const text = JSON.stringify(sent).replaceAll(/"(new|unknown|rare)Skills"/g, "");
  expect(text).toContain('"caught":true');
  expect(text).toContain('"caught":false');

  // Only these fields are ever sent.
  const fields = new Set<string>();
  const numbers = new Set<number>();
  const walk = (value: unknown) => {
    if (typeof value === "number") numbers.add(value);
    if (Array.isArray(value)) value.forEach(walk);
    else if (value && typeof value === "object") {
      for (const [field, inside] of Object.entries(value)) {
        fields.add(field);
        walk(inside);
      }
    }
  };
  walk(sent);
  expect([...fields].sort()).toEqual(
    ["attempt", "boostPrices", "boosts", "canPay", "caught", "choices", "classId", "className", "creatureId", "creatures", "encounterId", "energy", "energySpent", "hint", "id", "leftBehind", "leftByYou", "newSkills", "price", "rareSkills", "unknownSkills", "wildId"].sort(),
  );
  // Every number sent is a count of boosts or skills, or a price in energy, and every price ends in 0 or 5.
  expect([...numbers].every((number) => Number.isInteger(number) && (number <= BODY_PARTS.length || number % 5 === 0))).toBe(true);
  // The only words about the chance are the four hint words.
  const hints = new Set<string>();
  for (const view of sent as (CaptureView | null)[]) {
    for (const creature of view?.creatures ?? []) for (const choice of creature.choices ?? []) hints.add(choice.hint);
  }
  expect([...hints].every((hint) => (HINT_WORDS as readonly string[]).includes(hint))).toBe(true);
  // And none of the words the server keeps to itself.
  for (const word of ["chance", "roll", "level", "difficult", "modifier", "seed", "random", "draw", "genes", "skill", "rare", "easy", "normal", "hard", "style", "sharp"]) {
    expect(text.toLowerCase()).not.toContain(word);
  }
  expect(text).not.toMatch(/\d\.\d/);
});

/** Gives a won fight's first wild creature these genes, and the player exactly these discovered skills. */
async function firstCreatureIs(won: Won, wildGenes: Genes, discovered: { skillId: string; ex: boolean }[] = []) {
  const row = await won.saved();
  const { _id } = await won.player();
  const wild = row.wild.map((creature, index) => (index === 0 ? { ...creature, genes: wildGenes } : creature));
  await won.t.run(async (ctx) => {
    await ctx.db.patch(row._id, { wild });
    await ctx.db.patch(_id, { discovered });
  });
  return (await won.view())!.creatures[0];
}

test("a ? never shows in the price: creatures that look the same to the player cost the same, whatever is under it", async () => {
  const won = await afterAWin();
  await won.setEnergy(500);
  const arms = (skillId: string, ex = false) => genes("red", { arms: { skillId, ex, exPoints: 0 } });
  // Under the one "?": a common skill, an uncommon one, a rare one, each of them as EX, and the EX version of a skill
  // the player has on their own creatures.
  const hidden = [
    ...["2", "3", "4"].flatMap((number) => [arms(`placeholder-red-arms-${number}`), arms(`placeholder-red-arms-${number}`, true)]),
    arms("placeholder-red-arms-1", true),
  ];
  for (const wildGenes of hidden) {
    const { price, choices } = await firstCreatureIs(won, wildGenes);
    expect(price, JSON.stringify(wildGenes.arms)).toEqual({ energy: 10, newSkills: 0, unknownSkills: 1, rareSkills: 0 });
    expect(choices!.map((choice) => choice.energy)).toEqual([10, 25, 55, 110]);
  }
  // With every part a "?" it is the same again.
  const blue = await firstCreatureIs(won, genes("blue"));
  const green = await firstCreatureIs(won, genes("green", { tail: { skillId: "placeholder-green-tail-3", ex: true, exPoints: 0 } }));
  expect(blue.price).toEqual({ energy: 15, newSkills: 0, unknownSkills: 5, rareSkills: 0 });
  expect(green.price).toEqual(blue.price);

  // The refusal of a wrong price says no more than the page does.
  const wrong = () => won.person.mutation(api.capture.attempt, { encounterId: won.encounterId, wildId: "wild-1", boosts: 0, price: 0 });
  await expect(wrong()).rejects.toThrow("That try costs 15 energy now.");
});

test("the price follows what the player can see: rare skills, and the skills they have on a creature now", async () => {
  const won = await afterAWin();
  const seen = (creatureGenes: Genes) => BODY_PARTS.map((part) => ({ skillId: creatureGenes[part].skillId, ex: false }));
  const priceOf = async (wildGenes: Genes) => (await firstCreatureIs(won, wildGenes, seen(wildGenes))).price;

  // Every skill is on the player's own team.
  expect(await priceOf(genes("red"))).toEqual({ energy: 5, newSkills: 0, unknownSkills: 0, rareSkills: 0 });
  expect(await priceOf(genes("blue"))).toEqual({ energy: 15, newSkills: 5, unknownSkills: 0, rareSkills: 0 });
  // One rare skill they have not got, and three.
  expect(await priceOf(withRareParts(1))).toEqual({ energy: 20, newSkills: 1, unknownSkills: 0, rareSkills: 1 });
  expect(await priceOf(withRareParts(3))).toEqual({ energy: 40, newSkills: 3, unknownSkills: 0, rareSkills: 3 });
  // It is the same however often the page asks.
  const again = await won.view();
  expect(await won.view()).toEqual(again);

  // Owning the rare one makes it cheaper, and letting that creature go makes it new once more.
  const kept = await give(won.t, won.name, withRareParts(1));
  expect(await priceOf(withRareParts(1))).toEqual({ energy: 15, newSkills: 0, unknownSkills: 0, rareSkills: 1 });
  await won.t.run((ctx) => ctx.db.patch(kept, { releasedAt: 1 }));
  expect(await priceOf(withRareParts(1))).toEqual({ energy: 20, newSkills: 1, unknownSkills: 0, rareSkills: 1 });
});

test("no try is free, and a player with too little energy, or a debt, is refused in plain words and can always leave", async () => {
  const won = await afterAWin();
  for (const energy of [9, 0, -20]) {
    await won.setEnergy(energy);
    expect((await won.view())!.creatures[0].choices!.map((choice) => choice.canPay)).toEqual([false, false, false, false]);
    await expect(won.attempt("wild-1")).rejects.toThrow(`That try costs 10 energy and you have ${energy}.`);
    expect((await won.player()).energy).toBe(energy);
  }
  expect(await won.attempts()).toEqual([]);
  // Exactly enough is enough.
  await won.setEnergy(10);
  await won.attempt("wild-1");
  expect((await won.player()).energy).toBe(0);
  // Leaving the others costs nothing, and lets the player go on.
  await won.person.mutation(api.capture.leaveRest, { encounterId: won.encounterId });
  expect((await won.player()).energy).toBe(0);
  expect(await won.person.query(api.capture.waiting, {})).toBeNull();
});

test("a second device never pays twice, and one that shows an old price is told the new one", async () => {
  const won = await afterAWin();
  await won.setEnergy(100);
  // Both creatures have the same new skill, and the first is caught.
  const row = await won.saved();
  const blue = genes("blue");
  const { _id } = await won.player();
  await won.t.run(async (ctx) => {
    await ctx.db.patch(row._id, { wild: row.wild.map((creature) => ({ ...creature, genes: blue })) });
    await ctx.db.patch(_id, { discovered: BODY_PARTS.map((part) => ({ skillId: blue[part].skillId, ex: false })) });
  });
  await won.withRolls(([one]) => one < chanceOf(0));
  const press = (wildId: string, price: number) => won.person.mutation(api.capture.attempt, { encounterId: won.encounterId, wildId, boosts: 0, price });

  const settled = await Promise.allSettled([press("wild-1", 15), press("wild-1", 15)]);
  expect(settled.map(({ status }) => status).sort()).toEqual(["fulfilled", "rejected"]);
  expect((await won.player()).energy).toBe(85);
  // The other device still shows 15 for the second one, but its skills are not new any more.
  await expect(press("wild-2", 15)).rejects.toThrow("That try costs 5 energy now. Nothing was spent.");
  expect((await won.player()).energy).toBe(85);
  await press("wild-2", 5);
  expect((await won.player()).energy).toBe(80);
  expect((await won.attempts()).map((made) => made.energySpent)).toEqual([15, 5]);
});

test("another player sees nothing of someone's capture step and cannot try it", async () => {
  const won = await afterAWin();
  const { t, encounterId } = won;
  const mine = await won.view();

  const other = await newPlayer(t, "other");
  expect(await other.query(api.capture.view, { encounterId })).toBeNull();
  expect(await other.query(api.capture.view, {})).toBeNull();
  await expect(other.mutation(api.capture.attempt, { encounterId, wildId: "wild-1", boosts: 0 })).rejects.toThrow(NOT_YOUR_FIGHT);
  await expect(other.mutation(api.capture.attempt, { wildId: "wild-1", boosts: 0 })).rejects.toThrow(NO_WON_FIGHT);
  // Nor does someone who is signed out.
  expect(await t.query(api.capture.view, { encounterId })).toBeNull();
  expect(await t.query(api.capture.view, {})).toBeNull();
  expect(await won.attempts()).toEqual([]);

  // Once the other player wins a fight of their own, each still sees only their own.
  const theirs = await afterAWin({ name: "third" }, t);
  expect((await theirs.person.query(api.capture.view, {}))!.encounterId).toBe(theirs.encounterId);
  expect(await theirs.person.query(api.capture.view, { encounterId })).toBeNull();
  await theirs.attempt("wild-1");
  expect(await won.person.query(api.capture.view, {})).toEqual(mine);
  expect(await won.attempts()).toEqual([]);
});

test("after a win the player cannot walk on until every creature is tried or left (#344)", async () => {
  const DECIDE = "Try or leave the wild creatures you beat first.";
  const first = await afterAWin();
  const { t, person, name } = first;
  const waiting = () => person.query(api.capture.waiting, {});
  const canMove = async () => (await person.query(api.walk.here, {}))!.canMove;
  // A step with the dice at their highest, so it never starts a new fight.
  const step = () => {
    vi.spyOn(Math, "random").mockReturnValue(0.99);
    return person.mutation(api.walk.move, { direction: "up" }).finally(() => vi.restoreAllMocks());
  };

  // Won, and nothing decided: the map holds them, and says so to a browser that asks to move all the same.
  expect(await waiting()).toBe(first.encounterId);
  expect(await canMove()).toBe(false);
  const { position, energy } = await first.player();
  await expect(step()).rejects.toThrow(DECIDE);
  expect(await first.player()).toMatchObject({ position, energy });

  // One tried is not all of them.
  await first.attempt("wild-1");
  await expect(step()).rejects.toThrow(DECIDE);

  // Leaving the rest lets them go. What was tried still shows, and the others cannot be tried any more.
  expect(await person.mutation(api.capture.leaveRest, { encounterId: first.encounterId })).toBeNull();
  expect(await waiting()).toBeNull();
  expect(await canMove()).toBe(true);
  const left = (await first.view())!;
  expect(left).toMatchObject({ leftByYou: true, leftBehind: false });
  expect(left.creatures.map((creature) => [creature.attempt !== null, creature.choices])).toEqual([[true, null], [false, null], [false, null]]);
  await expect(first.attempt("wild-2")).rejects.toThrow("You left those creatures. They cannot be tried any more.");
  expect(await first.attempts()).toHaveLength(1);
  // Doing it twice changes nothing.
  const before = await first.saved();
  await person.mutation(api.capture.leaveRest, { encounterId: first.encounterId });
  expect(await first.saved()).toEqual(before);
  await step();

  // A fight that is lost, or run from, offers nothing, so it holds nobody.
  expect(await playToTheEnd(person, await stepIntoAFight(t, person, name, { seed: LOSING_SEED }))).toBe("loss");
  expect(await waiting()).toBeNull();
  await stepIntoAFight(t, person, name);
  await person.mutation(api.fights.runAway, {});
  expect(await canMove()).toBe(true);

  // Trying every one is deciding too: there is nothing left to leave.
  const nextId = await stepIntoAFight(t, person, name);
  expect(await playToTheEnd(person, nextId)).toBe("win");
  expect(await waiting()).toBe(nextId);
  for (const wildId of ["wild-1", "wild-2", "wild-3"]) await person.mutation(api.capture.attempt, { encounterId: nextId, wildId, boosts: 0, price: await shownPrice(person, nextId, wildId) });
  expect(await waiting()).toBeNull();
  expect(await canMove()).toBe(true);
});

test("only the player whose fight it is can leave its creatures, and a fight that offers nothing has none to leave (#344)", async () => {
  const won = await afterAWin();
  const other = await newPlayer(won.t, "luis");
  await expect(other.mutation(api.capture.leaveRest, { encounterId: won.encounterId })).rejects.toThrow("That fight is not yours.");
  await expect(won.t.mutation(api.capture.leaveRest, { encounterId: won.encounterId })).rejects.toThrow("Please sign in again.");
  expect(await other.query(api.capture.waiting, {})).toBeNull();
  expect(await won.t.query(api.capture.waiting, {})).toBeNull();
  expect(await won.person.query(api.capture.waiting, {})).toBe(won.encounterId);
  // One player deciding holds nobody else.
  expect((await other.query(api.walk.here, {}))!.canMove).toBe((await other.query(api.players.me, {}))!.energy > 0);

  const lost = await inAFight({ seed: LOSING_SEED, name: "mira" }, won.t);
  expect(await playToTheEnd(lost.person, lost.encounterId)).toBe("loss");
  await expect(lost.person.mutation(api.capture.leaveRest, { encounterId: lost.encounterId })).rejects.toThrow("You can only capture after a fight you won.");
});

test("at the player's daily reset any creature not yet tried is left behind, and the win stands", async () => {
  vi.useFakeTimers({ now: Date.parse("2026-12-27T20:00:00+08:00"), toFake: ["Date"] });
  const won = await afterAWin();
  const tried = await won.attempt("wild-1");
  expect((await won.view())!.leftBehind).toBe(false);

  // One minute before the reset it still waits.
  vi.setSystemTime(Date.parse("2026-12-28T02:59:00+08:00"));
  expect((await won.view())!.creatures.map((creature) => creature.choices !== null)).toEqual([false, true, true]);

  vi.setSystemTime(Date.parse("2026-12-28T03:00:00+08:00"));
  // The fight can still be looked at by name: what was tried still shows, and nothing is left to choose.
  const after = (await won.view())!;
  expect(after.leftBehind).toBe(true);
  expect(after.creatures.map((creature) => creature.choices)).toEqual([null, null, null]);
  expect(after.creatures[0].attempt).toEqual({ boosts: 0, energySpent: tried.energySpent, caught: tried.caught, creatureId: tried.creatureId });
  expect(after.creatures.slice(1).map((creature) => creature.attempt)).toEqual([null, null]);
  // It holds the player no longer (#344), and it is no longer today's last won fight.
  expect(await won.person.query(api.capture.waiting, {})).toBeNull();
  expect(await won.person.query(api.capture.view, {})).toBeNull();

  await expect(won.attempt("wild-2")).rejects.toThrow(LEFT_BEHIND);
  await expect(won.person.mutation(api.capture.attempt, { wildId: "wild-2", boosts: 0 })).rejects.toThrow(NO_WON_FIGHT);
  expect(await won.attempts()).toHaveLength(1);
  expect(await won.caught()).toHaveLength(tried.caught ? 1 : 0);
  expect((await won.fight()).outcome).toMatchObject({ result: "win", endedBy: "played" });
});
