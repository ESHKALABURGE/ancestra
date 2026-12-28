// How the Tasks screen puts the server's list in order. What may be ticked, and why not, always comes from the server.
import type { FunctionReturnType } from "convex/server";
import type { api } from "../../../../convex/_generated/api";

export type TaskListView = NonNullable<FunctionReturnType<typeof api.tasks.list>>;
export type TaskItem = TaskListView["tasks"][number];
export type QuestItem = NonNullable<TaskListView["quests"]>[number];
export type SkillItem = TaskListView["lifeSkills"][number];

/** Anything of a skill that can be logged: a task of today, a weekly or monthly goal, or a quest. */
export type Loggable = TaskItem | QuestItem;

const isTask = (item: Loggable): item is TaskItem => "rhythm" in item;

/** Of the things with the same key only one counts: one task for each activity a day. A goal or a quest is on its own. */
export const pickKey = (item: Loggable): string =>
  isTask(item) && item.rhythm === "daily" ? `${item.lifeSkillId}/${item.activity}` : item.id;

export interface Activity {
  name: string;
  /** The tasks the player's level opened, smallest first. */
  tasks: TaskItem[];
}

export interface SkillView {
  skill: SkillItem;
  today: Activity[];
  /** Quests the player can finish now. Each pays once ever, so a finished one is gone. */
  quests: QuestItem[];
  goals: TaskItem[];
  /** What the skill opens later, the nearest level first. */
  later: Loggable[];
  /** What is ticked today. */
  done: TaskItem[];
  energy: number;
  /** The most energy the skill can still bring in a day at this level: the best task of every activity. */
  maxEnergy: number;
}

const byLevel = (a: Loggable, b: Loggable) => (a.opensAtLevel ?? 1) - (b.opensAtLevel ?? 1);

/** Everything the screen shows of one skill. */
export function skillView(list: TaskListView, skill: SkillItem): SkillView {
  const tasks = list.tasks.filter((task) => task.lifeSkillId === skill.id);
  const quests = (list.quests ?? []).filter((quest) => quest.lifeSkillId === skill.id);
  const daily = tasks.filter((task) => task.rhythm === "daily");
  const today: Activity[] = [];
  for (const task of daily.filter((one) => !one.locked)) {
    const activity = today.find((one) => one.name === task.activity);
    if (activity) activity.tasks.push(task);
    else today.push({ name: task.activity, tasks: [task] });
  }
  const done = daily.filter((task) => task.done);
  return {
    skill,
    today,
    quests: quests.filter((quest) => !quest.locked && !quest.done),
    goals: tasks.filter((task) => task.rhythm !== "daily" && !task.locked),
    later: [...tasks, ...quests].filter((one) => one.locked).sort(byLevel),
    done,
    energy: done.reduce((sum, task) => sum + task.energy, 0),
    maxEnergy: today.reduce((sum, { tasks: all }) => sum + Math.max(...all.map((task) => task.energy)), 0),
  };
}

/** The picks after pressing one thing: pressing it again lets go of it, and it takes the place of another of its activity. */
export function picksAfterPress(picks: readonly Loggable[], item: Loggable): Loggable[] {
  const others = picks.filter((one) => pickKey(one) !== pickKey(item));
  return picks.some((one) => one.id === item.id) ? others : [...others, item];
}

/** What logging the picks adds in XP: a task that takes the place of a smaller one only adds the difference. */
export function xpOf(picks: readonly Loggable[], tasks: readonly TaskItem[]): number {
  return picks.reduce((sum, item) => {
    const smaller = isTask(item) && item.tickedInstead ? tasks.find((task) => task.id === item.tickedInstead) : undefined;
    return sum + item.xp - (smaller?.xp ?? 0);
  }, 0);
}

export const replaces = (item: Loggable): boolean => isTask(item) && item.tickedInstead !== undefined;

/** Logs the picks one after the other: each is its own entry. If the server refuses one, that one and the rest stay picked. */
export async function logPicks(
  picks: readonly Loggable[],
  tick: (args: { taskId: string }) => Promise<unknown>,
  onLogged: (item: Loggable) => void,
): Promise<void> {
  for (const item of picks) {
    await tick({ taskId: item.id });
    onLogged(item);
  }
}
