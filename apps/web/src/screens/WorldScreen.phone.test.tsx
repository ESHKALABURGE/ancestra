// Phone pass of the world map and region screens (#171, screens.md §1/§3/§4, D-48, D-69):
// 15x15 overworld board, floating HUD pills, >= 44px touch D-pad safely above #169's raised
// bottom dock, Terrain Key drawer, and full-card Island Atlas / Region Zoom modal at 375px-430px.
import { useMutation, useQuery } from "convex/react";
import { getFunctionName, type FunctionReference, type FunctionReturnType } from "convex/server";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, test, vi } from "vitest";
import type { api } from "../../../../convex/_generated/api";
import { AppShell, MIN_TAP_TARGET, breakpoints } from "../ui-kit";
import { PHONE_MAX_WIDTH } from "../ui-kit/styles";
import { WorldScreen } from "./WorldScreen";
import { WORLD_PHONE_MAX_WIDTH, worldScreenCss } from "./worldScreenStyles";

vi.mock("convex/react", () => ({ useQuery: vi.fn(), useMutation: vi.fn() }));

type Here = FunctionReturnType<typeof api.walk.here>;
type World = FunctionReturnType<typeof api.walk.worldMap>;

const PHONE_QUERY = `@media (max-width: ${WORLD_PHONE_MAX_WIDTH})`;
/** Under the laptop breakpoint there is no room beside the map, so the bar goes under it. */
const NARROW_QUERY = `@media (max-width: ${breakpoints.laptop - 0.02}px)`;
const LANDSCAPE_PHONE_QUERY = `${NARROW_QUERY} and (max-height: 500px)`;

