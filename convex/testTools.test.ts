// @vitest-environment edge-runtime
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { LIFE_SKILL_IDS } from "../packages/contracts/src/index.ts";
import { STARTING_EX_SETTINGS } from "../packages/game-rules/src/ex/ex-progress.ts";
import { api } from "./_generated/api";
import type { Doc, Id, TableNames } from "./_generated/dataModel";
import { emptyGame, playerWithStarter, signUp } from "./test.setup";
import { UNLOCKS } from "./unlocks";
import { WORLD } from "./world";

// The test tools on the test server. That every one is refused everywhere else, for everybody who is signed out, and
// for what belongs to another player is in cheating.test.ts, which asks it of each of them.

type Game = ReturnType<typeof emptyGame>;
type Person = Awaited<ReturnType<typeof signUp>>;
const tools = api.testTools;

const NOON = Date.parse("2026-12-29T12:00:00+08:00");
beforeEach(() => {
  vi.stubEnv("TESTING_HELP", "on");
  vi.useFakeTimers({ now: NOON, toFake: ["Date", "setTimeout", "clearTimeout"] });
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

const rows = <Table extends TableNames>(t: Game, table: Table): Promise<Doc<Table>[]> => t.run((ctx) => ctx.db.query(table).collect()) as Promise<Doc<Table>[]>;
const playerCalled = async (t: Game, name: string) => (await rows(t, "players")).find(({ displayName }) => displayName === name)!;
const mine = async (person: Person) => (await person.query(tools.mine, {}))!;
const creaturesOf = async (person: Person) => (await person.query(api.creatures.list, {}))!;

async function game() {
  const t = emptyGame();
  return { t, tala: await playerWithStarter(t, "tala") };
}

describe("energy and levels", () => {
  test("energy is added and written down as earned", async () => {
    const { t, tala } = await game();
    await tala.mutation(tools.energy, {});
    expect((await playerCalled(t, "tala")).energy).toBe((await mine(tala)).energy);
    expect(await rows(t, "playerDays")).toMatchObject([{ day: "2026-12-29", energyEarned: 100, energySpent: 0 }]);
  });

  test("a jump goes to exactly the level that opens a thing, and only once", async () => {
    const { tala } = await game();
    for (const [opens, { level }] of Object.entries(UNLOCKS)) {
      await tala.mutation(tools.reachLevel, { opens });
      expect(await tala.query(api.players.me, {})).toMatchObject({ totalLevel: level });
      expect((await mine(tala)).opens.find(({ id }) => id === opens)).toMatchObject({ reached: true });
      await expect(tala.mutation(tools.reachLevel, { opens })).rejects.toThrow("already have the level");
    }
    await expect(tala.mutation(tools.reachLevel, { opens: "toString" })).rejects.toThrow("Nothing like that");
  });

  test("one real-life skill goes up by some levels, and stops at the highest", async () => {
    const { tala } = await game();
    const levels = async () => Object.fromEntries((await mine(tala)).lifeSkills.map(({ id, level }) => [id, level]));
    const first = await levels();
    expect(Object.keys(first)).toEqual([...LIFE_SKILL_IDS]);
    await tala.mutation(tools.raiseSkill, { lifeSkillId: "golf", levels: 5 });
    expect(await levels()).toEqual({ ...first, golf: 6 });
    await tala.mutation(tools.raiseSkill, { lifeSkillId: "golf", levels: 99 });
    expect(await levels()).toEqual({ ...first, golf: 99 });
    await expect(tala.mutation(tools.raiseSkill, { lifeSkillId: "golf", levels: 1 })).rejects.toThrow("highest level");
    for (const wrong of [0, -1, 1.5, NaN, Infinity, 100]) {
      await expect(tala.mutation(tools.raiseSkill, { lifeSkillId: "running", levels: wrong }), String(wrong)).rejects.toThrow("whole number");
    }
    await expect(tala.mutation(tools.raiseSkill, { lifeSkillId: "chess", levels: 1 })).rejects.toThrow("no such skill");
  });
});

describe("creatures", () => {
  test("a skill becomes EX as a won fight would make it, is discovered as EX, and only once", async () => {
    const { t, tala } = await game();
    const [{ _id: creatureId, genes }] = await rows(t, "creatures");
    await tala.mutation(tools.makeEx, { creatureId, bodyPart: "arms" });
    const [after] = await rows(t, "creatures");
    expect(after.genes).toEqual({ ...genes, arms: { skillId: genes.arms.skillId, ex: true, exPoints: STARTING_EX_SETTINGS.pointsNeeded } });
    expect((await playerCalled(t, "tala")).discovered).toContainEqual({ skillId: genes.arms.skillId, ex: true });
    await expect(tala.mutation(tools.makeEx, { creatureId, bodyPart: "arms" })).rejects.toThrow("EX already");
    await expect(tala.mutation(tools.makeEx, { creatureId, bodyPart: "wings" })).rejects.toThrow("no such body part");
  });

});

/** A second creature like the only one there is, as if its player had caught it. */
const another = (t: Game) =>
  t.run(async (ctx) => {
    const { _id, _creationTime, ...first } = (await ctx.db.query("creatures").first())!;
    return ctx.db.insert("creatures", { ...first, origin: "captured" });
  });

test("no tool gives a creature or leads to a boss: those are caught, bred and found", async () => {
  const { t, tala } = await game();
  const before = { creatures: await rows(t, "creatures"), player: await playerCalled(t, "tala") };
  for (const opens of Object.keys(UNLOCKS)) await tala.mutation(tools.reachLevel, { opens }).catch(() => {});
  await tala.mutation(tools.energy, {});
  await tala.mutation(tools.endDay, {});
  expect(await rows(t, "creatures")).toEqual(before.creatures);
  const { position, visitedMaps, bossesBeaten, discovered } = before.player;
  expect(await playerCalled(t, "tala")).toMatchObject({ position, visitedMaps, bossesBeaten, discovered });
  expect(Object.keys(await mine(tala)).sort()).toEqual(["clock", "energy", "lifeSkills", "needsCode", "opens"]);
});

test("ending the day opens a boss that was fought again, and until then it stays closed", async () => {
  const { t, tala } = await game();
  await tala.mutation(tools.energy, {});
  const { region, map, boss } = WORLD.flatMap(({ cell, maps }) => maps.map((one) => ({ region: cell, map: one.map, boss: one.boss }))).find((one) => one.boss)!;
  const onItsTile = () => t.run(async (ctx) => ctx.db.patch((await ctx.db.query("players").first())!._id, { position: { region, map, tile: boss!.tile }, bossesBeaten: [boss!.bossRef] }));
  await onItsTile();
  // With these dice a lone starter lives to see its first turn. With others its fight can be over before that.
  const dice = vi.spyOn(Math, "random").mockReturnValue(0.5);
  await tala.mutation(api.bossTile.fight, {});
  dice.mockRestore();
  expect((await rows(t, "encounters"))[0].outcome).toBeUndefined();
  await tala.mutation(tools.endDay, {});
  expect((await rows(t, "encounters"))[0].outcome).toMatchObject({ result: "loss", endedBy: "reset" });
  await onItsTile();
  await tala.mutation(tools.energy, {});
  expect((await tala.query(api.walk.here, {}))!.bossOffer).toMatchObject({ canPay: true });
  expect((await tala.query(api.walk.here, {}))!.bossOffer).not.toHaveProperty("opensAgainAt");
  await tala.mutation(api.bossTile.fight, {});
});

test("ending the day makes energy a day older, opens the daily tasks again and leaves the day as it was", async () => {
  const { t, tala } = await game();
  const tick = () => tala.mutation(api.tasks.tick, { taskId: "running-1km" });
  const entryId = await tick();
  await expect(tick()).rejects.toThrow();
  const { day } = await playerCalled(t, "tala");
  await tala.mutation(tools.endDay, {});
  const paid = (await t.run((ctx) => ctx.db.get(entryId)))!.energy;
  expect(await playerCalled(t, "tala")).toMatchObject({ day, energy: paid, energyEndsToday: paid });
  expect(await t.run((ctx) => ctx.db.get(entryId))).toMatchObject({ day: "2026-12-28", period: "2026-12-28" });
  await tala.mutation(api.tasks.fill, { taskId: "survival-water-8", place: 1, full: true });
  const glasses = async () => (await tala.query(api.tasks.list, {}))!.tasks.find(({ id }) => id === "survival-water-8")!.full;
  expect(await glasses()).toBe(1);
  await tick();
  // The old entry can still be removed, and its energy is taken back from the day it was paid on.
  await tala.mutation(tools.endDay, {});
  expect(await glasses()).toBe(0);
  await tala.mutation(api.tasks.remove, { entryId });
  expect((await rows(t, "playerDays")).map(({ day: each }) => each).sort()).toEqual(["2026-12-27", "2026-12-28"]);
  // That energy had ended unused, and the second tick's is still there.
  expect((await playerCalled(t, "tala")).energy).toBe(paid);
});

describe("against another player", () => {
  async function two() {
    const { t, tala } = await game();
    const ben = await playerWithStarter(t, "ben");
    const people = { tala, ben };
    const ids = Object.fromEntries(
      await Promise.all(Object.entries(people).map(async ([name, person]) => [name, (await creaturesOf(person)).map(({ id }) => id)] as const)),
    ) as Record<"tala" | "ben", Id<"creatures">[]>;
    const { tournamentId } = await tala.mutation(api.tournaments.open, { size: 1 });
    await ben.mutation(api.tournaments.join, { tournamentId });
    return { t, tala, ben, ids, tournamentId };
  }
  async function intoTheFinal(all: Awaited<ReturnType<typeof two>>) {
    await all.tala.mutation(api.tournaments.start, { tournamentId: all.tournamentId });
    for (const person of [all.ben, all.tala]) await person.mutation(api.tournaments.startMatch, { tournamentId: all.tournamentId, fixture: 0 });
    vi.spyOn(Math, "random").mockReturnValue(0.1);
    await all.tala.mutation(api.draft.check, {});
  }

  test("two new players are in a tournament at once, and letting your own time run out in the draft ends it", async () => {
    const all = await two();
    const { tala, ben, ids } = all;
    await intoTheFinal(all);
    // Both still have to pick, so it would end for both.
    await expect(tala.mutation(tools.runOutMyTime, {})).rejects.toThrow("not running");
    await tala.mutation(api.draft.pick, { creatureId: ids.tala[0] });
    await expect(tala.mutation(tools.runOutMyTime, {})).rejects.toThrow("not running");
    expect((await mine(ben)).clock).toBe("draft");
    await ben.mutation(tools.runOutMyTime, {});
    expect(await tala.query(api.draft.mine, {})).toMatchObject({ state: "forfeited", forfeit: { by: [{ reason: "missedPick" }] } });
    await tala.mutation(api.tournaments.check, {});
    expect(await tala.query(api.tournaments.past, {})).toHaveLength(1);
  });

  test("in a match only the player whose turn it is can let it run out, and three in a row forfeit", async () => {
    const all = await two();
    const { t, tala, ben, ids } = all;
    await intoTheFinal(all);
    await tala.mutation(api.draft.pick, { creatureId: ids.tala[0] });
    await ben.mutation(api.draft.pick, { creatureId: ids.ben[0] });
    for (let turns = 0; turns < 20; turns += 1) {
      const view = await tala.query(api.matches.view, {});
      if (view?.status !== "going") break;
      const [mover, waits] = view.turn!.yours ? [tala, ben] : [ben, tala];
      expect([(await mine(mover)).clock, (await mine(waits)).clock]).toEqual(["match", null]);
      await expect(waits.mutation(tools.runOutMyTime, {})).rejects.toThrow("not running");
      await mover.mutation(tools.runOutMyTime, {});
    }
    expect((await rows(t, "matches"))[0].result).toMatchObject({ how: "forfeited", forfeitedBy: [{ reason: "timedOut" }] });
  });

  test("starting over is refused in a tournament or a match. After it the others still see whom they played", async () => {
    const all = await two();
    const { t, tala, ben, ids, tournamentId } = all;
    await expect(tala.mutation(tools.startOver, {})).rejects.toThrow("You are in a tournament");
    await intoTheFinal(all);
    await tala.mutation(api.draft.pick, { creatureId: ids.tala[0] });
    await ben.mutation(api.draft.pick, { creatureId: ids.ben[0] });
    await expect(tala.mutation(tools.startOver, {})).rejects.toThrow("Finish your match first");
    await tala.mutation(api.matches.forfeit, {});
    await ben.mutation(api.tournaments.check, {});
    const [{ _id: matchId }] = await rows(t, "matches");
    const bensView = async () => ({
      record: await ben.query(api.record.mine, {}),
      past: await ben.query(api.tournaments.past, {}),
      match: await ben.query(api.matches.view, { matchId }),
    });
    const before = await bensView();
    expect(before.past).toMatchObject([{ tournamentId }]);

    const { _id: old } = await playerCalled(t, "tala");
    await tala.mutation(tools.startOver, {});
    expect(await bensView()).toEqual(before);
    expect(await tala.query(api.players.me, {})).toBeNull();
    // The old player is empty but for the creature that fought.
    expect(await t.run((ctx) => ctx.db.get(old))).toMatchObject({ displayName: "tala", energy: 0, teamIds: [], discovered: [], bossesBeaten: [] });
    expect((await rows(t, "creatures")).filter(({ ownerId }) => ownerId === old).map(({ _id }) => _id)).toEqual([ids.tala[0]]);
  });
});

describe("starting over", () => {
  test("nothing at all is left of a player who shared nothing, and they can make a new one", async () => {
    const { t, tala } = await game();
    const ben = await playerWithStarter(t, "ben");
    const { _id: old } = await playerCalled(t, "tala");
    const entryId = await tala.mutation(api.tasks.tick, { taskId: "running-1km" });
    await tala.mutation(api.photos.add, { entryId, photo: new Uint8Array([0xff, 0xd8, 0xff]).buffer });
    await tala.mutation(api.photos.add, { entryId, photo: new Uint8Array([0xff, 0xd8, 0xff]).buffer, place: 2 });
    await ben.mutation(api.objections.object, { entryId, reason: "Really?" });
    await tala.mutation(api.tasks.fill, { taskId: "survival-water-8", place: 1, full: true });
    await tala.mutation(tools.energy, {});
    await tala.mutation(tools.reachLevel, { opens: "breeding" });
    await another(t);
    const [first, second] = await creaturesOf(tala);
    await tala.mutation(api.breeding.start, { firstId: first.id, secondId: second.id });
    await tala.mutation(tools.startOver, {});
    for (const table of ["players", "creatures", "activityLogs", "dayCounts", "eggs", "playerDays", "playerLifeSkills", "encounters", "battles", "objections", "presence", "heartbeats"] as const) {
      expect(JSON.stringify(await rows(t, table)), table).not.toContain(old);
    }
    expect(await t.run((ctx) => ctx.db.system.query("_storage").collect())).toEqual([]);
    expect(await ben.query(api.players.me, {})).toMatchObject({ displayName: "ben" });

    expect(await tala.query(api.players.me, {})).toBeNull();
    await tala.mutation(api.players.create, { displayName: "tala", resetTime: "03:00", timeZone: "Asia/Manila", classId: "emberoth" });
    expect(await tala.query(api.players.me, {})).toMatchObject({ energy: 0, totalLevel: LIFE_SKILL_IDS.length });
  });

  test("an objection to somebody else's tick stays, with the name of who made it", async () => {
    const { t, tala } = await game();
    const ben = await playerWithStarter(t, "ben");
    const entryId = await ben.mutation(api.tasks.tick, { taskId: "running-1km" });
    await tala.mutation(api.objections.object, { entryId, reason: "Really?" });
    await tala.mutation(tools.startOver, {});
    expect((await ben.query(api.feed.latest, {}))![0].objections).toMatchObject([{ who: "tala", reason: "Really?" }]);
    expect(await tala.query(api.players.me, {})).toBeNull();
  });

  test("it is refused while nobody new can join, because there would be no way back", async () => {
    const { t, tala } = await game();
    vi.stubEnv("INVITE_CODE", "");
    await expect(tala.mutation(tools.startOver, {})).rejects.toThrow("could not come back");
    expect(await rows(t, "players")).toHaveLength(1);
  });
});
