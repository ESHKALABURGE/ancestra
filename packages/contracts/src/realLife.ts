import { z } from "zod";

/**
 * "Skill" means two things in this game. In code they never share a name:
 * a LifeSkill is Running or Cooking; a CreatureSkill is a move in battle.
 */
export const LIFE_SKILL_IDS = ["running", "tennis", "golf", "survival", "cooking"] as const;
export const lifeSkillId = z.enum(LIFE_SKILL_IDS);
export type LifeSkillId = z.infer<typeof lifeSkillId>;

export const rhythm = z.enum(["daily", "weekly", "monthly"]);
export type Rhythm = z.infer<typeof rhythm>;

/** A tick-box task (D-05). It names its reward; the amounts live in the economy file (D-47). */
export const taskSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  lifeSkillId,
  activity: z.string().min(1),
  label: z.string().min(1),
  rhythm,
});
export type Task = z.infer<typeof taskSchema>;

/** One file in content/skills/: a life skill and its tasks. */
export const lifeSkillFileSchema = z.object({ id: lifeSkillId, name: z.string().min(1), tasks: z.array(taskSchema).min(1) });
export type LifeSkillFile = z.infer<typeof lifeSkillFileSchema>;

/** What one task pays. Only daily tasks pay energy (D-52). */
export const rewardSchema = z.object({ xp: z.number().int().min(0), energy: z.number().int().min(0) });
export type Reward = z.infer<typeof rewardSchema>;

/**
 * One tick, as saved. The reward is copied in, so changing the economy later never rewrites history
 * and removing the tick takes back exactly what it gave.
 */
export const activityLogSchema = z.object({
  playerId: z.string(),
  taskId: z.string(),
  lifeSkillId,
  rhythm,
  /** The player's own day the tick counts for, as YYYY-MM-DD (D-78). */
  day: z.string(),
  /** Which day, week or month it fills. A task can be ticked once per period. */
  period: z.string(),
  xp: z.number(),
  energy: z.number(),
  loggedAt: z.number(),
  /** Set when the player removes their own tick. The row is kept. */
  removedAt: z.number().optional(),
});
export type ActivityLog = z.infer<typeof activityLogSchema>;
