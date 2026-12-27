import type { ReactNode } from "react";
import { NavBar, PRIMARY_DESTINATIONS, type NavItem } from "./NavBar";
import { PageFrame } from "./PageFrame";
import { PixelIcon, isPixelIconName } from "./PixelIcon";
import { StatusBar, type StatusBarProps } from "./StatusBar";

/** The signature adventure button, centred and raised in the phone dock (screens.md §3). */
export const FEATURED_DESTINATION = "world";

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
export type AppStatus = Omit<StatusBarProps, "activeId" | "onOpenNotifications" | "onOpenProfile" | "className">;

export const MAIN_CONTENT_ID = "anc-main";

export interface AppShellProps {
  /** Current destination: a menu id ("tasks", "feed", …) or a header id ("notifications", "profile"). */
  activeId: string;
  /** Called with a destination id from the menu, bell or profile chip. The app decides how to switch screens. */
  onNavigate?: (id: string) => void;
  status?: AppStatus;
  /** Overrides the screen name in the header (defaults to the destination's label). */
  title?: ReactNode;
  /** Battle and live PvP draft: hides the menu (screens.md §3). */
  focusMode?: boolean;
  children?: ReactNode;
}

/**
 * The app frame every signed-in screen sits in: header with player status, the five-destination
 * menu (left sidebar on laptop, top bar on tablet, bottom dock on phone) and the main area.
 * On phone the header and dock stay fixed and only the main area scrolls.
 * Presentational only: pass the player's numbers in `status` and switch screens in `onNavigate`.
 */
export function AppShell({ activeId, onNavigate, status, title, focusMode = false, children }: AppShellProps) {
  return (
    <>
      <a className="anc-skip" href={`#${MAIN_CONTENT_ID}`}>
        Skip to content
      </a>
      <PageFrame
        title={title ?? destinationLabel(activeId) ?? ""}
        status={
          <StatusBar
            {...status}
            activeId={activeId}
            onOpenNotifications={onNavigate ? () => onNavigate("notifications") : undefined}
            onOpenProfile={onNavigate ? () => onNavigate("profile") : undefined}
          />
        }
        nav={<NavBar items={APP_MENU} activeId={activeId} onSelect={onNavigate} />}
        focusMode={focusMode}
        mainId={MAIN_CONTENT_ID}
      >
        {children}
      </PageFrame>
    </>
  );
}
