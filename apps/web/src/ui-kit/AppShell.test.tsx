import { isValidElement, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test, vi } from "vitest";
import {
  APP_MENU,
  AppShell,
  AppShellView,
  HEADER_DESTINATIONS,
  MAIN_CONTENT_ID,
  MISSING_VALUE,
  PIXEL_GLYPHS,
  PIXEL_ICON_GRID,
  PRIMARY_DESTINATIONS,
  PageFrame,
  PixelIcon,
  StatusBar,
  destinationLabel,
  formatCount,
  formatEnergy,
  formatCountdown,
  formatUnread,
  glyphPath,
  initialOf,
  isPixelIconName,
} from "./index";
import { kitCss } from "./styles";

const html = (el: ReactElement) => renderToStaticMarkup(el);
const HOUR = 3_600_000;
const MINUTE = 60_000;

/** Walk a plain element tree (no hooks inside) and collect every element. */
function collect(node: unknown, out: ReactElement[] = []): ReactElement[] {
  if (Array.isArray(node)) {
    for (const child of node) collect(child, out);
  } else if (isValidElement(node)) {
    out.push(node);
    const props = node.props as { children?: unknown };
    collect(props.children, out);
    if (typeof node.type === "function") collect((node.type as (p: unknown) => unknown)(node.props), out);
  }
  return out;
}

const byClass = (tree: unknown, cls: string) =>
  collect(tree).filter((el) => (el.props as { className?: string }).className?.split(" ").includes(cls));

