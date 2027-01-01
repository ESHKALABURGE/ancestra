import { v } from "convex/values";
import { LIFE_SKILL_IDS, type LifeSkillId } from "../packages/contracts/src/index.ts";
import { holdersOf, kmNamed, longestRow, mostInAMonth } from "../packages/game-rules/src/familyRecords.ts";
import { levelFromXp } from "../packages/game-rules/src/levels.ts";
import { periodOf } from "../packages/game-rules/src/period.ts";
import { internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { action, internalQuery, type ActionCtx } from "./_generated/server";
import { ROLLOVER } from "./calendar";
import { findTask } from "./lifeSkills";
import { matchOfDraft } from "./matches";
import { concededContestsIn, contestOfDraft } from "./record";
import { findPlayer } from "./session";

// The family records: who holds each one, with what, and the number of the player who looks. Nobody else is named.
//
// - Nothing is saved for them. They are counted from rows that are there anyway, so a log that is removed is gone from
//   here too, and nothing can be added twice.
// - The whole history is not read at every visit. It is read a week at a time, by the small queries below. Convex keeps
//   the answer of a query until something it read changes, and nothing changes any more in a week that is over, except
//   when an old log is removed. So a visit reads the running week and a few small rows, however long the season is.
//   For that to work these queries must not read the clock or who is asking: both would give every visit an answer of its own.
// - One action puts the weeks together. It is asked once, when the page is opened.
// - The answer names the holders only. How much somebody else has is never sent.

export const WEEK = 7 * 24 * 60 * 60 * 1000;
/** How many small questions are asked at the same time. */
const AT_ONCE = 8;

type PlayerId = Id<"players">;

/** Weeks are counted from the start of 1970. Only here, to cut the rows into parts: they have nothing to do with a player's week. */
export const inWeek = { week: v.number() };
export const rowsOfWeek = (week: number) => ({ from: week * WEEK, to: (week + 1) * WEEK });

interface Logged {
  playerId: PlayerId;
  /** The days on which something was done, for each skill. */
  days: Partial<Record<LifeSkillId, string[]>>;
  /** The kilometres in each of the player's own weeks, from the runs that name a distance. */
  km: Record<string, number>;
  /** How many quests were finished. */
  firsts: number;
}

/** What each player logged in one week and did not remove. A weekly or monthly goal is no day of its own, so it is left out. */
export const loggedIn = internalQuery({
  args: inWeek,
  handler: async (ctx, { week }): Promise<Logged[]> => {
    const { from, to } = rowsOfWeek(week);
    const logs = await ctx.db.query("activityLogs").withIndex("by_creation_time", (q) => q.gte("_creationTime", from).lt("_creationTime", to)).collect();
    const byPlayer = new Map<PlayerId, Logged>();
    for (const { playerId, removedAt, rhythm, lifeSkillId, day, taskId } of logs) {
      if (removedAt !== undefined || rhythm === "weekly" || rhythm === "monthly") continue;
      const found = byPlayer.get(playerId) ?? { playerId, days: {}, km: {}, firsts: 0 };
      byPlayer.set(playerId, found);
      const days = (found.days[lifeSkillId] ??= []);
      if (!days.includes(day)) days.push(day);
      if (rhythm === "once") found.firsts += 1;
      const km = lifeSkillId === "running" && kmNamed(findTask(taskId)?.label ?? "");
      if (km) {
        const own = periodOf(day, "weekly", ROLLOVER);
        found.km[own] = (found.km[own] ?? 0) + km;
      }
    }
    return [...byPlayer.values()];
  },
});

/** How many creatures each player caught and hatched in one week, released ones included. */
export const creaturesIn = internalQuery({
  args: inWeek,
  handler: async (ctx, { week }): Promise<{ playerId: PlayerId; caught: number; bred: number }[]> => {
    const { from, to } = rowsOfWeek(week);
    const made = await ctx.db.query("creatures").withIndex("by_creation_time", (q) => q.gte("_creationTime", from).lt("_creationTime", to)).collect();
    const byPlayer = new Map<PlayerId, { playerId: PlayerId; caught: number; bred: number }>();
    for (const { ownerId, origin } of made) {
      const found = byPlayer.get(ownerId) ?? { playerId: ownerId, caught: 0, bred: 0 };
      byPlayer.set(ownerId, found);
      if (origin === "captured") found.caught += 1;
      if (origin === "bred") found.bred += 1;
    }
    return [...byPlayer.values()];
  },
});

/** The drafts of one week: who won one that was forfeited, and which ones went on to a match. */
export const draftsIn = internalQuery({
  args: inWeek,
  handler: async (ctx, { week }): Promise<{ won: PlayerId[]; played: Id<"drafts">[] }> => {
    const { from, to } = rowsOfWeek(week);
    const drafts = await ctx.db.query("drafts").withIndex("by_creation_time", (q) => q.gte("_creationTime", from).lt("_creationTime", to)).collect();
    return {
      won: drafts.flatMap((draft) => contestOfDraft(draft)?.winnerId ?? []),
      played: drafts.filter(({ state }) => state === "complete").map(({ _id }) => _id),
    };
  },
});

/** Who won the match of a draft. Null while it is going. A match holds its whole battle, so each one is asked for alone and never again once it is over. */
export const winnerOf = internalQuery({
  args: { draftId: v.id("drafts") },
  handler: async (ctx, { draftId }): Promise<PlayerId | null> => (await matchOfDraft(ctx, draftId))?.result?.winnerId ?? null,
});

/** Who was given a tournament match before it started, once for each. There are only ever a handful of tournaments. */
export const conceded = internalQuery({
  args: {},
  handler: async (ctx): Promise<PlayerId[]> => {
    const [tournaments, players] = [await ctx.db.query("tournaments").collect(), await ctx.db.query("players").collect()];
    return players.flatMap(({ _id }) => tournaments.flatMap((one) => concededContestsIn(one, _id)).flatMap(({ winnerId }) => (winnerId === _id ? _id : [])));
  },
});

/** When a player first beat a boss. Null when no saved fight says so. It stops reading at that fight. */
export const firstBossWin = internalQuery({
  args: { playerId: v.id("players") },
  handler: async (ctx, { playerId }): Promise<number | null> => {
    // Ended fights are in the order they ended (convex/fights.ts). One that is still open comes before them all, and is not read.
    const first = await ctx.db
      .query("encounters")
      .withIndex("by_player_outcome", (q) => q.eq("playerId", playerId).gt("outcome", undefined))
      .filter((q) => q.and(q.eq(q.field("kind"), "boss"), q.eq(q.field("outcome.result"), "win")))
      .first();
    return first?.outcome?.endedAt ?? null;
  },
});

/** The few rows that say how things stand now, and who is asking. */
export const now = internalQuery({
  args: {},
  handler: async (ctx) => {
    const me = await findPlayer(ctx);
    if (!me) return null;
    const players = await ctx.db.query("players").collect();
    const skills = await ctx.db.query("playerLifeSkills").collect();
    return {
      me: me._id,
      players: players.map(({ _id, displayName, visitedMaps, bossesBeaten }) => ({ id: _id, name: displayName, maps: new Set(visitedMaps).size, beatABoss: bossesBeaten.length > 0 })),
      levels: skills.map(({ playerId, lifeSkillId, xp }) => ({ playerId, lifeSkillId, level: levelFromXp(xp).level })),
      since: Math.min(...players.map(({ _creationTime }) => _creationTime)),
    };
  },
});

export const RECORD_IDS = ["kmInAWeek", "daysInARow", "firsts", "daysInAMonth", "level", "caught", "bred", "maps", "wins", "firstBoss"] as const;
export type RecordId = (typeof RECORD_IDS)[number];

export interface FamilyRecord {
  id: RecordId;
  /** For the records there is one of for each real-life skill. */
  lifeSkillId?: LifeSkillId;
  /** What it is held with: a count, or for `firstBoss` the moment. Null while nobody holds it. */
  value: number | null;
  /** Everybody who has that much. */
  holders: { id: PlayerId; name: string; you: boolean }[];
  /** What the player who looks has themselves. Left out when they hold it, and when they have nothing yet. */
  yours?: number;
}

/** Asks one small question after another for each item, a few at a time. */
export async function each<Item, Answer>(items: readonly Item[], ask: (item: Item) => Promise<Answer>): Promise<Answer[]> {
  const answers: Answer[] = [];
  for (let at = 0; at < items.length; at += AT_ONCE) answers.push(...(await Promise.all(items.slice(at, at + AT_ONCE).map(ask))));
  return answers;
}

/** The weeks since a moment, this one included. */
export const weeksSince = (since: number): number[] => {
  const weeks: number[] = [];
  for (let week = Math.floor(since / WEEK); week * WEEK <= Date.now(); week += 1) weeks.push(week);
  return weeks;
};

/** Who won each match and each draft in these weeks, and each tournament match that was given up: one entry for each win. */
export async function winnersIn(ctx: Pick<ActionCtx, "runQuery">, weeks: readonly number[]): Promise<(PlayerId | null)[]> {
  const drafts = await each(weeks, (week) => ctx.runQuery(internal.familyRecords.draftsIn, { week }));
  return [
    ...drafts.flatMap(({ won }) => won),
    ...(await each(drafts.flatMap(({ played }) => played), (draftId) => ctx.runQuery(internal.familyRecords.winnerOf, { draftId }))),
    ...(await ctx.runQuery(internal.familyRecords.conceded, {})),
  ];
}

/** Every record, for the page. Null for somebody who is signed out or has no player yet. */
export const all = action({
  args: {},
  handler: async (ctx): Promise<FamilyRecord[] | null> => {
    const seen = await ctx.runQuery(internal.familyRecords.now, {});
    if (!seen) return null;
    const { me, players, levels, since } = seen;
    const weeks = weeksSince(since);

    const logged = (await each(weeks, (week) => ctx.runQuery(internal.familyRecords.loggedIn, { week }))).flat();
    const creatures = (await each(weeks, (week) => ctx.runQuery(internal.familyRecords.creaturesIn, { week }))).flat();
    const winners = await winnersIn(ctx, weeks);
    const bossWins = new Map<PlayerId, number>();
    for (const { id } of players.filter(({ beatABoss }) => beatABoss)) {
      const at = await ctx.runQuery(internal.familyRecords.firstBossWin, { playerId: id });
      if (at !== null) bossWins.set(id, at);
    }

    /** One number for each player. */
    const count = (of: (id: PlayerId) => number) => new Map(players.map(({ id }) => [id, of(id)]));
    const sum = (numbers: number[]) => numbers.reduce((total, one) => total + one, 0);
    const logsOf = (id: PlayerId) => logged.filter(({ playerId }) => playerId === id);
    const daysOf = (id: PlayerId, skill: LifeSkillId) => logsOf(id).flatMap(({ days }) => days[skill] ?? []);
    const bestWeek = (id: PlayerId) => {
      const km: Record<string, number> = {};
      for (const one of logsOf(id)) for (const [week, more] of Object.entries(one.km)) km[week] = (km[week] ?? 0) + more;
      return Math.max(0, ...Object.values(km));
    };
    const record = (id: RecordId, values: ReadonlyMap<PlayerId, number>, rule?: Parameters<typeof holdersOf>[1], lifeSkillId?: LifeSkillId): FamilyRecord => {
      const held = holdersOf(values, rule);
      const own = values.get(me);
      return {
        id,
        ...(lifeSkillId && { lifeSkillId }),
        value: held?.value ?? null,
        holders: players.filter((one) => held?.holders.includes(one.id)).map((one) => ({ id: one.id, name: one.name, you: one.id === me })),
        ...(own !== undefined && own >= (rule?.least ?? 1) && !held?.holders.includes(me) && { yours: own }),
      };
    };

    return [
      record("kmInAWeek", count(bestWeek)),
      record("daysInARow", count((id) => longestRow(LIFE_SKILL_IDS.flatMap((skill) => daysOf(id, skill)))), { least: 2 }),
      record("firsts", count((id) => sum(logsOf(id).map(({ firsts }) => firsts)))),
      ...LIFE_SKILL_IDS.map((skill) => record("daysInAMonth", count((id) => mostInAMonth(daysOf(id, skill))), {}, skill)),
      // Everybody starts at level 1, and on one map.
      ...LIFE_SKILL_IDS.map((skill) =>
        record("level", count((id) => levels.find((one) => one.playerId === id && one.lifeSkillId === skill)?.level ?? 1), { least: 2 }, skill),
      ),
      record("caught", count((id) => sum(creatures.filter(({ playerId }) => playerId === id).map(({ caught }) => caught)))),
      record("bred", count((id) => sum(creatures.filter(({ playerId }) => playerId === id).map(({ bred }) => bred)))),
      record("maps", count((id) => players.find((one) => one.id === id)!.maps), { least: 2 }),
      record("wins", count((id) => winners.filter((winner) => winner === id).length)),
      record("firstBoss", bossWins, { lowest: true }),
    ];
  },
});
