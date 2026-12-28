import { useConvexAuth, useQuery } from "convex/react";
import { getFunctionName, type FunctionReference, type FunctionReturnType } from "convex/server";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeAll, beforeEach, describe, expect, test, vi } from "vitest";
import type { api } from "../../../../convex/_generated/api";
import type { NotificationView } from "../ui-kit";
import type { FeedEntry } from "./FeedScreen";
import { Game, loadEveryPage } from "./Game";
import { notificationsFromChallenges } from "./notifications";
import { NotificationsScreen } from "./NotificationsScreen";
import { challenges, NOW as OFFERED, offer, SECOND } from "./pvpTestKit";
import type { Challenges } from "./pvpWords";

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

const serverSays = (feed: Feed | undefined, open: Challenges | null = null) =>
  vi.mocked(useQuery).mockImplementation(((question: FunctionReference<"query">, args?: unknown) => {
    if (args === "skip") return undefined;
    const name = getFunctionName(question);
    if (name === "players:me") return SAMPLE_ME;
    if (name === "feed:latest") return feed;
    if (name === "challenges:mine") return open;
    if (name === "fights:endedWithoutYou") return [];
    if (name === "tasks:list") return { lifeSkills: [], tasks: [] };
    if (name === "creatures:list") return [];
    if (name === "tournaments:current") return null;
    if (name === "unlocks:list") return { total: 19, unlocks: [] };
    if (name === "walk:worldMap") return null;
    if (name === "walk:here") return null;
    throw new Error(`Unexpected query in NotificationsScreen.test.tsx: ${name}`);
  }) as typeof useQuery);

// Each page of the game is fetched when it is needed. Here they are all there from the start.
beforeAll(loadEveryPage);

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

describe("Notifications as a page and over a page (#124, D-13, D-48)", () => {
  test("one sheet lists what happened, what was said and how long ago, with what is new marked", () => {
    const html = renderToStaticMarkup(<NotificationsScreen items={SAMPLE_ITEMS} now={NOW} onSelect={vi.fn()} onMarkAllRead={vi.fn()} />);
    const text = read(html);

    expect(html.match(/class="anc-pn /g)).toHaveLength(1);
    expect(html).toContain("anc-notifs--page");
    expect(text).toContain("Notifications , 1 unread");
    expect(html.match(/anc-notif--unread/g)).toHaveLength(1);
    expect(html).toContain('<span class="anc-notif__ago">5m ago</span>');
    expect(html).toContain('<span class="anc-notif__ago">2h ago</span>');
    expect(text).toContain("Kristian objected to your Run 5km");
    expect(text).toContain("GPS split looked short.");
    expect(text).toContain("Justin replied to your objection on Cook a real meal");
    expect(html).toContain(">Mark all read</button>");
    expect(html.match(/<button type="button" class="anc-notif__button"/g)).toHaveLength(2);
    expect(text).not.toContain("\u2014");
  });

  test("says when there is nothing, and when it is still loading", () => {
    const empty = renderToStaticMarkup(<NotificationsScreen items={[]} now={NOW} onMarkAllRead={vi.fn()} />);
    expect(read(empty)).toContain("Nothing new.");
    expect(empty).not.toContain("<button");

    const loading = renderToStaticMarkup(<NotificationsScreen items={undefined} now={NOW} />);
    expect(read(loading)).toContain("Loading notifications");
    expect(read(loading)).not.toContain("Nothing new.");
    expect(read(empty + loading)).not.toContain("\u2014");
  });

  test("Game shows the same live notices in the drawer and on the page", () => {
    serverSays(LIVE_FEED);

    const drawerHtml = renderToStaticMarkup(<Game initialNotificationsOpen />);
    expect(drawerHtml).toContain('role="dialog" aria-modal="true" aria-label="Notifications"');
    expect(drawerHtml).toContain("anc-notif__ago");
    expect(drawerHtml.match(/anc-notif--unread/g)).toHaveLength(2);
    expect(read(drawerHtml)).toContain("Kristian objected to your Run 5km");

    const screenHtml = renderToStaticMarkup(<Game initialScreen="notifications" />);
    const mainHtml = screenHtml.match(/<main[\s\S]*<\/main>/)?.[0] ?? "";
    expect(screenHtml).toContain("anc-notifs--page");
    expect(screenHtml).toContain("anc-notif__ago");
    expect(read(mainHtml)).toContain("Kristian objected to your Run 5km");
    expect(read(mainHtml)).not.toContain("\u2014");
    const drawerDialog = drawerHtml.match(/<div class="anc-drawer"[\s\S]*$/)?.[0] ?? "";
    expect(read(drawerDialog)).not.toContain("\u2014");
  });

  test("an open challenge is in the bell, so the bell never says there is nothing new while one waits", () => {
    serverSays([], challenges({ incoming: offer({ answerBy: Date.now() + 40 * SECOND }) }));
    const html = renderToStaticMarkup(<Game initialNotificationsOpen />);
    expect(read(html)).toContain("Bea challenged you to a 3v3");
    expect(read(html)).toContain("Wager 10 Energy");
    expect(read(html)).not.toContain("Nothing new.");
    expect(html).toContain("Notifications, 1 unread");
  });

  test("a challenge is in the bell only while this player can answer it", () => {
    const listed = (open: Challenges | null | undefined, now = OFFERED, readIds: string[] = []) => notificationsFromChallenges(open, now, readIds);
    const [waiting] = listed(challenges({ incoming: offer() }));
    expect(waiting).toMatchObject({ kind: "challenge", who: "Bea", size: 3, wager: 10, unread: true });
    expect(listed(challenges({ incoming: offer() }), OFFERED, [waiting.id])[0].unread).toBe(false);
    expect(listed(challenges({ incoming: offer() }), OFFERED + 42 * SECOND)).toEqual([]);
    expect(listed(challenges({ incoming: offer({ yourTurn: false }) }))).toEqual([]);
    expect(listed(challenges({ outgoing: offer({ state: "accepted", yourTurn: false, answerBy: null }) }))).toEqual([]);
    for (const none of [null, undefined, challenges()]) expect(listed(none)).toEqual([]);
    // Another wager for a challenge this player sent themselves.
    const counter = listed(challenges({ outgoing: offer({ answerBy: OFFERED + 60 * SECOND }) }));
    expect(read(renderToStaticMarkup(<NotificationsScreen items={counter} now={OFFERED} />))).toContain("Bea wants another wager");
    expect(counter[0].id).not.toBe(waiting.id);
  });
});
