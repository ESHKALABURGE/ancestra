import { useCallback, useEffect, useState, type ReactNode } from "react";
import { HowToPlayGuide } from "./HowToPlayGuide";
import { NavBar, PRIMARY_DESTINATIONS, type NavItem } from "./NavBar";
import { PageFrame } from "./PageFrame";
import { PixelIcon, isPixelIconName } from "./PixelIcon";
import type { PlaceId } from "./softLook";
import { StatusBar, type StatusBarProps } from "./StatusBar";

/** The signature adventure button, centred and raised in the phone dock (screens.md §3). */
export const FEATURED_DESTINATION = "world";

/** The first page: your team where you are in the world. The little house in the header leads there, not the menu. */
export const HOME_DESTINATION = "home";

/** The five menu destinations with their pixel icons, in dock order (screens.md §3). */
export const APP_MENU: readonly NavItem[] = PRIMARY_DESTINATIONS.map((item) => ({
  ...item,
  ...(isPixelIconName(item.id) && { icon: <PixelIcon name={item.id} /> }),
  ...(item.id === FEATURED_DESTINATION && { featured: true }),
}));

/** Pages reached from the header instead of the menu (screens.md §3). */
export const HEADER_DESTINATIONS: readonly NavItem[] = [
  { id: "notifications", label: "Notifications" },
  { id: "profile", label: "Profile" },
];

/** Screen name for a destination id, or undefined if the id is unknown. */
export function destinationLabel(id: string): string | undefined {
  return [...PRIMARY_DESTINATIONS, ...HEADER_DESTINATIONS].find((d) => d.id === id)?.label;
}

/** Player numbers for the header. Every field is optional: a missing one shows "—". */
export type AppStatus = Omit<
  StatusBarProps,
  "activeId" | "guideOpen" | "onOpenGuide" | "onOpenNotifications" | "onOpenProfile" | "className"
>;

export const MAIN_CONTENT_ID = "anc-main";

export interface SidebarKeyEventTargetLike {
  tagName?: string;
  isContentEditable?: boolean;
  getAttribute?: (name: string) => string | null;
  closest?: (selector: string) => unknown;
}

export interface SidebarKeyEventLike {
  key: string;
  ctrlKey?: boolean;
  metaKey?: boolean;
  altKey?: boolean;
  repeat?: boolean;
  defaultPrevented?: boolean;
  preventDefault?: () => void;
  target?: EventTarget | SidebarKeyEventTargetLike | null;
}

export interface SidebarKeydownHostLike {
  addEventListener: (type: "keydown", listener: (event: SidebarKeyEventLike) => void) => void;
  removeEventListener: (type: "keydown", listener: (event: SidebarKeyEventLike) => void) => void;
}

const EDITABLE_TAGS = new Set(["INPUT", "TEXTAREA", "SELECT"]);
const EDITABLE_SELECTOR =
  'input, textarea, select, [contenteditable=""], [contenteditable="true"], [contenteditable="plaintext-only"]';

/** Returns true for unmodified `b`, `B`, or `[` presses outside form inputs and contentEditable elements. */
export function isSidebarToggleShortcut(event: SidebarKeyEventLike): boolean {
  if (event.defaultPrevented || event.repeat) return false;
  if (event.ctrlKey || event.metaKey || event.altKey) return false;
  if (event.key !== "b" && event.key !== "B" && event.key !== "[") return false;

  const target = event.target as SidebarKeyEventTargetLike | null | undefined;
  if (target) {
    const tag = target.tagName?.toUpperCase();
    if (tag && EDITABLE_TAGS.has(tag)) return false;
    if (target.isContentEditable) return false;
    const ceAttr = target.getAttribute?.("contenteditable");
    if (ceAttr !== null && ceAttr !== undefined && ceAttr.toLowerCase() !== "false") return false;
    if (target.closest?.(EDITABLE_SELECTOR)) return false;
  }
  return true;
}

/** Attaches the desktop sidebar keyboard shortcut listener (`b`, `B`, `[`) and returns its cleanup callback. */
export function attachSidebarShortcut(host: SidebarKeydownHostLike, onToggle: () => void): () => void {
  const handleKeyDown = (event: SidebarKeyEventLike) => {
    if (!isSidebarToggleShortcut(event)) return;
    event.preventDefault?.();
    onToggle();
  };
  host.addEventListener("keydown", handleKeyDown);
  return () => host.removeEventListener("keydown", handleKeyDown);
}

export interface AppShellProps {
  /** Current destination: a menu id ("tasks", "feed", …) or a header id ("notifications", "profile"). */
  activeId: string;
  /** Called with a destination id from the menu, bell or profile chip. The app decides how to switch screens. */
  onNavigate?: (id: string) => void;
  /** Optional override for the header bell (e.g. toggling NotificationsDrawer over the current screen). */
  onOpenNotifications?: () => void;
  /** Marks the header bell as open while a notifications drawer sits over the current screen. */
  notificationsOpen?: boolean;
  status?: AppStatus;
  /** Overrides the screen name in the header (defaults to the destination's label). */
  title?: ReactNode;
  /** Battle and live PvP draft: hides the menu (screens.md §3). */
  focusMode?: boolean;
  /** Removes outer main padding and max-width cap so immersive views fill edge-to-edge. */
  fullBleed?: boolean;
  /** Where the player is in the world: its painting shows behind the page. */
  place?: PlaceId;
  /** Initial desktop sidebar collapsed state when uncontrolled (defaults to false). */
  defaultSidebarCollapsed?: boolean;
  /** Controlled desktop sidebar collapsed state. */
  sidebarCollapsed?: boolean;
  /** Called whenever the desktop sidebar collapses or expands. */
  onSidebarCollapsedChange?: (collapsed: boolean) => void;
  /** Initial How to Play guide open state when uncontrolled (defaults to false). */
  defaultGuideOpen?: boolean;
  /** Controlled How to Play guide open state. */
  guideOpen?: boolean;
  /** Called whenever the How to Play guide opens or closes. */
  onGuideOpenChange?: (open: boolean) => void;
  children?: ReactNode;
}

