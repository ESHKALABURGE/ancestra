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
  type NotificationView,
} from "../ui-kit";
import { PHONE_MAX_WIDTH } from "../ui-kit/styles";
import { NotificationsScreen } from "./NotificationsScreen";
import {
  NOTIFICATIONS_COMPACT_PHONE_MAX_WIDTH,
  NOTIFICATIONS_PHONE_MAX_WIDTH,
  notificationsScreenCss,
} from "./notificationsScreenStyles";
import { ProfileScreen, type ServerProfilePlayer } from "./ProfileScreen";
import {
  PROFILE_COMPACT_PHONE_MAX_WIDTH,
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

const NOTIFS_PHONE_QUERY = `@media (max-width: ${NOTIFICATIONS_PHONE_MAX_WIDTH})`;
const NOTIFS_COMPACT_QUERY = `@media (max-width: ${NOTIFICATIONS_COMPACT_PHONE_MAX_WIDTH})`;
const PROFILE_PHONE_QUERY = `@media (max-width: ${PROFILE_PHONE_MAX_WIDTH})`;
const PROFILE_COMPACT_QUERY = `@media (max-width: ${PROFILE_COMPACT_PHONE_MAX_WIDTH})`;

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

const notifsPhoneCss = mediaBlock(notificationsScreenCss, NOTIFS_PHONE_QUERY);
const notifsCompactCss = mediaBlock(notificationsScreenCss, NOTIFS_COMPACT_QUERY);
const notifsNarrowCss = mediaBlock(notificationsScreenCss, "@media (max-width: 359.98px)");

const profilePhoneCss = mediaBlock(profileScreenCss, PROFILE_PHONE_QUERY);
const profileCompactCss = mediaBlock(profileScreenCss, PROFILE_COMPACT_QUERY);
const profileNarrowCss = mediaBlock(profileScreenCss, "@media (max-width: 359.98px)");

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
  test("Notifications and Profile phone breakpoints align with AppShell (#169) and cover <= 640px / 390x844 iPhones", () => {
    expect(NOTIFICATIONS_PHONE_MAX_WIDTH).toBe(PHONE_MAX_WIDTH);
    expect(PROFILE_PHONE_MAX_WIDTH).toBe(PHONE_MAX_WIDTH);
    expect(NOTIFICATIONS_COMPACT_PHONE_MAX_WIDTH).toBe("640px");
    expect(PROFILE_COMPACT_PHONE_MAX_WIDTH).toBe("640px");

    const phoneMax = Number.parseFloat(PHONE_MAX_WIDTH);
    expect(phoneMax).toBeGreaterThanOrEqual(430);
    expect(phoneMax).toBeLessThan(breakpoints.tablet);
    expect(notifsPhoneCss).not.toBe("");
    expect(notifsCompactCss).not.toBe("");
    expect(profilePhoneCss).not.toBe("");
    expect(profileCompactCss).not.toBe("");
  });

  test("preserves laptop right-drawer and 3-column passport layout outside phone media queries", () => {
    const notifsOutsidePhone = notificationsScreenCss
      .replace(notifsPhoneCss, "")
      .replace(notifsCompactCss, "")
      .replace(notifsNarrowCss, "");
    expect(notifsOutsidePhone).toContain(`@media (min-width: ${breakpoints.laptop}px)`);
    expect(notifsOutsidePhone).toContain("width: min(460px, calc(100vw - 32px))");

    const profileOutsidePhone = profileScreenCss
      .replace(profilePhoneCss, "")
      .replace(profileCompactCss, "")
      .replace(profileNarrowCss, "");
    expect(profileOutsidePhone).toContain("max-width: 1040px");
    expect(profileOutsidePhone).toContain("repeat(3, minmax(0, 1fr))");
  });

  test("contains zero em dashes across both stylesheets", () => {
    expect(notificationsScreenCss).not.toContain(EM_DASH);
    expect(profileScreenCss).not.toContain(EM_DASH);
  });
});

