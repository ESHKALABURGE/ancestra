// Notifications pane (#122, D-13): new objections, replies and challenges, with unread ones highlighted.
// Display only: the server says what is new and what is read; this never decides either.
import { useEffect, useId, type ReactNode } from "react";
import { Button } from "./Button";
import { cx } from "./cx";
import { PixelIcon, type PixelIconName } from "./PixelIcon";
import { formatCountdown, formatUnread } from "./StatusBar";

/** What a notification is about: someone objected to your tick, replied to your objection, or challenged you. */
export type NotificationKind = "objection" | "reply" | "challenge";

/** One notification as the server sends it. Every field is shown as given; nothing is worked out here. */
export interface NotificationView {
  id: string;
  kind: NotificationKind;
  /** Display name of the other player. */
  who: string;
  /** Objection and reply: the task that was ticked. */
  task?: string;
  /** Objection: the reason given. Reply: the reply text. */
  text?: string;
  /** Challenge: creatures per side, 1 to 3. */
  size?: number;
  /** Challenge: the energy wager on the table. */
  wager?: number;
  /** Challenge: this player sent it, and the other one answered with another wager. */
  counter?: boolean;
  /** When it happened, in milliseconds since 1970, from the server. */
  at: number;
  /** Whether this player has not seen it yet, from the server. */
  unread: boolean;
}

export const NOTIFICATION_KIND_META: Readonly<
  Record<NotificationKind, { label: string; icon: PixelIconName }>
> = {
  objection: { label: "Objection", icon: "mystery" },
  reply: { label: "Reply", icon: "feed" },
  challenge: { label: "Challenge", icon: "pvp" },
};

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** "2v2" for a team size the server sends, or null when it is missing or not a whole number from 1. */
export function formatTeamSize(size: number | undefined): string | null {
  if (size === undefined || !Number.isInteger(size) || size < 1) return null;
  return `${size}v${size}`;
}

/** Wager line for a challenge, or null when the server sent none. */
export function formatWager(wager: number | undefined): string | null {
  if (wager === undefined || !Number.isFinite(wager)) return null;
  const whole = Math.max(0, Math.trunc(wager));
  return whole === 0 ? "No wager" : `Wager ${whole} Energy`;
}

/** Time left to answer a challenge, or null when the server sent none. */
export function formatAnswerBy(ms: number | undefined): string | null {
  if (ms === undefined || !Number.isFinite(ms)) return null;
  return ms <= 0 ? "Time is up" : `Answer within ${formatShortTime(ms)}`;
}

/** An offer lasts a minute, so its last minute is counted in seconds. */
const formatShortTime = (ms: number) => (ms < 2 * MINUTE ? `${Math.max(0, Math.ceil(ms / 1000))}s` : formatCountdown(ms));

/** Short age such as "5m ago". Null when either time is missing, so no made-up time is shown. */
export function formatAgo(at: number | undefined, now: number | undefined): string | null {
  if (at === undefined || now === undefined || !Number.isFinite(at) || !Number.isFinite(now)) return null;
  const ms = Math.max(0, now - at);
  if (ms < MINUTE) return "just now";
  if (ms < HOUR) return `${Math.floor(ms / MINUTE)}m ago`;
  if (ms < DAY) return `${Math.floor(ms / HOUR)}h ago`;
  return `${Math.floor(ms / DAY)}d ago`;
}

/** One plain sentence saying what happened. */
export function notificationHeadline(item: Pick<NotificationView, "kind" | "who" | "task" | "size" | "counter">): string {
  const who = item.who.trim() || "Someone";
  const task = item.task?.trim();
  switch (item.kind) {
    case "objection":
      return task ? `${who} objected to your ${task}` : `${who} objected to your entry`;
    case "reply":
      return task ? `${who} replied to your objection on ${task}` : `${who} replied to your objection`;
    case "challenge": {
      if (item.counter) return `${who} wants another wager`;
      const size = formatTeamSize(item.size);
      return size ? `${who} challenged you to a ${size}` : `${who} challenged you`;
    }
  }
}

/** How many of the given notifications are unread. */
export function countUnread(items: readonly Pick<NotificationView, "unread">[] | undefined): number {
  return items ? items.filter((item) => item.unread).length : 0;
}

