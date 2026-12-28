import type { ReactNode } from "react";
import { cx } from "./cx";

export interface NavItem {
  id: string;
  label: string;
  icon?: ReactNode;
  /** The signature destination: drawn as the raised centre button of the phone dock (screens.md §3). */
  featured?: boolean;
}

/** The five primary destinations, in dock order (docs/design/screens.md §3). Tasks is the default landing. */
export const PRIMARY_DESTINATIONS: readonly NavItem[] = [
  { id: "tasks", label: "Tasks" },
  { id: "feed", label: "Feed" },
  { id: "world", label: "World" },
  { id: "team", label: "Team" },
  { id: "pvp", label: "PvP" },
];

export const DEFAULT_DESTINATION = "tasks";

export interface NavBarProps {
  items?: readonly NavItem[];
  activeId: string;
  onSelect?: (id: string) => void;
}

/** Primary navigation. Bottom dock on phone, top bar on tablet, left sidebar on laptop (layout from styles.ts). */
export function NavBar({ items = PRIMARY_DESTINATIONS, activeId, onSelect }: NavBarProps) {
  return (
    <nav aria-label="Primary">
      <ul className="anc-nav">
        {items.map((item) => (
          <li key={item.id} className="anc-nav__item">
            <button
              type="button"
              className={cx("anc-nav__button", item.featured && "anc-nav__button--featured")}
              aria-current={item.id === activeId ? "page" : undefined}
              onClick={onSelect ? () => onSelect(item.id) : undefined}
            >
              {item.icon !== undefined && (
                <span className="anc-nav__icon" aria-hidden="true">
                  {item.icon}
                </span>
              )}
              <span>{item.label}</span>
            </button>
          </li>
        ))}
      </ul>
    </nav>
  );
}
