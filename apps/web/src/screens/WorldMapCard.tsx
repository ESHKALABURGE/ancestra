import { useMutation, useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { useCallback, useEffect, useState } from "react";
import { api } from "../../../../convex/_generated/api";
import { WORLD_SIZE, type Cell } from "../../../../packages/contracts/src/index.ts";
import { sameCell } from "../../../../packages/game-rules/src/worldMap.ts";
import { Badge, Card, PixelIcon } from "../ui-kit";
import { TerrainTileSwatch, TravelerFallbackSvg } from "./Grid";
import { useAction } from "./useAction";
import { when } from "./when";
import { BIOME_META, resolveBiomeId, type BiomeId } from "./worldScreenStyles";

export const OVERMAP_VIEWBOX = { width: 960, height: 540 } as const;

/** Dedicated 16-bit painted terrain artwork for each unlocked region biome. */
export const REGION_TERRAIN_SRC: Record<BiomeId, string> = {
  "region-1": "/assets/world/region-wakeshore.png",
  "region-2": "/assets/world/region-cinderback.png",
  "locked-region": "/assets/world/region-underglow.png",
};

/** Resolves the dedicated painted region terrain image URL for an unlocked region biome. */
export function regionTerrainImageSrc(biome: BiomeId): string {
  return REGION_TERRAIN_SRC[biome];
}

export type WorldMapData = NonNullable<FunctionReturnType<typeof api.walk.worldMap>>;
export type WorldRegionData = WorldMapData["regions"][number];

export interface TravelSelection {
  region: Cell;
  regionLabel: string;
  map: Cell;
  cost: number;
}

export interface IslandTerritory {
  key: string;
  cell: Cell;
  compassLabel: string;
  path: string;
  bounds: { x: number; y: number; width: number; height: number };
  center: { x: number; y: number };
  /** Lower-third SVG coordinate leaving 95%+ of painted terrain & central landmarks unobstructed. */
  pin: { x: number; y: number };
  centerPct: { left: number; top: number };
  /** Lower-edge pin position leaving 95%+ of unlocked painted region art unobstructed. */
  pinPct: { left: number; top: number };
  driftVariant: "a" | "b" | "c";
}

type Pt = readonly [number, number];

// Massive unified continent 4x4 organic grid (~85% land, ~15% scenic turquoise coastal rim).
// Every territory shares exact boundary nodes with its neighbors at equal regional scale, while
// interior seams are NEVER drawn with hard lines so unlocked biomes blend seamlessly.
const GRID_NODES: readonly (readonly Pt[])[] = [
  [
    [62, 48],
    [334, 26],
    [628, 28],
    [896, 52],
  ],
  [
    [36, 188],
    [336, 186],
    [626, 190],
    [924, 190],
  ],
  [
    [40, 354],
    [330, 354],
    [632, 350],
    [920, 352],
  ],
  [
    [76, 488],
    [338, 512],
    [626, 510],
    [854, 482],
  ],
];

// Sculpted interior waypoints along each horizontal edge (4 rows x 3 columns, West -> East).
const HORIZ_MIDS: readonly (readonly (readonly Pt[])[])[] = [
  // Row 0: Northern jagged fantasy coastline
  [
    [
      [110, 30],
      [164, 42],
      [220, 22],
      [280, 36],
    ],
    [
      [392, 18],
      [454, 34],
      [514, 18],
      [574, 32],
    ],
    [
      [684, 22],
      [744, 38],
      [804, 26],
      [856, 38],
    ],
  ],
  // Row 1: Organic northern interior contour (used for clip/feather masks only, never stroked)
  [
    [
      [104, 180],
      [172, 194],
      [242, 182],
      [294, 192],
    ],
    [
      [398, 178],
      [468, 194],
      [536, 180],
      [584, 194],
    ],
    [
      [688, 182],
      [758, 196],
      [826, 182],
      [880, 194],
    ],
  ],
  // Row 2: Organic southern interior contour (used for clip/feather masks only, never stroked)
  [
    [
      [108, 346],
      [174, 360],
      [242, 348],
      [290, 358],
    ],
    [
      [394, 362],
      [464, 346],
      [536, 360],
      [588, 346],
    ],
    [
      [692, 358],
      [760, 344],
      [828, 358],
      [878, 346],
    ],
  ],
  // Row 3: Southern jagged fantasy coastline (SE gently tucked to frame the bottom-right compass rose)
  [
    [
      [126, 508],
      [184, 494],
      [244, 514],
      [294, 502],
    ],
    [
      [400, 520],
      [462, 504],
      [526, 520],
      [580, 506],
    ],
    [
      [682, 514],
      [738, 498],
      [794, 504],
      [830, 492],
    ],
  ],
];

// Sculpted interior waypoints along each vertical edge (4 columns x 3 rows, North -> South).
const VERT_MIDS: readonly (readonly (readonly Pt[])[])[] = [
  // Col 0: Western jagged fantasy coastline
  [
    [
      [42, 78],
      [54, 110],
      [28, 142],
      [44, 166],
    ],
    [
      [20, 224],
      [40, 260],
      [20, 296],
      [38, 326],
    ],
    [
      [28, 388],
      [50, 420],
      [42, 452],
      [58, 474],
    ],
  ],
  // Col 1: Organic western interior contour (Cinderback <-> Wakeshore feathered transition zone)
  [
    [
      [326, 68],
      [344, 108],
      [328, 148],
    ],
    [
      [346, 228],
      [326, 270],
      [342, 314],
    ],
    [
      [324, 394],
      [342, 436],
      [328, 476],
    ],
  ],
  // Col 2: Organic eastern interior contour
  [
    [
      [636, 70],
      [620, 110],
      [636, 150],
    ],
    [
      [618, 232],
      [638, 272],
      [622, 312],
    ],
    [
      [638, 392],
      [620, 434],
      [634, 474],
    ],
  ],
  // Col 3: Eastern jagged fantasy coastline
  [
    [
      [918, 82],
      [906, 114],
      [932, 146],
      [916, 170],
    ],
    [
      [940, 226],
      [920, 262],
      [938, 298],
      [922, 328],
    ],
    [
      [930, 384],
      [904, 416],
      [896, 446],
      [874, 468],
    ],
  ],
];

const COMPASS_LABELS: readonly (readonly string[])[] = [
  ["North-West", "North", "North-East"],
  ["West", "Center", "East"],
  ["South-West", "South", "South-East"],
];

function horizEdge(col: number, row: number): Pt[] {
  return [GRID_NODES[row]![col]!, ...HORIZ_MIDS[row]![col]!, GRID_NODES[row]![col + 1]!];
}

function vertEdge(col: number, row: number): Pt[] {
  return [GRID_NODES[row]![col]!, ...VERT_MIDS[col]![row]!, GRID_NODES[row + 1]![col]!];
}

function pointsToSvgPath(points: readonly Pt[]): string {
  return points.map(([x, y], index) => `${index === 0 ? "M" : "L"}${x} ${y}`).join(" ") + " Z";
}

function buildTerritory(x: number, y: number): IslandTerritory {
  const top = horizEdge(x, y);
  const right = vertEdge(x + 1, y).slice(1);
  const bottom = [...horizEdge(x, y + 1)].reverse().slice(1);
  const left = [...vertEdge(x, y)].reverse().slice(1, -1);
  const poly = [...top, ...right, ...bottom, ...left];

  const xs = poly.map(([px]) => px);
  const ys = poly.map(([, py]) => py);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  const cx = Math.round((minX + maxX) / 2);
  const cy = Math.round((minY + maxY) / 2);
  // Lettering sits cleanly near the lower third of each unlocked region, leaving 95%+ of painted terrain open.
  const pinY = Math.min(OVERMAP_VIEWBOX.height - 28, Math.round(cy + (maxY - minY) * 0.28));
  const variants: readonly ("a" | "b" | "c")[] = ["a", "b", "c"];

  return {
    key: `${x},${y}`,
    cell: { x, y },
    compassLabel: COMPASS_LABELS[y]![x]!,
    path: pointsToSvgPath(poly),
    bounds: { x: minX, y: minY, width: maxX - minX, height: maxY - minY },
    center: { x: cx, y: cy },
    pin: { x: cx, y: pinY },
    centerPct: {
      left: Number(((cx / OVERMAP_VIEWBOX.width) * 100).toFixed(2)),
      top: Number(((cy / OVERMAP_VIEWBOX.height) * 100).toFixed(2)),
    },
    pinPct: {
      left: Number(((cx / OVERMAP_VIEWBOX.width) * 100).toFixed(2)),
      top: Number(((pinY / OVERMAP_VIEWBOX.height) * 100).toFixed(2)),
    },
    driftVariant: variants[(x + y * 2) % variants.length]!,
  };
}

/** All 9 equally-scaled interlocking continent territories in exact N-S-E-W 3x3 compass order. */
export const ISLAND_TERRITORIES: readonly IslandTerritory[] = Array.from(
  { length: WORLD_SIZE.regions ** 2 },
  (_, index) => buildTerritory(index % WORLD_SIZE.regions, Math.floor(index / WORLD_SIZE.regions)),
);

/** Continuous unified outer coastline path wrapping the entire 9-region continent. */
const ISLAND_OUTER_PATH = pointsToSvgPath([
  ...horizEdge(0, 0),
  ...horizEdge(1, 0).slice(1),
  ...horizEdge(2, 0).slice(1),
  ...vertEdge(3, 0).slice(1),
  ...vertEdge(3, 1).slice(1),
  ...vertEdge(3, 2).slice(1),
  ...[...horizEdge(2, 3)].reverse().slice(1),
  ...[...horizEdge(1, 3)].reverse().slice(1),
  ...[...horizEdge(0, 3)].reverse().slice(1),
  ...[...vertEdge(0, 2)].reverse().slice(1),
  ...[...vertEdge(0, 1)].reverse().slice(1),
  ...[...vertEdge(0, 0)].reverse().slice(1, -1),
]);

/** Looks up the exact sculpted territory geometry for a server region grid cell `(x, y)`. */
export function resolveTerritoryForCell(cell: Cell): IslandTerritory {
  return (
    ISLAND_TERRITORIES.find((territory) => sameCell(territory.cell, cell)) ?? ISLAND_TERRITORIES[4]!
  );
}

/** Concise player-facing unlock requirement for a locked region beacon tooltip and gate callout. */
export function formatLockedGateRequirement(gate: WorldRegionData["gate"]): string {
  if (!gate) return "Locked region";
  return gate.bossBeaten ? `Needs Total Level ${gate.level}` : `Needs Total Level ${gate.level} + Boss`;
}

/** Crisp 12x12 pixel-art padlock glyph matching Daylight Shrine PixelIcon geometry. */
function PixelLockIcon({ size = 14 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 12 12"
      shapeRendering="crispEdges"
      aria-hidden="true"
      focusable="false"
    >
      <path
        fill="currentColor"
        d="M4 1h4v1H4zM3 2h2v2H3zM7 2h2v2H7zM2 4h8v1H2zM1 5h10v1H1zM1 6h4v2H1zM7 6h4v2H7zM1 8h10v2H1zM2 10h8v1H2z"
      />
    </svg>
  );
}

/** Crisp 12x12 pixel-art energy lightning bolt matching Daylight Shrine PixelIcon geometry. */
function PixelEnergyIcon({ size = 11 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 12 12"
      shapeRendering="crispEdges"
      className="anc-shrine-energy-coin__bolt"
      aria-hidden="true"
      focusable="false"
    >
      <path
        fill="currentColor"
        d="M6 1h3v1H6zM5 2h3v1H5zM4 3h3v1H4zM3 4h4v1H3zM2 5h8v1H2zM5 6h5v1H5zM5 7h3v1H5zM4 8h3v1H4zM3 9h3v1H3zM3 10h2v1H3zM2 11h2v1H2z"
      />
    </svg>
  );
}

/** Four-point antique compass star crest for active map markers and cartographic callouts. */
function CompassStarCrest({ size = 12, className }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      <polygon
        points="8,1 10.1,5.9 15,8 10.1,10.1 8,15 5.9,10.1 1,8 5.9,5.9"
        fill="currentColor"
        stroke="#3B2514"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      <circle cx="8" cy="8" r="1.8" fill="#FFF8E6" />
    </svg>
  );
}

