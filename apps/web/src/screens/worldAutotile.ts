import { TILE_TYPES, type Cell } from "../../../../packages/contracts/src/index.ts";
import type { Direction } from "../../../../packages/game-rules/src/walking.ts";
import type { BiomeId } from "./worldScreenStyles";

// Pure deterministic 4-neighbor + diagonal autotiling engine for Project Ancestra's 15x15 maps (#95).
// Converts raw character matrices into connected coastlines, fused mountain ridges, overlapping forest
// canopies, winding cobblestone/basalt/moonstone paths, and lush organic wild thickets across all 3 biomes.

export const TILE_UNIT = 32;

/** 4-neighbor cardinal bitmask flags (N=1, E=2, S=4, W=8). */
export const MASK_N = 1;
export const MASK_E = 2;
export const MASK_S = 4;
export const MASK_W = 8;

/** 4-neighbor diagonal corner bitmask flags (NE=1, SE=2, SW=4, NW=8). */
export const DIAG_NE = 1;
export const DIAG_SE = 2;
export const DIAG_SW = 4;
export const DIAG_NW = 8;

export type CanonicalTileSymbol = "." | "*" | "+" | "~" | "=" | "#" | "T";

export interface BiomeTerrainPalette {
  id: BiomeId;
  boardBackdrop: string;
  /** Ambient daylight / volcanic / cavern wash tones painted softly over the continuous ground. */
  sunWash: string;
  shadeWash: string;
  /** Open ground (.) tones & deterministic micro-props. */
  groundBase: string;
  groundMottleLight: string;
  groundMottleDark: string;
  groundTuftDark: string;
  groundTuftLight: string;
  pebbleFill: string;
  pebbleHighlight: string;
  accentFloaterA: string;
  accentFloaterB: string;
  accentFloaterC: string;
  /** Wild tall-grass / cinder-bramble / luminous-flora (*) tones. */
  wildBase: string;
  wildShadow: string;
  wildMid: string;
  wildTip: string;
  wildOutline: string;
  wildSpark: string;
  /** Connected safe path (+) tones. */
  pathBorder: string;
  pathBed: string;
  pathStoneA: string;
  pathStoneB: string;
  pathStoneC: string;
  pathHighlight: string;
  /** Connected shorelines (~) & deep sea / magma chasms (=). */
  shoreOuter: string;
  shoreInner: string;
  shallowBase: string;
  shallowMid: string;
  shallowFoam: string;
  shallowGlint: string;
  deepRim: string;
  deepBase: string;
  deepCore: string;
  deepVein: string;
  deepSpark: string;
  deepIsLava: boolean;
  /** Connected mountain ridges (#). */
  rockShadow: string;
  rockCliff: string;
  rockMid: string;
  rockLight: string;
  rockHighlight: string;
  rockAccent: string;
  rockAccentBright: string;
  rockStrata: string;
  /** Connected woodland / volcanic / bioluminescent canopies (T). */
  trunkDark: string;
  trunkLight: string;
  canopyShadow: string;
  canopyBase: string;
  canopyMid: string;
  canopyLight: string;
  canopyHighlight: string;
  canopyAccent: string;
  /** Landmark dais & cast shadow tones. */
  castShadow: string;
  entranceStone: string;
  entranceGlow: string;
  bossAltarDark: string;
  bossAltarGlow: string;
}

