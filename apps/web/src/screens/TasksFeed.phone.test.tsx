// Phone layout pass for Tasks and Feed screens (#170, screens.md §1, §3, §4):
// zero-horizontal-overflow containers, thumb-friendly >= 44px tap targets,
// single-column card stacking on 375px-540px phone viewports, safe bottom clearance
// above #169's fixed mobile bottom dock, and clean SSR rendering of TasksScreen & FeedScreen.
import { usePaginatedQuery, useQuery } from "convex/react";
import { getFunctionName, type FunctionReference, type FunctionReturnType } from "convex/server";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, test, vi } from "vitest";
import type { api } from "../../../../convex/_generated/api";
import { AppShell, breakpoints, MIN_TAP_TARGET, softLookCss } from "../ui-kit";
import { PHONE_MAX_WIDTH } from "../ui-kit/styles";
import { AskText } from "./AskText";
import { coreScreenCss, CoreScreenStyles } from "./coreScreenStyles";
import { feedScreenCss } from "./feedScreenStyles";
import { FeedScreen, type FeedEntry } from "./FeedScreen";
import { RemoveEntry } from "./RemoveEntry";
import { TasksScreen } from "./TasksScreen";
import { tasksScreenCss } from "./tasksScreenStyles";

vi.mock("convex/react", () => ({
  useAction: vi.fn(),
  usePaginatedQuery: vi.fn(),
  useQuery: vi.fn(),
  useMutation: vi.fn(() => Object.assign(vi.fn(), { withOptimisticUpdate: () => vi.fn() })),
}));

const PHONE_QUERY = `@media (max-width: ${PHONE_MAX_WIDTH})`;

/** The body of the first `@media` block that starts with `query`, braces matched. */
function mediaBlock(css: string, query: string): string {
  const start = css.indexOf(query);
  if (start < 0) return "";
  const open = css.indexOf("{", start);
  let depth = 0;
  for (let i = open; i < css.length; i += 1) {
    if (css[i] === "{") depth += 1;
    if (css[i] === "}") depth -= 1;
    if (depth === 0) return css.slice(open + 1, i);
  }
  return "";
}

/** The declarations of the first rule in `css` whose exact selector matches `selector`. */
function rule(css: string, selector: string): string {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/ /g, "\\s+");
  return new RegExp(`(?:^|[}\\s])${escaped}\\s*\\{([^}]*)\\}`).exec(css)?.[1] ?? "";
}

const EM_DASH = "\u2014";

/** Extracts only the `<main>` screen body (excluding `<style>` tags and AppShell chrome). */
const mainContent = (html: string) =>
  (/<main[^>]*>([\s\S]*?)<\/main>/.exec(html)?.[1] ?? "").replace(/<style[\s\S]*?<\/style>/g, "");

const phoneCss = mediaBlock(tasksScreenCss, PHONE_QUERY);

type Me = FunctionReturnType<typeof api.players.me>;
type TaskList = FunctionReturnType<typeof api.tasks.list>;
type Feed = FunctionReturnType<typeof api.feed.latest>;
type Unlocks = FunctionReturnType<typeof api.unlocks.list>;

const SAMPLE_ME: NonNullable<Me> = {
  displayName: "Jasper",
  day: "2026-12-28",
  energy: 140,
  energyEndsToday: 0,
  resetsAt: Date.parse("2026-12-28T19:00:00Z"),
  totalLevel: 24,
};

const SAMPLE_TASKS: NonNullable<TaskList> = {
  lifeSkills: [
    { id: "running", xp: 180, level: 5, xpIntoLevel: 30, xpForNextLevel: 120 },
    { id: "tennis", xp: 120, level: 4, xpIntoLevel: 20, xpForNextLevel: 100 },
    { id: "golf", xp: 101665, level: 99, xpIntoLevel: 0, xpForNextLevel: null },
    { id: "survival", xp: 80, level: 3, xpIntoLevel: 10, xpForNextLevel: 80 },
    { id: "cooking", xp: 40, level: 2, xpIntoLevel: 5, xpForNextLevel: 60 },
  ],
  tasks: [
    {
      id: "run-5k",
      lifeSkillId: "running",
      activity: "Road run",
      label: "Run 5km outdoors",
      rhythm: "daily",
      xp: 50,
      energy: 100,
      done: true,
    },
    {
      id: "tennis-set",
      lifeSkillId: "tennis",
      activity: "Court match",
      label: "Play 1 full set of tennis",
      rhythm: "daily",
      xp: 50,
      energy: 100,
      done: false,
    },
    {
      id: "run-weekly",
      lifeSkillId: "running",
      activity: "Endurance",
      label: "Run 20km across the week",
      rhythm: "weekly",
      xp: 150,
      energy: 0,
      done: false,
    },
    {
      id: "cooking-monthly",
      lifeSkillId: "cooking",
      activity: "Feast prep",
      label: "Cook 15 home meals this month",
      rhythm: "monthly",
      xp: 300,
      energy: 0,
      done: false,
    },
  ],
};

