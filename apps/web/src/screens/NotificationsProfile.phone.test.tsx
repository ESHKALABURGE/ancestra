// Phone layout pass for Notifications and Profile screens (#174, screens.md section 1, 3, 4):
// zero-horizontal-overflow at 390x844 (including SavedErrors, Disputed % meter, energy reset
// countdown in StatusBar, long player names/messages, notification rows, and bottom-sheet drawer),
// thumb-friendly >= 44px tap targets, clean vertical stacking, and safe clearance above #169 dock.
import { useConvexAuth, useQuery } from "convex/react";
import { getFunctionName, type FunctionReference, type FunctionReturnType } from "convex/server";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, test, vi } from "vitest";
import type { api } from "../../../../convex/_generated/api";
import {
  AppShell,
  breakpoints,
  ChallengeAlert,
  MIN_TAP_TARGET,
  NotificationsDrawer,
  softLookCss,
  type NotificationView,
} from "../ui-kit";
import { noticeCss } from "../ui-kit/noticeStyles";
import { PHONE_MAX_WIDTH } from "../ui-kit/styles";
import { NotificationsScreen } from "./NotificationsScreen";
import { ProfileScreen, type ServerProfilePlayer } from "./ProfileScreen";
import {
  PROFILE_PHONE_MAX_WIDTH,
  profileScreenCss,
} from "./profileScreenStyles";
import { SavedErrorList, SavedErrors } from "./SavedErrors";

vi.mock("convex/react", () => ({
  useConvexAuth: vi.fn(),
  useQuery: vi.fn(),
  useMutation: vi.fn(() => Object.assign(vi.fn(), { withOptimisticUpdate: () => vi.fn() })),
}));
vi.mock("@convex-dev/auth/react", () => ({
  useAuthActions: () => ({ signOut: vi.fn() }),
}));

const EM_DASH = "\u2014";
const tapToken = `var(--anc-tap, ${MIN_TAP_TARGET}px)`;

const PROFILE_PHONE_QUERY = `@media (max-width: ${PROFILE_PHONE_MAX_WIDTH})`;

/** Returns the body of the first `@media` block starting with `query`, braces matched. */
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

/** Returns the declarations of the first rule in `css` whose selector matches `selector`. */
function rule(css: string, selector: string): string {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/ /g, "\\s+");
  return new RegExp(`(?:^|[}\\s])${escaped}\\s*\\{([^}]*)\\}`).exec(css)?.[1] ?? "";
}

/** Extracts only the `<main>` screen body (excluding `<style>` tags and AppShell chrome). */
const mainContent = (html: string) =>
  (/<main[^>]*>([\s\S]*?)<\/main>/.exec(html)?.[1] ?? "").replace(/<style[\s\S]*?<\/style>/g, "");


const profilePhoneCss = mediaBlock(profileScreenCss, PROFILE_PHONE_QUERY);

type Me = FunctionReturnType<typeof api.players.me>;
type TaskList = FunctionReturnType<typeof api.tasks.list>;
type RecordResult = FunctionReturnType<typeof api.record.mine>;
type DisputedResult = FunctionReturnType<typeof api.disputed.mine>;
type ErrorsResult = FunctionReturnType<typeof api.errors.latest>;

const NOW = Date.UTC(2026, 11, 28, 12, 0);
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

const LONG_PLAYER_NAME = "BartholomewOfTheSunlitHighlandShrineKeep";
const LONG_MESSAGE =
  "ExtremelyLongUnbrokenReferenceToken_2026_12_28_ShrineVerificationCheck_GPS_Split_Audit_Message";

const PHONE_NOTIFICATIONS: readonly NotificationView[] = [
  {
    id: "objection:obj-long",
    kind: "objection",
    who: LONG_PLAYER_NAME,
    task: "Run 10km tempo hills outdoors",
    text: LONG_MESSAGE,
    at: NOW - 4 * MINUTE,
    unread: true,
  },
  {
    id: "reply:obj-2",
    kind: "reply",
    who: "Justin",
    task: "Cook a full dinner from scratch",
    text: "Uploaded receipt and stove photo to family chat.",
    at: NOW - 2 * HOUR,
    unread: false,
  },
  {
    id: "challenge:ch-1",
    kind: "challenge",
    who: "Kristian",
    size: 3,
    wager: 50,
    at: NOW - 30_000,
    unread: true,
  },
];