interface CloudPuffSpec {
  dx: number;
  dy: number;
  rx: number;
  ry: number;
  tier: "under" | "mid" | "crest";
}

// Bespoke, irregular, asymmetrical cloud-sea cluster shapes per 3x3 territory so hidden zones unite
// into ONE sweeping, organic fantasy cloud-sea (never stamped identical clouds!) and billow naturally
// across the perimeter of unlocked clearings so zero hard boundary edges ever appear.
const CLOUD_FORMATIONS_BY_CELL: Record<string, readonly CloudPuffSpec[]> = {
  // NW (0,0): Swirling caldera storm vortex blanketing the NW headland & northern rim of Cinderback
  "0,0": [
    { dx: -102, dy: 44, rx: 94, ry: 52, tier: "under" },
    { dx: 12, dy: 52, rx: 108, ry: 48, tier: "under" },
    { dx: 112, dy: 34, rx: 92, ry: 54, tier: "under" },
    { dx: -92, dy: -26, rx: 86, ry: 48, tier: "mid" },
    { dx: 82, dy: -32, rx: 96, ry: 48, tier: "mid" },
    { dx: -14, dy: -24, rx: 98, ry: 52, tier: "mid" },
    { dx: -36, dy: 18, rx: 84, ry: 40, tier: "crest" },
    { dx: 54, dy: 12, rx: 74, ry: 36, tier: "crest" },
  ],
  // N (1,0): Towering sunlit cumulus bank billowing gently along Wakeshore's northern hills
  "1,0": [
    { dx: -116, dy: 44, rx: 96, ry: 54, tier: "under" },
    { dx: -18, dy: 52, rx: 112, ry: 48, tier: "under" },
    { dx: 104, dy: 46, rx: 102, ry: 54, tier: "under" },
    { dx: -68, dy: -22, rx: 96, ry: 52, tier: "mid" },
    { dx: 58, dy: -18, rx: 98, ry: 50, tier: "mid" },
    { dx: 10, dy: 12, rx: 88, ry: 40, tier: "crest" },
    { dx: -82, dy: 16, rx: 66, ry: 34, tier: "crest" },
  ],
  // NE (2,0): Sweeping diagonal wind-sheared cloud front stretching toward the NE cape
  "2,0": [
    { dx: -112, dy: 34, rx: 104, ry: 56, tier: "under" },
    { dx: 18, dy: 48, rx: 112, ry: 50, tier: "under" },
    { dx: 106, dy: 28, rx: 88, ry: 50, tier: "under" },
    { dx: -52, dy: -26, rx: 94, ry: 48, tier: "mid" },
    { dx: 68, dy: -22, rx: 88, ry: 46, tier: "mid" },
    { dx: 6, dy: 8, rx: 90, ry: 40, tier: "crest" },
    { dx: -74, dy: 18, rx: 66, ry: 32, tier: "crest" },
  ],
  // W (0,1): Coastal fog bank (only rendered if cell 0,1 is hidden)
  "0,1": [
    { dx: -92, dy: 36, rx: 96, ry: 54, tier: "under" },
    { dx: 96, dy: 32, rx: 98, ry: 54, tier: "under" },
    { dx: -12, dy: -38, rx: 116, ry: 56, tier: "mid" },
    { dx: 76, dy: -26, rx: 92, ry: 48, tier: "mid" },
    { dx: 8, dy: 20, rx: 92, ry: 42, tier: "crest" },
  ],
  // Center (1,1): Central cloud shelf (only rendered if cell 1,1 is hidden)
  "1,1": [
    { dx: -102, dy: 34, rx: 104, ry: 54, tier: "under" },
    { dx: 102, dy: 36, rx: 104, ry: 54, tier: "under" },
    { dx: 0, dy: -36, rx: 122, ry: 56, tier: "mid" },
    { dx: -32, dy: 14, rx: 88, ry: 40, tier: "crest" },
    { dx: 52, dy: 12, rx: 78, ry: 38, tier: "crest" },
  ],
  // E (2,1): Billowing eastern highland cloud-sea hugging Wakeshore's eastern foothill edge
  "2,1": [
    { dx: -114, dy: -42, rx: 94, ry: 56, tier: "under" },
    { dx: -116, dy: 24, rx: 92, ry: 58, tier: "under" },
    { dx: -86, dy: 58, rx: 98, ry: 48, tier: "under" },
    { dx: 72, dy: 28, rx: 102, ry: 56, tier: "under" },
    { dx: 24, dy: -40, rx: 104, ry: 52, tier: "mid" },
    { dx: -34, dy: 8, rx: 94, ry: 46, tier: "mid" },
    { dx: 48, dy: -4, rx: 82, ry: 38, tier: "crest" },
    { dx: -24, dy: 34, rx: 74, ry: 34, tier: "crest" },
  ],
  // SW (0,2): Sweeping southern sea-mist billowing gently against Cinderback's lower lava coast
  "0,2": [
    { dx: -106, dy: -46, rx: 96, ry: 52, tier: "under" },
    { dx: 6, dy: -50, rx: 112, ry: 48, tier: "under" },
    { dx: 114, dy: -40, rx: 96, ry: 54, tier: "under" },
    { dx: -24, dy: 34, rx: 116, ry: 50, tier: "under" },
    { dx: -80, dy: 10, rx: 84, ry: 44, tier: "mid" },
    { dx: 48, dy: 18, rx: 96, ry: 44, tier: "mid" },
    { dx: -12, dy: -8, rx: 86, ry: 38, tier: "crest" },
    { dx: 68, dy: -6, rx: 64, ry: 32, tier: "crest" },
  ],
  // S (1,2): Broad undulating cloud bank rolling along Wakeshore's southern shoreline
  "1,2": [
    { dx: -118, dy: -46, rx: 98, ry: 52, tier: "under" },
    { dx: -10, dy: -52, rx: 114, ry: 48, tier: "under" },
    { dx: 112, dy: -44, rx: 102, ry: 52, tier: "under" },
    { dx: -6, dy: 32, rx: 124, ry: 50, tier: "under" },
    { dx: -56, dy: -14, rx: 92, ry: 46, tier: "mid" },
    { dx: 62, dy: -12, rx: 94, ry: 46, tier: "mid" },
    { dx: -4, dy: 8, rx: 88, ry: 38, tier: "crest" },
    { dx: 78, dy: 18, rx: 66, ry: 30, tier: "crest" },
  ],
  // SE (2,2): Swirling cloud tail tapering naturally near the SE bay & compass corner
  "2,2": [
    { dx: -114, dy: -42, rx: 102, ry: 54, tier: "under" },
    { dx: 16, dy: -44, rx: 104, ry: 50, tier: "under" },
    { dx: -32, dy: 28, rx: 108, ry: 48, tier: "under" },
    { dx: -68, dy: 4, rx: 88, ry: 42, tier: "mid" },
    { dx: 46, dy: 6, rx: 82, ry: 40, tier: "mid" },
    { dx: -8, dy: -12, rx: 80, ry: 36, tier: "crest" },
  ],
};

