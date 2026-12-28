// Phone pass of the app frame (#169, screens.md §3): persistent dock, World as the raised
// centre button, compact single-line header with Energy, Total Level ("Lv N"), bell and avatar.
// Sound and the guide move from the header to the Profile page on a phone (softLook.test.tsx).
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";
import { APP_MENU, AppShell, FEATURED_DESTINATION, NavBar, StatusBar, breakpoints } from "./index";
import { PHONE_MAX_WIDTH, kitCss } from "./styles";

const PHONE_QUERY = `@media (max-width: ${PHONE_MAX_WIDTH})`;

/** The body of the first `@media` block that starts with `query`, braces matched. */
function mediaBlock(css: string, query: string): string {
  const start = css.indexOf(query);
  if (start < 0) return "";
  const open = css.indexOf("{", start);
  let depth = 0;
  for (let i = open; i < css.length; i += 1) {
    if (css[i] === "{") depth += 1;
    if (css[i] === "}") depth -= 1;
    if (depth === 0) return css.slice(open + 1, i);
  }
  return "";
}

/** The declarations of the first rule in `css` whose selector is exactly `selector`. */
function rule(css: string, selector: string): string {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(?:^|[}\\s])${escaped} \\{([^}]*)\\}`).exec(css)?.[1] ?? "";
}

const phone = mediaBlock(kitCss, PHONE_QUERY);

describe("phone breakpoint", () => {
  test("covers every phone width (375–430px) and stops just before tablet", () => {
    const max = Number.parseFloat(PHONE_MAX_WIDTH);
    expect(max).toBeGreaterThanOrEqual(430);
    expect(max).toBeLessThan(breakpoints.tablet);
    expect(phone).not.toBe("");
  });

  test("phone-only rules never leak into the tablet or laptop layout", () => {
    const outside = kitCss.replace(phone, "");
    expect(outside).not.toContain("anc-nav__button--featured");
    expect(outside).not.toContain(".anc-status__level");
    expect(kitCss).not.toMatch(/\.anc-status__level[^{]*\{[^}]*display:\s*none/);
  });
});

describe("phone frame: header and dock stay on screen", () => {
  test("the frame fills the screen and only the main area scrolls", () => {
    expect(rule(phone, ".anc-frame")).toContain("height: 100dvh");
    const main = rule(phone, ".anc-frame__main");
    expect(main).toContain("min-height: 0");
    expect(main).toContain("overflow-y: auto");
  });

  test("the dock no longer relies on sticky positioning, which its wrapper prevented", () => {
    expect(rule(kitCss, ".anc-nav")).not.toContain("sticky");
  });

  test("the last content row clears the raised World button; focus mode keeps the safe area and fullBleed stays edge-to-edge", () => {
    expect(rule(phone, ".anc-frame__main")).toContain("padding-bottom: calc(var(--anc-space-md) + var(--anc-tap) / 2)");
    expect(rule(phone, ".anc-frame--focus .anc-frame__main")).toContain("env(safe-area-inset-bottom");
    expect(rule(phone, ".anc-frame--full-bleed .anc-frame__main")).toContain("padding: 0");
  });

  test("dock and header buttons react to taps at once, without the grey tap flash", () => {
    for (const sel of [".anc-nav__button", ".anc-iconbtn, .anc-chip"]) {
      const body = rule(kitCss, sel);
      expect(body, sel).toContain("touch-action: manipulation");
      expect(body, sel).toContain("-webkit-tap-highlight-color: transparent");
    }
  });
});

describe("phone dock: World is the signature centre button", () => {
  test("World is the featured destination and sits in the middle of the five", () => {
    expect(FEATURED_DESTINATION).toBe("world");
    expect(APP_MENU.filter((d) => d.featured).map((d) => d.id)).toEqual(["world"]);
    expect(APP_MENU.findIndex((d) => d.featured)).toBe(Math.floor(APP_MENU.length / 2));
  });

  test("NavBar marks only featured items", () => {
    const out = renderToStaticMarkup(
      <NavBar activeId="a" items={[{ id: "a", label: "A" }, { id: "b", label: "B", featured: true }]} />,
    );
    expect(out).toContain('<button type="button" class="anc-nav__button" aria-current="page">');
    expect(out).toContain('<button type="button" class="anc-nav__button anc-nav__button--featured">');
  });

  test("AppShell renders exactly one featured button, the World one", () => {
    const out = renderToStaticMarkup(<AppShell activeId="tasks" />);
    expect(out.match(/anc-nav__button--featured/g)).toHaveLength(1);
    expect(out).toMatch(/class="anc-nav__button anc-nav__button--featured">.*?<span>World<\/span>/);
  });

  test("the raised medallion is a full tap target and keeps the ink outline", () => {
    const medallion = rule(phone, ".anc-nav__button--featured .anc-nav__icon");
    expect(medallion).toContain("width: var(--anc-tap)");
    expect(medallion).toContain("height: var(--anc-tap)");
    expect(medallion).toContain("margin-top: calc(var(--anc-tap) / -2)");
    expect(medallion).toContain("border: 2px solid var(--anc-color-ink)");
  });

  test("when World is open the medallion inverts instead of the whole tab lighting up", () => {
    expect(rule(phone, '.anc-nav__button--featured[aria-current="page"] .anc-nav__icon')).toContain(
      "background: var(--anc-color-ink)",
    );
    expect(renderToStaticMarkup(<AppShell activeId="world" />)).toContain(
      'class="anc-nav__button anc-nav__button--featured" aria-current="page"',
    );
  });
});

describe("phone header: Energy, Total Level, sound toggle, guide, bell and avatar on one line", () => {
  test("Energy carries a pixel icon so the number reads without its word", () => {
    const out = renderToStaticMarkup(<StatusBar energy={40} />);
    expect(out).toMatch(/anc-badge--energy"><svg class="anc-icon" width="12" height="12"/);
  });

  test("Total Level stays visible on phone in compact Lv form while keeping Total accessible", () => {
    const out = renderToStaticMarkup(<StatusBar totalLevel={12} />);
    expect(out).toContain('class="anc-badge anc-badge--level anc-status__level"');
    expect(out).toContain('<span class="anc-status__label">Total </span>Lv');
    expect(out).toContain('<span class="anc-status__num">12</span>');
    expect(rule(phone, ".anc-status__level")).not.toContain("display: none");
    expect(phone).not.toMatch(/\.anc-status__level[^{]*\{[^}]*display:\s*none/);
  });

  test("words hidden on phone stay readable to screen readers", () => {
    const label = rule(phone, ".anc-status .anc-status__label");
    expect(label).toContain("clip: rect(0 0 0 0)");
    expect(label).not.toContain("display: none");
    expect(kitCss).not.toMatch(/anc-status__label[^{]*\{[^}]*display: none/);
  });

  test("the header strip stays on one compact line at 375px with the guide trigger and long titles shorten with an ellipsis", () => {
    const out = renderToStaticMarkup(<StatusBar energy={40} resetInMs={3_600_000} totalLevel={12} />);
    expect(out).toContain('class="anc-guide-btn anc-status__guide"');
    expect(rule(phone, ".anc-frame__header")).toContain("flex-wrap: nowrap");
    expect(rule(phone, ".anc-status")).toContain("flex-wrap: nowrap");
    expect(rule(phone, ".anc-frame__status")).toContain("flex: none");
    expect(rule(phone, ".anc-status__energy")).toContain("flex-direction: column");
    expect(rule(phone, ".anc-status .anc-badge")).toContain("font-size: 0.72rem");
    const guidePhone = rule(phone, ".anc-status .anc-status__guide");
    expect(guidePhone).toContain("padding: 0");
    expect(guidePhone).toContain("touch-action: manipulation");
    const title = rule(kitCss, ".anc-frame__title");
    expect(title).toContain("text-overflow: ellipsis");
    expect(title).toContain("min-width: 0");
  });
});
