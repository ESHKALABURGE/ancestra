// @vitest-environment edge-runtime
import { afterEach, expect, test, vi } from "vitest";
import { BODY_PARTS, type Creature } from "../packages/contracts/src/index.ts";
import { PLAIN_ATTACK_ID, type Move } from "../packages/game-rules/src/battle/battle.ts";
import { findMap } from "../packages/game-rules/src/worldMap.ts";
import { api, internal } from "./_generated/api";
import type { Doc, Id } from "./_generated/dataModel";
import { battleIn, type BattleView } from "./battles";
import { WALKING } from "./standIns";
import { TEST_TABLE_IDS } from "./test.encounterTables";
import { emptyGame, newPlayerWithNothing as newPlayer } from "./test.setup";
import { WORLD } from "./world";

// Leaving a fight (card #199): running away, and a fight left unfinished at the player's own daily reset.
// The designs are docs/design/battle.md section 4 and docs/design/world.md section 2.
//
// The real class list and the real list of encounter tables are both empty for now, so these tests use made-up
// ones. Every made-up table gives EX points for a win (convex/exProgress.test.ts shows a win earning them), so
// "no EX" below is a fight that would have paid out had it been won.
vi.mock("./classes", async () => ({ CLASSES: (await import("./test.classes")).TEST_CLASSES }));
vi.mock("./encounterTables", async () => ({
  ENCOUNTER_TABLES: (await import("./test.encounterTables")).TEST_ENCOUNTER_TABLES,
}));

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

type Game = ReturnType<typeof emptyGame>;
type Genes = Creature["genes"];
type NotStarted = Extract<BattleView, { status: "notStarted" }>;
type Started = Exclude<BattleView, NotStarted>;

const genes = (colour: "red" | "blue" | "green"): Genes =>
  Object.fromEntries(
    BODY_PARTS.map((part) => [part, { skillId: `placeholder-${colour}-${part}-1`, ex: false, exPoints: 0 }]),
  ) as Genes;

const place = { region: { x: 1, y: 1 }, map: { x: 1, y: 1 }, tile: { x: 2, y: 2 } };
/** Where a loss leads when the dice are at their highest: the last of the map's entrances, which is a side one. */
const entrance = { ...place, tile: findMap(WORLD, place).sideEntrances.at(-1)! };
const highestRoll = () => vi.spyOn(Math, "random").mockReturnValue(0.99);
const NOT_ENOUGH_ENERGY = "You do not have enough energy to run away.";
const NO_FIGHT = "There is no fight to finish.";
const FIGHT_OVER = "That fight is over.";

interface SetUp {
  name?: string;
  /** How many made-up red creatures are in the team. */
  team?: number;
  table?: string;
  seed?: number;
  /** What the player has to pay with once they are in the fight. */
  purse?: { movesLeft: number; energy: number };
}

/**
 * A new player with a team, standing in an open fight that has not started. They walked into it the real way:
 * one step with the dice at 0. That step leaves 4 paid moves and 19 energy unless `purse` says otherwise.
 */