/** Newest first, without changing the list it was given. Ties keep the server's order. */
export function sortNotifications<T extends Pick<NotificationView, "at">>(items: readonly T[]): T[] {
  return [...items].sort((a, b) => b.at - a.at);
}

export interface NotificationItemProps {
  item: NotificationView;
  /** Current time in milliseconds, for "5m ago". Leave out to hide ages. */
  now?: number;
  /** Opens what the notification is about (the feed entry or the challenge). */
  onSelect?: (item: NotificationView) => void;
}

/** One row: a seal for its kind, what happened, the reason or reply in quotes, and its age. */
export function NotificationItem({ item, now, onSelect }: NotificationItemProps) {
  const ago = formatAgo(item.at, now);
  const text = item.text?.trim();
  const wager = item.kind === "challenge" ? formatWager(item.wager) : null;
  const body = (
    <>
      <span className="anc-notif__icon" aria-hidden="true">
        <PixelIcon name={NOTIFICATION_KIND_META[item.kind].icon} />
      </span>
      <span className="anc-notif__content">
        <span className="anc-notif__headline">{notificationHeadline(item)}</span>
        {text && <span className="anc-notif__text">“{text}”</span>}
        {wager && <span className="anc-notif__text">{wager}</span>}
      </span>
      <span className="anc-notif__meta">
        {item.unread && <span className="anc-notif__dot">New</span>}
        {ago && <span className="anc-notif__ago">{ago}</span>}
      </span>
    </>
  );
  return (
    <li className={cx("anc-notif", item.unread && "anc-notif--unread", `anc-notif--${item.kind}`)}>
      {onSelect ? (
        <button type="button" className="anc-notif__button" onClick={() => onSelect(item)}>
          {body}
        </button>
      ) : (
        <div className="anc-notif__button">{body}</div>
      )}
    </li>
  );
}

export interface NotificationsPaneProps {
  /** Notifications from the server. Leave out while they are loading. */
  items?: readonly NotificationView[];
  /** Current time in milliseconds, for "5m ago". Leave out to hide ages. */
  now?: number;
  onSelect?: (item: NotificationView) => void;
  /** Tells the server everything has been seen. The button shows only while something is unread. */
  onMarkAllRead?: () => void;
  /** Shows a close button (used by the drawer). */
  onClose?: () => void;
  title?: ReactNode;
  /** What stands under the list. */
  children?: ReactNode;
  className?: string;
}

/** The notifications list as a parchment panel: the title, then newest first. */
export function NotificationsPane({
  items,
  now,
  onSelect,
  onMarkAllRead,
  onClose,
  title = "Notifications",
  children,
  className,
}: NotificationsPaneProps) {
  const titleId = useId();
  const unread = countUnread(items);
  const unreadText = formatUnread(unread);
  return (
    <section className={cx("anc-pn anc-notifs", className)} aria-labelledby={titleId}>
      <header className="anc-notifs__header">
        <h2 id={titleId} className="anc-notifs__title">
          {title}
          {unreadText && <span className="anc-sr-only">, {unreadText} unread</span>}
        </h2>
        <span className="anc-notifs__actions">
          {onMarkAllRead && unread > 0 && (
            <Button size="small" onClick={onMarkAllRead}>
              Mark all read
            </Button>
          )}
          {onClose && (
            <button type="button" className="anc-round" aria-label="Close notifications" onClick={onClose}>
              <PixelIcon name="close" scale={1} />
            </button>
          )}
        </span>
      </header>
      {items === undefined ? (
        <p className="anc-notifs__empty" role="status">
          Loading notifications…
        </p>
      ) : items.length === 0 ? (
        <p className="anc-notifs__empty">Nothing new. Objections, replies and challenges show up here.</p>
      ) : (
        <ul className="anc-notifs__list">
          {sortNotifications(items).map((item) => (
            <NotificationItem key={item.id} item={item} now={now} onSelect={onSelect} />
          ))}
        </ul>
      )}
      {children && <footer className="anc-notifs__foot">{children}</footer>}
    </section>
  );
}

export interface NotificationsDrawerProps extends Omit<NotificationsPaneProps, "onClose"> {
  open: boolean;
  /** Called by the close button, the Escape key or a tap on the dimmed backdrop. */
  onClose: () => void;
}

/**
 * The pane in a drawer over any screen: slides from the right on laptop, up from the bottom on phone
 * (screens.md §3, bell opens the Notifications drawer). Renders nothing when closed.
 */
