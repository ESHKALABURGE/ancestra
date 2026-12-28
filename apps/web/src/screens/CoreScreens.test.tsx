import { useConvexAuth, useQuery } from "convex/react";
import { getFunctionName, type FunctionReference, type FunctionReturnType } from "convex/server";
import { isValidElement, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, test, vi } from "vitest";
import type { api } from "../../../../convex/_generated/api";
import { AppShell, NotificationsDrawer, PIXEL_ICON_GRID } from "../ui-kit";
import { CORE_PIXEL_GLYPHS, coreScreenCss, CoreScreenStyles } from "./coreScreenStyles";
import type { EndedFight } from "./EndedFights";
import { FeedScreen, type FeedEntry } from "./FeedScreen";
import { Game, GameShellView, ShrineLoadingScreen } from "./Game";
import { readNotifications } from "./keptIds";
import { destinationForNotification, notificationsFromFeed } from "./notifications";
import {
  filterTasksBySkill,
  nextTabFromKey,
  PRIMARY_TABS,
  TasksBoardView,
  tasksForTab,
  TasksScreen,
  type QuestBoardTab,
  type SkillFilter,
} from "./TasksScreen";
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
  endedFights?: EndedFight[];
}

const serverSays = (state: ServerState) =>
  vi.mocked(useQuery).mockImplementation(((question: FunctionReference<"query">, args?: unknown) => {
    if (args === "skip") return undefined;
    const name = getFunctionName(question);
    if (name === "players:me") return state.me;
    if (name === "tasks:list") return state.tasks;
    if (name === "feed:latest") return state.feed;
    if (name === "unlocks:list") return state.unlocks;
    if (name === "errors:latest") return null;
    if (name === "record:mine") return null;
    if (name === "disputed:mine") return null;
    if (name === "fights:endedWithoutYou") return state.endedFights ?? [];
    if (name === "walk:here" || name === "battles:view" || name === "walk:worldMap" || name === "capture:waiting") {
      return undefined;
    }
    throw new Error(`Unexpected query in CoreScreens.test.tsx: ${name}`);
  }) as typeof useQuery);

const read = (html: string) => html.replace(/<!-- -->/g, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");

function collectElements(node: unknown, out: ReactElement[] = []): ReactElement[] {
  if (Array.isArray(node)) {
    for (const child of node) collectElements(child, out);
  } else if (isValidElement(node)) {
    out.push(node);
    const props = node.props as { children?: unknown };
    collectElements(props.children, out);
  }
  return out;
}

const SAMPLE_ME: NonNullable<Me> = {
  displayName: "Jasper",
  day: "2026-12-27",
  energy: 60,
  resetsAt: Date.parse("2026-12-28T19:00:00Z"),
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
      id: "run-monthly",
      lifeSkillId: "running",
      activity: "Endurance goal",
      label: "Run 60km this month",
      rhythm: "monthly",
      xp: 200,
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
    { id: "locked-region", name: "Underglow", level: 10, reached: false },
  ],
};

const SAMPLE_FEED: NonNullable<Feed> = [
  {
    id: "log-1" as FeedEntry["id"],
    who: "Jasper",
    lifeSkillId: "running",
    task: "Run 5km",
    xp: 50,
    energy: 20,
    loggedAt: Date.UTC(2026, 11, 27, 8, 30),
    mine: true,
    removed: false,
    canObject: false,
    objections: [],
  },
  {
    id: "log-2" as FeedEntry["id"],
    who: "Kristian",
    lifeSkillId: "cooking",
    task: "Cook a real meal",
    xp: 50,
    energy: 20,
    loggedAt: Date.UTC(2026, 11, 27, 7, 15),
    mine: false,
    removed: false,
    canObject: true,
    objections: [
      {
        id: "obj-1" as FeedEntry["objections"][number]["id"],
        who: "Justin",
        reason: "Takeout box was visible.",
        mine: false,
        reply: "That was only the dessert!",
      },
    ],
  },
];

