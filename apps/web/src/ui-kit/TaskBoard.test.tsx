import type { ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";
import {
  QuestRow,
  TASK_BOARD_TABS,
  TaskBoard,
  TaskRow,
  doneCount,
  type QuestView,
  type TaskBoardView,
  type TaskView,
} from "./index";
import { kitCss } from "./styles";

const html = (el: ReactElement) => renderToStaticMarkup(el);
const noop = () => {};

const dailyRun: TaskView = { id: "run-5k", label: "Run 5 km", skillName: "Running", xp: 50, energy: 20, done: false };
const dailyCook: TaskView = { id: "cook-dinner", label: "Cook dinner", skillName: "Cooking", xp: 50, energy: 20, done: true };
const weeklyGolf: TaskView = { id: "golf-range", label: "Hit a bucket at the range", skillName: "Golf", xp: 100, energy: 0, done: false };
const monthlyTennis: TaskView = { id: "tennis-match", label: "Play a full match", skillName: "Tennis", xp: 200, energy: 0, done: true };
const quest: QuestView = {
  id: "first-10k",
  title: "Finish your first 10 km",
  detail: "One run, no stops.",
  skillName: "Running",
  xp: 500,
  done: false,
  progress: { current: 6, target: 10 },
};

const board: TaskBoardView = {
  daily: [dailyRun, dailyCook],
  weekly: [weeklyGolf],
  monthly: [monthlyTennis],
  quests: [quest],
};

/** Inner HTML of the rendered tab panel. */
const panelOf = (markup: string) => markup.slice(markup.indexOf('role="tabpanel"'));

describe("doneCount", () => {
  test("counts done items out of all", () => {
    expect(doneCount([dailyRun, dailyCook])).toBe("1/2");
    expect(doneCount([])).toBe("0/0");
  });
  test("is undefined while loading", () => {
    expect(doneCount(undefined)).toBeUndefined();
  });
});

describe("TaskBoard tabs", () => {
  test("has Daily, Weekly, Monthly and Quests in that order", () => {
    expect(TASK_BOARD_TABS.map((t) => t.label)).toEqual(["Daily", "Weekly", "Monthly", "Quests"]);
    const markup = html(<TaskBoard board={board} onTick={noop} />);
    expect(markup.match(/role="tab"/g)).toHaveLength(4);
    const order = ["Daily", "Weekly", "Monthly", "Quests"].map((label) => markup.indexOf(`<span>${label}</span>`));
    expect(order.every((pos) => pos >= 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
  });

  test("opens on Daily by default with only that tab selected and focusable", () => {
    const markup = html(<TaskBoard board={board} onTick={noop} />);
    expect(markup.match(/aria-selected="true"/g)).toHaveLength(1);
    expect(markup.match(/tabindex="-1"/g)).toHaveLength(3);
    expect(markup).toMatch(/aria-selected="true"[^>]*>\s*<span>Daily<\/span>/);
    expect(panelOf(markup)).toContain("Run 5 km");
    expect(panelOf(markup)).not.toContain("Hit a bucket at the range");
  });

  test("each tab shows its done count", () => {
    const markup = html(<TaskBoard board={board} onTick={noop} />);
    expect(markup).toContain("1/2");
    expect(markup).toContain("0/1");
    expect(markup).toContain("1/1");
  });

  test("panel is labelled by the active tab and wired to it", () => {
    const markup = html(<TaskBoard board={board} activeTab="weekly" onTick={noop} />);
    const tabId = /id="([^"]+)"[^>]*aria-selected="true"/.exec(markup)?.[1] ?? /aria-selected="true"[^>]*id="([^"]+)"/.exec(markup)?.[1];
    expect(tabId).toBeDefined();
    expect(markup).toContain(`aria-labelledby="${tabId}"`);
    const controls = /aria-controls="([^"]+)"/.exec(markup)?.[1];
    expect(markup).toContain(`role="tabpanel" id="${controls}"`);
  });

  test("defaultTab picks the first tab when uncontrolled", () => {
    const markup = html(<TaskBoard board={board} defaultTab="monthly" onTick={noop} />);
    expect(panelOf(markup)).toContain("Play a full match");
  });

  test("activeTab wins over defaultTab", () => {
    const markup = html(<TaskBoard board={board} activeTab="quests" defaultTab="weekly" onTick={noop} />);
    expect(panelOf(markup)).toContain("Finish your first 10 km");
    expect(panelOf(markup)).not.toContain("Hit a bucket at the range");
  });
});

describe("TaskBoard weekly and monthly", () => {
  test("weekly tasks show XP and no energy (D-52)", () => {
    const panel = panelOf(html(<TaskBoard board={board} activeTab="weekly" onTick={noop} />));
    expect(panel).toContain("Hit a bucket at the range");
    expect(panel).toContain("+100 XP");
    expect(panel).not.toContain("energy");
  });

  test("monthly done task shows Done, not a tick button", () => {
    const panel = panelOf(html(<TaskBoard board={board} activeTab="monthly" onTick={noop} />));
    expect(panel).toContain("+200 XP");
    expect(panel).toContain("Done");
    expect(panel).not.toContain("Tick Play a full match");
    expect(panel).toContain("anc-task--done");
  });

  test("shows the reset wording the server sends", () => {
    const panel = panelOf(
      html(<TaskBoard board={board} activeTab="weekly" resetNotes={{ weekly: "Resets Monday" }} onTick={noop} />),
    );
    expect(panel).toContain("Resets Monday");
  });

  test("shows no reset line when none is given", () => {
    const panel = panelOf(html(<TaskBoard board={board} activeTab="weekly" onTick={noop} />));
    expect(panel).not.toContain("Resets");
  });
});

describe("TaskBoard quests", () => {
  test("quests are one time, pay XP only and say they never reset", () => {
    const panel = panelOf(html(<TaskBoard board={board} activeTab="quests" onTick={noop} />));
    expect(panel).toContain("One time");
    expect(panel).toContain("+500 XP");
    expect(panel).not.toContain("energy");
    expect(panel).toContain("never reset");
    expect(panel).toContain("One run, no stops.");
  });

  test("quest progress renders as a bar with server numbers", () => {
    const panel = panelOf(html(<TaskBoard board={board} activeTab="quests" onTick={noop} />));
    expect(panel).toContain('role="progressbar"');
    expect(panel).toContain('aria-label="Finish your first 10 km progress"');
    expect(panel).toContain('aria-valuenow="6"');
    expect(panel).toContain('aria-valuemax="10"');
  });

  test("a quest without progress has no bar", () => {
    const markup = html(<QuestRow quest={{ ...quest, progress: undefined }} pending={false} onTick={noop} />);
    expect(markup).not.toContain('role="progressbar"');
  });
});

describe("TaskBoard states", () => {
  test("a loading list shows Loading and no count", () => {
    const markup = html(<TaskBoard board={{ ...board, weekly: undefined }} activeTab="weekly" onTick={noop} />);
    expect(panelOf(markup)).toContain("Loading…");
    expect(markup).toContain('aria-busy="true"');
    expect(markup).toContain("<span>Weekly</span></button>");
  });

  test("an empty list says so", () => {
    const markup = html(<TaskBoard board={{ ...board, monthly: [] }} activeTab="monthly" onTick={noop} />);
    expect(panelOf(markup)).toContain("No monthly tasks yet.");
  });

  test("an empty quest list says so", () => {
    const markup = html(<TaskBoard board={{ ...board, quests: [] }} activeTab="quests" onTick={noop} />);
    expect(panelOf(markup)).toContain("No quests yet.");
  });

  test("uses a custom title", () => {
    expect(html(<TaskBoard board={board} title="Today" onTick={noop} />)).toContain(">Today</h2>");
  });
});

describe("TaskRow", () => {
  test("daily task shows XP, energy and a named tick button", () => {
    const markup = html(<TaskRow task={dailyRun} pending={false} onTick={noop} />);
    expect(markup).toContain("Run 5 km");
    expect(markup).toContain("Running");
    expect(markup).toContain("+50 XP");
    expect(markup).toContain("+20 energy");
    expect(markup).toContain('aria-label="Tick Run 5 km"');
    expect(markup).not.toContain("disabled");
  });

  test("a pending tick is disabled and says so", () => {
    const markup = html(<TaskRow task={dailyRun} pending onTick={noop} />);
    expect(markup).toContain("disabled");
    expect(markup).toContain("Ticking…");
    expect(markup).toContain('aria-label="Ticking Run 5 km"');
  });

  test("without onTick the button cannot be pressed", () => {
    expect(html(<TaskRow task={dailyRun} pending={false} />)).toContain("disabled");
  });

  test("a done task tells screen readers which one is done", () => {
    const markup = html(<TaskRow task={dailyCook} pending={false} onTick={noop} />);
    expect(markup).toContain("Cook dinner, </span>Done");
    expect(markup).not.toContain("<button");
  });

  test("bad reward numbers never show as negative or NaN", () => {
    const markup = html(<TaskRow task={{ ...dailyRun, xp: Number.NaN, energy: -5 }} pending={false} onTick={noop} />);
    expect(markup).toContain("+0 XP");
    expect(markup).not.toContain("NaN");
    expect(markup).not.toContain("energy</span>");
  });

  test("pendingIds from the board reach the matching row only", () => {
    const panel = panelOf(html(<TaskBoard board={{ ...board, daily: [dailyRun, { ...dailyRun, id: "other", label: "Other" }] }} pendingIds={["run-5k"]} onTick={noop} />));
    expect(panel).toContain('aria-label="Ticking Run 5 km"');
    expect(panel).toContain('aria-label="Tick Other"');
  });
});

describe("TaskBoard styles", () => {
  test("stylesheet styles the board and keeps tabs tappable", () => {
    expect(kitCss).toContain(".anc-tasks__tab {");
    expect(kitCss).toMatch(/\.anc-tasks__tab \{[^}]*min-height: var\(--anc-tap\)/);
    expect(kitCss).toContain(".anc-task--done");
    expect(kitCss).toContain(".anc-task--quest");
  });
});
