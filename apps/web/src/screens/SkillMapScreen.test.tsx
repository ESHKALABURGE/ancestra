import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test, vi } from "vitest";
import { armOf, goalOf, linesOf, placesFor, type Lay } from "./skillMap";
import { firstRead, SkillMapView, type RoadView, type SkillMapViewProps } from "./SkillMapScreen";
import { listOf, type Person } from "./skillMapPeople";
import { skillMapCss } from "./skillMapStyles";
import type { QuestItem, SkillItem, TaskItem, TaskListView } from "./tasksView";

vi.mock("convex/react", () => ({ useQuery: vi.fn(), useMutation: vi.fn(() => vi.fn()) }));

const task = (id: string, level: number, more: Partial<TaskItem> = {}): TaskItem => ({
  id,
  lifeSkillId: "running",
  activity: "Run",
  label: `Label of ${id}`,
  rhythm: "daily",
  xp: 50,
  energy: 90,
  done: false,
  opensAtLevel: level,
  ...(level > 10 ? { locked: true } : {}),
  ...more,
});
const GOAL: QuestItem = { id: "half", lifeSkillId: "running", label: "First half marathon", whatCounts: "In one go.", opensAtLevel: 40, xp: 300, done: false, locked: true, goal: true };
const TASKS = [
  task("easy-1", 1, { branch: "Easy" }),
  task("easy-5", 5, { branch: "Easy" }),
  task("long-25", 25, { branch: "Long" }),
  task("race-3", 3, { branch: "Race", perWeek: 1 }),
  task("far", 70, { branch: "Long" }),
  task("stretch", 1, { activity: "Care" }),
  task("week", 1, { activity: "Weekly goal", rhythm: "weekly" }),
];
// "knitting" is no skill of the game: the map has to take whatever the server sends.
const KNITTING = "knitting" as SkillItem["id"];
const skill = (id: SkillItem["id"], level = 7): SkillItem => ({ id, xp: 180, level, xpIntoLevel: 30, xpForNextLevel: 120 });
const LIST: TaskListView = {
  lifeSkills: [skill("running"), skill("golf", 3), skill(KNITTING, 2)],
  tasks: [...TASKS, task("knit", 1, { lifeSkillId: KNITTING, activity: "Knit" })],
  quests: [GOAL],
};
const ROAD: RoadView = { total: 12, unlocks: [{ id: "breeding", name: "Breeding", level: 40, reached: false }] };
const LAY: Lay = { hub: [0, 0], goal: [1000, 0], gap: 100, start: 0.17, step: 0.09, end: 0.88 };

const props = (more: Partial<SkillMapViewProps> = {}): SkillMapViewProps => ({
  list: LIST,
  road: ROAD,
  open: null,
  pick: null,
  tall: false,
  from: null,
  onOpen: vi.fn(),
  onPick: vi.fn(),
  onPoint: vi.fn(),
  onLeave: vi.fn(),
  ...more,
});
const render = (more?: Partial<SkillMapViewProps>) => renderToStaticMarkup(<SkillMapView {...props(more)} />);

