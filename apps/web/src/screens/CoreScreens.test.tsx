import { useConvexAuth, useQuery } from "convex/react";
import { getFunctionName, type FunctionReference, type FunctionReturnType } from "convex/server";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, test, vi } from "vitest";
import type { api } from "../../../../convex/_generated/api";
import { PIXEL_ICON_GRID } from "../ui-kit";
import { CORE_PIXEL_GLYPHS, coreScreenCss, CoreScreenStyles } from "./coreScreenStyles";
import { FeedScreen } from "./FeedScreen";
import { Game, ShrineLoadingScreen } from "./Game";
import { TasksScreen } from "./TasksScreen";
import { UnlocksCard } from "./UnlocksCard";

vi.mock("convex/react", () => ({
  useConvexAuth: vi.fn(),
  useQuery: vi.fn(),
  useMutation: vi.fn(() => Object.assign(vi.fn(), { withOptimisticUpdate: () => vi.fn() })),
}));
vi.mock("@convex-dev/auth/react", () => ({
  useAuthActions: () => ({ signOut: vi.fn() }),
}));
vi.mock("@convex-dev/auth/methods/username-password/react", () => ({
  useSignInWithUsernamePassword: () => ({ signIn: vi.fn(), pending: false }),
  useSignUpWithUsernamePassword: () => ({ signUp: vi.fn(), pending: false }),
}));

type Me = FunctionReturnType<typeof api.players.me>;
type TaskList = FunctionReturnType<typeof api.tasks.list>;
type Feed = FunctionReturnType<typeof api.feed.latest>;
type Unlocks = FunctionReturnType<typeof api.unlocks.list>;

interface ServerState {
  me?: Me;
  tasks?: TaskList;
  feed?: Feed;
  unlocks?: Unlocks;
}

const serverSays = (state: ServerState) =>
  vi.mocked(useQuery).mockImplementation(((question: FunctionReference<"query">, args?: unknown) => {
    if (args === "skip") return undefined;
    const name = getFunctionName(question);
    if (name === "players:me") return state.me;
    if (name === "tasks:list") return state.tasks;
    if (name === "feed:latest") return state.feed;
    if (name === "unlocks:list") return state.unlocks;
    if (name === "walk:here" || name === "battles:view" || name === "walk:worldMap" || name === "capture:waiting") {
      return undefined;
    }
    throw new Error(`Unexpected query in CoreScreens.test.tsx: ${name}`);
  }) as typeof useQuery);

