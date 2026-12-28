// @vitest-environment edge-runtime
import { afterEach, expect, test, vi } from "vitest";
import { BODY_PARTS, type BodyPart, type Creature } from "../packages/contracts/src/index.ts";
import { PLAIN_ATTACK_ID, type BattleEvent, type Move } from "../packages/game-rules/src/battle/battle.ts";
import { awardExForWin, STARTING_EX_SETTINGS } from "../packages/game-rules/src/ex/ex-progress.ts";
import { seededRandom } from "../packages/game-rules/src/random.ts";
import { api, internal } from "./_generated/api";
import type { Doc, Id } from "./_generated/dataModel";
import type { BattleView } from "./battles";
import { BREEDING_ENERGY_COST } from "./breedingSettings";
import { TEST_CLASSES } from "./test.classes";
import { TEST_ENCOUNTER_TABLES, TEST_TABLE_IDS } from "./test.encounterTables";
import { emptyGame, newPlayerWithNothing as newPlayer, setTotalLevel, winOpenFight } from "./test.setup";
import { UNLOCKS } from "./unlocks";

// EX progress on the server (card #59, docs/design/breeding-ex.md section 2). The rule itself has its own tests in
// packages/game-rules/src/ex/. These play real fights on the server and look at what is saved and what is sent.

