// @vitest-environment edge-runtime
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import type { LifeSkillId } from "../packages/contracts/src/index.ts";
import { api, internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import type { FamilyRecord, RecordId } from "./familyRecords";
import { findQuest, findTask } from "./lifeSkills";
import { emptyGame, newPlayer, signUp } from "./test.setup";

const DAY = 24 * 60 * 60 * 1000;
const WEEK = 7 * DAY;
const NOON = Date.parse("2026-12-27T12:00:00+08:00");
beforeEach(() => void vi.useFakeTimers({ now: NOON, toFake: ["Date"] }));
afterEach(() => void vi.useRealTimers());

async function family() {
  const t = emptyGame();
  const people = [await newPlayer(t, "tala"), await newPlayer(t, "luis"), await newPlayer(t, "mira")] as const;
  const ids = (await t.run((ctx) => ctx.db.query("players").collect())).map(({ _id }) => _id);
  /** Something a player logged on a day, saved the way a tick is. */
  const log = (who: number, taskId: string, day: string, removed = false) =>
    t.run((ctx) => {
      const { lifeSkillId } = (findTask(taskId) ?? findQuest(taskId))!;
      const rhythm = findTask(taskId)?.rhythm ?? "once";
      return ctx.db.insert("activityLogs", { playerId: ids[who], taskId, lifeSkillId, rhythm, day, period: day, xp: 1, energy: 0, loggedAt: Date.now(), ...(removed && { removedAt: 1 }) });
    });
  /** One record as a player sees it: "luis 14", "luis and mira 3", "nobody", and their own number behind it if they get one. */
  const says = async (viewer: number, id: RecordId, skill?: LifeSkillId) => {
    const { value, holders, yours } = (await people[viewer].action(api.familyRecords.all, {}))!.find((one: FamilyRecord) => one.id === id && one.lifeSkillId === skill)!;
    const held = holders.length > 0 ? `${holders.map(({ name }) => name).join(" and ")} ${value}` : "nobody";
    return yours === undefined ? held : `${held}, you ${yours}`;
  };
  return { t, people, ids, log, says };
}

test("the most kilometres in one week: only runs that name a distance, in the player's own week, and none that was removed", async () => {
  const { log, says } = await family();
  expect(await says(0, "kmInAWeek")).toBe("nobody");
  await log(0, "running-10km", "2026-12-20"); // a Sunday
  await log(0, "running-10km", "2026-12-21"); // the Monday of the next week
  await log(0, "running-race-5km", "2026-12-27");
  await log(0, "running-intervals", "2026-12-23"); // names no distance
  await log(0, "running-week-3", "2026-12-23");
  await log(0, "running-marathon", "2026-12-24", true);
  await log(1, "running-3km", "2026-12-24");
  expect(await says(0, "kmInAWeek")).toBe("tala 15");
  expect(await says(1, "kmInAWeek")).toBe("tala 15, you 3");
  expect(await says(2, "kmInAWeek")).toBe("tala 15");
});

test("days in a row and days in a month: a day counts once, a goal is no day, and a removed log breaks the row", async () => {
  const { log, says } = await family();
  for (const day of ["29", "30", "31"]) await log(0, "cooking-simple", `2026-12-${day}`);
  await log(0, "golf-9-holes", "2026-12-31");
  await log(0, "running-1km", "2027-01-01");
  await log(1, "cooking-simple", "2026-12-01");
  await log(1, "cooking-simple", "2026-12-02", true);
  await log(1, "cooking-week-3", "2026-12-02");
  await log(1, "cooking-simple", "2026-12-03");
  expect(await says(0, "daysInARow")).toBe("tala 4");
  // One day is no row yet, so nothing is said about it.
  expect(await says(1, "daysInARow")).toBe("tala 4");
  expect(await says(1, "daysInAMonth", "cooking")).toBe("tala 3, you 2");
  expect(await says(1, "daysInAMonth", "golf")).toBe("tala 1");
  expect(await says(1, "daysInAMonth", "tennis")).toBe("nobody");
});

test("levels, maps and quests: nobody holds what everybody starts with, and a tie is shared", async () => {
  const { t, ids, log, says } = await family();
  expect(await says(0, "level", "running")).toBe("nobody");
  expect(await says(0, "maps")).toBe("nobody");
  await t.run(async (ctx) => {
    for (const [who, xp] of [[0, 5000], [1, 5000], [2, 300]]) await ctx.db.insert("playerLifeSkills", { playerId: ids[who], lifeSkillId: "running", xp });
    await ctx.db.patch(ids[2], { visitedMaps: ["a", "b", "b", "c"] });
  });
  expect(await says(0, "level", "running")).toMatch(/^tala and luis \d+$/);
  expect(await says(2, "level", "running")).toMatch(/^tala and luis \d+, you \d+$/);
  expect(await says(0, "maps")).toBe("mira 3");
  await log(1, "running-first-new-route", "2026-12-27");
  await log(1, "cooking-first-family-recipe", "2026-12-27", true);
  expect(await says(0, "firsts")).toBe("luis 1");
});

test("creatures caught and hatched count also after they were released, and a starter never does", async () => {
  const { t, ids, says } = await family();
  const genes = Object.fromEntries(["crown", "eyes", "arms", "mantle", "tail"].map((part) => [part, { skillId: "x", ex: false, exPoints: 0 }])) as never;
  const make = (who: number, origin: "starter" | "captured" | "bred", releasedAt?: number) =>
    t.run((ctx) => ctx.db.insert("creatures", { ownerId: ids[who], genes, origin, parentIds: [], breedCount: 0, createdAt: 1, releasedAt }));
  await make(0, "starter");
  expect(await says(0, "caught")).toBe("nobody");
  await make(0, "captured", 5);
  await make(0, "captured");
  await make(1, "bred");
  expect(await says(1, "caught")).toBe("tala 2");
  expect(await says(0, "bred")).toBe("luis 1");
});

test("PvP wins are the ones on the player's record: played, forfeited in the draft, and conceded", async () => {
  const { t, people, ids, says } = await family();
  const contest = (a: Id<"players">, b: Id<"players">, how: "match" | "draft") =>
    t.run(async (ctx) => {
      const challengeId = await ctx.db.insert("challenges", { challengerId: a, challengedId: b, size: 1, wager: 0, state: "accepted" });
      const draft = { challengeId, playerAId: a, playerBId: b, size: 1, wager: 0, picks: [], beganAt: 1 };
      if (how === "draft") return void (await ctx.db.insert("drafts", { ...draft, state: "forfeited", forfeit: { at: 2, by: [{ side: "B", reason: "left" }] } }));
      const draftId = await ctx.db.insert("drafts", { ...draft, state: "complete" });
      const result = { how: "played" as const, winnerId: a, loserId: b, forfeitedBy: [], endedAt: 3 };
      await ctx.db.insert("matches", { draftId, playerAId: a, playerBId: b, seed: 1, startedAt: 1, events: [], randomDraws: 0, result });
    });
  await contest(ids[0], ids[1], "match");
  await contest(ids[0], ids[2], "draft");
  await contest(ids[1], ids[0], "match");
  await t.run((ctx) =>
    ctx.db.insert("tournaments", {
      openedById: ids[0], size: 1, entrantIds: ids, state: "running", coinFlips: [], cancelVotes: [], openedAt: 1,
      fixtures: [{ stage: "group", playerOneId: ids[0], playerTwoId: ids[1], conceded: { byId: ids[1], at: 4 } }],
    }),
  );
  expect(await says(1, "wins")).toBe("tala 3, you 1");
  for (const [who, wins] of [[0, 3], [1, 1], [2, 0]]) expect((await people[who].query(api.record.mine, {}))!.total.wins).toBe(wins);
});

test("who beat a boss first is known from the fight itself, and a wild win or a lost boss fight is not one", async () => {
  const { t, ids, says } = await family();
  const position = { region: { x: 1, y: 1 }, map: { x: 1, y: 1 }, tile: { x: 7, y: 7 } };
  const fight = (who: number, kind: "wild" | "boss", result: "win" | "loss", endedAt: number) =>
    t.run((ctx) => ctx.db.insert("encounters", { playerId: ids[who], kind, encounterRef: "a", position, teamIds: [], seed: 1, startedAt: 1, outcome: { result, endedBy: "played", endedAt } }));
  await fight(0, "wild", "win", 100);
  await fight(0, "boss", "loss", 200);
  await fight(0, "boss", "win", 900);
  await fight(1, "boss", "win", 500);
  await fight(1, "boss", "win", 700);
  expect(await says(0, "firstBoss")).toBe("nobody");
  await t.run(async (ctx) => {
    for (const who of [0, 1]) await ctx.db.patch(ids[who], { bossesBeaten: ["a-boss"] });
  });
  expect(await says(0, "firstBoss")).toBe("luis 500, you 900");
  expect(await says(2, "firstBoss")).toBe("luis 500");
});

test("nobody is told how much somebody else has, or who has least", async () => {
  const { people, log } = await family();
  await log(0, "running-10km", "2026-12-27");
  await log(0, "running-10km", "2026-12-26");
  await log(1, "running-3km", "2026-12-27");
  const answer = (await people[2].action(api.familyRecords.all, {}))!;
  expect(answer.find(({ id }) => id === "kmInAWeek")).toEqual({ id: "kmInAWeek", value: 20, holders: [expect.objectContaining({ name: "tala", you: false })] });
  expect(JSON.stringify(answer)).not.toContain("luis");
});

test("a new log changes the answer for its own week only, so the weeks before need not be read again", async () => {
  const { t, log } = await family();
  const first = Math.floor(NOON / WEEK);
  await log(0, "running-10km", "2026-12-27");
  const weeks = () => Promise.all([first, first + 1].map((week) => t.query(internal.familyRecords.loggedIn, { week })));
  const [before] = await weeks();
  vi.setSystemTime((first + 1) * WEEK + DAY);
  await log(0, "running-3km", "2027-01-02");
  const [after, running] = await weeks();
  expect(after).toEqual(before);
  expect(running).toMatchObject([{ days: { running: ["2027-01-02"] } }]);
});

test("only players can look", async () => {
  const t = emptyGame();
  expect(await t.action(api.familyRecords.all, {})).toBeNull();
  expect(await (await signUp(t, "stranger")).action(api.familyRecords.all, {})).toBeNull();
});
