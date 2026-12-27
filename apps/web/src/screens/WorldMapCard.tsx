import { useMutation, useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { useCallback, useEffect, useState } from "react";
import { api } from "../../../../convex/_generated/api";
import { WORLD_SIZE, type Cell } from "../../../../packages/contracts/src/index.ts";
import { sameCell } from "../../../../packages/game-rules/src/worldMap.ts";
import { Badge, Button, Card, PixelIcon } from "../ui-kit";
import { useAction } from "./useAction";
import { BIOME_META, PLAYER_SPRITE_SRC, resolveBiomeId, tileImageSrc, type BiomeId } from "./worldScreenStyles";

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
  centerPct: { left: number; top: number };
  driftVariant: "a" | "b" | "c";
}

type Pt = readonly [number, number];

// 4x4 grid of organic junction nodes spanning the 960x540 sea-and-island stage.
// Every territory shares exact boundary nodes with its neighbors so all 9 regions interlock seamlessly
// into one unified fantasy island at equal regional scale.
const GRID_NODES: readonly (readonly Pt[])[] = [
  [
    [152, 74],
    [362, 56],
    [598, 58],
    [804, 78],
  ],
  [
    [126, 200],
    [366, 198],
    [596, 200],
    [832, 202],
  ],
  [
    [132, 344],
    [358, 344],
    [604, 340],
    [828, 342],
  ],
  [
    [164, 466],
    [366, 482],
    [596, 480],
    [796, 462],
  ],
];

// Sculpted interior waypoints along each horizontal edge (4 rows x 3 columns, West -> East).
const HORIZ_MIDS: readonly (readonly (readonly Pt[])[])[] = [
  // Row 0: Northern outer fantasy coastline
  [
    [
      [184, 58],
      [224, 68],
      [268, 50],
      [316, 64],
    ],
    [
      [406, 44],
      [454, 58],
      [502, 42],
      [552, 56],
    ],
    [
      [644, 48],
      [692, 66],
      [736, 54],
      [774, 66],
    ],
  ],
  // Row 1: Organic northern interior ridge border (separating row 0 from row 1)
  [
    [
      [174, 192],
      [224, 206],
      [276, 194],
      [324, 204],
    ],
    [
      [412, 190],
      [464, 204],
      [514, 192],
      [558, 204],
    ],
    [
      [644, 192],
      [694, 206],
      [744, 194],
      [790, 206],
    ],
  ],
  // Row 2: Organic southern interior valley border (separating row 1 from row 2)
  [
    [
      [180, 336],
      [230, 350],
      [278, 338],
      [320, 348],
    ],
    [
      [408, 352],
      [460, 338],
      [512, 350],
      [560, 336],
    ],
    [
      [652, 348],
      [702, 334],
      [750, 346],
      [792, 338],
    ],
  ],
  // Row 3: Southern outer fantasy coastline
  [
    [
      [202, 482],
      [248, 470],
      [292, 488],
      [332, 476],
    ],
    [
      [414, 494],
      [462, 478],
      [512, 494],
      [558, 482],
    ],
    [
      [642, 488],
      [688, 472],
      [734, 484],
      [768, 472],
    ],
  ],
];