/** Delicate antique cartographer etched dashed contour arcs & crosshairs over one hidden territory. */
function CartographerEtchCluster({
  territory,
  isLocked,
}: {
  territory: IslandTerritory;
  isLocked: boolean;
}) {
  return (
    <g
      transform={`translate(${territory.center.x}, ${territory.center.y})`}
      className="anc-cartographer-etch"
      opacity={isLocked ? "0.24" : "0.32"}
      pointerEvents="none"
    >
      <path
        d="M-92 18 Q-24 -26 42 8 T112 -14"
        fill="none"
        stroke={isLocked ? "#A893C8" : "#C9C0AA"}
        strokeWidth="1.2"
        strokeDasharray="5 6"
      />
      <path
        d="M-74 44 Q6 14 82 38"
        fill="none"
        stroke={isLocked ? "#8A76AE" : "#9AA7BA"}
        strokeWidth="1"
        strokeDasharray="3 6"
      />
      {!isLocked && (
        <g stroke="#D7D0BE" strokeWidth="1" opacity="0.62">
          <line x1="-10" y1="0" x2="10" y2="0" />
          <line x1="0" y1="-10" x2="0" y2="10" />
          <circle cx="0" cy="0" r="4.5" fill="none" strokeDasharray="2 2" />
        </g>
      )}
    </g>
  );
}

/**
 * Painterly radial-gradient mist banks & organic billowing cloud wisps for one hidden territory.
 * Rendered inside the root-coordinate `<g className="anc-cloud-sea" filter="url(#anc-mist-soft)">` so
 * filterUnits="userSpaceOnUse" covers the entire canvas with zero local-coordinate filter-box clipping.
 */
function OrganicCloudSeaCluster({
  territory,
  variant,
}: {
  territory: IslandTerritory;
  variant: "locked" | "uncharted";
}) {
  const puffs = CLOUD_FORMATIONS_BY_CELL[territory.key] ?? CLOUD_FORMATIONS_BY_CELL["1,1"]!;
  const isLocked = variant === "locked";

  return (
    <g transform={`translate(${territory.center.x}, ${territory.center.y})`}>
      <g className={`anc-svg-cloud-drift anc-svg-cloud-drift--${territory.driftVariant}`}>
        {puffs.map((puff, index) => {
          const fill = isLocked
            ? puff.tier === "under"
              ? "url(#anc-mist-locked-deep)"
              : puff.tier === "mid"
                ? "url(#anc-mist-locked-smoke)"
                : "url(#anc-mist-locked-ember)"
            : puff.tier === "under"
              ? "url(#anc-mist-uncharted-deep)"
              : puff.tier === "mid"
                ? "url(#anc-mist-uncharted-mid)"
                : "url(#anc-mist-uncharted-warm)";

          const wispOpacity =
            puff.tier === "under" ? 0.88 : puff.tier === "mid" ? 0.78 : isLocked ? 0.62 : 0.7;

          return (
            <ellipse
              key={index}
              cx={puff.dx}
              cy={puff.dy}
              rx={puff.rx * 1.12}
              ry={puff.ry * 1.1}
              fill={fill}
              opacity={wispOpacity}
            />
          );
        })}
      </g>
    </g>
  );
}

/**
 * Subtle hand-painted foothill rocks, mossy boulders, and dotted golden traveler trails nestled organically
 * across the feathered border between orthogonally adjacent unlocked regions.
 */
function UnlockedTerrainBridge({
  a,
  b,
  isHorizontal,
}: {
  a: IslandTerritory;
  b: IslandTerritory;
  isHorizontal: boolean;
}) {
  const midX = Math.round((a.center.x + b.center.x) / 2);
  const midY = Math.round((a.center.y + b.center.y) / 2);
  const ctrlX = isHorizontal ? midX : midX - 12;
  const ctrlY = isHorizontal ? midY - 12 : midY;
  const trailPath = `M${a.center.x} ${a.center.y} Q${ctrlX} ${ctrlY} ${b.center.x} ${b.center.y}`;

  // Scattered organic mossy volcanic boulders / warm earthen stones softening the biome transition.
  const stones = isHorizontal
    ? [
        { x: midX - 14, y: midY - 46, rx: 10, ry: 6, mossy: true },
        { x: midX + 8, y: midY - 26, rx: 7, ry: 4.5, mossy: false },
        { x: midX - 6, y: midY + 26, rx: 11, ry: 6, mossy: true },
        { x: midX + 12, y: midY + 48, rx: 8, ry: 5, mossy: false },
      ]
    : [
        { x: midX - 48, y: midY - 8, rx: 10, ry: 6, mossy: false },
        { x: midX - 22, y: midY + 8, rx: 8, ry: 4.5, mossy: true },
        { x: midX + 26, y: midY - 6, rx: 11, ry: 6, mossy: false },
        { x: midX + 52, y: midY + 6, rx: 8, ry: 5, mossy: true },
      ];

  return (
    <g data-travel-trail={`${a.key}->${b.key}`} pointerEvents="none" aria-hidden="true">
      {/* Subtle scattered mossy foothill boulders along the feathered biome boundary */}
      {stones.map((stone, idx) => (
        <g key={idx}>
          <ellipse
            cx={stone.x}
            cy={stone.y + 2}
            rx={stone.rx}
            ry={stone.ry}
            fill="#1E172E"
            opacity="0.38"
          />
          <ellipse
            cx={stone.x}
            cy={stone.y}
            rx={stone.rx}
            ry={stone.ry}
            fill={stone.mossy ? "#5D7A4E" : "#6D5B53"}
            stroke="#1E172E"
            strokeWidth="1.5"
          />
          <ellipse
            cx={stone.x - 2}
            cy={stone.y - 1.5}
            rx={stone.rx * 0.52}
            ry={stone.ry * 0.42}
            fill={stone.mossy ? "#8BB06B" : "#9A8476"}
          />
        </g>
      ))}

      {/* Subtle dotted warm-gold traveler trail linking adjacent unlocked regions */}
      <path
        d={trailPath}
        fill="none"
        stroke="#1E172E"
        strokeWidth="6"
        strokeLinecap="round"
        strokeDasharray="1 14"
        opacity="0.72"
      />
      <path
        d={trailPath}
        fill="none"
        stroke="#FFE17D"
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeDasharray="1 14"
        opacity="0.92"
      />
    </g>
  );
}

/** Scenic turquoise rim sea, tiny wave glints, antique brass corners, and compact N/E/S/W Compass Rose. */
function OceanBackdropAndCompass() {
  return (
    <>
      <rect width={OVERMAP_VIEWBOX.width} height={OVERMAP_VIEWBOX.height} fill="url(#anc-ocean-grad)" />

      {/* Sparkling 16-bit ocean wave crests tucked around the tight scenic coastal rim */}
      <g className="anc-ocean-waves" fill="none" stroke="#DCF6F4" strokeLinecap="round" strokeWidth="2.2">
        <path d="M10 92 Q18 87 26 92" opacity="0.65" />
        <path d="M6 276 Q14 271 22 276" opacity="0.58" />
        <path d="M12 456 Q20 451 28 456" opacity="0.62" />
        <path d="M934 94 Q942 89 950 94" opacity="0.62" />
        <path d="M936 272 Q944 267 952 272" opacity="0.58" />
        <path d="M236 11 Q246 7 256 11" opacity="0.54" />
        <path d="M698 12 Q708 8 718 12" opacity="0.54" />
        <path d="M220 529 Q230 525 240 529" opacity="0.54" />
        <path d="M692 528 Q702 524 712 528" opacity="0.54" />
      </g>

      {/* Tiny offshore coastal sea rocks */}
      <g fill="#6E5A4C" stroke="#1E172E" strokeWidth="1.6">
        <ellipse cx="22" cy="176" rx="7" ry="4" />
        <ellipse cx="940" cy="186" rx="7" ry="4" />
        <ellipse cx="44" cy="512" rx="8" ry="4.5" />
      </g>

      {/* Subtle antique brass cartographer corner flourishes */}
      <g fill="none" stroke="#F2B33D" strokeWidth="2.2" opacity="0.86">
        <path d="M10 42 L10 10 L42 10 M15 30 L15 15 L30 15" />
        <path d="M918 10 L950 10 L950 42 M930 15 L945 15 L945 30" />
        <path d="M10 498 L10 530 L42 530 M15 510 L15 525 L30 525" />
      </g>

      {/* Compact N / E / S / W Compass Rose tucked cleanly in the bottom-right sea corner */}
      <g className="anc-overmap-compass-rose" transform="translate(912, 492)" aria-hidden="true">
        <circle cx="0" cy="0" r="24" fill="#17445C" fillOpacity="0.94" stroke="#1E172E" strokeWidth="2.5" />
        <circle cx="0" cy="0" r="20" fill="none" stroke="#F2B33D" strokeWidth="1.6" />
        <polygon points="0,-11 3,-3 11,0 3,3 0,11 -3,3 -11,0 -3,-3" fill="#B58938" stroke="#1E172E" strokeWidth="1" />
        <polygon points="0,-17 3.8,-3 0,-0.5 -3.8,-3" fill="#D94B38" stroke="#1E172E" strokeWidth="1.2" />
        <polygon points="0,17 3.8,3 0,0.5 -3.8,3" fill="#FBF3DE" stroke="#1E172E" strokeWidth="1.2" />
        <polygon points="17,0 3,3.8 0.5,0 3,-3.8" fill="#F2B33D" stroke="#1E172E" strokeWidth="1.2" />
        <polygon points="-17,0 -3,3.8 -0.5,0 -3,-3.8" fill="#FBF3DE" stroke="#1E172E" strokeWidth="1.2" />
        <circle cx="0" cy="0" r="3" fill="#FFE17D" stroke="#1E172E" strokeWidth="1.2" />
        <text x="0" y="-27" textAnchor="middle" className="anc-compass-rose__cardinal anc-compass-rose__cardinal--n">
          N
        </text>
        <text x="0" y="36" textAnchor="middle" className="anc-compass-rose__cardinal">
          S
        </text>
        <text x="31" y="3.5" textAnchor="middle" className="anc-compass-rose__cardinal">
          E
        </text>
        <text x="-31" y="3.5" textAnchor="middle" className="anc-compass-rose__cardinal">
          W
        </text>
      </g>
    </>
  );
}

