import { expect, test } from "vitest";
import { checkContent } from "./content-checker.ts";
import { withSideEntrances } from "./test.entrances.ts";

const open = ".".repeat(15);
/** Fifteen rows of open ground, with some rows drawn over. */
const draw = (rows: Record<number, string> = {}) => Array.from({ length: 15 }, (_, y) => rows[y] ?? open);
type Tiles = string[];
/** A region whose maps are all open ground, except the ones drawn here by "x,y". */
const region = (id: string, x: number, drawn: Record<string, Tiles> = {}, first: object = {}) => ({
  path: `regions/${id}.json`,
  text: JSON.stringify({
    id,
    label: id,
    cell: { x, y: 1 },
    access: { kind: "open" },
    maps: Array.from({ length: 9 }, (_, i) => {
      const map = { x: i % 3, y: Math.floor(i / 3) };
      return { map, entrance: { x: 7, y: 7 }, tiles: drawn[`${map.x},${map.y}`] ?? draw(), ...(i ? {} : first) };
    }),
  }),
});
const problems = (...files: { path: string; text: string }[]) => checkContent(withSideEntrances(files)).problems;

test("open ground everywhere obeys every rule", () => {
  expect(problems(region("a", 0), region("b", 1))).toEqual([]);
});

test("rule 1: every one of the 225 tiles is a known type", () => {
  expect(problems(region("a", 0, { "1,2": draw({ 4: "...?..........." }) }))).toEqual([
    'regions/a.json: map 1,2: tile 3,4 is "?", which is not a tile type',
  ]);
  expect(problems(region("a", 0, { "1,2": draw({ 4: "..." }) }))).toEqual(["regions/a.json: map 1,2: row 4 has 3 tiles, and needs 15"]);
  expect(problems(region("a", 0, { "1,2": draw().slice(1) }))).toEqual([
    "regions/a.json: map 1,2: it has 14 rows of tiles, and needs 15",
  ]);
  expect(problems(region("a", 0, {}, { tiles: undefined }))).toEqual(["regions/a.json: map 0,0: its tiles are missing"]);
});

test("rule 2: the entrance and the boss stand on tiles that can be walked on", () => {
  const tiles = draw({ 5: ".......=.......", 7: ".......#......." });
  expect(problems(region("a", 0, { "0,0": tiles }))).toEqual([
    "regions/a.json: map 0,0: the entrance is on tile 7,7, which is rock and cannot be walked on",
  ]);
  const boss = { entrance: { x: 1, y: 1 }, boss: { tile: { x: 7, y: 5 }, bossRef: "big" } };
  expect(problems(region("a", 0, { "0,0": tiles }, boss))).toEqual([
    "regions/a.json: map 0,0: the boss is on tile 7,5, which is deep water and cannot be walked on",
  ]);
});

test("rule 2: a map needs a main entrance, and side entrances that can be walked on (#370)", () => {
  expect(problems(region("a", 0, {}, { entrance: undefined }))[0]).toMatch(/^regions\/a\.json: maps\.0\.entrance: /);
  // A tree on the edge of both maps, so that rule 4 still holds.
  const drawn = { "0,0": draw({ 3: "..............T" }), "1,0": draw({ 3: "T.............." }) };
  expect(problems(region("a", 0, drawn, { sideEntrances: [{ x: 14, y: 3 }, { x: 7, y: 14 }] }))).toEqual([
    "regions/a.json: map 0,0: a side entrance is on tile 14,3, which is trees and cannot be walked on",
    "regions/a.json: map 0,0: it needs one side entrance where a player walks in from map 1,0, and has 0",
  ]);
});

test("rule 2: every side a player can walk in from has one side entrance, and no other side has any (#370)", () => {
  const marks = (...sideEntrances: object[]) => problems(region("a", 0, {}, { sideEntrances }));
  const [right, bottom] = [{ x: 14, y: 7 }, { x: 7, y: 14 }];
  expect(marks(right, bottom)).toEqual([]);
  // Anywhere along the side will do, as long as a player can walk in there.
  expect(marks({ x: 14, y: 2 }, bottom)).toEqual([]);
  expect(marks()).toEqual([
    "regions/a.json: map 0,0: it needs one side entrance where a player walks in from map 1,0, and has 0",
    "regions/a.json: map 0,0: it needs one side entrance where a player walks in from map 0,1, and has 0",
  ]);
  expect(marks(right, bottom, { x: 14, y: 8 })).toEqual([
    "regions/a.json: map 0,0: it needs one side entrance where a player walks in from map 1,0, and has 2",
  ]);
  // The left side of this map leads nowhere, and the tile in the middle of it is not on a side at all.
  const nowhere = (x: number, y: number) =>
    `regions/a.json: map 0,0: tile ${x},${y} is marked as a side entrance, but nobody can walk in there from another map`;
  expect(marks(right, bottom, { x: 0, y: 7 }, { x: 5, y: 5 })).toEqual([nowhere(0, 7), nowhere(5, 5)]);
});

