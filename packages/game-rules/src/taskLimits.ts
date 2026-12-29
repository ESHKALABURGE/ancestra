import type { ActivityLog, Quest, Reward, Task } from "../../contracts/src/index.ts";
import { periodOf, type RolloverSettings } from "./period.ts";

// What may be ticked (docs/design/economy.md section 3): a task opens at a level, one tick counts for each activity a
// day and the biggest one wins, some branches count only on so many days a week, and weekly and monthly tasks count days.

type Tick = Pick<ActivityLog, "taskId" | "lifeSkillId" | "rhythm" | "day" | "period" | "xp">;
type PaidTask = Task & Reward;

export const levelToOpen = (task: Task) => task.opensAtLevel ?? 1;

/** Whether a tick makes its day count for a weekly or monthly task. */
const countsFor = ({ lifeSkillId, counts }: Task, tick: Tick) =>
  tick.rhythm === "daily" && tick.lifeSkillId === lifeSkillId && (!counts || counts.includes(tick.taskId));

/** On how many days of a period something is ticked that counts for a weekly or monthly task. */
function daysPractised(ticks: readonly Tick[], goal: Task, period: string, rollover: RolloverSettings): number {
  const { rhythm } = goal;
  const daily = ticks.filter((tick) => countsFor(goal, tick));
  return new Set(daily.map((tick) => tick.day).filter((day) => periodOf(day, rhythm, rollover) === period)).size;
}

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

/** Why a branch is used up for this week, and when it opens again. */
const usedUp = ({ activity, branch, perWeek }: Task, { weekStartsOn }: RolloverSettings) =>
  `"${branch ?? activity}" counts on ${perWeek} ${perWeek === 1 ? "day" : "days"} a week, and this week is full. It opens again on ${WEEKDAYS[weekStartsOn]}.`;

export const OPENED_TODAY = "This opened today. You can log it from tomorrow.";
const opensLater = (skillName: string, opensAt: number, level: number) => `This opens at ${skillName} level ${opensAt}. You are at level ${level}.`;

export interface TaskState<T extends Tick> {
  /** The tick of this very task that already fills the day, week or month. */
  done: T | undefined;
  /** The tick of another task of the same activity that day. A bigger task takes its place. */
  other: T | undefined;
  /** For weekly and monthly tasks: how many days count so far. */
  daysDone: number | undefined;
  /** For a task with `perWeek`: on how many days of this week its branch counts already, this day included. */
  usedThisWeek: number | undefined;
  /** Why it cannot be ticked, in plain words. Null when it can. */
  refusal: string | null;
}

export interface TaskLimits<T extends Tick> {
  /** The player's ticks that were not removed, at least those of this day, its week and its month. */
  ticks: readonly T[];
  /** The player's own day. */
  day: string;
  /** The player's level in this task's life skill, and what that skill is called. */
  level: number;
  /** The level they had when the day began: a task that opens today can be ticked from tomorrow. Left out, the same as `level`. */
  morningLevel?: number;
  skillName: string;
  /** Every task there is. */
  tasks: readonly PaidTask[];
  rollover: RolloverSettings;
}

/** How one task stands on a day. The list on the screen and the tick itself both ask here, so they always agree. */
export function taskState<T extends Tick>(task: PaidTask, { ticks, day, level, morningLevel = level, skillName, tasks, rollover }: TaskLimits<T>): TaskState<T> {
  const period = periodOf(day, task.rhythm, rollover);
  const inPeriod = ticks.filter((tick) => tick.rhythm === task.rhythm && tick.period === period);
  const taskOf = (tick: Tick) => tasks.find((one) => one.id === tick.taskId);
  const sameActivity = (tick: Tick) => tick.lifeSkillId === task.lifeSkillId && taskOf(tick)?.activity === task.activity;

  const done = inPeriod.find((tick) => tick.taskId === task.id);
  const other = done || task.rhythm !== "daily" ? undefined : inPeriod.find(sameActivity);
  const daysDone = task.days === undefined ? undefined : daysPractised(ticks, task, period, rollover);

  // The ticks of this branch in this week. The one of this day is left out of the limit: changing it uses no second day.
  const week = periodOf(day, "weekly", rollover);
  const branchTicks =
    task.perWeek === undefined
      ? []
      : ticks.filter((tick) => {
          if (tick.rhythm !== "daily" || !sameActivity(tick) || periodOf(tick.day, "weekly", rollover) !== week) return false;
          return taskOf(tick)!.branch === task.branch;
        });
  const usedThisWeek = task.perWeek === undefined ? undefined : branchTicks.length;
  const weekIsFull = task.perWeek !== undefined && branchTicks.filter((tick) => tick.day !== day).length >= task.perWeek;

  let refusal: string | null = null;
  if (done) refusal = "You already ticked this. It opens again after it resets.";
  else if (level < levelToOpen(task)) refusal = opensLater(skillName, levelToOpen(task), level);
  else if (task.days === undefined && morningLevel < levelToOpen(task)) refusal = OPENED_TODAY;
  else if (other && other.xp >= task.xp) refusal = `You already ticked "${taskOf(other)!.label}" that day. Only the biggest one counts.`;
  else if (weekIsFull) refusal = usedUp(task, rollover);
  else if (daysDone !== undefined && daysDone < task.days!) refusal = `This needs ${task.days} days. You have ${daysDone} so far.`;
  return { done, other, daysDone, usedThisWeek, refusal };
}

/** Why a player at this level cannot finish a quest, in plain words. Null when they can. */
export function questRefusal({ opensAtLevel }: Quest, { done, level, skillName }: { done: boolean; level: number; skillName: string }): string | null {
  if (done) return "You already finished this quest. It can only be done once.";
  return level < opensAtLevel ? opensLater(skillName, opensAtLevel, level) : null;
}

/**
 * The weekly and monthly ticks that no longer have enough days once this tick is gone. They go with it. One that this tick
 * did not count for stays, also when a day of it was changed into another task since it was ticked.
 */
export function ticksLostWith<T extends Tick>(
  gone: T,
  /** The player's other ticks that were not removed, at least those of its week and month. */
  others: readonly T[],
  tasks: readonly Task[],
  rollover: RolloverSettings,
): T[] {
  if (gone.rhythm !== "daily") return [];
  return others.filter((tick) => {
    if (tick.lifeSkillId !== gone.lifeSkillId || tick.period !== periodOf(gone.day, tick.rhythm, rollover)) return false;
    const goal = tasks.find((task) => task.id === tick.taskId);
    if (goal?.days === undefined || !countsFor(goal, gone)) return false;
    const left = daysPractised(others, goal, tick.period, rollover);
    return left < goal.days && left < daysPractised([...others, gone], goal, tick.period, rollover);
  });
}
