import type { ReactNode } from "react";
import { cx } from "./cx";

export interface PageFrameProps {
  /** Screen name shown in the header. */
  title: ReactNode;
  /** Right side of the header: Energy, Total Level, notifications bell, profile chip. */
  status?: ReactNode;
  /** Usually a <NavBar />. */
  nav?: ReactNode;
  /** Battle and live PvP draft: hides navigation so the whole screen goes to the fight (screens.md §3). */
  focusMode?: boolean;
  children?: ReactNode;
  className?: string;
  /** Id for the main area, so a "Skip to content" link can jump to it. */
  mainId?: string;
}

/** Outer frame for every screen: header, navigation and the main content area. */
export function PageFrame({ title, status, nav, focusMode = false, children, className, mainId }: PageFrameProps) {
  const showNav = !focusMode && nav !== undefined && nav !== null;
  return (
    <div className={cx("anc-frame", focusMode && "anc-frame--focus", className)}>
      <header className="anc-frame__header">
        <h1 className="anc-frame__title">{title}</h1>
        {status !== undefined && status !== null && <div className="anc-frame__status">{status}</div>}
      </header>
      {showNav && <div className="anc-frame__nav">{nav}</div>}
      <main className="anc-frame__main" id={mainId} tabIndex={mainId ? -1 : undefined}>
        {children}
      </main>
    </div>
  );
}
