// How the Tasks screen puts the server's list in order. What may be ticked, and why not, always comes from the server.
import type { FunctionReturnType } from "convex/server";
import type { api } from "../../../../convex/_generated/api";
import { fullAfter, type Tap } from "../../../../packages/game-rules/src/throughTheDay.ts";

export type TaskListView = NonNullable<FunctionReturnType<typeof api.tasks.list>>;
/** A task as the server sends it. */
export type TaskItem = TaskListView["tasks"][number];
/** A quest as the server sends it. `goal` marks the one goal of the skill. */
export type QuestItem = NonNullable<TaskListView["quests"]>[number];
export type SkillItem = TaskListView["lifeSkills"][number];

/** Anything of a skill that is logged: a task of today, a quest, or a weekly or monthly goal, which logs itself. */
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

/** "1 of 2 this week" for a task that cannot count every day, or null. */
export const weekWords = ({ perWeek, usedThisWeek = 0 }: Pick<TaskItem, "perWeek" | "usedThisWeek">): string | null =>
  perWeek === undefined ? null : `${Math.min(usedThisWeek, perWeek)} of ${perWeek} this week`;

/** The branches of an activity, in the server's order. Tasks without one stand together under the activity's own name. */
export function branchesOf({ name, tasks }: Activity): Activity[] {
  const branches: Activity[] = [];
  for (const task of tasks) {
    const branch = branches.find((one) => one.name === (task.branch ?? name));
    if (branch) branch.tasks.push(task);
    else branches.push({ name: task.branch ?? name, tasks: [task] });
  }
  return branches;
}

/** The branch to show before the player picks one: that of what was done today, or else the first. */
export const firstBranch = (branches: readonly Activity[]): string =>
  (branches.find(({ tasks }) => tasks.some((task) => task.done)) ?? branches[0])?.name ?? "";

export interface SkillView {
  skill: SkillItem;
  today: Activity[];
  /** What is tapped through the day, such as glasses of water, and has no other task beside it in its activity. */
  counted: TaskItem[];
  /** The one goal of the skill. It shows from the start, so the player knows what the skill leads to. */
  goal: QuestItem | undefined;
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
  const all: readonly QuestItem[] = (list.quests ?? []).filter((quest) => quest.lifeSkillId === skill.id);
  const goal = all.find((quest) => quest.goal);
  const quests = all.filter((quest) => quest !== goal);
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
    counted: today.flatMap((activity) => (activity.tasks.length === 1 ? activity.tasks : [])).filter((task) => task.throughTheDay),
    goal,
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

/** Something that was just logged, with the entry it became. */
export interface Logged {
  item: Loggable;
  entryId: FunctionReturnType<typeof api.tasks.tick>;
}

/** Logs the picks one after the other: each is its own entry. If the server refuses one, that one and the rest stay picked. */
export async function logPicks(
  picks: readonly Loggable[],
  tick: (args: { taskId: string }) => Promise<Logged["entryId"]>,
  onLogged: (logged: Logged) => void,
): Promise<void> {
  for (const item of picks) onLogged({ item, entryId: await tick({ taskId: item.id }) });
}

/** What nobody has to log: weekly and monthly goals, and the quests the server reads from the log. */
const goalsOf = (list: TaskListView): Loggable[] => [...list.tasks, ...(list.quests ?? [])].filter((one) => one.days !== undefined);

/** The goals that finished by themselves between two lists. */
export function finishedSince(before: TaskListView, now: TaskListView): Loggable[] {
  const done = new Set(goalsOf(before).filter((goal) => goal.done).map(({ id }) => id));
  return goalsOf(now).filter((goal) => goal.done && !done.has(goal.id));
}

/** Goals whose days are all there and that are not finished yet. */
export const readyGoals = (list: TaskListView): Loggable[] => goalsOf(list).filter((goal) => !goal.done && !goal.locked && goal.whyNot === undefined);

/** The list as it is after a tap on one glass, shown until the server has answered. Whether it is logged only the server says. */
export const afterTap = (list: TaskListView, { taskId, ...tap }: Tap & { taskId: string }): TaskListView => ({
  ...list,
  tasks: list.tasks.map((task) =>
    task.id === taskId && task.throughTheDay ? { ...task, full: fullAfter(task.full ?? 0, tap, task.throughTheDay.times) ?? task.full } : task,
  ),
});