async function inAFight(setUp: SetUp = {}, t: Game = emptyGame()) {
  const name = setUp.name ?? "tala";
  const person = await newPlayer(t, name);
  const playerId = await t.run(async (ctx) => {
    const players = await ctx.db.query("players").collect();
    return players.find((one) => one.displayName === name)!._id;
  });
  const creatureIds: Id<"creatures">[] = [];
  for (let count = 0; count < (setUp.team ?? 3); count += 1) {
    creatureIds.push(
      await t.run((ctx) =>
        ctx.db.insert("creatures", {
          ownerId: playerId,
          genes: genes("red"),
          origin: "captured",
          parentIds: [],
          breedCount: 0,
          createdAt: 1,
        }),
      ),
    );
  }
  if (creatureIds.length > 0) await person.mutation(api.team.choose, { creatureIds });

  await t.run((ctx) => ctx.db.patch(playerId, { energy: 20, quietMovesLeft: 0, position: { ...place, tile: { x: 1, y: 2 } } }));
  vi.spyOn(Math, "random").mockReturnValue(0);
  await person.mutation(api.walk.move, { direction: "right" });
  vi.restoreAllMocks();
  const encounterId = await t.run(async (ctx) => {
    const fights = await ctx.db.query("encounters").collect();
    const fight = fights.find((one) => one.playerId === playerId && !one.outcome)!;
    await ctx.db.patch(fight._id, { encounterRef: setUp.table ?? TEST_TABLE_IDS.threeHunters, seed: setUp.seed ?? 7 });
    if (setUp.purse) await ctx.db.patch(playerId, setUp.purse);
    return fight._id;
  });

  const player = () => t.run(async (ctx) => (await ctx.db.get(playerId))!);
  const fight = () => t.run(async (ctx) => (await ctx.db.get(encounterId))!);
  const battles = () => t.run((ctx) => ctx.db.query("battles").collect());
  const saved = async () => (await battles()).find((battle) => battle.encounterId === encounterId)!;
  const team = () => t.run((ctx) => Promise.all(creatureIds.map(async (id) => (await ctx.db.get(id))!)));
  /** All the energy the player has been charged, on every day. */
  const energySpent = async () => {
    const days = await t.run((ctx) => ctx.db.query("playerDays").collect());
    return days.filter((day) => day.playerId === playerId).reduce((sum, day) => sum + day.energySpent, 0);
  };
  /** What the battle screen is told about this fight, open or over. */
  const view = () => person.query(api.battles.view, { encounterId });
  const started = async () => (await view()) as Started;
  const runAway = () => person.mutation(api.fights.runAway, {});
  const setPurse = (purse: Partial<Doc<"players">>) => t.run((ctx) => ctx.db.patch(playerId, purse));
  return { t, person, name, playerId, creatureIds, encounterId, player, fight, battles, saved, team, energySpent, view, started, runAway, setPurse };
}
type InAFight = Awaited<ReturnType<typeof inAFight>>;

/** Uses the creature's attack on the first enemy it may choose, or the plain attack. */
function attack(view: Started): Move {
  const moves = view.turn!.moves;
  const chosen = moves.find((move) => move.skillId.endsWith("-arms-1")) ?? moves.find((move) => move.skillId === PLAIN_ATTACK_ID)!;
  return { skillId: chosen.skillId, targetId: chosen.targets![0] };
}
const playOneMove = async (fight: InAFight) => fight.person.mutation(api.battles.move, attack(await fight.started()));
const anyMove = { skillId: PLAIN_ATTACK_ID, targetId: "wild-1" };

/** Starts the battle and plays until one wild creature is down, with the fight still going. */
async function fightUntilOneWildIsDown(fight: InAFight) {
  await fight.person.mutation(api.battles.start, {});
  for (let count = 0; count < 40; count += 1) {
    const view = await fight.started();
    if (view.creatures.some((creature) => creature.side === "wild" && creature.defeated)) break;
    await fight.person.mutation(api.battles.move, attack(view));
  }
  const view = await fight.started();
  expect(view.status).toBe("going");
  expect(view.creatures.filter((creature) => creature.side === "wild" && creature.defeated).length).toBeGreaterThan(0);
  return view;
}

/** Checks that a fight which ended without a win gave nothing: no EX on any gene, and none recorded on the battle. */
async function expectNoEx(fight: InAFight, teamBefore: Doc<"creatures">[]) {
  expect(await fight.team()).toEqual(teamBefore);
  for (const creature of await fight.team()) {
    for (const part of BODY_PARTS) expect(creature.genes[part]).toMatchObject({ ex: false, exPoints: 0 });
  }
  const battle = await fight.saved();
  if (battle) expect(battle.exAwards).toBeUndefined();
}

