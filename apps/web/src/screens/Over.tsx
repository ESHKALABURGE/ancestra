import { useEffect, useRef, type ReactNode } from "react";
import { PixelIcon } from "../ui-kit";
import { cx } from "../ui-kit/cx";

/** Something that opens over a page: the page stays where it was. Escape, the cross and the dark around it all close it. */
export function Over({ label, className, onClose, children }: { label: string; className?: string; onClose: () => void; children: ReactNode }) {
  const cross = useRef<HTMLButtonElement>(null);
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    const before = document.activeElement;
    cross.current?.focus({ preventScroll: true });
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") close.current();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      if (before instanceof HTMLElement) before.focus({ preventScroll: true });
    };
  }, []);
  return (
    <div className="anc-over" role="presentation" onClick={(event) => event.target === event.currentTarget && onClose()}>
      <div className={cx("anc-pn anc-over__box", className)} role="dialog" aria-modal="true" aria-label={label}>
        <button ref={cross} type="button" className="anc-round anc-over__close" aria-label="Close" onClick={onClose}>
          <PixelIcon name="close" scale={1} />
        </button>
        {children}
      </div>
    </div>
  );
}