const BIOME_TERRAIN_PALETTES: Record<BiomeId, BiomeTerrainPalette> = {
  "region-1": {
    id: "region-1",
    boardBackdrop: "#4F8E44",
    sunWash: "#FFE89E",
    shadeWash: "#2E6A44",
    groundBase: "#6EB354",
    groundMottleLight: "#80C362",
    groundMottleDark: "#5DA346",
    groundTuftDark: "#4B8B3A",
    groundTuftLight: "#98D76A",
    pebbleFill: "#B9B09A",
    pebbleHighlight: "#E4DEC9",
    accentFloaterA: "#FFF3B0",
    accentFloaterB: "#FF9F7A",
    accentFloaterC: "#A6E8FF",
    wildBase: "#3A8337",
    wildShadow: "#265D28",
    wildMid: "#4FA143",
    wildTip: "#8CE062",
    wildOutline: "#214D24",
    wildSpark: "#FFE478",
    pathBorder: "#9A7A4E",
    pathBed: "#D8BE8C",
    pathStoneA: "#EDE0BE",
    pathStoneB: "#DEC696",
    pathStoneC: "#CEB17B",
    pathHighlight: "#FAF2DA",
    shoreOuter: "#EDD499",
    shoreInner: "#D8B87A",
    shallowBase: "#4AC4C6",
    shallowMid: "#36AEB7",
    shallowFoam: "#EBFDFF",
    shallowGlint: "#9BF1F5",
    deepRim: "#298DAD",
    deepBase: "#1E6F94",
    deepCore: "#175478",
    deepVein: "#3A9EC0",
    deepSpark: "#9BE3F7",
    deepIsLava: false,
    rockShadow: "#353240",
    rockCliff: "#666272",
    rockMid: "#8B8794",
    rockLight: "#B3AFA8",
    rockHighlight: "#D8D2C5",
    rockAccent: "#5A9B44",
    rockAccentBright: "#88C55C",
    rockStrata: "#4D4958",
    trunkDark: "#4C2E1B",
    trunkLight: "#734A2D",
    canopyShadow: "#214B26",
    canopyBase: "#2D6D34",
    canopyMid: "#439141",
    canopyLight: "#69BE52",
    canopyHighlight: "#99DC6B",
    canopyAccent: "#FFE480",
    castShadow: "#1E172E",
    entranceStone: "#EAD9B0",
    entranceGlow: "#FFE17D",
    bossAltarDark: "#4A232B",
    bossAltarGlow: "#F2B33D",
  },
  "region-2": {
    id: "region-2",
    boardBackdrop: "#4C3A39",
    sunWash: "#FF9C54",
    shadeWash: "#2A181D",
    groundBase: "#614B48",
    groundMottleLight: "#725954",
    groundMottleDark: "#513D3B",
    groundTuftDark: "#3C2B2C",
    groundTuftLight: "#876D66",
    pebbleFill: "#836E69",
    pebbleHighlight: "#A8938B",
    accentFloaterA: "#F28B44",
    accentFloaterB: "#FFB957",
    accentFloaterC: "#A17F75",
    wildBase: "#4B3234",
    wildShadow: "#311F23",
    wildMid: "#6B3D37",
    wildTip: "#D66E3A",
    wildOutline: "#26161B",
    wildSpark: "#FFC45A",
    pathBorder: "#3A2B2F",
    pathBed: "#7B6B68",
    pathStoneA: "#9C8C87",
    pathStoneB: "#877773",
    pathStoneC: "#6E5E5C",
    pathHighlight: "#C0B1A7",
    shoreOuter: "#433134",
    shoreInner: "#633329",
    shallowBase: "#C75428",
    shallowMid: "#DF7232",
    shallowFoam: "#FFC462",
    shallowGlint: "#FFE38A",
    deepRim: "#9E2F1E",
    deepBase: "#DE5220",
    deepCore: "#F78A26",
    deepVein: "#FFCB4C",
    deepSpark: "#FFF2A6",
    deepIsLava: true,
    rockShadow: "#22171E",
    rockCliff: "#3E2D35",
    rockMid: "#5B464D",
    rockLight: "#7B6366",
    rockHighlight: "#9E8581",
    rockAccent: "#E25E28",
    rockAccentBright: "#FFB44C",
    rockStrata: "#2E2027",
    trunkDark: "#2D1D21",
    trunkLight: "#4B3337",
    canopyShadow: "#26191F",
    canopyBase: "#3C292F",
    canopyMid: "#5C3A39",
    canopyLight: "#8E4B39",
    canopyHighlight: "#C76D3C",
    canopyAccent: "#FFB84F",
    castShadow: "#1A111A",
    entranceStone: "#A4928A",
    entranceGlow: "#FFCA64",
    bossAltarDark: "#381822",
    bossAltarGlow: "#FF7838",
  },
  "locked-region": {
    id: "locked-region",
    boardBackdrop: "#2C2542",
    sunWash: "#A378FF",
    shadeWash: "#151026",
    groundBase: "#3F3758",
    groundMottleLight: "#4D436B",
    groundMottleDark: "#322B47",
    groundTuftDark: "#241E38",
    groundTuftLight: "#655B8A",
    pebbleFill: "#756E99",
    pebbleHighlight: "#A39CC9",
    accentFloaterA: "#6CECE8",
    accentFloaterB: "#C994FF",
    accentFloaterC: "#9CF7D8",
    wildBase: "#28274D",
    wildShadow: "#1A1836",
    wildMid: "#2B6F7C",
    wildTip: "#5EEAD4",
    wildOutline: "#16132E",
    wildSpark: "#D8A6FF",
    pathBorder: "#292240",
    pathBed: "#8F8CB8",
    pathStoneA: "#C4C2E6",
    pathStoneB: "#A9A6D1",
    pathStoneC: "#8783B3",
    pathHighlight: "#E4E6FA",
    shoreOuter: "#574E78",
    shoreInner: "#373054",
    shallowBase: "#2A8F99",
    shallowMid: "#3EB5BD",
    shallowFoam: "#A5F7EE",
    shallowGlint: "#D4FEFA",
    deepRim: "#7A285E",
    deepBase: "#C74263",
    deepCore: "#ED7547",
    deepVein: "#FFBC5C",
    deepSpark: "#FFF1A8",
    deepIsLava: true,
    rockShadow: "#19132B",
    rockCliff: "#32264F",
    rockMid: "#4B3A70",
    rockLight: "#6E5A99",
    rockHighlight: "#9A87C4",
    rockAccent: "#B372FA",
    rockAccentBright: "#6CEEF2",
    rockStrata: "#251C3D",
    trunkDark: "#4B3F6B",
    trunkLight: "#7F71A8",
    canopyShadow: "#1C1638",
    canopyBase: "#264B6B",
    canopyMid: "#367E96",
    canopyLight: "#55B8C4",
    canopyHighlight: "#86F5E4",
    canopyAccent: "#DDA8FF",
    castShadow: "#120D22",
    entranceStone: "#BDBAE0",
    entranceGlow: "#86F5E4",
    bossAltarDark: "#2E173D",
    bossAltarGlow: "#E879F9",
  },
};