// ---------------------------------------------------------------------------------------------------------------
// Running away
// ---------------------------------------------------------------------------------------------------------------

test("running away in the middle of a battle ends the fight as fled, for exactly the running cost, with no EX and nothing left to play", async () => {
  const fight = await inAFight();
  await fightUntilOneWildIsDown(fight);
  const teamBefore = await fight.team();
  const battleBefore = await fight.saved();
  const spentBefore = await fight.energySpent();
  // The step into the fight left 4 paid moves, so the running cost comes out of those and takes no energy.
  expect(await fight.player()).toMatchObject({ movesLeft: 4, energy: 19 });
  expect((await fight.started()).runAway).toEqual({ offered: true, moves: WALKING.runAwayMoves, energy: 0 });

  await fight.runAway();

  // The map is told `fled`: the player stays on their tile and pays the running cost, and nothing else.
  expect((await fight.fight()).outcome).toMatchObject({ result: "fled", endedBy: "played" });
  expect(await fight.player()).toMatchObject({ position: place, movesLeft: 4 - WALKING.runAwayMoves, energy: 19, bossesBeaten: [] });
  expect(await fight.energySpent()).toBe(spentBefore);
  // No EX, even with a wild creature already beaten, and no creature was added: there is nothing to capture.
  await expectNoEx(fight, teamBefore);
  expect(await fight.t.run((ctx) => ctx.db.query("creatures").collect())).toHaveLength(teamBefore.length);
  // The battle is kept exactly as it stood, and its view says how the fight ended.
  expect(await fight.saved()).toEqual(battleBefore);
  expect(battleIn(await fight.saved()).winner).toBeNull();
  expect(await fight.view()).toMatchObject({
    status: "over",
    result: "fled",
    endedBy: "played",
    turn: null,
    upcomingTurns: [],
    exAwards: [],
    runAway: null,
  });
  expect(await fight.person.query(api.battles.view, {})).toBeNull();

  // Nothing about it can be played, started, won for free or run from again.
  await expect(fight.person.mutation(api.battles.move, anyMove)).rejects.toThrow(FIGHT_OVER);
  await expect(fight.person.mutation(api.battles.start, {})).rejects.toThrow("You are not in a fight.");
  await expect(fight.person.mutation(api.fights.fight, {})).rejects.toThrow(NO_FIGHT);
  await expect(fight.runAway()).rejects.toThrow(NO_FIGHT);
  expect(await fight.saved()).toEqual(battleBefore);
  expect((await fight.fight()).outcome).toMatchObject({ result: "fled" });
  expect(await fight.player()).toMatchObject({ movesLeft: 4 - WALKING.runAwayMoves, energy: 19 });
  // The player is free to walk on.
  await fight.person.mutation(api.walk.move, { direction: "up" });
});

test("with too few paid moves left, running away takes the energy the view said it would", async () => {
  const fight = await inAFight({ purse: { movesLeft: 1, energy: 3 } });
  await fight.person.mutation(api.battles.start, {});
  await playOneMove(fight);
  const spentBefore = await fight.energySpent();
  expect((await fight.started()).runAway).toEqual({ offered: true, moves: WALKING.runAwayMoves, energy: 1 });

  await fight.runAway();

  // One energy bought a new batch of moves, and the running cost came out of it.
  expect(await fight.player()).toMatchObject({
    position: place,
    energy: 2,
    movesLeft: 1 + WALKING.movesPerEnergy - WALKING.runAwayMoves,
  });
  expect(await fight.energySpent()).toBe(spentBefore + 1);
  expect((await fight.fight()).outcome).toMatchObject({ result: "fled", endedBy: "played" });
});

