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
import { RoadBar } from "./RoadBar";
import { TasksScreen } from "./TasksScreen";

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

  test("CoreScreenStyles mounts Daylight Shrine CSS for the feed and the loader", () => {
    const out = renderToStaticMarkup(<CoreScreenStyles />);
    expect(out.startsWith("<style")).toBe(true);
    expect(out).toContain("data-ancestra-core-screens");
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

  test("wires AppShell with server status, EndedFights, and the Tasks screen when signed in", () => {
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
    expect(html).not.toContain("anc-frame--full-bleed");
    expect(read(html)).toContain("Your wild fight ended");
    expect(read(html)).toContain("Today");
    // The total level leads the road on the Tasks screen, not the header.
    expect(html).toContain("<span>Total level</span> <b>9</b>");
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

describe("Copy hygiene (zero em dashes)", () => {
  test("user-facing copy in TasksScreen, FeedScreen, RoadBar, and Game contains zero em dashes", () => {
    serverSays({ me: SAMPLE_ME, tasks: SAMPLE_TASKS, feed: SAMPLE_FEED, unlocks: SAMPLE_UNLOCKS });
    for (const skill of [null, "running", "tennis"]) {
      expect(read(renderToStaticMarkup(<TasksScreen initialSkill={skill} />)), `TasksScreen:${skill}`).not.toContain("\u2014");
    }
    expect(read(renderToStaticMarkup(<FeedScreen />))).not.toContain("\u2014");
    expect(read(renderToStaticMarkup(<RoadBar />))).not.toContain("\u2014");
    expect(read(renderToStaticMarkup(<ShrineLoadingScreen />))).not.toContain("\u2014");
    const noticesHtml = renderToStaticMarkup(<Game initialScreen="notifications" />);
    const mainNotices = noticesHtml.match(/<main[\s\S]*<\/main>/)?.[0] ?? "";
    expect(mainNotices).toContain("Shrine Bell");
    expect(read(mainNotices.replace(/<style[\s\S]*?<\/style>/g, ""))).not.toContain("\u2014");
  });
});
