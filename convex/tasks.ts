import { ConvexError, v } from "convex/values";
import { LIFE_SKILL_IDS, type LifeSkillId } from "../packages/contracts/src/index.ts";
import { levelFromXp } from "../packages/game-rules/src/levels.ts";
import { periodOf } from "../packages/game-rules/src/period.ts";
import { levelToOpen, questRefusal, taskState, ticksLostWith } from "../packages/game-rules/src/taskLimits.ts";
import { dayToTick } from "../packages/game-rules/src/ticking.ts";
import { findRegion } from "../packages/game-rules/src/worldMap.ts";
import type { Doc, Id } from "./_generated/dataModel";
import { mutation, query, type QueryCtx } from "./_generated/server";
import { classOf, eggsStoppedByRemoving } from "./breeding";
import { ROLLOVER } from "./calendar";
import { creaturesLockedByRemoving, dropLockedFromTeam, levelToUse } from "./creatureLock";
import { recordEnergy, takeBackEnergy } from "./energy";
import { openFight } from "./fightEnd";
import { findQuest, findTask, type PaidQuest, type PaidTask, QUESTS, skillName, TASKS } from "./lifeSkills";
import { closeRegion, closureByRemoving, leaveLockedRegion } from "./lockedRegion";
import { dropPhotos } from "./photos";
import { asOfToday, findPlayer, playerForChange } from "./session";
import { REGION_CLOSURE_MS, SAME_DAY_ONLY } from "./settings";
import { regionList } from "./theWorld";

/** The player's ticks that were not removed, from the start of this day's week or month on, whichever is earlier. */
async function ticksAround(ctx: QueryCtx, playerId: Id<"players">, day: string) {
  const [week, month] = [periodOf(day, "weekly", ROLLOVER), periodOf(day, "monthly", ROLLOVER)];
  const logs = await ctx.db
    .query("activityLogs")
    .withIndex("by_player_day", (q) => q.eq("playerId", playerId).gte("day", week < month ? week : month))
    .collect();
  return logs.filter((log) => log.removedAt === undefined);
}

const skillRow = (ctx: QueryCtx, playerId: Id<"players">, lifeSkillId: LifeSkillId) =>
  ctx.db
    .query("playerLifeSkills")
    .withIndex("by_player_skill", (q) => q.eq("playerId", playerId).eq("lifeSkillId", lifeSkillId))
    .unique();

const stateOf = (task: PaidTask, ticks: Doc<"activityLogs">[], day: string, level: number) =>
  taskState(task, { ticks, day, level, skillName: skillName(task.lifeSkillId), tasks: TASKS, rollover: ROLLOVER });

/** Whether this player finished a quest and did not remove it since. */
async function questDone(ctx: QueryCtx, playerId: Id<"players">, questId: string) {
  const logs = await ctx.db
    .query("activityLogs")
    .withIndex("by_player_task_period", (q) => q.eq("playerId", playerId).eq("taskId", questId))
    .collect();
  return logs.some((log) => log.removedAt === undefined);
}

/** One quest as the screens get it. It is ticked and removed like a task, and pays XP once and never energy. */
export type QuestView = PaidQuest & {
  done: boolean;
  /** True while the player's level in this skill is below `opensAtLevel`. */
  locked: boolean;
  /** Why it cannot be ticked now, in plain words. Left out when it can. */
  whyNot?: string;
};

type LifeSkillView = { id: LifeSkillId; xp: number } & ReturnType<typeof levelFromXp>;

/** One task as the screens get it. The optional fields came with the real tasks (#502). */
export type TaskView = PaidTask & {
  done: boolean;
  /** True while the player's level in this skill is below `opensAtLevel`. */
  locked?: boolean;
  /** For weekly and monthly tasks: how many of their `days` count so far, of the tasks in `counts` if it has one. */
  daysDone?: number;
  /** For a task with `perWeek`: on how many days of this week its branch counts already, today included. */
  usedThisWeek?: number;
  /** The other task of this activity that is ticked today. A bigger one takes its place, for the difference in XP and energy. */
  tickedInstead?: string;
  /** Why it cannot be ticked now, in plain words. Left out when it can. */
  whyNot?: string;
};