/** Returns the Daylight Shrine terrain palette for one of the three launch biomes. */
export function getBiomeTerrainPalette(biome: BiomeId): BiomeTerrainPalette {
  return BIOME_TERRAIN_PALETTES[biome];
}

/** Maps any raw tile character to its canonical map symbol. */
export function normalizeTileSymbol(symbol: string | undefined): CanonicalTileSymbol {
  switch (symbol) {
    case ".":
    case "*":
    case "+":
    case "~":
    case "=":
    case "#":
    case "T":
      return symbol;
    case "P":
    case "_":
      return "+";
    default:
      return ".";
  }
}

/** True for water or lava body symbols that share continuous shorelines. */
export function isLiquidSymbol(symbol: CanonicalTileSymbol): boolean {
  return symbol === "~" || symbol === "=";
}

/**
 * Deterministic 32-bit FNV-1a + avalanche hash for `(x, y, seed)`.
 * Guarantees micro-props and peak heights stay 100% stable across renders while breaking grid repetition.
 */
export function tileHash(x: number, y: number, seed: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  h ^= (x + 17) & 0xff;
  h = Math.imul(h, 16777619) >>> 0;
  h ^= (y + 31) & 0xff;
  h = Math.imul(h, 16777619) >>> 0;
  h ^= ((x * 73856093) ^ (y * 19349663)) >>> 0;
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b) >>> 0;
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35) >>> 0;
  h ^= h >>> 16;
  return h >>> 0;
}

/** Deterministic float in `[0, 1)` derived from a tile hash and channel salt. */
export function hashUnit(hash: number, salt = 0): number {
  let x = (hash ^ Math.imul(salt + 1, 0x9e3779b1)) >>> 0;
  x ^= x >>> 16;
  x = Math.imul(x, 0x7feb352d) >>> 0;
  x ^= x >>> 15;
  return (x >>> 0) / 4294967296;
}

/** Deterministic integer in `[0, max - 1]` derived from a tile hash and channel salt. */
export function hashInt(hash: number, max: number, salt = 0): number {
  if (max <= 1) return 0;
  return Math.floor(hashUnit(hash, salt) * max);
}