test("a player who cannot pay is not offered running away, is refused if the browser asks anyway, and can still fight on", async () => {
  const fight = await inAFight({ purse: { movesLeft: 1, energy: 0 } });
  const cannot = { offered: false, moves: WALKING.runAwayMoves, energy: null };
  // Not offered before the battle starts, and refused.
  expect(await fight.view()).toMatchObject({ status: "notStarted", canStart: true, runAway: cannot });
  await expect(fight.runAway()).rejects.toThrow(NOT_ENOUGH_ENERGY);
  expect((await fight.fight()).outcome).toBeUndefined();
  expect(await fight.battles()).toEqual([]);

  // Not offered during the battle, and refused. A refusal changes nothing.
  await fight.person.mutation(api.battles.start, {});
  await playOneMove(fight);
  const teamBefore = await fight.team();
  const battleBefore = await fight.saved();
  const playerBefore = await fight.player();
  expect(await fight.view()).toMatchObject({ status: "going", runAway: cannot });
  await expect(fight.runAway()).rejects.toThrow(NOT_ENOUGH_ENERGY);
  expect((await fight.fight()).outcome).toBeUndefined();
  expect(await fight.saved()).toEqual(battleBefore);
  expect(await fight.player()).toEqual(playerBefore);
  await expectNoEx(fight, teamBefore);

  // They can still fight on, and the fight is still theirs to finish before they walk.
  await playOneMove(fight);
  expect((await fight.saved()).events.length).toBeGreaterThan(battleBefore.events.length);
  await expect(fight.person.mutation(api.walk.move, { direction: "up" })).rejects.toThrow("Finish your fight first.");

  // Energy that is owed (D-68) is not energy to pay with.
  await fight.setPurse({ movesLeft: 0, energy: -5 });
  expect((await fight.started()).runAway).toEqual(cannot);
  await expect(fight.runAway()).rejects.toThrow(NOT_ENOUGH_ENERGY);

  // Once they can pay, it is offered again and works.
  await fight.setPurse({ movesLeft: 0, energy: 1 });
  expect((await fight.started()).runAway).toEqual({ offered: true, moves: WALKING.runAwayMoves, energy: 1 });
  await fight.runAway();
  expect((await fight.fight()).outcome).toMatchObject({ result: "fled" });
});

test("whatever the player has to pay with, the view offers exactly what the server accepts, at exactly the cost it charges", async () => {
  const fight = await inAFight();
  await fight.person.mutation(api.battles.start, {});
  let offered = 0;
  let refused = 0;
  for (let movesLeft = 0; movesLeft <= WALKING.runAwayMoves + 1; movesLeft += 1) {
    for (let energy = -1; energy <= 2; energy += 1) {
      await fight.setPurse({ movesLeft, energy });
      const { runAway } = await fight.started();
      const spentBefore = await fight.energySpent();
      if (runAway!.offered) {
        offered += 1;
        await fight.runAway();
        expect((await fight.fight()).outcome).toMatchObject({ result: "fled" });
        const after = await fight.player();
        expect(energy - after.energy).toBe(runAway!.energy);
        expect((await fight.energySpent()) - spentBefore).toBe(runAway!.energy);
        // Every move paid for is either still there or went on running away.
        expect(after.movesLeft).toBe(movesLeft + runAway!.energy! * WALKING.movesPerEnergy - runAway!.moves);
        // Only for this test: the same fight is opened again, to try the next purse on it.
        await fight.t.run((ctx) => ctx.db.patch(fight.encounterId, { outcome: undefined }));
      } else {
        refused += 1;
        expect(runAway).toEqual({ offered: false, moves: WALKING.runAwayMoves, energy: null });
        await expect(fight.runAway()).rejects.toThrow(NOT_ENOUGH_ENERGY);
        expect((await fight.fight()).outcome).toBeUndefined();
        expect(await fight.player()).toMatchObject({ movesLeft, energy });
        expect(await fight.energySpent()).toBe(spentBefore);
      }
    }
  }
  // Both answers were tried.
  expect(offered).toBeGreaterThan(0);
  expect(refused).toBeGreaterThan(0);
});

