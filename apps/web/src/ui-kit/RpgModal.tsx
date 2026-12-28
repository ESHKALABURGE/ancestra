// Carved timber & sunlit parchment RPG dialog modal for capture rolls, creature details, PvP challenges, and confirmations.
import { useEffect, useId, type ReactNode } from "react";
import { cx } from "./cx";
import { PixelIcon } from "./PixelIcon";

export type RpgModalSize = "sm" | "md" | "lg";

export interface RpgModalProps {
  /** Whether the modal is shown. Renders nothing when false. */
  open: boolean;
  /** Dialog heading. */
  title: ReactNode;
  /** Called when the close button, Escape key, or backdrop is activated. */
  onClose?: () => void;
  /** Optional footer row (e.g. Confirm / Cancel buttons). */
  footer?: ReactNode;
  size?: RpgModalSize;
  /** Allow dismissing by clicking the dark shrine backdrop. Defaults to true. */
  closeOnBackdrop?: boolean;
  children?: ReactNode;
  className?: string;
}

/** Tactile 16-bit Daylight Shrine modal dialog with accessible ARIA semantics and Escape-key dismissal. */
export function RpgModal({
  open,
  title,
  onClose,
  footer,
  size = "md",
  closeOnBackdrop = true,
  children,
  className,
}: RpgModalProps) {
  const titleId = useId();

  useEffect(() => {
    if (!open || !onClose) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="anc-modal-backdrop"
      role="presentation"
      onClick={
        closeOnBackdrop && onClose
          ? (event) => {
              if (event.target === event.currentTarget) onClose();
            }
          : undefined
      }
    >
      <div
        className={cx("anc-modal", `anc-modal--${size}`, className)}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        <header className="anc-modal__header">
          <h2 id={titleId} className="anc-modal__title">
            {title}
          </h2>
          {onClose && (
            <button type="button" className="anc-modal__close" aria-label="Close dialog" onClick={onClose}>
              <PixelIcon name="close" scale={1} />
            </button>
          )}
        </header>
        <div className="anc-modal__body">{children}</div>
        {footer !== undefined && footer !== null && <footer className="anc-modal__footer">{footer}</footer>}
      </div>
    </div>
  );
}