const read = (html: string) => html.replace(/<!-- -->/g, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");

const SAMPLE_ME: NonNullable<Me> = {
  displayName: "Jasper",
  day: "2026-12-27",
  energy: 60,
  totalLevel: 19,
};

const SAMPLE_TASKS: NonNullable<TaskList> = {
  lifeSkills: [
    { id: "running", xp: 150, level: 4, xpIntoLevel: 50, xpForNextLevel: 120 },
    { id: "tennis", xp: 90, level: 3, xpIntoLevel: 30, xpForNextLevel: 90 },
    { id: "golf", xp: 101665, level: 99, xpIntoLevel: 0, xpForNextLevel: null },
    { id: "survival", xp: 40, level: 2, xpIntoLevel: 10, xpForNextLevel: 60 },
    { id: "cooking", xp: 0, level: 1, xpIntoLevel: 0, xpForNextLevel: 40 },
  ],
  tasks: [
    {
      id: "run-5k",
      lifeSkillId: "running",
      activity: "Road run",
      label: "Run 5km",
      rhythm: "daily",
      xp: 50,
      energy: 20,
      done: true,
    },
    {
      id: "run-weekly",
      lifeSkillId: "running",
      activity: "Long run",
      label: "Run 15km this week",
      rhythm: "weekly",
      xp: 100,
      energy: 0,
      done: false,
    },
    {
      id: "tennis-rally",
      lifeSkillId: "tennis",
      activity: "Court session",
      label: "Play 1 set of tennis",
      rhythm: "daily",
      xp: 50,
      energy: 20,
      done: false,
    },
    {
      id: "golf-range",
      lifeSkillId: "golf",
      activity: "Driving range",
      label: "Hit 50 range balls",
      rhythm: "daily",
      xp: 50,
      energy: 20,
      done: false,
    },
    {
      id: "survival-water",
      lifeSkillId: "survival",
      activity: "Hydration",
      label: "Drink 2L of water",
      rhythm: "daily",
      xp: 50,
      energy: 20,
      done: true,
    },
    {
      id: "cooking-meal",
      lifeSkillId: "cooking",
      activity: "Home kitchen",
      label: "Cook a real meal",
      rhythm: "daily",
      xp: 50,
      energy: 20,
      done: false,
    },
  ],
};

const SAMPLE_UNLOCKS: NonNullable<Unlocks> = {
  total: 9,
  unlocks: [
    { id: "breeding", name: "Breeding", level: 8, reached: true },
    { id: "locked-region", name: "Region 3", level: 10, reached: false },
  ],
};

const SAMPLE_FEED: NonNullable<Feed> = [
  {
    id: "log-1" as NonNullable<Feed>[number]["id"],
    who: "Jasper",
    lifeSkillId: "running",
    task: "Run 5km",
    xp: 50,
    loggedAt: Date.UTC(2026, 11, 27, 8, 30),
  },
  {
    id: "log-2" as NonNullable<Feed>[number]["id"],
    who: "Kristian",
    lifeSkillId: "cooking",
    task: "Cook a real meal",
    xp: 50,
    loggedAt: Date.UTC(2026, 11, 27, 7, 15),
  },
];

beforeEach(() => {
  vi.mocked(useQuery).mockReset();
  vi.mocked(useConvexAuth).mockReset();
  vi.mocked(useConvexAuth).mockReturnValue({ isLoading: false, isAuthenticated: true, isRefreshing: false });
});

describe("coreScreenStyles", () => {
  test("every custom pixel glyph is a valid 12x12 grid", () => {
    for (const [name, rows] of Object.entries(CORE_PIXEL_GLYPHS)) {
      expect(rows, name).toHaveLength(PIXEL_ICON_GRID);
      for (const row of rows) expect(row, name).toMatch(/^[#.]{12}$/);
    }
  });

  test("CoreScreenStyles mounts Daylight Shrine CSS with responsive 2-column laptop guild grid", () => {
    const out = renderToStaticMarkup(<CoreScreenStyles />);
    expect(out.startsWith("<style")).toBe(true);
    expect(out).toContain("data-ancestra-core-screens");
    expect(coreScreenCss).toContain("repeat(2, minmax(0, 1fr))");
    expect(coreScreenCss).toContain(".anc-core-timeline");
    expect(coreScreenCss).toContain(".anc-core-loader");
    expect(coreScreenCss).toContain("prefers-reduced-motion: reduce");
  });
});

describe("Game shell & Sunlit Shrine Loading Screen", () => {
  test("renders Sunlit Shrine Loading Screen with animated CreatureSprite while me loads", () => {
    serverSays({ me: undefined });
    const html = renderToStaticMarkup(<Game />);
    expect(html).toContain("anc-core-loader");
    expect(html).toContain("DAYLIGHT SHRINE");
    expect(html).toContain('data-class-id="emberoth"');
    expect(html).toContain("anc-creature--anim-idle");
    expect(read(html)).toContain("Opening the Sunlit Shrine");
    expect(read(html)).toContain("Loading…");
  });

  test("wires AppShell with server status (energy, totalLevel, displayName) when signed in", () => {
    serverSays({ me: SAMPLE_ME, tasks: SAMPLE_TASKS, unlocks: SAMPLE_UNLOCKS });
    const html = renderToStaticMarkup(<Game />);
    expect(html).toContain("data-ancestra-core-screens");
    expect(html).toContain('aria-label="Profile, Jasper"');
    expect(html).toContain('<span class="anc-status__num">60</span>');
    expect(html).toContain('<span class="anc-status__num">19</span>');
    expect(html).not.toContain("anc-frame--full-bleed");
    expect(read(html)).toContain("Jasper&#x27;s Quest Board");
  });

  test("enables fullBleed on AppShell when viewing the World screen", () => {
    serverSays({ me: SAMPLE_ME });
    const html = renderToStaticMarkup(<Game initialScreen="world" />);
    expect(html).toContain("anc-frame--full-bleed");
    expect(html).toContain('data-full-bleed="true"');
  });

  test("ShrineLoadingScreen renders standalone cleanly", () => {
    const html = renderToStaticMarkup(<ShrineLoadingScreen />);
    expect(html).toContain("anc-frame--focus");
    expect(html).toContain('role="status"');
  });

  test("renders SignInScreen when not loading and not authenticated", () => {
    vi.mocked(useConvexAuth).mockReturnValue({ isLoading: false, isAuthenticated: false, isRefreshing: false });
    serverSays({});
    const html = renderToStaticMarkup(<Game />);
    expect(read(html)).toContain("Sign in");
  });
});

describe("TasksScreen (RPG Quest Board & Live SkillLevelsPanel)", () => {
  test("shows a Daylight Shrine loading card while tasks are loading", () => {
    serverSays({ tasks: undefined, me: SAMPLE_ME });
    const html = renderToStaticMarkup(<TasksScreen />);
    expect(html).toContain("anc-core-loading-card");
    expect(read(html)).toContain("Loading…");
  });

  test("renders hero quest board, live server SkillLevelsPanel, all 5 guilds, exact tick aria-labels, and UnlocksCard", () => {
    serverSays({ tasks: SAMPLE_TASKS, me: SAMPLE_ME, unlocks: SAMPLE_UNLOCKS });
    const html = renderToStaticMarkup(<TasksScreen />);
    const text = read(html);

    // Daily Quest Board hero progress
    expect(text).toContain("DAILY QUEST BOARD");
    expect(text).toContain("DAY 2026-12-27");
    expect(text).toContain("2 / 5"); // daily sealed
    expect(text).toContain("2 / 6"); // total tasks ticked

    // Live server SkillLevelsPanel (#41): uses server me.totalLevel (19), never summing rows (4+3+99+2+1=109)
    expect(html).toContain("anc-skills");
    expect(html).toContain('<span class="anc-skills__total-value">19</span>');
    expect(text).toContain("Life Skill Mastery");

    // All 5 Skill Guild Cards + max-level badge + XP StatBars
    for (const skill of ["Running", "Tennis", "Golf", "Survival", "Cooking"]) {
      expect(text).toContain(skill);
      expect(html).toContain(`aria-label="${skill} XP"`);
    }
    expect(html).toContain("anc-badge--ex");
    expect(text).toContain("Max level reached");

    // Exact Tick / Done aria-label contract & reward badges
    expect(html).toContain('aria-label="Run 5km, done"');
    expect(html).toContain('aria-label="Tick Play 1 set of tennis"');
    expect(html).toContain('aria-label="Tick Run 15km this week"');
    expect(html).toContain("anc-core-tick-btn--done");
    expect(text).toContain("+50 XP");
    expect(text).toContain("+20 energy");
    expect(text).toContain("+100 XP");

    // Embedded Shrine Progression Ladder
    expect(text).toContain("Shrine Progression Ladder");
  });
});

describe("FeedScreen (Guild Chronicle & Adventure Log)", () => {
  test("shows a loading state while feed is loading", () => {
    serverSays({ feed: undefined });
    expect(read(renderToStaticMarkup(<FeedScreen />))).toContain("Loading…");
  });

  test("shows a warm Town Noticeboard empty state when nobody has ticked yet", () => {
    serverSays({ feed: [] });
    const html = renderToStaticMarkup(<FeedScreen />);
    const text = read(html);
    expect(html).toContain("anc-core-chronicle__empty");
    expect(text).toContain("Nobody has ticked anything yet.");
    expect(text).toContain("0 deeds");
  });

  test("renders timeline entries with avatar initials, skill guild badges, XP ribbons, and timestamps", () => {
    serverSays({ feed: SAMPLE_FEED });
    const html = renderToStaticMarkup(<FeedScreen />);
    const text = read(html);
    expect(html).toContain("anc-core-timeline");
    expect(html).toContain("anc-core-avatar-crest");
    expect(html).toContain(">J</span>");
    expect(html).toContain(">K</span>");
    expect(html).toContain("anc-core-skill-pill");
    expect(html).toContain("anc-core-xp-ribbon");
    expect(html).toContain("<time");
    expect(text).toContain("Jasper");
    expect(text).toContain("Running");
    expect(text).toContain("Run 5km");
    expect(text).toContain("Kristian");
    expect(text).toContain("Cooking");
    expect(text).toContain("+50 XP");
    expect(text).toContain("2 deeds");
    expect(text).toContain("2 travelers");
  });
});

describe("UnlocksCard (Milestone Shrine Ladder)", () => {
  test("renders nothing while unlock data is loading", () => {
    serverSays({ unlocks: undefined });
    expect(renderToStaticMarkup(<UnlocksCard />)).toBe("");
  });

  test("renders total level crest, next milestone progress bar, and Reached vs Locked plaques", () => {
    serverSays({ unlocks: SAMPLE_UNLOCKS });
    const html = renderToStaticMarkup(<UnlocksCard />);
    const text = read(html);
    expect(text).toContain("Total level 9");
    expect(text).toContain("1 / 2 reached");
    expect(text).toContain("NEXT MILESTONE");
    expect(text).toContain("Region 3");
    expect(text).toContain("1 lv to go");
    expect(html).toContain('aria-label="Progress toward Region 3"');
    expect(html).toContain("anc-core-milestone--reached");
    expect(html).toContain("anc-core-milestone--locked");
    expect(html).toContain("anc-core-milestone--next");
    expect(html).toContain("anc-badge--success");
    expect(html).toContain("anc-badge--locked");
    expect(text).toContain("Reached");
    expect(text).toContain("Locked");
  });

  test("shows celebratory banner when every milestone is reached", () => {
    serverSays({
      unlocks: {
        total: 15,
        unlocks: [
          { id: "breeding", name: "Breeding", level: 8, reached: true },
          { id: "locked-region", name: "Region 3", level: 10, reached: true },
        ],
      },
    });
    const html = renderToStaticMarkup(<UnlocksCard />);
    expect(html).toContain("anc-core-unlocks__complete");
    expect(read(html)).toContain("All total-level milestones reached!");
    expect(read(html)).toContain("2 / 2 reached");
  });
});
