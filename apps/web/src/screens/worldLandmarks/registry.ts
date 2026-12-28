// Unified registry and Season 1 Seed server-first resolvers for 27-map landmarks and atmosphere (#479, #522).
// Practice-world coordinates live here ONLY as a fallback until the server sends Season 1 map placements.
import { CINDERBACK_MID_MAPS } from "./cinderbackMid";
import { CINDERBACK_NORTH_MAPS } from "./cinderbackNorth";
import { CINDERBACK_SOUTH_MAPS } from "./cinderbackSouth";
import type {
  AmbientParticleKind,
  LandmarkKind,
  MapAtmosphereSpec,
  MapLandmark,
  MapLandmarkPlacement,
  RegionBiomeId,
  ResolvedMapAtmosphere,
  ServerMapAtmosphere,
} from "./types";
import { UNDERGLOW_MID_MAPS } from "./underglowMid";
import { UNDERGLOW_NORTH_MAPS } from "./underglowNorth";
import { UNDERGLOW_SOUTH_MAPS } from "./underglowSouth";
import { WAKESHORE_MID_MAPS } from "./wakeshoreMid";
import { WAKESHORE_NORTH_MAPS } from "./wakeshoreNorth";
import { WAKESHORE_SOUTH_MAPS } from "./wakeshoreSouth";

export const ALL_LANDMARK_KINDS: readonly LandmarkKind[] = [
  // Wakeshore coastal props (10)
  "driftwood_dock",
  "sun_shrine_arch",
  "tidepool_ring",
  "lighthouse_ruin",
  "sea_stack_arch",
  "wildflower_cairn",
  "harbor_lantern",
  "coral_outcrop",
  "ancient_waystone",
  "wind_chime_post",
  // Cinderback volcanic props (10)
  "fumarole_vent",
  "obsidian_arch",
  "charred_totem",
  "basalt_pillar",
  "magma_fissure",
  "ash_cairn",
  "ember_brazier",
  "caldera_monolith",
  "slag_ribcage",
  "lava_bridge_post",
  // Underglow cavern props (10)
  "crystal_spire",
  "spore_lantern",
  "glow_pool",
  "rune_obelisk",
  "fungal_canopy_arch",
  "prism_cluster",
  "cavern_waterfall",
  "amethyst_geode",
  "echo_bell_stone",
  "luminous_root_bridge",
] as const;

export const ALL_AMBIENT_PARTICLE_KINDS: readonly AmbientParticleKind[] = [
  "sea_petals",
  "gull_shadows",
  "mist_wisps",
  "rising_embers",
  "ash_drift",
  "heat_shimmer",
  "spore_fireflies",
  "crystal_motes",
  "cavern_droplets",
] as const;

export const ALL_MAP_ATMOSPHERES: readonly MapAtmosphereSpec[] = [
  ...WAKESHORE_NORTH_MAPS,
  ...WAKESHORE_MID_MAPS,
  ...WAKESHORE_SOUTH_MAPS,
  ...CINDERBACK_NORTH_MAPS,
  ...CINDERBACK_MID_MAPS,
  ...CINDERBACK_SOUTH_MAPS,
  ...UNDERGLOW_NORTH_MAPS,
  ...UNDERGLOW_MID_MAPS,
  ...UNDERGLOW_SOUTH_MAPS,
];

function atmosphereKey(regionId: string, mapX: number, mapY: number): string {
  return `${regionId}:${mapX},${mapY}`;
}

function landmarkCellKey(regionId: string, mapX: number, mapY: number, x: number, y: number): string {
  return `${regionId}:${mapX},${mapY}@${x},${y}`;
}

const ATMOSPHERE_INDEX = new Map<string, MapAtmosphereSpec>();
const LANDMARK_INDEX = new Map<string, MapLandmark>();