test("a player may run away before the battle has started, for the same cost, and nothing is drawn or given", async () => {
  const fight = await inAFight();
  const teamBefore = await fight.team();
  expect(await fight.view()).toEqual({
    status: "notStarted",
    encounterId: fight.encounterId,
    kind: "wild",
    canStart: true,
    runAway: { offered: true, moves: WALKING.runAwayMoves, energy: 0 },
  });

  await fight.runAway();

  expect((await fight.fight()).outcome).toMatchObject({ result: "fled", endedBy: "played" });
  expect(await fight.player()).toMatchObject({ position: place, movesLeft: 4 - WALKING.runAwayMoves, energy: 19 });
  // No battle was ever made for it, so no wild creature was drawn, and there is nothing to show or to play.
  expect(await fight.battles()).toEqual([]);
  expect(await fight.view()).toBeNull();
  await expectNoEx(fight, teamBefore);
  await expect(fight.person.mutation(api.battles.start, {})).rejects.toThrow("You are not in a fight.");
  await expect(fight.person.mutation(api.battles.move, anyMove)).rejects.toThrow("You are not in a fight.");
  await fight.person.mutation(api.walk.move, { direction: "up" });
});

test("between two calls it is always the player's turn, so running away is never in the middle of a wild creature's turn", async () => {
  // Two fights played to the end, one won and one lost. After the start and after every move, the server has
  // already played every wild turn that follows, in the same step. So whenever a player can ask to run away,
  // the creature whose turn it is is one of theirs, and running away is offered in place of its move.
  const t = emptyGame();
  const results: (string | null)[] = [];
  for (const [name, team, table] of [
    ["tala", 3, TEST_TABLE_IDS.threeGuardians],
    ["amihan", 1, TEST_TABLE_IDS.threeHunters],
  ] as const) {
    const fight = await inAFight({ name, team, table }, t);
    await fight.person.mutation(api.battles.start, {});
    let wildTurns = 0;
    for (let count = 0; count < 300; count += 1) {
      const view = await fight.started();
      if (view.status === "over") break;
      const battle = battleIn(await fight.saved());
      expect((await fight.fight()).outcome).toBeUndefined();
      expect(battle.winner).toBeNull();
      expect(battle.fighters.find((fighter) => fighter.id === battle.actorId)!.side).toBe("player");
      expect(view.turn!.creatureId).toBe(battle.actorId);
      expect(view.runAway).toMatchObject({ offered: true });
      const played = await fight.person.mutation(api.battles.move, attack(view));
      wildTurns += played.events.filter((event) => event.type === "skillUsed" && event.byId.startsWith("wild-")).length;
    }
    // The wild side did move, all of it inside the player's own calls.
    expect(wildTurns).toBeGreaterThan(0);
    const { result } = (await fight.fight()).outcome!;
    results.push(result);

    // A battle that has been played to its end cannot be run from: a loss stays a loss, and nothing is charged.
    const playerAfter = await fight.player();
    expect((await fight.started()).runAway).toBeNull();
    await expect(fight.runAway()).rejects.toThrow(NO_FIGHT);
    expect((await fight.fight()).outcome).toMatchObject({ result, endedBy: "played" });
    expect(await fight.player()).toEqual(playerAfter);
  }
  expect(results).toEqual(["win", "loss"]);
});

test("another player cannot run from someone's fight, or see it", async () => {
  const fight = await inAFight();
  await fight.person.mutation(api.battles.start, {});
  const battleBefore = await fight.saved();
  const playerBefore = await fight.player();

  // Somebody signed in with no fight of their own, and somebody who is not signed in.
  const other = await newPlayer(fight.t, "amihan");
  await expect(other.mutation(api.fights.runAway, {})).rejects.toThrow(NO_FIGHT);
  await expect(fight.t.mutation(api.fights.runAway, {})).rejects.toThrow("Please sign in again.");
  expect(await other.query(api.battles.view, { encounterId: fight.encounterId })).toBeNull();
  expect(await fight.t.query(api.battles.view, { encounterId: fight.encounterId })).toBeNull();

  // Somebody in a fight of their own runs from their own fight only, and pays for it themselves.
  const rival = await inAFight({ name: "dalisay" }, fight.t);
  await rival.runAway();
  expect((await rival.fight()).outcome).toMatchObject({ result: "fled" });

  expect((await fight.fight()).outcome).toBeUndefined();
  expect(await fight.saved()).toEqual(battleBefore);
  expect(await fight.player()).toEqual(playerBefore);
  expect((await fight.started()).status).toBe("going");
});

