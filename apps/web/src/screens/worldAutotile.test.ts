import { describe, expect, test } from "vitest";
import lockedRegion from "../../../../content/regions/locked-region.json";
import region1 from "../../../../content/regions/region-1.json";
import region2 from "../../../../content/regions/region-2.json";
import {
  buildConcaveCornerPatches,
  buildConnectedPatchPath,
  computeAutotileCell,
  computeAutotileGrid,
  computeDiagMask,
  computeMask4,
  DIAG_NE,
  DIAG_NW,
  DIAG_SE,
  DIAG_SW,
  getBiomeTerrainPalette,
  hashInt,
  hashUnit,
  isLiquidSymbol,
  MASK_E,
  MASK_N,
  MASK_S,
  MASK_W,
  normalizeTileSymbol,
  resolveAdjacentStep,
  sideEntranceEdge,
  tileHash,
} from "./worldAutotile";

describe("worldAutotile 4-neighbor & diagonal bitmask engine", () => {
  test("computes exact 4-neighbor masks for connected mountain ranges (#)", () => {
    const tiles = [
      ".....",
      ".###.",
      ".#.#.",
      ".###.",
      ".....",
    ];
    // Top-left corner of mountain ring connects E + S.
    expect(computeAutotileCell(tiles, 1, 1, "region-1").mask4).toBe(MASK_E | MASK_S);
    // Top middle connects W + E.
    expect(computeAutotileCell(tiles, 2, 1, "region-1").mask4).toBe(MASK_W | MASK_E);
    // Right middle connects N + S.
    expect(computeAutotileCell(tiles, 3, 2, "region-1").mask4).toBe(MASK_N | MASK_S);
    // Bottom-right corner connects N + W.
    expect(computeAutotileCell(tiles, 3, 3, "region-1").mask4).toBe(MASK_N | MASK_W);
    // Center open ground casts northern mountain cliff shadow and western morning mountain shadow.
    const hollow = computeAutotileCell(tiles, 2, 2, "region-1");
    expect(hollow.shadowFromMountainNorth).toBe(true);
    expect(hollow.shadowFromMountainWest).toBe(true);
  });

  test("computes connected forest canopies (T) and southern dappled shadows", () => {
    const tiles = [
      ".....",
      ".TTT.",
      ".TTT.",
      ".....",
      ".....",
    ];
    // Interior/top-middle tree connects E + S + W.
    expect(computeAutotileCell(tiles, 2, 1, "region-1").mask4).toBe(MASK_E | MASK_S | MASK_W);
    // Southern edge of grove does not connect S so trunks render cleanly.
    expect(computeAutotileCell(tiles, 2, 2, "region-1").mask4).toBe(MASK_N | MASK_E | MASK_W);
    // Open ground directly south of trees receives woodland shadow.
    const southClearing = computeAutotileCell(tiles, 2, 3, "region-1");
    expect(southClearing.shadowFromForestNorth).toBe(true);
    expect(southClearing.shadowFromMountainNorth).toBe(false);
  });

  test("merges shallow (~) and deep (=) water into one continuous body while tracking strict deep bathymetry", () => {
    const tiles = [
      ".....",
      ".~~~.",
      ".~=~.",
      ".~~~.",
      ".....",
    ];
    // Shallow shore north of deep water connects E, S (to deep!), and W.
    const northShore = computeAutotileCell(tiles, 2, 1, "region-1");
    expect(northShore.mask4).toBe(MASK_E | MASK_S | MASK_W);
    expect(northShore.deepMask4).toBe(0);

    // Center deep water connects all 4 sides to liquid, but 0 sides to strict deep water.
    const centerDeep = computeAutotileCell(tiles, 2, 2, "region-1");
    expect(centerDeep.mask4).toBe(MASK_N | MASK_E | MASK_S | MASK_W);
    expect(centerDeep.deepMask4).toBe(0);

    // Diagonal mask detects land corners outside a liquid cove for concave shoreline rounding.
    const cove = [
      ".~~",
      "~~~",
      "~~~",
    ];
    const coveCenter = computeAutotileCell(cove, 1, 1, "region-1");
    expect(coveCenter.mask4).toBe(MASK_N | MASK_E | MASK_S | MASK_W);
    expect(coveCenter.diagMask).toBe(DIAG_NE | DIAG_SE | DIAG_SW);
    const concave = buildConcaveCornerPatches(coveCenter.mask4, coveCenter.diagMask, 4.5);
    expect(concave.map((arc) => arc.corner)).toEqual(["NW"]);
  });

  test("extends out-of-bounds edges naturally so border oceans, cliffs, and forests never cut off artificially", () => {
    const tiles = [
      "===..",
      "~~...",
      "#....",
    ];
    // Top-left deep sea (0,0) extends N and W past the map edge, plus connects E (=) and S (~).
    const topLeftSea = computeAutotileCell(tiles, 0, 0, "region-1");
    expect(topLeftSea.mask4).toBe(MASK_N | MASK_E | MASK_S | MASK_W);
    expect(topLeftSea.deepMask4).toBe(MASK_N | MASK_E | MASK_W);

    // Bottom-left mountain (0,2) extends W and S off the map border.
    const cornerCliff = computeAutotileCell(tiles, 0, 2, "region-1");
    expect(cornerCliff.mask4).toBe(MASK_S | MASK_W);
  });

  test("connects safe paths (+) through curves and junctions, and never into a tile that can start a fight", () => {
    const road = (middle: string) => computeAutotileGrid(["..+..", "..+..", `++${middle}++`, "..+..", "..+.."], "region-1");
    const mask = (grid: ReturnType<typeof road>, x: number, y: number) => grid[y * 5 + x]!.mask4;

    const crossing = road("+");
    expect(mask(crossing, 2, 1)).toBe(MASK_N | MASK_S);
    expect(mask(crossing, 2, 3)).toBe(MASK_N | MASK_S);
    expect(mask(crossing, 1, 2)).toBe(MASK_W | MASK_E);
    expect(mask(crossing, 3, 2)).toBe(MASK_W | MASK_E);

    // Open ground in the middle: each piece of road ends before it.
    const gap = road(".");
    expect(mask(gap, 2, 1)).toBe(MASK_N);
    expect(mask(gap, 2, 3)).toBe(MASK_S);
    expect(mask(gap, 1, 2)).toBe(MASK_W);
    expect(mask(gap, 3, 2)).toBe(MASK_E);
  });

  test("tileHash is 100% deterministic across renders and eliminates checkerboard repetition across 15x15 cells", () => {
    const first = tileHash(4, 9, "region-1:1,1:1,1");
    const second = tileHash(4, 9, "region-1:1,1:1,1");
    expect(first).toBe(second);
    expect(first).not.toBe(tileHash(5, 9, "region-1:1,1:1,1"));
    expect(first).not.toBe(tileHash(4, 9, "region-2:0,1:1,1"));

    const hashes = new Set<number>();
    const variants = new Set<number>();
    for (let y = 0; y < 15; y++) {
      for (let x = 0; x < 15; x++) {
        const h = tileHash(x, y, "region-1:1,1:1,1");
        hashes.add(h);
        variants.add(h & 3);
        const unit = hashUnit(h, 3);
        expect(unit).toBeGreaterThanOrEqual(0);
        expect(unit).toBeLessThan(1);
        const bucket = hashInt(h, 5, 2);
        expect(bucket).toBeGreaterThanOrEqual(0);
        expect(bucket).toBeLessThan(5);
      }
    }
    expect(hashes.size).toBe(225);
    expect(variants.size).toBe(4);
  });

  test("provides distinct Daylight Shrine terrain palettes for all 3 launch biomes", () => {
    const wakeshore = getBiomeTerrainPalette("region-1");
    const cinderback = getBiomeTerrainPalette("region-2");
    const underglow = getBiomeTerrainPalette("locked-region");

    expect(wakeshore.deepIsLava).toBe(false);
    expect(cinderback.deepIsLava).toBe(true);
    expect(underglow.deepIsLava).toBe(true);

    expect(new Set([wakeshore.groundBase, cinderback.groundBase, underglow.groundBase]).size).toBe(3);
    expect(new Set([wakeshore.pathStoneA, cinderback.pathStoneA, underglow.pathStoneA]).size).toBe(3);
    expect(new Set([wakeshore.rockAccent, cinderback.rockAccent, underglow.rockAccent]).size).toBe(3);
    expect(new Set([wakeshore.canopyLight, cinderback.canopyLight, underglow.canopyLight]).size).toBe(3);
  });

  test("resolveAdjacentStep enforces walkable tiles and diagonal corner-cutting rules", () => {
    const tiles = [
      ".#.",
      "#..",
      "...",
    ];
    // Standing at center (1,1): north (1,0) and west (0,1) are blocked (#), so up-left (0,0) cannot corner-cut!
    expect(resolveAdjacentStep({ x: 1, y: 1 }, { x: 1, y: 0 }, tiles)).toBeNull();
    expect(resolveAdjacentStep({ x: 1, y: 1 }, { x: 0, y: 1 }, tiles)).toBeNull();
    expect(resolveAdjacentStep({ x: 1, y: 1 }, { x: 0, y: 0 }, tiles)).toBeNull();

    // East (2,1) is open, so up-right (2,0) IS legal because one orthogonal side (east) is walkable!
    expect(resolveAdjacentStep({ x: 1, y: 1 }, { x: 2, y: 0 }, tiles)).toEqual({
      direction: "up-right",
      phrase: "north-east",
    });
    expect(resolveAdjacentStep({ x: 1, y: 1 }, { x: 1, y: 2 }, tiles)).toEqual({
      direction: "down",
      phrase: "south",
    });
    // Non-adjacent or same cell returns null.
    expect(resolveAdjacentStep({ x: 1, y: 1 }, { x: 1, y: 1 }, tiles)).toBeNull();
  });

  test("normalizes symbols, side-entrance orientations, and generates valid connected SVG paths", () => {
    expect(normalizeTileSymbol("P")).toBe("+");
    expect(normalizeTileSymbol("_")).toBe("+");
    expect(normalizeTileSymbol("?")).toBe(".");
    expect(isLiquidSymbol("~")).toBe(true);
    expect(isLiquidSymbol("=")).toBe(true);
    expect(isLiquidSymbol(".")).toBe(false);

    expect(sideEntranceEdge({ x: 7, y: 0 }, 15)).toBe("north");
    expect(sideEntranceEdge({ x: 7, y: 14 }, 15)).toBe("south");
    expect(sideEntranceEdge({ x: 0, y: 7 }, 15)).toBe("west");
    expect(sideEntranceEdge({ x: 14, y: 7 }, 15)).toBe("east");
    expect(sideEntranceEdge({ x: 7, y: 7 }, 15)).toBeNull();

    const isolatedPath = buildConnectedPatchPath(0, 3, 8);
    expect(isolatedPath).toContain("Q");
    expect(isolatedPath.endsWith("Z")).toBe(true);

    const surroundedPath = buildConnectedPatchPath(MASK_N | MASK_E | MASK_S | MASK_W, 3, 8);
    expect(surroundedPath).toBe("M0 0 L32 0 L32 32 L0 32 L0 0 Z");

    const sample = ["###", "###", "###"];
    expect(computeMask4(sample, 1, 1, (s) => s === "#")).toBe(15);
    expect(computeDiagMask(sample, 1, 1, (s) => s === "#")).toBe(15);
  });

  test("cleanly autotiles all 27 locked 15x15 launch maps across Wakeshore, Cinderback, and Underglow", () => {
    const regions = [region1, region2, lockedRegion] as const;
    let totalMaps = 0;

    for (const region of regions) {
      for (const map of region.maps) {
        totalMaps++;
        const grid = computeAutotileGrid(map.tiles, `${region.id}:${map.map.x},${map.map.y}`);
        expect(grid).toHaveLength(225);
        for (const cell of grid) {
          expect(cell.mask4).toBeGreaterThanOrEqual(0);
          expect(cell.mask4).toBeLessThanOrEqual(15);
          expect(cell.diagMask).toBeGreaterThanOrEqual(0);
          expect(cell.diagMask).toBeLessThanOrEqual(15);
        }
      }
    }

    expect(totalMaps).toBe(27);
  });
});