export interface WorldAtlasViewProps {
  world: WorldMapData;
  inContest: boolean;
  zoomedRegionId: string | null;
  inspectedLockedId: string | null;
  going: TravelSelection | null;
  message: string | null;
  hoveredTerritoryKey?: string | null;
  onHoverTerritory?: (territoryKey: string | null) => void;
  onSelectRegion: (regionId: string) => void;
  onBackToOvermap: () => void;
  onInspectLocked: (regionId: string) => void;
  onChooseTravel: (selection: TravelSelection) => void;
  onConfirmTravel: () => void;
  onCancelTravel: () => void;
}

/**
 * Pure presentation view for the Island Cartographer's Atlas:
 * - Macro View (default): Massive unified N-S-E-W 3x3 fantasy continent (~85% land) with zero interior cut
 *   lines, feathered seamless biome blending for unlocked regions, one sweeping 100% opaque cloud-sea over
 *   locked and uncharted territories, and boxless Tolkien-style cartographic lettering leaving 95%+ of
 *   painted terrain completely unobstructed.
 * - Region Zoom View: Replaces the entire Atlas interior with the chosen region's Daylight Shrine 3x3 map chart.
 */
export function WorldAtlasView({
  world,
  inContest,
  zoomedRegionId,
  inspectedLockedId,
  going,
  message,
  hoveredTerritoryKey = null,
  onHoverTerritory,
  onSelectRegion,
  onBackToOvermap,
  onInspectLocked,
  onChooseTravel,
  onConfirmTravel,
  onCancelTravel,
}: WorldAtlasViewProps) {
  const current = world.regions.find((region) => sameCell(region.cell, world.at.region)) ?? world.regions[0]!;
  const zoomedRegion = zoomedRegionId
    ? (world.regions.find((region) => region.id === zoomedRegionId && region.open) ?? null)
    : null;

  if (zoomedRegion) {
    const zoomedBiome = resolveBiomeId({
      regionId: zoomedRegion.id,
      regionLabel: zoomedRegion.label,
      regionCell: zoomedRegion.cell,
    });
    const zoomedMeta = BIOME_META[zoomedBiome];
    const isZoomedCurrent = zoomedRegion === current;
    const zoomedVisitedCount = zoomedRegion.maps.filter((m) => m.visited).length;
    const zoomedHasBoss = zoomedRegion.maps.some((m) => m.boss);
    const zoomedTravelOptions = zoomedRegion.maps.filter((entry) => entry.travelCost !== null);
    const mapCells = Array.from({ length: WORLD_SIZE.maps ** 2 }, (_, i) => ({
      x: i % WORLD_SIZE.maps,
      y: Math.floor(i / WORLD_SIZE.maps),
    }));

    return (
      <div
        className={`anc-region-view anc-region-view--${zoomedBiome}`}
        data-atlas-view="region"
        data-zoomed-region={zoomedRegion.id}
      >
        <div className="anc-region-view__topbar">
          <button
            type="button"
            className="anc-shrine-back-btn anc-region-view__back"
            data-shrine-back-btn="true"
            aria-label="Back to World Map"
            onClick={onBackToOvermap}
          >
            <span className="anc-shrine-back-btn__arrow" aria-hidden="true">
              ←
            </span>
            <span>Back to World Map</span>
          </button>

          <div className="anc-region-view__identity">
            <h3 className="anc-region-view__title">{zoomedRegion.label}</h3>
            <span className="anc-region-view__biome">
              <TerrainTileSwatch
                biome={zoomedBiome}
                symbol="."
                className="anc-region-view__biome-swatch"
              />
              <span>{zoomedMeta.islandTitle}</span>
            </span>
            {isZoomedCurrent && <Badge tone="energy">You are here</Badge>}
          </div>

          <div className="anc-region-view__stats">
            <Badge tone="success">
              {zoomedVisitedCount}/{zoomedRegion.maps.length} maps
            </Badge>
            {zoomedHasBoss && (
              <span className="anc-overmap-pill anc-overmap-pill--boss">
                <PixelIcon name="crown" scale={1} />
                <span>Boss</span>
              </span>
            )}
          </div>
        </div>

        <div className={`anc-region-grid-stage anc-region-grid-stage--${zoomedBiome}`}>
          <div
            className="anc-region-grid"
            role="group"
            aria-label={`${zoomedRegion.label} has ${zoomedRegion.maps.length} maps. You have been to ${zoomedVisitedCount}.`}
          >
            {mapCells.map((at) => {
              const isHere = isZoomedCurrent && sameCell(at, world.at.map);
              const entry = zoomedRegion.maps.find((m) => sameCell(m.map, at))!;
              const coord = `${at.x + 1}, ${at.y + 1}`;
              const isSelectedTarget = Boolean(
                going && sameCell(going.region, zoomedRegion.cell) && sameCell(going.map, at),
              );

              if (isHere) {
                return (
                  <div
                    key={`${at.x},${at.y}`}
                    className={
                      entry.boss
                        ? "anc-region-tile anc-region-tile--current anc-region-tile--boss"
                        : "anc-region-tile anc-region-tile--current"
                    }
                    data-region-tile="current"
                  >
                    <TerrainTileSwatch
                      biome={zoomedBiome}
                      symbol={entry.boss ? "*" : "."}
                      className="anc-region-tile__bg"
                    />
                    <span className="anc-region-tile__coord anc-region-tile__coord--current">Map {coord}</span>
                    <span className="anc-region-tile__center">
                      <span className="anc-region-tile__traveler-ring" aria-hidden="true">
                        <CompassStarCrest size={42} className="anc-region-tile__compass-star" />
                      </span>
                      <TravelerFallbackSvg className="anc-region-tile__sprite" />
                    </span>
                    <span className="anc-region-tile__footer anc-region-tile__footer--current">
                      <CompassStarCrest size={11} className="anc-region-tile__footer-star" />
                      <span>You are here</span>
                    </span>
                  </div>
                );
              }

              if (entry.visited && !inContest && entry.travelCost !== null) {
                return (
                  <button
                    key={`${at.x},${at.y}`}
                    type="button"
                    className={[
                      "anc-region-tile",
                      "anc-region-tile--travel",
                      entry.boss ? "anc-region-tile--boss" : "",
                      isSelectedTarget ? "anc-region-tile--selected" : "",
                    ]
                      .filter(Boolean)
                      .join(" ")}
                    aria-label={`Go to map ${coord} (${entry.travelCost} energy)`}
                    aria-pressed={isSelectedTarget}
                    data-region-tile="travel"
                    data-shrine-travel-btn="tile"
                    onClick={() =>
                      onChooseTravel({
                        region: zoomedRegion.cell,
                        regionLabel: zoomedRegion.label,
                        map: at,
                        cost: entry.travelCost!,
                      })
                    }
                  >
                    <TerrainTileSwatch
                      biome={zoomedBiome}
                      symbol={entry.boss ? "*" : "."}
                      className="anc-region-tile__bg"
                    />
                    <span className="anc-region-tile__coord anc-region-tile__coord--visited">Map {coord}</span>
                    <span className="anc-region-tile__center">
                      {entry.boss ? (
                        <span className="anc-region-tile__boss-badge">
                          <PixelIcon name="crown" scale={1} />
                          <span>Boss</span>
                        </span>
                      ) : (
                        <span className="anc-region-tile__seen-badge">Visited</span>
                      )}
                    </span>
                    <span className="anc-region-tile__footer anc-region-tile__footer--travel">
                      <span className="anc-sr-only">Travel ({entry.travelCost} energy)</span>
                      <span className="anc-region-tile__travel-word" aria-hidden="true">
                        Travel
                      </span>
                      <span className="anc-shrine-energy-coin anc-shrine-energy-coin--compact" aria-hidden="true">
                        <PixelEnergyIcon size={10} />
                        <span>{entry.travelCost}E</span>
                      </span>
                    </span>
                  </button>
                );
              }

              if (entry.visited) {
                return (
                  <div
                    key={`${at.x},${at.y}`}
                    className={
                      entry.boss
                        ? "anc-region-tile anc-region-tile--visited anc-region-tile--boss"
                        : "anc-region-tile anc-region-tile--visited"
                    }
                    data-region-tile="visited"
                  >
                    <TerrainTileSwatch
                      biome={zoomedBiome}
                      symbol={entry.boss ? "*" : "."}
                      className="anc-region-tile__bg"
                    />
                    <span className="anc-region-tile__coord anc-region-tile__coord--visited">Map {coord}</span>
                    <span className="anc-region-tile__center">
                      {entry.boss ? (
                        <span className="anc-region-tile__boss-badge">
                          <PixelIcon name="crown" scale={1} />
                          <span>Boss</span>
                        </span>
                      ) : (
                        <span className="anc-region-tile__seen-badge">Visited</span>
                      )}
                    </span>
                    <span className="anc-region-tile__footer anc-region-tile__footer--seen">Seen</span>
                  </div>
                );
              }

              return (
                <div
                  key={`${at.x},${at.y}`}
                  className="anc-region-tile anc-region-tile--mist"
                  data-region-tile="unvisited"
                >
                  <span className="anc-region-tile__mist-clouds" aria-hidden="true">
                    <span className="anc-mist-puff anc-mist-puff--a" />
                    <span className="anc-mist-puff anc-mist-puff--b" />
                  </span>
                  <span className="anc-region-tile__coord anc-region-tile__coord--mist">Map {coord}</span>
                  <span className="anc-region-tile__center">
                    <span className="anc-region-tile__q">?</span>
                  </span>
                  <span className="anc-region-tile__footer anc-region-tile__footer--mist">Unexplored</span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="anc-region-view__footer">
          {inContest ? (
            <p className="anc-atlas-tip">Fast travel is paused until your active PvP match or draft ends.</p>
          ) : going ? (
            <p className="anc-travel-confirm">
              <span className="anc-travel-confirm__prompt">
                Travel to map {going.map.x + 1}, {going.map.y + 1} of {going.regionLabel} for {going.cost} energy?
              </span>{" "}
              <span className="anc-travel-confirm__actions">
                <button
                  type="button"
                  className="anc-shrine-confirm-btn anc-shrine-confirm-btn--go"
                  data-shrine-travel-btn="confirm"
                  onClick={onConfirmTravel}
                >
                  <span>Travel</span>
                  <span className="anc-shrine-energy-coin anc-shrine-energy-coin--compact" aria-hidden="true">
                    <PixelEnergyIcon size={10} />
                    <span>{going.cost}E</span>
                  </span>
                </button>{" "}
                <button
                  type="button"
                  className="anc-shrine-confirm-btn anc-shrine-confirm-btn--stay"
                  onClick={onCancelTravel}
                >
                  Stay here
                </button>
              </span>
            </p>
          ) : (
            <p className="anc-atlas-legend">
              {zoomedTravelOptions.length > 0
                ? "Click any visited map tile to fast travel. ? marks unexplored mist."
                : "Walk into neighboring maps to clear the mist and unlock fast travel."}
            </p>
          )}

          {!isZoomedCurrent && zoomedRegion.open && (
            <p className="anc-atlas-tip">
              Walk there through the middle row of maps, or travel to a map you have seen.
            </p>
          )}

          <p role="status" className="anc-world-status">
            {message}
          </p>
        </div>
      </div>
    );
  }

  // Macro View: Massive cohesive N-S-E-W 3x3 fantasy continent with seamless feathered biome blending.
  const territoryEntries = ISLAND_TERRITORIES.map((territory) => {
    const region = world.regions.find((r) => sameCell(r.cell, territory.cell)) ?? null;
    const biome = region
      ? resolveBiomeId({ regionId: region.id, regionLabel: region.label, regionCell: region.cell })
      : null;
    const state: "open" | "locked" | "uncharted" = !region ? "uncharted" : region.open ? "open" : "locked";
    return { territory, region, biome, state };
  });

  const openEntries = territoryEntries.filter(
    (entry): entry is typeof entry & { region: WorldRegionData; biome: BiomeId } =>
      entry.state === "open" && entry.region !== null && entry.biome !== null,
  );
  const hiddenEntries = territoryEntries.filter((entry) => entry.state !== "open");

  // Compute organic terrain bridges & dotted trails between orthogonally adjacent unlocked regions.
  const unlockedPairs: Array<{ a: IslandTerritory; b: IslandTerritory; isHorizontal: boolean }> = [];
  for (const a of openEntries) {
    for (const b of openEntries) {
      const dx = b.territory.cell.x - a.territory.cell.x;
      const dy = b.territory.cell.y - a.territory.cell.y;
      if ((dx === 1 && dy === 0) || (dx === 0 && dy === 1)) {
        unlockedPairs.push({ a: a.territory, b: b.territory, isHorizontal: dx === 1 });
      }
    }
  }

  const inspectedLocked = inspectedLockedId
    ? (world.regions.find((region) => region.id === inspectedLockedId && !region.open) ?? null)
    : null;
  const activeLockedBanner = inspectedLocked ?? (!current.open ? current : null);
  const currentTravelOptions = current.maps.filter((entry) => entry.travelCost !== null);

  return (
    <div className="anc-atlas-macro" data-atlas-view="overmap">
      <div className="anc-overmap-frame">
        <div className="anc-overmap-stage" role="region" aria-label="Island Cartographer's Atlas">
          <svg
            viewBox={`0 0 ${OVERMAP_VIEWBOX.width} ${OVERMAP_VIEWBOX.height}`}
            className="anc-overmap-svg"
            role="img"
            aria-label="Illustrated 3 by 3 fantasy continent map with seamless biomes and shrouded uncharted lands"
          >
            <defs>
              <radialGradient id="anc-ocean-grad" cx="50%" cy="48%" r="64%">
                <stop offset="0%" stopColor="#3DA6BA" />
                <stop offset="56%" stopColor="#2A7E9D" />
                <stop offset="100%" stopColor="#19516D" />
              </radialGradient>

              {/* ONE unified twilight-mist shadowed landmass fill across all hidden areas (zero grid seams!) */}
              <linearGradient id="anc-continent-shroud-grad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#263142" stopOpacity="1" />
                <stop offset="52%" stopColor="#202A3B" stopOpacity="1" />
                <stop offset="100%" stopColor="#1D2636" stopOpacity="1" />
              </linearGradient>

              <linearGradient id="anc-shroud-locked-grad" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#2D2342" stopOpacity="1" />
                <stop offset="55%" stopColor="#231A35" stopOpacity="1" />
                <stop offset="100%" stopColor="#1A1429" stopOpacity="1" />
              </linearGradient>

              {/* Painterly radial-gradient mist palettes (zero hard strokes!) */}
              <radialGradient id="anc-mist-uncharted-deep" cx="50%" cy="54%" r="54%">
                <stop offset="0%" stopColor="#4E5D75" stopOpacity="0.92" />
                <stop offset="55%" stopColor="#354359" stopOpacity="0.62" />
                <stop offset="100%" stopColor="#263142" stopOpacity="0" />
              </radialGradient>
              <radialGradient id="anc-mist-uncharted-mid" cx="46%" cy="44%" r="54%">
                <stop offset="0%" stopColor="#9AA7BA" stopOpacity="0.86" />
                <stop offset="54%" stopColor="#6B7A92" stopOpacity="0.48" />
                <stop offset="100%" stopColor="#364359" stopOpacity="0" />
              </radialGradient>
              <radialGradient id="anc-mist-uncharted-warm" cx="44%" cy="38%" r="52%">
                <stop offset="0%" stopColor="#D7D0BE" stopOpacity="0.82" />
                <stop offset="50%" stopColor="#A9A8A2" stopOpacity="0.42" />
                <stop offset="100%" stopColor="#4E5D75" stopOpacity="0" />
              </radialGradient>

              {/* Moody smoky violet-ember mist for locked territories */}
              <radialGradient id="anc-mist-locked-deep" cx="50%" cy="54%" r="56%">
                <stop offset="0%" stopColor="#3A2C54" stopOpacity="0.95" />
                <stop offset="58%" stopColor="#261C3B" stopOpacity="0.68" />
                <stop offset="100%" stopColor="#1A1429" stopOpacity="0" />
              </radialGradient>
              <radialGradient id="anc-mist-locked-smoke" cx="48%" cy="42%" r="54%">
                <stop offset="0%" stopColor="#58467A" stopOpacity="0.84" />
                <stop offset="54%" stopColor="#3A2D54" stopOpacity="0.46" />
                <stop offset="100%" stopColor="#231A35" stopOpacity="0" />
              </radialGradient>
              <radialGradient id="anc-mist-locked-ember" cx="50%" cy="46%" r="50%">
                <stop offset="0%" stopColor="#8E5869" stopOpacity="0.66" />
                <stop offset="52%" stopColor="#4F3356" stopOpacity="0.34" />
                <stop offset="100%" stopColor="#231A35" stopOpacity="0" />
              </radialGradient>

              {/* Soft Gaussian feather filter for seamless hand-painted biome blending */}
              <filter
                id="anc-biome-feather"
                filterUnits="userSpaceOnUse"
                x="-120"
                y="-120"
                width={OVERMAP_VIEWBOX.width + 240}
                height={OVERMAP_VIEWBOX.height + 240}
              >
                <feGaussianBlur stdDeviation="14" />
              </filter>

              {/* Painterly soft mist blur filter applied in root SVG coordinates (zero rectangular clip edges) */}
              <filter
                id="anc-mist-soft"
                filterUnits="userSpaceOnUse"
                x="-120"
                y="-120"
                width={OVERMAP_VIEWBOX.width + 240}
                height={OVERMAP_VIEWBOX.height + 240}
              >
                <feGaussianBlur stdDeviation="10" />
              </filter>

              {/* Soft warm dark-ink drop shadow behind boxless Tolkien cartographic map lettering */}
              <filter id="anc-lotr-text-shadow" x="-30%" y="-40%" width="160%" height="180%">
                <feDropShadow dx="0" dy="1.4" stdDeviation="1.6" floodColor="#140B04" floodOpacity="0.82" />
              </filter>

              {/* ONE continuous unified continent outer silhouette clipPath */}
              <clipPath id="anc-continent-clip">
                <path d={ISLAND_OUTER_PATH} />
              </clipPath>

              {/* Individual territory clipPaths (Pass 1 solid base) & feathered masks (Pass 2 seamless blend) */}
              {openEntries.map(({ territory }) => (
                <clipPath key={`clip-${territory.key}`} id={`anc-territory-clip-${territory.cell.x}-${territory.cell.y}`}>
                  <path d={territory.path} />
                </clipPath>
              ))}
              {openEntries.map(({ territory }) => (
                <mask
                  key={`mask-${territory.key}`}
                  id={`anc-biome-mask-${territory.cell.x}-${territory.cell.y}`}
                  maskUnits="userSpaceOnUse"
                  x="0"
                  y="0"
                  width={OVERMAP_VIEWBOX.width}
                  height={OVERMAP_VIEWBOX.height}
                >
                  <path
                    d={territory.path}
                    fill="#FFFFFF"
                    stroke="#FFFFFF"
                    strokeWidth="24"
                    strokeLinejoin="round"
                    filter="url(#anc-biome-feather)"
                  />
                </mask>
              ))}
            </defs>

            {/* Layer 1: Scenic turquoise rim sea, wave crests, brass corners, and compact N/E/S/W Compass Rose */}
            <OceanBackdropAndCompass />

            {/* Layer 2: Unified continent outer coastline surf & cliff drop-shadow (outer ocean rim ONLY!) */}
            <g className="anc-island-coast-aura" aria-hidden="true">
              <path
                d={ISLAND_OUTER_PATH}
                fill="none"
                stroke="#57C6D6"
                strokeWidth="22"
                strokeLinejoin="round"
                opacity="0.52"
              />
              <path
                d={ISLAND_OUTER_PATH}
                fill="none"
                stroke="#E6FCF9"
                strokeWidth="8.5"
                strokeLinejoin="round"
                strokeDasharray="16 7"
                className="anc-island-seafoam"
              />
              <path d={ISLAND_OUTER_PATH} transform="translate(0, 6)" fill="#143243" opacity="0.65" />
            </g>

            {/* Layer 3: ONE Continuous Cohesive Continent clipped to the single outer shoreline */}
            <g clipPath="url(#anc-continent-clip)">
              {/* 3A. Seamless 100% opaque shadowed landmass base covering the entire continent (zero grid lines!) */}
              <path d={ISLAND_OUTER_PATH} fill="url(#anc-continent-shroud-grad)" opacity="1" />

              {/* Subtle abstract topographic hill contour sweeps across the shadowed continent */}
              <g fill="none" stroke="#3E4960" strokeOpacity="0.28" strokeWidth="2" pointerEvents="none">
                <path d="M84 150 Q260 88 470 132 T870 124" />
                <path d="M74 398 Q290 356 502 414 T862 406" />
                <path d="M126 472 Q350 424 584 466 T826 458" />
              </g>

              {/* 3B. Pass 1: Solid edge-to-edge painted terrain base for unlocked regions (prevents dark seam dip) */}
              {openEntries.map(({ territory, biome }) => {
                const terrainSrc = regionTerrainImageSrc(biome);
                const fallbackFill =
                  biome === "region-1" ? "#4F8F4F" : biome === "region-2" ? "#5A322C" : "#3E2656";
                return (
                  <g
                    key={`base-${territory.key}`}
                    clipPath={`url(#anc-territory-clip-${territory.cell.x}-${territory.cell.y})`}
                    pointerEvents="none"
                  >
                    <rect
                      x={territory.bounds.x - 4}
                      y={territory.bounds.y - 4}
                      width={territory.bounds.width + 8}
                      height={territory.bounds.height + 8}
                      fill={fallbackFill}
                    />
                    <image
                      href={terrainSrc}
                      x={territory.bounds.x - 16}
                      y={territory.bounds.y - 16}
                      width={territory.bounds.width + 32}
                      height={territory.bounds.height + 32}
                      preserveAspectRatio="xMidYMid slice"
                      className="anc-overmap-terrain-img"
                    />
                  </g>
                );
              })}

              {/* 3C. Pass 2: Feathered organic biome blending across neighboring unlocked territories (ZERO cut lines!) */}
              {openEntries.map(({ territory, biome }) => {
                const terrainSrc = regionTerrainImageSrc(biome);
                return (
                  <g
                    key={`blend-${territory.key}`}
                    mask={`url(#anc-biome-mask-${territory.cell.x}-${territory.cell.y})`}
                    pointerEvents="none"
                  >
                    <image
                      href={terrainSrc}
                      x={territory.bounds.x - 24}
                      y={territory.bounds.y - 24}
                      width={territory.bounds.width + 48}
                      height={territory.bounds.height + 48}
                      preserveAspectRatio="xMidYMid slice"
                      className="anc-overmap-terrain-img"
                    />
                  </g>
                );
              })}

              {/* 3D. Subtle hand-painted foothill boulder bridges & dotted trails between adjacent unlocked biomes */}
              {unlockedPairs.map(({ a, b, isHorizontal }) => (
                <UnlockedTerrainBridge key={`${a.key}->${b.key}`} a={a} b={b} isHorizontal={isHorizontal} />
              ))}

              {/* 3E. 100% opaque shadowed landmass silhouette + soft feathered twilight mist veil over hidden borders */}
              {hiddenEntries.map(({ territory, state }) => (
                <g key={`shroud-${territory.key}`} pointerEvents="none">
                  <path
                    d={territory.path}
                    fill={state === "locked" ? "url(#anc-shroud-locked-grad)" : "url(#anc-continent-shroud-grad)"}
                    opacity="1"
                  />
                  <path
                    d={territory.path}
                    fill="none"
                    stroke={state === "locked" ? "#261C3B" : "#263142"}
                    strokeWidth="22"
                    strokeLinejoin="round"
                    filter="url(#anc-biome-feather)"
                    opacity="0.92"
                  />
                </g>
              ))}

              {/* 3F-a. Delicate crisp antique cartographer etched contours & crosshairs over hidden territories */}
              <g pointerEvents="none">
                {hiddenEntries.map(({ territory, state }) => (
                  <CartographerEtchCluster
                    key={`etch-${territory.key}`}
                    territory={territory}
                    isLocked={state === "locked"}
                  />
                ))}
              </g>

              {/* 3F-b. Painterly, softly feathered radial-gradient mist banks in root coordinates (zero filter-box seams) */}
              <g className="anc-cloud-sea" filter="url(#anc-mist-soft)" pointerEvents="none">
                {hiddenEntries.map(({ territory, state }) => (
                  <OrganicCloudSeaCluster
                    key={`clouds-${territory.key}`}
                    territory={territory}
                    variant={state === "locked" ? "locked" : "uncharted"}
                  />
                ))}
              </g>

              {/* 3G. Clean invisible interactive hit-areas for all 9 territories (hover warmth, click zoom, exact state attrs) */}
              <g className="anc-island-territories">
                {territoryEntries.map(({ territory, region, state }) => {
                  const isHovered = hoveredTerritoryKey === territory.key;

                  if (state === "open" && region) {
                    const isCurrent = region === current;
                    return (
                      <g
                        key={territory.key}
                        className={[
                          "anc-territory",
                          "anc-territory--open",
                          isCurrent ? "anc-territory--current" : "",
                          isHovered ? "anc-territory--hovered" : "",
                        ]
                          .filter(Boolean)
                          .join(" ")}
                        data-territory-cell={territory.key}
                        data-region-state="open"
                        data-region-id={region.id}
                        onClick={() => onSelectRegion(region.id)}
                        onMouseEnter={() => onHoverTerritory?.(territory.key)}
                        onMouseLeave={() => onHoverTerritory?.(null)}
                      >
                        <path d={territory.path} className="anc-territory__hit" />
                      </g>
                    );
                  }

                  if (state === "locked" && region) {
                    return (
                      <g
                        key={territory.key}
                        className={
                          isHovered
                            ? "anc-territory anc-territory--locked anc-territory--hovered"
                            : "anc-territory anc-territory--locked"
                        }
                        data-territory-cell={territory.key}
                        data-region-state="locked"
                        data-region-id={region.id}
                        onClick={() => onInspectLocked(region.id)}
                        onMouseEnter={() => onHoverTerritory?.(territory.key)}
                        onMouseLeave={() => onHoverTerritory?.(null)}
                      >
                        <path d={territory.path} className="anc-territory__hit" />
                      </g>
                    );
                  }

                  return (
                    <g
                      key={territory.key}
                      className={
                        isHovered
                          ? "anc-territory anc-territory--uncharted anc-territory--hovered"
                          : "anc-territory anc-territory--uncharted"
                      }
                      data-territory-cell={territory.key}
                      data-region-state="uncharted"
                      onMouseEnter={() => onHoverTerritory?.(territory.key)}
                      onMouseLeave={() => onHoverTerritory?.(null)}
                    >
                      <path d={territory.path} className="anc-territory__hit" />
                    </g>
                  );
                })}
              </g>
            </g>

            {/* Crisp outer dark-ink coastline rim wrapping ONLY the outer ocean shore (zero interior cut lines!) */}
            <path
              d={ISLAND_OUTER_PATH}
              fill="none"
              stroke="#1E172E"
              strokeWidth="3.2"
              strokeLinejoin="round"
              pointerEvents="none"
            />

            {/* Layer 4 (SVG): Boxless Tolkien-style cartographic lettering drawn directly over terrain (zero boxes!) */}
            <g className="anc-overmap-lotr-labels" pointerEvents="none">
              {territoryEntries.map(({ territory, region, biome, state }) => {
                const isHovered = hoveredTerritoryKey === territory.key;

                if (state === "open" && region && biome) {
                  const visitedCount = region.maps.filter((m) => m.visited).length;
                  const hasBoss = region.maps.some((m) => m.boss);
                  const isCurrent = region === current;
                  const { x: cx, y: pinY } = territory.pin;

                  return (
                    <g
                      key={`lotr-${region.id}`}
                      className={[
                        "anc-lotr-label",
                        "anc-lotr-label--open",
                        `anc-lotr-label--${biome}`,
                        isCurrent ? "anc-lotr-label--current" : "",
                        isHovered ? "anc-lotr-label--hovered" : "",
                      ]
                        .filter(Boolean)
                        .join(" ")}
                      data-lotr-label="true"
                      data-lotr-state="open"
                      data-lotr-region={region.id}
                      data-lotr-cell={territory.key}
                      filter="url(#anc-lotr-text-shadow)"
                    >
                      {isCurrent && (
                        <g className="anc-lotr-here-group">
                          <polygon
                            className="anc-lotr-compass-diamond"
                            points={`${cx},${pinY - 29} ${cx + 2.2},${pinY - 25.2} ${cx + 6},${pinY - 23} ${cx + 2.2},${pinY - 20.8} ${cx},${pinY - 17} ${cx - 2.2},${pinY - 20.8} ${cx - 6},${pinY - 23} ${cx - 2.2},${pinY - 25.2}`}
                          />
                          <text
                            className="anc-lotr-here"
                            x={cx}
                            y={pinY - 11.5}
                            textAnchor="middle"
                          >
                            You are here
                          </text>
                        </g>
                      )}
                      <text
                        className="anc-lotr-name anc-lotr-name--open"
                        x={cx}
                        y={pinY + 2}
                        textAnchor="middle"
                      >
                        {region.label}
                      </text>
                      <g className="anc-lotr-meta-row">
                        <text
                          className="anc-lotr-count"
                          x={hasBoss ? cx - 8 : cx}
                          y={pinY + 14.5}
                          textAnchor="middle"
                        >
                          {visitedCount}/{region.maps.length}
                        </text>
                        {hasBoss && (
                          <g
                            className="anc-lotr-boss-crown"
                            transform={`translate(${cx + 10}, ${pinY + 6}) scale(0.86)`}
                          >
                            <path
                              d="M1 9 L1 3 L4 6 L6 2 L8 6 L11 3 L11 9 Z"
                              fill="#FFD84D"
                              stroke="#180F08"
                              strokeWidth="1.9"
                              strokeLinejoin="round"
                              paintOrder="stroke"
                            />
                            <path d="M2.4 8.4 H9.6" stroke="#B5402F" strokeWidth="1.6" strokeLinecap="round" />
                          </g>
                        )}
                      </g>
                    </g>
                  );
                }

                if (state === "locked" && region) {
                  const isInspected = inspectedLocked?.id === region.id;
                  const { x: cx, y: cy } = territory.center;

                  return (
                    <g
                      key={`lotr-${region.id}`}
                      className={[
                        "anc-lotr-label",
                        "anc-lotr-label--locked",
                        isInspected ? "anc-lotr-label--inspected" : "",
                        isHovered ? "anc-lotr-label--hovered" : "",
                      ]
                        .filter(Boolean)
                        .join(" ")}
                      data-lotr-label="true"
                      data-lotr-state="locked"
                      data-lotr-region={region.id}
                      data-lotr-cell={territory.key}
                      filter="url(#anc-lotr-text-shadow)"
                    >
                      <g
                        className="anc-map-pin-locked__medallion anc-lotr-lock-crest"
                        transform={`translate(${cx - 6.5}, ${cy - 20}) scale(1.08)`}
                      >
                        <path
                          d="M4 1h4v1H4zM3 2h2v2H3zM7 2h2v2H7zM2 4h8v1H2zM1 5h10v1H1zM1 6h4v2H1zM7 6h4v2H7zM1 8h10v2H1zM2 10h8v1H2z"
                          fill="#F2C25B"
                          stroke="#180F08"
                          strokeWidth="1.6"
                          strokeLinejoin="round"
                          paintOrder="stroke"
                        />
                      </g>
                      <text
                        className="anc-lotr-name anc-lotr-name--locked"
                        x={cx}
                        y={cy + 7}
                        textAnchor="middle"
                      >
                        {region.label}
                      </text>
                    </g>
                  );
                }

                return (
                  <g
                    key={`lotr-uncharted-${territory.key}`}
                    className={
                      isHovered
                        ? "anc-lotr-label anc-lotr-label--uncharted anc-lotr-label--hovered"
                        : "anc-lotr-label anc-lotr-label--uncharted"
                    }
                    data-lotr-label="true"
                    data-lotr-state="uncharted"
                    data-lotr-cell={territory.key}
                  >
                    <text
                      className="anc-lotr-name anc-lotr-name--uncharted"
                      x={territory.center.x}
                      y={territory.center.y + 4}
                      textAnchor="middle"
                    >
                      Uncharted
                    </text>
                  </g>
                );
              })}
            </g>
          </svg>

          {/* Compact top-left Cartographer's Atlas watermark */}
          <div className="anc-overmap-hud" aria-hidden="true">
            <span className="anc-overmap-hud__caption">Island Cartographer&apos;s Atlas</span>
          </div>

          {/* Layer 5 (Interactive): Boxless, transparent accessible hit-targets synced with SVG Tolkien labels */}
          {territoryEntries.map(({ territory, region, biome, state }) => {
            if (state === "open" && region && biome) {
              const visitedCount = region.maps.filter((m) => m.visited).length;
              const hasBoss = region.maps.some((m) => m.boss);
              const isCurrent = region === current;
              const meta = BIOME_META[biome];

              return (
                <button
                  key={region.id}
                  type="button"
                  className={[
                    "anc-map-pin",
                    "anc-map-pin--lotr",
                    `anc-map-pin--${biome}`,
                    isCurrent ? "anc-map-pin--current" : "",
                  ]
                    .filter(Boolean)
                    .join(" ")}
                  style={{ left: `${territory.pinPct.left}%`, top: `${territory.pinPct.top}%` }}
                  aria-label={`${region.label} (${territory.compassLabel}, ${meta.islandTitle}, ${visitedCount} of ${region.maps.length} maps visited${isCurrent ? ", You are here" : ""})`}
                  data-region-beacon={region.id}
                  data-region-cell={territory.key}
                  onClick={() => onSelectRegion(region.id)}
                  onMouseEnter={() => onHoverTerritory?.(territory.key)}
                  onMouseLeave={() => onHoverTerritory?.(null)}
                  onFocus={() => onHoverTerritory?.(territory.key)}
                  onBlur={() => onHoverTerritory?.(null)}
                >
                  <span className="anc-sr-only">
                    {region.label} {visitedCount}/{region.maps.length}
                    {hasBoss ? " Boss" : ""}
                  </span>
                </button>
              );
            }

            if (state === "locked" && region) {
              const gateSummary = formatLockedGateRequirement(region.gate);
              const isInspected = inspectedLocked?.id === region.id;

              return (
                <button
                  key={region.id}
                  type="button"
                  className={
                    isInspected
                      ? "anc-map-pin-locked anc-map-pin-locked--lotr anc-map-pin-locked--inspected"
                      : "anc-map-pin-locked anc-map-pin-locked--lotr"
                  }
                  style={{ left: `${territory.centerPct.left}%`, top: `${territory.centerPct.top}%` }}
                  aria-label={`${region.label} (${territory.compassLabel}, Locked). ${gateSummary}`}
                  aria-expanded={isInspected}
                  data-region-beacon={region.id}
                  data-locked-region={region.id}
                  data-region-cell={territory.key}
                  onClick={() => onInspectLocked(region.id)}
                  onMouseEnter={() => onHoverTerritory?.(territory.key)}
                  onMouseLeave={() => onHoverTerritory?.(null)}
                  onFocus={() => onHoverTerritory?.(territory.key)}
                  onBlur={() => onHoverTerritory?.(null)}
                >
                  <span className="anc-sr-only">{region.label}</span>
                  <span className="anc-overmap-beacon__tooltip" role="tooltip">
                    {gateSummary}
                  </span>
                </button>
              );
            }

            return (
              <div
                key={territory.key}
                className="anc-overmap-uncharted-hotspot"
                style={{ left: `${territory.centerPct.left}%`, top: `${territory.centerPct.top}%` }}
                tabIndex={0}
                role="note"
                aria-label={`Uncharted (${territory.compassLabel})`}
                data-uncharted-cell={territory.key}
                onMouseEnter={() => onHoverTerritory?.(territory.key)}
                onMouseLeave={() => onHoverTerritory?.(null)}
                onFocus={() => onHoverTerritory?.(territory.key)}
                onBlur={() => onHoverTerritory?.(null)}
              />
            );
          })}
        </div>
      </div>

      {activeLockedBanner && (
        <div
          className="anc-overmap-gate-banner"
          role="region"
          aria-label={`${activeLockedBanner.label} unlock requirement`}
        >
          <div className="anc-overmap-gate-banner__lead">
            <span className="anc-overmap-gate-banner__crest" aria-hidden="true">
              <PixelLockIcon size={16} />
            </span>
            <div className="anc-overmap-gate-banner__copy">
              <p className="anc-overmap-gate-banner__title">
                <strong>{activeLockedBanner.label}</strong>{" "}
                <Badge tone="locked">{formatLockedGateRequirement(activeLockedBanner.gate)}</Badge>
              </p>
              {activeLockedBanner.closedUntil !== null && (
                <p className="anc-overmap-gate-banner__detail">
                  Closed to you until {when.format(activeLockedBanner.closedUntil)}, because you removed a task while you were here.
                </p>
              )}
              {activeLockedBanner.gate && (
                <p className="anc-overmap-gate-banner__detail">
                  {activeLockedBanner.closedUntil === null ? "Opens" : "After that it opens"} at total level {activeLockedBanner.gate.level}
                  {activeLockedBanner.gate.bossBeaten ? "." : ", after you beat the boss that guards it."}
                </p>
              )}
            </div>
          </div>
          {inspectedLocked && (
            <button
              type="button"
              className="anc-shrine-gate-hide"
              onClick={() => onInspectLocked(activeLockedBanner.id)}
            >
              Hide
            </button>
          )}
        </div>
      )}

      <div className="anc-overmap-footer">
        <p className="anc-overmap-footer__hint">
          Select an open region on the island to zoom into its 3x3 map chart.
        </p>

        <p role="status" className="anc-world-status">
          {message}
        </p>

        {inContest ? null : going ? (
          <p className="anc-travel-confirm">
            <span className="anc-travel-confirm__prompt">
              Travel to map {going.map.x + 1}, {going.map.y + 1} of {going.regionLabel} for {going.cost} energy?
            </span>{" "}
            <span className="anc-travel-confirm__actions">
              <button
                type="button"
                className="anc-shrine-confirm-btn anc-shrine-confirm-btn--go"
                data-shrine-travel-btn="confirm"
                onClick={onConfirmTravel}
              >
                <span>Travel</span>
                <span className="anc-shrine-energy-coin anc-shrine-energy-coin--compact" aria-hidden="true">
                  <PixelEnergyIcon size={10} />
                  <span>{going.cost}E</span>
                </span>
              </button>{" "}
              <button
                type="button"
                className="anc-shrine-confirm-btn anc-shrine-confirm-btn--stay"
                onClick={onCancelTravel}
              >
                Stay here
              </button>
            </span>
          </p>
        ) : (
          currentTravelOptions.length > 0 && (
            <div className="anc-overmap-quicktravel" data-shrine-quicktravel="true">
              <span className="anc-overmap-quicktravel__label">
                <CompassStarCrest size={12} className="anc-overmap-quicktravel__star" />
                <span>Quick travel ({current.label}):</span>
              </span>
              <div className="anc-travel-routes">
                {currentTravelOptions.map(({ map, travelCost, boss }) => (
                  <span key={`${map.x},${map.y}`}>
                    <button
                      type="button"
                      className={
                        boss
                          ? "anc-shrine-travel-btn anc-shrine-travel-btn--boss"
                          : "anc-shrine-travel-btn"
                      }
                      data-shrine-travel-btn="quick"
                      aria-label={`Go to map ${map.x + 1}, ${map.y + 1} (${travelCost} energy)`}
                      onClick={() =>
                        onChooseTravel({
                          region: current.cell,
                          regionLabel: current.label,
                          map,
                          cost: travelCost!,
                        })
                      }
                    >
                      <span className="anc-sr-only">
                        Go to map {map.x + 1}, {map.y + 1} ({travelCost} energy)
                      </span>
                      <span className="anc-shrine-travel-btn__crest" aria-hidden="true">
                        <PixelIcon name={boss ? "crown" : "world"} scale={1} />
                      </span>
                      <span className="anc-shrine-travel-btn__label" aria-hidden="true">
                        Map {map.x + 1}, {map.y + 1}
                      </span>
                      <span className="anc-shrine-energy-coin" aria-hidden="true">
                        <PixelEnergyIcon size={10} />
                        <span>{travelCost}E</span>
                      </span>
                    </button>
                  </span>
                ))}
              </div>
            </div>
          )
        )}
      </div>
    </div>
  );
}

export interface WorldMapCardProps {
  /** Renders without the outer Card chrome when mounted inside the floating in-world Island Atlas overlay. */
  embedded?: boolean;
  /** Optional callback invoked after a fast-travel mutation completes cleanly. */
  onTraveled?: () => void;
  /** Optional controlled zoomed region id (null shows the painted Island Overmap macro view). */
  zoomedRegionId?: string | null;
  /** Optional callback invoked when the player zooms into a region or steps back to the Island Overmap. */
  onZoomRegionChange?: (regionId: string | null) => void;
  /** Optional initial zoomed region id when uncontrolled. */
  initialZoomedRegionId?: string | null;
}

/** Cohesive N-S-E-W 3x3 Fantasy Continent Overmap with feathered biome blending, opaque cloud-sea, and region zoom (#95, #294). */
export function WorldMapCard({
  embedded = false,
  onTraveled,
  zoomedRegionId,
  onZoomRegionChange,
  initialZoomedRegionId = null,
}: WorldMapCardProps = {}) {
  const world = useQuery(api.walk.worldMap);
  // In a draft or a match the map card says why nobody can walk, and no travel is offered here either.
  const inContest = Boolean(useQuery(api.walk.here)?.contest);
  const travel = useMutation(api.walk.travel);
  const { message, run } = useAction();

  const isControlled = zoomedRegionId !== undefined;
  const [internalZoomedId, setInternalZoomedId] = useState<string | null>(initialZoomedRegionId);
  const activeZoomedId = isControlled ? zoomedRegionId : internalZoomedId;

  const [inspectedLockedId, setInspectedLockedId] = useState<string | null>(null);
  const [going, setGoing] = useState<TravelSelection | null>(null);
  const [hoveredTerritoryKey, setHoveredTerritoryKey] = useState<string | null>(null);

  useEffect(() => {
    setGoing(null);
    setHoveredTerritoryKey(null);
  }, [activeZoomedId]);

  const setZoomed = useCallback(
    (nextId: string | null) => {
      if (!isControlled) setInternalZoomedId(nextId);
      onZoomRegionChange?.(nextId);
    },
    [isControlled, onZoomRegionChange],
  );

  // When mounted standalone (uncontrolled), Backspace and Escape step back from Region View to the Overmap.
  useEffect(() => {
    if (isControlled || !activeZoomedId) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target as { tagName?: string; isContentEditable?: boolean } | null;
      const tag = (target?.tagName ?? "").toUpperCase();
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || target?.isContentEditable) return;
      if (event.key === "Escape" || event.key === "Backspace") {
        event.preventDefault();
        setZoomed(null);
        setGoing(null);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isControlled, activeZoomedId, setZoomed]);

  if (!world) {
    const loading = (
      <p className="anc-world-loading">
        <PixelIcon name="world" scale={2} />
        <span>Loading…</span>
      </p>
    );
    return embedded ? loading : <Card title="The world">{loading}</Card>;
  }

  const content = (
    <WorldAtlasView
      world={world}
      inContest={inContest}
      zoomedRegionId={activeZoomedId}
      inspectedLockedId={inspectedLockedId}
      going={going}
      message={message}
      hoveredTerritoryKey={hoveredTerritoryKey}
      onHoverTerritory={setHoveredTerritoryKey}
      onSelectRegion={(regionId) => {
        setInspectedLockedId(null);
        setGoing(null);
        setHoveredTerritoryKey(null);
        setZoomed(regionId);
      }}
      onBackToOvermap={() => {
        setGoing(null);
        setHoveredTerritoryKey(null);
        setZoomed(null);
      }}
      onInspectLocked={(regionId) => {
        setGoing(null);
        setInspectedLockedId((prev) => (prev === regionId ? null : regionId));
      }}
      onChooseTravel={(selection) => {
        setGoing(selection);
      }}
      onConfirmTravel={() => {
        if (!going) return;
        const { region, map } = going;
        setGoing(null);
        void run(async () => {
          await travel({ region, map });
          onTraveled?.();
        });
      }}
      onCancelTravel={() => {
        setGoing(null);
      }}
    />
  );

  return embedded ? content : <Card title="The world">{content}</Card>;
}