// The real class list and the real list of encounter tables are both empty for now, so these tests use made-up
// ones: the tables of convex/test.encounterTables.ts, and two more that differ only in their EX value.
const MORE_TABLES = vi.hoisted(() => ({ noExValue: "test-no-ex-value", deeper: "test-deeper", deeperExValue: 20 }));
vi.mock("./classes", async () => ({ CLASSES: (await import("./test.classes")).TEST_CLASSES }));
vi.mock("./encounterTables", async () => {
  const { TEST_ENCOUNTER_TABLES: tables, TEST_TABLE_IDS: ids } = await import("./test.encounterTables");
  const oneHunter = tables.find((table) => table.id === ids.oneHunter)!;
  return {
    ENCOUNTER_TABLES: [
      ...tables,
      { ...oneHunter, id: MORE_TABLES.noExValue, exValue: 0 },
      { ...oneHunter, id: MORE_TABLES.deeper, exValue: MORE_TABLES.deeperExValue },
    ],
  };
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

/** What a win against the made-up tables gives each creature, and what a gene needs. */
const EX_VALUE = TEST_ENCOUNTER_TABLES.find((table) => table.id === TEST_TABLE_IDS.oneHunter)!.exValue;
const NEEDED = STARTING_EX_SETTINGS.pointsNeeded;

type Game = ReturnType<typeof emptyGame>;
type Person = Awaited<ReturnType<typeof newPlayer>>;
type Colour = "red" | "blue" | "green";
type Genes = Creature["genes"];
type Going = Extract<BattleView, { status: "going" | "over" }>;

/** Five genes: skill number 1 of one made-up class on every part, with no EX points. */
function genes(colour: Colour, change: Partial<Genes> = {}): Genes {
  const entries = BODY_PARTS.map((part) => [part, { skillId: `placeholder-${colour}-${part}-1`, ex: false, exPoints: 0 }]);
  return { ...(Object.fromEntries(entries) as Genes), ...change };
}
/** The same five genes, all EX but the parts named, which have these points. */
function nearlyAllEx(colour: Colour, open: Partial<Record<BodyPart, number>>): Genes {
  const plain = genes(colour);
  const entries = BODY_PARTS.map((part) => [
    part,
    part in open ? { ...plain[part], exPoints: open[part]! } : { ...plain[part], ex: true, exPoints: NEEDED },
  ]);
  return Object.fromEntries(entries) as Genes;
}

const place = { region: { x: 1, y: 1 }, map: { x: 1, y: 1 }, tile: { x: 2, y: 2 } };

async function playerOf(t: Game, displayName: string) {
  const players = await t.run((ctx) => ctx.db.query("players").collect());
  return players.find((player) => player.displayName === displayName)!;
}

/** Puts a creature straight into the database for a player. */
async function give(t: Game, displayName: string, creatureGenes: Genes, change: Partial<Doc<"creatures">> = {}) {
  const { _id: ownerId } = await playerOf(t, displayName);
  return t.run((ctx) =>
    ctx.db.insert("creatures", {
      ownerId,
      genes: creatureGenes,
      origin: "captured",
      parentIds: [],
      breedCount: 0,
      createdAt: 1,
      ...change,
    }),
  );
}

interface FightSetUp {
  /** The player's team, one colour or one set of genes for each creature. */
  team?: (Colour | Genes)[];
  /** Which made-up encounter table the fight uses. Left out, it is one wild creature. */
  table?: string;
  seed?: number;
  name?: string;
}

/** Walks a player into a fight the real way: one step with the dice at 0. Then points the fight at a table and a seed. */
async function stepIntoAFight(t: Game, person: Person, name: string, setUp: FightSetUp = {}) {
  // After a win the player leaves the creatures they beat, so that they can walk on (#344).
  const deciding = await person.query(api.capture.waiting, {});
  if (deciding) await person.mutation(api.capture.leaveRest, { encounterId: deciding });
  const { _id } = await playerOf(t, name);
  await t.run((ctx) => ctx.db.patch(_id, { energy: 20, quietMovesLeft: 0, position: { ...place, tile: { x: 1, y: 2 } } }));
  vi.spyOn(Math, "random").mockReturnValue(0);
  await person.mutation(api.walk.move, { direction: "right" });
  vi.restoreAllMocks();
  return t.run(async (ctx) => {
    const fights = await ctx.db.query("encounters").collect();
    const fight = fights.find((one) => one.playerId === _id && !one.outcome)!;
    // One map next to the first one, where a group can be more than one creature (battle.md 2.5).
    await ctx.db.patch(fight._id, { position: { ...fight.position, map: { x: 0, y: 1 } }, encounterRef: setUp.table ?? TEST_TABLE_IDS.oneHunter, seed: setUp.seed ?? 1 });
    return fight._id;
  });
}

/** One fight of a player, open or over, with what the tests ask about it. */
function fightOf(t: Game, person: Person, name: string, creatureIds: Id<"creatures">[], encounterId: Id<"encounters">) {
  const row = () => t.run(async (ctx) => (await ctx.db.get(encounterId))!);
  const saved = async () => (await t.run((ctx) => ctx.db.query("battles").collect())).find((one) => one.encounterId === encounterId)!;
  /** What the battle screen is told about this fight, open or over. */
  const view = async () => (await person.query(api.battles.view, { encounterId })) as Going;
  /** The team's creatures as they are saved now, in team order. A creature that is gone is null. */
  const team = () => t.run((ctx) => Promise.all(creatureIds.map((id) => ctx.db.get(id))));
  return { t, person, name, creatureIds, encounterId, row, saved, view, team };
}
type TestFight = ReturnType<typeof fightOf>;

/** A new player with a team, standing in an open fight that has not started. */
async function inAFight(setUp: FightSetUp = {}, t: Game = emptyGame()) {
  const name = setUp.name ?? "tala";
  const person = await newPlayer(t, name);
  const creatureIds: Id<"creatures">[] = [];
  for (const member of setUp.team ?? ["red", "red", "red"]) {
    creatureIds.push(await give(t, name, typeof member === "string" ? genes(member) : member));
  }
  if (creatureIds.length > 0) await person.mutation(api.team.choose, { creatureIds });
  return fightOf(t, person, name, creatureIds, await stepIntoAFight(t, person, name, setUp));
}

/** The same player and team, walked into their next fight. */
const nextFight = async (fight: TestFight, setUp: FightSetUp = {}) =>
  fightOf(fight.t, fight.person, fight.name, fight.creatureIds, await stepIntoAFight(fight.t, fight.person, fight.name, setUp));

type Chooser = (view: Going) => Move;
/** Uses the creature's attack on the first enemy it may choose, or the plain attack. It never names one of the player's creatures. */
const attack: Chooser = (view) => {
  const moves = view.turn!.moves;
  const chosen = moves.find((move) => move.skillId.endsWith("-arms-1")) ?? moves.find((move) => move.skillId === PLAIN_ATTACK_ID)!;
  return { skillId: chosen.skillId, targetId: chosen.targets![0] };
};
/** Only ever uses the plain attack. */
const plainAttackOnly: Chooser = (view) => {
  const chosen = view.turn!.moves.find((move) => move.skillId === PLAIN_ATTACK_ID)!;
  return { skillId: chosen.skillId, targetId: chosen.targets![0] };
};

type MoveAnswer = Awaited<ReturnType<typeof sendMove>>;
const sendMove = (fight: TestFight, chosen: Move) => fight.person.mutation(api.battles.move, chosen);

/**
 * Starts a fight and plays it to its end. Returns every move and every answer, and the answer to the move
 * that ended it. `beforeMove` runs before each move, with what the screen is told at that moment.
 */
async function playOut(fight: TestFight, choose: Chooser = attack, beforeMove?: (view: Going, moveNumber: number) => Promise<void>) {
  await fight.person.mutation(api.battles.start, {});
  const moves: Move[] = [];
  const answers: MoveAnswer[] = [];
  for (let count = 0; count < 300; count += 1) {
    const view = await fight.view();
    if (view.status === "over") break;
    await beforeMove?.(view, count);
    const chosen = choose(view);
    moves.push(chosen);
    answers.push(await sendMove(fight, chosen));
    if (answers.at(-1)!.result) break;
  }
  const last = answers.at(-1)!;
  expect(last.result).not.toBeNull();
  return { moves, answers, last, result: last.result! };
}

/** The points on each of a creature's five genes, in body-part order. */
const points = (row: Doc<"creatures"> | null) => BODY_PARTS.map((part) => row!.genes[part].exPoints);
const totalPoints = (row: Doc<"creatures"> | null) => points(row).reduce((sum, one) => sum + one, 0);
const everyCreature = (t: Game) => t.run((ctx) => ctx.db.query("creatures").collect());

test("a win gives every creature that fought the encounter's EX value on one gene, saved on the creature, and the player is told", async () => {
  // Three wild creatures, and a seed where the player wins with some of their own creatures knocked out.
  const fight = await inAFight({ table: TEST_TABLE_IDS.threeHunters, seed: 1 });
  const { answers, last } = await playOut(fight, attack, async (view) => {
    // While the fight is going there is nothing to tell.
    expect(view.exAwards).toEqual([]);
  });
  expect(last.result).toBe("win");
  const over = await fight.view();
  expect(over.creatures.filter((creature) => creature.side === "player" && creature.defeated).length).toBeGreaterThan(0);

  // Every creature in the team earns, knocked out or not: one gene each, in team order (2.1).
  expect(last.exAwards.map((award) => award.creatureId)).toEqual(fight.creatureIds);
  for (const award of last.exAwards) {
    expect(BODY_PARTS).toContain(award.part);
    expect(award).toEqual({
      creatureId: award.creatureId,
      part: award.part,
      skillId: `placeholder-red-${award.part}-1`,
      points: EX_VALUE,
      exPoints: EX_VALUE,
      exPointsNeeded: NEEDED,
      becameEx: false,
    });
  }

  // It is saved on the creatures: that one gene has the points, and nothing else about the creature changed.
  const team = await fight.team();
  team.forEach((row, index) => {
    const { part } = last.exAwards[index];
    expect(row).toMatchObject({ origin: "captured", parentIds: [], breedCount: 0, createdAt: 1 });
    expect(row!.genes).toEqual(genes("red", { [part]: { skillId: `placeholder-red-${part}-1`, ex: false, exPoints: EX_VALUE } }));
  });

  // Only the move that won the fight carries it, and the battle screen is told the same once the fight is over.
  for (const answer of answers.slice(0, -1)) expect(answer).toMatchObject({ result: null, exAwards: [] });
  expect(over).toMatchObject({ status: "over", result: "win", endedBy: "played" });
  expect(over.exAwards).toEqual(last.exAwards);

  // The collection screen's list shows the progress.
  const listed = (await fight.person.query(api.creatures.list, {}))!;
  for (const award of last.exAwards) {
    const creature = listed.find((one) => one.id === award.creatureId)!;
    expect(creature.parts.map((part) => part.exPoints)).toEqual(BODY_PARTS.map((part) => (part === award.part ? EX_VALUE : 0)));
    expect(creature.parts.find((part) => part.part === award.part)).toMatchObject({ ex: false, exPointsNeeded: NEEDED });
  }
});

test("a second win adds to the first, and an encounter with a higher EX value gives more", async () => {
  const first = await inAFight({ seed: 1 });
  const won = await playOut(first);
  expect(won.result).toBe("win");
  for (const row of await first.team()) expect(totalPoints(row)).toBe(EX_VALUE);

  const second = await nextFight(first, { seed: 2 });
  expect((await playOut(second)).result).toBe("win");
  for (const row of await first.team()) expect(totalPoints(row)).toBe(2 * EX_VALUE);

  // The same wild creature from a table that is worth more (2.2).
  const deeper = await nextFight(first, { seed: 3, table: MORE_TABLES.deeper });
  const { last } = await playOut(deeper);
  expect(last.result).toBe("win");
  expect(last.exAwards.map((award) => award.points)).toEqual(first.creatureIds.map(() => MORE_TABLES.deeperExValue));
  for (const row of await first.team()) expect(totalPoints(row)).toBe(2 * EX_VALUE + MORE_TABLES.deeperExValue);
  // Each gene's points in the answer are what is saved on it.
  const team = await first.team();
  last.exAwards.forEach((award, index) => expect(team[index]!.genes[award.part].exPoints).toBe(award.exPoints));

  // Each fight keeps what it gave, so its screen can still say so later.
  expect((await first.view()).exAwards).toEqual(won.last.exAwards);
  expect((await deeper.view()).exAwards).toEqual(last.exAwards);
});

test("a gene that reaches the line becomes EX, points past the line are dropped, and the next fight uses the EX version", async () => {
  // One creature with four EX genes, and arms two points short. A win is worth more than two.
  const short = 2;
  expect(EX_VALUE).toBeGreaterThan(short);
  const armsId = "placeholder-red-arms-1";
  const arms = TEST_CLASSES.flatMap((creatureClass) => creatureClass.skills).find((skill) => skill.id === armsId)!;
  expect(arms.exEffects).not.toEqual(arms.effects);
  const fight = await inAFight({ seed: 1, team: [nearlyAllEx("red", { arms: NEEDED - short }), "red", "red"] });
  const [almost] = fight.creatureIds;
  const armsUsedBy = (events: BattleEvent[]) =>
    events.flatMap((event) => (event.type === "skillUsed" && event.byId === almost && event.skillId === armsId ? [event.ex] : []));
  const armsShown = (view: Going) => view.creatures.find((creature) => creature.id === almost)!.skills.find((skill) => skill.part === "arms");

  const first = await playOut(fight);
  expect(first.result).toBe("win");
  // Arms was its only gene not yet EX, so arms is the gene that earned (2.6, wasted points).
  expect(first.last.exAwards[0]).toEqual({
    creatureId: almost,
    part: "arms",
    skillId: armsId,
    points: short,
    exPoints: NEEDED,
    exPointsNeeded: NEEDED,
    becameEx: true,
  });
  expect((await fight.team())[0]!.genes).toEqual(nearlyAllEx("red", {}));
  // The fight it was earned in was fought with the plain version from start to end.
  const fought = await fight.view();
  expect(armsShown(fought)).toMatchObject({ ex: false, effects: arms.effects });
  expect(armsUsedBy(fought.events).length).toBeGreaterThan(0);
  expect(armsUsedBy(fought.events)).not.toContain(true);

  // The collection screen's list shows the gene as EX, with the EX version's effects.
  const listed = (await fight.person.query(api.creatures.list, {}))!.find((creature) => creature.id === almost)!;
  expect(listed.parts.map((part) => part.ex)).toEqual([true, true, true, true, true]);
  expect(listed.parts.find((part) => part.part === "arms")).toMatchObject({
    ex: true,
    exPoints: NEEDED,
    skill: { effects: arms.exEffects },
  });

  // The next fight shows and uses the EX version.
  const next = await nextFight(fight, { seed: 2 });
  await next.person.mutation(api.battles.start, {});
  expect(armsShown(await next.view())).toMatchObject({ skillId: armsId, ex: true, effects: arms.exEffects });
  const second = await playOut(next);
  expect(second.result).toBe("win");
  const used = armsUsedBy((await next.view()).events);
  expect(used.length).toBeGreaterThan(0);
  expect(used).not.toContain(false);

  // With all five genes EX it earns nothing more (2.1). The other two still do.
  expect(second.last.exAwards.map((award) => award.creatureId)).toEqual(fight.creatureIds.slice(1));
  expect((await fight.team())[0]!.genes).toEqual(nearlyAllEx("red", {}));
});

test("a loss, a fight the player ran from, a fight ended by the daily reset and a win with no battle behind it give nothing", async () => {
  // Each creature is one win from an EX gene, so anything given would show.
  const close = () => nearlyAllEx("red", { tail: NEEDED - 1 });

  // A loss (2.1).
  const lost = await inAFight({ team: [close()], table: TEST_TABLE_IDS.threeHunters });
  const before = await everyCreature(lost.t);
  const { last } = await playOut(lost, plainAttackOnly);
  expect(last).toMatchObject({ result: "loss", exAwards: [] });
  expect(await lost.view()).toMatchObject({ status: "over", result: "loss", exAwards: [] });
  expect(await everyCreature(lost.t)).toEqual(before);

  // Running away from a battle in progress.
  const fled = await inAFight({ team: [close(), close(), close()], table: TEST_TABLE_IDS.threeHunters });
  const beforeRunning = await everyCreature(fled.t);
  await fled.person.mutation(api.battles.start, {});
  await sendMove(fled, attack(await fled.view()));
  await fled.person.mutation(api.fights.runAway, {});
  expect(await fled.view()).toMatchObject({ status: "over", result: "fled", exAwards: [] });
  expect(await everyCreature(fled.t)).toEqual(beforeRunning);

  // A battle still going at the daily reset.
  vi.useFakeTimers({ now: Date.parse("2026-12-27T20:00:00+08:00"), toFake: ["Date"] });
  const reset = await inAFight({ team: [close(), close(), close()], table: TEST_TABLE_IDS.threeHunters });
  const beforeReset = await everyCreature(reset.t);
  await reset.person.mutation(api.battles.start, {});
  await sendMove(reset, attack(await reset.view()));
  vi.setSystemTime(Date.parse("2026-12-28T03:00:00+08:00"));
  await reset.t.mutation(internal.reset.endFinishedDays, {});
  expect(await reset.view()).toMatchObject({ status: "over", result: "loss", endedBy: "reset", exAwards: [] });
  expect(await everyCreature(reset.t)).toEqual(beforeReset);
  vi.useRealTimers();

  // A win with no battle behind it, which nothing in the game can make: no battle, so no points.
  const unplayed = await inAFight({ team: [close(), close(), close()], table: "no-such-table" });
  const beforeWin = await everyCreature(unplayed.t);
  await winOpenFight(unplayed.t, unplayed.name);
  expect((await unplayed.row()).outcome).toMatchObject({ result: "win", endedBy: "played" });
  expect(await everyCreature(unplayed.t)).toEqual(beforeWin);
});

test("a fight is paid once: no move, and no second start, can give its points again", async () => {
  const fight = await inAFight({ team: [nearlyAllEx("red", { tail: 0, crown: 0 }), "red", "red"] });
  const { moves, last } = await playOut(fight);
  expect(last.result).toBe("win");
  expect(last.exAwards).toHaveLength(3);
  const paid = await everyCreature(fight.t);
  const kept = await fight.saved();

  // The winning move sent again, as a slow connection might send it.
  await expect(sendMove(fight, moves.at(-1)!)).rejects.toThrow("That fight is over.");
  await expect(fight.person.mutation(api.battles.start, {})).rejects.toThrow("You are not in a fight.");
  expect(await everyCreature(fight.t)).toEqual(paid);

  // Even if the fight's row were somehow open again, a battle that has a winner cannot be played or ended again.
  await fight.t.run((ctx) => ctx.db.patch(fight.encounterId, { outcome: undefined }));
  expect((await fight.row()).outcome).toBeUndefined();
  await expect(sendMove(fight, moves.at(-1)!)).rejects.toThrow("That fight is over.");
  expect(await fight.person.mutation(api.battles.start, {})).toEqual({ encounterId: fight.encounterId });
  expect(await everyCreature(fight.t)).toEqual(paid);
  expect(await fight.saved()).toEqual(kept);
  expect((await fight.view()).exAwards).toEqual(last.exAwards);
});

test("a creature released or gone by the end of the fight earns nothing, and the fight still ends", async () => {
  const fight = await inAFight();
  const [stays, released, gone] = fight.creatureIds;
  const { last } = await playOut(fight, attack, async (_view, moveNumber) => {
    if (moveNumber !== 1) return;
    await fight.t.run(async (ctx) => {
      await ctx.db.patch(released, { releasedAt: Date.now() });
      await ctx.db.delete(gone);
    });
  });
  expect(last.result).toBe("win");
  expect(last.exAwards.map((award) => award.creatureId)).toEqual([stays]);
  const [first, second, third] = await fight.team();
  expect(totalPoints(first)).toBe(EX_VALUE);
  expect(second!.genes).toEqual(genes("red"));
  expect(third).toBeNull();
  expect((await fight.row()).outcome).toMatchObject({ result: "win", endedBy: "played" });
  expect((await fight.view()).exAwards).toEqual(last.exAwards);
  expect(await fight.person.query(api.walk.here, {})).toMatchObject({ fight: null });

  // With the whole team released the win gives nothing at all, and still ends the fight.
  const nobody = await inAFight({ name: "other" });
  const end = await playOut(nobody, attack, async (_view, moveNumber) => {
    if (moveNumber !== 0) return;
    await nobody.t.run(async (ctx) => {
      for (const id of nobody.creatureIds) await ctx.db.patch(id, { releasedAt: Date.now() });
    });
  });
  expect(end.last).toMatchObject({ result: "win", exAwards: [] });
  for (const row of await nobody.team()) expect(row!.genes).toEqual(genes("red"));
  expect(await nobody.person.query(api.walk.here, {})).toMatchObject({ fight: null });
});

test("another player's creatures are never touched", async () => {
  const t = emptyGame();
  // Another player, standing in a fight of their own with a team of their own.
  const other = await inAFight({ name: "other", team: ["blue", "blue", "blue"] }, t);
  const others = await other.team();
  const { _id: otherPlayerId } = await playerOf(t, "other");

  const fight = await inAFight({}, t);
  const handedOver = fight.creatureIds[2];
  // A creature that fought is somehow another player's by the end of the fight.
  const { last } = await playOut(fight, attack, async (_view, moveNumber) => {
    if (moveNumber === 0) await t.run((ctx) => ctx.db.patch(handedOver, { ownerId: otherPlayerId }));
  });
  expect(last.result).toBe("win");
  expect(last.exAwards.map((award) => award.creatureId)).toEqual(fight.creatureIds.slice(0, 2));
  expect((await fight.team())[2]!.genes).toEqual(genes("red"));
  expect(await other.team()).toEqual(others);
  // And nobody else is told what the win gave.
  expect(await other.person.query(api.battles.view, { encounterId: fight.encounterId })).toBeNull();
  expect(await t.query(api.battles.view, { encounterId: fight.encounterId })).toBeNull();
});

test("a bred creature and a captured creature start with no EX and can earn it", async () => {
  const NOON = Date.parse("2026-12-27T12:00:00+08:00");
  vi.useFakeTimers({ now: NOON, toFake: ["Date"] });
  const t = emptyGame();
  const person = await newPlayer(t, "tala");
  const { _id: playerId } = await playerOf(t, "tala");
  await setTotalLevel(t, "tala", UNLOCKS.breeding.level);

  // Two parents with EX genes breed for real. The offspring starts with none (breeding-ex.md 1.3).
  const parent = await give(t, "tala", nearlyAllEx("red", { tail: 40 }));
  const otherParent = await give(t, "tala", nearlyAllEx("blue", {}));
  await t.run((ctx) => ctx.db.patch(playerId, { energy: BREEDING_ENERGY_COST }));
  const egg = await person.mutation(api.breeding.start, { firstId: parent, secondId: otherParent });
  vi.setSystemTime(egg.hatchesAt + 60 * 1000);
  const { creatureId: bred } = await person.mutation(api.breeding.collect, { eggId: egg.eggId });
  // A captured creature arrives with no EX (2.4). Capture is card #54: this one is saved the way a capture saves it.
  const captured = await give(t, "tala", genes("green"));

  const creatureIds = [bred, captured, parent];
  await person.mutation(api.team.choose, { creatureIds });
  const fight = fightOf(t, person, "tala", creatureIds, await stepIntoAFight(t, person, "tala"));
  const [bredBefore, capturedBefore] = await fight.team();
  expect(bredBefore).toMatchObject({ origin: "bred", parentIds: [parent, otherParent] });
  expect(capturedBefore).toMatchObject({ origin: "captured" });
  for (const row of [bredBefore, capturedBefore]) {
    expect(points(row)).toEqual([0, 0, 0, 0, 0]);
    expect(BODY_PARTS.some((part) => row!.genes[part].ex)).toBe(false);
  }

  const { last } = await playOut(fight);
  expect(last.result).toBe("win");
  expect(last.exAwards.map(({ creatureId, points: earned, exPoints, becameEx }) => ({ creatureId, earned, exPoints, becameEx }))).toEqual([
    { creatureId: bred, earned: EX_VALUE, exPoints: EX_VALUE, becameEx: false },
    { creatureId: captured, earned: EX_VALUE, exPoints: EX_VALUE, becameEx: false },
    // The parent's tail is its only gene not yet EX, so its points went there.
    { creatureId: parent, earned: EX_VALUE, exPoints: 40 + EX_VALUE, becameEx: false },
  ]);
  const [bredAfter, capturedAfter, parentAfter] = await fight.team();
  expect(totalPoints(bredAfter)).toBe(EX_VALUE);
  expect(totalPoints(capturedAfter)).toBe(EX_VALUE);
  expect(parentAfter!.genes.tail).toEqual({ skillId: "placeholder-red-tail-1", ex: false, exPoints: 40 + EX_VALUE });
});

test("the gene is picked with the fight's own run of numbers, carried on from the battle's last one, and the saved count moves on", async () => {
  const setUp = { table: TEST_TABLE_IDS.threeHunters, seed: 7 };
  const fight = await inAFight(setUp);
  const { moves, last } = await playOut(fight);
  expect(last.result).toBe("win");
  expect(last.exAwards).toHaveLength(3);

  // The same fight in another game, move for move, but with the whole team released just before the last move.
  // Nobody earns there, so the count saved is what the battle alone used.
  const battleOnly = await inAFight(setUp);
  let number = 0;
  const again = await playOut(
    battleOnly,
    () => moves[number],
    async (_view, moveNumber) => {
      number = moveNumber;
      if (moveNumber !== moves.length - 1) return;
      await battleOnly.t.run(async (ctx) => {
        for (const id of battleOnly.creatureIds) await ctx.db.patch(id, { releasedAt: Date.now() });
      });
    },
  );
  expect(again.moves).toEqual(moves);
  expect(again.last).toMatchObject({ result: "win", exAwards: [] });
  const usedByTheBattle = (await battleOnly.saved()).randomDraws;

  // One number for each creature's pick, counted on the fight, so whatever is rolled next carries on after them.
  expect((await fight.saved()).randomDraws).toBe(usedByTheBattle + 3);

  // The rule alone, given the same seed from the battle's last number on, picks the same genes.
  const random = seededRandom(setUp.seed);
  for (let skipped = 0; skipped < usedByTheBattle; skipped += 1) random();
  const team = fight.creatureIds.map((id) => ({ id, genes: genes("red") }));
  const expected = awardExForWin(team, EX_VALUE, STARTING_EX_SETTINGS, random);
  expect(last.exAwards.map(({ creatureId, part, becameEx }) => ({ creatureId, part, becameEx }))).toEqual(expected.awards);
});

test("an encounter with no EX value, or one whose table is gone by the end, gives nothing and the fight still ends", async () => {
  const worthless = await inAFight({ table: MORE_TABLES.noExValue });
  const before = await everyCreature(worthless.t);
  expect((await playOut(worthless)).last).toMatchObject({ result: "win", exAwards: [] });
  expect(await everyCreature(worthless.t)).toEqual(before);
  expect((await worthless.view()).exAwards).toEqual([]);
  expect((await worthless.row()).outcome).toMatchObject({ result: "win" });

  // The table is taken out of the game while the fight is going on.
  const gone = await inAFight({ name: "other" });
  const beforeGone = await everyCreature(gone.t);
  const end = await playOut(gone, attack, async (_view, moveNumber) => {
    if (moveNumber === 0) await gone.t.run((ctx) => ctx.db.patch(gone.encounterId, { encounterRef: "a-table-taken-out-of-the-game" }));
  });
  expect(end.last).toMatchObject({ result: "win", exAwards: [] });
  expect(await everyCreature(gone.t)).toEqual(beforeGone);
  expect((await gone.row()).outcome).toMatchObject({ result: "win" });
});
