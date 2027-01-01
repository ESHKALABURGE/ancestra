import { useMutation, useQuery } from "convex/react";
import { getFunctionName, type FunctionReference, type FunctionReturnType } from "convex/server";
import { isValidElement, type ReactElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, expect, test, vi } from "vitest";
import type { api } from "../../../../convex/_generated/api";
import { when } from "./when";
import {
  formatLockedGateRequirement,
  ISLAND_TERRITORIES,
  OVERMAP_VIEWBOX,
  REGION_TERRAIN_SRC,
  regionTerrainImageSrc,
  resolveTerritoryForCell,
  WorldAtlasView,
  WorldMapCard,
  type TravelSelection,
} from "./WorldMapCard";
import {
  OverworldViewport,
  resolveWorldKeyIntent,
  toggleWorldOverlay,
  WorldScreen,
  type WorldOverlay,
  type WorldScreenProps,
} from "./WorldScreen";
import { BIOME_META, resolveBiomeId, worldScreenCss } from "./worldScreenStyles";

// The screen only shows what the server sends, so the server's answers are stubbed here, one for each question.
vi.mock("convex/react", () => ({ useQuery: vi.fn(), useMutation: vi.fn() }));
type Here = FunctionReturnType<typeof api.walk.here>;
type Fight = FunctionReturnType<typeof api.battles.view>;
type World = FunctionReturnType<typeof api.walk.worldMap>;
type Battle = Exclude<NonNullable<Fight>, { status: "notStarted" }>;

