import type { ReactNode } from "react";
import { cx } from "./cx";
import { PixelIcon } from "./PixelIcon";
import type { PlaceId } from "./softLook";

export interface PageFrameProps {
  /** Screen name shown in the header. */
  title: ReactNode;
  /** Right side of the header: Energy, Total Level, notifications bell, profile chip. */
  status?: ReactNode;
  /** Shows the little house in front of the screen name, which leads back to the first page. */
  onHome?: () => void;
  /** Usually a <NavBar />. */
  nav?: ReactNode;
  /** Battle and live PvP draft: hides navigation so the whole screen goes to the fight (screens.md §3). */
  focusMode?: boolean;
  /** Removes outer main padding and max-width cap so immersive views (like World Map) fill edge-to-edge. */
  fullBleed?: boolean;
  /** Desktop-only: collapses the left sidebar rail so the main area spans full width. */
  sidebarCollapsed?: boolean;
  /** Optional handler to collapse or expand the desktop left sidebar rail. */
  onToggleSidebar?: () => void;
  /** Where the player is in the world: its painting shows behind the page. */
  place?: PlaceId;
  children?: ReactNode;
  className?: string;
  /** Id for the main area, so a "Skip to content" link can jump to it. */
  mainId?: string;
}

/** Outer frame for every screen: header, navigation and the main content area. */
export function PageFrame({
  title,
  onHome,
  status,
  nav,
  focusMode = false,
  fullBleed = false,
  sidebarCollapsed = false,
  onToggleSidebar,
  place,
  children,
  className,
  mainId,
}: PageFrameProps) {
  const showNav = !focusMode && nav !== undefined && nav !== null;
  const canCollapseSidebar = showNav && onToggleSidebar !== undefined;

  return (
    <div
      className={cx(
        "anc-frame",
        focusMode && "anc-frame--focus",
        fullBleed && "anc-frame--full-bleed",
        showNav && sidebarCollapsed && "anc-frame--sidebar-collapsed",
        className,
      )}
      data-place={place}
      data-full-bleed={fullBleed ? "true" : undefined}
      data-sidebar-collapsed={showNav ? (sidebarCollapsed ? "true" : "false") : undefined}
    >
      <header className="anc-frame__header">
        {onHome && (
          <button type="button" className="anc-round anc-frame__home" aria-label="Home" onClick={onHome}>
            <PixelIcon name="home" scale={2} />
          </button>
        )}
        <h1 className="anc-frame__title">{title}</h1>
        {status !== undefined && status !== null && <div className="anc-frame__status">{status}</div>}
      </header>
      {showNav && (
        <div className="anc-frame__nav">
          <div className="anc-frame__nav-inner">
            {canCollapseSidebar && (
              <div className="anc-sidebar-controls">
                <button
                  type="button"
                  className="anc-sidebar-toggle"
                  aria-expanded={!sidebarCollapsed}
                  aria-label={sidebarCollapsed ? "Show menu" : "Hide menu"}
                  title="Toggle sidebar (B)"
                  onClick={onToggleSidebar}
                >
                  <span className="anc-sidebar-toggle__glyph" aria-hidden="true">
                    &laquo;
                  </span>
                  <span className="anc-sidebar-toggle__label">Hide menu</span>
                  <kbd className="anc-sidebar-toggle__key" aria-hidden="true">
                    B
                  </kbd>
                </button>
              </div>
            )}
            {nav}
          </div>
        </div>
      )}
      {canCollapseSidebar && sidebarCollapsed && (
        <button
          type="button"
          className="anc-sidebar-expand"
          aria-expanded={false}
          aria-label="Show menu"
          title="Toggle sidebar (B)"
          onClick={onToggleSidebar}
        >
          <span className="anc-sidebar-toggle__glyph" aria-hidden="true">
            &raquo;
          </span>
          <span className="anc-sidebar-expand__label">Show menu</span>
          <kbd className="anc-sidebar-toggle__key" aria-hidden="true">
            B
          </kbd>
        </button>
      )}
      <main className="anc-frame__main" id={mainId} tabIndex={mainId ? -1 : undefined}>
        {children}
      </main>
    </div>
  );
}