// Sculpted interior waypoints along each vertical edge (4 columns x 3 rows, North -> South).
const VERT_MIDS: readonly (readonly (readonly Pt[])[])[] = [
  // Col 0: Western outer fantasy coastline
  [
    [
      [130, 98],
      [142, 126],
      [118, 154],
      [134, 178],
    ],
    [
      [108, 232],
      [128, 262],
      [106, 294],
      [124, 320],
    ],
    [
      [118, 374],
      [142, 402],
      [130, 432],
      [148, 452],
    ],
  ],
  // Col 1: Organic western interior mountain/coast border
  [
    [
      [356, 92],
      [372, 126],
      [358, 162],
    ],
    [
      [374, 234],
      [356, 270],
      [370, 308],
    ],
    [
      [352, 378],
      [368, 414],
      [356, 448],
    ],
  ],
  // Col 2: Organic eastern interior border
  [
    [
      [604, 92],
      [590, 128],
      [604, 164],
    ],
    [
      [588, 236],
      [606, 272],
      [592, 308],
    ],
    [
      [610, 376],
      [592, 412],
      [604, 446],
    ],
  ],
  // Col 3: Eastern outer fantasy coastline
  [
    [
      [826, 104],
      [814, 132],
      [838, 158],
      [822, 182],
    ],
    [
      [850, 234],
      [830, 266],
      [848, 296],
      [832, 322],
    ],
    [
      [842, 374],
      [818, 402],
      [830, 430],
      [812, 450],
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
  const variants: readonly ("a" | "b" | "c")[] = ["a", "b", "c"];

  return {
    key: `${x},${y}`,
    cell: { x, y },
    compassLabel: COMPASS_LABELS[y]![x]!,
    path: pointsToSvgPath(poly),
    bounds: { x: minX, y: minY, width: maxX - minX, height: maxY - minY },
    center: { x: cx, y: cy },
    centerPct: {
      left: Number(((cx / OVERMAP_VIEWBOX.width) * 100).toFixed(2)),
      top: Number(((cy / OVERMAP_VIEWBOX.height) * 100).toFixed(2)),
    },
    driftVariant: variants[(x + y * 2) % variants.length]!,
  };
}

/** All 9 equally-scaled interlocking island territories in exact N-S-E-W 3x3 compass order. */
export const ISLAND_TERRITORIES: readonly IslandTerritory[] = Array.from(
  { length: WORLD_SIZE.regions ** 2 },
  (_, index) => buildTerritory(index % WORLD_SIZE.regions, Math.floor(index / WORLD_SIZE.regions)),
);

/** Unified outer coastline path wrapping all 9 interlocking territories as one fantasy island. */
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

/**
 * 100% opaque layered 16-bit cloud bank rendered in SVG directly above shrouded locked or uncharted
 * territories so zero underlying terrain ever peeks through.
 */
function OpaqueSvgCloudBank({
  cx,
  cy,
  variant,
  driftVariant,
}: {
  cx: number;
  cy: number;
  variant: "locked" | "uncharted";
  driftVariant: "a" | "b" | "c";
}) {
  const palette =
    variant === "locked"
      ? {
          outline: "#161124",
          shadow: "#271F3C",
          mid: "#3E3258",
          top: "#5B4C78",
          rim: "#7A699C",
        }
      : {
          outline: "#222938",
          shadow: "#98A3B5",
          mid: "#D5DAE2",
          top: "#F3EEE1",
          rim: "#FFFDF6",
        };

  return (
    <g transform={`translate(${cx}, ${cy})`} opacity="1">
      <g className={`anc-svg-cloud-drift anc-svg-cloud-drift--${driftVariant}`} opacity="1">
        {/* Back-left opaque cloud shelf */}
        <g opacity="1">
          <rect
            x="-82"
            y="-32"
            width="88"
            height="40"
            rx="14"
            fill={palette.shadow}
            stroke={palette.outline}
            strokeWidth="2.5"
          />
          <rect x="-76" y="-36" width="70" height="28" rx="11" fill={palette.mid} />
          <rect x="-66" y="-33" width="44" height="10" rx="5" fill={palette.top} />
        </g>

        {/* Back-right opaque cloud shelf */}
        <g opacity="1">
          <rect
            x="-4"
            y="-26"
            width="88"
            height="42"
            rx="14"
            fill={palette.shadow}
            stroke={palette.outline}
            strokeWidth="2.5"
          />
          <rect x="4" y="-32" width="72" height="30" rx="11" fill={palette.mid} />
          <rect x="14" y="-29" width="46" height="10" rx="5" fill={palette.top} />
        </g>

        {/* Central foreground opaque 16-bit cloud dome */}
        <g opacity="1">
          <rect
            x="-62"
            y="-16"
            width="124"
            height="46"
            rx="16"
            fill={palette.shadow}
            stroke={palette.outline}
            strokeWidth="2.5"
          />
          <rect x="-54" y="-22" width="108" height="36" rx="13" fill={palette.mid} />
          <rect
            x="-38"
            y="-34"
            width="76"
            height="30"
            rx="12"
            fill={palette.top}
            stroke={palette.outline}
            strokeWidth="2"
          />
          <rect x="-28" y="-30" width="52" height="10" rx="5" fill={palette.rim} />
          <rect x="-46" y="-12" width="92" height="14" rx="6" fill={palette.top} />
        </g>
      </g>
    </g>
  );
}

/** Decorative 16-bit turquoise sea waves, tiny offshore sea rocks, antique brass filigree, and N/E/S/W Compass Rose. */
function OceanBackdropAndCompass() {
  return (
    <>
      <rect width={OVERMAP_VIEWBOX.width} height={OVERMAP_VIEWBOX.height} fill="url(#anc-ocean-grad)" />

      {/* Subtle cartographer rhumb lines across the surrounding sea */}
      <g stroke="#FFF4D4" strokeOpacity="0.1" strokeWidth="1" strokeDasharray="6 8">
        <line x1="0" y1="135" x2="960" y2="135" />
        <line x1="0" y1="270" x2="960" y2="270" />
        <line x1="0" y1="405" x2="960" y2="405" />
        <line x1="240" y1="0" x2="240" y2="540" />
        <line x1="480" y1="0" x2="480" y2="540" />
        <line x1="720" y1="0" x2="720" y2="540" />
      </g>

      {/* Sparkling 16-bit ocean wave crests */}
      <g className="anc-ocean-waves" fill="none" stroke="#DCF6F4" strokeLinecap="round" strokeWidth="2.5">
        <path d="M44 102 Q54 96 64 102 Q74 108 84 102" opacity="0.65" />
        <path d="M58 264 Q68 258 78 264 Q88 270 98 264" opacity="0.58" />
        <path d="M42 424 Q54 418 66 424 Q78 430 90 424" opacity="0.62" />
        <path d="M862 118 Q874 112 886 118 Q898 124 910 118" opacity="0.64" />
        <path d="M876 286 Q886 280 896 286 Q906 292 916 286" opacity="0.56" />
        <path d="M312 24 Q324 18 336 24 Q348 30 360 24" opacity="0.54" />
        <path d="M614 26 Q626 20 638 26 Q650 32 662 26" opacity="0.56" />
        <path d="M268 514 Q280 508 292 514 Q304 520 316 514" opacity="0.55" />
        <path d="M664 514 Q676 508 688 514 Q700 520 712 514" opacity="0.55" />
      </g>

      {/* Tiny decorative offshore shoal rocks */}
      <g fill="#6E5A4C" stroke="#1E172E" strokeWidth="2">
        <ellipse cx="78" cy="186" rx="11" ry="6" />
        <ellipse cx="892" cy="212" rx="10" ry="6" />
        <ellipse cx="94" cy="368" rx="9" ry="5" />
        <ellipse cx="478" cy="516" rx="12" ry="5" />
      </g>

      {/* Antique brass cartographer corner flourishes */}
      <g fill="none" stroke="#F2B33D" strokeWidth="2.5" opacity="0.88">
        <path d="M12 54 L12 12 L54 12 M18 38 L18 18 L38 18" />
        <path d="M906 12 L948 12 L948 54 M922 18 L942 18 L942 38" />
        <path d="M12 486 L12 528 L54 528 M18 502 L18 522 L38 522" />
        <path d="M906 528 L948 528 L948 486 M922 522 L942 522 L942 502" />
      </g>

      {/* Crisp N / E / S / W Compass Rose in the bottom-right sea corner */}
      <g className="anc-overmap-compass-rose" transform="translate(894, 464)" aria-hidden="true">
        <circle cx="0" cy="0" r="36" fill="#17445C" fillOpacity="0.92" stroke="#1E172E" strokeWidth="3" />
        <circle cx="0" cy="0" r="31" fill="none" stroke="#F2B33D" strokeWidth="2" />
        <circle cx="0" cy="0" r="24" fill="none" stroke="#FFF4D4" strokeOpacity="0.35" strokeWidth="1" />
        {/* Diagonal brass points */}
        <polygon points="0,-16 4,-4 16,0 4,4 0,16 -4,4 -16,0 -4,-4" fill="#B58938" stroke="#1E172E" strokeWidth="1.2" />
        {/* Cardinal compass star (North highlighted in crimson-gold) */}
        <polygon points="0,-24 5,-4 0,-1 -5,-4" fill="#D94B38" stroke="#1E172E" strokeWidth="1.4" />
        <polygon points="0,24 5,4 0,1 -5,4" fill="#FBF3DE" stroke="#1E172E" strokeWidth="1.4" />
        <polygon points="24,0 4,5 1,0 4,-5" fill="#F2B33D" stroke="#1E172E" strokeWidth="1.4" />
        <polygon points="-24,0 -4,5 -1,0 -4,-5" fill="#FBF3DE" stroke="#1E172E" strokeWidth="1.4" />
        <circle cx="0" cy="0" r="4" fill="#FFE17D" stroke="#1E172E" strokeWidth="1.5" />
        <text x="0" y="-39" textAnchor="middle" className="anc-compass-rose__cardinal anc-compass-rose__cardinal--n">
          N
        </text>
        <text x="0" y="49" textAnchor="middle" className="anc-compass-rose__cardinal">
          S
        </text>
        <text x="43" y="4" textAnchor="middle" className="anc-compass-rose__cardinal">
          E
        </text>
        <text x="-43" y="4" textAnchor="middle" className="anc-compass-rose__cardinal">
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
  onSelectRegion: (regionId: string) => void;
  onBackToOvermap: () => void;
  onInspectLocked: (regionId: string) => void;
  onChooseTravel: (selection: TravelSelection) => void;
  onConfirmTravel: () => void;
  onCancelTravel: () => void;
}

/**
 * Pure presentation view for the Island Cartographer's Atlas:
 * - Macro View (default): 100% accurate N-S-E-W 3x3 interlocking fantasy island composed of 9 equally-scaled
 *   sculpted territories. Unlocked regions reveal their painted 16-bit terrain artwork; locked and uncharted
 *   regions render 100% opaque shrouded silhouettes and thick drifting 16-bit clouds with zero hidden terrain.
 * - Region Zoom View: replaces the entire Atlas interior with the chosen region's biome-styled 3x3 map chart.
 */
export function WorldAtlasView({
  world,
  inContest,
  zoomedRegionId,
  inspectedLockedId,
  going,
  message,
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
          <Button
            size="small"
            className="anc-region-view__back"
            aria-label="Back to World Map"
            onClick={onBackToOvermap}
          >
            ← Back to World Map
          </Button>

          <div className="anc-region-view__identity">
            <h3 className="anc-region-view__title">{zoomedRegion.label}</h3>
            <span className="anc-region-view__biome">
              <img
                src={tileImageSrc(zoomedBiome, "open")}
                alt=""
                aria-hidden="true"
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
                    className="anc-region-tile anc-region-tile--current"
                    data-region-tile="current"
                  >
                    <img
                      src={tileImageSrc(zoomedBiome, entry.boss ? "landmark" : "open")}
                      alt=""
                      aria-hidden="true"
                      className="anc-region-tile__bg"
                    />
                    <span className="anc-region-tile__coord">Map {coord}</span>
                    <span className="anc-region-tile__center">
                      <span className="anc-region-tile__traveler-ring" aria-hidden="true" />
                      <img
                        src={PLAYER_SPRITE_SRC}
                        alt=""
                        aria-hidden="true"
                        className="anc-region-tile__sprite"
                      />
                    </span>
                    <span className="anc-region-tile__footer anc-region-tile__footer--current">
                      You are here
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
                    onClick={() =>
                      onChooseTravel({
                        region: zoomedRegion.cell,
                        regionLabel: zoomedRegion.label,
                        map: at,
                        cost: entry.travelCost!,
                      })
                    }
                  >
                    <img
                      src={tileImageSrc(zoomedBiome, entry.boss ? "landmark" : "open")}
                      alt=""
                      aria-hidden="true"
                      className="anc-region-tile__bg"
                    />
                    <span className="anc-region-tile__coord">Map {coord}</span>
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
                      Travel ({entry.travelCost} energy)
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
                    <img
                      src={tileImageSrc(zoomedBiome, entry.boss ? "landmark" : "open")}
                      alt=""
                      aria-hidden="true"
                      className="anc-region-tile__bg"
                    />
                    <span className="anc-region-tile__coord">Map {coord}</span>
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
                    <span className="anc-region-tile__footer">Seen</span>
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
                  <span className="anc-region-tile__coord">Map {coord}</span>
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
              <span>
                Travel to map {going.map.x + 1}, {going.map.y + 1} of {going.regionLabel} for {going.cost} energy?
              </span>{" "}
              <Button variant="primary" size="small" onClick={onConfirmTravel}>
                Travel
              </Button>{" "}
              <Button size="small" onClick={onCancelTravel}>
                Stay here
              </Button>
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

  // Macro View: 100% accurate N-S-E-W 3x3 interlocking fantasy island overmap.
  const territoryEntries = ISLAND_TERRITORIES.map((territory) => {
    const region = world.regions.find((r) => sameCell(r.cell, territory.cell)) ?? null;
    const biome = region
      ? resolveBiomeId({ regionId: region.id, regionLabel: region.label, regionCell: region.cell })
      : null;
    const state: "open" | "locked" | "uncharted" = !region ? "uncharted" : region.open ? "open" : "locked";
    return { territory, region, biome, state };
  });

  // Compute dotted golden travel trails connecting orthogonally adjacent UNLOCKED territories.
  const travelTrails: Array<{ id: string; d: string; midX: number; midY: number }> = [];
  for (const a of territoryEntries) {
    if (a.state !== "open") continue;
    for (const b of territoryEntries) {
      if (b.state !== "open") continue;
      const dx = b.territory.cell.x - a.territory.cell.x;
      const dy = b.territory.cell.y - a.territory.cell.y;
      if ((dx === 1 && dy === 0) || (dx === 0 && dy === 1)) {
        const midX = Math.round((a.territory.center.x + b.territory.center.x) / 2);
        const midY = Math.round((a.territory.center.y + b.territory.center.y) / 2);
        const ctrlX = dx === 1 ? midX : midX - 10;
        const ctrlY = dy === 1 ? midY : midY - 10;
        travelTrails.push({
          id: `${a.territory.key}->${b.territory.key}`,
          d: `M${a.territory.center.x} ${a.territory.center.y} Q${ctrlX} ${ctrlY} ${b.territory.center.x} ${b.territory.center.y}`,
          midX: ctrlX,
          midY: ctrlY,
        });
      }
    }
  }

  const inspectedLocked = inspectedLockedId
    ? (world.regions.find((region) => region.id === inspectedLockedId && !region.open) ?? null)
    : null;
  const currentTravelOptions = current.maps.filter((entry) => entry.travelCost !== null);

  return (
    <div className="anc-atlas-macro" data-atlas-view="overmap">
      <div className="anc-overmap-frame">
        <div className="anc-overmap-stage" role="region" aria-label="Island Cartographer's Atlas">
          <svg
            viewBox={`0 0 ${OVERMAP_VIEWBOX.width} ${OVERMAP_VIEWBOX.height}`}
            className="anc-overmap-svg"
            role="img"
            aria-label="Illustrated 3 by 3 fantasy island map showing open regions and shrouded uncharted lands"
          >
            <defs>
              <radialGradient id="anc-ocean-grad" cx="50%" cy="48%" r="62%">
                <stop offset="0%" stopColor="#3DA4B8" />
                <stop offset="56%" stopColor="#2A7E9D" />
                <stop offset="100%" stopColor="#1B5572" />
              </radialGradient>

              {/* 100% opaque shrouded silhouettes for locked and uncharted territories */}
              <linearGradient id="anc-shroud-locked-grad" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#352B4A" stopOpacity="1" />
                <stop offset="55%" stopColor="#261E39" stopOpacity="1" />
                <stop offset="100%" stopColor="#191328" stopOpacity="1" />
              </linearGradient>

              <linearGradient id="anc-shroud-uncharted-grad" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#3B4555" stopOpacity="1" />
                <stop offset="55%" stopColor="#2C3544" stopOpacity="1" />
                <stop offset="100%" stopColor="#202734" stopOpacity="1" />
              </linearGradient>

              <linearGradient id="anc-open-rim-sheen" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#FFE694" stopOpacity="0.18" />
                <stop offset="45%" stopColor="#000000" stopOpacity="0" />
                <stop offset="100%" stopColor="#1E172E" stopOpacity="0.28" />
              </linearGradient>

              {/* Organic interlocking clipPath per territory */}
              {territoryEntries.map(({ territory }) => (
                <clipPath key={territory.key} id={`anc-territory-clip-${territory.cell.x}-${territory.cell.y}`}>
                  <path d={territory.path} />
                </clipPath>
              ))}
            </defs>

            {/* Layer 1: Sparkling 16-bit turquoise sea, waves, brass flourishes, and N/E/S/W Compass Rose */}
            <OceanBackdropAndCompass />

            {/* Layer 2: Unified island coastal shallows, seafoam surf, and southern cliff shadow */}
            <g className="anc-island-coast-aura" aria-hidden="true">
              <path
                d={ISLAND_OUTER_PATH}
                fill="none"
                stroke="#53C1D1"
                strokeWidth="26"
                strokeLinejoin="round"
                opacity="0.48"
              />
              <path
                d={ISLAND_OUTER_PATH}
                fill="none"
                stroke="#E4FBF8"
                strokeWidth="10"
                strokeLinejoin="round"
                strokeDasharray="18 7"
                className="anc-island-seafoam"
              />
              <path d={ISLAND_OUTER_PATH} transform="translate(0, 7)" fill="#163547" opacity="0.62" />
            </g>

            {/* Layer 3: All 9 equally-scaled interlocking territories in exact N-S-E-W positions */}
            <g className="anc-island-territories">
              {territoryEntries.map(({ territory, region, biome, state }) => {
                const clipId = `anc-territory-clip-${territory.cell.x}-${territory.cell.y}`;
                const isCurrent = Boolean(region && region === current);

                if (state === "open" && region && biome) {
                  const terrainSrc = regionTerrainImageSrc(biome);
                  const fallbackFill =
                    biome === "region-1" ? "#4F8F4F" : biome === "region-2" ? "#5A322C" : "#3E2656";

                  return (
                    <g
                      key={territory.key}
                      className={
                        isCurrent
                          ? "anc-territory anc-territory--open anc-territory--current"
                          : "anc-territory anc-territory--open"
                      }
                      data-territory-cell={territory.key}
                      data-region-state="open"
                      data-region-id={region.id}
                      onClick={() => onSelectRegion(region.id)}
                    >
                      <g clipPath={`url(#${clipId})`}>
                        <rect
                          x={territory.bounds.x}
                          y={territory.bounds.y}
                          width={territory.bounds.width}
                          height={territory.bounds.height}
                          fill={fallbackFill}
                        />
                        <image
                          href={terrainSrc}
                          x={territory.bounds.x - 4}
                          y={territory.bounds.y - 4}
                          width={territory.bounds.width + 8}
                          height={territory.bounds.height + 8}
                          preserveAspectRatio="xMidYMid slice"
                          className="anc-overmap-terrain-img"
                        />
                        <rect
                          x={territory.bounds.x}
                          y={territory.bounds.y}
                          width={territory.bounds.width}
                          height={territory.bounds.height}
                          fill="url(#anc-open-rim-sheen)"
                          pointerEvents="none"
                        />
                      </g>

                      {/* Warm gilded cliff/coastline border */}
                      <path
                        d={territory.path}
                        fill="none"
                        stroke={isCurrent ? "#FFE17D" : "#F2B33D"}
                        strokeWidth={isCurrent ? "5" : "3.5"}
                        strokeLinejoin="round"
                      />
                      <path
                        d={territory.path}
                        fill="none"
                        stroke="#1E172E"
                        strokeWidth="2.2"
                        strokeLinejoin="round"
                      />
                    </g>
                  );
                }

                if (state === "locked" && region) {
                  return (
                    <g
                      key={territory.key}
                      className="anc-territory anc-territory--locked"
                      data-territory-cell={territory.key}
                      data-region-state="locked"
                      data-region-id={region.id}
                      onClick={() => onInspectLocked(region.id)}
                    >
                      {/* 100% OPAQUE shrouded dark twilight silhouette with zero terrain art */}
                      <path
                        d={territory.path}
                        fill="url(#anc-shroud-locked-grad)"
                        opacity="1"
                        stroke="#161124"
                        strokeWidth="2.6"
                        strokeLinejoin="round"
                      />
                      {/* Abstract shadowed cliff contour lines (no terrain spoilers) */}
                      <g clipPath={`url(#${clipId})`} pointerEvents="none">
                        <path
                          d={`M${territory.bounds.x + 28} ${territory.center.y + 34} Q${territory.center.x} ${territory.center.y - 44} ${territory.bounds.x + territory.bounds.width - 26} ${territory.center.y + 30}`}
                          fill="none"
                          stroke="#4D3F68"
                          strokeOpacity="0.45"
                          strokeWidth="2"
                        />
                        <path
                          d={`M${territory.bounds.x + 54} ${territory.center.y + 42} Q${territory.center.x + 6} ${territory.center.y - 14} ${territory.bounds.x + territory.bounds.width - 52} ${territory.center.y + 38}`}
                          fill="none"
                          stroke="#140F22"
                          strokeOpacity="0.7"
                          strokeWidth="2"
                        />
                      </g>
                      <path
                        d={territory.path}
                        fill="none"
                        stroke="#8B6E3A"
                        strokeOpacity="0.55"
                        strokeWidth="2"
                        strokeLinejoin="round"
                      />
                      {/* 100% opaque layered storm cloud banks concealing the locked territory */}
                      <g clipPath={`url(#${clipId})`} pointerEvents="none">
                        <OpaqueSvgCloudBank
                          cx={territory.center.x}
                          cy={territory.center.y}
                          variant="locked"
                          driftVariant={territory.driftVariant}
                        />
                      </g>
                    </g>
                  );
                }

                // Uncharted future territory: 100% opaque shrouded silhouette + opaque drifting clouds.
                return (
                  <g
                    key={territory.key}
                    className="anc-territory anc-territory--uncharted"
                    data-territory-cell={territory.key}
                    data-region-state="uncharted"
                  >
                    <path
                      d={territory.path}
                      fill="url(#anc-shroud-uncharted-grad)"
                      opacity="1"
                      stroke="#1B212E"
                      strokeWidth="2.4"
                      strokeLinejoin="round"
                    />
                    <g clipPath={`url(#${clipId})`} pointerEvents="none">
                      <path
                        d={`M${territory.bounds.x + 24} ${territory.center.y + 28} Q${territory.center.x} ${territory.center.y - 34} ${territory.bounds.x + territory.bounds.width - 24} ${territory.center.y + 24}`}
                        fill="none"
                        stroke="#525E73"
                        strokeOpacity="0.42"
                        strokeWidth="2"
                      />
                      <OpaqueSvgCloudBank
                        cx={territory.center.x}
                        cy={territory.center.y}
                        variant="uncharted"
                        driftVariant={territory.driftVariant}
                      />
                    </g>
                  </g>
                );
              })}
            </g>

            {/* Unified dark-ink outer coastline crisp edge */}
            <path
              d={ISLAND_OUTER_PATH}
              fill="none"
              stroke="#1E172E"
              strokeWidth="3.5"
              strokeLinejoin="round"
              pointerEvents="none"
            />

            {/* Layer 4: Dotted golden travel trails linking adjacent unlocked regions */}
            {travelTrails.length > 0 && (
              <g className="anc-overmap-trails" pointerEvents="none" aria-hidden="true">
                {travelTrails.map((trail) => (
                  <g key={trail.id} data-travel-trail={trail.id}>
                    <path
                      d={trail.d}
                      fill="none"
                      stroke="#1E172E"
                      strokeWidth="7"
                      strokeLinecap="round"
                      strokeDasharray="1 13"
                    />
                    <path
                      d={trail.d}
                      fill="none"
                      stroke="#FFE17D"
                      strokeWidth="4"
                      strokeLinecap="round"
                      strokeDasharray="1 13"
                    />
                    <circle cx={trail.midX} cy={trail.midY} r="4.5" fill="#F2B33D" stroke="#1E172E" strokeWidth="2" />
                  </g>
                ))}
              </g>
            )}
          </svg>

          {/* Subtle top-left Cartographer's Atlas ribbon */}
          <div className="anc-overmap-hud" aria-hidden="true">
            <span className="anc-overmap-hud__caption">Island Cartographer&apos;s Atlas</span>
          </div>

          {/* Layer 5: Interactive region beacons & subtle Uncharted hover markers positioned at exact 3x3 centers */}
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
                    "anc-overmap-beacon",
                    `anc-overmap-beacon--${biome}`,
                    isCurrent ? "anc-overmap-beacon--current" : "",
                  ]
                    .filter(Boolean)
                    .join(" ")}
                  style={{ left: `${territory.centerPct.left}%`, top: `${territory.centerPct.top}%` }}
                  aria-label={`${region.label} (${territory.compassLabel}, ${meta.islandTitle}, ${visitedCount} of ${region.maps.length} maps visited${isCurrent ? ", You are here" : ""})`}
                  data-region-beacon={region.id}
                  data-region-cell={territory.key}
                  onClick={() => onSelectRegion(region.id)}
                >
                  {isCurrent && (
                    <span className="anc-overmap-beacon__here">
                      <span className="anc-overmap-beacon__here-dot" aria-hidden="true" />
                      <span>You are here</span>
                    </span>
                  )}
                  <span className="anc-overmap-beacon__head">
                    <span
                      className={`anc-overmap-beacon__gem anc-overmap-beacon__gem--${biome}`}
                      aria-hidden="true"
                    />
                    <span className="anc-overmap-beacon__name">{region.label}</span>
                  </span>
                  <span className="anc-overmap-beacon__pills">
                    <span className="anc-overmap-pill">
                      {visitedCount}/{region.maps.length} maps
                    </span>
                    {hasBoss && (
                      <span className="anc-overmap-pill anc-overmap-pill--boss">
                        <PixelIcon name="crown" scale={1} />
                        <span>Boss</span>
                      </span>
                    )}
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
                      ? "anc-overmap-beacon anc-overmap-beacon--locked anc-overmap-beacon--inspected"
                      : "anc-overmap-beacon anc-overmap-beacon--locked"
                  }
                  style={{ left: `${territory.centerPct.left}%`, top: `${territory.centerPct.top}%` }}
                  aria-label={`${region.label} (${territory.compassLabel}, Locked). ${gateSummary}`}
                  aria-expanded={isInspected}
                  data-region-beacon={region.id}
                  data-locked-region={region.id}
                  data-region-cell={territory.key}
                  onClick={() => onInspectLocked(region.id)}
                >
                  <span className="anc-overmap-beacon__head">
                    <span className="anc-overmap-beacon__lock-crest" aria-hidden="true">
                      <PixelLockIcon size={12} />
                    </span>
                    <span className="anc-overmap-beacon__name">{region.label}</span>
                  </span>
                  <span className="anc-overmap-beacon__pills">
                    <span className="anc-overmap-pill anc-overmap-pill--locked">Locked</span>
                  </span>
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
              >
                <span className="anc-overmap-uncharted-hotspot__label">Uncharted</span>
              </div>
            );
          })}
        </div>
      </div>

      {inspectedLocked && (
        <div
          className="anc-overmap-gate-banner"
          role="region"
          aria-label={`${inspectedLocked.label} unlock requirement`}
        >
          <div className="anc-overmap-gate-banner__lead">
            <span className="anc-overmap-gate-banner__crest" aria-hidden="true">
              <PixelLockIcon size={16} />
            </span>
            <div className="anc-overmap-gate-banner__copy">
              <p className="anc-overmap-gate-banner__title">
                <strong>{inspectedLocked.label}</strong>{" "}
                <Badge tone="locked">{formatLockedGateRequirement(inspectedLocked.gate)}</Badge>
              </p>
              {inspectedLocked.gate && (
                <p className="anc-overmap-gate-banner__detail">
                  Opens at total level {inspectedLocked.gate.level}
                  {inspectedLocked.gate.bossBeaten ? "." : ", after you beat the boss that guards it."}
                </p>
              )}
            </div>
          </div>
          <Button size="small" onClick={() => onInspectLocked(inspectedLocked.id)}>
            Hide
          </Button>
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
            <span>
              Travel to map {going.map.x + 1}, {going.map.y + 1} of {going.regionLabel} for {going.cost} energy?
            </span>{" "}
            <Button variant="primary" size="small" onClick={onConfirmTravel}>
              Travel
            </Button>{" "}
            <Button size="small" onClick={onCancelTravel}>
              Stay here
            </Button>
          </p>
        ) : (
          currentTravelOptions.length > 0 && (
            <div className="anc-overmap-quicktravel">
              <span className="anc-overmap-quicktravel__label">Quick travel ({current.label}):</span>
              <div className="anc-travel-routes">
                {currentTravelOptions.map(({ map, travelCost }) => (
                  <span key={`${map.x},${map.y}`}>
                    <Button
                      size="small"
                      onClick={() =>
                        onChooseTravel({
                          region: current.cell,
                          regionLabel: current.label,
                          map,
                          cost: travelCost!,
                        })
                      }
                    >
                      Go to map {map.x + 1}, {map.y + 1} ({travelCost} energy)
                    </Button>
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

/** Accurate N-S-E-W 3x3 Interlocking Fantasy Island Overmap with opaque shrouded fog-of-war and region zoom (#95, #294). */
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

  useEffect(() => {
    setGoing(null);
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
      onSelectRegion={(regionId) => {
        setInspectedLockedId(null);
        setGoing(null);
        setZoomed(regionId);
      }}
      onBackToOvermap={() => {
        setGoing(null);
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