/** The signed-in player's XP in each life skill, and every task and quest with whether it is done. */
export const list = query({
  args: {},
  // `quests` came later (#89). It is always sent, and optional only so that older screens still fit.
  handler: async (ctx): Promise<{ lifeSkills: LifeSkillView[]; tasks: TaskView[]; quests?: QuestView[] } | null> => {
    const saved = await findPlayer(ctx);
    if (!saved) return null;
    const player = asOfToday(saved, Date.now());
    const xpRows = await ctx.db
      .query("playerLifeSkills")
      .withIndex("by_player_skill", (q) => q.eq("playerId", player._id))
      .collect();
    const lifeSkills = LIFE_SKILL_IDS.map((id) => {
      const xp = xpRows.find((row) => row.lifeSkillId === id)?.xp ?? 0;
      return { id, xp, ...levelFromXp(xp) };
    });
    const levelIn = (id: LifeSkillId) => lifeSkills.find((skill) => skill.id === id)!.level;
    const ticks = await ticksAround(ctx, player._id, player.day);
    const tasks = TASKS.map((task): TaskView => {
      const level = levelIn(task.lifeSkillId);
      const { done, other, daysDone, usedThisWeek, refusal } = stateOf(task, ticks, player.day, level);
      return {
        ...task,
        done: done !== undefined,
        locked: level < levelToOpen(task),
        daysDone,
        usedThisWeek,
        tickedInstead: other?.taskId,
        whyNot: refusal ?? undefined,
      };
    });
    const quests = await Promise.all(
      QUESTS.map(async (quest): Promise<QuestView> => {
        const level = levelIn(quest.lifeSkillId);
        const done = await questDone(ctx, player._id, quest.id);
        const refusal = questRefusal(quest, { done, level, skillName: skillName(quest.lifeSkillId) });
        return { ...quest, done, locked: level < quest.opensAtLevel, whyNot: refusal ?? undefined };
      }),
    );
    return { lifeSkills, tasks, quests };
  },
});

/**
 * Ticks a task or a quest. The browser only says which one; what it pays is decided here.
 * A bigger task takes the place of a smaller one of the same activity that day. It stays the same entry, with its
 * objections, and nothing is removed: the player gets the difference in XP, and in energy if the bigger one pays more.
 * A quest pays its XP once ever. It may be the same outing as a task, and does not count as a day for a weekly one.
 * It answers with the entry, so that a screen can offer to add a photo to it straight away (convex/photos.ts).
 */
export const tick = mutation({
  args: { taskId: v.string(), day: v.optional(v.string()) },
  handler: async (ctx, args): Promise<Id<"activityLogs">> => {
    const player = await playerForChange(ctx);
    const task = findTask(args.taskId);
    const quest = findQuest(args.taskId);
    const ticked = task ?? quest;
    if (!ticked) throw new ConvexError("That task does not exist.");
    const day = dayToTick(player.day, args.day, SAME_DAY_ONLY);
    if (!day) throw new ConvexError("A task can only be ticked on the day you did it.");
    const { id: taskId, lifeSkillId, xp } = ticked;
    const { rhythm, energy } = task ?? { rhythm: "once" as const, energy: 0 };
    const skill = await skillRow(ctx, player._id, lifeSkillId);
    const { level } = levelFromXp(skill?.xp ?? 0);
    const { other, refusal } = task
      ? stateOf(task, await ticksAround(ctx, player._id, day), day, level)
      : { other: undefined, refusal: questRefusal(quest!, { done: await questDone(ctx, player._id, taskId), level, skillName: skillName(lifeSkillId) }) };
    if (refusal) throw new ConvexError(refusal);

    const now = Date.now();
    const moreXp = xp - (other?.xp ?? 0);
    if (skill) await ctx.db.patch(skill._id, { xp: skill.xp + moreXp });
    else await ctx.db.insert("playerLifeSkills", { playerId: player._id, lifeSkillId, xp: moreXp });
    if (other) {
      // In another branch a bigger task may pay less energy. What the player has may be spent, so nothing is taken back.
      const moreEnergy = Math.max(0, energy - other.energy);
      await ctx.db.patch(player._id, { energy: player.energy + moreEnergy });
      await recordEnergy(ctx, player, { earned: moreEnergy });
      await ctx.db.patch(other._id, { taskId, xp, energy: other.energy + moreEnergy, swaps: [...(other.swaps ?? []), { at: now, xp: moreXp }] });
      return other._id;
    }
    const period = periodOf(day, rhythm, ROLLOVER);
    const entryId = await ctx.db.insert("activityLogs", { playerId: player._id, taskId, lifeSkillId, rhythm, day, period, xp, energy, loggedAt: now });
    await ctx.db.patch(player._id, { energy: player.energy + energy });
    await recordEnergy(ctx, player, { earned: energy });
    return entryId;
  },
});