test("rule 2: the crossing between two regions is a way in too, and the rest of that border is not (#370)", () => {
  const unmarked = region("b", 1, {}, {});
  const data = JSON.parse(unmarked.text);
  const mark = (place: number, sideEntrances: object[]) => {
    const maps = data.maps.map((map: object, i: number) => (i === place ? { ...map, sideEntrances } : map));
    return problems(region("a", 0), { ...unmarked, text: JSON.stringify({ ...data, maps }) });
  };
  // Map 0,1 is where the two regions join. Map 0,0 touches region a, but there is no way through.
  const [top, right, bottom, left] = [{ x: 7, y: 0 }, { x: 14, y: 7 }, { x: 7, y: 14 }, { x: 0, y: 7 }];
  expect(mark(3, [top, right, bottom, left])).toEqual([]);
  expect(mark(3, [top, right, bottom])).toEqual([
    "regions/b.json: map 0,1: it needs one side entrance where a player walks in from map 2,1 of regions/a.json, and has 0",
  ]);
  expect(mark(0, [right, bottom, left])).toEqual([
    "regions/b.json: map 0,0: tile 0,7 is marked as a side entrance, but nobody can walk in there from another map",
  ]);
});

test("rule 3: every tile that can be walked on can be reached from the entrance", () => {
  const pocket = draw({ 1: "..T............", 2: ".T.T...........", 3: "..T............" });
  expect(problems(region("a", 0, { "2,1": pocket }))).toEqual(["regions/a.json: map 2,1: tile 2,2 cannot be reached from the entrance"]);
  const doorway = draw({ 1: "..~............", 2: ".T.T...........", 3: "..T............" });
  expect(problems(region("a", 0, { "2,1": doorway }))).toEqual([]);
});

test("rule 4: the edges of two touching maps match", () => {
  expect(problems(region("a", 0, { "0,0": draw({ 3: "..............#" }) }))).toEqual([
    "regions/a.json: map 0,0: tile 14,3 and tile 0,3 of map 1,0 meet, but only one of them can be walked on",
  ]);
  expect(problems(region("a", 0, { "1,1": draw({ 14: ".....=........." }) }))).toEqual([
    "regions/a.json: map 1,1: tile 5,14 and tile 5,0 of map 1,2 meet, but only one of them can be walked on",
  ]);
});

test("rule 4: there is at least one way through between two touching maps", () => {
  const wall = "T".repeat(15);
  const wallOnTheRight = `${".".repeat(14)}T`;
  const wallOnTheLeft = `T${".".repeat(14)}`;
  // Trees between map 1,0 and map 1,1. The maps on both sides have a tree in the corner, so that every edge matches.
  const drawn = {
    "0,0": draw({ 14: wallOnTheRight }),
    "1,0": draw({ 14: wall }),
    "2,0": draw({ 14: wallOnTheLeft }),
    "0,1": draw({ 0: wallOnTheRight }),
    "1,1": draw({ 0: wall }),
    "2,1": draw({ 0: wallOnTheLeft }),
  };
  expect(problems(region("a", 0, drawn))).toEqual(["regions/a.json: map 1,0: there is no way through to map 1,1"]);
});

test("rule 4: two regions only have to match on the map where they join", () => {
  const edge = (row: number) => draw({ [row]: "..............#" });
  expect(problems(region("a", 0, { "2,0": edge(5) }), region("b", 1))).toEqual([]);
  expect(problems(region("a", 0, { "2,1": edge(5) }), region("b", 1))).toEqual([
    "regions/a.json: map 2,1: tile 14,5 and tile 0,5 of map 0,1 of regions/b.json meet, but only one of them can be walked on",
  ]);
});

/** A path from the middle of map 1,1 of the start region to that region's left edge, with some of its tiles drawn over. */
const pathWest = (nearStart = "++++++++.......") => ({ "0,1": draw({ 7: "+".repeat(15) }), "1,1": draw({ 7: nearStart }) });

test("a safe path is a tile like any other, and joins the edges of two maps", () => {
  expect(problems(region("a", 0, { "0,1": draw({ 7: "+".repeat(15) }) }))).toEqual([]);
});

test("rule 5: a safe path never leads all the way from the start to another region", () => {
  expect(problems(region("a", 0), region("b", 1, pathWest()))).toEqual([
    "regions/b.json: map 0,1: tile 0,7 leads into regions/a.json, and can be reached from the start with no risk of a fight",
  ]);
  // One tile of open ground is enough to break it, and so is one of water.
  expect(problems(region("a", 0), region("b", 1, pathWest("+++.++++.......")))).toEqual([]);
  expect(problems(region("a", 0), region("b", 1, pathWest("+++~++++.......")))).toEqual([]);
  // With no other region to walk into, the whole path is fine.
  expect(problems(region("b", 1, pathWest()))).toEqual([]);
});

test("rule 5: tiles of a path that touch only at a corner still join, because a player can step over a corner", () => {
  const bent = { ...pathWest(), "1,1": draw({ 6: "+++............", 7: "...+++++......." }) };
  expect(problems(region("a", 0), region("b", 1, bent))).toEqual([
    "regions/b.json: map 0,1: tile 0,7 leads into regions/a.json, and can be reached from the start with no risk of a fight",
  ]);
});