describe("Notifications screen & bottom-sheet drawer phone CSS rules (#174)", () => {
  test("prevents horizontal overflow and clears #169 raised bottom dock + safe-area inset", () => {
    const page = rule(notifsPhoneCss, ".anc-notifs-page");
    expect(page).toContain("max-width: 100%");
    expect(page).toContain("overflow-x: clip");
    expect(page).toContain(tapToken);
    expect(page).toContain("env(safe-area-inset-bottom, 0px)");

    const list = rule(
      notifsPhoneCss,
      ".anc-notifs.anc-notifs--screen .anc-notifs__list,\n  .anc-notifs.anc-notifs--drawer .anc-notifs__list",
    );
    expect(list).toContain("overflow-x: hidden");
    expect(list).toContain("overscroll-behavior: contain");
  });

  test("enforces >= 44px tap targets and touch-action: manipulation across banner, header, close, row, and challenge alert controls", () => {
    expect(MIN_TAP_TARGET).toBe(44);
    const controls = rule(
      notifsPhoneCss,
      ".anc-notifs-banner__controls .anc-button,\n  .anc-notifs.anc-notifs--screen .anc-notifs__actions .anc-button,\n  .anc-notifs.anc-notifs--drawer .anc-notifs__actions .anc-button,\n  .anc-notifs.anc-notifs--drawer .anc-notifs__actions .anc-modal__close",
    );
    expect(controls).toContain(`min-height: ${tapToken}`);
    expect(controls).toContain(`min-width: ${tapToken}`);
    expect(controls).toContain("touch-action: manipulation");
    expect(controls).toContain("-webkit-tap-highlight-color: transparent");

    const rows = rule(
      notifsPhoneCss,
      ".anc-notifs.anc-notifs--screen .anc-notif__button,\n  .anc-notifs.anc-notifs--drawer .anc-notif__button",
    );
    expect(rows).toContain(`min-height: ${tapToken}`);
    expect(rows).toContain("touch-action: manipulation");
    expect(rows).toContain("-webkit-tap-highlight-color: transparent");

    const challengeBtns = rule(
      notifsPhoneCss,
      ".anc-challenge-alert__actions .anc-button,\n  .anc-challenge-alert__actions .anc-modal__close",
    );
    expect(challengeBtns).toContain(`min-height: ${tapToken}`);
    expect(challengeBtns).toContain(`min-width: ${tapToken}`);
    expect(challengeBtns).toContain("touch-action: manipulation");
  });

  test("styles NotificationsDrawer as a safe-area mobile bottom sheet with grab pill and dock-safe ChallengeAlert", () => {
    const drawerDialog = rule(notifsPhoneCss, '.anc-drawer-backdrop > .anc-drawer[role="dialog"]');
    expect(drawerDialog).toContain("width: 100%");
    expect(drawerDialog).toContain("max-height: min(86dvh, calc(100dvh - 48px))");

    const drawerPane = rule(notifsPhoneCss, ".anc-drawer > .anc-notifs.anc-notifs--drawer");
    expect(drawerPane).toContain("border-radius: var(--anc-radius-lg) var(--anc-radius-lg) 0 0");
    expect(drawerPane).toContain("border-bottom: 0");

    expect(rule(notifsPhoneCss, ".anc-drawer > .anc-notifs.anc-notifs--drawer .anc-notifs__header::before")).toContain(
      "width: 40px",
    );
    expect(rule(notifsPhoneCss, ".anc-drawer > .anc-notifs.anc-notifs--drawer .anc-notifs__list")).toContain(
      "env(safe-area-inset-bottom, 0px)",
    );
    expect(rule(notifsPhoneCss, ".anc-challenge-alert")).toContain("bottom: calc(82px + env(safe-area-inset-bottom, 0px))");
  });

  test("wraps long player names and messages and stacks banner & screen header cleanly at <= 640px", () => {
    const headline = rule(
      notifsPhoneCss,
      ".anc-notifs.anc-notifs--screen .anc-notif__headline,\n  .anc-notifs.anc-notifs--drawer .anc-notif__headline",
    );
    expect(headline).toContain("overflow-wrap: anywhere");
    expect(headline).toContain("word-break: break-word");

    const text = rule(
      notifsPhoneCss,
      ".anc-notifs.anc-notifs--screen .anc-notif__text,\n  .anc-notifs.anc-notifs--drawer .anc-notif__text",
    );
    expect(text).toContain("overflow-wrap: anywhere");
    expect(text).toContain("word-break: break-word");

    expect(rule(notifsCompactCss, ".anc-notifs-banner__row")).toContain("flex-direction: column");
    expect(rule(notifsCompactCss, ".anc-notifs-banner__pills")).toContain("flex: 1 0 100%");
    expect(rule(notifsCompactCss, ".anc-notifs.anc-notifs--screen .anc-notifs__header")).toContain(
      "flex-direction: column",
    );
    expect(rule(notifsCompactCss, ".anc-notifs.anc-notifs--screen .anc-notifs__actions .anc-button")).toContain(
      "width: 100%",
    );
    expect(rule(notifsNarrowCss, ".anc-notifs-banner__controls .anc-button")).toContain("flex: 1 0 100%");
  });
});

