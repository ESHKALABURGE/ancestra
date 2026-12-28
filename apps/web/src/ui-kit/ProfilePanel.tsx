import { Badge } from "./Badge";
import { Button } from "./Button";
import { Card } from "./Card";
import { cx } from "./cx";
import { PixelIcon } from "./PixelIcon";
import { SkillLevelsPanel, TotalLevelBadge, type SkillLevelsView } from "./SkillLevels";
import { StatBar } from "./StatBar";
import { MISSING_VALUE, formatCount, initialOf } from "./StatusBar";

/**
 * A player's disputed percentage, exactly as the server counted it (docs/design/honesty.md §2, D-12).
 * Display only: which tasks count, the window and the rounding all live on the server.
 */
export interface DisputedView {
  /** Whole-number percentage from the server. `null` when there are no tasks to count (shows no percentage, never 0%). */
  percent: number | null;
  /** Tasks counted as disputed in the window. */
  disputed?: number;
  /** All tasks counted in the window. */
  counted?: number;
  /** Length of the counting window in the player's own days. A setting on the server (#138), never fixed here. */
  windowDays?: number;
}

/** A lifetime number on the profile. `undefined` means the server does not send it yet; it shows as a dash. */
export type ProfileCount = number | undefined;

/** Everything the profile shows (docs/design/screens.md §4, screen 11). The server sends it; nothing is worked out here. */
export interface ProfileView {
  displayName: string;
  /** True on the player's own profile. Only then is Sign out offered. */
  isOwn: boolean;
  levels: SkillLevelsView;
  /** Server disputed summary (#504 / #542). `undefined` while loading; `null` when unavailable or no player. */
  disputed: DisputedView | null | undefined;
  /** Live PvP wins and losses (docs/design/pvp.md 2.6). */
  wins?: ProfileCount;
  losses?: ProfileCount;
  /** Wild creatures captured. */
  captures?: ProfileCount;
  /** Daily reset as stored at sign-up, "HH:MM" (D-78). Read-only. */
  resetTime?: string;
  /** IANA time zone the reset time is in, e.g. "Asia/Manila". */
  timeZone?: string;
}

/**
 * The disputed percentage as text, e.g. "5%". Shows "—" when there is nothing to count or the value is unusable.
 * Clamps to 0–100 and rounds only as a display guard; the server already sends a whole number.
 */
export function formatDisputedPercent(percent: number | null | undefined): string {
  if (percent === null || percent === undefined || !Number.isFinite(percent)) return MISSING_VALUE;
  return `${Math.round(Math.min(100, Math.max(0, percent)))}%`;
}

/** "the last 30 days", or "today" for a one-day window. */
export function windowWords(days: number): string {
  if (!Number.isFinite(days) || days < 1) return "the counted days";
  const whole = Math.trunc(days);
  return whole === 1 ? "today" : `the last ${whole} days`;
}

/** "1 task" / "40 tasks". */
export function taskWords(count: number): string {
  const shown = formatCount(count);
  return shown === "1" ? "1 task" : `${shown} tasks`;
}

/** "03:00 · Asia/Manila", or "—" when the server has not sent it. Shown as stored, never converted here. */
export function formatResetTime(resetTime: string | undefined, timeZone: string | undefined): string {
  const time = resetTime?.trim();
  if (!time) return MISSING_VALUE;
  const zone = timeZone?.trim();
  return zone ? `${time} · ${zone}` : time;
}

export interface DisputedPanelProps {
  /** `undefined` while loading; `null` when no server count exists yet or there is no player. */
  disputed: DisputedView | null | undefined;
  className?: string;
}