let keptStorage: Map<string, string>;

beforeEach(() => {
  keptStorage = new Map();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => keptStorage.get(key) ?? null,
    setItem: (key: string, value: string) => void keptStorage.set(key, value),
  });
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

  test("CoreScreenStyles mounts Daylight Shrine CSS with zero-scroll tabbed quest chronicle and 2-column laptop grid", () => {
    const out = renderToStaticMarkup(<CoreScreenStyles />);
    expect(out.startsWith("<style")).toBe(true);
    expect(out).toContain("data-ancestra-core-screens");
    expect(coreScreenCss).toContain("repeat(2, minmax(0, 1fr))");
    expect(coreScreenCss).toContain(".anc-qb");
    expect(coreScreenCss).toContain(".anc-qb-tabs");
    expect(coreScreenCss).toContain(".anc-qb-subtabs");
    expect(coreScreenCss).toContain(".anc-core-timeline");
    expect(coreScreenCss).toContain(".anc-core-objection");
    expect(coreScreenCss).toContain(".anc-core-loader");
    expect(coreScreenCss).toContain("prefers-reduced-motion: reduce");
  });
});

describe("Game shell & Sunlit Shrine Loading Screen", () => {
  test("the top bar counts down to the moment the server gave", () => {
    vi.useFakeTimers({ now: SAMPLE_ME.resetsAt - (4 * 60 + 5) * 60_000, toFake: ["Date"] });
    serverSays({ me: SAMPLE_ME, tasks: null, feed: [], unlocks: null });
    expect(read(renderToStaticMarkup(<Game />))).toMatch(/Resets in\s*4h 05m/);
    vi.setSystemTime(SAMPLE_ME.resetsAt);
    expect(read(renderToStaticMarkup(<Game />))).toMatch(/Resets in\s*now/);
    vi.useRealTimers();
  });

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

  test("wires AppShell with server status, EndedFights, and Quest Chronicle when signed in", () => {
    serverSays({
      me: SAMPLE_ME,
      tasks: SAMPLE_TASKS,
      unlocks: SAMPLE_UNLOCKS,
      endedFights: [
        {
          about: "fight",
          id: "ended-1",
          kind: "wild",
          endedAt: Date.UTC(2026, 11, 27, 9, 0),
          entryEnergy: 0,
        },
      ],
    });
    const html = renderToStaticMarkup(<Game />);
    expect(html).toContain("data-ancestra-core-screens");
    expect(html).toContain('aria-label="Profile, Jasper"');
    expect(html).toContain('<span class="anc-status__num">60</span>');
    expect(html).toContain('<span class="anc-status__num">19</span>');
    expect(html).not.toContain("anc-frame--full-bleed");
    expect(read(html)).toContain("Your wild fight ended");
    expect(read(html)).toContain("Quest Chronicle");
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

describe("Notifications wiring (#122, D-13)", () => {
  const NOTIFY_FEED: NonNullable<Feed> = [
    {
      id: "log-mine" as FeedEntry["id"],
      who: "Jasper",
      lifeSkillId: "running",
      task: "Run 5km",
      xp: 50,
      energy: 20,
      loggedAt: Date.UTC(2026, 11, 27, 9, 0),
      mine: true,
      removed: false,
      canObject: false,
      objections: [
        {
          id: "obj-on-mine" as FeedEntry["objections"][number]["id"],
          who: "Kristian",
          reason: "GPS split looked short.",
          mine: false,
          reply: null,
        },
      ],
    },
    {
      id: "log-theirs" as FeedEntry["id"],
      who: "Justin",
      lifeSkillId: "cooking",
      task: "Cook a real meal",
      xp: 50,
      energy: 20,
      loggedAt: Date.UTC(2026, 11, 27, 8, 0),
      mine: false,
      removed: false,
      canObject: false,
      objections: [
        {
          id: "obj-by-me-replied" as FeedEntry["objections"][number]["id"],
          who: "Jasper",
          reason: "Was that takeout?",
          mine: true,
          reply: "Homemade pasta from scratch!",
        },
        {
          id: "obj-by-me-unreplied" as FeedEntry["objections"][number]["id"],
          who: "Jasper",
          reason: "Waiting for answer.",
          mine: true,
          reply: null,
        },
        {
          id: "obj-by-other" as FeedEntry["objections"][number]["id"],
          who: "Jason",
          reason: "Other player objection.",
          mine: false,
          reply: "Not my objection.",
        },
      ],
    },
  ];

  test("notificationsFromFeed maps server objections on your entries and replies to your objections", () => {
    expect(notificationsFromFeed(undefined, [])).toBeUndefined();
    expect(notificationsFromFeed(null, [])).toBeUndefined();
    expect(notificationsFromFeed([], [])).toEqual([]);

    const items = notificationsFromFeed(NOTIFY_FEED, ["objection:obj-on-mine"]);
    expect(items).toEqual([
      {
        id: "objection:obj-on-mine",
        kind: "objection",
        who: "Kristian",
        task: "Run 5km",
        text: "GPS split looked short.",
        at: Date.UTC(2026, 11, 27, 9, 0),
        unread: false,
      },
      {
        id: "reply:obj-by-me-replied",
        kind: "reply",
        who: "Justin",
        task: "Cook a real meal",
        text: "Homemade pasta from scratch!",
        at: Date.UTC(2026, 11, 27, 8, 0),
        unread: true,
      },
    ]);
    expect(destinationForNotification({ kind: "objection" })).toBe("feed");
    expect(destinationForNotification({ kind: "reply" })).toBe("feed");
    expect(destinationForNotification({ kind: "challenge" })).toBe("pvp");
  });

  test("GameShellView wires the StatusBar bell to NotificationsDrawer with live server items and read actions", () => {
    const onNavigate = vi.fn();
    const onOpenNotifications = vi.fn();
    const onCloseNotifications = vi.fn();
    const onSelectNotification = vi.fn();
    const onMarkAllRead = vi.fn();
    const items = notificationsFromFeed(NOTIFY_FEED, [])!;

    const tree = GameShellView({
      screen: "tasks",
      me: SAMPLE_ME,
      notifications: items,
      notificationsOpen: true,
      onNavigate,
      onOpenNotifications,
      onCloseNotifications,
      onSelectNotification,
      onMarkAllRead,
    });
    const elements = collectElements(tree);
    const shell = elements.find((el) => el.type === AppShell);
    const drawer = elements.find((el) => el.type === NotificationsDrawer);
    expect(shell).toBeDefined();
    expect(drawer).toBeDefined();

    const shellProps = shell!.props as {
      onOpenNotifications?: () => void;
      notificationsOpen?: boolean;
      status?: { unreadCount?: number };
    };
    expect(shellProps.notificationsOpen).toBe(true);
    expect(shellProps.status?.unreadCount).toBe(2);
    shellProps.onOpenNotifications?.();
    expect(onOpenNotifications).toHaveBeenCalledOnce();

    const drawerProps = drawer!.props as {
      open: boolean;
      items?: typeof items;
      onClose: () => void;
      onSelect?: (item: (typeof items)[number]) => void;
      onMarkAllRead?: () => void;
    };
    expect(drawerProps.open).toBe(true);
    expect(drawerProps.items).toEqual(items);
    drawerProps.onSelect?.(items[0]);
    expect(onSelectNotification).toHaveBeenCalledWith(items[0]);
    drawerProps.onMarkAllRead?.();
    expect(onMarkAllRead).toHaveBeenCalledOnce();
    drawerProps.onClose();
    expect(onCloseNotifications).toHaveBeenCalledOnce();
  });

  test("Game shows unread count on the bell, opens NotificationsDrawer with live server items, and distinguishes read from unread", () => {
    serverSays({ me: SAMPLE_ME, tasks: SAMPLE_TASKS, feed: NOTIFY_FEED, unlocks: SAMPLE_UNLOCKS });

    const closedHtml = renderToStaticMarkup(<Game />);
    expect(closedHtml).toContain('aria-label="Notifications, 2 unread"');
    expect(closedHtml).toContain('<span class="anc-iconbtn__count" aria-hidden="true">2</span>');
    expect(closedHtml).not.toContain('role="dialog"');

    const openHtml = renderToStaticMarkup(<Game initialNotificationsOpen />);
    expect(openHtml).toContain('role="dialog" aria-modal="true" aria-label="Notifications"');
    expect(openHtml).toContain("Kristian objected to your Run 5km");
    expect(openHtml).toContain("GPS split looked short.");
    expect(openHtml).toContain("Justin replied to your objection on Cook a real meal");
    expect(openHtml).toContain("Homemade pasta from scratch!");
    expect(openHtml.match(/anc-notif--unread/g)).toHaveLength(2);
    expect(openHtml).toContain("Mark all read");
    expect(read(openHtml)).not.toContain("Other player objection.");

    readNotifications.add("objection:obj-on-mine");
    const oneReadHtml = renderToStaticMarkup(<Game initialNotificationsOpen />);
    expect(oneReadHtml).toContain('aria-label="Notifications, 1 unread"');
    expect(oneReadHtml.match(/anc-notif--unread/g)).toHaveLength(1);
    expect(oneReadHtml).toContain("Kristian objected to your Run 5km");

    readNotifications.addMany(["objection:obj-on-mine", "reply:obj-by-me-replied"]);
    const allReadHtml = renderToStaticMarkup(<Game initialNotificationsOpen />);
    expect(allReadHtml).toContain('aria-label="Notifications"');
    expect(allReadHtml).not.toContain("anc-iconbtn__count");
    expect(allReadHtml).not.toContain("anc-notif--unread");
    expect(allReadHtml).not.toContain("Mark all read");
    expect(allReadHtml).toContain("Justin replied to your objection on Cook a real meal");

    const paneHtml = renderToStaticMarkup(<Game initialScreen="notifications" />);
    expect(paneHtml).toContain("Shrine Bell &amp; Notices");
    expect(paneHtml).toContain("Kristian objected to your Run 5km");
  });
});

describe("TasksScreen (Zero-Scroll Multi-Tier Tabbed Quest Chronicle)", () => {
  test("shows a Daylight Shrine loading card while tasks are loading", () => {
    serverSays({ tasks: undefined, me: SAMPLE_ME });
    const html = renderToStaticMarkup(<TasksScreen />);
    expect(html).toContain("anc-core-loading-card");
    expect(read(html)).toContain("Loading…");
  });

  test("defaults to Dailies tab with compact header strip, Tier-1 primary tabs, Tier-2 skill filter bar, and daily quest cards", () => {
    serverSays({ tasks: SAMPLE_TASKS, me: SAMPLE_ME, unlocks: SAMPLE_UNLOCKS });
    const html = renderToStaticMarkup(<TasksScreen />);
    const text = read(html);

    // Compact Header Strip
    expect(html).toContain('data-quest-board="tabbed"');
    expect(text).toContain("Quest Chronicle");
    expect(text).toContain("Jasper • Day 2026-12-27");
    expect(text).toContain("+40 Energy");
    expect(text).toContain("+100 XP");
    expect(text).toContain("2/5 Active");

    // Tier-1 Primary Category Nav Bar (role="tablist")
    expect(html).toContain('role="tablist" aria-label="Quest categories"');
    expect(html).toContain('id="anc-qb-tab-dailies" aria-selected="true"');
    expect(text).toContain("Dailies 2/5");
    expect(text).toContain("Weeklies 0/1");
    expect(text).toContain("Monthlies 0/1");
    expect(text).toContain("Quests 0");
    expect(text).toContain("Skills &amp; Unlocks Lv 19");

    // Tier-2 Sub-Navigation Skill Filter Bar
    expect(html).toContain('role="tablist" aria-label="Filter quests by life skill"');
    expect(html).toContain('id="anc-qb-skill-all" aria-selected="true"');
    for (const skill of ["Running", "Tennis", "Golf", "Survival", "Cooking"]) {
      expect(text).toContain(skill);
    }
    expect(text).toContain("All 2/5");
    expect(text).toContain("Running 1/1");
    expect(text).toContain("Tennis 0/1");

    // Daily tasks visible with exact Tick / Done aria-labels; weekly/monthly/unlocks tucked in their tabs
    expect(html).toContain('aria-label="Run 5km, done"');
    expect(html).toContain('aria-label="Tick Play 1 set of tennis"');
    expect(html).toContain('aria-label="Tick Hit 50 range balls"');
    expect(html).toContain('aria-label="Drink 2L of water, done"');
    expect(html).toContain('aria-label="Tick Cook a real meal"');
    expect(html).toContain("anc-core-tick-btn--done");
    expect(html).not.toContain('aria-label="Tick Run 15km this week"');
    expect(html).not.toContain('aria-label="Tick Run 60km this month"');
    expect(text).not.toContain("Shrine Progression Ladder");
  });

  test("keeps Quest Chronicle header stable while me is still loading", () => {
    serverSays({ tasks: SAMPLE_TASKS, me: undefined });
    const html = renderToStaticMarkup(<TasksScreen />);
    const text = read(html);
    expect(text).toContain("Quest Chronicle");
    expect(text).toContain("Sunlit Shrine Board");
  });

  test("switches cleanly across Weeklies, Monthlies, Quests, and Skills & Unlocks tabs", () => {
    serverSays({ tasks: SAMPLE_TASKS, me: SAMPLE_ME, unlocks: SAMPLE_UNLOCKS });

    // Weeklies tab
    const weekliesHtml = renderToStaticMarkup(<TasksScreen initialTab="weeklies" />);
    expect(weekliesHtml).toContain('id="anc-qb-tab-weeklies" aria-selected="true"');
    expect(weekliesHtml).toContain('aria-label="Tick Run 15km this week"');
    expect(weekliesHtml).not.toContain('aria-label="Run 5km, done"');
    expect(read(weekliesHtml)).toContain("+100 XP");
    expect(read(weekliesHtml)).toContain("XP milestone");

    // Monthlies tab (with task)
    const monthliesHtml = renderToStaticMarkup(<TasksScreen initialTab="monthlies" />);
    expect(monthliesHtml).toContain('id="anc-qb-tab-monthlies" aria-selected="true"');
    expect(monthliesHtml).toContain('aria-label="Tick Run 60km this month"');
    expect(read(monthliesHtml)).toContain("+200 XP");

    // Monthlies tab (empty state when no monthly tasks exist)
    serverSays({
      tasks: { ...SAMPLE_TASKS, tasks: SAMPLE_TASKS.tasks.filter((t) => t.rhythm !== "monthly") },
      me: SAMPLE_ME,
      unlocks: SAMPLE_UNLOCKS,
    });
    const emptyMonthlies = renderToStaticMarkup(<TasksScreen initialTab="monthlies" />);
    expect(read(emptyMonthlies)).toContain("No Monthlies Posted Yet");
    expect(read(emptyMonthlies)).toContain("View Daily Deeds");

    // Quests tab (tasteful empty state, no Tier-2 skill filter bar)
    serverSays({ tasks: SAMPLE_TASKS, me: SAMPLE_ME, unlocks: SAMPLE_UNLOCKS });
    const questsHtml = renderToStaticMarkup(<TasksScreen initialTab="quests" />);
    expect(questsHtml).toContain('id="anc-qb-tab-quests" aria-selected="true"');
    expect(questsHtml).not.toContain('aria-label="Filter quests by life skill"');
    expect(read(questsHtml)).toContain("Guild Quests Open Soon");
    expect(read(questsHtml)).toContain("View Daily Deeds");

    // Skills & Unlocks tab (houses live server SkillLevelsPanel + UnlocksCard)
    const skillsHtml = renderToStaticMarkup(<TasksScreen initialTab="skills" />);
    const skillsText = read(skillsHtml);
    expect(skillsHtml).toContain('id="anc-qb-tab-skills" aria-selected="true"');
    expect(skillsHtml).not.toContain('aria-label="Filter quests by life skill"');
    expect(skillsHtml).toContain("anc-skills");
    // Uses server me.totalLevel (19), never summing skill rows (4+3+99+2+1=109)
    expect(skillsHtml).toContain('<span class="anc-skills__total-value">19</span>');
    expect(skillsText).toContain("Life Skill Mastery");
    expect(skillsHtml).toContain("anc-badge--ex");
    expect(skillsText).toContain("Max level reached");
    expect(skillsText).toContain("Shrine Progression Ladder");
  });

  test("filters active quests by Tier-2 skill sub-tabs and renders inline Guild Mastery focus strip", () => {
    serverSays({ tasks: SAMPLE_TASKS, me: SAMPLE_ME, unlocks: SAMPLE_UNLOCKS });

    // Filtered to Tennis inside Dailies
    const tennisHtml = renderToStaticMarkup(<TasksScreen initialTab="dailies" initialSkill="tennis" />);
    const tennisText = read(tennisHtml);
    expect(tennisHtml).toContain('id="anc-qb-skill-tennis" aria-selected="true"');
    expect(tennisHtml).toContain('aria-label="Tennis XP"');
    expect(tennisText).toContain("Court Rally Guild");
    expect(tennisHtml).toContain('aria-label="Tick Play 1 set of tennis"');
    expect(tennisHtml).not.toContain('aria-label="Run 5km, done"');
    expect(tennisHtml).not.toContain('aria-label="Tick Cook a real meal"');

    // Filtered to max-level Golf inside Dailies
    const golfHtml = renderToStaticMarkup(<TasksScreen initialTab="dailies" initialSkill="golf" />);
    expect(golfHtml).toContain('aria-label="Golf XP"');
    expect(golfHtml).toContain("anc-badge--ex");
    expect(read(golfHtml)).toContain("Max level reached");

    // Filtered to a skill with 0 tasks in Weeklies -> shows recovery CTA to view all Weeklies
    const emptyWeeklySkill = renderToStaticMarkup(<TasksScreen initialTab="weeklies" initialSkill="tennis" />);
    expect(read(emptyWeeklySkill)).toContain("No weeklies for Tennis yet");
    expect(read(emptyWeeklySkill)).toContain("Show all Weeklies");
  });

  test("handles Tier-1 tab clicks, Tier-2 skill sub-tab clicks, and task ticking inside filtered tabs", () => {
    const onTabChange = vi.fn();
    const onSkillChange = vi.fn();
    const onTick = vi.fn();

    const tree = TasksBoardView({
      list: SAMPLE_TASKS,
      me: SAMPLE_ME,
      activeTab: "dailies",
      selectedSkill: "tennis",
      sending: [],
      message: "",
      onTabChange,
      onSkillChange,
      onTick,
    });
    const elements = collectElements(tree);

    // Click Tier-1 tabs
    const weekliesTab = elements.find((el) => (el.props as { id?: string }).id === "anc-qb-tab-weeklies");
    const skillsTab = elements.find((el) => (el.props as { id?: string }).id === "anc-qb-tab-skills");
    expect(weekliesTab).toBeDefined();
    expect(skillsTab).toBeDefined();
    (weekliesTab!.props as { onClick: () => void }).onClick();
    (skillsTab!.props as { onClick: () => void }).onClick();
    expect(onTabChange).toHaveBeenNthCalledWith(1, "weeklies");
    expect(onTabChange).toHaveBeenNthCalledWith(2, "skills");

    // Click Tier-2 skill filter pills
    const allPill = elements.find((el) => (el.props as { id?: string }).id === "anc-qb-skill-all");
    const runningPill = elements.find((el) => (el.props as { id?: string }).id === "anc-qb-skill-running");
    expect(allPill).toBeDefined();
    expect(runningPill).toBeDefined();
    (allPill!.props as { onClick: () => void }).onClick();
    (runningPill!.props as { onClick: () => void }).onClick();
    expect(onSkillChange).toHaveBeenNthCalledWith(1, "all");
    expect(onSkillChange).toHaveBeenNthCalledWith(2, "running");

    // Click Tick inside filtered Tennis tab
    const tickButton = elements.find(
      (el) => (el.props as { "aria-label"?: string })["aria-label"] === "Tick Play 1 set of tennis",
    );
    expect(tickButton).toBeDefined();
    expect((tickButton!.props as { disabled?: boolean }).disabled).toBe(false);
    (tickButton!.props as { onClick: () => void }).onClick();
    expect(onTick).toHaveBeenCalledWith("tennis-rally");

    // Verify done and sending tasks stay disabled
    const doneTree = TasksBoardView({
      list: SAMPLE_TASKS,
      me: SAMPLE_ME,
      activeTab: "dailies",
      selectedSkill: "all",
      sending: ["tennis-rally"],
      message: "",
      onTabChange,
      onSkillChange,
      onTick,
    });
    const doneElements = collectElements(doneTree);
    const doneBtn = doneElements.find((el) => (el.props as { "aria-label"?: string })["aria-label"] === "Run 5km, done");
    const sendingBtn = doneElements.find(
      (el) => (el.props as { "aria-label"?: string })["aria-label"] === "Tick Play 1 set of tennis",
    );
    expect((doneBtn!.props as { disabled?: boolean }).disabled).toBe(true);
    expect((sendingBtn!.props as { disabled?: boolean }).disabled).toBe(true);
  });

  test("pure filter and keyboard roving tab helpers behave deterministically", () => {
    expect(tasksForTab(SAMPLE_TASKS.tasks, "dailies")).toHaveLength(5);
    expect(tasksForTab(SAMPLE_TASKS.tasks, "weeklies")).toHaveLength(1);
    expect(tasksForTab(SAMPLE_TASKS.tasks, "monthlies")).toHaveLength(1);
    expect(tasksForTab(SAMPLE_TASKS.tasks, "quests")).toHaveLength(0);
    expect(filterTasksBySkill(tasksForTab(SAMPLE_TASKS.tasks, "dailies"), "all")).toHaveLength(5);
    expect(filterTasksBySkill(tasksForTab(SAMPLE_TASKS.tasks, "dailies"), "cooking").map((t) => t.id)).toEqual([
      "cooking-meal",
    ]);

    const ids: readonly QuestBoardTab[] = PRIMARY_TABS.map((t) => t.id);
    expect(nextTabFromKey(ids, "dailies", "ArrowRight")).toBe("weeklies");
    expect(nextTabFromKey(ids, "skills", "ArrowRight")).toBe("dailies");
    expect(nextTabFromKey(ids, "dailies", "ArrowLeft")).toBe("skills");
    expect(nextTabFromKey(ids, "weeklies", "Home")).toBe("dailies");
    expect(nextTabFromKey(ids, "weeklies", "End")).toBe("skills");
    expect(nextTabFromKey(ids, "weeklies", "Enter")).toBeNull();
  });
});

describe("FeedScreen (Guild Chronicle, Adventure Log & Honesty Controls)", () => {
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

  test("renders timeline entries with avatar crests, skill guild badges, XP ribbons, honesty buttons, objections, and replies", () => {
    serverSays({ feed: SAMPLE_FEED });
    const html = renderToStaticMarkup(<FeedScreen />);
    const text = read(html);
    expect(html).toContain("anc-core-timeline");
    expect(html).toContain("anc-core-avatar-crest");
    expect(html).toContain(">J</span>");
    expect(html).toContain(">K</span>");
    expect(html).toContain("anc-core-skill-pill");
    expect(html).toContain("anc-core-xp-ribbon");
    expect(html).toContain("anc-core-objections");
    expect(html).toContain("anc-core-objection__reply");
    expect(html).toContain("<time");
    expect(text).toContain("Jasper");
    expect(text).toContain("Running");
    expect(text).toContain("Run 5km");
    expect(text).toContain("Kristian");
    expect(text).toContain("Cooking");
    expect(text).toContain("+50 XP");
    expect(text).toContain("2 deeds");
    expect(text).toContain("2 travelers");
    expect(text).toContain("Takeout box was visible.");
    expect(text).toContain("Kristian replied: That was only the dessert!");
  });

  test("styles removed entries with Removed badge and muted card styling", () => {
    serverSays({
      feed: [{ ...SAMPLE_FEED[0], removed: true, objections: [] }],
    });
    const html = renderToStaticMarkup(<FeedScreen />);
    expect(html).toContain("anc-core-entry--removed");
    expect(html).toContain("anc-core-removed-badge");
    expect(read(html)).toContain("Run 5km (Running) Removed");
    expect(read(html)).not.toContain("XP");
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
    expect(text).toContain("Underglow");
    expect(text).toContain("1 lv to go");
    expect(html).toContain('aria-label="Progress toward Underglow"');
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
          { id: "locked-region", name: "Underglow", level: 10, reached: true },
        ],
      },
    });
    const html = renderToStaticMarkup(<UnlocksCard />);
    expect(html).toContain("anc-core-unlocks__complete");
    expect(read(html)).toContain("All total-level milestones reached!");
    expect(read(html)).toContain("2 / 2 reached");
  });
});