test("running away from a boss fight is fled too, and never counts as beating the boss", async () => {
  // Boss battles are not built yet (#115), so this goes as far as the code does today: a boss fight that has
  // not started, and a battle in progress whose fight is marked as a boss fight.
  const asBoss = (fight: InAFight) =>
    fight.t.run((ctx) => ctx.db.patch(fight.encounterId, { kind: "boss", encounterRef: "region-2-boss" }));

  const waiting = await inAFight();
  await asBoss(waiting);
  expect(await waiting.view()).toMatchObject({
    status: "notStarted",
    kind: "boss",
    runAway: { offered: true, moves: WALKING.runAwayMoves, energy: 0 },
  });
  await waiting.runAway();
  expect((await waiting.fight()).outcome).toMatchObject({ result: "fled", endedBy: "played" });
  expect(await waiting.player()).toMatchObject({ position: place, movesLeft: 4 - WALKING.runAwayMoves, bossesBeaten: [] });

  const fighting = await inAFight({ name: "amihan" }, waiting.t);
  await fightUntilOneWildIsDown(fighting);
  await asBoss(fighting);
  const teamBefore = await fighting.team();
  expect(await fighting.view()).toMatchObject({ status: "going", kind: "boss", runAway: { offered: true } });
  await fighting.runAway();
  expect(await fighting.view()).toMatchObject({ status: "over", kind: "boss", result: "fled", exAwards: [], runAway: null });
  expect((await fighting.player()).bossesBeaten).toEqual([]);
  await expectNoEx(fighting, teamBefore);

  // A boss fight the player cannot pay to leave is not offered either.
  const stuck = await inAFight({ name: "dalisay", purse: { movesLeft: 0, energy: 0 } }, waiting.t);
  await asBoss(stuck);
  expect(await stuck.view()).toMatchObject({ kind: "boss", runAway: { offered: false } });
  await expect(stuck.runAway()).rejects.toThrow(NOT_ENOUGH_ENERGY);
});

// ---------------------------------------------------------------------------------------------------------------
// A fight left unfinished at the player's own daily reset
// ---------------------------------------------------------------------------------------------------------------

const EVENING = Date.parse("2026-12-27T20:00:00+08:00");
/** The player's own reset: 03:00 in Manila, the next morning. */
const AT_RESET = Date.parse("2026-12-28T03:00:00+08:00");
const JUST_BEFORE_RESET = AT_RESET - 1000;