describe("the lines come from the tasks", () => {
  test("a branch goes on where another ended, one beside it gets its own line, and weekly goals are not on the map", () => {
    expect(linesOf(TASKS).map(({ name, tasks }) => [name, tasks.map(({ id }) => id)])).toEqual([
      ["Easy, Long", ["easy-1", "easy-5", "long-25", "far"]],
      ["Race", ["race-3"]],
      ["Care", ["stretch"]],
    ]);
  });

  test("an activity on one line with many branches is called by its own name", () => {
    const dishes = ["Soup", "Pork", "Beef"].map((branch, index) => task(branch, 1 + index * 5, { activity: "Dish", branch }));
    expect(linesOf(dishes).map(({ name }) => name)).toEqual(["Dish"]);
  });

  test("tasks without a level or a branch still find a place", () => {
    const arm = armOf([task("a", 1, { opensAtLevel: undefined }), task("b", 1, { opensAtLevel: undefined })], LAY);
    expect(arm.nodes.map(({ level }) => level)).toEqual([1, 1]);
    expect(arm.nodes[0]!.at).not.toEqual(arm.nodes[1]!.at);
  });

  test("the light goes up to the last open task and no further", () => {
    const { lines, beyond } = armOf(TASKS, LAY);
    expect(lines[0]!.nodes.map(({ open }) => open)).toEqual([true, true, false]);
    const end = lines[0]!.lit.split("L").at(-1)!.split(" ").map(Number);
    expect(end[0]).toBeCloseTo(lines[0]!.nodes[1]!.at[0], 0);
    expect(beyond.map(({ task: { id } }) => id)).toEqual(["far"]);
    expect(beyond[0]!.at[0]).toBeGreaterThan(LAY.goal[0]);
    expect(armOf([task("shut", 20)], LAY).lines[0]!.lit).toBe("");
  });

  test("a goal stands where it opens: what opens with it is before it, what opens later is beyond it", () => {
    const steps = [task("one", 1), task("with", 20), task("later", 30), task("last", 40)];
    const { lines, beyond } = armOf(steps, LAY, 20);
    expect(lines[0]!.nodes.map(({ task: { id } }) => id)).toEqual(["one", "with"]);
    expect(lines[0]!.nodes[1]!.at[0]).toBeCloseTo(880, 0);
    expect(beyond.map(({ task: { id } }) => id)).toEqual(["later", "last"]);
    // The map reads the level from the goal itself: of the running tasks, 25 and 70 are after 20.
    const early = render({ open: "running", list: { ...LIST, quests: [{ ...GOAL, opensAtLevel: 20 }] } });
    expect(early.match(/class="[^"]*anc-map-cord--far/g)).toHaveLength(2);
    expect(render({ open: "running" }).match(/class="[^"]*anc-map-cord--far/g)).toHaveLength(1);
  });

  test("however many tasks a line has, they stay in order, apart, and clear of the goal", () => {
    const many = Array.from({ length: 12 }, (_, index) => task(`t${index}`, 1 + index * 3));
    const across = armOf(many, LAY).nodes.map(({ at }) => at[0]);
    expect(across.at(-1)).toBeLessThanOrEqual(881);
    across.slice(1).forEach((x, index) => expect(x - across[index]!).toBeGreaterThan(50));
  });

  test("any number of skills gets places of its own", () => {
    for (const count of [1, 5, 6, 9]) expect(new Set(placesFor(count).map(({ hub }) => hub.map(Math.round).join())).size).toBe(count);
  });
});

describe("the whole map", () => {
  test("shows every skill the server sends, the total level, what it opens and the goal", () => {
    const html = render();
    for (const label of ["Running, level 7", "Golf, level 3", "Knitting, level 2", "Breeding, total level 40, not open yet", "Goal: First half marathon, level 40", "Label of easy-1, level 1", "Label of far, level 70, not open yet"]) {
      expect(html).toContain(`aria-label="${label}"`);
    }
    expect(html).toContain(">12</text>");
    expect(html).toContain('aria-label="Tasks"');
  });

  test("a phone shows the medallions only: their tasks come one skill at a time", () => {
    const html = render({ tall: true });
    expect(html).toContain('aria-label="Running, level 7"');
    expect(html).not.toContain("Label of easy-1");
  });

  test("works without goals, as long as the server marks none", () => {
    const html = render({ list: { ...LIST, quests: [] } });
    expect(html).not.toContain("Goal:");
    expect(html).toContain("Label of easy-1, level 1");
  });
});

describe("one skill", () => {
  test("reads the goal first, or else what opens next", () => {
    expect(firstRead(LIST, "running")).toEqual({ kind: "goal", id: "half" });
    expect(firstRead({ ...LIST, quests: [] }, "running")).toEqual({ kind: "task", id: "long-25" });
    expect(firstRead(LIST, "golf")).toBeNull();
    expect(goalOf(LIST, "golf")).toBeUndefined();
  });

  test("a pressed task says what it is, what it pays and when it opens", () => {
    const html = render({ open: "running", pick: { kind: "task", id: "race-3" } });
    expect(html).toContain("<b>Label of race-3</b>");
    expect(html).toContain("+50 XP");
    expect(html).toContain("Run: Race, Once a week");
    expect(html).toMatch(/aria-label="Label of race-3, level 3" aria-pressed="true"/);
    expect(render({ open: "running", pick: { kind: "task", id: "far" } })).toContain("<span>Level 70</span>");
  });

  test("the way back leads to where the player came from", () => {
    const own = render({ open: "running", from: "running" });
    expect(own).toContain('aria-label="Back to Running"');
    expect(own).toContain("Whole map");
    const other = render({ open: "golf", from: "running" });
    expect(other).toContain('aria-label="Whole map"');
    expect(other).toContain("Open tasks");
    expect(own).toContain('aria-label="Previous skill"');
    expect(own).toContain('aria-label="Next skill"');
  });

  test("has no em dashes, and stands still for those who want less motion", () => {
    expect(render({ open: "running", pick: { kind: "goal", id: "half" } })).not.toMatch(/[—–]/);
    expect(skillMapCss).toContain("@media (prefers-reduced-motion: reduce) { .anc-map__svg { animation: none; } }");
  });
});

