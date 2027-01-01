import { LIFE_SKILL_IDS, type LifeSkillId } from "../packages/contracts/src/index.ts";
import { gameDay } from "../packages/game-rules/src/day.ts";
import { levelFromXp, totalLevel } from "../packages/game-rules/src/levels.ts";
import { periodOf } from "../packages/game-rules/src/period.ts";
import { internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { action, internalQuery } from "./_generated/server";
import { ROLLOVER } from "./calendar";
import { each, inWeek, rowsOfWeek, weeksSince, winnersIn } from "./familyRecords";
import { findPlayer } from "./session";
import { regionList, skillList } from "./theWorld";

// How far everybody is, side by side: the levels, the XP of every week, and what they have on the island.
//
// It is read the way the family records are (convex/familyRecords.ts): a week at a time, so that a week that is over is
// counted once and never again, and by one action that is asked when the page opens. Nothing is saved for it.
// It says how many skills somebody has found, and never which.

type PlayerId = Id<"players">;
type SkillXp = Partial<Record<LifeSkillId, number>>;

/** The XP each player logged and did not remove, for each of their own days, and whether that day had a tick of its own. */
export const xpIn = internalQuery({
  args: inWeek,
  handler: async (ctx, { week }): Promise<{ playerId: PlayerId; day: string; xp: SkillXp; active: boolean }[]> => {
    const { from, to } = rowsOfWeek(week);
    const logs = await ctx.db.query("activityLogs").withIndex("by_creation_time", (q) => q.gte("_creationTime", from).lt("_creationTime", to)).collect();
    const found = new Map<string, { playerId: PlayerId; day: string; xp: SkillXp; active: boolean }>();
    for (const { playerId, day, lifeSkillId, xp, rhythm, removedAt } of logs) {
      if (removedAt !== undefined) continue;
      const own = found.get(`${playerId} ${day}`) ?? { playerId, day, xp: {}, active: false };
      found.set(`${playerId} ${day}`, own);
      own.xp[lifeSkillId] = (own.xp[lifeSkillId] ?? 0) + xp;
      // A weekly or monthly goal comes from other days, so it is no day of its own.
      if (rhythm !== "weekly" && rhythm !== "monthly") own.active = true;
    }
    return [...found.values()];
  },
});

/** How things stand now, the asker first and then the others as they joined. */
export const now = internalQuery({
  args: {},
  handler: async (ctx) => {
    const me = await findPlayer(ctx);
    if (!me) return null;
    const players = await ctx.db.query("players").collect();
    const rows = await ctx.db.query("playerLifeSkills").collect();
    const inGame = new Set(skillList().map(({ id }) => id));
    return {
      since: Math.min(...players.map(({ _creationTime }) => _creationTime)),
      skillsInGame: inGame.size,
      // Counted here and not in the action below: the world is opened for each function on its own (convex/theWorld.ts).
      mapsInGame: regionList().reduce((total, { maps }) => total + maps.length, 0),
      players: [me, ...players.filter(({ _id }) => _id !== me._id)].map((player) => {
        const own = rows.filter(({ playerId }) => playerId === player._id);
        return {
          id: player._id,
          name: player.displayName,
          timeZone: player.timeZone,
          resetTime: player.resetTime,
          joined: player._creationTime,
          total: totalLevel(own.map(({ xp }) => xp), LIFE_SKILL_IDS.length),
          lifeSkills: LIFE_SKILL_IDS.map((id) => ({ id, ...levelFromXp(own.find(({ lifeSkillId }) => lifeSkillId === id)?.xp ?? 0) })),
          maps: new Set(player.visitedMaps).size,
          skills: new Set(player.discovered.map(({ skillId }) => skillId).filter((id) => inGame.has(id))).size,
        };
      }),
    };
  },
});

export interface WeekOfProgress {
  /** The XP of each skill something was logged in. */
  xp: SkillXp;
  /** On how many days something was done. */
  days: number;
}

export interface PlayerProgress {
  id: PlayerId;
  name: string;
  /** Whether this is the player who asks. */
  you: boolean;
  total: number;
  lifeSkills: ({ id: LifeSkillId } & ReturnType<typeof levelFromXp>)[];
  /** One for each of `Progress.weeks`, in the same order. */
  weeks: WeekOfProgress[];
  caught: number;
  bred: number;
  wins: number;
  maps: number;
  skills: number;
}

export interface Progress {
  /** The first day of every week since the first player joined. The last one is this week. */
  weeks: string[];
  /** The asker first, then the others as they joined. */
  players: PlayerProgress[];
  mapsInGame: number;
  skillsInGame: number;
}

/** Everybody's progress, for the page. Null for somebody who is signed out or has no player yet. */
export const all = action({
  args: {},
  handler: async (ctx): Promise<Progress | null> => {
    const seen = await ctx.runQuery(internal.progress.now, {});
    if (!seen) return null;
    const { since, players, skillsInGame, mapsInGame } = seen;
    const parts = weeksSince(since);
    const days = (await each(parts, (week) => ctx.runQuery(internal.progress.xpIn, { week }))).flat();
    const creatures = (await each(parts, (week) => ctx.runQuery(internal.familyRecords.creaturesIn, { week }))).flat();
    const winners = await winnersIn(ctx, parts);

    const weekOf = (day: string) => periodOf(day, "weekly", ROLLOVER);
    const dayOf = (at: number, { timeZone, resetTime }: (typeof players)[number]) => gameDay(at, timeZone, resetTime);
    // Somebody can live in tomorrow already, or have logged something for the day before they joined.
    const known = [...players.flatMap((one) => [dayOf(one.joined, one), dayOf(Date.now(), one)]), ...days.map(({ day }) => day)].map(weekOf).sort();
    const weeks = [known[0]!];
    while (weeks.at(-1)! < known.at(-1)!) weeks.push(new Date(Date.parse(`${weeks.at(-1)!}T00:00:00Z`) + 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10));

    const sum = (numbers: number[]) => numbers.reduce((total, one) => total + one, 0);
    return {
      weeks,
      skillsInGame,
      mapsInGame,
      players: players.map(({ id, name, total, lifeSkills, maps, skills }, place) => {
        const own = days.filter(({ playerId }) => playerId === id);
        const made = creatures.filter(({ playerId }) => playerId === id);
        return {
          id,
          name,
          you: place === 0,
          total,
          lifeSkills,
          maps,
          skills,
          weeks: weeks.map((week) => {
            const inside = own.filter(({ day }) => weekOf(day) === week);
            const xp: SkillXp = {};
            for (const one of inside) for (const [skill, more] of Object.entries(one.xp) as [LifeSkillId, number][]) xp[skill] = (xp[skill] ?? 0) + more;
            return { xp, days: new Set(inside.filter(({ active }) => active).map(({ day }) => day)).size };
          }),
          caught: sum(made.map(({ caught }) => caught)),
          bred: sum(made.map(({ bred }) => bred)),
          wins: winners.filter((winner) => winner === id).length,
        };
      }),
    };
  },
});
