import type { ActivityLog, LogRhythm } from "../../contracts/src/index.ts";
import { periodOf, type RolloverSettings } from "./period.ts";

// Quests that the log can answer by itself, so nobody has to say "I did that" (docs/design/economy.md section 3.8).
// Every other quest asks something the log does not know, such as whether a route was new.

export interface QuestFromLogs {
  /** Inside which stretch of time the days have to fall. "once" is the whole season. */
  within: LogRhythm;
  /** On how many different days. */
  days: number;
  /** A day counts when one task of each of these lists is ticked on it. */
  each: readonly (readonly string[])[];
}

export const QUESTS_FROM_LOGS: Readonly<Record<string, QuestFromLogs>> = {
  "running-goal-half-marathon": { within: "once", days: 1, each: [["running-half-marathon", "running-marathon", "running-race-21km"]] },
  "golf-goal-break-90": { within: "monthly", days: 3, each: [["golf-broke-90", "golf-broke-85", "golf-broke-80"]] },
  "survival-goal-all-four": { within: "weekly", days: 5, each: [["survival-sleep-8"], ["survival-water-8"], ["survival-steps-10000"], ["survival-healthy-day"]] },
  "strength-goal-12-workouts": { within: "monthly", days: 12, each: [["strength-full", "strength-split", "strength-muscle"]] },
};

type Tick = Pick<ActivityLog, "taskId" | "day">;

/** The days that count, for each week, month or season they fall in, named as in `periodOf`. */
export function questDays({ within, each }: QuestFromLogs, ticks: readonly Tick[], rollover: RolloverSettings): Map<string, number> {
  const tickedOn = new Map<string, Set<string>>();
  for (const { day, taskId } of ticks) tickedOn.set(day, (tickedOn.get(day) ?? new Set()).add(taskId));
  const found = new Map<string, number>();
  for (const [day, tasks] of tickedOn) {
    if (!each.every((list) => list.some((id) => tasks.has(id)))) continue;
    const period = periodOf(day, within, rollover);
    found.set(period, (found.get(period) ?? 0) + 1);
  }
  return found;
}

/** Whether one week, month or season has enough days. */
export const questIsMet = (quest: QuestFromLogs, ticks: readonly Tick[], rollover: RolloverSettings): boolean =>
  Math.max(0, ...questDays(quest, ticks, rollover).values()) >= quest.days;

/** Whether an entry came by itself, because the days before it added up. It also goes by itself, with one of its days. */
export const cameByItself = ({ rhythm, taskId }: Pick<ActivityLog, "rhythm" | "taskId">): boolean =>
  rhythm === "weekly" || rhythm === "monthly" || Object.hasOwn(QUESTS_FROM_LOGS, taskId);
