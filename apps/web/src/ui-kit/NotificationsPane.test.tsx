import { isValidElement, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test, vi } from "vitest";
import {
  CallAlert,
  ChallengeAlert,
  NOTIFICATION_KIND_META,
  NotificationItem,
  NotificationsDrawer,
  NotificationsPane,
  countUnread,
  formatAgo,
  formatAnswerBy,
  formatTeamSize,
  formatWager,
  notificationHeadline,
  sortNotifications,
  type CallAlertProps,
  type NotificationView,
} from "./index";
import { noticeCss } from "./noticeStyles";

const html = (el: ReactElement) => renderToStaticMarkup(el);
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const NOW = Date.UTC(2026, 11, 28, 12);

/** Walk a plain element tree (no hooks inside) and collect every element. */
function collect(node: unknown, out: ReactElement[] = []): ReactElement[] {
  if (Array.isArray(node)) {
    for (const child of node) collect(child, out);
  } else if (isValidElement(node)) {
    out.push(node);
    const props = node.props as { children?: unknown };
    collect(props.children, out);
    if (typeof node.type === "function") collect((node.type as (p: unknown) => unknown)(node.props), out);
  }
  return out;
}

const buttons = (tree: unknown) =>
  collect(tree).filter((el) => el.type === "button") as ReactElement<{ onClick?: () => void; "aria-label"?: string }>[];

const objection: NotificationView = {
  id: "n1",
  kind: "objection",
  who: "Mara",
  task: "Morning run",
  text: "You were at the office then",
  at: NOW - 5 * MINUTE,
  unread: true,
};
const reply: NotificationView = {
  id: "n2",
  kind: "reply",
  who: "Toby",
  task: "Cook dinner",
  text: "I have a photo",
  at: NOW - 2 * HOUR,
  unread: false,
};
const challenge: NotificationView = { id: "n3", kind: "challenge", who: "Ilse", size: 2, wager: 10, at: NOW - MINUTE, unread: true };

describe("formatting helpers", () => {
  test("formatAgo shows short ages and nothing when a time is missing", () => {
    expect(formatAgo(NOW - 10_000, NOW)).toBe("just now");
    expect(formatAgo(NOW - 5 * MINUTE, NOW)).toBe("5m ago");
    expect(formatAgo(NOW - 3 * HOUR, NOW)).toBe("3h ago");
    expect(formatAgo(NOW - 2 * DAY, NOW)).toBe("2d ago");
    expect(formatAgo(NOW + MINUTE, NOW)).toBe("just now");
    expect(formatAgo(NOW, undefined)).toBeNull();
    expect(formatAgo(Number.NaN, NOW)).toBeNull();
  });

  test("formatTeamSize accepts whole sizes from 1 only", () => {
    expect(formatTeamSize(1)).toBe("1v1");
    expect(formatTeamSize(3)).toBe("3v3");
    expect(formatTeamSize(0)).toBeNull();
    expect(formatTeamSize(1.5)).toBeNull();
    expect(formatTeamSize(undefined)).toBeNull();
  });

  test("formatWager names zero as no wager and never shows a made-up number", () => {
    expect(formatWager(10)).toBe("Wager 10 Energy");
    expect(formatWager(0)).toBe("No wager");
    expect(formatWager(-4)).toBe("No wager");
    expect(formatWager(undefined)).toBeNull();
    expect(formatWager(Number.POSITIVE_INFINITY)).toBeNull();
  });

  test("formatAnswerBy shows time left or that time is up", () => {
    expect(formatAnswerBy(90 * MINUTE)).toBe("Answer within 1h 30m");
    expect(formatAnswerBy(0)).toBe("Time is up");
    expect(formatAnswerBy(undefined)).toBeNull();
  });

  test("notificationHeadline says what happened in one sentence", () => {
    expect(notificationHeadline(objection)).toBe("Mara objected to your Morning run");
    expect(notificationHeadline({ ...objection, task: undefined })).toBe("Mara objected to your entry");
    expect(notificationHeadline(reply)).toBe("Toby replied to your objection on Cook dinner");
    expect(notificationHeadline({ ...reply, task: " " })).toBe("Toby replied to your objection");
    expect(notificationHeadline(challenge)).toBe("Ilse challenged you to a 2v2");
    expect(notificationHeadline({ kind: "challenge", who: "  " })).toBe("Someone challenged you");
  });

  test("countUnread and sortNotifications leave the server's list alone", () => {
    const list = [reply, objection, challenge];
    expect(countUnread(list)).toBe(2);
    expect(countUnread(undefined)).toBe(0);
    expect(sortNotifications(list).map((n) => n.id)).toEqual(["n3", "n1", "n2"]);
    expect(list.map((n) => n.id)).toEqual(["n2", "n1", "n3"]);
  });

  test("every kind has its own icon and its own color, so neither has to say it alone", () => {
    expect(Object.keys(NOTIFICATION_KIND_META).sort()).toEqual(["challenge", "objection", "reply"]);
    expect(new Set(Object.values(NOTIFICATION_KIND_META).map(({ icon }) => icon)).size).toBe(3);
    for (const kind of Object.keys(NOTIFICATION_KIND_META)) expect(noticeCss).toContain(`.anc-notif--${kind} { --anc-notif-light:`);
  });
});

