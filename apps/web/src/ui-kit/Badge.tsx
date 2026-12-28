import type { HTMLAttributes } from "react";
import { cx } from "./cx";

export type BadgeTone = "neutral" | "energy" | "level" | "success" | "danger" | "info" | "locked" | "ex";

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  tone?: BadgeTone;
}

/** Small pill for counts and states: Energy, Total Level, unread count, Locked, EX. */
export function Badge({ tone = "neutral", className, ...rest }: BadgeProps) {
  return <span className={cx("anc-badge", `anc-badge--${tone}`, className)} {...rest} />;
}