/** The cosmetic disputed percentage (D-12): a big number, what it counts, and a reminder that it changes nothing. */
export function DisputedPanel({ disputed, className }: DisputedPanelProps) {
  const loading = disputed === undefined;
  const hasPercent = !loading && disputed !== null && disputed.percent !== null && Number.isFinite(disputed.percent);
  const shown = loading ? "…" : formatDisputedPercent(disputed?.percent);
  const spoken = loading
    ? "Disputed percentage loading"
    : hasPercent
      ? `${shown} disputed`
      : "No disputed percentage yet";
  const hasCounts =
    !loading &&
    disputed !== null &&
    disputed.disputed !== undefined &&
    disputed.counted !== undefined &&
    disputed.windowDays !== undefined;
  const detailText =
    loading
      ? null
      : disputed === null
        ? "No disputed percentage yet."
        : hasPercent
          ? hasCounts
            ? `${formatCount(disputed.disputed)} of ${taskWords(disputed.counted!)} ticked in ${windowWords(disputed.windowDays!)} ${disputed.disputed === 1 ? "is" : "are"} disputed.`
            : "Share of recently ticked tasks that were disputed."
          : disputed.windowDays !== undefined
            ? `No tasks ticked in ${windowWords(disputed.windowDays)}, so there is no percentage yet.`
            : "No disputed percentage yet.";
  return (
    <Card
      title={
        <span className="anc-profile__card-title">
          <PixelIcon name="feed" />
          Disputed
        </span>
      }
      className={cx("anc-disputed", !hasPercent && "anc-disputed--empty", className)}
      aria-busy={loading || undefined}
    >
      <p className="anc-disputed__value">
        <span className="anc-sr-only">{spoken}</span>
        <span aria-hidden="true">{shown}</span>
      </p>
      {!loading && hasPercent && (
        <StatBar
          label="Share disputed"
          ariaLabel="Share of counted tasks disputed"
          value={Math.min(100, Math.max(0, disputed.percent ?? 0))}
          max={100}
          showNumbers={false}
          className="anc-disputed__bar"
        />
      )}
      {detailText !== null && <p className="anc-disputed__detail">{detailText}</p>}
      <p className="anc-disputed__note">
        <Badge tone="neutral">For show</Badge> It never changes XP, energy or what anyone can do.
      </p>
    </Card>
  );
}

export interface ProfilePanelProps {
  /** Server data. `undefined` while loading (what a live query returns before data arrives). */
  profile: ProfileView | undefined;
  /** Called by the Sign out button. The button only appears on the player's own profile. */
  onSignOut?: () => void;
  className?: string;
}

/**
 * Profile screen body (docs/design/screens.md §4, screen 11): name and Total Level, the cosmetic disputed
 * percentage, lifetime record, daily reset time, skill levels and Sign out. Display only.
 */
export function ProfilePanel({ profile, onSignOut, className }: ProfilePanelProps) {
  const name = profile?.displayName.trim() || undefined;
  return (
    <div className={cx("anc-profile", className)} aria-busy={profile === undefined || undefined}>
      <header className="anc-profile__head">
        <span className="anc-profile__avatar" aria-hidden="true">
          {initialOf(name)}
        </span>
        <div className="anc-profile__who">
          {/* h2: the app frame already renders the page's h1 ("Profile"). */}
          <h2 className="anc-profile__name">{profile === undefined ? "Loading profile…" : (name ?? "Unnamed player")}</h2>
          <span className="anc-profile__badges">
            <TotalLevelBadge totalLevel={profile?.levels.totalLevel} />
            {profile?.isOwn && <Badge tone="info">You</Badge>}
          </span>
        </div>
      </header>

      <div className="anc-profile__grid">
        <DisputedPanel disputed={profile?.disputed} />

        <Card
          title={
            <span className="anc-profile__card-title">
              <PixelIcon name="pvp" />
              Lifetime
            </span>
          }
          className="anc-profile__record"
        >
          <dl className="anc-profile__stats">
            <div className="anc-profile__stat">
              <dt>Wins</dt>
              <dd>{formatCount(profile?.wins)}</dd>
            </div>
            <div className="anc-profile__stat">
              <dt>Losses</dt>
              <dd>{formatCount(profile?.losses)}</dd>
            </div>
            <div className="anc-profile__stat">
              <dt>Captures</dt>
              <dd>{formatCount(profile?.captures)}</dd>
            </div>
          </dl>
        </Card>

        <Card
          title={
            <span className="anc-profile__card-title">
              <PixelIcon name="tasks" />
              Daily reset
            </span>
          }
          className="anc-profile__reset"
        >
          <p className="anc-profile__reset-time">{formatResetTime(profile?.resetTime, profile?.timeZone)}</p>
          <p className="anc-profile__hint">
            {profile?.isOwn ? "Your day starts here. It was set at sign-up and cannot be changed." : "Their day starts here."}
          </p>
        </Card>
      </div>

      <SkillLevelsPanel levels={profile?.levels} className="anc-profile__skills" />

      {profile?.isOwn && onSignOut && (
        <div className="anc-profile__actions">
          <Button variant="ghost" onClick={onSignOut}>
            Sign out
          </Button>
        </div>
      )}
    </div>
  );
}
