import { useConvexAuth, useQuery } from "convex/react";
import { getFunctionName, type FunctionReference, type FunctionReturnType } from "convex/server";
import { isValidElement, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, test, vi } from "vitest";
import type { api } from "../../../../convex/_generated/api";
import { AppShell, AppShellView, StatusBar } from "../ui-kit";
import { Game, GameShellView } from "./Game";
import {
  buildProfileView,
  formatPassportDisputed,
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
    if (name === "feed:latest") return [];
    if (name === "fights:endedWithoutYou") return [];
    if (name === "errors:latest") return state.errorsLatest ?? null;
    throw new Error(`Unexpected query in ProfileScreen.test.tsx: ${name}`);
  }) as typeof useQuery);

const read = (html: string) => html.replace(/<!-- -->/g, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");

const disputedSection = (html: string) => {
  const match = html.match(/<section class="anc-card anc-disputed[^"]*"[\s\S]*?<\/section>/);
  expect(match, "expected Disputed section in rendered HTML").not.toBeNull();
  return match![0];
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
    expect(html).toContain("Total level 19");
    expect(html).toContain('<span class="anc-skills__total-value">19</span>');
    expect(html).not.toContain("Total level 51");
    expect(html).not.toContain('<span class="anc-skills__total-value">109</span>');

    // All 5 real skill levels from api.tasks.list.
    expect(html.match(/<li class="anc-skill/g)).toHaveLength(5);
    expect(text).toContain("Running");
    expect(text).toContain("Lv 4");
    expect(text).toContain("50 / 120 XP");
    expect(text).toContain("Tennis");
    expect(text).toContain("Lv 3");
    expect(text).toContain("Golf");
    expect(text).toContain("Lv 99");
    expect(text).toContain("Max level reached");
    expect(text).toContain("Survival");
    expect(text).toContain("Lv 2");
    expect(text).toContain("Cooking");
    expect(text).toContain("Lv 1");

    // Live disputed percentage from api.disputed.mine (#504 / #542).
    const disputedHtml = disputedSection(html);
    expect(disputedHtml).toContain('<span aria-hidden="true">5%</span>');
    expect(disputedHtml).toContain("2 of 40 tasks ticked in the last 30 days are disputed.");
    expect(disputedHtml).toContain('aria-valuenow="5"');
    expect(disputedHtml).not.toContain("anc-disputed--empty");

    // Live PvP record totals from api.record.mine; captures dash until server sends it.
    expect(html).toContain("<dt>Wins</dt><dd>11</dd>");
    expect(html).toContain("<dt>Losses</dt><dd>3</dd>");
    expect(html).toContain("<dt>Captures</dt><dd>—</dd>");

    // Sign out is shown on own profile.
    expect(html).toContain(">Sign out</button>");
  });
});