for (const spec of ALL_MAP_ATMOSPHERES) {
  ATMOSPHERE_INDEX.set(atmosphereKey(spec.regionId, spec.mapX, spec.mapY), spec);
  for (const lm of spec.landmarks) {
    LANDMARK_INDEX.set(landmarkCellKey(spec.regionId, spec.mapX, spec.mapY, lm.x, lm.y), lm);
  }
}

/**
 * Looks up the practice-world atmosphere spec for `(regionId, mapX, mapY)`.
 * Season 1 Seed contract: use `resolveMapAtmosphere` in screens so server-supplied
 * landmark coordinates and atmosphere metadata always take precedence over practice defaults.
 */
export function lookupMapAtmosphere(
  regionId: RegionBiomeId | string,
  mapX: number,
  mapY: number
): MapAtmosphereSpec | undefined {
  return ATMOSPHERE_INDEX.get(atmosphereKey(regionId, mapX, mapY));
}

/**
 * Practice-world landmark fallback for `(regionId, mapX, mapY)`.
 * Only used when the server has not supplied landmark placements for the current map.
 */
export function getMapLandmarks(
  regionId: RegionBiomeId | string,
  mapX: number,
  mapY: number
): readonly MapLandmark[] {
  return lookupMapAtmosphere(regionId, mapX, mapY)?.landmarks ?? [];
}

export function lookupLandmarkAt(
  regionId: RegionBiomeId | string,
  mapX: number,
  mapY: number,
  x: number,
  y: number
): MapLandmark | undefined {
  return LANDMARK_INDEX.get(landmarkCellKey(regionId, mapX, mapY, x, y));
}

const LANDMARK_KIND_SET = new Set<string>(ALL_LANDMARK_KINDS);
const AMBIENT_KIND_SET = new Set<string>(ALL_AMBIENT_PARTICLE_KINDS);
const VALID_ANCHOR_TILES = new Set<string>([".", "*", "+", "~", "=", "#", "T"]);

export function isLandmarkKind(value: string): value is LandmarkKind {
  return LANDMARK_KIND_SET.has(value);
}

export function isAmbientParticleKind(value: string): value is AmbientParticleKind {
  return AMBIENT_KIND_SET.has(value);
}

const BIOME_AMBIENT_DEFAULTS: Readonly<Record<RegionBiomeId, { ambient: AmbientParticleKind; tintOverlay: string }>> = {
  "region-1": { ambient: "sea_petals", tintOverlay: "rgba(255, 224, 150, 0.08)" },
  "region-2": { ambient: "rising_embers", tintOverlay: "rgba(255, 118, 52, 0.08)" },
  "locked-region": { ambient: "spore_fireflies", tintOverlay: "rgba(139, 92, 246, 0.1)" },
};

function toRegionBiomeId(regionId: RegionBiomeId | string): RegionBiomeId {
  if (regionId === "region-1" || regionId === "region-2" || regionId === "locked-region") {
    return regionId;
  }
  const normalized = regionId.trim().toLowerCase();
  if (normalized === "cinderback" || normalized === "volcano-slopes") return "region-2";
  if (normalized === "underglow" || normalized === "inside-the-volcano") return "locked-region";
  return "region-1";
}

function clampMapCoord(value: number): 0 | 1 | 2 {
  if (value <= 0) return 0;
  if (value >= 2) return 2;
  return 1;
}

/** Formats a landmark kind slug (e.g. "sun_shrine_arch") as a clean plain-English label with zero em dashes. */
export function formatLandmarkKindLabel(kind: LandmarkKind): string {
  return kind
    .split("_")
    .filter(Boolean)
    .map((word) => word[0].toUpperCase() + word.slice(1))
    .join(" ");
}

/**
 * Validates and normalizes server-supplied Season 1 landmark placements into renderable `MapLandmark[]`.
 * Safely drops out-of-bounds coordinates or unknown landmark kinds so forward-compatible server payloads never crash.
 */
