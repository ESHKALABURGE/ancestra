import { useConvexAuth, useQuery } from "convex/react";
import { getFunctionName, type FunctionReference, type FunctionReturnType } from "convex/server";
import { isValidElement, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeAll, beforeEach, describe, expect, test, vi } from "vitest";
import type { api } from "../../../../convex/_generated/api";
import { AppShell, AppShellView, StatusBar } from "../ui-kit";
import { Game, GameShellView, loadEveryPage } from "./Game";
import {
  buildProfileView,
  ProfileScreen,
  ProfileScreenView,
  resolveServerDisputed,
  type ServerProfilePlayer,
} from "./ProfileScreen";
import {
  mountProfileScreenStyles,
  PROFILE_STYLE_ID,
  profileScreenCss,
} from "./profileScreenStyles";

const signOutMock = vi.fn();

vi.mock("convex/react", () => ({
  useConvexAuth: vi.fn(),
  useQuery: vi.fn(),
  useMutation: vi.fn(() => Object.assign(vi.fn(), { withOptimisticUpdate: () => vi.fn() })),
}));
vi.mock("@convex-dev/auth/react", () => ({
  useAuthActions: () => ({ signOut: signOutMock }),
}));
vi.mock("@convex-dev/auth/methods/username-password/react", () => ({
  useSignInWithUsernamePassword: () => ({ signIn: vi.fn(), pending: false }),
  useSignUpWithUsernamePassword: () => ({ signUp: vi.fn(), pending: false }),
}));

type Me = FunctionReturnType<typeof api.players.me>;
type TaskList = FunctionReturnType<typeof api.tasks.list>;
type RecordResult = FunctionReturnType<typeof api.record.mine>;
type DisputedResult = FunctionReturnType<typeof api.disputed.mine>;
type ErrorsResult = FunctionReturnType<typeof api.errors.latest>;

interface ServerState {
  me?: Me | ServerProfilePlayer | null;
  tasks?: TaskList;
  record?: RecordResult;
  recordOfPlayer?: Record<string, RecordResult>;
  disputedMine?: DisputedResult;
  disputedOfPlayer?: Record<string, DisputedResult>;
  errorsLatest?: ErrorsResult;
}

const serverSays = (state: ServerState) =>
  vi.mocked(useQuery).mockImplementation(((question: FunctionReference<"query">, args?: unknown) => {
    if (args === "skip") return undefined;
    const name = getFunctionName(question);
    if (name === "players:me") return state.me;
    if (name === "faces:all") return null;
    if (name === "tasks:list") return state.tasks;
    if (name === "record:mine") return state.record ?? null;
    if (name === "record:ofPlayer") {
      const id = (args as { playerId?: string } | undefined)?.playerId ?? "";
      return state.recordOfPlayer?.[id] ?? null;
    }
    if (name === "disputed:mine") return state.disputedMine;
    if (name === "disputed:ofPlayer") {
      const id = (args as { playerId?: string } | undefined)?.playerId ?? "";
      return state.disputedOfPlayer?.[id];
    }
    if (name === "objections:forMe") return [];
    if (name === "challenges:mine") return null;
    if (name === "fights:endedWithoutYou") return [];
    if (name === "errors:latest") return state.errorsLatest ?? null;
    if (name === "testTools:mine") return null;
    if (name === "tournaments:current") return null;
    if (name === "unlocks:list" || name === "walk:worldMap") return null;
    throw new Error(`Unexpected query in ProfileScreen.test.tsx: ${name}`);
  }) as typeof useQuery);

