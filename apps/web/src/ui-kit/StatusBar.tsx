import { memo } from "react";
import { Badge } from "./Badge";
import { cx } from "./cx";
import { GuideTriggerIcon } from "./HowToPlayGuide";
import { PixelIcon } from "./PixelIcon";
import { SoundToggleButton } from "./audio";

const StatusSoundToggle = memo(SoundToggleButton);

/** Shown wherever a number has not arrived yet. Never a made-up value. */
export const MISSING_VALUE = "—";

/** Unread counts above this show as "99+". */
export const UNREAD_CAP = 99;

/** Whole-number display for non-negative counts the server sends (Total Level). */
export function formatCount(value: number | undefined): string {
  if (value === undefined || !Number.isFinite(value)) return MISSING_VALUE;
  return String(Math.max(0, Math.floor(value)));
}

/**
 * Whole-number display for Energy from the server. Allows negative balances because owed energy
 * can carry a player below zero until earned back (D-68).
 */
export function formatEnergy(value: number | undefined): string {
  if (value === undefined || !Number.isFinite(value)) return MISSING_VALUE;
  const whole = Math.trunc(value);
  return whole === 0 ? "0" : String(whole);
}

/**
 * Time left until the player's daily reset, e.g. "4h 05m". Display only: the reset time itself
 * comes from the server (D-78 personal reset); this never decides when a day ends.
 */
export function formatCountdown(ms: number | undefined): string {
  if (ms === undefined || !Number.isFinite(ms)) return MISSING_VALUE;
  if (ms <= 0) return "now";
  const totalMinutes = Math.floor(ms / 60_000);
  if (totalMinutes < 1) return "<1m";
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours === 0) return `${minutes}m`;
  return `${hours}h ${String(minutes).padStart(2, "0")}m`;
}

/** Text for the unread badge on the bell, or null when there is nothing unread. */
export function formatUnread(count: number | undefined): string | null {
  if (count === undefined || !Number.isFinite(count) || count < 1) return null;
  const whole = Math.floor(count);
  return whole > UNREAD_CAP ? `${UNREAD_CAP}+` : String(whole);
}

/** First letter of the display name for the profile avatar. */
export function initialOf(name: string | undefined): string {
  const first = name?.trim().charAt(0);
  return first ? first.toUpperCase() : "?";
}

export interface StatusBarProps {
  /** Energy left today, from the server. */
  energy?: number;
  /** Milliseconds until this player's daily reset, from the server. */
  resetInMs?: number;
  /** Total Level, from the server. */
  totalLevel?: number;
  /** Unread objections and replies (D-13). */
  unreadCount?: number;
  displayName?: string;
  /** Current destination id; marks the bell or the profile chip as the open page. */
  activeId?: string;
  /** Whether the How to Play guide dialog is currently open. */
  guideOpen?: boolean;
  onOpenGuide?: () => void;
  onOpenNotifications?: () => void;
  onOpenProfile?: () => void;
  className?: string;
}

/**
 * Top-right header strip (screens.md §3, #169): Daily Energy with reset countdown, Total Level pill,
 * compact sound toggle, How to Play guide trigger, notifications bell, and profile chip.
 * It only shows numbers it is given; it never calculates them. On phone it compacts onto one line
 * with Energy (icon, number, countdown), Total Level ("Lv N"), sound toggle, guide button, bell, and avatar.
 */
export function StatusBar({
  energy,
  resetInMs,
  totalLevel,
  unreadCount,
  displayName,
  activeId,
  guideOpen = false,
  onOpenGuide,
  onOpenNotifications,
  onOpenProfile,
  className,
}: StatusBarProps) {
  const unread = formatUnread(unreadCount);
  const name = displayName?.trim() || undefined;
  const energyOwed = energy !== undefined && Number.isFinite(energy) && Math.trunc(energy) < 0;
  return (
    <div className={cx("anc-status", className)} role="group" aria-label="Player status">
      <span className={cx("anc-status__energy", energyOwed && "anc-status__energy--owed")}>
        <Badge tone={energyOwed ? "danger" : "energy"}>
          <PixelIcon name="energy" scale={1} />
          <span className="anc-status__label">Energy</span> <span className="anc-status__num">{formatEnergy(energy)}</span>
        </Badge>
        <span className="anc-status__reset">
          <span className="anc-status__label">Resets in </span>
          <span className="anc-status__num">{formatCountdown(resetInMs)}</span>
        </span>
      </span>
      <Badge tone="level" className="anc-status__level">
        <span className="anc-status__level-prefix">
          <span className="anc-status__label">Total </span>Lv
        </span>{" "}
        <span className="anc-status__num">{formatCount(totalLevel)}</span>
      </Badge>
      <StatusSoundToggle compact className="anc-status__sound" />
      <button
        type="button"
        className="anc-guide-btn anc-status__guide"
        aria-label="How to Play guide"
        aria-haspopup="dialog"
        aria-expanded={guideOpen}
        title="How to Play"
        onClick={onOpenGuide}
      >
        <GuideTriggerIcon />
        <span className="anc-guide-btn__label">Guide</span>
      </button>
      <button
        type="button"
        className="anc-iconbtn"
        aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"}
        aria-current={activeId === "notifications" ? "page" : undefined}
        onClick={onOpenNotifications}
      >
        <PixelIcon name="bell" />
        {unread && (
          <span className="anc-iconbtn__count" aria-hidden="true">
            {unread}
          </span>
        )}
      </button>
      <button
        type="button"
        className="anc-chip"
        aria-label={name ? `Profile, ${name}` : "Profile"}
        aria-current={activeId === "profile" ? "page" : undefined}
        onClick={onOpenProfile}
      >
        <span className="anc-chip__avatar" aria-hidden="true">
          {initialOf(name)}
        </span>
        {name && (
          <span className="anc-chip__name" aria-hidden="true">
            {name}
          </span>
        )}
      </button>
    </div>
  );
}