/**
 * Samples a tile coordinate from `tiles`, clamping out-of-bounds coordinates to the edge cell so
 * coastlines, mountain ranges, and forests continue organically past the map border.
 */
export function sampleClampedTile(tiles: readonly string[], x: number, y: number): CanonicalTileSymbol {
  const height = tiles.length;
  if (height === 0) return ".";
  const cy = Math.max(0, Math.min(height - 1, y));
  const row = tiles[cy] ?? "";
  const width = row.length;
  if (width === 0) return ".";
  const cx = Math.max(0, Math.min(width - 1, x));
  return normalizeTileSymbol(row[cx]);
}

/** Computes the 4-neighbor bitmask (N=1, E=2, S=4, W=8) with out-of-bounds edge extension. */
export function computeMask4(
  tiles: readonly string[],
  x: number,
  y: number,
  matches: (symbol: CanonicalTileSymbol, nx: number, ny: number) => boolean,
): number {
  let mask = 0;
  if (matches(sampleClampedTile(tiles, x, y - 1), x, y - 1)) mask |= MASK_N;
  if (matches(sampleClampedTile(tiles, x + 1, y), x + 1, y)) mask |= MASK_E;
  if (matches(sampleClampedTile(tiles, x, y + 1), x, y + 1)) mask |= MASK_S;
  if (matches(sampleClampedTile(tiles, x - 1, y), x - 1, y)) mask |= MASK_W;
  return mask;
}

/** Computes the 4-diagonal corner bitmask (NE=1, SE=2, SW=4, NW=8) with out-of-bounds edge extension. */
export function computeDiagMask(
  tiles: readonly string[],
  x: number,
  y: number,
  matches: (symbol: CanonicalTileSymbol, nx: number, ny: number) => boolean,
): number {
  let mask = 0;
  if (matches(sampleClampedTile(tiles, x + 1, y - 1), x + 1, y - 1)) mask |= DIAG_NE;
  if (matches(sampleClampedTile(tiles, x + 1, y + 1), x + 1, y + 1)) mask |= DIAG_SE;
  if (matches(sampleClampedTile(tiles, x - 1, y + 1), x - 1, y + 1)) mask |= DIAG_SW;
  if (matches(sampleClampedTile(tiles, x - 1, y - 1), x - 1, y - 1)) mask |= DIAG_NW;
  return mask;
}

export interface AutotileCell {
  x: number;
  y: number;
  symbol: CanonicalTileSymbol;
  rawSymbol: string;
  /** 4-neighbor connection bitmask (N=1, E=2, S=4, W=8) for this cell's primary terrain class. */
  mask4: number;
  /** 4-diagonal connection bitmask (NE=1, SE=2, SW=4, NW=8) for organic inner/outer corner joins. */
  diagMask: number;
  /** Strictly `=` 4-neighbor mask for deep-water bathymetry / molten-core depth. */
  deepMask4: number;
  /** Strictly `=` diagonal mask for deep-water bathymetry / molten-core depth. */
  deepDiagMask: number;
  /** True when the tile immediately north is `#`, casting a southern cliff shadow onto this tile. */
  shadowFromMountainNorth: boolean;
  /** True when the tile immediately north is `T`, casting a dappled woodland shadow onto this tile. */
  shadowFromForestNorth: boolean;
  /** True when the tile immediately west is `#`, casting subtle sunlit morning relief shadow. */
  shadowFromMountainWest: boolean;
  /** Deterministic 32-bit hash for stable variation across renders. */
  hash: number;
  /** Deterministic visual bucket 0..3. */
  variant: 0 | 1 | 2 | 3;
}

export interface AutotileOptions {
  /** Optional entrance & side-entrance cells that adjacent `+` safe paths flow cleanly into. */
  pathConnectors?: readonly Cell[];
}

function cellKey(x: number, y: number): string {
  return `${x},${y}`;
}

