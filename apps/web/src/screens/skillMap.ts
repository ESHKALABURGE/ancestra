// Where everything stands on the skill map. Lines, jewels and levels all come from the tasks the server sends,
// so the map changes with the content and nothing here knows a skill by name.
import type { QuestItem, TaskItem, TaskListView } from "./tasksView";

export type Point = readonly [number, number];

/** Tasks that follow each other by level, drawn as one line. */
export interface SkillLine {
  name: string;
  tasks: TaskItem[];
}

const firstLevel = (tasks: readonly TaskItem[]) => Math.min(...tasks.map((task) => task.opensAtLevel ?? 1));
const lastLevel = (tasks: readonly TaskItem[]) => Math.max(...tasks.map((task) => task.opensAtLevel ?? 1));
const byLevel = (a: TaskItem, b: TaskItem) => (a.opensAtLevel ?? 1) - (b.opensAtLevel ?? 1);

/**
 * The lines of one skill. Every activity has its own, and a branch that only starts where another one ended goes on
 * the same line: a long run follows the easy runs, a race runs beside them.
 */
export function linesOf(tasks: readonly TaskItem[]): SkillLine[] {
  const activities = new Map<string, Map<string, TaskItem[]>>();
  for (const task of tasks) {
    if (task.rhythm !== "daily") continue;
    const branches = activities.get(task.activity) ?? new Map<string, TaskItem[]>();
    activities.set(task.activity, branches);
    branches.set(task.branch ?? "", [...(branches.get(task.branch ?? "") ?? []), task]);
  }
  return [...activities].flatMap(([activity, branches]) => {
    const lines: { names: string[]; tasks: TaskItem[] }[] = [];
    for (const [name, own] of branches) {
      const line = lines.find((one) => lastLevel(one.tasks) <= firstLevel(own));
      if (line) {
        line.names.push(name);
        line.tasks.push(...own);
      } else lines.push({ names: [name], tasks: [...own] });
    }
    return lines.map(({ names, tasks: all }) => ({
      name: lines.length === 1 || names.length > 2 || names.includes("") ? activity : names.join(", "),
      tasks: all.sort(byLevel),
    }));
  });
}

/** How an arm lies on its canvas. */
export interface Lay {
  hub: Point;
  goal: Point;
  /** How far apart the lines run at their widest. */
  gap: number;
  /** Where on the way the jewels for level 1 stand. */
  start: number;
  /** The least part of the way between two jewels on one line. */
  step: number;
  /** The last jewel before the goal stands no further along than this. */
  end: number;
}

export interface MapNode {
  task: TaskItem;
  line: string;
  level: number;
  open: boolean;
  at: Point;
}
export interface MapLine {
  name: string;
  /** The whole line from the skill to its goal. */
  path: string;
  /** The part that is lit: up to the last jewel that is open. */
  lit: string;
  nodes: MapNode[];
  /** Which side of the arm it bends to. */
  side: number;
}
export interface MapArm {
  lines: MapLine[];
  /** Jewels beyond the goal, for the levels after it. */
  beyond: MapNode[];
  nodes: MapNode[];
}

/** Where a skill without a goal ends. A goal stands at its own level, and what opens later lies beyond it. */
export const GOAL_LEVEL = 40;
const REACH = 0.88;
const BEYOND = 104;

const round = (value: number) => Math.round(value * 10) / 10;
const pathOf = (points: readonly Point[]) => `M${points.map(([x, y]) => `${round(x)} ${round(y)}`).join("L")}`;

/** One skill as an arm: every line leaves the skill, bends out and comes together with the others at the goal. */
export function armOf(tasks: readonly TaskItem[], { hub, goal, gap, start, step, end }: Lay, goalLevel = GOAL_LEVEL): MapArm {
  const [dx, dy] = [goal[0] - hub[0], goal[1] - hub[1]];
  const length = Math.hypot(dx, dy);
  const [nx, ny] = [-dy / length, dx / length];
  const point = (along: number, off: number): Point => {
    const bend = Math.sin(Math.PI * Math.min(1, Math.max(0, along))) ** 0.5 * off;
    return [hub[0] + dx * along + nx * bend, hub[1] + dy * along + ny * bend];
  };
  const curve = (off: number, to = 1) => pathOf(Array.from({ length: 41 }, (_, index) => point((to * index) / 40, off)));
  const all = linesOf(tasks);
  const late: { task: TaskItem; line: string; level: number }[] = [];
  const lines = all.map(({ name, tasks: own }, index): MapLine => {
    const off = (index - (all.length - 1) / 2) * gap;
    const spots: { task: TaskItem; level: number; along: number }[] = [];
    for (const task of own) {
      const level = task.opensAtLevel ?? 1;
      if (level > goalLevel) {
        late.push({ task, line: name, level });
        continue;
      }
      const wish = start + ((REACH - start) * (level - 1)) / Math.max(1, goalLevel - 1);
      spots.push({ task, level, along: Math.max(wish, (spots.at(-1)?.along ?? -1) + step) });
    }
    // Too many for the line: they move closer together, so the last one keeps clear of the goal.
    const last = spots.at(-1)?.along ?? 0;
    const along = (value: number) => (last > end ? start + ((value - start) * (end - start)) / (last - start) : value);
    const nodes = spots.map((spot): MapNode => ({ task: spot.task, line: name, level: spot.level, open: !spot.task.locked, at: point(along(spot.along), off) }));
    const reached = spots.filter(({ task }) => !task.locked).at(-1);
    return { name, path: curve(off), lit: reached ? curve(off, along(reached.along)) : "", nodes, side: Math.sign(off) };
  });
  const out = Math.atan2(dy, dx);
  const beyond = late
    .sort((a, b) => a.level - b.level)
    .map((one, index, { length: count }): MapNode => {
      const turn = out + (index - (count - 1) / 2) * 0.68;
      return { ...one, open: !one.task.locked, at: [goal[0] + Math.cos(turn) * BEYOND, goal[1] + Math.sin(turn) * BEYOND] };
    });
  return { lines, beyond, nodes: [...lines.flatMap((line) => line.nodes), ...beyond] };
}

/** Six places around the total level, in the order the server sends the skills. */
const PLACES: readonly { hub: Point; goal: Point }[] = [
  { hub: [-235, 0], goal: [-960, 0] },
  { hub: [-205, -205], goal: [-820, -520] },
  { hub: [205, -205], goal: [820, -520] },
  { hub: [205, 205], goal: [820, 520] },
  { hub: [235, 0], goal: [960, 0] },
  { hub: [-205, 205], goal: [-820, 520] },
];

/** Where the skills stand on the whole map. Up to six have fixed places, more of them go round in a ring. */
export function placesFor(count: number): readonly { hub: Point; goal: Point }[] {
  if (count <= PLACES.length) return PLACES.slice(0, count);
  return Array.from({ length: count }, (_, index) => {
    const turn = Math.PI + (index * 2 * Math.PI) / count;
    const [x, y] = [Math.cos(turn), Math.sin(turn)];
    return { hub: [x * 330, y * 290], goal: [x * 960, y * 560] };
  });
}

/** How far apart the lines run on the whole map: a skill with more lines has them closer together. */
export const gapFor = (lines: number): number => (lines <= 2 ? 160 : Math.min(115, 300 / (lines - 1)));

/** The one goal of a skill, when the server marks one. */
export const goalOf = (list: TaskListView, skillId: string): QuestItem | undefined =>
  (list.quests ?? []).find((quest: QuestItem) => quest.lifeSkillId === skillId && quest.goal);
