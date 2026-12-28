import { useConvexAuth, useQuery } from "convex/react";
import { getFunctionName, type FunctionReference, type FunctionReturnType } from "convex/server";
import { isValidElement, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, test, vi } from "vitest";
import type { api } from "../../../../convex/_generated/api";
import { Button, type NotificationView } from "../ui-kit";
import type { FeedEntry } from "./FeedScreen";
import { Game } from "./Game";
import { NotificationsScreen } from "./NotificationsScreen";
import {
  mountNotificationsScreenStyles,
  NOTIFICATIONS_STYLE_ID,
  notificationsScreenCss,
} from "./notificationsScreenStyles";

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
type Feed = FunctionReturnType<typeof api.feed.latest>;

const NOW = Date.UTC(2026, 11, 28, 12, 0);
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

const SAMPLE_ME: NonNullable<Me> = {
  displayName: "Jasper",
  day: "2026-12-28",
  energy: 140,
  resetsAt: Date.parse("2026-12-28T19:00:00Z"),
  totalLevel: 19,
};

const SAMPLE_ITEMS: readonly NotificationView[] = [
  {
    id: "objection:obj-1",
    kind: "objection",
    who: "Kristian",
    task: "Run 5km",
    text: "GPS split looked short.",
    at: NOW - 5 * MINUTE,
    unread: true,
  },
  {
    id: "reply:obj-2",
    kind: "reply",
    who: "Justin",
    task: "Cook a real meal",
    text: "Homemade pasta from scratch!",
    at: NOW - 2 * HOUR,
    unread: false,
  },
];