describe("ProfileScreen live api.disputed.mine / api.disputed.ofPlayer (#504 / #542) & own-only Sign out", () => {
  test("handles empty-window, null, and loading states from api.disputed.mine cleanly (dash, never 0%)", () => {
    // 0 tasks counted -> canonical honesty.md §2 dash, never 0%.
    serverSays({ me: LIVE_ME, tasks: LIVE_TASKS, record: LIVE_RECORD, disputedMine: SERVER_DISPUTED_EMPTY });
    const nothingCounted = disputedSection(renderToStaticMarkup(<ProfileScreen />));
    expect(nothingCounted).toContain("anc-disputed--empty");
    expect(nothingCounted).toContain('<span aria-hidden="true">—</span>');
    expect(nothingCounted).toContain("No tasks ticked in the last 30 days, so there is no percentage yet.");
    expect(nothingCounted).not.toContain("0%");
    expect(nothingCounted).not.toContain("aria-busy");

    // null from server (no player yet) -> dash, never 0%, not stuck loading.
    serverSays({ me: LIVE_ME, tasks: LIVE_TASKS, record: LIVE_RECORD, disputedMine: null });
    const nullFromServer = disputedSection(renderToStaticMarkup(<ProfileScreen />));
    expect(nullFromServer).toContain("anc-disputed--empty");
    expect(nullFromServer).toContain('<span aria-hidden="true">—</span>');
    expect(nullFromServer).toContain("No disputed percentage yet.");
    expect(nullFromServer).not.toContain("0%");
    expect(nullFromServer).not.toContain("aria-busy");

    // undefined while query is in flight -> loading indicator, never 0%.
    serverSays({ me: LIVE_ME, tasks: LIVE_TASKS, record: LIVE_RECORD, disputedMine: undefined });
    const loadingDisputed = disputedSection(renderToStaticMarkup(<ProfileScreen />));
    expect(loadingDisputed).toContain('aria-busy="true"');
    expect(loadingDisputed).toContain("Disputed percentage loading");
    expect(loadingDisputed).toContain('<span aria-hidden="true">…</span>');
    expect(loadingDisputed).not.toContain("0%");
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
    expect(html).toContain("Total level 27");
    expect(html).toContain("<dt>Wins</dt><dd>6</dd>");
    expect(html).toContain("<dt>Losses</dt><dd>2</dd>");
    expect(html).not.toContain(">You</span>");
    expect(html).not.toContain("Sign out");
    expect(html).toContain("Their day starts here.");

    const disputedHtml = disputedSection(html);
    expect(disputedHtml).toContain('<span aria-hidden="true">12%</span>');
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
    expect(disputedSection(html)).toContain('<span aria-hidden="true">15%</span>');
    expect(html).toContain('<p class="anc-profile__reset-time">04:00 · Asia/Manila</p>');
    expect(html).toContain("<dt>Captures</dt><dd>8</dd>");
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
    const ownHtml = renderToStaticMarkup(<ProfileScreenView profile={ownProfile} onSignOut={onSignOut} />);
    expect(ownHtml).toContain(">You</span>");
    expect(ownHtml).toContain(">Sign out</button>");
    expect(ownHtml).toContain("Your day starts here.");

    const ownEl = ProfileScreenView({ profile: ownProfile, onSignOut });
    expect((ownEl.props as { onSignOut?: () => void }).onSignOut).toBe(onSignOut);
    (ownEl.props as { onSignOut?: () => void }).onSignOut?.();
    expect(onSignOut).toHaveBeenCalledOnce();

    const otherProfile = buildProfileView({
      player: { displayName: "Justin", totalLevel: 27 },
      lifeSkills: LIVE_TASKS.lifeSkills,
      isOwn: false,
      disputed: SERVER_DISPUTED_OTHER,
      record: OTHER_RECORD,
    });
    const otherHtml = renderToStaticMarkup(<ProfileScreenView profile={otherProfile} onSignOut={onSignOut} />);
    expect(otherHtml).not.toContain(">You</span>");
    expect(otherHtml).not.toContain("Sign out");
    expect(otherHtml).toContain("Their day starts here.");

    const otherEl = ProfileScreenView({ profile: otherProfile, onSignOut });
    expect((otherEl.props as { onSignOut?: () => void }).onSignOut).toBeUndefined();
  });

  test("handles loading and missing-player states cleanly without falling back to DEMO_PROFILE", () => {
    serverSays({ me: undefined, tasks: undefined, disputedMine: undefined });
    const loadingHtml = renderToStaticMarkup(<ProfileScreen />);
    expect(loadingHtml).toContain('aria-busy="true"');
    expect(loadingHtml).toContain("Loading profile…");
    expect(loadingHtml).toContain("Loading levels…");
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
    // Strip aria-hidden numeric missing-value dashes (Captures / Reset Time) so prose copy is checked strictly.
    const proseOnly = read(
      htmlWithDisputed
        .replace(/<dd>—<\/dd>/g, "")
        .replace(/<p class="anc-profile__reset-time">—<\/p>/g, ""),
    );
    expect(proseOnly).not.toContain("\u2014");
  });
});