/** What the screen asked about a fight, in order: the question's arguments, or "skip" when it did not ask. */
let askedAboutFight: unknown[] = [];
const serverSays = (answers: { here?: Here; fight?: Fight; world?: World; creatures?: unknown }) =>
  vi.mocked(useQuery).mockImplementation(((question: FunctionReference<"query">, args?: unknown) => {
    const name = getFunctionName(question);
    if (name === "battles:view") askedAboutFight.push(args ?? {});
    if (args === "skip") return undefined;
    if (name === "walk:here") return answers.here;
    if (name === "battles:view") return answers.fight;
    if (name === "walk:worldMap") return answers.world;
    if (name === "capture:waiting") return null;
    if (name === "creatures:list") return answers.creatures;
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
const words = (props: WorldScreenProps = {}) =>
  renderToStaticMarkup(<WorldScreen {...props} />)
    .replace(/<!-- -->/g, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&#x27;/g, "'")
    .replace(/\s+/g, " ");

/** The opening tag of the Fight button, or nothing when there is none. */
const fightButton = () => renderToStaticMarkup(<WorldScreen />).match(/<button[^>]*>(?=Fight<)/)?.[0];

// MADE-UP TEST CONTENT, in the shape the server sends.
const at = { x: 1, y: 1 };
const here = (inFight: boolean): NonNullable<Here> => ({
  position: { region: at, map: at, tile: { x: 4, y: 6 } },
  fight: inFight ? { kind: "wild" } : null,
  contest: null,
  canMove: !inFight,
  needsTeam: null,
  stepEnergy: 1,
  regionLabel: "Made-up Region",
  entrance: { x: 7, y: 14 },
  sideEntrances: [
    { x: 0, y: 7 },
    { x: 14, y: 7 },
  ],
  boss: null,
  bossOffer: null,
  tiles: Array.from({ length: 15 }, () => "grass".slice(0, 1).repeat(15)),
});
const encounterId = "encounter-1" as NonNullable<Fight>["encounterId"];
const runAway = { offered: true, energy: 2 };
const notStarted = (canStart: boolean): Fight => ({ status: "notStarted", encounterId, kind: "wild", canStart, runAway });
const going: Battle = {
  status: "going",
  encounterId,
  kind: "wild",
  creatures: [
    { id: "mine-a", side: "player", classId: "made-up-alder", className: "Alder", health: 110, fullHealth: 110, mana: 5, fullMana: 10, defeated: false, effects: [], skills: [] },
    { id: "wild-1", side: "wild", classId: "made-up-cedar", className: "Cedar", health: 90, fullHealth: 100, mana: 3, fullMana: 10, defeated: false, effects: [], skills: [] },
  ],
  turn: {
    creatureId: "mine-a",
    rest: { gives: 2 },
    moves: [
      { skillId: "plain-attack", name: "Plain attack", part: null, cost: 0, ex: false, target: "oneEnemy", effects: [{ effect: "strike", strength: 20 }], targets: ["wild-1"] },
    ],
  },
  upcomingTurns: ["mine-a", "wild-1"],
  upcomingRounds: [1, 1],
  round: 1,
  suddenDeath: { startsAfterRound: 10, share: 0 },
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
  expect(renderToStaticMarkup(<WorldScreen />)).toContain('aria-label="Walk"');
  expect(text).not.toContain("appear");
});

test("in a draft or a match the map says why the player cannot walk, and offers no arrows and no travel", () => {
  const maps = Array.from({ length: 9 }, (_, place) => ({
    map: { x: place % 3, y: Math.floor(place / 3) },
    boss: false,
    classIds: [] as string[],
    visited: place === 4 || place === 5,
    travelCost: place === 5 ? 1 : null,
  }));
  const world: World = {
    at: { region: at, map: at },
    regions: [{ id: "made-up", label: "Made-up Region", cell: at, open: true, gate: null, closedUntil: null, maps }],
  };
  const reason = "You are in a match. Finish it on the PvP screen before you walk on.";

  serverSays({
    here: { ...here(false), canMove: false, contest: { kind: "match", reason, pickBy: null } },
    fight: null,
    world,
  });
  expect(words()).toContain(reason);
  expect(renderToStaticMarkup(<WorldScreen />)).toContain("You are on tile 5, 7.");
  expect(renderToStaticMarkup(<WorldScreen />)).not.toContain('aria-label="Walk"');
  expect(words({ initialOverlay: "atlas" })).not.toContain("Go to map");

  // As soon as the server says it is over, everything is back.
  serverSays({ here: here(false), fight: null, world });
  expect(renderToStaticMarkup(<WorldScreen />)).toContain('aria-label="Walk"');
  expect(words({ initialOverlay: "atlas" })).toContain("Go to map 3, 2 (1 energy)");
  expect(words()).not.toContain(reason);
});

test("with an empty team the map says to choose one first, and the arrows cannot be pressed", () => {
  const needsTeam = "Your team is empty. Choose a creature that can fight before you walk on.";
  const arrows = () => [...renderToStaticMarkup(<WorldScreen />).matchAll(/<button[^>]*aria-label="(?:Up|Down|Left|Right)[^>]*>/g)].map(([tag]) => / disabled/.test(tag));
  serverSays({ here: { ...here(false), canMove: false, needsTeam }, fight: null });
  expect(words()).toContain(`${needsTeam} You can do that on the Team page.`);
  expect(new Set(arrows())).toEqual(new Set([true]));
  serverSays({ here: here(false), fight: null });
  expect(words()).not.toContain(needsTeam);
  expect(new Set(arrows())).toEqual(new Set([false]));
});

test("a region the player closed to themself says until when, and what it needs after that", () => {
  const maps = Array.from({ length: 9 }, (_, place) => ({ map: { x: place % 3, y: Math.floor(place / 3) }, boss: false, classIds: [] as string[], visited: false, travelCost: null }));
  const region = { id: "made-up", label: "Made-up Region", cell: at, open: false, gate: { level: 10, bossBeaten: true }, maps };
  const until = Date.parse("2026-12-29T12:00:00+08:00");
  serverSays({ here: here(false), fight: null, world: { at: { region: at, map: at }, regions: [{ ...region, closedUntil: until }] } });
  expect(words({ initialOverlay: "atlas" })).toContain(
    `Closed to you until ${when.format(until)}, because you removed a task while you were here.`,
  );
  expect(words({ initialOverlay: "atlas" })).toContain("After that it opens at total level 10.");
  serverSays({ here: here(false), fight: null, world: { at: { region: at, map: at }, regions: [{ ...region, closedUntil: null }] } });
  expect(words({ initialOverlay: "atlas" })).toContain("Opens at total level 10.");
  expect(words({ initialOverlay: "atlas" })).not.toContain("Closed to you");
});

test("a fight that cannot be fought as a real battle yet keeps the old card, on the map, as it was", () => {
  serverSays({ here: here(true), fight: notStarted(false) });
  const text = words();
  expect(text).toContain("A wild creature appears! Battles are not built yet, so for now fighting always wins. Fight Run away");
  expect(text).toContain("Made-up Region");
  expect(renderToStaticMarkup(<WorldScreen />)).toContain('aria-label="Walk"');
  expect(text).not.toContain("Wild creatures!");
});

test("a fight that can really be fought takes the map's place, and the old card is gone", () => {
  serverSays({ here: here(true), fight: notStarted(true) });
  const text = words();
  expect(text).toContain("Wild creatures! Fight Run away");
  expect(text).not.toContain("fighting always wins");
  expect(text).not.toContain("Made-up Region");
});

test("without energy the map leads to the tasks, and says nothing about a boss nobody can pay", () => {
  const tired = { ...here(false), canMove: false };
  serverSays({ here: tired, fight: null });
  expect(words()).toContain("You are out of energy. Earn energy");
  serverSays({ here: here(false), fight: null });
  expect(words()).not.toContain("out of energy");
});

test("somebody who never caught a creature is shown where they hide, until they stand there", () => {
  const starter = [{ origin: "starter" }];
  const grown = { ...here(false), tiles: Array.from({ length: 15 }, () => "*".repeat(15)) };
  const seen = (now: typeof grown, creatures: unknown) => {
    serverSays({ here: now, fight: null, creatures });
    return words();
  };
  expect(seen(here(false), starter)).toContain("Creatures hide here:");
  expect(seen(grown, starter)).not.toContain("Creatures hide here:");
  expect(seen(here(false), [...starter, { origin: "captured" }])).not.toContain("Creatures hide here:");
});

test("the map renders connected safe path autotiles and the Terrain Key explains every tile including safe path", () => {
  serverSays({ here: { ...here(false), tiles: Array.from({ length: 15 }, (_, y) => (y === 0 ? "*.=".padEnd(15, "+") : "+".repeat(15))) }, fight: null });
  const mapHtml = renderToStaticMarkup(<WorldScreen />);
  expect(mapHtml).toContain('data-tile-symbol="+"');
  expect(mapHtml).toContain('data-tile-mask="15"');
  expect(mapHtml).toContain('data-terrain-layer="paths"');
  expect(mapHtml).toContain('data-autotile-biome="region-1"');
  expect(mapHtml).not.toContain("—");

  const keyHtml = renderToStaticMarkup(<WorldScreen initialOverlay="key" />);
  expect(keyHtml).toContain('data-terrain-swatch="+"');
  const keyText = words({ initialOverlay: "key" });
  expect(keyText).toContain("safe path");
  expect(keyText).toContain("deep water (blocked)");
  expect(keyText).toContain("wild growth most creatures");
  // Only what is on this map.
  expect(keyText).not.toContain("rock");
  expect(keyText).not.toContain("—");
});

test("opening the world screen in the middle of a fight shows the fight where it was", () => {
  serverSays({ here: here(true), fight: going });
  const text = words();
  expect(text).toContain("Alder's turn Choose a move.");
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

test("a boss on offer says its price before anything starts, and the player can still walk on", () => {
  serverSays({ here: { ...here(false), bossOffer: { energy: 7, canPay: true } }, fight: null });
  const text = words();
  expect(text).toContain("A boss and its escorts are here! It costs 7 energy, win or lose.");
  expect(renderToStaticMarkup(<WorldScreen />)).toContain('aria-label="Walk"');
  expect(fightButton()).not.toContain("disabled");
  expect(text).not.toContain("—");
});

test("a player who cannot pay for the boss is told so, and cannot press Fight", () => {
  serverSays({ here: { ...here(false), bossOffer: { energy: 7, canPay: false } }, fight: null });
  expect(words()).toContain("It costs 7 energy. You do not have that much yet.");
  expect(fightButton()).toContain("disabled");
});

test("a boss the player has already fought today says when it opens again, and Fight cannot be pressed", () => {
  serverSays({ here: { ...here(false), bossOffer: { energy: 7, canPay: true, opensAgainAt: "03:00" } }, fight: null });
  expect(words()).toContain("You can again from 03:00.");
  expect(fightButton()).toContain("disabled");
});

test("with no boss on offer, nothing is said about one", () => {
  serverSays({ here: { ...here(false), boss: { x: 4, y: 6 } }, fight: null });
  expect(words()).not.toContain("escorts");
  expect(fightButton()).toBeUndefined();
});

test("while the server has not answered, the map says it is loading and no fight is shown", () => {
  serverSays({});
  const text = words();
  expect(text).toContain("Loading…");
  expect(text).not.toContain("appear");
});

test("the map marks the main entrance and the side ones, and explains them in Terrain Key (#371)", () => {
  serverSays({ here: here(false), fight: null });
  const html = renderToStaticMarkup(<WorldScreen />);
  const markers = [...html.matchAll(/<span class="anc-tile[^"]*"[^>]*>/g)].map((tag) => {
    const match = tag[0].match(/data-tile-marker="([^"]+)"/);
    return match ? match[1] : null;
  });
  expect([markers[14 * 15 + 7], markers[7 * 15], markers[7 * 15 + 14]]).toEqual(["E", "e", "e"]);
  expect(html).toContain("anc-tile--side-entrance");

  const keyText = words({ initialOverlay: "key" });
  expect(keyText).toContain("Side entrance");
  expect(keyText).toContain("If you lose a fight, you wake up at an entrance.");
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
    classIds: ["emberoth", "zephyrn"],
    visited: i === 4 || i === 0,
    travelCost: i === 0 ? 1 : null,
  }));

const sampleWorldMap: NonNullable<World> = {
  at: { region: { x: 1, y: 1 }, map: { x: 1, y: 1 } },
  regions: [
    { id: "wakeshore", label: "Wakeshore", cell: { x: 1, y: 1 }, open: true, gate: null, closedUntil: null, maps: sampleMaps() },
    { id: "cinderback", label: "Cinderback", cell: { x: 0, y: 1 }, open: true, gate: null, closedUntil: null, maps: sampleMaps() },
    {
      id: "underglow",
      label: "Underglow",
      cell: { x: 0, y: 0 },
      open: false,
      gate: { level: 10, bossBeaten: false },
      closedUntil: null,
      maps: sampleMaps(),
    },
  ],
};

test("floating in-world arrow pad renders inside the full-screen world viewport", () => {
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
});

test("clicking Map or pressing M opens and closes the floating Island Atlas overlay", () => {
  const mapData = here(false);
  serverSays({ here: mapData, fight: null, world: sampleWorldMap });

  let overlay: WorldOverlay = "none";
  const renderViewport = () =>
    OverworldViewport({
      here: mapData,
      biome: "region-1",
      biomeMeta: BIOME_META["region-1"],
      inFight: false,
      inContest: false,
      message: null,
      overlay,
      onMove: () => {},
      onFight: () => {},
      onRunAway: () => {},
      onBossFight: () => {},
      onToggleOverlay: (target) => {
        overlay = toggleWorldOverlay(overlay, target);
      },
      onCloseOverlay: () => {
        overlay = "none";
      },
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
  const openIntent = resolveWorldKeyIntent({ key: "m" }, { inFight: false, inContest: false, overlay });
  expect(openIntent).toEqual({ type: "toggleOverlay", overlay: "atlas" });
  if (openIntent?.type === "toggleOverlay") overlay = toggleWorldOverlay(overlay, openIntent.overlay);
  expect(overlay).toBe("atlas");

  // Walking keys pause while the Atlas overlay is open.
  expect(resolveWorldKeyIntent({ key: "ArrowUp" }, { inFight: false, inContest: false, overlay })).toBeNull();
  expect(resolveWorldKeyIntent({ key: "w" }, { inFight: false, inContest: false, overlay })).toBeNull();

  const closeByM = resolveWorldKeyIntent({ key: "M" }, { inFight: false, inContest: false, overlay });
  expect(closeByM).toEqual({ type: "toggleOverlay", overlay: "atlas" });
  if (closeByM?.type === "toggleOverlay") overlay = toggleWorldOverlay(overlay, closeByM.overlay);
  expect(overlay).toBe("none");

  overlay = "atlas";
  expect(resolveWorldKeyIntent({ key: "Escape" }, { inFight: false, inContest: false, overlay })).toEqual({
    type: "closeOverlay",
  });
});

test("clicking Terrain Key or pressing K toggles the floating Terrain Key popover", () => {
  const mapData = { ...here(false), boss: { x: 10, y: 2 }, tiles: Array.from({ length: 15 }, () => ".".repeat(15)) };
  serverSays({ here: mapData, fight: null });

  let overlay: WorldOverlay = "none";
  const renderViewport = () =>
    OverworldViewport({
      here: mapData,
      biome: "region-1",
      biomeMeta: BIOME_META["region-1"],
      inFight: false,
      inContest: false,
      message: null,
      overlay,
      onMove: () => {},
      onFight: () => {},
      onRunAway: () => {},
      onBossFight: () => {},
      onToggleOverlay: (target) => {
        overlay = toggleWorldOverlay(overlay, target);
      },
      onCloseOverlay: () => {
        overlay = "none";
      },
    });

  // Click Terrain Key button -> opens floating Terrain Key popover.
  findButtons(renderViewport())["Terrain Key"]();
  expect(overlay).toBe("key");

  const openHtml = renderToStaticMarkup(<WorldScreen initialOverlay={overlay} />);
  expect(openHtml).toContain('id="anc-world-key-popover"');
  expect(openHtml).toContain("You</span>");
  expect(openHtml).toContain("Entrance</span>");
  expect(openHtml).toContain("Side entrance</span>");
  expect(openHtml).toContain("Boss</span>");
  expect(openHtml).toContain("open ground");
  expect(openHtml).not.toContain("—");

  // Walking still works while peeking at the Terrain Key popover.
  expect(resolveWorldKeyIntent({ key: "d" }, { inFight: false, inContest: false, overlay })).toEqual({
    type: "move",
    direction: "right",
  });

  // Pressing K toggles the Terrain Key popover closed.
  const closeByK = resolveWorldKeyIntent({ key: "k" }, { inFight: false, inContest: false, overlay });
  expect(closeByK).toEqual({ type: "toggleOverlay", overlay: "key" });
  if (closeByK?.type === "toggleOverlay") overlay = toggleWorldOverlay(overlay, closeByK.overlay);
  expect(overlay).toBe("none");

  // Pressing K again opens it, and clicking the close button dismisses it.
  const openByK = resolveWorldKeyIntent({ key: "K" }, { inFight: false, inContest: false, overlay });
  expect(openByK).toEqual({ type: "toggleOverlay", overlay: "key" });
  if (openByK?.type === "toggleOverlay") overlay = toggleWorldOverlay(overlay, openByK.overlay);
  expect(overlay).toBe("key");

  findButtons(renderViewport())["Close terrain key"]();
  expect(overlay).toBe("none");
});

test("WASD and Arrow keys walk cleanly while ignoring typing inputs, contests, fights, and modifier chords", () => {
  expect(resolveWorldKeyIntent({ key: "ArrowUp" }, { inFight: false, inContest: false, overlay: "none" })).toEqual({
    type: "move",
    direction: "up",
  });
  expect(resolveWorldKeyIntent({ key: "w" }, { inFight: false, inContest: false, overlay: "none" })).toEqual({
    type: "move",
    direction: "up",
  });
  expect(resolveWorldKeyIntent({ key: "S" }, { inFight: false, inContest: false, overlay: "none" })).toEqual({
    type: "move",
    direction: "down",
  });
  expect(resolveWorldKeyIntent({ key: "a" }, { inFight: false, inContest: false, overlay: "none" })).toEqual({
    type: "move",
    direction: "left",
  });
  expect(resolveWorldKeyIntent({ key: "D" }, { inFight: false, inContest: false, overlay: "none" })).toEqual({
    type: "move",
    direction: "right",
  });

  // Ignore inputs, textareas, browser modifier chords, fights, and active PvP contests.
  expect(
    resolveWorldKeyIntent(
      { key: "w", target: { tagName: "INPUT" } as unknown as EventTarget },
      { inFight: false, inContest: false, overlay: "none" },
    ),
  ).toBeNull();
  expect(
    resolveWorldKeyIntent(
      { key: "m", target: { tagName: "TEXTAREA" } as unknown as EventTarget },
      { inFight: false, inContest: false, overlay: "none" },
    ),
  ).toBeNull();
  expect(resolveWorldKeyIntent({ key: "m", metaKey: true }, { inFight: false, inContest: false, overlay: "none" })).toBeNull();
  expect(resolveWorldKeyIntent({ key: "ArrowDown" }, { inFight: true, inContest: false, overlay: "none" })).toBeNull();
  expect(resolveWorldKeyIntent({ key: "ArrowRight" }, { inFight: false, inContest: true, overlay: "none" })).toBeNull();
  expect(resolveWorldKeyIntent({ key: "w" }, { inFight: false, inContest: true, overlay: "none" })).toBeNull();
  expect(resolveWorldKeyIntent({ key: "ArrowUp" }, { inFight: false, inContest: false, needsTeam: true, overlay: "none" })).toBeNull();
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

test("default World Map macro view renders the 9-territory N-S-E-W interlocking island, dedicated terrain paintings, and 100% opaque shrouded fog-of-war", () => {
  serverSays({ here: here(false), fight: null, world: sampleWorldMap });
  const html = renderToStaticMarkup(<WorldScreen initialOverlay="atlas" />);

  // Panoramic 16:9 massive continent SVG stage with unified continent clip, feathered biome blending, and N/E/S/W Compass Rose.
  expect(html).toContain('data-atlas-view="overmap"');
  expect(html).toContain(`viewBox="0 0 ${OVERMAP_VIEWBOX.width} ${OVERMAP_VIEWBOX.height}"`);
  expect(html).toContain('id="anc-continent-clip"');
  expect(html).toContain('id="anc-biome-feather"');
  expect(html).toContain('stdDeviation="14"');
  expect(html).toContain("anc-overmap-compass-rose");
  expect(html).not.toContain('data-atlas-view="region"');
  expect(html).not.toContain("The world");
  expect(html).not.toContain("island-overmap.png");

  // Exact N-S-E-W 3x3 placement: Wakeshore at (1,1) Center, Cinderback at (0,1) West, Underglow at (0,0) North-West.
  expect(html).toContain('data-territory-cell="1,1" data-region-state="open" data-region-id="wakeshore"');
  expect(html).toContain('data-territory-cell="0,1" data-region-state="open" data-region-id="cinderback"');
  expect(html).toContain('data-territory-cell="0,0" data-region-state="locked" data-region-id="underglow"');

  // Unlocked regions render their dedicated painted 16-bit terrain artwork + golden trail connecting Cinderback <-> Wakeshore.
  expect(html).toContain(`href="${REGION_TERRAIN_SRC["region-1"]}"`);
  expect(html).toContain(`href="${REGION_TERRAIN_SRC["region-2"]}"`);
  expect(html).toContain('data-travel-trail="0,1-&gt;1,1"');
  expect(html).not.toContain('data-travel-trail="0,0-&gt;0,1"');

  // Locked Underglow renders a 100% opaque shrouded silhouette and NEVER leaks region-underglow.png while locked.
  expect(html).not.toContain(REGION_TERRAIN_SRC["locked-region"]);
  expect(html).toContain('fill="url(#anc-shroud-locked-grad)" opacity="1"');
  expect(html).toContain('data-locked-region="underglow"');
  expect(html).toContain("Needs Total Level 10 + Boss");

  // All 6 uncharted future territories render 100% opaque shrouded silhouettes (total 9 equally-scaled territories).
  const unchartedCells = ["1,0", "2,0", "2,1", "0,2", "1,2", "2,2"];
  for (const key of unchartedCells) {
    expect(html).toContain(`data-territory-cell="${key}" data-region-state="uncharted"`);
    expect(html).toContain(`data-uncharted-cell="${key}"`);
  }
  const allTerritoryMatches = html.match(/data-territory-cell="/g) ?? [];
  const unchartedMatches = html.match(/data-region-state="uncharted"/g) ?? [];
  expect(allTerritoryMatches).toHaveLength(9);
  expect(unchartedMatches).toHaveLength(6);
  expect(html).toContain("Uncharted");

  // Sleek floating map pins show You are here, compact 2/9 visited counter, Boss crown, and locked brass medallion.
  expect(html).toContain('data-region-beacon="wakeshore"');
  expect(html).toContain('data-region-beacon="cinderback"');
  expect(html).toContain("anc-map-pin");
  expect(html).toContain("anc-map-pin-locked__medallion");
  expect(html).toContain("You are here");
  expect(html).toContain(">2/9<");
  expect(html).toContain("Boss");
  expect(html).not.toContain("—");
});

test("clicking an unlocked region zooms into its full-card biome 3x3 breakdown with Back to World Map and fast travel", () => {
  const state: {
    zoomedRegionId: string | null;
    inspectedLockedId: string | null;
    going: TravelSelection | null;
  } = {
    zoomedRegionId: null,
    inspectedLockedId: null,
    going: null,
  };

  const renderAtlas = (inContest = false) =>
    WorldAtlasView({
      world: sampleWorldMap,
      inContest,
      zoomedRegionId: state.zoomedRegionId,
      inspectedLockedId: state.inspectedLockedId,
      going: state.going,
      message: null,
      onSelectRegion: (id) => {
        state.inspectedLockedId = null;
        state.going = null;
        state.zoomedRegionId = id;
      },
      onBackToOvermap: () => {
        state.going = null;
        state.zoomedRegionId = null;
      },
      onInspectLocked: (id) => {
        state.inspectedLockedId = state.inspectedLockedId === id ? null : id;
      },
      onChooseTravel: (selection) => {
        state.going = selection;
      },
      onConfirmTravel: () => {},
      onCancelTravel: () => {
        state.going = null;
      },
    });

  // Start in Macro View and click the Wakeshore beacon.
  const macroButtons = findButtons(renderAtlas());
  const wakeshoreKey = Object.keys(macroButtons).find((label) => label.startsWith("Wakeshore"));
  expect(wakeshoreKey).toBeDefined();
  macroButtons[wakeshoreKey!]();
  expect(state.zoomedRegionId).toBe("wakeshore");

  // Entire Atlas view is replaced by Wakeshore's biome-styled 3x3 region chart (zero nested overmap!).
  const regionHtml = renderToStaticMarkup(renderAtlas());
  expect(regionHtml).toContain('data-atlas-view="region"');
  expect(regionHtml).toContain('data-zoomed-region="wakeshore"');
  expect(regionHtml).toContain("anc-region-view--region-1");
  expect(regionHtml).toContain("Back to World Map");
  expect(regionHtml).toContain("Sunlit Coast");
  expect(regionHtml).toContain("You are here");
  expect(regionHtml).toContain("Travel (1 energy)");
  expect(regionHtml).toContain('data-region-tile="travel"');
  expect(regionHtml).toContain('data-region-tile="current"');
  expect(regionHtml).toContain('data-region-tile="unvisited"');
  expect(regionHtml).toContain("anc-region-tile--mist");
  expect(regionHtml).toContain('aria-label="Emberoth and Zephyrn live here"');
  expect(regionHtml).not.toContain(REGION_TERRAIN_SRC["region-1"]);
  expect(regionHtml).not.toContain('data-atlas-view="overmap"');
  expect(regionHtml).not.toContain("—");

  // Clicking a visited fast-travel tile opens inline confirmation.
  const regionButtons = findButtons(renderAtlas());
  regionButtons["Go to map 1, 1 (1 energy)"]();
  expect(state.going?.cost).toBe(1);
  const confirmHtml = renderToStaticMarkup(renderAtlas());
  expect(confirmHtml).toContain("Travel to map 1, 1 of Wakeshore for 1 energy?");
  expect(confirmHtml).not.toContain("—");

  // Fast travel tiles are disabled/hidden during an active PvP contest.
  const contestRegionHtml = renderToStaticMarkup(renderAtlas(true));
  expect(contestRegionHtml).not.toContain('data-region-tile="travel"');
  expect(contestRegionHtml).not.toContain("Travel (1 energy)");

  // Clicking Back to World Map transitions smoothly back to the full interlocking Island Overmap.
  regionButtons["Back to World Map"]();
  expect(state.zoomedRegionId).toBeNull();
  const backHtml = renderToStaticMarkup(renderAtlas());
  expect(backHtml).toContain('data-atlas-view="overmap"');
  expect(backHtml).toContain(REGION_TERRAIN_SRC["region-1"]);
  expect(backHtml).not.toContain('data-atlas-view="region"');
});

test("locked Underglow conceals region-underglow.png until unlocked, then lifts shroud and connects to Cinderback", () => {
  let zoomedRegionId: string | null = null;
  let inspectedLockedId: string | null = null;

  const renderAtlas = (world: NonNullable<World>) =>
    WorldAtlasView({
      world,
      inContest: false,
      zoomedRegionId,
      inspectedLockedId,
      going: null,
      message: null,
      onSelectRegion: (id) => {
        zoomedRegionId = id;
      },
      onBackToOvermap: () => {
        zoomedRegionId = null;
      },
      onInspectLocked: (id) => {
        inspectedLockedId = inspectedLockedId === id ? null : id;
      },
      onChooseTravel: () => {},
      onConfirmTravel: () => {},
      onCancelTravel: () => {},
    });

  // Clicking locked Underglow shows the unlock gate banner without leaking terrain art or leaving Macro View.
  const buttons = findButtons(renderAtlas(sampleWorldMap));
  const underglowKey = Object.keys(buttons).find(
    (label) => label.startsWith("Underglow") && label.includes("Locked"),
  );
  expect(underglowKey).toBeDefined();
  buttons[underglowKey!]();
  expect(zoomedRegionId).toBeNull();
  expect(inspectedLockedId).toBe("underglow");

  const gateHtml = renderToStaticMarkup(renderAtlas(sampleWorldMap));
  expect(gateHtml).toContain("Needs Total Level 10 + Boss");
  expect(gateHtml).toContain("Opens at total level 10, after you beat the boss that guards it.");
  expect(gateHtml).not.toContain(REGION_TERRAIN_SRC["locked-region"]);
  expect(gateHtml).not.toContain("—");

  // Once Underglow is open, the opaque silhouette lifts to reveal region-underglow.png and its trail to Cinderback.
  const unlockedWorld: NonNullable<World> = {
    ...sampleWorldMap,
    regions: sampleWorldMap.regions.map((region) =>
      region.id === "underglow" ? { ...region, open: true, gate: null } : region,
    ),
  };
  const unlockedMacroHtml = renderToStaticMarkup(renderAtlas(unlockedWorld));
  expect(unlockedMacroHtml).not.toContain('data-locked-region="underglow"');
  expect(unlockedMacroHtml).toContain('data-territory-cell="0,0" data-region-state="open" data-region-id="underglow"');
  expect(unlockedMacroHtml).toContain(`href="${REGION_TERRAIN_SRC["locked-region"]}"`);
  expect(unlockedMacroHtml).toContain('data-travel-trail="0,0-&gt;0,1"');

  const unlockedButtons = findButtons(renderAtlas(unlockedWorld));
  const openUnderglowKey = Object.keys(unlockedButtons).find(
    (label) => label.startsWith("Underglow") && label.includes("Magma Caldera"),
  );
  expect(openUnderglowKey).toBeDefined();
  unlockedButtons[openUnderglowKey!]();
  expect(zoomedRegionId).toBe("underglow");

  const underglowRegionHtml = renderToStaticMarkup(renderAtlas(unlockedWorld));
  expect(underglowRegionHtml).toContain("anc-region-view--locked-region");
  expect(underglowRegionHtml).toContain("Magma Caldera");
  expect(underglowRegionHtml).not.toContain("—");
});

test("Escape and Backspace step back from zoomed Region View to World Map before Escape closes the Atlas", () => {
  expect(
    resolveWorldKeyIntent({ key: "Escape" }, { inFight: false, inContest: false, overlay: "atlas", atlasZoomed: true }),
  ).toEqual({ type: "atlasBack" });
  expect(
    resolveWorldKeyIntent(
      { key: "Backspace" },
      { inFight: false, inContest: false, overlay: "atlas", atlasZoomed: true },
    ),
  ).toEqual({ type: "atlasBack" });
  expect(
    resolveWorldKeyIntent(
      { key: "Escape" },
      { inFight: false, inContest: false, overlay: "atlas", atlasZoomed: false },
    ),
  ).toEqual({ type: "closeOverlay" });
  expect(
    resolveWorldKeyIntent(
      { key: "Backspace" },
      { inFight: false, inContest: false, overlay: "atlas", atlasZoomed: false },
    ),
  ).toBeNull();
});

test("N-S-E-W territory geometry enforces accurate compass relationships, equal regional scale, and standalone Card chrome", () => {
  serverSays({ here: here(false), fight: null, world: sampleWorldMap });
  const standaloneHtml = renderToStaticMarkup(<WorldMapCard />);
  expect(standaloneHtml).toContain("The world");
  expect(standaloneHtml).toContain(REGION_TERRAIN_SRC["region-1"]);
  expect(standaloneHtml).not.toContain("—");

  // Exact N-S-E-W geography: Cinderback (0,1) directly West of Wakeshore (1,1); Underglow (0,0) directly North of Cinderback (0,1).
  const underglow = resolveTerritoryForCell({ x: 0, y: 0 });
  const cinderback = resolveTerritoryForCell({ x: 0, y: 1 });
  const wakeshore = resolveTerritoryForCell({ x: 1, y: 1 });

  expect(wakeshore.compassLabel).toBe("Center");
  expect(cinderback.compassLabel).toBe("West");
  expect(underglow.compassLabel).toBe("North-West");

  expect(cinderback.center.x).toBeLessThan(wakeshore.center.x);
  expect(Math.abs(cinderback.center.y - wakeshore.center.y)).toBeLessThanOrEqual(5);
  expect(underglow.center.y).toBeLessThan(cinderback.center.y);
  expect(Math.abs(underglow.center.x - cinderback.center.x)).toBeLessThanOrEqual(15);

  // Massive continent footprint (~85% land, ~15% scenic coastal rim) with equal scale across all 9 territories.
  expect(ISLAND_TERRITORIES).toHaveLength(9);
  const minX = Math.min(...ISLAND_TERRITORIES.map((t) => t.bounds.x));
  const maxX = Math.max(...ISLAND_TERRITORIES.map((t) => t.bounds.x + t.bounds.width));
  const minY = Math.min(...ISLAND_TERRITORIES.map((t) => t.bounds.y));
  const maxY = Math.max(...ISLAND_TERRITORIES.map((t) => t.bounds.y + t.bounds.height));
  expect(minX).toBeLessThanOrEqual(40);
  expect(maxX).toBeGreaterThanOrEqual(920);
  expect(minY).toBeLessThanOrEqual(30);
  expect(maxY).toBeGreaterThanOrEqual(510);

  for (const territory of ISLAND_TERRITORIES) {
    expect(territory.bounds.width).toBeGreaterThanOrEqual(295);
    expect(territory.bounds.width).toBeLessThanOrEqual(335);
    expect(territory.bounds.height).toBeGreaterThanOrEqual(165);
    expect(territory.bounds.height).toBeLessThanOrEqual(192);
    // Compact unlocked pins sit toward the lower edge so 85%+ of painted terrain stays unobstructed.
    expect(territory.pinPct.top).toBeGreaterThan(territory.centerPct.top);
  }

  expect(regionTerrainImageSrc("region-1")).toBe("/assets/world/region-wakeshore.png");
  expect(regionTerrainImageSrc("region-2")).toBe("/assets/world/region-cinderback.png");
  expect(regionTerrainImageSrc("locked-region")).toBe("/assets/world/region-underglow.png");
  expect(formatLockedGateRequirement({ level: 100, bossBeaten: false })).toBe("Needs Total Level 100 + Boss");
  expect(formatLockedGateRequirement({ level: 100, bossBeaten: true })).toBe("Needs Total Level 100");
});

test("connected autotiling renders all 3 launch biomes with zero em dashes and clickable adjacent step controls", () => {
  const sampleTiles = [
    "##====~~..**TT#",
    "##===~~~..**TT#",
    "#~~~....++++..#",
    "#.......+..*..#",
    "#..##...+.**..#",
    "#..##...+.++..#",
    "#.......+.....#",
    ".+++++++.+++++.",
    "#.......+.....#",
    "#..TT...+..***#",
    "#..TTT..+..***#",
    "#..TT...+.~~==#",
    "#.......+.~===#",
    "#..***....====#",
    "###############",
  ];
  const moved: string[] = [];

  const biomes = [
    { label: "Wakeshore", cell: { x: 1, y: 1 }, id: "region-1", terrainWord: "open ground" },
    { label: "Cinderback", cell: { x: 0, y: 1 }, id: "region-2", terrainWord: "basalt ground" },
    { label: "Underglow", cell: { x: 0, y: 0 }, id: "locked-region", terrainWord: "cavern slate" },
  ] as const;

  for (const spec of biomes) {
    const mapData: NonNullable<Here> = {
      ...here(false),
      position: { region: spec.cell, map: { x: 1, y: 1 }, tile: { x: 7, y: 7 } },
      regionLabel: spec.label,
      boss: { x: 10, y: 5 },
      tiles: sampleTiles,
    };
    serverSays({ here: mapData, fight: null });

    const html = renderToStaticMarkup(<WorldScreen />);
    expect(html).toContain(`data-autotile-biome="${spec.id}"`);
    expect(html).toContain('data-terrain-layer="ground"');
    expect(html).toContain('data-terrain-layer="wild"');
    expect(html).toContain('data-terrain-layer="paths"');
    expect(html).toContain('data-terrain-layer="liquid"');
    expect(html).toContain('data-terrain-layer="obstacles"');
    expect(html).toContain('data-adjacent-step="up"');
    expect(html).toContain('data-adjacent-step="right"');
    expect(html).not.toContain("—");

    const keyText = words({ initialOverlay: "key" });
    expect(keyText).toContain(spec.terrainWord);
    expect(keyText).not.toContain("—");
  }

  // Clicking an adjacent open tile inside Grid dispatches its exact direction through onMove.
  const interactiveMap: NonNullable<Here> = {
    ...here(false),
    position: { region: { x: 1, y: 1 }, map: { x: 1, y: 1 }, tile: { x: 7, y: 7 } },
    tiles: sampleTiles,
  };
  const viewportTree = OverworldViewport({
    here: interactiveMap,
    biome: "region-1",
    biomeMeta: BIOME_META["region-1"],
    inFight: false,
    inContest: false,
    message: null,
    overlay: "none",
    onMove: (dir) => moved.push(dir),
    onFight: () => {},
    onRunAway: () => {},
    onBossFight: () => {},
    onToggleOverlay: () => {},
    onCloseOverlay: () => {},
  });
  const findGridRenderCell = (node: ReactNode): ((at: { x: number; y: number }) => ReactNode) | null => {
    if (Array.isArray(node)) {
      for (const child of node) {
        const found = findGridRenderCell(child);
        if (found) return found;
      }
      return null;
    }
    if (!isValidElement(node)) return null;
    const props = (node as ReactElement<{ renderCell?: (at: { x: number; y: number }) => ReactNode; children?: ReactNode }>).props;
    if (typeof props.renderCell === "function") return props.renderCell;
    return findGridRenderCell(props.children);
  };
  const renderCell = findGridRenderCell(viewportTree);
  expect(renderCell).not.toBeNull();
  const northCellButtons = findButtons(renderCell!({ x: 7, y: 6 }));
  expect(northCellButtons["Step north to tile 8, 7"]).toBeDefined();
  northCellButtons["Step north to tile 8, 7"]();
  expect(moved).toEqual(["up"]);
});

test("World Overmap renders boxless Tolkien-style cartographic lettering with zero opaque label rects (#490)", () => {
  serverSays({ here: here(false), fight: null, world: sampleWorldMap });
  const html = renderToStaticMarkup(<WorldScreen initialOverlay="atlas" />);

  // Dedicated SVG cartographic lettering layer covers all 9 territories with data-lotr-label="true".
  const lotrLayerMatch = html.match(/<g class="anc-overmap-lotr-labels"[\s\S]*?<\/svg>/);
  expect(lotrLayerMatch).not.toBeNull();
  const lotrLayerHtml = lotrLayerMatch![0];

  const lotrLabels = lotrLayerHtml.match(/data-lotr-label="true"/g) ?? [];
  expect(lotrLabels).toHaveLength(9);

  // Zero opaque <rect> wrapper boxes anywhere inside the Tolkien cartographic label layer.
  expect(lotrLayerHtml).not.toContain("<rect");
  expect(lotrLayerHtml).toContain('data-lotr-state="open" data-lotr-region="wakeshore"');
  expect(lotrLayerHtml).toContain('data-lotr-state="open" data-lotr-region="cinderback"');
  expect(lotrLayerHtml).toContain('data-lotr-state="locked" data-lotr-region="underglow"');
  expect(lotrLayerHtml).toContain('class="anc-lotr-name anc-lotr-name--open"');
  expect(lotrLayerHtml).toContain('class="anc-lotr-name anc-lotr-name--locked"');
  expect(lotrLayerHtml).toContain('class="anc-lotr-name anc-lotr-name--uncharted"');
  expect(lotrLayerHtml).toContain("anc-lotr-compass-diamond");
  expect(lotrLayerHtml).toContain("anc-lotr-boss-crown");

  // Hover sync lifts the hovered territory and glows its Tolkien lettering cleanly.
  const hoveredHtml = renderToStaticMarkup(
    <WorldAtlasView
      world={sampleWorldMap}
      inContest={false}
      zoomedRegionId={null}
      inspectedLockedId={null}
      going={null}
      message={null}
      hoveredTerritoryKey="1,1"
      onSelectRegion={() => {}}
      onBackToOvermap={() => {}}
      onInspectLocked={() => {}}
      onChooseTravel={() => {}}
      onConfirmTravel={() => {}}
      onCancelTravel={() => {}}
    />,
  );
  expect(hoveredHtml).toContain("anc-territory--hovered");
  expect(hoveredHtml).toContain("anc-lotr-label--hovered");

  // Stylesheet uses Cinzel antique serif with crisp SVG paint-order: stroke dark-ink halo and zero boxes.
  expect(worldScreenCss).toContain('font-family: "Cinzel", Georgia, serif');
  expect(worldScreenCss).toContain("paint-order: stroke");
  expect(worldScreenCss).toContain("fill: #FFF8E6");
  expect(worldScreenCss).toContain("stroke: rgba(24, 15, 8, 0.92)");
  expect(worldScreenCss).toContain("background: transparent");
  expect(html).not.toContain("—");
  expect(hoveredHtml).not.toContain("—");
});

test("Daylight Shrine carved parchment and brass fast-travel buttons render in Overmap strip and Region zoom-in (#490)", () => {
  const richMaps = Array.from({ length: 9 }, (_, i) => ({
    map: { x: i % 3, y: Math.floor(i / 3) },
    boss: i === 2,
    classIds: [] as string[],
    visited: i === 0 || i === 2 || i === 4,
    travelCost: i === 0 ? 5 : i === 2 ? 10 : null,
  }));
  const richWorld: NonNullable<World> = {
    at: { region: { x: 1, y: 1 }, map: { x: 1, y: 1 } },
    regions: [
      { id: "wakeshore", label: "Wakeshore", cell: { x: 1, y: 1 }, open: true, gate: null, closedUntil: null, maps: richMaps },
      { id: "cinderback", label: "Cinderback", cell: { x: 0, y: 1 }, open: true, gate: null, closedUntil: null, maps: richMaps },
    ],
  };

  // Overmap Quick Travel strip renders Daylight Shrine carved parchment buttons with energy coin badges.
  const macroHtml = renderToStaticMarkup(
    <WorldAtlasView
      world={richWorld}
      inContest={false}
      zoomedRegionId={null}
      inspectedLockedId={null}
      going={null}
      message={null}
      onSelectRegion={() => {}}
      onBackToOvermap={() => {}}
      onInspectLocked={() => {}}
      onChooseTravel={() => {}}
      onConfirmTravel={() => {}}
      onCancelTravel={() => {}}
    />,
  );
  expect(macroHtml).toContain('data-shrine-quicktravel="true"');
  expect(macroHtml).toContain('data-shrine-travel-btn="quick"');
  expect(macroHtml).toContain("anc-button");
  expect(macroHtml).toContain("anc-shrine-travel-btn--boss");
  expect(macroHtml).toContain("anc-shrine-energy-coin");
  expect(macroHtml).toMatch(/<\/svg>5<\/span>/);
  expect(macroHtml).toMatch(/<\/svg>10<\/span>/);
  expect(macroHtml).not.toContain("—");

  // Region Zoom-In renders carved timber Back to World Map button, active compass-star tile, Boss trim, visited travel tiles, and unvisited stone cells.
  const regionHtml = renderToStaticMarkup(
    <WorldAtlasView
      world={richWorld}
      inContest={false}
      zoomedRegionId="wakeshore"
      inspectedLockedId={null}
      going={{ region: { x: 1, y: 1 }, regionLabel: "Wakeshore", map: { x: 2, y: 0 }, cost: 10 }}
      message={null}
      onSelectRegion={() => {}}
      onBackToOvermap={() => {}}
      onInspectLocked={() => {}}
      onChooseTravel={() => {}}
      onConfirmTravel={() => {}}
      onCancelTravel={() => {}}
    />,
  );
  expect(regionHtml).toContain('data-shrine-back-btn="true"');
  expect(regionHtml).toContain("Back to World Map");
  expect(regionHtml).toContain('data-shrine-travel-btn="tile"');
  expect(regionHtml).toContain('data-shrine-travel-btn="confirm"');
  expect(regionHtml).toContain("anc-region-tile--current");
  expect(regionHtml).toContain("anc-region-tile__compass-star");
  expect(regionHtml).toContain("anc-region-tile--boss");
  expect(regionHtml).toContain("anc-region-tile--selected");
  expect(regionHtml).toContain("anc-region-tile--mist");
  expect(regionHtml).toContain("anc-shrine-energy-coin");
  expect(regionHtml).toContain("Travel (5 energy)");
  expect(regionHtml).toContain("Travel (10 energy)");
  expect(regionHtml).toContain("Travel to map 3, 1 of Wakeshore for 10 energy?");
  expect(regionHtml).not.toContain("—");

  // Stylesheet uses warm cream-parchment, carved walnut borders, and gilded hover accents.
  expect(worldScreenCss).toContain("#FDF6E3");
  expect(worldScreenCss).toContain("#EFE0BC");
  expect(worldScreenCss).toContain("#4A311E");
  expect(worldScreenCss).toContain("#F5C242");
});

test("WorldScreen wires #483 landmarks and MapSectorTag with practice fallback and strict Season 1 server priority (#522)", () => {
  // 1. Practice world fallback: when server sends no landmark placements, practice coordinates & sector tag render cleanly.
  serverSays({ here: here(false), fight: null });
  const practiceHtml = renderToStaticMarkup(<WorldScreen />);
  expect(practiceHtml).toContain('data-world-landmarks="region-1:1,1"');
  expect(practiceHtml).toContain('data-landmark-source="practice"');
  expect(practiceHtml).toContain('data-sector-tag="region-1:1,1"');
  expect(practiceHtml).toContain('data-world-ambient="');
  expect(practiceHtml).not.toContain("\u2014");

  // 2. Season 1 Seed server-supplied prop: server placements strictly replace practice defaults (zero stale practice leaks).
  const serverLandmarks = [
    { x: 4, y: 6, kind: "sun_shrine_arch" as const, label: "Season One Wayarch" },
    { x: 11, y: 3, kind: "crystal_spire" as const, label: "Vault Beacon" },
  ];
  const serverAtmosphere = {
    sectorName: "Sunken Tidewatch",
    subtitle: "Freshly generated coast from the Season 1 seed.",
    ambient: "mist_wisps" as const,
  };
  const propOverrideHtml = renderToStaticMarkup(
    <WorldScreen serverLandmarks={serverLandmarks} serverAtmosphere={serverAtmosphere} />,
  );
  expect(propOverrideHtml).toContain('data-landmark-source="server"');
  expect(propOverrideHtml).toContain('data-landmark-kind="sun_shrine_arch"');
  expect(propOverrideHtml).toContain('data-landmark-label="Season One Wayarch"');
  expect(propOverrideHtml).toContain('data-landmark-kind="crystal_spire"');
  expect(propOverrideHtml).toContain('data-landmark-label="Vault Beacon"');
  // Player stands at (4, 6), so the server-placed landmark at (4, 6) gently dims under the player.
  expect(propOverrideHtml).toContain('data-x="4" data-y="6" data-under-player="true"');
  expect(propOverrideHtml).toContain("anc-wl-cell--under-player");
  // Exactly 2 landmarks rendered (no practice landmarks mixed in!).
  expect(propOverrideHtml.match(/data-landmark-kind="/g)).toHaveLength(2);
  // Sector tag & ambient particles honor server overrides cleanly with zero em dashes.
  expect(propOverrideHtml).toContain("Sunken Tidewatch");
  expect(propOverrideHtml).toContain("Freshly generated coast from the Season 1 seed.");
  expect(propOverrideHtml).toContain('data-world-ambient="mist_wisps"');
  expect(propOverrideHtml).not.toContain("\u2014");

  // 3. Server payload adapter: optional `map.landmarks` / `landmarks` attached on `api.walk.here` also strictly win.
  const serverHereWithMapLandmarks = {
    ...here(false),
    map: {
      landmarks: [{ x: 2, y: 2, kind: "ember_brazier" as const, label: "Seed Brazier" }],
      sectorName: "Sealed Crossing",
      subtitle: "Placed by the server map generator.",
    },
  } as unknown as NonNullable<Here>;
  serverSays({ here: serverHereWithMapLandmarks, fight: null });
  const adaptedHtml = renderToStaticMarkup(<WorldScreen />);
  expect(adaptedHtml).toContain('data-landmark-source="server"');
  expect(adaptedHtml).toContain('data-landmark-kind="ember_brazier"');
  expect(adaptedHtml).toContain('data-landmark-label="Seed Brazier"');
  expect(adaptedHtml.match(/data-landmark-kind="/g)).toHaveLength(1);
  expect(adaptedHtml).toContain("Sealed Crossing");
  expect(adaptedHtml).not.toContain("\u2014");

  // 4. Explicit empty server placement list renders zero landmarks and never falls back to practice coordinates.
  serverSays({ here: here(false), fight: null });
  const emptyServerHtml = renderToStaticMarkup(<WorldScreen serverLandmarks={[]} />);
  expect(emptyServerHtml).toContain('data-landmark-source="server"');
  expect(emptyServerHtml).not.toContain('data-landmark-kind="');
});