test("a battle left unfinished at the player's own daily reset ends as a loss, with no EX and nothing left to play", async () => {
  vi.useFakeTimers({ now: EVENING, toFake: ["Date"] });
  const fight = await inAFight();
  await fightUntilOneWildIsDown(fight);
  const teamBefore = await fight.team();
  const battleBefore = await fight.saved();

  // One second before their reset the fight is still waiting for them, exactly as they left it.
  vi.setSystemTime(JUST_BEFORE_RESET);
  highestRoll();
  await fight.t.mutation(internal.reset.endFinishedDays, {});
  expect((await fight.fight()).outcome).toBeUndefined();
  expect(await fight.view()).toMatchObject({ status: "going", result: null, runAway: { offered: true } });
  expect(await fight.saved()).toEqual(battleBefore);

  // At their reset the timer ends it as a loss. Nobody had the app open.
  vi.setSystemTime(AT_RESET);
  highestRoll();
  await fight.t.mutation(internal.reset.endFinishedDays, {});

  expect((await fight.fight()).outcome).toMatchObject({ result: "loss", endedBy: "reset", endedAt: AT_RESET });
  // A loss, not running away: the player is at an entrance of the map, and the new day's energy is untouched.
  expect(await fight.player()).toMatchObject({ day: "2026-12-28", position: entrance, energy: 0, movesLeft: 0, bossesBeaten: [] });
  await expectNoEx(fight, teamBefore);
  expect(await fight.saved()).toEqual(battleBefore);
  // The view of that fight says how it ended and why, and offers nothing.
  expect(await fight.view()).toMatchObject({
    status: "over",
    result: "loss",
    endedBy: "reset",
    turn: null,
    upcomingTurns: [],
    exAwards: [],
    runAway: null,
  });
  expect(await fight.person.query(api.battles.view, {})).toBeNull();

  // Nothing about it can be played, started, won for free or run from, even with energy to pay.
  await fight.setPurse({ energy: 10 });
  await expect(fight.person.mutation(api.battles.move, anyMove)).rejects.toThrow(FIGHT_OVER);
  await expect(fight.person.mutation(api.battles.start, {})).rejects.toThrow("You are not in a fight.");
  await expect(fight.person.mutation(api.fights.fight, {})).rejects.toThrow(NO_FIGHT);
  await expect(fight.runAway()).rejects.toThrow(NO_FIGHT);
  expect((await fight.fight()).outcome).toMatchObject({ result: "loss", endedBy: "reset" });
  expect(await fight.player()).toMatchObject({ position: entrance, energy: 10 });
  await expectNoEx(fight, teamBefore);
});

test("a fight that had not started is a loss at the reset too", async () => {
  vi.useFakeTimers({ now: EVENING, toFake: ["Date"] });
  const fight = await inAFight();
  vi.setSystemTime(AT_RESET);
  highestRoll();
  await fight.t.mutation(internal.reset.endFinishedDays, {});
  expect((await fight.fight()).outcome).toMatchObject({ result: "loss", endedBy: "reset" });
  expect(await fight.player()).toMatchObject({ position: entrance });
  expect(await fight.battles()).toEqual([]);
});

test("once the reset has passed, a move or running away cannot save the fight, even before the timer has run", async () => {
  vi.useFakeTimers({ now: EVENING, toFake: ["Date"] });
  const fight = await inAFight();
  await fight.person.mutation(api.battles.start, {});
  await playOneMove(fight);
  const teamBefore = await fight.team();
  const battleBefore = await fight.saved();

  // The reset time passes. The timer has not run yet, and the player comes back with the fight still on screen.
  vi.setSystemTime(AT_RESET);
  // Running away is no longer offered: the day's energy and paid moves are gone, as the server sees it.
  expect((await fight.started()).runAway).toEqual({ offered: false, moves: WALKING.runAwayMoves, energy: null });
  await expect(fight.runAway()).rejects.toThrow(NO_FIGHT);
  await expect(fight.person.mutation(api.battles.move, anyMove)).rejects.toThrow(FIGHT_OVER);
  expect(await fight.saved()).toEqual(battleBefore);
  // A refused call saves nothing, so the fight is not closed by it. It is never fled, and it cannot be played.
  expect((await fight.fight()).outcome).toBeUndefined();

  // The timer runs every minute. It closes the day and ends the fight as a loss.
  highestRoll();
  await fight.t.mutation(internal.reset.endFinishedDays, {});
  expect((await fight.fight()).outcome).toMatchObject({ result: "loss", endedBy: "reset" });
  expect(await fight.player()).toMatchObject({ position: entrance });
  expect(await fight.view()).toMatchObject({ status: "over", result: "loss", endedBy: "reset", runAway: null });
  await expectNoEx(fight, teamBefore);
});