describe("Copy hygiene (zero em dashes)", () => {
  test("user-facing copy in TasksScreen, FeedScreen, UnlocksCard, and Game contains zero em dashes", () => {
    serverSays({ me: SAMPLE_ME, tasks: SAMPLE_TASKS, feed: SAMPLE_FEED, unlocks: SAMPLE_UNLOCKS });
    const tabs: readonly QuestBoardTab[] = ["dailies", "weeklies", "monthlies", "quests", "skills"];
    const skills: readonly SkillFilter[] = ["all", "running", "tennis"];

    for (const tab of tabs) {
      expect(read(renderToStaticMarkup(<TasksScreen initialTab={tab} />)), `TasksScreen:${tab}`).not.toContain("\u2014");
    }
    for (const skill of skills) {
      expect(read(renderToStaticMarkup(<TasksScreen initialTab="dailies" initialSkill={skill} />)), `TasksScreen:${skill}`).not.toContain("\u2014");
    }
    expect(read(renderToStaticMarkup(<FeedScreen />))).not.toContain("\u2014");
    expect(read(renderToStaticMarkup(<UnlocksCard />))).not.toContain("\u2014");
    expect(read(renderToStaticMarkup(<ShrineLoadingScreen />))).not.toContain("\u2014");
    const noticesHtml = renderToStaticMarkup(<Game initialScreen="notifications" />);
    const mainNotices = noticesHtml.match(/<main[\s\S]*<\/main>/)?.[0] ?? "";
    expect(mainNotices).toContain("Shrine Bell");
    expect(read(mainNotices.replace(/<style[\s\S]*?<\/style>/g, ""))).not.toContain("\u2014");
  });
});