export function normalizeLandmarkPlacements(placements: readonly MapLandmarkPlacement[]): MapLandmark[] {
  const normalized: MapLandmark[] = [];
  for (const item of placements) {
    if (!item || typeof item !== "object") continue;
    if (!Number.isInteger(item.x) || !Number.isInteger(item.y)) continue;
    if (item.x < 0 || item.x > 14 || item.y < 0 || item.y > 14) continue;
    if (typeof item.kind !== "string" || !isLandmarkKind(item.kind)) continue;
    const rawLabel = typeof item.label === "string" ? item.label.trim().replace(/\u2014/g, "-") : "";
    const anchorTile: MapLandmark["anchorTile"] =
      typeof item.anchorTile === "string" && VALID_ANCHOR_TILES.has(item.anchorTile)
        ? (item.anchorTile as MapLandmark["anchorTile"])
        : ".";
    const scale =
      typeof item.scale === "number" && Number.isFinite(item.scale)
        ? Math.min(1.25, Math.max(0.85, item.scale))
        : undefined;
    const accent = typeof item.accent === "string" && item.accent.trim() ? item.accent.trim() : undefined;

    normalized.push({
      x: item.x,
      y: item.y,
      kind: item.kind,
      label: rawLabel || formatLandmarkKindLabel(item.kind),
      anchorTile,
      ...(scale !== undefined ? { scale } : {}),
      ...(accent !== undefined ? { accent } : {}),
    });
  }
  return normalized;
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === "object" ? (value as Record<string, unknown>) : null;
}

/**
 * Clean Season 1 Seed adapter extracting optional server-supplied landmark placements and atmosphere metadata
 * from an `api.walk.here` response (supporting `here.landmarks`, `here.atmosphere`, `here.map.landmarks`,
 * and `here.map.atmosphere`) without requiring schema changes before Season 1 generation lands.
 */
export function extractServerMapAtmosphere(hereData: unknown): ServerMapAtmosphere | undefined {
  const root = asRecord(hereData);
  if (!root) return undefined;

  const nestedMap = asRecord(root.map);
  const directAtmosphere = asRecord(root.atmosphere);
  const mapAtmosphere = asRecord(nestedMap?.atmosphere);

  const pickString = (...values: unknown[]): string | undefined => {
    for (const v of values) {
      if (typeof v === "string") return v;
    }
    return undefined;
  };

  const pickAmbient = (...values: unknown[]): AmbientParticleKind | undefined => {
    for (const v of values) {
      if (typeof v === "string" && isAmbientParticleKind(v)) return v;
    }
    return undefined;
  };

  const pickLandmarks = (...values: unknown[]): readonly MapLandmarkPlacement[] | undefined => {
    for (const v of values) {
      if (Array.isArray(v)) return v as readonly MapLandmarkPlacement[];
    }
    return undefined;
  };

  const landmarks = pickLandmarks(
    root.landmarks,
    directAtmosphere?.landmarks,
    nestedMap?.landmarks,
    mapAtmosphere?.landmarks
  );
  const sectorName = pickString(
    directAtmosphere?.sectorName,
    root.sectorName,
    mapAtmosphere?.sectorName,
    nestedMap?.sectorName
  );
  const subtitle = pickString(
    directAtmosphere?.subtitle,
    root.subtitle,
    mapAtmosphere?.subtitle,
    nestedMap?.subtitle
  );
  const ambient = pickAmbient(
    directAtmosphere?.ambient,
    root.ambient,
    mapAtmosphere?.ambient,
    nestedMap?.ambient
  );
  const tintOverlay = pickString(
    directAtmosphere?.tintOverlay,
    root.tintOverlay,
    mapAtmosphere?.tintOverlay,
    nestedMap?.tintOverlay
  );

  if (
    landmarks === undefined &&
    sectorName === undefined &&
    subtitle === undefined &&
    ambient === undefined &&
    tintOverlay === undefined
  ) {
    return undefined;
  }

  return {
    ...(landmarks !== undefined ? { landmarks } : {}),
    ...(sectorName !== undefined ? { sectorName } : {}),
    ...(subtitle !== undefined ? { subtitle } : {}),
    ...(ambient !== undefined ? { ambient } : {}),
    ...(tintOverlay !== undefined ? { tintOverlay } : {}),
  };
}

