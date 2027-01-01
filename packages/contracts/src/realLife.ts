import { z } from "zod";

/**
 * "Skill" means two things in this game. In code they never share a name:
 * a LifeSkill is Running or Cooking; a CreatureSkill is a move in battle.
 */
export const LIFE_SKILL_IDS = ["running", "tennis", "golf", "survival", "cooking", "strength"] as const;
export const lifeSkillId = z.enum(LIFE_SKILL_IDS);
export type LifeSkillId = z.infer<typeof lifeSkillId>;

export const rhythm = z.enum(["daily", "weekly", "monthly"]);
export type Rhythm = z.infer<typeof rhythm>;

/** How often something in the activity log can be ticked. A quest is "once": it never opens again. */
export const logRhythm = z.enum([...rhythm.options, "once"]);
export type LogRhythm = z.infer<typeof logRhythm>;

/**
 * A tick-box task (D-05). It names its reward; the amounts live in the economy file (D-47).
 * Daily tasks of the same skill and activity share one tick a day: the biggest one counts and replaces a smaller one
 * (docs/design/economy.md section 3.1). That is why `activity` has to be spelled the same on all of them.
 */
export const taskSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  lifeSkillId,
  activity: z.string().min(1),
  /**
   * Daily tasks only. For an activity that splits into branches side by side: "Distance" and "Race", or "Full body" and
   * "One muscle group". Each branch has its own steps. They still share the one tick a day of the activity.
   */
  branch: z.string().min(1).optional(),
  /**
   * Daily tasks only: on how many days of a week the branch can count, for things the body or the wallet cannot do every
   * day, such as a race. Without a branch it is about the activity's tasks that have none. Every task of the same branch
   * says the same number. Left out: every day.
   */
  perWeek: z.number().int().min(1).max(6).optional(),
  label: z.string().min(1),
  /**
   * Daily tasks only: it is done bit by bit, such as 8 glasses of water. The player taps each one, and the task logs
   * itself with the last. `one` and `many` are the words for it: "glass" and "glasses". More than 8 do not fit in a row on a phone.
   */
  throughTheDay: z.object({ times: z.number().int().min(2).max(8), one: z.string().min(1), many: z.string().min(1) }).optional(),
  rhythm,
  /** The level in this life skill that opens the task. It never closes again. Left out: open from level 1. */
  opensAtLevel: z.number().int().min(1).max(99).optional(),
  /** Weekly and monthly tasks only: on how many days of that week or month a daily task of this skill has to be ticked. */
  days: z.number().int().min(1).max(28).optional(),
  /** Weekly and monthly tasks only: the ids of the daily tasks that make a day count. Left out: any daily task of this skill. */
  counts: z.array(z.string()).min(1).optional(),
});
export type Task = z.infer<typeof taskSchema>;

/** One file in content/skills/: a life skill and its tasks. */
export const lifeSkillFileSchema = z.object({ id: lifeSkillId, name: z.string().min(1), tasks: z.array(taskSchema).min(1) });
export type LifeSkillFile = z.infer<typeof lifeSkillFileSchema>;

/** A quest: a real-life first that can be ticked once ever (docs/design/economy.md section 3.8). It pays XP only (D-52). */
export const questSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  lifeSkillId,
  label: z.string().min(1),
  /** In plain words, for the player: the least that is enough, and what is fine as well. */
  whatCounts: z.string().min(1),
  /** The level in this life skill that opens the quest. */
  opensAtLevel: z.number().int().min(1).max(99),
  /** The one goal of the skill. It may open earlier than a quest that pays less. */
  goal: z.literal(true).optional(),
});
export type Quest = z.infer<typeof questSchema>;

/** One file in content/quests/: the quests of one life skill. */
export const questFileSchema = z.object({ id: lifeSkillId, quests: z.array(questSchema).min(1) });
export type QuestFile = z.infer<typeof questFileSchema>;

/** What one task pays. Only daily tasks pay energy (D-52). */
export const rewardSchema = z.object({ xp: z.number().int().min(0), energy: z.number().int().min(0) });
export type Reward = z.infer<typeof rewardSchema>;

/**
 * One tick, as saved. The reward is copied in, so changing the economy later never rewrites history
 * and removing the tick takes back exactly what it gave.
 */
export const activityLogSchema = z.object({
  playerId: z.string(),
  /** The id of a task or of a quest. The two never share one. */
  taskId: z.string(),
  lifeSkillId,
  rhythm: logRhythm,
  /** The player's own day the tick counts for, as YYYY-MM-DD (D-78). */
  day: z.iso.date(),
  /** Which day, week or month it fills, or "once" for a quest. A task or quest can be ticked once per period. */
  period: z.string(),
  ...rewardSchema.shape,
  loggedAt: z.number(),
  /**
   * Set when the player changed it to a bigger task of the same activity on the same day. It stays one tick, so `xp`
   * above is what it gives now. Each change keeps when it was made and the XP it added.
   */
  swaps: z.array(z.object({ at: z.number(), xp: z.number().int().positive() })).optional(),
  /** Set when the player removes their own tick. The row is kept. */
  removedAt: z.number().optional(),
  /**
   * The one photo its owner added as proof: which stored file it is, since when, and when it was taken if the file said
   * so. That last one comes from the browser and can be made up, so it is only shown and nothing is worked out with it.
   */
  photo: z.object({ storageId: z.string(), addedAt: z.number(), takenAt: z.number().optional() }).optional(),
  /** A second photo next to it. Either can be there without the other. */
  secondPhoto: z.object({ storageId: z.string(), addedAt: z.number(), takenAt: z.number().optional() }).optional(),
});
export type ActivityLog = z.infer<typeof activityLogSchema>;

/**
 * How far a player is with one task that is counted through the day. One row for each player and task, used again every
 * day: on another `day` than the player's own it counts as 0. The last one is never saved here, because it is the entry
 * in the activity log. So removing that entry leaves all but one.
 */
export const dayCountSchema = z.object({
  playerId: z.string(),
  taskId: z.string(),
  /** The player's own day it was counted on, as YYYY-MM-DD (D-78). */
  day: z.iso.date(),
  count: z.number().int().min(0),
});
export type DayCount = z.infer<typeof dayCountSchema>;

/**
 * One player's objection to another player's tick (D-11, docs/design/honesty.md). It is open until it is withdrawn.
 * The row is always kept. A tick removed while an objection was open still counts as disputed (D-12), and what
 * makes it so is an objection here with no `withdrawnAt`.
 */
export const objectionSchema = z.object({
  /** The tick it is about: the id of its row in the activity log. */
  logId: z.string(),
  objectorId: z.string(),
  reason: z.string().min(1),
  objectedAt: z.number(),
  /** What the player who ticked it answered. One answer to each objection. */
  reply: z.object({ text: z.string().min(1), repliedAt: z.number() }).optional(),
  /** Set when the objector takes it back. */
  withdrawnAt: z.number().optional(),
});
export type Objection = z.infer<typeof objectionSchema>;
