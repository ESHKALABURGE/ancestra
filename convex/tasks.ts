import { ConvexError, v } from "convex/values";
import { LIFE_SKILL_IDS } from "../packages/contracts/src/index.ts";
import { levelFromXp } from "../packages/game-rules/src/levels.ts";
import { periodOf } from "../packages/game-rules/src/period.ts";
import { dayToTick } from "../packages/game-rules/src/ticking.ts";
import { findRegion } from "../packages/game-rules/src/worldMap.ts";
import type { Doc, Id } from "./_generated/dataModel";
import { mutation, query, type QueryCtx } from "./_generated/server";
import { classOf, eggsStoppedByRemoving } from "./breeding";
import { creaturesLockedByRemoving, dropLockedFromTeam, levelToUse } from "./creatureLock";
import { recordEnergy, takeBackEnergy } from "./energy";
import { openFight } from "./fightEnd";
import { closeRegion, closureByRemoving, leaveLockedRegion } from "./lockedRegion";
import { asOfToday, findPlayer, playerForChange } from "./session";
import { REGION_CLOSURE_MS, SAME_DAY_ONLY } from "./settings";
import { rewardFor, ROLLOVER, TASKS } from "./standIns";
import { regionList } from "./theWorld";

/** The tick that already fills this period, if there is one. */
async function tickFor(ctx: QueryCtx, playerId: Id<"players">, taskId: string, period: string) {
  const logs = await ctx.db
    .query("activityLogs")
    .withIndex("by_player_task_period", (q) => q.eq("playerId", playerId).eq("taskId", taskId).eq("period", period))
    .collect();
  return logs.find((log) => log.removedAt === undefined);
}

/** The signed-in player's XP in each life skill, and every task with whether it is done. */
export const list = query({
  args: {},
  handler: async (ctx) => {
    const saved = await findPlayer(ctx);
    if (!saved) return null;
    const player = asOfToday(saved, Date.now());
    const xpRows = await ctx.db
      .query("playerLifeSkills")
      .withIndex("by_player_skill", (q) => q.eq("playerId", player._id))
      .collect();
    return {
      lifeSkills: LIFE_SKILL_IDS.map((id) => {
        const xp = xpRows.find((row) => row.lifeSkillId === id)?.xp ?? 0;
        return { id, xp, ...levelFromXp(xp) };
      }),
      tasks: await Promise.all(
        TASKS.map(async (task) => ({
          ...task,
          ...rewardFor(task),
          done: (await tickFor(ctx, player._id, task.id, periodOf(player.day, task.rhythm, ROLLOVER))) !== undefined,
        })),
      ),
    };
  },
});

/** Ticks a task. The browser only says which one; what it pays is decided here. */
export const tick = mutation({
  args: { taskId: v.string(), day: v.optional(v.string()) },
  handler: async (ctx, args) => {
    const player = await playerForChange(ctx);
    const task = TASKS.find((t) => t.id === args.taskId);
    if (!task) throw new ConvexError("That task does not exist.");
    const day = dayToTick(player.day, args.day, SAME_DAY_ONLY);
    if (!day) throw new ConvexError("A task can only be ticked on the day you did it.");
    const period = periodOf(day, task.rhythm, ROLLOVER);
    if (await tickFor(ctx, player._id, task.id, period)) {
      throw new ConvexError("You already ticked this. It opens again after it resets.");
    }

    const { xp, energy } = rewardFor(task);
    const { lifeSkillId, rhythm } = task;
    await ctx.db.insert("activityLogs", {
      playerId: player._id,
      taskId: task.id,
      lifeSkillId,
      rhythm,
      day,
      period,
      xp,
      energy,
      loggedAt: Date.now(),
    });
    const skill = await ctx.db
      .query("playerLifeSkills")
      .withIndex("by_player_skill", (q) => q.eq("playerId", player._id).eq("lifeSkillId", lifeSkillId))
      .unique();
    if (skill) await ctx.db.patch(skill._id, { xp: skill.xp + xp });
    else await ctx.db.insert("playerLifeSkills", { playerId: player._id, lifeSkillId, xp });
    await ctx.db.patch(player._id, { energy: player.energy + energy });
    await recordEnergy(ctx, player, { earned: energy });
  },
});

/** Why this player cannot remove this entry, in plain words. Null when they can. */
function removeRefusal(player: Doc<"players">, log: Doc<"activityLogs"> | null): string | null {
  if (!log) return "That entry does not exist.";
  if (log.playerId !== player._id) return "Only the player who ticked a task can remove it.";
  return log.removedAt === undefined ? null : "You already removed this.";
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
    const closure = await closureByRemoving(ctx, player, log);
    const locks = await creaturesLockedByRemoving(ctx, player, log);
    return {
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
      stopsEggs: await eggsStoppedByRemoving(ctx, player, log),
    };
  },
});

/**
 * Removes the player's own entry, however old it is (docs/design/honesty.md section 3). It takes back all the XP and
 * energy the entry gave. The row stays, so the feed can show it was removed and a dispute cannot be hidden.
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
    const closure = await closureByRemoving(ctx, player, log);

    await ctx.db.patch(log._id, { removedAt: Date.now() });
    const skill = await ctx.db
      .query("playerLifeSkills")
      .withIndex("by_player_skill", (q) => q.eq("playerId", player._id).eq("lifeSkillId", log.lifeSkillId))
      .unique();
    if (!skill) throw new Error("There is no record of the XP this task gave.");
    await ctx.db.patch(skill._id, { xp: skill.xp - log.xp });
    await takeBackEnergy(ctx, player, log);
    if (closure) await closeRegion(ctx, player, closure.region.id);
    await leaveLockedRegion(ctx, player._id);
    await dropLockedFromTeam(ctx, player._id);
  },
});
