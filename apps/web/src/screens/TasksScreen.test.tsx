import { useQuery } from "convex/react";
import { getFunctionName, type FunctionReference } from "convex/server";
import { isValidElement, type ReactElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { RoadBar } from "./RoadBar";
import { placeholderPainting } from "./SkillPicture";
import { skillName } from "./skillNames";
import { SkillPane, TasksScreen, TasksView, type TasksViewProps } from "./TasksScreen";
import { afterTap, branchesOf, finishedSince, logPicks, pickKey, picksAfterPress, readyGoals, skillView, weekWords, xpOf, type Logged, type QuestItem, type TaskItem, type TaskListView } from "./tasksView";
import { tasksScreenCss } from "./tasksScreenStyles";

vi.mock("convex/react", () => ({ useQuery: vi.fn(), useMutation: vi.fn(() => Object.assign(vi.fn(), { withOptimisticUpdate: () => vi.fn() })) }));

type Road = { total: number; unlocks: { id: string; name: string; level: number; reached: boolean }[] };
const ROAD: Road = {
  total: 13,
  unlocks: [
    { id: "far", name: "Underglow", level: 100, reached: false },
    { id: "breeding", name: "Breeding", level: 40, reached: false },
  ],
};

const serverSays = (state: { tasks?: TaskListView | null; road?: Road | null }) =>
  vi.mocked(useQuery).mockImplementation(((question: FunctionReference<"query">) => {
    const name = getFunctionName(question);
    if (name === "tasks:list") return state.tasks;
    if (name === "unlocks:list") return state.road;
    throw new Error(`Unexpected query in TasksScreen.test.tsx: ${name}`);
  }) as typeof useQuery);

const task = (id: string, more: Partial<TaskItem> = {}): TaskItem => ({
  id,
  lifeSkillId: "running",
  activity: "Run",
  label: `Label of ${id}`,
  rhythm: "daily",
  xp: 50,
  energy: 90,
  done: false,
  ...more,
});
const quest = (id: string, more: Partial<QuestItem> = {}): QuestItem => ({
  id,
  lifeSkillId: "running",
  label: `Label of ${id}`,
  whatCounts: `What counts for ${id}`,
  opensAtLevel: 1,
  xp: 40,
  done: false,
  locked: false,
  ...more,
});

const SKILL: TaskListView["lifeSkills"][number] = { id: "running", xp: 180, level: 7, xpIntoLevel: 30, xpForNextLevel: 120 };
const LIST: TaskListView = {
  lifeSkills: [SKILL, { id: "golf", xp: 9, level: 99, xpIntoLevel: 0, xpForNextLevel: null }],
  tasks: [
    task("run-1", { xp: 50 }),
    task("run-3", { xp: 80 }),
    task("run-5", { opensAtLevel: 14, locked: true, xp: 110 }),
    task("stretch", { activity: "Body care", xp: 25, energy: 25 }),
    task("week", { activity: "Weekly goal", rhythm: "weekly", days: 3, daysDone: 1, whyNot: "Not enough days yet.", xp: 125, energy: 0 }),
    task("putt", { lifeSkillId: "golf", activity: "Practice" }),
  ],
  quests: [quest("route"), quest("race", { opensAtLevel: 30, locked: true }), quest("old", { done: true })],
};

const text = (html: string) => html.replace(/<style[\s\S]*?<\/style>/g, "").replace(/<!-- -->/g, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");

/** Every element, with the small components of the screen opened up so their buttons can be pressed. */
function all(node: ReactNode, out: ReactElement<Record<string, never>>[] = []): ReactElement<Record<string, never>>[] {
  if (Array.isArray(node)) for (const child of node) all(child as ReactNode, out);
  else if (isValidElement<Record<string, never>>(node)) {
    out.push(node);
    const { type } = node;
    if (typeof type === "function" && !["RoadBar", "Button"].includes(type.name)) all((type as (props: unknown) => ReactNode)(node.props), out);
    else all(node.props.children as ReactNode, out);
  }
  return out;
}
const say = (node: ReactNode) => text(renderToStaticMarkup(<>{node}</>));
const buttonOf = (tree: ReactNode, words: string) => {
  const found = all(tree).find((one) => (one.type === "button" || (one.type as { name?: string }).name === "Button") && say(one).includes(words));
  if (!found) throw new Error(`No button that says ${words}`);
  return found.props as unknown as { onClick: () => void; disabled?: boolean; "aria-pressed"?: boolean };
};

const viewProps = (more: Partial<TasksViewProps> = {}): TasksViewProps => ({
  list: LIST,
  open: "running",
  picks: [],
  logged: [],
  sending: false,
  message: null,
  onOpen: vi.fn(),
  onPress: vi.fn(),
  onTap: vi.fn(),
  onLog: vi.fn(),
  ...more,
});

beforeEach(() => {
  serverSays({ tasks: LIST, road: ROAD });
});

describe("the Tasks screen", () => {
  test("says that it is loading", () => {
    serverSays({});
    expect(text(renderToStaticMarkup(<TasksScreen />))).toContain("Loading…");
  });

  test("shows every skill the server sends with its level, five or six of them, known here or not", () => {
    const six = ["running", "tennis", "golf", "survival", "cooking", "juggling"].map((id, i) => ({ ...SKILL, id, level: i + 1 })) as TaskListView["lifeSkills"];
    serverSays({ tasks: { lifeSkills: six, tasks: [] }, road: ROAD });
    const html = renderToStaticMarkup(<TasksScreen />);
    for (const [i, name] of ["Running", "Tennis", "Golf", "Survival", "Cooking", "Juggling"].entries()) {
      expect(html).toContain(`aria-label="${name}, level ${i + 1}"`);
    }
    expect(html).not.toContain("More to come");
    serverSays({ tasks: { lifeSkills: six.slice(0, 5), tasks: [] }, road: ROAD });
    expect(renderToStaticMarkup(<TasksScreen />)).toContain("More to come");
  });

  test("a skill without a painting shows its icon", () => {
    expect(placeholderPainting("running")).toBeDefined();
    expect(placeholderPainting("juggling")).toBeUndefined();
    expect(skillName("juggling")).toBe("Juggling");
  });

  test("today tells what is ticked, and the energy out of the best task of every open activity", () => {
    const tasks = LIST.tasks.map((one) => (one.id === "run-1" ? { ...one, done: true } : one));
    serverSays({ tasks: { ...LIST, tasks }, road: ROAD });
    const out = text(renderToStaticMarkup(<TasksScreen />));
    expect(out).toContain("Running Label of run-1");
    expect(out).toContain("90 / 115");
    expect(out).toContain("Golf Nothing yet");
  });

  test("opening a skill calls back with its id, and pressing it again closes it", () => {
    const props = viewProps();
    const tiles = all(TasksView(props)).filter((one) => (one.props as { className?: string }).className === "anc-tile");
    (tiles[1]!.props as unknown as { onClick: () => void }).onClick();
    (tiles[0]!.props as unknown as { onClick: () => void }).onClick();
    expect(props.onOpen).toHaveBeenNthCalledWith(1, "golf");
    expect(props.onOpen).toHaveBeenNthCalledWith(2, null);
  });
});

describe("one skill", () => {
  const pane = (more: Partial<TasksViewProps> = {}) => TasksView(viewProps(more));

  test("a task the level has not opened cannot be pressed, and says the level that opens it", () => {
    const labels = all(pane()).filter((one) => one.type === "button").map(say).join("|");
    expect(labels).toContain("Label of run-3");
    expect(labels).not.toContain("Label of run-5");
    expect(labels).not.toContain("Label of race");
    expect(say(pane())).toContain("Level 14 opens “Label of run-5”");
    expect(say(pane())).toContain("Label of race Level 30");
  });

  test("pressing a task only picks it: nothing is logged before the Log button", () => {
    const props = viewProps();
    buttonOf(TasksView(props), "Label of run-1").onClick();
    expect(props.onPress).toHaveBeenCalledWith(LIST.tasks[0]);
    expect(props.onLog).not.toHaveBeenCalled();
    expect(buttonOf(TasksView(props), "Log").disabled).toBe(true);

    const picked = viewProps({ picks: [LIST.tasks[0]!] });
    expect(buttonOf(TasksView(picked), "Label of run-1")["aria-pressed"]).toBe(true);
    const log = buttonOf(TasksView(picked), "Log");
    expect(log.disabled).toBe(false);
    log.onClick();
    expect(picked.onLog).toHaveBeenCalledOnce();
  });

  test("the button cannot be pressed twice while it saves", () => {
    expect(buttonOf(pane({ picks: [LIST.tasks[0]!], sending: true }), "Saving…").disabled).toBe(true);
  });

  test("what is done, and what no longer counts today, cannot be pressed and says why", () => {
    const list: TaskListView = {
      ...LIST,
      tasks: [task("run-1", { whyNot: "Only the biggest one counts." }), task("run-3", { done: true, xp: 80 })],
    };
    const html = renderToStaticMarkup(<>{pane({ list })}</>);
    expect(buttonOf(pane({ list }), "Label of run-1").disabled).toBe(true);
    expect(buttonOf(pane({ list }), "Label of run-3").disabled).toBe(true);
    expect(html).toContain('title="Only the biggest one counts."');
    expect(text(html)).toContain("Label of run-3 , done");
  });

  test("a quest can be picked and says what counts; one that is done is gone", () => {
    const props = viewProps();
    buttonOf(TasksView(props), "Label of route").onClick();
    expect(props.onPress).toHaveBeenCalledWith(LIST.quests![0]);
    expect(say(pane())).not.toContain("What counts for route");
    expect(say(pane({ picks: [LIST.quests![0]!] }))).toContain("What counts for route");
    expect(say(pane())).not.toContain("Label of old");
  });

  test("the one goal of a skill shows from the start with its level, and is picked once the skill opened it", () => {
    const withGoal = (more: Partial<QuestItem>) => ({ list: { ...LIST, quests: [quest("route"), quest("half", { goal: true, xp: 300, ...more })] } });
    const shut = pane(withGoal({ opensAtLevel: 40, locked: true, whyNot: "This opens at Running level 40. You are at level 7." }));
    expect(say(shut)).toContain("Goal: Label of half +300 XP Level 40");
    expect(buttonOf(shut, "Label of half").disabled).toBe(true);
    // It stands on its own, not a second time in the list of what opens later.
    expect(say(shut).split("Label of half")).toHaveLength(2);

    const props = viewProps(withGoal({}));
    buttonOf(TasksView(props), "Label of half").onClick();
    expect(props.onPress).toHaveBeenCalledWith(props.list.quests![1]);
    expect(say(pane({ ...withGoal({}), picks: [props.list.quests![1]!] }))).toContain("What counts for half");

    const done = pane(withGoal({ done: true }));
    expect(say(done)).toContain("Label of half , done");
    expect(buttonOf(done, "Label of half").disabled).toBe(true);
  });

  test("a goal counts its days and is never a button, not when it is full and not when it is done", () => {
    expect(say(pane())).toContain("1/3 Label of week +125 XP");
    const full = task("week", { activity: "Weekly goal", rhythm: "weekly", days: 3, daysDone: 3 });
    for (const goal of [full, { ...full, done: true }]) {
      const tree = pane({ list: { ...LIST, tasks: [goal] } });
      expect(() => buttonOf(tree, "Label of week")).toThrow("No button");
      expect(say(tree)).toContain(goal.done ? "Done: Label of week +50 XP" : "3/3 Label of week +50 XP");
    }
  });

  test("what finished by itself is told apart from what was finished before, and what is only full", () => {
    const goal = (id: string, details: Partial<TaskItem>) => task(id, { activity: "Weekly goal", rhythm: "weekly", days: 3, daysDone: 3, ...details });
    const before = { ...LIST, tasks: [goal("old", { done: true }), goal("new", { daysDone: 2, whyNot: "This needs 3 days." }), goal("full", {}), goal("shut", { locked: true, whyNot: "Level 20" })] };
    const now = { ...before, tasks: before.tasks.map((one) => (one.id === "new" ? { ...one, done: true, daysDone: 3 } : one)) };
    expect(finishedSince(before, now).map(({ id }) => id)).toEqual(["new"]);
    expect(finishedSince(now, now)).toEqual([]);
    expect(readyGoals(before).map(({ id }) => id)).toEqual(["full"]);
    const tree = pane({ picks: [], logged: [{ item: now.tasks[2]!, entryId: "entry" as never }], finished: finishedSince(before, now) });
    expect(say(tree)).toContain("Goal done: Label of new +50 XP");
  });

  test("a skill at the highest level says so", () => {
    expect(say(pane({ open: "golf" }))).toContain("Highest level");
  });

  test("SkillPane goes back to all skills", () => {
    const onBack = vi.fn();
    const tree = SkillPane({ view: skillView(LIST, SKILL), picks: [], logged: [], sending: false, onPress: vi.fn(), onTap: vi.fn(), onLog: vi.fn(), onBack });
    const back = all(tree).find((one) => (one.props as { "aria-label"?: string })["aria-label"] === "All skills");
    (back!.props as unknown as { onClick: () => void }).onClick();
    expect(onBack).toHaveBeenCalledOnce();
  });
});

describe("a task that is counted through the day", () => {
  const water = (full: number, more: Partial<TaskItem> = {}) =>
    task("water", { activity: "Water", throughTheDay: { times: 8, one: "glass", many: "glasses" }, full, ...more });
  const logged = { done: true, whyNot: "You already ticked this.", entry: { id: "entry" as never, xp: 20, energy: 40 } };
  const show = (item: TaskItem) => viewProps({ list: { ...LIST, tasks: [item] } });
  const html = (item: TaskItem) => renderToStaticMarkup(<TasksView {...show(item)} />);
  const named = (tree: ReactNode, name: string) =>
    all(tree).find((one) => (one.props as { "aria-label"?: string })["aria-label"] === name)?.props as unknown as { onClick: () => void; disabled?: boolean } | undefined;

  test("shows eight glasses, says how many are full in words, and is never picked for Log", () => {
    const out = html(water(5));
    expect(out.match(/class="anc-tk-one"/g)).toHaveLength(8);
    expect(out.match(/src="[^"]*water-glass-full\.png"/g)).toHaveLength(5);
    expect(out.match(/src="[^"]*water-glass-empty\.png"/g)).toHaveLength(3);
    expect(text(out)).toContain("5 of 8 glasses");
    expect(out).toContain('role="group" aria-label="Label of water"');
  });

  test("comes before everything else of the day", () => {
    const out = text(renderToStaticMarkup(<TasksView {...viewProps({ list: { ...LIST, tasks: [...LIST.tasks, water(2)] } })} />));
    expect(out.indexOf("Through the day Label of water")).toBeGreaterThan(0);
    expect(out.indexOf("Label of water")).toBeLessThan(out.indexOf("Label of run-1"));
  });

  test("stands on the overview too, the same row with the same taps, above the skills", () => {
    const props = { ...viewProps({ list: { ...LIST, tasks: [...LIST.tasks, water(5)] } }), open: null };
    const out = renderToStaticMarkup(<TasksView {...props} />);
    const plate = (markup: string) => /<div class="anc-plate anc-plate--count"[\s\S]*?<\/div>/.exec(markup)?.[0];
    expect(plate(out)).toBeDefined();
    expect(plate(out)).toBe(plate(renderToStaticMarkup(<TasksView {...props} open="running" />)));
    expect(text(out).indexOf("5 of 8 glasses")).toBeLessThan(text(out).indexOf("Nothing yet"));
    named(TasksView(props), "Add a glass")!.onClick();
    named(TasksView(props), "Take the last glass back")!.onClick();
    expect(vi.mocked(props.onTap).mock.calls).toEqual([[props.list.tasks.at(-1), true], [props.list.tasks.at(-1), false]]);
    expect(props.onOpen).not.toHaveBeenCalled();
  });

  test("the overview has no row for a player whose level has not opened it, and none of the other tasks", () => {
    const overview = (tasks: TaskItem[]) => renderToStaticMarkup(<TasksView {...viewProps({ list: { ...LIST, tasks } })} open={null} />);
    expect(overview([task("run-1"), water(0, { locked: true, opensAtLevel: 9 })])).not.toContain(`class="anc-plate`);
    expect(overview(LIST.tasks)).not.toContain(`class="anc-plate`);
  });

  test("after the last glass the overview says what was logged, offers a photo and names the goal it finished", () => {
    const item = water(8, logged);
    const goal = task("week", { activity: "Weekly goal", rhythm: "weekly", days: 3, daysDone: 3, done: true, xp: 125 });
    const props = viewProps({ list: { ...LIST, tasks: [item, goal] }, open: null, logged: [{ item, entryId: "entry" as never }], finished: [goal], afterLog: ({ entryId }) => <em>{`Photo for ${entryId}`}</em> });
    expect(say(TasksView(props))).toContain("Logged Label of water Photo for entry Goal done: Label of week +125 XP");
    expect(say(TasksView({ ...props, logged: [], finished: [] }))).not.toContain("Logged");
  });

  test("one button fills the next glass and one takes the last back, and each is there only when it can do something", () => {
    const props = show(water(5));
    named(TasksView(props), "Add a glass")!.onClick();
    named(TasksView(props), "Take the last glass back")!.onClick();
    expect(props.onTap).toHaveBeenNthCalledWith(1, props.list.tasks[0], true);
    expect(props.onTap).toHaveBeenNthCalledWith(2, props.list.tasks[0], false);
    expect(props.onPress).not.toHaveBeenCalled();
    expect(named(TasksView(show(water(0))), "Take the last glass back")).toBeUndefined();
    expect(named(TasksView(show(water(8, logged))), "Add a glass")).toBeUndefined();
  });

  test("once it is logged it is done, and the last glass can still be pressed", () => {
    expect(text(html(water(8, logged)))).toContain("8 of 8 glasses , done");
    expect(named(TasksView(show(water(8, logged))), "Take the last glass back")!.disabled).toBeUndefined();
  });

  test("one that cannot count today cannot be filled, and says why", () => {
    const shut = water(0, { whyNot: "Only the biggest one counts." });
    expect(named(TasksView(show(shut)), "Add a glass")!.disabled).toBe(true);
    expect(html(shut)).toContain('title="Only the biggest one counts."');
  });

  test("a tap shows at once, one glass at a time, and never says that it is logged", () => {
    const list = { ...LIST, tasks: [water(6), task("run-1")] };
    const seven = afterTap(list, { taskId: "water", place: 7, full: true });
    expect(seven.tasks[0]!.full).toBe(7);
    expect(seven.tasks[1]).toBe(list.tasks[1]);
    const eight = afterTap(seven, { taskId: "water", place: 8, full: true });
    expect(eight.tasks[0]).toMatchObject({ full: 8, done: false });
    expect(afterTap(eight, { taskId: "water", place: 9, full: true }).tasks[0]!.full).toBe(8);
    expect(afterTap(seven, { taskId: "water", place: 7, full: false }).tasks[0]!.full).toBe(6);
  });
});

describe("picking", () => {
  const [small, big, , stretch, week] = LIST.tasks as [TaskItem, TaskItem, TaskItem, TaskItem, TaskItem];

  test("one task for each activity: another of the same activity takes its place, one of another activity joins", () => {
    expect(picksAfterPress([small], big)).toEqual([big]);
    expect(picksAfterPress([small], stretch)).toEqual([small, stretch]);
    expect(picksAfterPress([small], small)).toEqual([]);
  });

  test("goals and quests stand on their own, also next to each other", () => {
    expect(new Set([small, week, ...LIST.quests!].map(pickKey)).size).toBe(5);
  });

  test("a bigger task that takes the place of a logged one adds only the difference", () => {
    const done = { ...small, done: true };
    const change = { ...big, tickedInstead: small.id };
    expect(xpOf([change], [done, change])).toBe(30);
    expect(xpOf([change, stretch], [done, change])).toBe(55);
    expect(buttonOf(TasksView(viewProps({ list: { ...LIST, tasks: [done, change] }, picks: [change] })), "Change")).toBeDefined();
  });
});

describe("the road of the total level", () => {
  test("leads with the server's total and shows the stops in order", () => {
    const html = renderToStaticMarkup(<RoadBar />);
    const out = text(html);
    expect(out).toContain("Total level 13");
    expect(out.indexOf("Breeding")).toBeLessThan(out.indexOf("Underglow"));
    // Equally far apart, whatever their levels are, so no two names stand on top of each other.
    expect(html).toContain('style="left:50%"');
    expect(out).toContain(", not open yet");
  });

  test("says when everything is open, and nothing while it loads", () => {
    serverSays({ road: { total: 140, unlocks: ROAD.unlocks.map((one) => ({ ...one, reached: true })) } });
    expect(text(renderToStaticMarkup(<RoadBar />))).toContain("All open");
    serverSays({});
    expect(renderToStaticMarkup(<RoadBar />)).toBe("");
  });
});

describe("logging", () => {
  const picks = [LIST.tasks[0]!, LIST.tasks[3]!, LIST.quests![0]!];

  test("sends the ids of tasks and quests one after the other", async () => {
    const tick = vi.fn().mockImplementation(async ({ taskId }) => `entry of ${taskId}`);
    const onLogged = vi.fn();
    await logPicks(picks, tick, onLogged);
    expect(tick.mock.calls).toEqual([[{ taskId: "run-1" }], [{ taskId: "stretch" }], [{ taskId: "route" }]]);
    expect(onLogged.mock.calls).toEqual(picks.map((item) => [{ item, entryId: `entry of ${item.id}` }]));
  });

  test("stops at one the server refuses, so that one and the rest stay picked", async () => {
    const tick = vi.fn().mockResolvedValueOnce("entry-1").mockRejectedValueOnce(new Error("no"));
    const onLogged = vi.fn();
    await expect(logPicks(picks, tick, onLogged)).rejects.toThrow("no");
    expect(tick).toHaveBeenCalledTimes(2);
    expect(onLogged.mock.calls).toEqual([[{ item: picks[0], entryId: "entry-1" }]]);
  });
});

describe("an activity with branches", () => {
  const run = (id: string, branch: string, more: Partial<TaskItem> = {}) => task(id, { branch, ...more });
  const BRANCHED: TaskListView = {
    ...LIST,
    tasks: [
      run("run-1", "Easy run"),
      run("run-3", "Easy run"),
      run("run-10", "Long run", { perWeek: 2, usedThisWeek: 1, energy: 130 }),
      run("run-15", "Long run", { perWeek: 2, usedThisWeek: 1 }),
      run("hills", "Hills", { perWeek: 1 }),
      run("race-21", "Race", { locked: true, opensAtLevel: 40 }),
    ],
  };
  const show = (tasks: TaskItem[], picks: TaskItem[] = []) => renderToStaticMarkup(<TasksView {...viewProps({ list: { ...LIST, tasks }, picks })} />);

  test("one branch shows at a time, and a branch the level has not opened is not among them", () => {
    const html = show(BRANCHED.tasks);
    expect([...html.matchAll(/aria-pressed="(\w+)"[^>]*>(Easy run|Long run|Hills|Race)</g)].map((one) => [one[2], one[1]])).toEqual([
      ["Easy run", "true"],
      ["Long run", "false"],
      ["Hills", "false"],
    ]);
    expect(text(html)).toContain("Run, pick one");
    expect(text(html)).toContain("Label of run-3");
    expect(text(html)).not.toContain("Label of run-10");
  });

  test("it opens on what was done today, with how often that still counts this week and its own energy", () => {
    const html = show(BRANCHED.tasks.map((one: TaskItem) => (one.branch === "Long run" ? { ...one, done: one.id === "run-10", usedThisWeek: 2 } : one)));
    expect(html).toMatch(/aria-pressed="true" data-mark="done">Long run</);
    expect(text(html)).toContain("Run, pick one 2 of 2 this week");
    expect(text(html)).toContain("Energy 130");
    expect(text(html)).not.toContain("Label of run-1 ");
  });

  test("branches with one task each need no choice of branch first", () => {
    const html = show([run("full", "Full body"), run("arms", "One muscle group", { perWeek: 3, usedThisWeek: 1 })]);
    expect(html).not.toContain('class="anc-tk-branches"');
    expect(text(html)).toContain("Label of full");
    expect(text(html)).toContain("Label of arms 1 of 3 this week");
  });

  test("the activity still counts once a day: a pick in one branch takes the place of one in another", () => {
    const [easy, , long] = BRANCHED.tasks;
    expect(picksAfterPress([easy!], long!)).toEqual([long]);
  });

  test("a server that sends no branches and no weekly limit shows neither", () => {
    expect(branchesOf({ name: "Run", tasks: [task("run-1"), task("run-3")] })).toHaveLength(1);
    expect(weekWords(task("run-1"))).toBeNull();
    expect(text(show(LIST.tasks))).not.toContain("this week");
  });
});

test("what was logged shows with the place for a photo right after it, until something else is picked", () => {
  const logged = [LIST.tasks[1]!, LIST.tasks[3]!].map((item) => ({ item, entryId: `entry of ${item.id}` as Logged["entryId"] }));
  const afterLog = vi.fn((_logged: Logged) => <button type="button">Add photo</button>);
  const words = (more: Partial<TasksViewProps>) => say(<TasksView {...viewProps({ logged, afterLog, ...more })} />);
  expect(words({})).toContain("Logged Label of run-3 Add photo Logged Label of stretch Add photo");
  expect(afterLog.mock.calls).toEqual(logged.map((one) => [one]));
  expect(words({ picks: [LIST.tasks[0]!] })).not.toContain("Add photo");
  expect(words({ logged: [] })).not.toContain("Add photo");
});

test("on a phone every plate is a finger high, and no text uses an em dash", () => {
  const phone = tasksScreenCss.split("@media (max-width: 767.98px)")[1]!;
  expect(phone).toMatch(/\.anc-plate \{[^}]*height: 46px/);
  expect(phone).toMatch(/\.anc-tray \{[^}]*grid-auto-rows: 72px/);
  expect(tasksScreenCss).not.toContain("\u2014");
  expect(text(renderToStaticMarkup(<TasksScreen initialSkill="running" />))).not.toContain("\u2014");
});

describe("the way to the skill map", () => {
  const view = (more: Partial<TasksViewProps>) => {
    serverSays({ road: ROAD });
    return renderToStaticMarkup(
      <TasksView list={LIST} open={null} picks={[]} logged={[]} sending={false} message={null} onOpen={vi.fn()} onPress={vi.fn()} onTap={vi.fn()} onLog={vi.fn()} onMap={vi.fn()} {...more} />,
    );
  };

  test("is there once: beside the total level, or in the skill that is open", () => {
    expect(view({}).match(/aria-label="Skill map"/g)).toHaveLength(1);
    expect(view({ open: "running" }).match(/aria-label="Skill map"/g)).toHaveLength(1);
  });
});