describe("Profile screen & SavedErrors phone CSS rules (#174)", () => {
  test("prevents horizontal overflow and clears #169 raised bottom dock + safe-area inset", () => {
    const shell = rule(profilePhoneCss, '.anc-profile-shell[data-profile-theme="daylight-shrine"]');
    expect(shell).toContain("max-width: 100%");
    expect(shell).toContain("overflow-x: clip");
    expect(shell).toContain(tapToken);
    expect(shell).toContain("env(safe-area-inset-bottom, 0px)");
  });

  test("enforces >= 44px tap targets and touch-action: manipulation across all Profile & SavedErrors controls", () => {
    const btns = rule(
      profilePhoneCss,
      '.anc-profile-shell[data-profile-theme="daylight-shrine"] .anc-button,\n  .anc-profile-shell[data-profile-theme="daylight-shrine"] .anc-button--small,\n  .anc-profile-shell[data-profile-theme="daylight-shrine"] .anc-saved-errors__summary',
    );
    expect(btns).toContain(`min-height: ${tapToken}`);
    expect(btns).toContain(`min-width: ${tapToken}`);
    expect(btns).toContain("touch-action: manipulation");
    expect(btns).toContain("-webkit-tap-highlight-color: transparent");
  });

  test("wraps long player names, Disputed % meter, Daily reset timezone, skills, and SavedErrors stack frames cleanly", () => {
    const name = rule(profilePhoneCss, '.anc-profile-shell[data-profile-theme="daylight-shrine"] .anc-profile__name');
    expect(name).toContain("white-space: normal");
    expect(name).toContain("overflow-wrap: anywhere");
    expect(name).toContain("word-break: break-word");

    const reset = rule(
      profilePhoneCss,
      '.anc-profile-shell[data-profile-theme="daylight-shrine"] .anc-profile__reset-time',
    );
    expect(reset).toContain("overflow-wrap: anywhere");
    expect(reset).toContain("word-break: break-word");

    expect(
      rule(profilePhoneCss, '.anc-profile-shell[data-profile-theme="daylight-shrine"] .anc-profile-crests'),
    ).toContain("grid-template-columns: minmax(0, 1fr)");
    expect(
      rule(profilePhoneCss, '.anc-profile-shell[data-profile-theme="daylight-shrine"] .anc-profile__grid'),
    ).toContain("grid-template-columns: minmax(0, 1fr)");
    expect(
      rule(profilePhoneCss, '.anc-profile-shell[data-profile-theme="daylight-shrine"] .anc-skills__list'),
    ).toContain("grid-template-columns: minmax(0, 1fr)");

    const savedMetaLi = rule(
      profileScreenCss,
      '.anc-profile-shell[data-profile-theme="daylight-shrine"] .anc-saved-errors__meta li',
    );
    expect(savedMetaLi).toContain("overflow-wrap: anywhere");
    expect(savedMetaLi).toContain("word-break: break-word");

    const savedSummary = rule(
      profileScreenCss,
      '.anc-profile-shell[data-profile-theme="daylight-shrine"] .anc-saved-errors__summary',
    );
    expect(savedSummary).toContain(`min-height: ${tapToken}`);
  });

  test("stacks Passport top bar, Account gatehouse, and full-width action buttons at <= 640px and Lifetime stats at <= 359.98px", () => {
    expect(
      rule(profileCompactCss, '.anc-profile-shell[data-profile-theme="daylight-shrine"] .anc-profile-passport__top'),
    ).toContain("flex-direction: column");
    expect(
      rule(profileCompactCss, '.anc-profile-shell[data-profile-theme="daylight-shrine"] .anc-profile-gate'),
    ).toContain("flex-direction: column");
    expect(
      rule(
        profileCompactCss,
        '.anc-profile-shell[data-profile-theme="daylight-shrine"] .anc-profile-gate .anc-button,\n  .anc-profile-shell[data-profile-theme="daylight-shrine"] .anc-profile-empty__actions .anc-button,\n  .anc-profile-shell[data-profile-theme="daylight-shrine"] .anc-profile__actions .anc-button,\n  .anc-profile-shell[data-profile-theme="daylight-shrine"] .anc-saved-errors__toggle',
      ),
    ).toContain("width: 100%");
    expect(
      rule(profileNarrowCss, '.anc-profile-shell[data-profile-theme="daylight-shrine"] .anc-profile__stats'),
    ).toContain("grid-template-columns: minmax(0, 1fr)");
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
          totalLevel: LONG_PROFILE_ME.totalLevel,
          displayName: LONG_PROFILE_ME.displayName,
          unreadCount: 2,
        }}
      >
        <NotificationsScreen
          items={PHONE_NOTIFICATIONS}
          now={NOW}
          onSelect={vi.fn()}
          onMarkAllRead={vi.fn()}
          onOpenFeed={vi.fn()}
          onBack={vi.fn()}
        />
        <NotificationsDrawer
          open
          onClose={vi.fn()}
          className="anc-notifs--drawer"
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

    expect(html).toContain('data-notifications-theme="daylight-shrine"');
    expect(html).toContain("anc-notifs--screen");
    expect(html).toContain("anc-notifs--drawer");
    expect(html).toContain("anc-challenge-alert");
    expect(html).toContain("4h 05m");
    expect(html).toContain(LONG_PLAYER_NAME);
    expect(html).toContain(LONG_MESSAGE);
    expect(html).toContain("Wager 50 Energy");
    expect(html).toContain("Mark all read");
    expect(html).toContain("Open Feed");
    expect(html).toContain("Back to Tasks");
    expect(mainContent(html)).not.toContain(EM_DASH);
  });

  test("renders ProfileScreen with Disputed % meter, energy reset countdown, long name/timezone, and Daylight Shrine SavedErrors", () => {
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
          totalLevel: LONG_PROFILE_ME.totalLevel,
          displayName: LONG_PROFILE_ME.displayName,
          unreadCount: 1,
        }}
      >
        <ProfileScreen onBack={vi.fn()} />
      </AppShell>,
    );

    expect(html).toContain('data-profile-theme="daylight-shrine"');
    expect(html).toContain("anc-profile-passport");
    expect(html).toContain("anc-profile-crest--energy");
    expect(html).toContain("4h 05m");
    expect(html).toContain(LONG_PLAYER_NAME);
    expect(html).toContain("04:00 · America/Argentina/Buenos_Aires");
    expect(html).toContain('aria-valuenow="8"');
    expect(html).toContain("anc-profile-gatehouse");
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
