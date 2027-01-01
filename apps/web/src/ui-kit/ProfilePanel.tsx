import type { ReactNode } from "react";
import { cx } from "./cx";
import { formatLevel, type SkillLevelsView } from "./SkillLevels";
import { FaceOf } from "./faces";
import { MISSING_VALUE, formatCount } from "./StatusBar";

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

/** What the disputed percentage counts, in one sentence, or null while it is loading. */
export function disputedSentence(disputed: DisputedView | null | undefined): string | null {
  if (disputed === undefined) return null;
  if (disputed === null) return "No disputed percentage yet.";
  const { percent, disputed: count, counted, windowDays } = disputed;
  if (percent === null || !Number.isFinite(percent))
    return windowDays === undefined ? "No disputed percentage yet." : `No tasks ticked in ${windowWords(windowDays)}, so there is no percentage yet.`;
  if (count === undefined || counted === undefined || windowDays === undefined) return "Share of recently ticked tasks that were disputed.";
  return `${formatCount(count)} of ${taskWords(counted)} ticked in ${windowWords(windowDays)} ${count === 1 ? "is" : "are"} disputed.`;
}

/** The cosmetic disputed percentage (D-12) as a sentence, for a screen reader. The number itself is among the facts. */
function DisputedNote({ disputed }: { disputed: DisputedView | null | undefined }) {
  return (
    <p className="anc-sr-only" aria-busy={disputed === undefined || undefined}>
      {disputedSentence(disputed) ?? "Disputed percentage loading"} It is only for show and never changes XP or energy.
    </p>
  );
}

export interface ProfilePanelProps {
  /** The round picture at the top, when it can be pressed. Otherwise it is only shown. */
  avatar?: ReactNode;
  /** Server data. `undefined` while loading (what a live query returns before data arrives). */
  profile: ProfileView | undefined;
  /** The picture of a skill. */
  picture?: (skillId: string) => ReactNode;
  /** What only the player themself can do here: sound, the guide, signing out. */
  children?: ReactNode;
  className?: string;
}

/**
 * The profile on one sheet (docs/design/screens.md §4, screen 11): the name and the total level, what was won, lost and
 * disputed, and every skill. Display only. What the server does not send is left out.
 */
export function ProfilePanel({ profile, picture, avatar, children, className }: ProfilePanelProps) {
  const name = profile?.displayName.trim() || undefined;
  const total = profile?.levels.totalLevel;
  const disputed = profile?.disputed;
  const hasPercent = formatDisputedPercent(disputed?.percent) !== MISSING_VALUE;
  const facts = (
    [
      ["Matches won", profile?.wins],
      ["Matches lost", profile?.losses],
      ["Caught", profile?.captures],
    ] as const
  ).filter(([, count]) => count !== undefined);
  return (
    <section className={cx("anc-pn anc-profile", className)} aria-label="Profile" aria-busy={profile === undefined || undefined}>
      <header className="anc-profile__head">
        {avatar ?? (
          <span className="anc-profile__avatar" aria-hidden="true">
            <FaceOf name={name} />
          </span>
        )}
        {/* h2: the app frame already renders the page's h1 ("Profile"). */}
        <h2 className="anc-profile__name">{profile === undefined ? "Loading profile…" : (name ?? "Unnamed player")}</h2>
        {total !== undefined && Number.isFinite(total) && (
          <p className="anc-profile__total">
            <b>{formatCount(total)}</b> total level
          </p>
        )}
      </header>

      {profile && profile.levels.skills.length > 0 && (
        <ul className="anc-profile__skills" aria-label="Skill levels">
          {profile.levels.skills.map(({ id, name: skill, level, xpIntoLevel, xpForNextLevel }) => (
            <li key={id}>
              <span className="anc-profile__skill-art" aria-hidden="true">
                {picture?.(id)}
                <b>{formatLevel(level)}</b>
              </span>
              <span className="anc-profile__skill-name">{skill}</span>
              <span className="anc-sr-only">
                Level {formatLevel(level)}. {xpForNextLevel === null ? "Max level reached" : `${formatCount(xpIntoLevel)} / ${formatCount(xpForNextLevel)} XP`}
              </span>
              <span className="anc-meter" aria-hidden="true">
                <i style={{ width: `${xpForNextLevel === null ? 100 : Math.round(Math.min(1, Math.max(0, xpIntoLevel / xpForNextLevel)) * 100)}%` }} />
              </span>
            </li>
          ))}
        </ul>
      )}

      <dl className="anc-profile__facts">
        {facts.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{formatCount(value)}</dd>
          </div>
        ))}
        <div>
          <dt>Disputed</dt>
          <dd>{disputed === undefined ? "…" : hasPercent ? formatDisputedPercent(disputed?.percent) : "None yet"}</dd>
        </div>
      </dl>
      <DisputedNote disputed={disputed} />
      {profile?.resetTime && (
        <p className="anc-disputed">
          {profile.isOwn ? "Your" : "Their"} day starts at {formatResetTime(profile.resetTime, profile.timeZone)}.
        </p>
      )}
      {children}
    </section>
  );
}
