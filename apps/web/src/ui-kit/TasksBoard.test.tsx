import { isValidElement, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test, vi } from "vitest";
import {
  Card,
  PIXEL_GLYPHS,
  TASK_TABS,
  TasksBoard,
  TasksHome,
  groupBySkill,
  rhythmProgress,
  tasksForRhythm,
  tickLabel,
  type SkillLevelView,
  type TaskView,
  type TasksBoardProps,
  type TasksBoardView,
} from "./index";
import { kitCss } from "./styles";

const html = (el: ReactElement) => renderToStaticMarkup(el);

/**
 * Walk an element tree and collect every element. Plain function components are expanded;
 * Card uses a hook, so only its children are walked.
 */
function collect(node: unknown, out: ReactElement[] = []): ReactElement[] {
  if (Array.isArray(node)) {
    for (const child of node) collect(child, out);
  } else if (isValidElement(node)) {
    out.push(node);
    const props = node.props as { children?: unknown };
    if (typeof node.type === "function" && node.type !== Card) {
      collect((node.type as (p: unknown) => unknown)(node.props), out);
    } else {
      collect(props.children, out);
    }
  }
  return out;
}
const byClass = (tree: unknown, cls: string) =>
  collect(tree).filter((el) => (el.props as { className?: string }).className?.split(" ").includes(cls));
type Clickable = { onClick?: () => void; disabled?: boolean; "aria-label"?: string };

const running: SkillLevelView = { id: "running", name: "Running", level: 12, xpIntoLevel: 1234, xpForNextLevel: 5000 };
const golf: SkillLevelView = { id: "golf", name: "Golf", level: 99, xpIntoLevel: 0, xpForNextLevel: null };
const cooking: SkillLevelView = { id: "cooking", name: "Cooking", level: 3, xpIntoLevel: 10, xpForNextLevel: 60 };

const task = (over: Partial<TaskView> & Pick<TaskView, "id">): TaskView => ({
  lifeSkillId: "running",
  label: `Task ${over.id}`,
  rhythm: "daily",
  xp: 50,
  energy: 20,
  done: false,
  ...over,
});

const tasks: TaskView[] = [
  task({ id: "run-5k", label: "Run 5k" }),
  task({ id: "golf-range", lifeSkillId: "golf", label: "Hit a bucket of balls", done: true }),
  task({ id: "run-long", label: "Long run", rhythm: "weekly", xp: 100, energy: 0 }),
  task({ id: "run-race", label: "Enter a race", rhythm: "monthly", xp: 200, energy: 0, done: true }),
];

const view: TasksBoardView = {
  today: { energyEarned: 40, energyLeft: 15, resetInMs: 4 * 3_600_000 + 5 * 60_000, totalLevel: 114 },
  skills: [running, golf, cooking],
  tasks,
};

const board = (over: Partial<TasksBoardProps> = {}) => html(<TasksBoard view={view} tab="daily" {...over} />);

describe("helpers", () => {
  test("tasksForRhythm keeps the server's order", () => {
    expect(tasksForRhythm(tasks, "daily").map((t) => t.id)).toEqual(["run-5k", "golf-range"]);
    expect(tasksForRhythm(tasks, "weekly").map((t) => t.id)).toEqual(["run-long"]);
  });

  test("rhythmProgress counts ticked tasks of one rhythm only", () => {
    expect(rhythmProgress(tasks, "daily")).toEqual({ done: 1, total: 2 });
    expect(rhythmProgress(tasks, "monthly")).toEqual({ done: 1, total: 1 });
    expect(rhythmProgress([], "weekly")).toEqual({ done: 0, total: 0 });
  });

  test("tickLabel names the task and its state", () => {
    expect(tickLabel(tasks[0])).toBe("Tick Run 5k");
    expect(tickLabel(tasks[0], true)).toBe("Run 5k, sending");
    expect(tickLabel(tasks[1], true)).toBe("Hit a bucket of balls, done");
  });

  test("groupBySkill follows skill order and leaves out skills with nothing to tick", () => {
    const groups = groupBySkill([golf, cooking, running], tasksForRhythm(tasks, "daily"));
    expect(groups.map((g) => g.key)).toEqual(["golf", "running"]);
  });

  test("groupBySkill never hides a task whose skill is missing", () => {
    const stray = task({ id: "stray", lifeSkillId: "reading" });
    const groups = groupBySkill([running], [tasks[0], stray]);
    expect(groups.map((g) => g.key)).toEqual(["running", "other"]);
    expect(groups[1].skill).toBeNull();
    expect(groups[1].tasks).toEqual([stray]);
  });

  test("tabs are Daily, Weekly, Monthly, Quests", () => {
    expect(TASK_TABS.map((t) => t.label)).toEqual(["Daily", "Weekly", "Monthly", "Quests"]);
  });
});