/** Computes complete connected autotile metadata for one cell `(x, y)`. */
export function computeAutotileCell(
  tiles: readonly string[],
  x: number,
  y: number,
  seed: string,
  connectorSet?: ReadonlySet<string>,
): AutotileCell {
  const rawSymbol = tiles[y]?.[x] ?? ".";
  const symbol = normalizeTileSymbol(rawSymbol);
  const hash = tileHash(x, y, seed);
  const variant = (hash & 3) as 0 | 1 | 2 | 3;

  const matchesPrimary = (neighbor: CanonicalTileSymbol, nx: number, ny: number): boolean => {
    if (isLiquidSymbol(symbol)) return isLiquidSymbol(neighbor);
    if (symbol === "+") {
      if (neighbor === "+") return true;
      return Boolean(connectorSet && connectorSet.has(cellKey(nx, ny)));
    }
    return neighbor === symbol;
  };

  const mask4 = computeMask4(tiles, x, y, matchesPrimary);
  const diagMask = computeDiagMask(tiles, x, y, matchesPrimary);

  const isDeep = symbol === "=";
  const deepMask4 = isDeep ? computeMask4(tiles, x, y, (n) => n === "=") : 0;
  const deepDiagMask = isDeep ? computeDiagMask(tiles, x, y, (n) => n === "=") : 0;

  const northSymbol = y > 0 ? sampleClampedTile(tiles, x, y - 1) : null;
  const westSymbol = x > 0 ? sampleClampedTile(tiles, x - 1, y) : null;

  return {
    x,
    y,
    symbol,
    rawSymbol,
    mask4,
    diagMask,
    deepMask4,
    deepDiagMask,
    shadowFromMountainNorth: symbol !== "#" && northSymbol === "#",
    shadowFromForestNorth: symbol !== "T" && symbol !== "#" && northSymbol === "T",
    shadowFromMountainWest: symbol !== "#" && westSymbol === "#",
    hash,
    variant,
  };
}

/** Computes the full row-major autotile metadata array for a map matrix. */
export function computeAutotileGrid(
  tiles: readonly string[],
  seed: string,
  options: AutotileOptions = {},
): AutotileCell[] {
  const height = tiles.length;
  const width = tiles[0]?.length ?? 0;
  const connectorSet = options.pathConnectors?.length
    ? new Set(options.pathConnectors.map((c) => cellKey(c.x, c.y)))
    : undefined;

  const cells: AutotileCell[] = [];
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      cells.push(computeAutotileCell(tiles, x, y, seed, connectorSet));
    }
  }
  return cells;
}

/**
 * Generates an organic SVG path for a connected blob cell (used for wild thickets, shorelines,
 * deep-water bathymetry, and mountain foundations) whose connected sides extend flush to `0` or `32`
 * while exposed sides curve smoothly inward with radius `r`.
 */
export function buildConnectedPatchPath(
  mask4: number,
  inset: number,
  radius: number,
  size = TILE_UNIT,
): string {
  const n = Boolean(mask4 & MASK_N);
  const e = Boolean(mask4 & MASK_E);
  const s = Boolean(mask4 & MASK_S);
  const w = Boolean(mask4 & MASK_W);

  const top = n ? 0 : inset;
  const right = e ? size : size - inset;
  const bottom = s ? size : size - inset;
  const left = w ? 0 : inset;

  const maxR = Math.min(radius, (right - left) / 2, (bottom - top) / 2);
  const rTL = !n && !w ? maxR : 0;
  const rTR = !n && !e ? maxR : 0;
  const rBR = !s && !e ? maxR : 0;
  const rBL = !s && !w ? maxR : 0;

  const fmt = (v: number) => Number(v.toFixed(2));
  const parts: string[] = [];
  parts.push(`M${fmt(left + rTL)} ${fmt(top)}`);
  parts.push(`L${fmt(right - rTR)} ${fmt(top)}`);
  if (rTR > 0) parts.push(`Q${fmt(right)} ${fmt(top)} ${fmt(right)} ${fmt(top + rTR)}`);
  parts.push(`L${fmt(right)} ${fmt(bottom - rBR)}`);
  if (rBR > 0) parts.push(`Q${fmt(right)} ${fmt(bottom)} ${fmt(right - rBR)} ${fmt(bottom)}`);
  parts.push(`L${fmt(left + rBL)} ${fmt(bottom)}`);
  if (rBL > 0) parts.push(`Q${fmt(left)} ${fmt(bottom)} ${fmt(left)} ${fmt(bottom - rBL)}`);
  parts.push(`L${fmt(left)} ${fmt(top + rTL)}`);
  if (rTL > 0) parts.push(`Q${fmt(left)} ${fmt(top)} ${fmt(left + rTL)} ${fmt(top)}`);
  parts.push("Z");
  return parts.join(" ");
}

