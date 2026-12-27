import { useMutation, useQuery } from "convex/react";
import { getFunctionName, type FunctionReference, type FunctionReturnType } from "convex/server";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, expect, test, vi } from "vitest";
import type { api } from "../../../../convex/_generated/api";
import { when } from "./when";
import { WorldScreen } from "./WorldScreen";

// The screen only shows what the server sends, so the server's answers are stubbed here, one for each question.
vi.mock("convex/react", () => ({ useQuery: vi.fn(), useMutation: vi.fn() }));
type Here = FunctionReturnType<typeof api.walk.here>;
type Fight = FunctionReturnType<typeof api.battles.view>;
type World = FunctionReturnType<typeof api.walk.worldMap>;
type Battle = Exclude<NonNullable<Fight>, { status: "notStarted" }>;

/** What the screen asked about a fight, in order: the question's arguments, or "skip" when it did not ask. */
let askedAboutFight: unknown[] = [];
const serverSays = (answers: { here?: Here; fight?: Fight; world?: World }) =>
  vi.mocked(useQuery).mockImplementation(((question: FunctionReference<"query">, args?: unknown) => {
    const name = getFunctionName(question);
    if (name === "battles:view") askedAboutFight.push(args ?? {});
    if (args === "skip") return undefined;
    if (name === "walk:here") return answers.here;
    if (name === "battles:view") return answers.fight;
    if (name === "walk:worldMap") return answers.world;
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
  movesLeft: 12,
  regionLabel: "Made-up Region",
  entrance: { x: 7, y: 14 },
  sideEntrances: [{ x: 0, y: 7 }, { x: 14, y: 7 }],
  boss: null,
  bossOffer: null,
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

test("in a draft or a match the map says why the player cannot walk, and offers no arrows and no travel", () => {
  const maps = Array.from({ length: 9 }, (_, place) => ({
    map: { x: place % 3, y: Math.floor(place / 3) },
    boss: false,
    visited: place === 4 || place === 5,
    travelCost: place === 5 ? 1 : null,
  }));
  const world: World = { at: { region: at, map: at }, regions: [{ id: "made-up", label: "Made-up Region", cell: at, open: true, gate: null, closedUntil: null, maps }] };
  const reason = "You are in a match. Finish it on the PvP screen before you walk on.";

  serverSays({ here: { ...here(false), canMove: false, contest: { kind: "match", reason, pickBy: null } }, fight: null, world });
  expect(words()).toContain(reason);
  expect(words()).toContain("Tile 5, 7");
  expect(renderToStaticMarkup(<WorldScreen />)).not.toContain('aria-label="Walk"');
  expect(words()).not.toContain("Arrow keys work too");
  expect(words()).not.toContain("Go to map");

  // As soon as the server says it is over, everything is back.
  serverSays({ here: here(false), fight: null, world });
  expect(renderToStaticMarkup(<WorldScreen />)).toContain('aria-label="Walk"');
  expect(words()).toContain("Arrow keys work too");
  expect(words()).toContain("Go to map 3, 2 (1 energy)");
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
  const maps = Array.from({ length: 9 }, (_, place) => ({ map: { x: place % 3, y: Math.floor(place / 3) }, boss: false, visited: false, travelCost: null }));
  const region = { id: "made-up", label: "Made-up Region", cell: at, open: false, gate: { level: 10, bossBeaten: true }, maps };
  const until = Date.parse("2026-12-29T12:00:00+08:00");
  serverSays({ here: here(false), fight: null, world: { at: { region: at, map: at }, regions: [{ ...region, closedUntil: until }] } });
  expect(words()).toContain(`Closed to you until ${when.format(until)}, because you removed a task while you were here.`);
  expect(words()).toContain("After that it opens at total level 10.");
  serverSays({ here: here(false), fight: null, world: { at: { region: at, map: at }, regions: [{ ...region, closedUntil: null }] } });
  expect(words()).toContain("Opens at total level 10.");
  expect(words()).not.toContain("Closed to you");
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

test("the map says what every tile is, the safe path included", () => {
  serverSays({ here: { ...here(false), tiles: Array.from({ length: 15 }, () => "+".repeat(15)) }, fight: null });
  const text = words();
  expect(text).toContain("+ + +");
  expect(text).toContain("+ safe path, = deep water (blocked)");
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

test("a boss on offer says its price before anything starts, and the player can still walk on", () => {
  serverSays({ here: { ...here(false), bossOffer: { energy: 7, canPay: true } }, fight: null });
  const text = words();
  expect(text).toContain("A boss and its escorts are here! Fight them, or walk on. Fighting this boss costs 7 energy, win or lose.");
  expect(text).toContain("Arrow keys work too");
  expect(fightButton()).not.toContain("disabled");
});

test("a player who cannot pay for the boss is told so, and cannot press Fight", () => {
  serverSays({ here: { ...here(false), bossOffer: { energy: 7, canPay: false } }, fight: null });
  expect(words()).toContain("Fighting this boss costs 7 energy, and you do not have that much.");
  expect(fightButton()).toContain("disabled");
});

test("a boss the player has already fought today says when it opens again, and Fight cannot be pressed", () => {
  serverSays({ here: { ...here(false), bossOffer: { energy: 7, canPay: true, opensAgainAt: "03:00" } }, fight: null });
  expect(words()).toContain("You can fight it again from 03:00, when your next day starts.");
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

test("the map marks the main entrance and the side ones, and says what they are (#371)", () => {
  serverSays({ here: here(false), fight: null });
  const tiles = [...renderToStaticMarkup(<WorldScreen />).matchAll(/<span style="aspect-ratio[^>]*>([^<]*)</g)].map(([, tile]) => tile);
  expect([tiles[14 * 15 + 7], tiles[7 * 15], tiles[7 * 15 + 14]]).toEqual(["E", "e", "e"]);
  expect(words()).toContain("If you lose a fight, you wake up at one of these or at E.");
});
