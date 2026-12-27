import type { ButtonHTMLAttributes } from "react";
import { cx } from "./cx";

export type ButtonVariant = "primary" | "secondary" | "danger" | "ghost";
export type ButtonSize = "normal" | "small";

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  fullWidth?: boolean;
}

/** Tactile pressable button. Defaults to type="button" so it never submits a form by accident. */
export function Button({
  variant = "secondary",
  size = "normal",
  fullWidth = false,
  type = "button",
  className,
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      className={cx(
        "anc-button",
        `anc-button--${variant}`,
        size === "small" && "anc-button--small",
        fullWidth && "anc-button--full",
        className,
      )}
      {...rest}
    />
  );
}