const SAMPLE_UNLOCKS: NonNullable<Unlocks> = {
  total: 9,
  unlocks: [
    { id: "breeding", name: "Breeding", level: 8, reached: true },
    { id: "locked-region", name: "Underglow", level: 10, reached: false },
  ],
};

const SAMPLE_FEED: NonNullable<Feed> = [
  {
    id: "feed-1" as FeedEntry["id"],
    who: "Jasper",
    lifeSkillId: "running",
    task: "Run 5km outdoors",
    xp: 50,
    energy: 100,
    loggedAt: Date.UTC(2026, 11, 28, 7, 30),
    mine: true,
    removed: false,
    canObject: false,
    objections: [
      {
        id: "obj-1" as FeedEntry["objections"][number]["id"],
        who: "Justin",
        reason: "Was that on a treadmill or outdoors?",
        mine: false,
        reply: null,
      },
    ],
  },
  {
    id: "feed-2" as FeedEntry["id"],
    who: "Kristian",
    lifeSkillId: "cooking",
    task: "Cook a full dinner from scratch",
    xp: 50,
    energy: 100,
    loggedAt: Date.UTC(2026, 11, 28, 6, 15),
    mine: false,
    removed: false,
    canObject: true,
    objections: [
      {
        id: "obj-2" as FeedEntry["objections"][number]["id"],
        who: "Jasper",
        reason: "Checking if delivery sides counted.",
        mine: true,
        reply: "Everything was homemade!",
      },
    ],
  },
  {
    id: "feed-3" as FeedEntry["id"],
    who: "Jason",
    lifeSkillId: "golf",
    task: "Hit 50 range balls",
    xp: 50,
    energy: 100,
    loggedAt: Date.UTC(2026, 11, 28, 5, 0),
    mine: false,
    removed: true,
    canObject: false,
    objections: [],
  },
];

function stubServer(state: { me?: Me; tasks?: TaskList; feed?: Feed; unlocks?: Unlocks; removalEffects?: unknown }) {
  vi.mocked(usePaginatedQuery).mockReturnValue({ results: state.feed ?? [], status: state.feed ? "Exhausted" : "LoadingFirstPage", isLoading: !state.feed, loadMore: vi.fn() } as never);
  vi.mocked(useQuery).mockImplementation(((question: FunctionReference<"query">, args?: unknown) => {
    if (args === "skip") return undefined;
    const name = getFunctionName(question);
    if (name === "players:me") return state.me;
    if (name === "tasks:list") return state.tasks;
    if (name === "feed:people") return [];
    if (name === "unlocks:list") return state.unlocks;
    if (name === "tasks:removalEffects") return state.removalEffects;
    throw new Error(`Unexpected query in TasksFeed.phone.test.tsx: ${name}`);
  }) as typeof useQuery);
}

beforeEach(() => {
  vi.mocked(useQuery).mockReset();
});

describe("phone breakpoints for Tasks and Feed (#170)", () => {
  test("one phone breakpoint, the same as the AppShell has (#169), wider than any phone held upright", () => {
    const phoneMax = Number.parseFloat(PHONE_MAX_WIDTH);
    expect(phoneMax).toBeGreaterThanOrEqual(430);
    expect(phoneMax).toBeLessThan(breakpoints.tablet);
    expect(phoneCss).not.toBe("");
  });
});

describe("Feed screen phone CSS rules (#170)", () => {
  const phone = mediaBlock(feedScreenCss, `@media (max-width: ${PHONE_MAX_WIDTH})`);

  test("a row is a finger high and never wider than the phone: long words break, the time gets its own line", () => {
    const row = rule(phone, ".anc-fd-row");
    expect(Number(/min-height: (\d+)px/.exec(row)?.[1])).toBeGreaterThanOrEqual(MIN_TAP_TARGET);
    expect(row).toContain("minmax(0, 1fr)");
    expect(row).toMatch(/"medal task xp more" auto "medal who xp more"/);
    expect(rule(feedScreenCss, ".anc-fd-row__task")).toContain("overflow-wrap: anywhere");
    expect(rule(feedScreenCss, "button.anc-fd-row")).toContain("touch-action: manipulation");
  });

  test("the question and its two answers: inputs of 1rem so the page does not zoom, and buttons side by side", () => {
    expect(rule(softLookCss, ".anc-ask input")).toContain("1rem");
    expect(rule(softLookCss, ".anc-ask input")).toContain("min-height: var(--anc-tap)");
    expect(rule(softLookCss, ".anc-ask__answers")).toContain("repeat(2, minmax(0, 1fr))");
  });

  test("an opened entry covers the page and scrolls by itself when it is long", () => {
    const over = rule(softLookCss, ".anc-over");
    expect(over).toContain("position: fixed");
    expect(over).toContain("overflow-y: auto");
  });
});