const LONG_PROFILE_ME: NonNullable<Me> & Partial<ServerProfilePlayer> = {
  displayName: LONG_PLAYER_NAME,
  day: "2026-12-28",
  energy: 140,
  energyEndsToday: 0,
  resetsAt: NOW + 4 * HOUR + 5 * MINUTE,
  totalLevel: 38,
  resetTime: "04:00",
  timeZone: "America/Argentina/Buenos_Aires",
  captures: 14,
};

const SAMPLE_TASKS: NonNullable<TaskList> = {
  lifeSkills: [
    { id: "running", xp: 240, level: 6, xpIntoLevel: 40, xpForNextLevel: 140 },
    { id: "tennis", xp: 160, level: 4, xpIntoLevel: 30, xpForNextLevel: 110 },
    { id: "golf", xp: 101665, level: 99, xpIntoLevel: 0, xpForNextLevel: null },
    { id: "survival", xp: 90, level: 3, xpIntoLevel: 20, xpForNextLevel: 80 },
    { id: "cooking", xp: 40, level: 2, xpIntoLevel: 10, xpForNextLevel: 60 },
  ],
  tasks: [],
};

const SAMPLE_RECORD: NonNullable<RecordResult> = {
  player: { playerId: "player-1" as NonNullable<RecordResult>["player"]["playerId"], displayName: LONG_PLAYER_NAME },
  yours: true,
  total: { wins: 14, losses: 5 },
  against: [],
  recent: [],
};

const SAMPLE_DISPUTED: NonNullable<DisputedResult> = {
  percent: 8,
  disputed: 2,
  counted: 25,
  windowDays: 30,
};

const SAMPLE_SAVED_ERROR: NonNullable<ErrorsResult>[number] = {
  id: "err-phone-1",
  who: LONG_PLAYER_NAME,
  part: "server",
  page: "world",
  serverFunction: "walk:moveAcrossLockedRegionBoundaryWithLongFunctionName",
  kind: "ConvexError",
  names: {
    words: LONG_MESSAGE,
    map: "Region 2 / Scorched Caldera Rim (14, 14)",
    skillIds: ["ember-flare-crown", "thalune-tide-mantle", "zephyrn-gale-tail"],
  },
  fightId: "fight_0123456789abcdef0123456789abcdef",
  requestId: "req_9876543210fedcba9876543210fedcba",
  siteVersion: "2026.12.28-preview-abcdef123456",
  places: ["handler convex/walk.ts:120:7 -> validateRegionLockAndEnergySpend"],
  times: 4,
  firstAt: NOW - 3 * HOUR,
  lastAt: NOW - 10 * MINUTE,
};

function stubServer(state: {
  me?: Me | ServerProfilePlayer | null;
  tasks?: TaskList;
  record?: RecordResult;
  disputedMine?: DisputedResult;
  errorsLatest?: ErrorsResult;
}) {
  vi.mocked(useQuery).mockImplementation(((question: FunctionReference<"query">, args?: unknown) => {
    if (args === "skip") return undefined;
    const name = getFunctionName(question);
    if (name === "players:me") return state.me;
    if (name === "tasks:list") return state.tasks;
    if (name === "record:mine") return state.record ?? null;
    if (name === "disputed:mine") return state.disputedMine;
    if (name === "errors:latest") return state.errorsLatest ?? null;
    if (name === "testTools:mine") return null;
    if (name === "feed:latest") return [];
    if (name === "fights:endedWithoutYou") return [];
    throw new Error(`Unexpected query in NotificationsProfile.phone.test.tsx: ${name}`);
  }) as typeof useQuery);
}