describe("TasksBoard: Today strip", () => {
  test("shows the server's energy, reset countdown and total level", () => {
    const out = board();
    expect(out).toContain(">Today</h2>");
    expect(out).toContain('<dt class="anc-tasks__tile-label">Energy earned today</dt><dd class="anc-tasks__tile-value">40</dd>');
    expect(out).toContain('<dt class="anc-tasks__tile-label">Energy left</dt><dd class="anc-tasks__tile-value">15</dd>');
    expect(out).toContain('<dt class="anc-tasks__tile-label">Resets in</dt><dd class="anc-tasks__tile-value">4h 05m</dd>');
    expect(out).toContain('<dt class="anc-tasks__tile-label">Total level</dt><dd class="anc-tasks__tile-value">114</dd>');
  });

  test("missing values show a dash, never a made-up number", () => {
    const out = board({ view: { ...view, today: undefined } });
    expect(out.match(/<dd class="anc-tasks__tile-value">—<\/dd>/g)).toHaveLength(4);
  });

  test("owed energy below zero shows as negative", () => {
    expect(board({ view: { ...view, today: { energyLeft: -12 } } })).toContain('<dd class="anc-tasks__tile-value">-12</dd>');
  });
});

describe("TasksBoard: daily tab", () => {
  test("groups tasks under each skill with its level and XP bar", () => {
    const out = board();
    expect(out).toContain('<h3 class="anc-tasks__skill-name">Running</h3>');
    expect(out).toContain('<h3 class="anc-tasks__skill-name">Golf</h3>');
    expect(out).not.toContain(">Cooking</h3>");
    expect(out.indexOf(">Running</h3>")).toBeLessThan(out.indexOf(">Golf</h3>"));
    expect(out).toContain('<span class="anc-sr-only">Level 12</span>');
    expect(out).toContain("1,234 / 5,000 XP");
    expect(out).toContain('aria-label="Running level progress"');
    expect(out).toContain("Max level reached");
    expect(out).not.toContain("Long run");
  });

  test("an open task is a tappable tick button with its rewards", () => {
    const out = board({ onTick: () => {} });
    expect(out).toMatch(/<li class="anc-task"><button type="button" class="anc-task__tick" aria-label="Tick Run 5k">/);
    expect(out).toContain('<span class="anc-task__label">Run 5k</span>');
    expect(out).toContain("+50 XP");
    expect(out).toContain("+20 Energy");
  });

  test("a ticked task shows the pixel check and cannot be ticked again", () => {
    const out = board({ onTick: () => {} });
    expect(out).toMatch(
      /<li class="anc-task anc-task--done"><button type="button" class="anc-task__tick" disabled="" aria-label="Hit a bucket of balls, done">/,
    );
    expect(out.match(/<svg class="anc-icon"/g)).toHaveLength(1);
    expect(out).toContain('shape-rendering="crispEdges"');
  });

  test("a tick waiting on the server is busy and disabled", () => {
    const out = board({ onTick: () => {}, pendingTaskIds: ["run-5k"] });
    expect(out).toContain("anc-task--sending");
    expect(out).toMatch(/disabled="" aria-label="Run 5k, sending" aria-busy="true"/);
  });

  test("without onTick nothing is tappable", () => {
    expect(board()).toMatch(/disabled="" aria-label="Tick Run 5k"/);
  });

  test("zero-energy tasks show no energy badge", () => {
    const out = board({ tab: "weekly" });
    expect(out).toContain("+100 XP");
    expect(out).not.toContain("Energy</span>");
  });
});

