import { describe, expect, test } from "vitest";
import { paintCovered, paintMist } from "./coveredPaint";
import { ALL_PATHS, coveredPaths, isCovered, shareOut } from "./coveredPaths";
import { placesFor } from "./skillMap";

const REACH = [1060, 540] as const;
const wide = (skills: number) => coveredPaths(placesFor(skills), REACH);

describe("where the covered paths run", () => {
  test("between the six skills there are 13, and they are the same each time", () => {
    expect(wide(6)).toHaveLength(13);
    expect(wide(6)).toEqual(wide(6));
  });

  test("a new skill takes the place of one covered path", () => {
    for (const skills of [1, 5, 7, 8, 12]) expect(wide(skills)).toHaveLength(ALL_PATHS - skills);
    expect(wide(25)).toHaveLength(0);
    expect(coveredPaths([], REACH)).toEqual([]);
  });

  test("the widest gap gets the most of them", () => {
    expect(shareOut([115, 33, 33, 115, 33, 33], 13)).toEqual([5, 1, 1, 4, 1, 1]);
  });

  test("each has a shape and a length of its own, and none ends on a goal", () => {
    const paths = wide(6);
    const lengths = paths.map(({ lines: [trunk] }) => Math.round(Math.hypot(...trunk!.at(-1)!)));
    expect(new Set(lengths).size).toBeGreaterThan(10);
    for (const { lines, places } of paths) {
      expect(places.length).toBeGreaterThan(0);
      for (const { goal } of placesFor(6)) expect(Math.hypot(lines[0]!.at(-1)![0] - goal[0], lines[0]!.at(-1)![1] - goal[1])).toBeGreaterThan(110);
    }
    const kinds = new Set(paths.flatMap(({ places }) => places.map(({ kind }) => kind)));
    expect([...kinds].sort()).toEqual(["gate", "lid", "seal", "worn"]);
  });

  test("a spot is on a covered path or it is not", () => {
    const paths = wide(6);
    expect(isCovered(paths, paths[0]!.places[0]!.at)).toBe(true);
    expect(isCovered(paths, [5000, 0])).toBe(false);
  });
});

describe("how they are painted", () => {
  test("the same picture each time, with nothing at its edge", () => {
    const [path] = wide(6);
    const { width, height, data } = paintCovered(path!, 0.3);
    expect(data).toHaveLength(width * height * 4);
    expect(paintCovered(path!, 0.3).data).toEqual(data);
    const seen = (x: number, y: number) => data[(y * width + x) * 4 + 3]!;
    expect(data.some((value, index) => index % 4 === 3 && value > 150)).toBe(true);
    for (let x = 0; x < width; x++) expect(seen(x, 0) + seen(x, height - 1)).toBe(0);
  });

  test("the mist leaves the middle free", () => {
    const mist = paintMist(64, 40, 0);
    expect(mist[(20 * 64 + 32) * 4 + 3]).toBe(0);
    expect(mist.some((value, index) => index % 4 === 3 && value > 100)).toBe(true);
  });
});