/**
 * Generates concave inner-corner shore/edge patches where two orthogonal neighbors match (e.g. N & W)
 * but the diagonal neighbor (`NW`) does NOT match, rounding interior bays and coves smoothly.
 */
export interface InnerCornerArc {
  corner: "NE" | "SE" | "SW" | "NW";
  path: string;
}

export function buildConcaveCornerPatches(
  mask4: number,
  diagMask: number,
  inset: number,
  size = TILE_UNIT,
): InnerCornerArc[] {
  const n = Boolean(mask4 & MASK_N);
  const e = Boolean(mask4 & MASK_E);
  const s = Boolean(mask4 & MASK_S);
  const w = Boolean(mask4 & MASK_W);
  const ne = Boolean(diagMask & DIAG_NE);
  const se = Boolean(diagMask & DIAG_SE);
  const sw = Boolean(diagMask & DIAG_SW);
  const nw = Boolean(diagMask & DIAG_NW);

  const arcs: InnerCornerArc[] = [];
  const r = Number(inset.toFixed(2));
  const end = Number((size - inset).toFixed(2));

  if (n && w && !nw) {
    arcs.push({ corner: "NW", path: `M0 0 L${r} 0 Q${r} ${r} 0 ${r} Z` });
  }
  if (n && e && !ne) {
    arcs.push({ corner: "NE", path: `M${size} 0 L${size} ${r} Q${end} ${r} ${end} 0 Z` });
  }
  if (s && e && !se) {
    arcs.push({ corner: "SE", path: `M${size} ${size} L${end} ${size} Q${end} ${end} ${size} ${end} Z` });
  }
  if (s && w && !sw) {
    arcs.push({ corner: "SW", path: `M0 ${size} L0 ${end} Q${r} ${end} ${r} ${size} Z` });
  }
  return arcs;
}

/** Resolves which map border a side-entrance cell faces, for subtle directional gateway chevrons. */
export function sideEntranceEdge(cell: Cell, size: number): "north" | "south" | "west" | "east" | null {
  if (cell.y === 0) return "north";
  if (cell.y === size - 1) return "south";
  if (cell.x === 0) return "west";
  if (cell.x === size - 1) return "east";
  return null;
}

/** True when a map tile symbol allows walking on it, safely defaulting unknown test chars to walkable. */
export function isWalkableTileSymbol(symbol: string | undefined): boolean {
  if (!symbol) return true;
  const entry = TILE_TYPES[symbol as keyof typeof TILE_TYPES];
  return entry ? entry.walk : true;
}

const DELTA_TO_DIRECTION: Record<string, { direction: Direction; phrase: string }> = {
  "0,-1": { direction: "up", phrase: "north" },
  "0,1": { direction: "down", phrase: "south" },
  "-1,0": { direction: "left", phrase: "west" },
  "1,0": { direction: "right", phrase: "east" },
  "-1,-1": { direction: "up-left", phrase: "north-west" },
  "1,-1": { direction: "up-right", phrase: "north-east" },
  "-1,1": { direction: "down-left", phrase: "south-west" },
  "1,1": { direction: "down-right", phrase: "south-east" },
};

/**
 * Checks whether cell `to` is an immediately adjacent legal step from `from` inside the current map,
 * respecting the diagonal corner-cutting rule from `packages/game-rules/src/walking.ts`.
 */
export function resolveAdjacentStep(
  from: Cell,
  to: Cell,
  tiles: readonly string[],
): { direction: Direction; phrase: string } | null {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const spec = DELTA_TO_DIRECTION[`${dx},${dy}`];
  if (!spec) return null;

  const targetWalkable = isWalkableTileSymbol(tiles[to.y]?.[to.x]);
  const fromWalkable = isWalkableTileSymbol(tiles[from.y]?.[from.x]);
  if (!targetWalkable && fromWalkable) return null;

  if (dx !== 0 && dy !== 0) {
    const sideXWalkable = isWalkableTileSymbol(tiles[from.y]?.[from.x + dx]);
    const sideYWalkable = isWalkableTileSymbol(tiles[from.y + dy]?.[from.x]);
    if (!sideXWalkable && !sideYWalkable) return null;
  }

  return spec;
}