/** Why this player cannot remove this entry, in plain words. Null when they can. */
function removeRefusal(player: Doc<"players">, log: Doc<"activityLogs"> | null): string | null {
  if (!log) return "That entry does not exist.";
  if (log.playerId !== player._id) return "Only the player who ticked a task can remove it.";
  return log.removedAt === undefined ? null : "You already removed this.";
}

/**
 * What goes when an entry is removed: the weekly and monthly ticks that no longer have enough days without it, and
 * `inAll`, the entry with the XP of those added. They are all of the same skill, so it reads as one entry.
 */
async function goesWith(ctx: QueryCtx, log: Doc<"activityLogs">) {
  const others = (await ticksAround(ctx, log.playerId, log.day)).filter((tick) => tick._id !== log._id);
  const lost = ticksLostWith(log, others, TASKS, ROLLOVER);
  return { lost, inAll: { ...log, xp: lost.reduce((xp, tick) => xp + tick.xp, log.xp) } };
}

/**
 * What removing an entry does besides taking back its XP and energy, for the player to read before they confirm
 * (docs/design/world.md sections 3.4 and 3.6). Null when they cannot remove it.
 */
export const removalEffects = query({
  args: { entryId: v.id("activityLogs") },
  handler: async (ctx, { entryId }) => {
    const player = await findPlayer(ctx);
    const log = await ctx.db.get(entryId);
    if (!player || !log || removeRefusal(player, log)) return null;
    const { lost, inAll } = await goesWith(ctx, log);
    const closure = await closureByRemoving(ctx, player, inAll);
    const locks = await creaturesLockedByRemoving(ctx, player, inAll);
    return {
      /** The weekly and monthly tasks that go with it, because their days no longer add up. Left out when there are none. */
      ...(lost.length ? { alsoRemoves: lost.map((tick) => ({ task: findTask(tick.taskId)!.label, xp: tick.xp })) } : {}),
      closes: closure && {
        region: closure.region.label,
        /** How long it stays closed, in milliseconds, from the moment the entry is removed. */
        forMs: REGION_CLOSURE_MS,
        movesTo: { region: findRegion(regionList(), closure.movesTo.region)!.label, map: closure.movesTo.map },
        /** True when a fight is going: they are moved once it ends. */
        afterFight: (await openFight(ctx, player._id)) !== null,
      },
      /** The creatures that lock, each with the total level that brings it back. */
      locks: locks.map((creature) => ({
        id: creature._id,
        name: creature.name,
        className: classOf(creature.genes)?.className ?? null,
        level: levelToUse(creature),
      })),
      /** The nests whose egg stops its timer. */
      stopsEggs: await eggsStoppedByRemoving(ctx, player, inAll),
    };
  },
});

/**
 * Removes the player's own entry, however old it is (docs/design/honesty.md section 3). It takes back all the XP and
 * energy the entry gave. The row stays, so the feed can show it was removed and a dispute cannot be hidden.
 * Weekly and monthly ticks that no longer have enough days without it are removed with it.
 * What a lost level switches off follows from the XP by itself. A player standing in a region that locks is moved out
 * and it stays closed to them for a day. Creatures from a region that locks leave the team.
 */
export const remove = mutation({
  args: { entryId: v.id("activityLogs") },
  handler: async (ctx, { entryId }) => {
    const player = await playerForChange(ctx);
    const log = await ctx.db.get(entryId);
    const refusal = removeRefusal(player, log);
    if (refusal || !log) throw new ConvexError(refusal ?? "");
    const { lost, inAll } = await goesWith(ctx, log);
    const closure = await closureByRemoving(ctx, player, inAll);

    const removedAt = Date.now();
    for (const tick of [log, ...lost]) {
      await ctx.db.patch(tick._id, { removedAt });
      await dropPhotos(ctx, tick);
    }
    const skill = await skillRow(ctx, player._id, log.lifeSkillId);
    if (!skill) throw new Error("There is no record of the XP this task gave.");
    await ctx.db.patch(skill._id, { xp: skill.xp - inAll.xp });
    await takeBackEnergy(ctx, player, log);
    if (closure) await closeRegion(ctx, player, closure.region.id);
    await leaveLockedRegion(ctx, player._id);
    await dropLockedFromTeam(ctx, player._id);
  },
});