export interface ResolveMapAtmosphereInput {
  regionId: RegionBiomeId | string;
  mapX: number;
  mapY: number;
  /**
   * Server-supplied landmark placements for Season 1 Seed maps (docs/design/season-seed.md §5).
   * When present (including an empty array `[]`), strictly replaces practice-world coordinates
   * so stale practice coordinates never leak onto a newly generated Season 1 map.
   */
  serverLandmarks?: readonly MapLandmarkPlacement[] | null;
  /** Optional server-supplied atmosphere override for sector name, subtitle, ambient particles, and landmarks. */
  serverAtmosphere?: ServerMapAtmosphere | null;
}

/**
 * Resolves the renderable map atmosphere & landmarks using a strict Server-Driven First contract:
 * 1. Whenever the server supplies `serverLandmarks` or `serverAtmosphere.landmarks`, those placements
 *    are used exclusively (`landmarkSource: "server"`), never mixed with practice-world coordinates.
 * 2. Practice-world coordinates (`lookupMapAtmosphere` / `getMapLandmarks`) are used ONLY as a fallback
 *    when the server has not sent landmark placements yet (`landmarkSource: "practice"`).
 */
export function resolveMapAtmosphere({
  regionId,
  mapX,
  mapY,
  serverLandmarks,
  serverAtmosphere,
}: ResolveMapAtmosphereInput): ResolvedMapAtmosphere | undefined {
  const practice = lookupMapAtmosphere(regionId, mapX, mapY);
  const suppliedLandmarks =
    serverLandmarks !== undefined && serverLandmarks !== null
      ? serverLandmarks
      : serverAtmosphere?.landmarks !== undefined && serverAtmosphere.landmarks !== null
        ? serverAtmosphere.landmarks
        : undefined;

  const hasServerOverrides = suppliedLandmarks !== undefined || Boolean(serverAtmosphere);
  if (!practice && !hasServerOverrides) {
    return undefined;
  }

  const resolvedRegionId = toRegionBiomeId(serverAtmosphere?.regionId ?? practice?.regionId ?? regionId);
  const defaults = BIOME_AMBIENT_DEFAULTS[resolvedRegionId];
  const landmarks =
    suppliedLandmarks !== undefined ? normalizeLandmarkPlacements(suppliedLandmarks) : (practice?.landmarks ?? []);
  const ambient =
    serverAtmosphere?.ambient && isAmbientParticleKind(serverAtmosphere.ambient)
      ? serverAtmosphere.ambient
      : (practice?.ambient ?? defaults.ambient);
  const tintOverlay = serverAtmosphere?.tintOverlay?.trim() || practice?.tintOverlay || defaults.tintOverlay;
  const sectorName =
    serverAtmosphere?.sectorName !== undefined
      ? serverAtmosphere.sectorName.trim().replace(/\u2014/g, "-")
      : (practice?.sectorName ?? "");
  const subtitle =
    serverAtmosphere?.subtitle !== undefined
      ? serverAtmosphere.subtitle.trim().replace(/\u2014/g, "-")
      : (practice?.subtitle ?? "");

  return {
    atmosphere: {
      regionId: resolvedRegionId,
      mapX: clampMapCoord(serverAtmosphere?.mapX ?? practice?.mapX ?? mapX),
      mapY: clampMapCoord(serverAtmosphere?.mapY ?? practice?.mapY ?? mapY),
      sectorName,
      subtitle,
      ambient,
      tintOverlay,
      landmarks,
    },
    landmarkSource: suppliedLandmarks !== undefined ? "server" : "practice",
  };
}
