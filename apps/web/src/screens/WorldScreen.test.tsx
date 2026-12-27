import { useMutation, useQuery } from "convex/react";
import { getFunctionName, type FunctionReference, type FunctionReturnType } from "convex/server";
import { isValidElement, type ReactElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, expect, test, vi } from "vitest";
import type { api } from "../../../../convex/_generated/api";
import {
  OverworldViewport,
  resolveWorldKeyIntent,
  toggleWorldOverlay,
  WorldScreen,
  type WorldOverlay,
} from "./WorldScreen";
import { BIOME_META, resolveBiomeId } from "./worldScreenStyles";

// The screen only shows what the server sends, so the server's answers are stubbed here, one for each question.
vi.mock("convex/react", () => ({ useQuery: vi.fn(), useMutation: vi.fn() }));
type Here = FunctionReturnType<typeof api.walk.here>;
type WorldMap = FunctionReturnType<typeof api.walk.worldMap>;
type Fight = FunctionReturnType<typeof api.battles.view>;
type Battle = Exclude<NonNullable<Fight>, { status: "notStarted" }>;

/** What the screen asked about a fight, in order: the question's arguments, or "skip" when it did not ask. */
let askedAboutFight: unknown[] = [];
const serverSays = (answers: { here?: Here; fight?: Fight; worldMap?: WorldMap }) =>
  vi.mocked(useQuery).mockImplementation(((question: FunctionReference<"query">, args?: unknown) => {
    const name = getFunctionName(question);
    if (name === "battles:view") askedAboutFight.push(args ?? {});
    if (args === "skip") return undefined;
    if (name === "walk:here") return answers.here;
    if (name === "battles:view") return answers.fight;
    if (name === "walk:worldMap") return answers.worldMap;
    if (name === "capture:waiting") return null;
    throw new Error(`The screen asked something this test does not answer: ${name}`);
  }) as typeof useQuery);

beforeEach(() => {
  vi.mocked(useQuery).mockReset();
  askedAboutFight = [];
  // Walking is sent with a guess of the answer, so the stub has that too.
  const send = Object.assign(vi.fn(), { withOptimisticUpdate: () => vi.fn() });
  vi.mocked(useMutation).mockReturnValue(send as unknown as ReturnType<typeof useMutation>);
});

