import { describe, expect, test } from "vitest";
import { familyOf, type Relative } from "../../../../packages/game-rules/src/breeding/family.ts";
import { seededRandom, shuffled } from "../../../../packages/game-rules/src/random.ts";
import { beyond, foldedBehind, layOut, limb, lineTo, openAtStart, spread, type Tree } from "./familyLayout";

/** The ancestors of one creature as a tree, from "luna: juno sol" lines. */
function treeOf(root: string, all: ReadonlyMap<string, Relative>): Tree {
  return new Map(familyOf(root, all).filter(({ side }) => side !== "descendant").map(({ id, most }) => [id, { id, most, next: all.get(id)?.parentIds ?? [] }]));
}
const family = (...lines: string[]) =>
  new Map<string, Relative>(lines.map((line) => line.split(": ")).map(([id, parents]) => [id!, { id: id!, parentIds: parents?.split(" ") ?? [] }]));

const LINE = ["g1: first m1", "g2: g1 m2", "g3: m3 g2", "g4: g3 m4", "g5: g4 m5", "g6: g5 m6"];
const sixBack = family("first", ...[1, 2, 3, 4, 5, 6].map((n) => `m${n}`), ...LINE);
const everybody = (tree: Tree) => new Set(tree.keys());

/** Hundreds of creatures, bred among each other. */
function bigFamily(wide: number, generations: number) {
  const random = seededRandom(3);
  const all = new Map<string, Relative>();
  for (let generation = 0; generation <= generations; generation += 1) {
    const older = [...all.keys()].slice(-wide * 2);
    for (let i = 0; i < wide; i += 1) all.set(`${generation}-${i}`, { id: `${generation}-${i}`, parentIds: generation === 0 ? [] : shuffled(older, random).slice(0, 2) });
  }
  return treeOf(`${generations}-0`, all);
}

/** Nobody stands on anybody else, and everybody is inside the tree. */
function expectRoom({ spots, columns }: ReturnType<typeof layOut>) {
  const rows = new Map<number, number[]>();
  for (const { x, row } of spots.values()) rows.set(row, [...(rows.get(row) ?? []), x]);
  for (const row of rows.values()) {
    row.sort((a, b) => a - b);
    expect(row[0]).toBeGreaterThanOrEqual(-1e-9);
    expect(row.at(-1)).toBeLessThanOrEqual(columns - 1 + 1e-9);
    for (let i = 1; i < row.length; i += 1) expect(row[i]! - row[i - 1]!).toBeGreaterThan(1 - 1e-9);
  }
}

test("the line to a first creature goes through every generation", () => {
  expect(lineTo(treeOf("g6", sixBack), "g6", "first")).toEqual(["g6", "g5", "g4", "g3", "g2", "g1", "first"]);
  expect(lineTo(treeOf("g6", sixBack), "g6", "g6")).toEqual(["g6"]);
  expect(lineTo(treeOf("g6", sixBack), "g6", "somebody else")).toEqual([]);
});

test("of several lines to the same ancestor it is the longest", () => {
  const tree = treeOf("three", family("first", "x", "one: first x", "two: one first", "three: two first"));
  expect(lineTo(tree, "three", "first")).toEqual(["three", "two", "one", "first"]);
});

test("a row keeps its order and its distance, and moves as little as it can", () => {
  expect(spread([0, 5])).toEqual([0, 5]);
  expect(spread([0, 0])).toEqual([-0.5, 0.5]);
  expect(spread([3, 1, 2])).toEqual([1, 2, 3]);
});

describe("the whole tree", () => {
  const tree = treeOf("g6", sixBack);
  const main = lineTo(tree, "g6", "first");
  const layout = layOut(tree, "g6", everybody(tree), main);

  test("a row for every generation, with everybody in it once and room for each", () => {
    expect(layout.rows).toEqual([0, 1, 2, 3, 4, 5, 6]);
    expect(layout.spots.size).toBe(13);
    expect(layout.branches).toHaveLength(12);
    expectRoom(layout);
  });

  test("a line with one partner in each generation stays narrow, and swings from side to side", () => {
    expect(layout.columns).toBeLessThanOrEqual(3);
    const steps = main.slice(1).map((id, index) => layout.spots.get(id)!.x - layout.spots.get(main[index]!)!.x);
    expect(steps.some((step) => step > 0) && steps.some((step) => step < 0)).toBe(true);
  });

  test("an ancestor on several lines stands there once, with a branch for each", () => {
    const twice = treeOf("three", family("first", "x", "one: first x", "two: one first", "three: two first"));
    const { spots, branches } = layOut(twice, "three", everybody(twice));
    expect(spots.size).toBe(5);
    expect(branches.filter(({ far }) => far === "first").map(({ near }) => near).sort()).toEqual(["one", "three", "two"]);
    expect(spots.get("first")!.row).toBe(3);
  });
});

describe("a big family", () => {
  const tree = bigFamily(24, 16);
  const root = "16-0";
  const first = [...tree.values()].filter(({ next }) => next.length === 0).at(-1)!;
  const main = lineTo(tree, root, first.id);

  test.each([3, 4, 9])("opens folded, so that it fits %i columns, with the whole line to the first creature", (columns) => {
    expect(tree.size).toBeGreaterThan(180);
    const layout = layOut(tree, root, openAtStart(tree, root, main, columns), main);
    expect(layout.columns).toBeLessThanOrEqual(Math.max(columns, 3.5));
    expect(layout.spots.size).toBeLessThanOrEqual(62);
    for (const id of main) expect(layout.spots.has(id)).toBe(true);
    expectRoom(layout);
    // Whoever has somebody folded behind them says how many, and never more than there are.
    const folded = [...layout.spots.keys()].map((id) => [foldedBehind(tree, layout, id), beyond(tree, id).size] as const);
    expect(folded.some(([count]) => count > 0)).toBe(true);
    for (const [count, all] of folded) expect(count).toBeLessThanOrEqual(all);
  });

  test("can be unfolded all the way", () => {
    const layout = layOut(tree, root, everybody(tree), main);
    expect(layout.spots.size).toBe(tree.size);
    expect([...tree.keys()].every((id) => foldedBehind(tree, layout, id) === 0)).toBe(true);
    expectRoom(layout);
  });
});

test("a branch starts and ends where it should, and always bends the same way", () => {
  const branch = limb([0, 0], [80, 140], 20, 8, "a b");
  const near = ([x, y]: readonly [number, number], [a, b]: readonly [number, number]) => Math.hypot(x - a, y - b);
  expect(near(branch.point(0), [0, 0])).toBeLessThan(0.01);
  expect(near(branch.point(1), [80, 140])).toBeLessThan(0.01);
  expect(limb([0, 0], [80, 140], 20, 8, "a b").body).toBe(branch.body);
  expect(limb([0, 0], [80, 140], 20, 8, "a c").body).not.toBe(branch.body);
  expect(branch.body + branch.light + branch.bark.join("") + branch.twigs.join("")).not.toContain("NaN");
});