beforeEach(() => {
  vi.mocked(useQuery).mockReset();
  vi.mocked(useConvexAuth).mockReset();
  vi.mocked(useConvexAuth).mockReturnValue({ isLoading: false, isAuthenticated: true, isRefreshing: false });
});

describe("phone breakpoints and desktop isolation (#174)", () => {
  test("the profile changes at the same width as the app's frame (#169)", () => {
    expect(PROFILE_PHONE_MAX_WIDTH).toBe(PHONE_MAX_WIDTH);
    const phoneMax = Number.parseFloat(PHONE_MAX_WIDTH);
    expect(phoneMax).toBeGreaterThanOrEqual(430);
    expect(phoneMax).toBeLessThan(breakpoints.tablet);
    expect(profilePhoneCss).not.toBe("");
  });

  test("contains zero em dashes in the stylesheet", () => {
    expect(profileScreenCss).not.toContain(EM_DASH);
  });
});

describe("Notifications on a phone (#174)", () => {
  test("nothing can be wider than the phone: the columns may shrink and long words break", () => {
    expect(rule(noticeCss, ".anc-notifs")).toContain("/ minmax(0, 1fr)");
    expect(rule(noticeCss, ".anc-notif__button")).toContain("grid-template-columns: auto minmax(0, 1fr) auto");
    for (const words of [".anc-notif__headline", ".anc-notif__text", ".anc-challenge-alert__headline"]) {
      expect(rule(noticeCss, words), words).toContain("overflow-wrap: anywhere");
    }
  });

  test("everything to press is at least 44px high", () => {
    expect(rule(noticeCss, ".anc-notif__button")).toContain("min-height: var(--anc-tap)");
    expect(rule(softLookCss, ".anc-round")).toContain("height: 44px");
  });

  test("the drawer is a sheet from below that scrolls inside and stays above Safari's bar; a challenge stays above the menu", () => {
    expect(rule(noticeCss, ".anc-drawer")).toContain("max-height: 85dvh");
    expect(rule(noticeCss, ".anc-drawer > .anc-notifs")).toContain("env(safe-area-inset-bottom, 0px)");
    expect(rule(noticeCss, ".anc-notifs__list")).toContain("overflow: hidden auto");
    expect(rule(noticeCss, ".anc-notifs__list")).toContain("overscroll-behavior: contain");
    expect(rule(noticeCss, ".anc-challenge-alert")).toContain("bottom: calc(82px + env(safe-area-inset-bottom, 0px))");
  });
});

describe("Profile and saved errors on a phone (#174)", () => {
  test("nothing can be wider than the phone: every column may shrink, and long words break", () => {
    for (const grid of [".anc-profile-page", ".anc-profile"]) {
      expect(rule(profileScreenCss, grid), grid).toContain("grid-template-columns: minmax(0, 1fr)");
    }
    expect(rule(profilePhoneCss, ".anc-profile__skills")).toContain("grid-template-columns: repeat(6, minmax(0, 1fr))");
    for (const words of [".anc-profile__name", ".anc-disputed, .anc-profile__owed", ".anc-saved-errors__item"]) {
      expect(rule(profileScreenCss, words), words).toContain("overflow-wrap: anywhere");
    }
  });

  test("everything to press is at least 44px high", () => {
    expect(MIN_TAP_TARGET).toBe(44);
    expect(rule(profilePhoneCss, ".anc-profile__tools > .anc-button.anc-button, .anc-profile__tools > .anc-phone-tools > .anc-button.anc-button, .anc-look")).toContain("min-height: 52px");
    expect(rule(profileScreenCss, ".anc-saved-errors__summary")).toContain(`min-height: ${tapToken}`);
  });
});