describe("TasksBoard: tabs", () => {
  test("the open tab is pressed and shows each rhythm's progress", () => {
    const out = board({ tab: "weekly" });
    expect(out.match(/aria-pressed="true"/g)).toHaveLength(1);
    expect(out).toMatch(/aria-pressed="true" aria-controls="anc-tasks-panel"><span>Weekly<\/span>/);
    expect(out).toContain('<span class="anc-sr-only">, </span>1/2<span class="anc-sr-only"> done</span>');
    expect(out).toContain('<section id="anc-tasks-panel" class="anc-tasks__panel" aria-label="Weekly tasks">');
    expect(out).toContain("Weekly tasks reopen once a week.");
    expect(out).toContain("Long run");
    expect(out).not.toContain("Run 5k");
  });

  test("a rhythm with no tasks says so", () => {
    const out = board({ view: { ...view, tasks: tasksForRhythm(tasks, "daily") }, tab: "monthly" });
    expect(out).toContain("No monthly tasks yet.");
    expect(out).not.toContain('class="anc-tasks__skills"');
  });

  test("Quests shows a note until quests exist, or the content it is given", () => {
    expect(board({ tab: "quests" })).toContain("No quests yet.");
    const out = board({ tab: "quests", quests: <p>Climb a hill</p> });
    expect(out).toContain("<p>Climb a hill</p>");
    expect(out).not.toContain("No quests yet.");
  });

  test("tabs and ticks report through their handlers", () => {
    const onTabChange = vi.fn();
    const onTick = vi.fn();
    const tree = TasksBoard({ view, tab: "daily", onTabChange, onTick });
    const tabs = byClass(tree, "anc-tasks__tab").map((el) => el.props as Clickable);
    expect(tabs).toHaveLength(4);
    tabs[3].onClick?.();
    tabs[1].onClick?.();
    expect(onTabChange.mock.calls).toEqual([["quests"], ["weekly"]]);

    const ticks = byClass(tree, "anc-task__tick").map((el) => el.props as Clickable);
    expect(ticks.map((t) => t["aria-label"])).toEqual(["Tick Run 5k", "Hit a bucket of balls, done"]);
    ticks[0].onClick?.();
    expect(onTick.mock.calls).toEqual([["run-5k"]]);
  });

  test("an unknown tab falls back to Daily", () => {
    expect(board({ tab: "yearly" as never })).toContain('aria-label="Daily tasks"');
  });
});

describe("TasksBoard: loading, messages and soft lock", () => {
  test("loading shows dashes and a loading note, no counts", () => {
    const out = html(<TasksBoard view={undefined} tab="daily" />);
    expect(out).toContain("Loading tasks…");
    expect(out.match(/aria-busy="true"/g)).toHaveLength(2);
    expect(out).not.toContain("anc-tasks__count");
  });

  test("the server's answer sits in a live status line that is always present", () => {
    expect(board()).toContain('<p class="anc-tasks__message" role="status"></p>');
    expect(board({ message: "You already ticked this." })).toContain(
      '<p class="anc-tasks__message" role="status">You already ticked this.</p>',
    );
  });

  test("the soft-lock warning shows as an alert banner only when given", () => {
    expect(board()).not.toContain('role="alert"');
    const out = board({ softLockWarning: "Breeding is paused until your total level is back to 8." });
    expect(out).toContain('<div class="anc-tasks__warning" role="alert">');
    expect(out).toContain("Heads up</strong> Breeding is paused");
  });
});

describe("TasksHome", () => {
  test("opens on Daily by default and on the tab it is given", () => {
    expect(html(<TasksHome view={view} />)).toContain('aria-label="Daily tasks"');
    expect(html(<TasksHome view={view} initialTab="monthly" />)).toContain('aria-label="Monthly tasks"');
  });
});

describe("tasks styles", () => {
  test("check glyph is a full 12×12 grid", () => {
    expect(PIXEL_GLYPHS.check).toHaveLength(12);
    for (const row of PIXEL_GLYPHS.check) expect(row).toMatch(/^[#.]{12}$/);
  });

  test("tap targets stay 44px and the phone layout widens on tablet and laptop", () => {
    expect(kitCss).toMatch(/\.anc-tasks__tab \{[^}]*min-height: var\(--anc-tap\)/);
    expect(kitCss).toMatch(/\.anc-task__tick \{[^}]*min-height: var\(--anc-tap\)/);
    expect(kitCss).toMatch(/\.anc-tasks__tiles \{[^}]*repeat\(2, minmax\(0, 1fr\)\)/);
    expect(kitCss).toContain(".anc-tasks__tiles { grid-template-columns: repeat(4, minmax(0, 1fr)); }");
    expect(kitCss).toContain("repeat(auto-fill, minmax(320px, 1fr))");
  });

  test("the tick box stays crisp and the empty status line takes no space", () => {
    expect(kitCss).toMatch(/\.anc-task__box \{[^}]*image-rendering: pixelated/);
    expect(kitCss).toContain(".anc-tasks__message:empty { display: none; }");
  });
});