/** The body of the first `@media` block whose prelude is exact `query` followed by `{`. */
function mediaBlock(css: string, query: string): string {
  const token = `${query} {`;
  const start = css.indexOf(token);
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

/** The declarations of the first rule in `css` whose selector matches `selector` verbatim. */
function rule(css: string, selector: string): string {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(?:^|[}\\s])${escaped}\\s*\\{([^}]*)\\}`).exec(css)?.[1] ?? "";
}

const phone = mediaBlock(worldScreenCss, PHONE_QUERY);
const narrow = mediaBlock(worldScreenCss, NARROW_QUERY);
const landscapePhone = mediaBlock(worldScreenCss, LANDSCAPE_PHONE_QUERY);

const sampleTiles = Array.from({ length: 15 }, (_, row) =>
  row === 7 ? ".+++++++.+++++." : "#..***...++...#",
);

const sampleHere: NonNullable<Here> = {
  position: { region: { x: 1, y: 1 }, map: { x: 1, y: 1 }, tile: { x: 7, y: 7 } },
  fight: null,
  contest: null,
  canMove: true,
  needsTeam: null,
  stepEnergy: 1,
  regionLabel: "Wakeshore",
  entrance: { x: 7, y: 14 },
  sideEntrances: [
    { x: 0, y: 7 },
    { x: 14, y: 7 },
  ],
  boss: { x: 10, y: 4 },
  bossOffer: { energy: 5, canPay: true },
  tiles: sampleTiles,
};

const sampleMaps = Array.from({ length: 9 }, (_, i) => ({
  map: { x: i % 3, y: Math.floor(i / 3) },
  boss: i === 2,
  classIds: [] as string[], lives: { found: [], notFound: [] },
  visited: i === 0 || i === 2 || i === 4,
  travelCost: i === 0 ? 3 : i === 2 ? 7 : null,
}));

const sampleWorld: NonNullable<World> = {
  at: { region: { x: 1, y: 1 }, map: { x: 1, y: 1 } },
  regions: [
    {
      id: "wakeshore",
      label: "Wakeshore",
      cell: { x: 1, y: 1 },
      open: true,
      gate: null,
      closedUntil: null,
      maps: sampleMaps,
    },
    {
      id: "cinderback",
      label: "Cinderback",
      cell: { x: 0, y: 1 },
      open: true,
      gate: null,
      closedUntil: null,
      maps: sampleMaps,
    },
    {
      id: "underglow",
      label: "Underglow",
      cell: { x: 0, y: 0 },
      open: false,
      gate: { level: 10, bossBeaten: false },
      closedUntil: null,
      maps: sampleMaps,
    },
  ],
};

beforeEach(() => {
  vi.mocked(useQuery).mockImplementation(((question: FunctionReference<"query">, args?: unknown) => {
    const name = getFunctionName(question);
    if (args === "skip") return undefined;
    if (name === "walk:here") return sampleHere;
    if (name === "battles:view") return null;
    if (name === "walk:worldMap") return sampleWorld;
    if (name === "capture:waiting") return null;
    if (name === "creatures:skillBook") return undefined;
    if (name === "creatures:list") return undefined;
    throw new Error(`Unexpected query in phone world test: ${name}`);
  }) as typeof useQuery);

  const send = Object.assign(vi.fn(), { withOptimisticUpdate: () => vi.fn() });
  vi.mocked(useMutation).mockReturnValue(send as unknown as ReturnType<typeof useMutation>);
});

describe("phone breakpoint parity and isolation (#171)", () => {
  test("matches #169 PHONE_MAX_WIDTH, covers 375px to 430px iPhones, and stops before tablet", () => {
    expect(WORLD_PHONE_MAX_WIDTH).toBe(PHONE_MAX_WIDTH);
    const max = Number.parseFloat(WORLD_PHONE_MAX_WIDTH);
    expect(max).toBeGreaterThanOrEqual(430);
    expect(max).toBeLessThan(breakpoints.tablet);
    expect(phone).not.toBe("");
    expect(landscapePhone).not.toBe("");
  });

  test("phone-only hiding rules never leak into tablet or laptop CSS", () => {
    const outside = worldScreenCss.replace(phone, "").replace(landscapePhone, "");
    expect(outside).not.toContain("--anc-world-dock-clearance");
    expect(outside).not.toMatch(/\.anc-overmap-beacon__tooltip\s*\{[^}]*display:\s*none/);
  });
});

describe("overworld 15x15 viewport, floating HUD, and zero horizontal overflow on phone", () => {
  test("fills AppShell's bounded 1fr main slot cleanly with zero horizontal scroll", () => {
    const main = rule(phone, ".anc-frame__main:has(> .anc-world-viewport)");
    expect(main).toContain("overflow: hidden");
    expect(main).toContain("max-width: 100%");

    const viewport = rule(phone, ".anc-world-viewport");
    expect(viewport).toContain("width: 100%");
    expect(viewport).toContain("max-width: 100%");
    expect(viewport).toContain("overflow: hidden");
    expect(viewport).toContain("overflow-x: hidden");
    expect(viewport).toContain("flex-direction: column");

    const framed = rule(phone, ".anc-frame .anc-world-viewport,\n  .anc-frame:has(.anc-frame__nav) .anc-world-viewport");
    expect(framed).toContain("height: 100%");
    expect(framed).toContain("min-height: 0");
  });

  test("gives the whole width to the 15x15 board, and puts the name, the tools and the arrows in a bar under it that covers no tile", () => {
    const stage = rule(narrow, ".anc-world-stage");
    expect(stage).toContain("position: relative");
    expect(stage).toContain("order: 1");
    expect(stage).toContain("max-width: 100%");

    const board = rule(phone, ".anc-world-board");
    expect(board).toContain("width: min(100cqw, 100cqh)");
    expect(board).toContain("max-width: 100%");
    expect(board).toContain("max-height: 100%");
    expect(board).toContain("border-left: 0");
    expect(board).toContain("border-right: 0");

    const bar = rule(narrow, ".anc-world-bar");
    expect(bar).toContain("position: relative");
    expect(bar).toContain("order: 2");
    expect(rule(narrow, ".anc-world-where, .anc-world-dock, .anc-world-bar .anc-world-pad-dock")).toContain("position: static");
    expect(rule(landscapePhone, ".anc-world-viewport")).toContain("flex-direction: row");
  });
});

describe("touch D-pad (>= 44px), instant touch-action, and safe clearance above #169 bottom dock", () => {
  test("reserves clearance above #169's raised center World medallion and relaxes in focus mode", () => {
    expect(MIN_TAP_TARGET).toBeGreaterThanOrEqual(44);
    expect(rule(phone, ".anc-world-viewport")).toContain(
      "--anc-world-dock-clearance: calc(var(--anc-tap) / 2 + 10px)",
    );
    expect(rule(phone, ".anc-frame--focus .anc-world-viewport")).toContain(
      "--anc-world-dock-clearance: calc(10px + env(safe-area-inset-bottom, 0px))",
    );

    // The bar with the arrows ends above the medallion: its padding is at least the 22px the medallion rises.
    const [, bottom] = rule(narrow, ".anc-world-bar").match(/padding: \S+ \S+ (\d+)px/) ?? [];
    expect(Number(bottom)).toBeGreaterThanOrEqual(MIN_TAP_TARGET / 2);
    expect(rule(phone, ".anc-world-key-popover")).toContain("bottom: var(--anc-world-dock-clearance)");
    expect(rule(phone, ".anc-world-atlas-backdrop")).toContain("padding: 10px 8px var(--anc-world-dock-clearance)");
  });

  test("keeps D-pad buttons and all phone action controls at >= 44px with touch-action: manipulation", () => {
    const touchRule = worldScreenCss.match(/\.anc-tile__step-btn,[\s\S]*?\{([^}]*)\}/)?.[1] ?? "";
    expect(touchRule).toContain("touch-action: manipulation");
    expect(touchRule).toContain("-webkit-tap-highlight-color: transparent");
    expect(worldScreenCss).toMatch(/\.anc-button\.anc-compass__btn[\s\S]*?touch-action:\s*manipulation/);

    const compass = rule(phone, ".anc-compass--floating");
    expect(compass).toContain("grid-template-columns: repeat(3, var(--anc-tap))");
    expect(compass).toContain("grid-template-rows: repeat(3, var(--anc-tap))");

    const compassBtn = rule(phone, ".anc-compass--floating .anc-button.anc-compass__btn");
    expect(compassBtn).toContain("min-width: var(--anc-tap)");
    expect(compassBtn).toContain("min-height: var(--anc-tap)");

    for (const selector of [
      ".anc-world-notice__choices .anc-button",
      ".anc-world-atlas-panel .anc-button",
    ]) {
      expect(rule(phone, selector), selector).toContain("min-height: var(--anc-tap)");
    }
    expect(Number(rule(worldScreenCss, ".anc-world-tool").match(/height: (\d+)px/)?.[1])).toBeGreaterThanOrEqual(MIN_TAP_TARGET);

    const pins = rule(phone, ".anc-map-pin,\n  .anc-map-pin-locked");
    expect(pins).toContain("min-height: var(--anc-tap)");
  });
});

describe("Terrain Key drawer, World Overmap, and Region Atlas zoom modal on phone", () => {
  test("anchors Terrain Key drawer cleanly with contained vertical scrolling and zero horizontal overflow", () => {
    const keyPopover = rule(phone, ".anc-world-key-popover");
    expect(keyPopover).toContain("top: auto");
    expect(keyPopover).toContain("left: 8px");
    expect(keyPopover).toContain("right: 8px");
    expect(keyPopover).toContain("overflow-y: auto");
    expect(keyPopover).toContain("overflow-x: hidden");
    expect(keyPopover).toContain("overscroll-behavior: contain");
  });

  test("scales boxless Tolkien cartographic labels for phone readability without collisions or opaque boxes", () => {
    const parseFontPx = (selector: string): number => {
      const match = rule(phone, selector).match(/font-size:\s*([\d.]+)px/);
      return match ? Number.parseFloat(match[1]!) : 0;
    };

    expect(parseFontPx(".anc-lotr-name--open")).toBeGreaterThanOrEqual(22);
    expect(parseFontPx(".anc-lotr-here")).toBeGreaterThanOrEqual(12);
    expect(parseFontPx(".anc-lotr-count")).toBeGreaterThanOrEqual(14);
    expect(parseFontPx(".anc-lotr-name--locked")).toBeGreaterThanOrEqual(18);
    expect(parseFontPx(".anc-lotr-name--uncharted")).toBeGreaterThanOrEqual(15);

    expect(rule(phone, ".anc-lotr-here-group")).toContain("transform: translateY(-20px)");
    expect(rule(phone, ".anc-lotr-meta-row")).toContain("transform: translateY(9px)");
    expect(rule(phone, ".anc-overmap-beacon__tooltip")).toContain("display: none");
  });

  test("fits Atlas modal, Quick Travel 2-column grid, and 3x3 Region Zoom cleanly with zero horizontal scroll", () => {
    const panelBody = rule(phone, ".anc-world-atlas-panel__body");
    expect(panelBody).toContain("overflow-y: auto");
    expect(panelBody).toContain("overflow-x: hidden");
    expect(panelBody).toContain("max-width: 100%");

    expect(rule(phone, ".anc-travel-routes")).toContain("grid-template-columns: repeat(2, minmax(0, 1fr))");
    expect(rule(phone, ".anc-travel-confirm__actions")).toContain("width: 100%");

    expect(rule(phone, ".anc-region-view")).toContain("max-width: 100%");
    expect(rule(phone, ".anc-region-grid-stage")).toContain("max-width: 100%");
    expect(rule(phone, ".anc-region-tile")).toContain("min-height: 104px");
    // While it asks whether to travel, every tile gives room to the two buttons, also one with a price on it.
    expect(rule(phone, ".anc-region-view:has(.anc-travel-confirm) .anc-region-tile")).toContain("min-height: 80px");
    expect(rule(phone, ".anc-region-view:has(.anc-travel-confirm) .anc-region-tile__center")).toContain("min-height: 0");
  });
});

describe("clean SSR rendering inside #169 mobile AppShell", () => {
  test("renders overworld 15x15 board, 8-way touch D-pad, HUD, and boss banner with zero em dashes", () => {
    const html = renderToStaticMarkup(
      <AppShell
        activeId="world"
        fullBleed
        status={{ energy: 40, resetInMs: 3_600_000, displayName: "Jasper" }}
      >
        <WorldScreen />
      </AppShell>,
    );
    const worldOnlyHtml = renderToStaticMarkup(<WorldScreen />);

    expect(html).toContain("anc-frame--full-bleed");
    expect(html).toContain("anc-nav__button--featured");
    expect(html).toContain('data-world-viewport=""');
    expect(html).toContain('data-world-pad-dock=""');
    expect(html).toContain("anc-compass--floating");
    expect(html).toContain("Wakeshore");
    expect(html).toContain("A boss and its escorts are here!");

    for (const label of [
      "Up",
      "Down",
      "Left",
      "Right",
      "Up and left",
      "Up and right",
      "Down and left",
      "Down and right",
    ]) {
      expect(html).toContain(`aria-label="${label}"`);
    }
    expect(worldOnlyHtml).not.toContain("\u2014");
    expect(worldScreenCss).not.toContain("\u2014");
  });

  test("renders Terrain Key drawer, World Overmap, and Zoomed Region Atlas cleanly inside AppShell", () => {
    const status = { energy: 40, resetInMs: 3_600_000, displayName: "Jasper" };

    const keyHtml = renderToStaticMarkup(
      <AppShell activeId="world" fullBleed status={status}>
        <WorldScreen initialOverlay="key" />
      </AppShell>,
    );
    expect(keyHtml).toContain('id="anc-world-key-popover"');
    expect(keyHtml).toContain("Terrain Key");
    expect(keyHtml).toContain("Close terrain key");
    expect(renderToStaticMarkup(<WorldScreen initialOverlay="key" />)).not.toContain("\u2014");

    const overmapHtml = renderToStaticMarkup(
      <AppShell activeId="world" fullBleed status={status}>
        <WorldScreen initialOverlay="atlas" />
      </AppShell>,
    );
    expect(overmapHtml).toContain('id="anc-world-atlas-overlay"');
    expect(overmapHtml).toContain('data-atlas-view="overmap"');
    expect(overmapHtml).toContain('data-lotr-label="true"');
    expect(overmapHtml).toContain('data-shrine-quicktravel="true"');
    expect(overmapHtml).toContain("Wakeshore");
    expect(overmapHtml).toContain("Cinderback");
    expect(overmapHtml).toContain("Underglow");
    expect(renderToStaticMarkup(<WorldScreen initialOverlay="atlas" />)).not.toContain("\u2014");

    const regionHtml = renderToStaticMarkup(
      <AppShell activeId="world" fullBleed status={status}>
        <WorldScreen initialOverlay="atlas" initialAtlasRegionId="wakeshore" />
      </AppShell>,
    );
    expect(regionHtml).toContain('data-atlas-view="region"');
    expect(regionHtml).toContain('data-zoomed-region="wakeshore"');
    expect(regionHtml).toContain("Back to World Map");
    expect(regionHtml).toContain('data-region-tile="travel"');
    expect(regionHtml).toContain('data-region-tile="current"');
    expect(regionHtml).toContain('data-region-tile="unvisited"');
    expect(renderToStaticMarkup(<WorldScreen initialOverlay="atlas" initialAtlasRegionId="wakeshore" />)).not.toContain(
      "\u2014",
    );
  });
});