export interface AppShellViewProps {
  activeId: string;
  onNavigate?: (id: string) => void;
  onOpenNotifications?: () => void;
  notificationsOpen?: boolean;
  status?: AppStatus;
  title?: ReactNode;
  focusMode?: boolean;
  fullBleed?: boolean;
  /** Where the player is in the world: its painting shows behind the page. */
  place?: PlaceId;
  sidebarCollapsed?: boolean;
  onToggleSidebar?: () => void;
  guideOpen?: boolean;
  onOpenGuide?: () => void;
  onCloseGuide?: () => void;
  children?: ReactNode;
}

/** Pure presentational view for AppShell. */
export function AppShellView({
  activeId,
  onNavigate,
  onOpenNotifications,
  notificationsOpen = false,
  status,
  title,
  focusMode = false,
  fullBleed = false,
  place,
  sidebarCollapsed = false,
  onToggleSidebar,
  guideOpen = false,
  onOpenGuide,
  onCloseGuide,
  children,
}: AppShellViewProps) {
  return (
    <>
      <a className="anc-skip" href={`#${MAIN_CONTENT_ID}`}>
        Skip to content
      </a>
      <PageFrame
        title={title ?? destinationLabel(activeId) ?? ""}
        onHome={onNavigate && activeId !== HOME_DESTINATION ? () => onNavigate(HOME_DESTINATION) : undefined}
        status={
          <StatusBar
            {...status}
            activeId={notificationsOpen ? "notifications" : activeId}
            guideOpen={guideOpen}
            onOpenGuide={onOpenGuide}
            onOpenNotifications={onOpenNotifications ?? (onNavigate ? () => onNavigate("notifications") : undefined)}
            onOpenProfile={onNavigate ? () => onNavigate("profile") : undefined}
          />
        }
        nav={<NavBar items={APP_MENU} activeId={activeId} onSelect={onNavigate} />}
        focusMode={focusMode}
        fullBleed={fullBleed}
        place={place}
        sidebarCollapsed={sidebarCollapsed}
        onToggleSidebar={onToggleSidebar}
        mainId={MAIN_CONTENT_ID}
      >
        {children}
      </PageFrame>
      {guideOpen && <HowToPlayGuide open onClose={onCloseGuide} />}
    </>
  );
}

/**
 * The app frame every signed-in screen sits in: header with player status, the five-destination
 * menu (collapsible left sidebar on laptop, top bar on tablet, bottom dock on phone) and the main area.
 * On phone the header and dock stay fixed and only the main area scrolls.
 * Presentational only: pass the player's numbers in `status` and switch screens in `onNavigate`.
 */
export function AppShell({
  activeId,
  onNavigate,
  onOpenNotifications,
  notificationsOpen = false,
  status,
  title,
  focusMode = false,
  fullBleed = false,
  place,
  defaultSidebarCollapsed = false,
  sidebarCollapsed: controlledCollapsed,
  onSidebarCollapsedChange,
  defaultGuideOpen = false,
  guideOpen: controlledGuideOpen,
  onGuideOpenChange,
  children,
}: AppShellProps) {
  const [uncontrolledCollapsed, setUncontrolledCollapsed] = useState(defaultSidebarCollapsed);
  const [uncontrolledGuideOpen, setUncontrolledGuideOpen] = useState(defaultGuideOpen);
  const isControlled = controlledCollapsed !== undefined;
  const sidebarCollapsed = isControlled ? controlledCollapsed : uncontrolledCollapsed;
  const isGuideControlled = controlledGuideOpen !== undefined;
  const guideOpen = isGuideControlled ? controlledGuideOpen : uncontrolledGuideOpen;

  const toggleSidebar = useCallback(() => {
    if (isControlled) {
      onSidebarCollapsedChange?.(!controlledCollapsed);
      return;
    }
    const next = !uncontrolledCollapsed;
    setUncontrolledCollapsed(next);
    onSidebarCollapsedChange?.(next);
  }, [controlledCollapsed, isControlled, onSidebarCollapsedChange, uncontrolledCollapsed]);

  const setGuideOpen = useCallback(
    (next: boolean) => {
      if (!isGuideControlled) {
        setUncontrolledGuideOpen(next);
      }
      onGuideOpenChange?.(next);
    },
    [isGuideControlled, onGuideOpenChange],
  );

  const openGuide = useCallback(() => setGuideOpen(true), [setGuideOpen]);
  const closeGuide = useCallback(() => setGuideOpen(false), [setGuideOpen]);

  useEffect(() => {
    if (focusMode || typeof window === "undefined") return;
    return attachSidebarShortcut(window, toggleSidebar);
  }, [focusMode, toggleSidebar]);

  return (
    <AppShellView
      activeId={activeId}
      onNavigate={onNavigate}
      onOpenNotifications={onOpenNotifications}
      notificationsOpen={notificationsOpen}
      status={status}
      title={title}
      focusMode={focusMode}
      fullBleed={fullBleed}
      place={place}
      sidebarCollapsed={sidebarCollapsed}
      onToggleSidebar={toggleSidebar}
      guideOpen={guideOpen}
      onOpenGuide={openGuide}
      onCloseGuide={closeGuide}
    >
      {children}
    </AppShellView>
  );
}