describe("PixelIcon", () => {
  test("every glyph is a full 12×12 grid of # and .", () => {
    for (const [name, rows] of Object.entries(PIXEL_GLYPHS)) {
      expect(rows, name).toHaveLength(PIXEL_ICON_GRID);
      for (const row of rows) expect(row, name).toMatch(/^[#.]{12}$/);
    }
  });

  test("glyphPath merges runs of pixels on a row into one rectangle", () => {
    expect(glyphPath([".##.", "#..#"])).toBe("M1 0h2v1h-2zM0 1h1v1h-1zM3 1h1v1h-1z");
    expect(glyphPath(["...."])).toBe("");
  });

  test("renders at whole-number zoom with crisp edges, hidden from screen readers", () => {
    const out = html(<PixelIcon name="bell" scale={3} />);
    expect(out).toContain('width="36"');
    expect(out).toContain('height="36"');
    expect(out).toContain('viewBox="0 0 12 12"');
    expect(out).toContain('shape-rendering="crispEdges"');
    expect(out).toContain('aria-hidden="true"');
    expect(out).toContain('fill="currentColor"');
  });

  test("defaults to 2× (24px)", () => {
    expect(html(<PixelIcon name="tasks" />)).toContain('width="24"');
  });

  test("isPixelIconName only accepts known glyphs", () => {
    expect(isPixelIconName("pvp")).toBe(true);
    expect(isPixelIconName("toString")).toBe(false);
    expect(isPixelIconName("shop")).toBe(false);
  });
});

describe("status formatting", () => {
  test("formatCount shows non-negative whole numbers and a dash for missing values", () => {
    expect(formatCount(40)).toBe("40");
    expect(formatCount(7.9)).toBe("7");
    expect(formatCount(-3)).toBe("0");
    expect(formatCount(undefined)).toBe(MISSING_VALUE);
    expect(formatCount(Number.NaN)).toBe(MISSING_VALUE);
  });

  test("formatEnergy preserves negative owed energy (D-68)", () => {
    expect(formatEnergy(40)).toBe("40");
    expect(formatEnergy(7.9)).toBe("7");
    expect(formatEnergy(-3)).toBe("-3");
    expect(formatEnergy(-12.7)).toBe("-12");
    expect(formatEnergy(-0)).toBe("0");
    expect(formatEnergy(undefined)).toBe(MISSING_VALUE);
    expect(formatEnergy(Number.NaN)).toBe(MISSING_VALUE);
  });

  test("formatCountdown", () => {
    expect(formatCountdown(4 * HOUR + 5 * MINUTE + 59_000)).toBe("4h 05m");
    expect(formatCountdown(23 * HOUR + 59 * MINUTE)).toBe("23h 59m");
    expect(formatCountdown(42 * MINUTE)).toBe("42m");
    expect(formatCountdown(30_000)).toBe("<1m");
    expect(formatCountdown(0)).toBe("now");
    expect(formatCountdown(-5)).toBe("now");
    expect(formatCountdown(undefined)).toBe(MISSING_VALUE);
    expect(formatCountdown(Number.POSITIVE_INFINITY)).toBe(MISSING_VALUE);
  });

  test("formatUnread caps at 99+ and hides zero", () => {
    expect(formatUnread(3)).toBe("3");
    expect(formatUnread(99)).toBe("99");
    expect(formatUnread(100)).toBe("99+");
    expect(formatUnread(0)).toBeNull();
    expect(formatUnread(undefined)).toBeNull();
    expect(formatUnread(Number.NaN)).toBeNull();
  });

  test("initialOf", () => {
    expect(initialOf("  justin")).toBe("J");
    expect(initialOf("")).toBe("?");
    expect(initialOf(undefined)).toBe("?");
  });
});

describe("StatusBar", () => {
  test("shows negative owed energy in danger tone (D-68)", () => {
    const out = html(<StatusBar energy={-3} totalLevel={12} />);
    expect(out).toContain("anc-badge--danger");
    expect(out).toContain(">Energy</span> <span class=\"anc-status__num\">-3</span>");
  });

  test("shows energy, reset countdown, total level, bell and profile", () => {
    const out = html(
      <StatusBar energy={40} resetInMs={4 * HOUR + 5 * MINUTE} totalLevel={12} unreadCount={3} displayName="Kristian" />,
    );
    expect(out).toContain('role="group" aria-label="Player status"');
    expect(out).toContain("anc-badge--energy");
    expect(out).toContain('<span class="anc-status__num">40</span>');
    expect(out).toContain('<span class="anc-status__num">4h 05m</span>');
    expect(out).toContain("anc-badge--level");
    expect(out).toContain('<span class="anc-status__num">12</span>');
    expect(out).toContain('aria-label="Notifications, 3 unread"');
    expect(out).toContain('<span class="anc-iconbtn__count" aria-hidden="true">3</span>');
    expect(out).toContain('aria-label="Profile, Kristian"');
    expect(out).toContain('<span class="anc-chip__avatar" aria-hidden="true">K</span>');
    expect(out).toContain('<span class="anc-chip__name" aria-hidden="true">Kristian</span>');
  });

  test("with nothing passed, shows dashes and no unread badge", () => {
    const out = html(<StatusBar />);
    expect(out.match(new RegExp(`anc-status__num">${MISSING_VALUE}<`, "g"))).toHaveLength(3);
    expect(out).toContain('aria-label="Notifications"');
    expect(out).not.toContain("anc-iconbtn__count");
    expect(out).toContain('aria-label="Profile"');
    expect(out).not.toContain("anc-chip__name");
  });

  test("marks the bell or chip as the open page", () => {
    expect(html(<StatusBar activeId="notifications" />)).toMatch(/aria-label="Notifications" aria-current="page"/);
    expect(html(<StatusBar activeId="profile" />)).toMatch(/aria-label="Profile" aria-current="page"/);
    expect(html(<StatusBar activeId="tasks" />)).not.toContain("aria-current");
  });

  test("bell and chip call their handlers", () => {
    const onOpenNotifications = vi.fn();
    const onOpenProfile = vi.fn();
    const tree = StatusBar({ onOpenNotifications, onOpenProfile });
    (byClass(tree, "anc-iconbtn")[0].props as { onClick: () => void }).onClick();
    (byClass(tree, "anc-chip")[0].props as { onClick: () => void }).onClick();
    expect(onOpenNotifications).toHaveBeenCalledOnce();
    expect(onOpenProfile).toHaveBeenCalledOnce();
  });
});

describe("AppShell", () => {
  test("menu is the five destinations, each with a pixel icon", () => {
    expect(APP_MENU.map((d) => d.id)).toEqual(PRIMARY_DESTINATIONS.map((d) => d.id));
    for (const item of APP_MENU) expect(isValidElement(item.icon), item.id).toBe(true);
  });

  test("destinationLabel covers menu and header pages", () => {
    expect(destinationLabel("pvp")).toBe("PvP");
    expect(destinationLabel("profile")).toBe("Profile");
    expect(destinationLabel("notifications")).toBe("Notifications");
    expect(destinationLabel("shop")).toBeUndefined();
    expect(HEADER_DESTINATIONS.map((d) => d.id)).toEqual(["notifications", "profile"]);
  });

  test("renders skip link, header title, status, menu and main area", () => {
    const out = html(
      <AppShell activeId="team" status={{ energy: 5 }}>
        Roster
      </AppShell>,
    );
    expect(out.startsWith(`<a class="anc-skip" href="#${MAIN_CONTENT_ID}">Skip to content</a>`)).toBe(true);
    expect(out).toContain('<h1 class="anc-frame__title">Team</h1>');
    expect(out).toContain('<span class="anc-status__num">5</span>');
    expect(out.match(/<svg class="anc-icon"/g)).toHaveLength(6); // five menu icons + bell
    expect(out.match(/aria-current="page"/g)).toHaveLength(1);
    expect(out).toContain(`<main class="anc-frame__main" id="${MAIN_CONTENT_ID}" tabindex="-1">Roster</main>`);
  });

  test("header pages leave the menu with nothing selected", () => {
    const out = html(<AppShell activeId="profile" />);
    expect(out).toContain('<h1 class="anc-frame__title">Profile</h1>');
    expect(out.match(/aria-current="page"/g)).toHaveLength(1);
    expect(out).toMatch(/class="anc-chip" aria-label="Profile" aria-current="page"/);
  });

  test("title override and focus mode", () => {
    const out = html(
      <AppShell activeId="world" title="Battle" focusMode>
        Fight
      </AppShell>,
    );
    expect(out).toContain('<h1 class="anc-frame__title">Battle</h1>');
    expect(out).toContain("anc-frame--focus");
    expect(out).not.toContain("<nav");
    expect(out).toContain('aria-label="Player status"');
  });

  test("menu, bell and chip all report through onNavigate", () => {
    const onNavigate = vi.fn();
    const tree = AppShellView({ activeId: "tasks", onNavigate });
    const elements = collect(tree);
    const menuButtons = elements.filter((el) => (el.props as { className?: string }).className === "anc-nav__button");
    expect(menuButtons).toHaveLength(5);
    (menuButtons[3].props as { onClick: () => void }).onClick();
    (byClass(tree, "anc-iconbtn")[0].props as { onClick: () => void }).onClick();
    (byClass(tree, "anc-chip")[0].props as { onClick: () => void }).onClick();
    expect(onNavigate.mock.calls).toEqual([["team"], ["notifications"], ["profile"]]);
  });

  test("without onNavigate the header buttons get no click handler", () => {
    const tree = AppShellView({ activeId: "tasks" });
    expect((byClass(tree, "anc-chip")[0].props as { onClick?: unknown }).onClick).toBeUndefined();
  });

  test("onOpenNotifications overrides the bell handler and notificationsOpen marks the bell active", () => {
    const onNavigate = vi.fn();
    const onOpenNotifications = vi.fn();
    const tree = AppShellView({ activeId: "tasks", onNavigate, onOpenNotifications, notificationsOpen: true });
    (byClass(tree, "anc-iconbtn")[0].props as { onClick: () => void }).onClick();
    expect(onOpenNotifications).toHaveBeenCalledOnce();
    expect(onNavigate).not.toHaveBeenCalled();

    const out = html(<AppShell activeId="tasks" onNavigate={onNavigate} onOpenNotifications={onOpenNotifications} notificationsOpen />);
    expect(out).toMatch(/aria-label="Notifications" aria-current="page"/);
    expect(out).toContain('<h1 class="anc-frame__title">Tasks</h1>');
  });

  test("fullBleed prop applies the full-bleed class on AppShell and PageFrame", () => {
    const normal = html(<AppShell activeId="tasks">Body</AppShell>);
    expect(normal).not.toContain("anc-frame--full-bleed");

    const shellBleed = html(
      <AppShell activeId="world" fullBleed>
        Map
      </AppShell>,
    );
    expect(shellBleed).toContain("anc-frame--full-bleed");
    expect(shellBleed).toContain('data-full-bleed="true"');

    const frameBleed = html(
      <PageFrame title="World" fullBleed>
        Map
      </PageFrame>,
    );
    expect(frameBleed).toContain("anc-frame--full-bleed");
  });

  test("renders desktop sidebar toggle with aria-expanded and tooltip, and floating expand button when collapsed", () => {
    const expanded = html(<AppShell activeId="tasks">Body</AppShell>);
    expect(expanded).toContain('class="anc-sidebar-toggle"');
    expect(expanded).toContain('aria-expanded="true"');
    expect(expanded).toContain('title="Toggle sidebar (B)"');
    expect(expanded).toContain("Hide menu");
    expect(expanded).not.toContain('class="anc-sidebar-expand"');
    expect(expanded).not.toContain("anc-frame--sidebar-collapsed");

    const collapsed = html(
      <AppShell activeId="world" defaultSidebarCollapsed>
        Map
      </AppShell>,
    );
    expect(collapsed).toContain("anc-frame--sidebar-collapsed");
    expect(collapsed).toContain('data-sidebar-collapsed="true"');
    expect(collapsed).toContain('class="anc-sidebar-expand"');
    expect(collapsed).toContain('aria-expanded="false"');
    expect(collapsed).toContain('aria-label="Show menu"');
    expect(collapsed).toContain('title="Toggle sidebar (B)"');
  });
});

describe("app frame styles", () => {
  test("laptop uses a left sidebar, phone a bottom dock", () => {
    expect(kitCss).toContain('grid-template-areas: "header header" "nav main"');
    expect(kitCss).toContain('grid-template-areas: "header" "main" "nav"');
  });

  test("supports collapsible desktop sidebar and full-bleed main rules", () => {
    expect(kitCss).toContain(".anc-frame--sidebar-collapsed");
    expect(kitCss).toContain(".anc-sidebar-toggle");
    expect(kitCss).toContain(".anc-sidebar-expand");
    expect(kitCss).toMatch(/\.anc-frame--full-bleed \.anc-frame__main \{[^}]*padding: 0/);
  });

  test("header buttons keep the 44px tap target and pixel icons stay crisp", () => {
    expect(kitCss).toMatch(/\.anc-iconbtn, \.anc-chip \{[^}]*min-height: var\(--anc-tap\)/);
    expect(kitCss).toMatch(/\.anc-icon \{[^}]*image-rendering: pixelated/);
  });

  test("skip link only shows on keyboard focus", () => {
    expect(kitCss).toMatch(/\.anc-skip \{[^}]*top: -200px/);
    expect(kitCss).toMatch(/\.anc-skip:focus \{[^}]*top: var\(--anc-space-sm\)/);
  });
});