const LIVE_FEED: NonNullable<Feed> = [
  {
    id: "log-mine" as FeedEntry["id"],
    who: "Jasper",
    lifeSkillId: "running",
    task: "Run 5km",
    xp: 50,
    energy: 20,
    loggedAt: NOW - 5 * MINUTE,
    mine: true,
    removed: false,
    canObject: false,
    objections: [
      {
        id: "obj-1" as FeedEntry["objections"][number]["id"],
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
    loggedAt: NOW - 2 * HOUR,
    mine: false,
    removed: false,
    canObject: false,
    objections: [
      {
        id: "obj-2" as FeedEntry["objections"][number]["id"],
        who: "Jasper",
        reason: "Was that takeout?",
        mine: true,
        reply: "Homemade pasta from scratch!",
      },
    ],
  },
];

const read = (html: string) => html.replace(/<style[\s\S]*?<\/style>/g, "").replace(/<!-- -->/g, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");

function collectUiButtons(node: unknown, out: ReactElement[] = []): ReactElement[] {
  if (Array.isArray(node)) {
    for (const child of node) collectUiButtons(child, out);
  } else if (isValidElement(node)) {
    if (node.type === Button) out.push(node);
    const props = node.props as { children?: unknown };
    collectUiButtons(props.children, out);
  }
  return out;
}

const serverSays = (feed: Feed | undefined) =>
  vi.mocked(useQuery).mockImplementation(((question: FunctionReference<"query">, args?: unknown) => {
    if (args === "skip") return undefined;
    const name = getFunctionName(question);
    if (name === "players:me") return SAMPLE_ME;
    if (name === "feed:latest") return feed;
    if (name === "fights:endedWithoutYou") return [];
    if (name === "tasks:list") return { lifeSkills: [], tasks: [] };
    if (name === "unlocks:list") return { total: 19, unlocks: [] };
    throw new Error(`Unexpected query in NotificationsScreen.test.tsx: ${name}`);
  }) as typeof useQuery);

beforeEach(() => {
  const storage = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => void storage.set(key, value),
  });
  vi.mocked(useQuery).mockReset();
  vi.mocked(useConvexAuth).mockReset();
  vi.mocked(useConvexAuth).mockReturnValue({ isLoading: false, isAuthenticated: true, isRefreshing: false });
});

describe("Notifications laptop Daylight Shrine styling (#124, D-13, D-48, D-82)", () => {
  test("notificationsScreenCss defines Daylight Shrine styles for pane & drawer with gold unread rail, right-aligned timestamps, empty frame, ref-counted cleanup, and reduced motion", () => {
    expect(notificationsScreenCss).toContain(".anc-notifs-page");
    expect(notificationsScreenCss).toContain(".anc-notifs-banner");
    expect(notificationsScreenCss).toContain(".anc-notifs--screen");
    expect(notificationsScreenCss).toContain(".anc-notifs--drawer");
    expect(notificationsScreenCss).toContain("inset 6px 0 0 var(--anc-color-sunlight)");
    expect(notificationsScreenCss).toContain(".anc-notif__ago");
    expect(notificationsScreenCss).toContain("margin-left: auto");
    expect(notificationsScreenCss).toContain(".anc-notifs__empty");
    expect(notificationsScreenCss).toContain("width: min(460px, calc(100vw - 32px))");
    expect(notificationsScreenCss).toContain("prefers-reduced-motion: reduce");
    expect(notificationsScreenCss).not.toContain("\u2014");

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

    const releaseOne = mountNotificationsScreenStyles(fakeDoc);
    const releaseTwo = mountNotificationsScreenStyles(fakeDoc);
    expect(nodes.has(NOTIFICATIONS_STYLE_ID)).toBe(true);
    expect(nodes.get(NOTIFICATIONS_STYLE_ID)?.textContent).toBe(notificationsScreenCss);
    releaseOne();
    expect(nodes.has(NOTIFICATIONS_STYLE_ID)).toBe(true);
    releaseTwo();
    expect(nodes.has(NOTIFICATIONS_STYLE_ID)).toBe(false);
  });

  test("NotificationsScreen renders Shrine Bell Ledger banner, parchment notice cards, unread gold highlight, timestamps, and quick actions", () => {
    const onOpenFeed = vi.fn();
    const onBack = vi.fn();
    const html = renderToStaticMarkup(
      <NotificationsScreen
        items={SAMPLE_ITEMS}
        now={NOW}
        onSelect={vi.fn()}
        onMarkAllRead={vi.fn()}
        onOpenFeed={onOpenFeed}
        onBack={onBack}
      />,
    );
    const text = read(html);

    expect(html).toContain('data-notifications-theme="daylight-shrine"');
    expect(html).toContain("anc-notifs--screen");
    expect(text).toContain("SHRINE BELL LEDGER");
    expect(text).toContain("1 unread");
    expect(text).toContain("2 notices");
    expect(html).toContain(">Open Feed</button>");
    expect(html).toContain(">Back to Tasks</button>");
    expect(text).toContain("Shrine Bell &amp; Notices");
    expect(html.match(/anc-notif--unread/g)).toHaveLength(1);
    expect(html).toContain('<span class="anc-notif__ago">5m ago</span>');
    expect(html).toContain('<span class="anc-notif__ago">2h ago</span>');
    expect(text).toContain("Kristian objected to your Run 5km");
    expect(text).toContain("Justin replied to your objection on Cook a real meal");
    expect(text).not.toContain("\u2014");

    // Verify banner buttons invoke their callbacks cleanly.
    const tree = NotificationsScreen({
      items: SAMPLE_ITEMS,
      now: NOW,
      onOpenFeed,
      onBack,
    });
    const btns = collectUiButtons(tree) as ReactElement<{ children?: string; onClick?: () => void }>[];
    expect(btns).toHaveLength(2);
    btns.find((b) => b.props.children === "Open Feed")?.props.onClick?.();
    btns.find((b) => b.props.children === "Back to Tasks")?.props.onClick?.();
    expect(onOpenFeed).toHaveBeenCalledOnce();
    expect(onBack).toHaveBeenCalledOnce();
  });

  test("NotificationsScreen renders clean empty and loading states with zero em dashes", () => {
    const emptyHtml = renderToStaticMarkup(<NotificationsScreen items={[]} now={NOW} />);
    expect(read(emptyHtml)).toContain("All caught up");
    expect(read(emptyHtml)).toContain("0 notices");
    expect(read(emptyHtml)).toContain("Nothing new.");
    expect(read(emptyHtml)).not.toContain("\u2014");

    const loadingHtml = renderToStaticMarkup(<NotificationsScreen items={undefined} now={NOW} />);
    expect(read(loadingHtml)).toContain("Syncing notices");
    expect(read(loadingHtml)).toContain("Loading notifications");
    expect(read(loadingHtml)).not.toContain("\u2014");
  });

  test("Game styles both the NotificationsDrawer and full NotificationsScreen with live timestamps", () => {
    serverSays(LIVE_FEED);

    const drawerHtml = renderToStaticMarkup(<Game initialNotificationsOpen />);
    expect(drawerHtml).toContain('role="dialog" aria-modal="true" aria-label="Notifications"');
    expect(drawerHtml).toContain("anc-notifs--drawer");
    expect(drawerHtml).toContain("anc-notif__ago");
    expect(drawerHtml.match(/anc-notif--unread/g)).toHaveLength(2);
    expect(read(drawerHtml)).toContain("Kristian objected to your Run 5km");

    const screenHtml = renderToStaticMarkup(<Game initialScreen="notifications" />);
    const mainHtml = screenHtml.match(/<main[\s\S]*<\/main>/)?.[0] ?? "";
    expect(screenHtml).toContain('data-notifications-theme="daylight-shrine"');
    expect(screenHtml).toContain("anc-notifs--screen");
    expect(screenHtml).toContain("anc-notif__ago");
    expect(read(mainHtml)).toContain("Shrine Bell &amp; Notices");
    expect(read(mainHtml)).not.toContain("\u2014");
    const drawerDialog = drawerHtml.match(/<div class="anc-drawer"[\s\S]*$/)?.[0] ?? "";
    expect(read(drawerDialog)).not.toContain("\u2014");
  });
});
