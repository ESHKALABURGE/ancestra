import type { ReactNode } from "react";
import { cx } from "./cx";

export type StatTone = "neutral" | "energy" | "xp" | "health" | "danger";

export interface StatBarProps {
  label: ReactNode;
  /** Plain-text name for screen readers when `label` is not a string. */
  ariaLabel?: string;
  value: number;
  max: number;
  tone?: StatTone;
  /** Show "value / max" beside the label. Defaults to true. */
  showNumbers?: boolean;
  className?: string;
}

/** How full a bar is, 0 to 100. Display only: game numbers come from the server. */
export function fillPercent(value: number, max: number): number {
  if (!Number.isFinite(value) || !Number.isFinite(max) || max <= 0) return 0;
  const pct = (value / max) * 100;
  return Math.min(100, Math.max(0, pct));
}

/** Labelled progress bar for XP, Energy, HP and similar. */
export function StatBar({ label, ariaLabel, value, max, tone = "neutral", showNumbers = true, className }: StatBarProps) {
  const pct = fillPercent(value, max);
  const safeMax = Number.isFinite(max) && max > 0 ? max : 0;
  const safeValue = Number.isFinite(value) ? Math.min(Math.max(value, 0), safeMax) : 0;
  const name = ariaLabel ?? (typeof label === "string" ? label : undefined);
  return (
    <div className={cx("anc-stat", tone !== "neutral" && `anc-stat--${tone}`, className)}>
      <div className="anc-stat__head">
        <span>{label}</span>
        {showNumbers && (
          <span className="anc-stat__numbers">
            {value} / {max}
          </span>
        )}
      </div>
      <div
        className="anc-stat__track"
        role="progressbar"
        aria-label={name}
        aria-valuemin={0}
        aria-valuemax={safeMax}
        aria-valuenow={safeValue}
      >
        <div className="anc-stat__fill" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}