export function NotificationsDrawer({ open, onClose, ...pane }: NotificationsDrawerProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div
      className="anc-drawer-backdrop"
      role="presentation"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="anc-drawer" role="dialog" aria-modal="true" aria-label="Notifications">
        <NotificationsPane {...pane} onClose={onClose} />
      </div>
    </div>
  );
}

export interface ChallengeAlertProps {
  /** Display name of the challenger. */
  who: string;
  size?: number;
  wager?: number;
  /** Milliseconds until the offer lapses, from the server. Leave out to hide. */
  answerInMs?: number;
  /** Opens the challenge (PvP lobby). */
  onView?: () => void;
  /** Hides the alert. The challenge itself stays in the notifications list. */
  onDismiss?: () => void;
  className?: string;
}

/** "You have been challenged", as a `CallAlert`. */
export function ChallengeAlert({ who, size, wager, answerInMs, onView, onDismiss, className }: ChallengeAlertProps) {
  return (
    <CallAlert
      headline={notificationHeadline({ kind: "challenge", who, size })}
      details={formatWager(wager) ?? undefined}
      leftMs={answerInMs}
      go="View"
      onGo={onView}
      onDismiss={onDismiss}
      dismissLabel="Dismiss challenge alert"
      className={className}
    />
  );
}

export interface CallAlertProps {
  /** What it is about, for the picture and for a screen reader. A challenge when nothing is said. */
  about?: NotificationKind;
  headline: string;
  details?: string;
  /** Milliseconds until it is too late, worked out from the server's moment. Leave out when there is none. */
  leftMs?: number;
  /** What the button that leads there says. */
  go: string;
  onGo?: () => void;
  onDismiss?: () => void;
  dismissLabel?: string;
  /** One small button with the headline and the time, for what must stay in sight. It is not read out by itself. */
  small?: boolean;
  className?: string;
}

/** The last seconds, in which the time turns red. */
const HURRY_MS = 10_000;

/**
 * Something that waits for the player, pinned over whatever page is open: above the dock on phone, top right on laptop.
 * `screens/ChallengeCall.tsx` mounts it once, next to the app frame, so nothing that opens on a page covers it.
 */
export function CallAlert({ about = "challenge", headline, details, leftMs, go, onGo, onDismiss, dismissLabel = "Dismiss", small = false, className }: CallAlertProps) {
  const answerBy = formatAnswerBy(leftMs);
  const icon = (
    <span className="anc-challenge-alert__icon" aria-hidden="true" data-hurry={(leftMs !== undefined && leftMs <= HURRY_MS) || undefined}>
      {leftMs === undefined ? <PixelIcon name={NOTIFICATION_KIND_META[about].icon} scale={2} /> : formatShortTime(leftMs)}
    </span>
  );
  if (small) {
    return (
      <button type="button" className={cx("anc-pn anc-challenge-alert anc-challenge-alert--small", className)} aria-label={[headline, details, go].filter(Boolean).join(". ")} onClick={onGo}>
        {icon}
        <strong className="anc-challenge-alert__headline">{headline}</strong>
      </button>
    );
  }
  return (
    <section className={cx("anc-pn anc-challenge-alert", className)} aria-label={about === "challenge" ? "PvP" : NOTIFICATION_KIND_META[about].label}>
      {/* Read out once. The time that is left changes every second, and a timer is not read out by itself. */}
      <span className="anc-sr-only" role="alert">
        {[headline, details].filter(Boolean).join(". ")}.
      </span>
      {answerBy !== null && <span className="anc-sr-only" role="timer" aria-label={answerBy} />}
      {icon}
      <span className="anc-challenge-alert__content" aria-hidden="true">
        <strong className="anc-challenge-alert__headline">{headline}</strong>
        {details && <span className="anc-challenge-alert__details">{details}</span>}
      </span>
      <span className="anc-challenge-alert__actions">
        {onGo && (
          <Button size="small" variant="primary" onClick={onGo}>
            {go}
          </Button>
        )}
        {onDismiss && (
          <button type="button" className="anc-round" aria-label={dismissLabel} onClick={onDismiss}>
            <PixelIcon name="close" scale={1} />
          </button>
        )}
      </span>
    </section>
  );
}