describe("NotificationsPane", () => {
  test("shows a loading line while items have not arrived", () => {
    const out = html(<NotificationsPane />);
    expect(out).toContain('role="status"');
    expect(out).toContain("Loading notifications");
    expect(out).not.toContain("<ul");
  });

  test("shows an empty line when there is nothing", () => {
    const out = html(<NotificationsPane items={[]} onMarkAllRead={() => {}} />);
    expect(out).toContain("Nothing new.");
    expect(out).not.toContain("Mark all read");
  });

  test("lists newest first, highlights unread ones and shows the unread count", () => {
    const out = html(<NotificationsPane items={[reply, objection, challenge]} now={NOW} onMarkAllRead={() => {}} />);
    const order = ["Ilse challenged", "Mara objected", "Toby replied"].map((s) => out.indexOf(s));
    expect(order.every((i) => i >= 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    expect(out.match(/anc-notif--unread/g)).toHaveLength(2);
    expect(out).toContain('<span class="anc-sr-only">, 2 unread</span>');
    expect(out.match(/anc-notif__dot/g)).toHaveLength(2);
    expect(out).toContain("Mark all read");
    expect(out).toContain("“You were at the office then”");
    expect(out).toContain("Wager 10 Energy");
    expect(out).toContain("5m ago");
    expect(out).toMatch(/<section class="anc-pn anc-notifs" aria-labelledby="[^"]+">/);
  });

  test("hides ages without a current time and rows are not buttons without onSelect", () => {
    const out = html(<NotificationsPane items={[objection]} />);
    expect(out).not.toContain("ago");
    expect(out).toContain('<div class="anc-notif__button">');
    expect(out).not.toContain("<button");
  });

  test("hides Mark all read when everything is read, and shows a close button with onClose", () => {
    const out = html(<NotificationsPane items={[reply]} onMarkAllRead={() => {}} onClose={() => {}} />);
    expect(out).not.toContain("Mark all read");
    expect(out).not.toContain("unread");
    expect(out).toContain('aria-label="Close notifications"');
  });

  test("escapes text written by players", () => {
    const out = html(<NotificationsPane items={[{ ...objection, text: "<b>liar</b>" }]} />);
    expect(out).not.toContain("<b>liar</b>");
    expect(out).toContain("&lt;b&gt;liar&lt;/b&gt;");
  });
});

describe("NotificationItem", () => {
  test("a tap sends the whole item back", () => {
    const onSelect = vi.fn();
    const [row] = buttons(NotificationItem({ item: challenge, now: NOW, onSelect }));
    row.props.onClick?.();
    expect(onSelect).toHaveBeenCalledWith(challenge);
  });

  test("the row is at least a tap target tall", () => {
    expect(noticeCss).toMatch(/\.anc-notif__button \{[^}]*min-height: var\(--anc-tap\)/);
  });
});

describe("NotificationsDrawer", () => {
  test("renders nothing when closed", () => {
    expect(html(<NotificationsDrawer open={false} onClose={() => {}} items={[objection]} />)).toBe("");
  });

  test("is a labelled modal dialog holding the pane with a close button", () => {
    const out = html(<NotificationsDrawer open onClose={() => {}} items={[objection]} />);
    expect(out).toContain('role="dialog" aria-modal="true" aria-label="Notifications"');
    expect(out).toContain("anc-drawer-backdrop");
    expect(out).toContain('aria-label="Close notifications"');
    expect(out).toContain("Mara objected to your Morning run");
  });

  test("slides up on phone and in from the right from tablet width", () => {
    expect(noticeCss).toContain("animation: anc-drawer-up");
    expect(noticeCss).toMatch(/@media \(min-width: 768px\) \{\s*\.anc-drawer-backdrop \{[^}]*justify-content: flex-end/);
  });
});

describe("ChallengeAlert", () => {
  test("says who challenged and the offer, as an alert", () => {
    const out = html(<ChallengeAlert who="Ilse" size={3} wager={0} answerInMs={5 * MINUTE} />);
    expect(out).toContain("Ilse challenged you to a 3v3");
    expect(out).toContain('<span class="anc-challenge-alert__details">No wager</span>');
    expect(out).toContain('role="timer" aria-label="Answer within 5m"');
    expect(out).not.toContain("<button");
  });

  test("is read out once: what is read out does not hold the time that is left", () => {
    const readOut = (answerInMs: number) => /role="alert">([^<]*)</.exec(html(<ChallengeAlert who="Ilse" size={3} wager={25} answerInMs={answerInMs} />))?.[1];
    expect(readOut(42_000)).toBe("Ilse challenged you to a 3v3. Wager 25 Energy.");
    expect(readOut(41_000)).toBe(readOut(42_000));
  });

  test("counts the last minutes of an offer in seconds", () => {
    expect(formatAnswerBy(59_001)).toBe("Answer within 60s");
    expect(formatAnswerBy(1)).toBe("Answer within 1s");
    expect(formatAnswerBy(0)).toBe("Time is up");
    expect(formatAnswerBy(5 * MINUTE)).toBe("Answer within 5m");
  });

  test("shows no details line when the server sent none", () => {
    expect(html(<ChallengeAlert who="Ilse" />)).not.toContain("anc-challenge-alert__details");
  });

  test("View and dismiss call their handlers", () => {
    const onView = vi.fn();
    const onDismiss = vi.fn();
    const alert = ChallengeAlert({ who: "Ilse", onView, onDismiss });
    const found = buttons(CallAlert(alert.props as CallAlertProps));
    found.find((b) => b.props["aria-label"] === "Dismiss challenge alert")?.props.onClick?.();
    found.find((b) => b.props["aria-label"] === undefined)?.props.onClick?.();
    expect(onDismiss).toHaveBeenCalledOnce();
    expect(onView).toHaveBeenCalledOnce();
  });

  test("respects reduced motion", () => {
    const reduced = noticeCss.slice(noticeCss.lastIndexOf("prefers-reduced-motion"));
    expect(reduced).toContain(".anc-drawer, .anc-challenge-alert { animation: none; }");
  });
});