describe("clean SSR rendering inside mobile AppShell (#169 + #174)", () => {
  test("renders NotificationsScreen, NotificationsDrawer, and ChallengeAlert with long names/messages and energy countdown", () => {
    const html = renderToStaticMarkup(
      <AppShell
        activeId="notifications"
        notificationsOpen
        status={{
          energy: LONG_PROFILE_ME.energy,
          resetInMs: 4 * HOUR + 5 * MINUTE,
          displayName: LONG_PROFILE_ME.displayName,
          unreadCount: 2,
        }}
      >
        <NotificationsScreen
          items={PHONE_NOTIFICATIONS}
          now={NOW}
          onSelect={vi.fn()}
          onMarkAllRead={vi.fn()}
        />
        <NotificationsDrawer
          open
          onClose={vi.fn()}
          items={PHONE_NOTIFICATIONS}
          now={NOW}
          onSelect={vi.fn()}
          onMarkAllRead={vi.fn()}
        />
        <ChallengeAlert
          who={LONG_PLAYER_NAME}
          size={3}
          wager={50}
          answerInMs={90 * MINUTE}
          onView={vi.fn()}
          onDismiss={vi.fn()}
        />
      </AppShell>,
    );

    expect(html).toContain("anc-notifs--page");
    expect(html).toContain('class="anc-drawer" role="dialog"');
    expect(html).toContain("anc-challenge-alert");
    expect(html).toContain("4h 05m");
    expect(html).toContain(LONG_PLAYER_NAME);
    expect(html).toContain(LONG_MESSAGE);
    expect(html).toContain("Wager 50 Energy");
    expect(html).toContain("Mark all read");
    expect(mainContent(html)).not.toContain(EM_DASH);
  });

  test("renders ProfileScreen with a long name and time zone, the energy countdown in the header, and saved errors", () => {
    stubServer({
      me: LONG_PROFILE_ME,
      tasks: SAMPLE_TASKS,
      record: SAMPLE_RECORD,
      disputedMine: SAMPLE_DISPUTED,
      errorsLatest: [SAMPLE_SAVED_ERROR],
    });

    const html = renderToStaticMarkup(
      <AppShell
        activeId="profile"
        status={{
          energy: LONG_PROFILE_ME.energy,
          resetInMs: 4 * HOUR + 5 * MINUTE,
          displayName: LONG_PROFILE_ME.displayName,
          unreadCount: 1,
        }}
      >
        <ProfileScreen />
      </AppShell>,
    );

    expect(html).toContain("4h 05m");
    expect(html).toContain(LONG_PLAYER_NAME);
    expect(html).toContain("04:00 · America/Argentina/Buenos_Aires");
    expect(html).toContain("<dt>Disputed</dt><dd>8%</dd>");
    expect(html).toContain("Sign out</button>");
    expect(html).toContain("anc-saved-errors");
    expect(html).toContain("anc-saved-errors__toggle");
    expect(html).toContain("Show them (1)");
    expect(mainContent(html)).not.toContain(EM_DASH);

    // Expanded SavedErrorList renders Daylight Shrine classes for long stack traces and IDs.
    const errorsHtml = renderToStaticMarkup(<SavedErrorList errors={[SAMPLE_SAVED_ERROR]} />);
    expect(errorsHtml).toContain("anc-saved-errors__list");
    expect(errorsHtml).toContain("anc-saved-errors__item");
    expect(errorsHtml).toContain("anc-saved-errors__title");
    expect(errorsHtml).toContain("anc-saved-errors__details");
    expect(errorsHtml).toContain("anc-saved-errors__summary");
    expect(errorsHtml).toContain("anc-saved-errors__meta");
    expect(errorsHtml).toContain("walk:moveAcrossLockedRegionBoundaryWithLongFunctionName");
    expect(errorsHtml).toContain("fight_0123456789abcdef0123456789abcdef");
    expect(errorsHtml).not.toContain(EM_DASH);

    // SavedErrors renders empty state with Daylight Shrine class cleanly.
    vi.mocked(useQuery).mockReturnValueOnce([] as never);
    const emptyErrorsHtml = renderToStaticMarkup(<SavedErrors />);
    expect(emptyErrorsHtml).toContain("anc-saved-errors__empty");
    expect(emptyErrorsHtml).toContain("None so far.");
    expect(emptyErrorsHtml).not.toContain(EM_DASH);
  });
});