const read = (html: string) => html.replace(/<!-- -->/g, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");

const disputedPart = (html: string) => {
  const at = html.indexOf("<dt>Disputed</dt>");
  expect(at, "expected the disputed percentage in the rendered HTML").toBeGreaterThan(-1);
  return html.slice(at);
};

function collectElements(node: unknown, out: ReactElement[] = []): ReactElement[] {
  if (Array.isArray(node)) {
    for (const child of node) collectElements(child, out);
  } else if (isValidElement(node)) {
    out.push(node);
    const props = node.props as { children?: unknown; status?: unknown; nav?: unknown };
    collectElements(props.status, out);
    collectElements(props.nav, out);
    collectElements(props.children, out);
  }
  return out;
}

const LIVE_ME: NonNullable<Me> = {
  displayName: "Jasper",
  day: "2026-12-28",
  energy: 140,
  energyEndsToday: 0,
  resetsAt: Date.parse("2026-12-28T19:00:00Z"),
  totalLevel: 19,
};

const LIVE_TASKS: NonNullable<TaskList> = {
  lifeSkills: [
    { id: "running", xp: 150, level: 4, xpIntoLevel: 50, xpForNextLevel: 120 },
    { id: "tennis", xp: 90, level: 3, xpIntoLevel: 30, xpForNextLevel: 90 },
    { id: "golf", xp: 101665, level: 99, xpIntoLevel: 0, xpForNextLevel: null },
    { id: "survival", xp: 40, level: 2, xpIntoLevel: 10, xpForNextLevel: 60 },
    { id: "cooking", xp: 0, level: 1, xpIntoLevel: 0, xpForNextLevel: 40 },
  ],
  tasks: [],
};

const LIVE_RECORD: NonNullable<RecordResult> = {
  player: { playerId: "player-1" as NonNullable<RecordResult>["player"]["playerId"], displayName: "Jasper" },
  yours: true,
  total: { wins: 11, losses: 3 },
  against: [],
  recent: [],
};

const OTHER_RECORD: NonNullable<RecordResult> = {
  player: { playerId: "player-2" as NonNullable<RecordResult>["player"]["playerId"], displayName: "Justin" },
  yours: false,
  total: { wins: 6, losses: 2 },
  against: [],
  recent: [],
};

// Matches Justin's #504 / PR #542 (api.disputed.mine / api.disputed.ofPlayer) exact return shape.
const SERVER_DISPUTED_EXAMPLE: NonNullable<DisputedResult> = {
  percent: 5,
  disputed: 2,
  counted: 40,
  windowDays: 30,
};

const SERVER_DISPUTED_OTHER: NonNullable<DisputedResult> = {
  percent: 12,
  disputed: 3,
  counted: 25,
  windowDays: 30,
};

const SERVER_DISPUTED_EMPTY: NonNullable<DisputedResult> = {
  percent: null,
  disputed: 0,
  counted: 0,
  windowDays: 30,
};

// Each page of the game is fetched when it is needed. Here they are all there from the start.
beforeAll(loadEveryPage);

beforeEach(() => {
  vi.mocked(useQuery).mockReset();
  vi.mocked(useConvexAuth).mockReset();
  signOutMock.mockReset();
  vi.mocked(useConvexAuth).mockReturnValue({ isLoading: false, isAuthenticated: true, isRefreshing: false });
});

describe("Top-bar Profile chip -> live ProfileScreen wiring (#123, screens.md §4 screen 11)", () => {
  test("tapping the top-bar Profile chip navigates to the profile screen", () => {
    const onNavigate = vi.fn();

    const shellTree = GameShellView({
      screen: "tasks",
      me: LIVE_ME,
      notifications: [],
      notificationsOpen: false,
      onNavigate,
      onOpenNotifications: vi.fn(),
      onCloseNotifications: vi.fn(),
      onSelectNotification: vi.fn(),
      onMarkAllRead: vi.fn(),
    });
    const shellEl = collectElements(shellTree).find((el) => el.type === AppShell);
    expect(shellEl).toBeDefined();

    const shellProps = shellEl!.props as {
      activeId: string;
      onNavigate?: (id: string) => void;
      status?: { displayName?: string; energy?: number; totalLevel?: number };
    };
    expect(shellProps.status?.displayName).toBe("Jasper");

    const viewTree = AppShellView({
      activeId: shellProps.activeId,
      onNavigate: shellProps.onNavigate,
      status: shellProps.status,
    });
    const statusEl = collectElements(viewTree).find((el) => el.type === StatusBar);
    expect(statusEl).toBeDefined();
    const statusRendered = StatusBar(statusEl!.props as { onOpenProfile?: () => void; displayName?: string });
    const chipButton = collectElements(statusRendered).find(
      (el) => (el.props as { "aria-label"?: string })["aria-label"] === "Profile, Jasper",
    );
    expect(chipButton).toBeDefined();
    (chipButton!.props as { onClick?: () => void }).onClick?.();
    expect(onNavigate).toHaveBeenCalledWith("profile");
  });

  test("opening the profile route in Game renders live ProfilePanel from Convex queries (api.players.me, api.tasks.list, api.disputed.mine), never DEMO_PROFILE", () => {
    serverSays({
      me: LIVE_ME,
      tasks: LIVE_TASKS,
      record: LIVE_RECORD,
      disputedMine: SERVER_DISPUTED_EXAMPLE,
    });
    const html = renderToStaticMarkup(<Game initialScreen="profile" />);
    const text = read(html);

    // Header marks Profile active and owns the page h1.
    expect(html).toContain('aria-label="Profile, Jasper"');
    expect(html).toContain('aria-current="page"');
    expect(html).toContain('<h1 class="anc-frame__title">Profile</h1>');

    // Live player identity and server Total Level (19, never DEMO_PROFILE's Wren / 51, never summed 109).
    expect(html).toContain('<h2 class="anc-profile__name">Jasper</h2>');
    expect(html).not.toContain("Wren");
    expect(html).toContain("<b>19</b> total level");
    expect(html).not.toContain("<b>51</b>");
    expect(html).not.toContain("<b>109</b>");

    // Every real skill level from api.tasks.list.
    expect(html.match(/class="anc-profile__skill-name"/g)).toHaveLength(5);
    expect(text).toContain("Running Level 4. 50 / 120 XP");
    expect(text).toContain("Tennis Level 3. 30 / 90 XP");
    expect(text).toContain("Golf Level 99. Max level reached");
    expect(text).toContain("Survival Level 2.");
    expect(text).toContain("Cooking Level 1.");

    // Live disputed percentage from api.disputed.mine (#504 / #542).
    const disputedHtml = disputedPart(html);
    expect(disputedHtml).toContain("<dd>5%</dd>");
    expect(disputedHtml).toContain("2 of 40 tasks ticked in the last 30 days are disputed.");

    // Live PvP record totals from api.record.mine; what was caught is left out until the server sends it.
    expect(html).toContain("<dt>Matches won</dt><dd>11</dd>");
    expect(html).toContain("<dt>Matches lost</dt><dd>3</dd>");
    expect(html).not.toContain("<dt>Caught</dt>");

    // What's new and Sign out are shown on own profile.
    expect(html).toContain("What&#x27;s new</button>");
    expect(html).toContain(">Sign out</button>");
  });
});

describe("ProfileScreen live api.disputed.mine / api.disputed.ofPlayer (#504 / #542) & own-only Sign out", () => {
  test("handles empty-window, null, and loading states from api.disputed.mine cleanly (never 0%)", () => {
    // 0 tasks counted -> no number (honesty.md §2), never 0%.
    serverSays({ me: LIVE_ME, tasks: LIVE_TASKS, record: LIVE_RECORD, disputedMine: SERVER_DISPUTED_EMPTY });
    const nothingCounted = disputedPart(renderToStaticMarkup(<ProfileScreen />));
    expect(nothingCounted).toContain("<dd>None yet</dd>");
    expect(nothingCounted).toContain("No tasks ticked in the last 30 days, so there is no percentage yet.");
    expect(nothingCounted).not.toContain(">0%");
    expect(nothingCounted).not.toContain("aria-busy");

    // null from server (no player yet) -> no number, never 0%, not stuck loading.
    serverSays({ me: LIVE_ME, tasks: LIVE_TASKS, record: LIVE_RECORD, disputedMine: null });
    const nullFromServer = disputedPart(renderToStaticMarkup(<ProfileScreen />));
    expect(nullFromServer).toContain("<dd>None yet</dd>");
    expect(nullFromServer).toContain("No disputed percentage yet.");
    expect(nullFromServer).not.toContain(">0%");
    expect(nullFromServer).not.toContain("aria-busy");

    // undefined while query is in flight -> loading indicator, never 0%.
    serverSays({ me: LIVE_ME, tasks: LIVE_TASKS, record: LIVE_RECORD, disputedMine: undefined });
    const loadingDisputed = disputedPart(renderToStaticMarkup(<ProfileScreen />));
    expect(loadingDisputed).toContain('aria-busy="true"');
    expect(loadingDisputed).toContain("Disputed percentage loading");
    expect(loadingDisputed).toContain("<dd>…</dd>");
    expect(loadingDisputed).not.toContain(">0%");
  });

  test("queries api.disputed.ofPlayer (and skips api.disputed.mine) on another player's profile, hiding Sign out", () => {
    serverSays({
      me: LIVE_ME,
      tasks: LIVE_TASKS,
      record: LIVE_RECORD,
      disputedMine: SERVER_DISPUTED_EXAMPLE,
      recordOfPlayer: { "player-2": OTHER_RECORD },
      disputedOfPlayer: { "player-2": SERVER_DISPUTED_OTHER },
    });

    const html = renderToStaticMarkup(
      <ProfileScreen
        playerId="player-2"
        player={{ displayName: "Justin", totalLevel: 27 }}
        lifeSkills={LIVE_TASKS.lifeSkills}
      />,
    );
    expect(html).toContain('<h2 class="anc-profile__name">Justin</h2>');
    expect(html).toContain("<b>27</b> total level");
    expect(html).toContain("<dt>Matches won</dt><dd>6</dd>");
    expect(html).toContain("<dt>Matches lost</dt><dd>2</dd>");
    expect(html).not.toContain("What&#x27;s new");
    expect(html).not.toContain("Sign out");

    const disputedHtml = disputedPart(html);
    expect(disputedHtml).toContain("<dd>12%</dd>");
    expect(disputedHtml).toContain("3 of 25 tasks ticked in the last 30 days are disputed.");
    expect(disputedHtml).not.toContain("5%");

    // Verify api.disputed.mine was skipped while api.disputed.ofPlayer received { playerId: "player-2" }.
    const calls = vi.mocked(useQuery).mock.calls.map(([fn, args]) => [
      getFunctionName(fn as FunctionReference<"query">),
      args,
    ]);
    expect(calls).toContainEqual(["disputed:mine", "skip"]);
    expect(calls).toContainEqual(["disputed:ofPlayer", { playerId: "player-2" }]);
  });

  test("reads optional server-supplied player.disputed / player.disputedPercent cleanly", () => {
    expect(resolveServerDisputed(SERVER_DISPUTED_EXAMPLE, { disputedPercent: 99 })).toEqual(SERVER_DISPUTED_EXAMPLE);
    expect(resolveServerDisputed(null, { disputedPercent: 99 })).toBeNull();
    expect(resolveServerDisputed(undefined, { disputed: SERVER_DISPUTED_EXAMPLE })).toEqual(SERVER_DISPUTED_EXAMPLE);
    expect(resolveServerDisputed(undefined, { disputedPercent: 15 })).toEqual({ percent: 15 });
    expect(resolveServerDisputed(undefined, { disputedPercent: null })).toEqual({ percent: null });
    expect(resolveServerDisputed(undefined, {})).toBeUndefined();

    serverSays({
      me: { ...LIVE_ME, disputedPercent: 15, resetTime: "04:00", timeZone: "Asia/Manila", captures: 8 },
      tasks: LIVE_TASKS,
      record: LIVE_RECORD,
      disputedMine: undefined,
    });
    const html = renderToStaticMarkup(<ProfileScreen />);
    expect(disputedPart(html)).toContain("<dd>15%</dd>");
    expect(read(html)).toContain("Your day starts at 04:00 · Asia/Manila.");
    expect(html).toContain("<dt>Caught</dt><dd>8</dd>");
  });

  test("shows Sign out only on own profile and invokes signOut when clicked", () => {
    const onSignOut = vi.fn();

    const ownProfile = buildProfileView({
      player: LIVE_ME,
      lifeSkills: LIVE_TASKS.lifeSkills,
      isOwn: true,
      disputed: null,
      record: LIVE_RECORD,
    });
    const signOutButton = (profile: Parameters<typeof ProfileScreenView>[0]["profile"]) =>
      collectElements(ProfileScreenView({ profile, onSignOut })).find((el) => (el.props as { children?: unknown }).children === "Sign out");
    expect(renderToStaticMarkup(<ProfileScreenView profile={ownProfile} onSignOut={onSignOut} />)).toContain(">Sign out</button>");
    (signOutButton(ownProfile)!.props as { onClick: () => void }).onClick();
    expect(onSignOut).toHaveBeenCalledOnce();

    const otherProfile = buildProfileView({
      player: { displayName: "Justin", totalLevel: 27 },
      lifeSkills: LIVE_TASKS.lifeSkills,
      isOwn: false,
      disputed: SERVER_DISPUTED_OTHER,
      record: OTHER_RECORD,
    });
    expect(renderToStaticMarkup(<ProfileScreenView profile={otherProfile} onSignOut={onSignOut} />)).not.toContain("Sign out");
    expect(signOutButton(otherProfile)).toBeUndefined();
  });

  test("handles loading and missing-player states cleanly without falling back to DEMO_PROFILE", () => {
    serverSays({ me: undefined, tasks: undefined, disputedMine: undefined });
    const loadingHtml = renderToStaticMarkup(<ProfileScreen />);
    expect(loadingHtml).toContain('aria-busy="true"');
    expect(loadingHtml).toContain("Loading profile…");
    expect(loadingHtml).not.toContain("Sign out");
    expect(loadingHtml).not.toContain("Wren");

    serverSays({ me: null, tasks: null, disputedMine: null });
    const missingHtml = renderToStaticMarkup(<ProfileScreen />);
    expect(read(missingHtml)).toContain("No player profile is available yet.");
    expect(missingHtml).not.toContain("Wren");
  });

  test("contains zero em dashes in prose UI copy", () => {
    serverSays({ me: LIVE_ME, tasks: LIVE_TASKS, record: LIVE_RECORD, disputedMine: SERVER_DISPUTED_EXAMPLE });
    const htmlWithDisputed = renderToStaticMarkup(<ProfileScreen />);
    expect(read(htmlWithDisputed)).not.toContain("\u2014");
  });
});

describe("The profile on one sheet (#124, D-48)", () => {
  test("the stylesheet is in the page while a profile is open, and gone after the last one closes", () => {
    expect(profileScreenCss).not.toContain("\u2014");

    const nodes = new Map<string, { id: string; textContent: string | null; remove: () => void }>();
    const fakeDoc = {
      head: {
        appendChild: (el: { id: string; textContent: string | null; remove: () => void }) => {
          nodes.set(el.id, el);
          return el;
        },
      },
      getElementById: (id: string) => nodes.get(id) ?? null,
      createElement: () => {
        const node = {
          id: "",
          textContent: null as string | null,
          setAttribute: vi.fn(),
          remove: () => {
            nodes.delete(node.id);
          },
        };
        return node;
      },
    } as unknown as Document;

    const releaseOne = mountProfileScreenStyles(fakeDoc);
    const releaseTwo = mountProfileScreenStyles(fakeDoc);
    expect(nodes.has(PROFILE_STYLE_ID)).toBe(true);
    expect(nodes.get(PROFILE_STYLE_ID)?.textContent).toBe(profileScreenCss);
    releaseOne();
    expect(nodes.has(PROFILE_STYLE_ID)).toBe(true);
    releaseTwo();
    expect(nodes.has(PROFILE_STYLE_ID)).toBe(false);
  });

  test("is one sheet and says every number once: energy is already in the header", () => {
    serverSays({ me: LIVE_ME, tasks: LIVE_TASKS, record: LIVE_RECORD, disputedMine: SERVER_DISPUTED_EXAMPLE });
    const html = renderToStaticMarkup(<ProfileScreen />);
    expect(html.match(/class="anc-pn /g)).toHaveLength(1);
    expect(html.match(/5%/g)).toHaveLength(1);
    expect(read(html)).not.toContain("140");
    expect(html).not.toContain("Colosseum");
  });

  test("says what owed energy means, instead of hiding that it is below 0", () => {
    serverSays({ me: { ...LIVE_ME, energy: -25 }, tasks: LIVE_TASKS, record: LIVE_RECORD, disputedMine: SERVER_DISPUTED_EMPTY });
    expect(read(renderToStaticMarkup(<ProfileScreen />))).toContain("You owe 25 energy. It comes off what you earn next.");
  });

  test("offers the look on your own profile only, with the one that is on pressed", () => {
    vi.stubGlobal("localStorage", { getItem: (key: string) => (key === "ancestra.look" ? "dark" : null), setItem: () => {} });
    const profile = buildProfileView({ player: LIVE_ME, lifeSkills: LIVE_TASKS.lifeSkills, isOwn: true });
    const own = renderToStaticMarkup(<ProfileScreenView profile={profile} onSignOut={() => {}} />);
    expect(own).toMatch(/role="group"[^>]*><span id="anc-look">Look<\/span>.*aria-pressed="true">Dark<.*aria-pressed="false">Cream</);
    expect(renderToStaticMarkup(<ProfileScreenView profile={{ ...profile, isOwn: false }} />)).not.toContain("anc-look");
    vi.unstubAllGlobals();
  });

  test("never says another player's energy, and offers none of your own buttons there", () => {
    serverSays({
      me: LIVE_ME,
      tasks: LIVE_TASKS,
      record: LIVE_RECORD,
      disputedMine: SERVER_DISPUTED_EXAMPLE,
      recordOfPlayer: { "player-2": OTHER_RECORD },
      disputedOfPlayer: { "player-2": SERVER_DISPUTED_OTHER },
    });
    const html = renderToStaticMarkup(
      <ProfileScreen playerId="player-2" player={{ displayName: "Justin", totalLevel: 27, energy: -5 }} lifeSkills={LIVE_TASKS.lifeSkills} />,
    );
    expect(read(html)).toContain("12%");
    expect(read(html)).not.toContain("energy. It comes off");
    expect(html).not.toContain("<button");
  });

  test("renders SavedErrors (#551) under one's own profile for allowed readers and never on another player's profile", () => {
    serverSays({
      me: LIVE_ME,
      tasks: LIVE_TASKS,
      record: LIVE_RECORD,
      disputedMine: SERVER_DISPUTED_EXAMPLE,
      errorsLatest: [],
    });
    const ownHtml = renderToStaticMarkup(<ProfileScreen />);
    expect(ownHtml).toContain("Errors players ran into");
    expect(ownHtml).toContain("None so far.");

    serverSays({
      me: LIVE_ME,
      tasks: LIVE_TASKS,
      record: LIVE_RECORD,
      disputedMine: SERVER_DISPUTED_EXAMPLE,
      recordOfPlayer: { "player-2": OTHER_RECORD },
      disputedOfPlayer: { "player-2": SERVER_DISPUTED_OTHER },
      errorsLatest: [],
    });
    const otherHtml = renderToStaticMarkup(
      <ProfileScreen
        playerId="player-2"
        player={{ displayName: "Justin", totalLevel: 27 }}
        lifeSkills={LIVE_TASKS.lifeSkills}
      />,
    );
    expect(otherHtml).not.toContain("Errors players ran into");
  });
});