describe("somebody else's map", () => {
  const id = (text: string) => text as Person["playerId"];
  const people: Person[] = [
    { playerId: id("me"), displayName: "Ada", you: true, total: 12, lifeSkills: LIST.lifeSkills, reached: [] },
    { playerId: id("bea"), displayName: "Bea", you: false, total: 50, lifeSkills: [skill("running", 26), skill("golf", 1), skill(KNITTING, 1)], reached: ["easy-1", "easy-5", "long-25", "race-3", "stretch", "breeding"] },
  ];

  test("everybody has a face to press, and your own map says who is who", () => {
    const html = render({ people });
    expect(html).toMatch(/aria-pressed="true" aria-label="Your map"/);
    expect(html).toMatch(/aria-pressed="false" aria-label="Bea&#x27;s map"/);
    expect(render()).not.toContain('aria-label="Players"');
  });

  test("shows their levels and what those open, with yours beside them", () => {
    const html = render({ people, whose: "bea" });
    for (const label of ["Running, level 26, yours 7", "Label of long-25, level 25", "Breeding, total level 40, open"]) expect(html).toContain(`aria-label="${label}"`);
    expect(html).toContain(">50</text>");
    expect(html).toContain("anc-map-mine");
    expect(html).toContain("Bea");
    expect(render({ people })).not.toContain('class="anc-map-mine"');
  });

  test("nothing of your own day is on it, and there is nothing to log", () => {
    const own = { ...LIST, quests: [{ ...GOAL, done: true }], tasks: LIST.tasks.map((one) => ({ ...one, done: true, usedThisWeek: 1, whyNot: "Done." })) };
    const theirs = listOf(own, people[1]!);
    expect([...theirs.tasks, ...theirs.quests!].some((one) => one.done || one.whyNot)).toBe(false);
    expect(theirs.tasks.every((one) => one.usedThisWeek === undefined)).toBe(true);
    expect(theirs.quests![0]!.locked).toBe(true);
    const html = render({ people, whose: "bea", open: "running", list: own });
    expect(html).not.toContain("Open tasks");
    expect(html).toContain("26");
    expect(html).toContain("30 / 120 XP");
  });

  test("a pressed task says who has come that far, and no more", () => {
    const html = render({ people, whose: "bea", open: "running", pick: { kind: "task", id: "long-25" } });
    expect(html).toContain("<span>Bea: Open</span><span>You: Level 25</span>");
    expect(html).not.toContain("+50 XP");
  });

  test("the way back leads to your own map first, or out when somebody was only visited", () => {
    expect(render({ people, whose: "bea" })).toContain('class="anc-round" aria-label="Your map"');
    expect(render({ people, whose: "bea", visit: true })).toContain('class="anc-round" aria-label="Back"');
    expect(render({ people, visit: true, open: "golf" })).not.toContain("Open tasks");
  });
});

describe("the covered paths", () => {
  test("are one sentence for those who listen, and nothing to press", () => {
    for (const tall of [false, true]) {
      const html = render({ tall });
      expect(html.match(/covered paths run into the dark/g)).toHaveLength(1);
      expect(html).toMatch(/<div class="anc-covered" aria-hidden="true">/);
      expect(html.match(/role="button"/g)!.length).toBe(html.match(/class="anc-map-press/g)!.length);
    }
    expect(render({ open: "running" })).not.toContain("anc-covered__stone\"");
  });

  test("a seventh skill has a place on a phone too", () => {
    const seven = ["a", "b", "c", "d", "e", "f", "g"].map((name) => skill(name as SkillItem["id"]));
    const html = render({ tall: true, list: { lifeSkills: seven, tasks: [], quests: [] } });
    expect(html.match(/anc-map-hub"/g)).toHaveLength(7);
    expect(html).toContain("translate(0.0 -480.0)");
  });

  test("stand still for those who want less motion", () => {
    expect(skillMapCss).toMatch(/prefers-reduced-motion: reduce[^]*\.anc-covered__mist > canvas, \.anc-covered > i, \.anc-map__hush \{ animation: none; \}/);
  });
});