describe("ProfileScreen laptop Daylight Shrine Passport styling (#124, D-48, D-82)", () => {
  test("profileScreenCss defines Daylight Shrine Passport styles with seal avatar, 3-column crests, reduced motion, ref-counted mount/unmount, and zero em dashes", () => {
    expect(profileScreenCss).toContain('.anc-profile-shell[data-profile-theme="daylight-shrine"]');
    expect(profileScreenCss).toContain("max-width: 1040px");
    expect(profileScreenCss).toContain(".anc-profile-passport");
    expect(profileScreenCss).toContain(".anc-profile-crest--energy");
    expect(profileScreenCss).toContain(".anc-profile-crest--owed");
    expect(profileScreenCss).toContain(".anc-profile-crest--level");
    expect(profileScreenCss).toContain(".anc-profile-crest--disputed");
    expect(profileScreenCss).toContain("width: 72px");
    expect(profileScreenCss).toContain("repeat(3, minmax(0, 1fr))");
    expect(profileScreenCss).toContain("prefers-reduced-motion: reduce");
    expect(profileScreenCss).not.toContain("\u2014");

    // Verify head injection and clean removal on unmount.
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

  test("renders Traveler Shrine Passport crest banner, Energy / Total Level / Disputed % plaques, PvP record copy, and Back to Tasks button", () => {
    serverSays({
      me: LIVE_ME,
      tasks: LIVE_TASKS,
      record: LIVE_RECORD,
      disputedMine: SERVER_DISPUTED_EXAMPLE,
    });
    const onBack = vi.fn();
    const html = renderToStaticMarkup(<ProfileScreen onBack={onBack} />);
    const text = read(html);

    expect(html).toContain('data-profile-theme="daylight-shrine"');
    expect(html).toContain("anc-profile-passport");
    expect(text).toContain("TRAVELER SHRINE PASSPORT");
    expect(text).toContain("Shrine Day · 2026-12-28");
    expect(text).toContain("Daily Energy");
    expect(text).toContain("140");
    expect(text).toContain("Total Level");
    expect(text).toContain("19");
    expect(text).toContain("Disputed %");
    expect(text).toContain("5%");
    expect(html).toContain(">Back to Tasks</button>");

    // Uses neutral PvP record wording and never mentions Colosseum.
    expect(text).toContain("Your skills, creatures, and PvP record remain sealed in the shrine whenever you step away.");
    expect(html).not.toContain("Colosseum");
    expect(html).toContain("anc-profile-gatehouse");
    expect(html).toContain("anc-button--danger");
  });

  test("displays negative owed Daily Energy identically to StatusBar instead of clamping to 0", () => {
    serverSays({
      me: { ...LIVE_ME, energy: -25 },
      tasks: LIVE_TASKS,
      record: LIVE_RECORD,
      disputedMine: SERVER_DISPUTED_EMPTY,
    });
    const html = renderToStaticMarkup(<ProfileScreen />);
    const text = read(html);

    expect(html).toContain("anc-profile-crest--owed");
    expect(text).toContain("-25");
    expect(text).toContain("Owed energy comes off what you earn next");
    expect(text).toContain("None yet");
    expect(formatPassportDisputed(SERVER_DISPUTED_EMPTY)).toBe("None yet");
    expect(formatPassportDisputed(null)).toBe("None yet");
    expect(formatPassportDisputed(undefined)).toBe("Loading...");
    expect(formatPassportDisputed(SERVER_DISPUTED_EXAMPLE)).toBe("5%");
  });

  test("hides own Daily Energy crest and Sign out gatehouse when inspecting another player on laptop", () => {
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
    const text = read(html);

    expect(html).toContain("anc-profile-crests--other");
    expect(text).toContain("TRAVELER SHRINE RECORD");
    expect(text).toContain("27");
    expect(text).toContain("12%");
    expect(text).not.toContain("Daily Energy");
    expect(html).not.toContain("anc-profile-gatehouse");
    expect(html).not.toContain("Sign out");
  });

  test("Game wires Back to Tasks on the Profile screen route", () => {
    serverSays({
      me: LIVE_ME,
      tasks: LIVE_TASKS,
      record: LIVE_RECORD,
      disputedMine: SERVER_DISPUTED_EXAMPLE,
    });
    const html = renderToStaticMarkup(<Game initialScreen="profile" />);
    expect(html).toContain('data-profile-theme="daylight-shrine"');
    expect(html).toContain(">Back to Tasks</button>");
    expect(html).not.toContain("Colosseum");
  });

  test("renders SavedErrors (#551) under own Passport for allowed readers and never on another player's profile", () => {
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