describe("clean SSR rendering of TasksScreen and FeedScreen inside mobile AppShell (#170)", () => {
  test("renders TasksScreen inside AppShell with all phone CSS hooks and zero em dashes", () => {
    stubServer({ me: SAMPLE_ME, tasks: SAMPLE_TASKS, unlocks: SAMPLE_UNLOCKS });

    const dailiesHtml = renderToStaticMarkup(
      <AppShell activeId="tasks" status={{ energy: SAMPLE_ME.energy, displayName: SAMPLE_ME.displayName }}>
        <CoreScreenStyles />
        <TasksScreen />
      </AppShell>,
    );
    expect(dailiesHtml).toContain("data-ancestra-core-screens");
    expect(dailiesHtml).toContain(`@media (max-width: ${PHONE_MAX_WIDTH})`);
    expect(dailiesHtml).toContain("data-tasks-screen");
    expect(dailiesHtml).toContain("Run 5km outdoors");
    expect(coreScreenCss).not.toContain(EM_DASH);
    expect(mainContent(dailiesHtml)).not.toContain(EM_DASH);
    expect(renderToStaticMarkup(<TasksScreen />)).not.toContain(EM_DASH);

    expect(dailiesHtml).toContain("Underglow");

    const tennisHtml = renderToStaticMarkup(<TasksScreen initialSkill="tennis" />);
    expect(tennisHtml).toContain("Play 1 full set of tennis");
    expect(tennisHtml).not.toContain(EM_DASH);
  });

  test("renders FeedScreen inside AppShell with its rows, one entry in full, and open honesty controls cleanly", () => {
    stubServer({
      me: SAMPLE_ME,
      feed: SAMPLE_FEED,
      removalEffects: { closes: null, locks: [], stopsEggs: [] },
    });

    const feedHtml = renderToStaticMarkup(
      <AppShell activeId="feed" status={{ energy: SAMPLE_ME.energy, displayName: SAMPLE_ME.displayName }}>
        <CoreScreenStyles />
        <FeedScreen />
      </AppShell>,
    );
    expect(feedHtml).toContain("data-feed-screen");
    expect(feedHtml).toContain("anc-fd-row--removed");
    expect(feedHtml).toContain("Was that on a treadmill or outdoors?");
    expect(feedHtml).toContain("Run 5km outdoors");
    expect(feedHtml).toContain("Cook a full dinner from scratch");
    const openHtml = renderToStaticMarkup(<FeedScreen startWith={SAMPLE_FEED[1]!.id} />);
    expect(openHtml).toContain("Everything was homemade!");
    expect(openHtml).not.toContain(EM_DASH);
    expect(mainContent(feedHtml)).not.toContain(EM_DASH);
    expect(renderToStaticMarkup(<FeedScreen />)).not.toContain(EM_DASH);

    // Open honesty controls (Remove confirmation + Object/Reply form) render clean form/alert hooks
    const removeAskHtml = renderToStaticMarkup(
      <div className="anc-fd-entry">
        <RemoveEntry entry={SAMPLE_FEED[0]} sending={false} onRemove={() => {}} asking />
      </div>,
    );
    expect(removeAskHtml).toContain('role="alert"');
    expect(removeAskHtml).toContain("Yes, remove it");
    expect(removeAskHtml).toContain("No, go back");
    expect(removeAskHtml).not.toContain(EM_DASH);

    const askTextHtml = renderToStaticMarkup(
      <div className="anc-fd-entry">
        <AskText
          label="Object"
          question="Why do you object? Everyone will see this."
          yes="Send objection"
          disabled={false}
          onSend={() => {}}
          asking
        />
      </div>,
    );
    expect(askTextHtml).toContain("<form");
    expect(askTextHtml).toContain("<input");
    expect(askTextHtml).toContain("Send objection");
    expect(askTextHtml).toContain("No, go back");
    expect(askTextHtml).not.toContain(EM_DASH);
  });
});

test("after the first of two photos, what was logged keeps its room beside the button", () => {
  const phone = mediaBlock(tasksScreenCss, `@media (max-width: ${PHONE_MAX_WIDTH})`);
  expect(rule(phone, ".anc-photo-added:not(:last-child) > span")).toContain("width: 1px");
});

test("the glasses share the width of the phone and are a finger high, so the row never scrolls sideways", () => {
  expect(Number(/height: (\d+)px/.exec(rule(tasksScreenCss, ".anc-tk-row"))?.[1])).toBeGreaterThanOrEqual(MIN_TAP_TARGET);
  expect(rule(tasksScreenCss, ".anc-tk-row > span, .anc-tk-row > button")).toContain("min-width: 0");
  expect(tasksScreenCss).toMatch(/^\.anc-tk-row > button \{[^}]*touch-action: manipulation/m);
});

test("on a phone the glasses go below their words, in the skill and on the overview alike", () => {
  const [, pane] = /\.anc-tk-skill, \.anc-tk-today \{ container: ([\w-]+) \/ inline-size; \}/.exec(tasksScreenCss) ?? [];
  const narrow = mediaBlock(tasksScreenCss, `@container ${pane} (max-width: 739px)`);
  expect(rule(narrow, ".anc-plate--count .anc-tk-row")).toContain("grid-column: 1 / -1");
});