/** The page as a reader sees it: no tags, and one space wherever the markup had a gap. */
const words = () =>
  renderToStaticMarkup(<WorldScreen />).replace(/<!-- -->/g, "").replace(/<[^>]+>/g, " ").replace(/&#x27;/g, "'").replace(/\s+/g, " ");

// MADE-UP TEST CONTENT, in the shape the server sends.
const at = { x: 1, y: 1 };
const here = (inFight: boolean): NonNullable<Here> => ({
  position: { region: at, map: at, tile: { x: 4, y: 6 } },
  fight: inFight ? { kind: "wild" } : null,
  canMove: !inFight,
  movesLeft: 12,
  regionLabel: "Made-up Region",
  entrance: { x: 7, y: 14 },
  boss: null,
  tiles: Array.from({ length: 15 }, () => "grass".slice(0, 1).repeat(15)),
});
const encounterId = "encounter-1" as NonNullable<Fight>["encounterId"];
const runAway = { offered: true, moves: 2, energy: 0 };
const notStarted = (canStart: boolean): Fight => ({ status: "notStarted", encounterId, kind: "wild", canStart, runAway });
const going: Battle = {
  status: "going",
  encounterId,
  kind: "wild",
  creatures: [
    { id: "mine-a", side: "player", classId: "made-up-alder", className: "Alder", health: 110, fullHealth: 110, defeated: false, effects: [], skills: [] },
    { id: "wild-1", side: "wild", classId: "made-up-cedar", className: "Cedar", health: 90, fullHealth: 100, defeated: false, effects: [], skills: [] },
  ],
  turn: {
    creatureId: "mine-a",
    moves: [
      { skillId: "plain-attack", name: "Plain attack", part: null, ex: false, target: "oneEnemy", effects: [{ effect: "strike", strength: 20 }], targets: ["wild-1"] },
    ],
  },
  upcomingTurns: ["mine-a", "wild-1"],
  tieBreakOrder: ["wild-1", "mine-a"],
  eventsFrom: 0,
  events: [],
  eventCount: 0,
  result: null,
  endedBy: null,
  exAwards: [],
  runAway,
};

test("with no fight, the world screen is the map", () => {
  serverSays({ here: here(false), fight: null });
  const text = words();
  expect(text).toContain("Made-up Region");
  expect(text).toContain("Arrow keys work too");
  expect(text).not.toContain("appear");
});

test("a fight that cannot be fought as a real battle yet keeps the old card, on the map, as it was", () => {
  serverSays({ here: here(true), fight: notStarted(false) });
  const text = words();
  expect(text).toContain("A wild creature appears! Battles are not built yet, so for now fighting always wins. Fight Run away");
  expect(text).toContain("Made-up Region");
  expect(text).toContain("Arrow keys work too");
  expect(text).not.toContain("Wild creatures appear!");
});

test("a fight that can really be fought takes the map's place, and the old card is gone", () => {
  serverSays({ here: here(true), fight: notStarted(true) });
  const text = words();
  expect(text).toContain("Wild creatures appear! Fight them, or run away. Fight Run away");
  expect(text).not.toContain("fighting always wins");
  expect(text).not.toContain("Made-up Region");
});

test("opening the world screen in the middle of a fight shows the fight where it was", () => {
  serverSays({ here: here(true), fight: going });
  const text = words();
  expect(text).toContain("Your Alder 1's turn Choose a move.");
  expect(text).toContain("Turn order Your Alder 1 Moving now Wild Cedar 1");
  expect(text).toContain("Wild Cedar 1 Health 90 / 100");
  expect(text).not.toContain("fighting always wins");
  expect(text).not.toContain("Made-up Region");
});

test("the screen asks the server for the player's open fight, and for nothing it would have to remember", () => {
  serverSays({ here: here(true), fight: going });
  words();
  // First it has no fight on the screen, so it asks for no fight by id and asks for the open one.
  expect(askedAboutFight).toEqual(["skip", {}]);
});

test("while the server has not answered, the map says it is loading and no fight is shown", () => {
  serverSays({});
  const text = words();
  expect(text).toContain("Loading…");
  expect(text).not.toContain("appear");
});

/** Collects every interactive button handler in a React element tree by its accessible label. */
function findButtons(node: ReactNode): Record<string, () => void> {
  if (Array.isArray(node)) return Object.assign({}, ...node.map(findButtons));
  if (!isValidElement(node)) return {};
  const props = (node as ReactElement<{ "aria-label"?: string; onClick?: () => void; children?: ReactNode }>).props;
  const own = props.onClick && props["aria-label"] ? { [props["aria-label"]]: props.onClick } : {};
  return { ...own, ...findButtons(props.children) };
}

const sampleMaps = () =>
  Array.from({ length: 9 }, (_, i) => ({
    map: { x: i % 3, y: Math.floor(i / 3) },
    boss: i === 4,
    visited: i === 4 || i === 0,
    travelCost: i === 0 ? 1 : null,
  }));

const sampleWorldMap: NonNullable<WorldMap> = {
  at: { region: { x: 1, y: 1 }, map: { x: 1, y: 1 } },
  regions: [
    { id: "wakeshore", label: "Wakeshore", cell: { x: 1, y: 1 }, open: true, gate: null, maps: sampleMaps() },
    { id: "cinderback", label: "Cinderback", cell: { x: 0, y: 1 }, open: true, gate: null, maps: sampleMaps() },
    {
      id: "underglow",
      label: "Underglow",
      cell: { x: 0, y: 0 },
      open: false,
      gate: { level: 10, bossBeaten: false },
      maps: sampleMaps(),
    },
  ],
};

test("floating in-world arrow pad renders inside the full-screen world viewport and can be toggled", () => {
  serverSays({ here: here(false), fight: null });
  const html = renderToStaticMarkup(<WorldScreen />);

  expect(html).toContain('data-world-viewport=""');
  expect(html).toContain("anc-world-stage");
  expect(html).toContain('data-world-pad-dock=""');
  expect(html.indexOf('data-world-pad-dock=""')).toBeGreaterThan(html.indexOf('data-world-viewport=""'));
  expect(html).toContain("anc-compass--floating");
  expect(html).toContain('aria-label="Walk"');
  // Floating Island Atlas and Terrain Key stay tucked away until opened.
  expect(html).not.toContain('id="anc-world-atlas-overlay"');
  expect(html).not.toContain('id="anc-world-key-popover"');
  expect(html).not.toContain("—");

  // Controls toggle can hide the floating arrow pad for keyboard-only players.
  const hiddenPadHtml = renderToStaticMarkup(<WorldScreen initialShowControls={false} />);
  expect(hiddenPadHtml).toContain('data-world-viewport=""');
  expect(hiddenPadHtml).not.toContain('data-world-pad-dock=""');
  expect(hiddenPadHtml).toContain('aria-label="Show walk controls"');
});

test("clicking Map or pressing M opens and closes the floating Island Atlas overlay", () => {
  const mapData = here(false);
  serverSays({ here: mapData, fight: null, worldMap: sampleWorldMap });

  let overlay: WorldOverlay = "none";
  const renderViewport = () =>
    OverworldViewport({
      here: mapData,
      biome: "region-1",
      biomeMeta: BIOME_META["region-1"],
      inFight: false,
      message: null,
      overlay,
      showControls: true,
      onMove: () => {},
      onFight: () => {},
      onRunAway: () => {},
      onToggleOverlay: (target) => {
        overlay = toggleWorldOverlay(overlay, target);
      },
      onCloseOverlay: () => {
        overlay = "none";
      },
      onToggleControls: () => {},
    });

  // Click Map button -> opens floating Island Atlas overlay.
  findButtons(renderViewport())["Map"]();
  expect(overlay).toBe("atlas");

  const openHtml = renderToStaticMarkup(<WorldScreen initialOverlay={overlay} />);
  expect(openHtml).toContain('id="anc-world-atlas-overlay"');
  expect(openHtml).toContain('role="dialog"');
  expect(openHtml).toContain("Island Cartographer&#x27;s Atlas");
  expect(openHtml).toContain("Wakeshore");
  expect(openHtml).toContain("Cinderback");
  expect(openHtml).toContain("Underglow");
  expect(openHtml).not.toContain("—");

  // Click Map button again -> closes floating Island Atlas overlay.
  findButtons(renderViewport())["Map"]();
  expect(overlay).toBe("none");

  // Pressing M toggles Atlas open, then pressing M again or Escape closes it.
  const openIntent = resolveWorldKeyIntent({ key: "m" }, { inFight: false, overlay });
  expect(openIntent).toEqual({ type: "toggleOverlay", overlay: "atlas" });
  if (openIntent?.type === "toggleOverlay") overlay = toggleWorldOverlay(overlay, openIntent.overlay);
  expect(overlay).toBe("atlas");

  // Walking keys pause while the Atlas overlay is open.
  expect(resolveWorldKeyIntent({ key: "ArrowUp" }, { inFight: false, overlay })).toBeNull();
  expect(resolveWorldKeyIntent({ key: "w" }, { inFight: false, overlay })).toBeNull();

  const closeByM = resolveWorldKeyIntent({ key: "M" }, { inFight: false, overlay });
  expect(closeByM).toEqual({ type: "toggleOverlay", overlay: "atlas" });
  if (closeByM?.type === "toggleOverlay") overlay = toggleWorldOverlay(overlay, closeByM.overlay);
  expect(overlay).toBe("none");

  overlay = "atlas";
  expect(resolveWorldKeyIntent({ key: "Escape" }, { inFight: false, overlay })).toEqual({ type: "closeOverlay" });
});

test("clicking Terrain Key or pressing K toggles the floating Terrain Key popover", () => {
  const mapData = { ...here(false), boss: { x: 10, y: 2 } };
  serverSays({ here: mapData, fight: null });

  let overlay: WorldOverlay = "none";
  const renderViewport = () =>
    OverworldViewport({
      here: mapData,
      biome: "region-1",
      biomeMeta: BIOME_META["region-1"],
      inFight: false,
      message: null,
      overlay,
      showControls: true,
      onMove: () => {},
      onFight: () => {},
      onRunAway: () => {},
      onToggleOverlay: (target) => {
        overlay = toggleWorldOverlay(overlay, target);
      },
      onCloseOverlay: () => {
        overlay = "none";
      },
      onToggleControls: () => {},
    });

  // Click Terrain Key button -> opens floating Terrain Key popover.
  findButtons(renderViewport())["Terrain Key"]();
  expect(overlay).toBe("key");

  const openHtml = renderToStaticMarkup(<WorldScreen initialOverlay={overlay} />);
  expect(openHtml).toContain('id="anc-world-key-popover"');
  expect(openHtml).toContain("Traveler");
  expect(openHtml).toContain("Entrance");
  expect(openHtml).toContain("Boss");
  expect(openHtml).toContain("open ground");
  expect(openHtml).not.toContain("—");

  // Walking still works while peeking at the Terrain Key popover.
  expect(resolveWorldKeyIntent({ key: "d" }, { inFight: false, overlay })).toEqual({ type: "move", direction: "right" });

  // Pressing K toggles the Terrain Key popover closed.
  const closeByK = resolveWorldKeyIntent({ key: "k" }, { inFight: false, overlay });
  expect(closeByK).toEqual({ type: "toggleOverlay", overlay: "key" });
  if (closeByK?.type === "toggleOverlay") overlay = toggleWorldOverlay(overlay, closeByK.overlay);
  expect(overlay).toBe("none");

  // Pressing K again opens it, and clicking the close button dismisses it.
  const openByK = resolveWorldKeyIntent({ key: "K" }, { inFight: false, overlay });
  expect(openByK).toEqual({ type: "toggleOverlay", overlay: "key" });
  if (openByK?.type === "toggleOverlay") overlay = toggleWorldOverlay(overlay, openByK.overlay);
  expect(overlay).toBe("key");

  findButtons(renderViewport())["Close terrain key"]();
  expect(overlay).toBe("none");
});

test("WASD and Arrow keys walk cleanly while ignoring typing inputs and modifier chords", () => {
  expect(resolveWorldKeyIntent({ key: "ArrowUp" }, { inFight: false, overlay: "none" })).toEqual({
    type: "move",
    direction: "up",
  });
  expect(resolveWorldKeyIntent({ key: "w" }, { inFight: false, overlay: "none" })).toEqual({
    type: "move",
    direction: "up",
  });
  expect(resolveWorldKeyIntent({ key: "S" }, { inFight: false, overlay: "none" })).toEqual({
    type: "move",
    direction: "down",
  });
  expect(resolveWorldKeyIntent({ key: "a" }, { inFight: false, overlay: "none" })).toEqual({
    type: "move",
    direction: "left",
  });
  expect(resolveWorldKeyIntent({ key: "D" }, { inFight: false, overlay: "none" })).toEqual({
    type: "move",
    direction: "right",
  });

  // Ignore inputs, textareas, and browser modifier chords.
  expect(
    resolveWorldKeyIntent(
      { key: "w", target: { tagName: "INPUT" } as unknown as EventTarget },
      { inFight: false, overlay: "none" },
    ),
  ).toBeNull();
  expect(
    resolveWorldKeyIntent(
      { key: "m", target: { tagName: "TEXTAREA" } as unknown as EventTarget },
      { inFight: false, overlay: "none" },
    ),
  ).toBeNull();
  expect(resolveWorldKeyIntent({ key: "m", metaKey: true }, { inFight: false, overlay: "none" })).toBeNull();
  expect(resolveWorldKeyIntent({ key: "ArrowDown" }, { inFight: true, overlay: "none" })).toBeNull();
});

test("resolveBiomeId supports both Kristian's #400 names and develop names", () => {
  expect(resolveBiomeId({ regionLabel: "Wakeshore" })).toBe("region-1");
  expect(resolveBiomeId({ regionId: "wakeshore" })).toBe("region-1");
  expect(resolveBiomeId({ regionLabel: "Awakening Coast" })).toBe("region-1");
  expect(resolveBiomeId({ regionId: "region-1" })).toBe("region-1");

  expect(resolveBiomeId({ regionLabel: "Cinderback" })).toBe("region-2");
  expect(resolveBiomeId({ regionId: "cinderback" })).toBe("region-2");
  expect(resolveBiomeId({ regionLabel: "Volcano Slopes" })).toBe("region-2");
  expect(resolveBiomeId({ regionId: "region-2" })).toBe("region-2");

  expect(resolveBiomeId({ regionLabel: "Underglow" })).toBe("locked-region");
  expect(resolveBiomeId({ regionId: "underglow" })).toBe("locked-region");
  expect(resolveBiomeId({ regionLabel: "Inside the Volcano" })).toBe("locked-region");
  expect(resolveBiomeId({ regionId: "locked-region" })).toBe("locked-region");
});
