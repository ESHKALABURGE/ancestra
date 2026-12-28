// Unified registry and O(1) lookup helpers for all 27 launch map atmosphere specs (#479).
import { CINDERBACK_MID_MAPS } from "./cinderbackMid";
import { CINDERBACK_NORTH_MAPS } from "./cinderbackNorth";
import { CINDERBACK_SOUTH_MAPS } from "./cinderbackSouth";
import type {
  AmbientParticleKind,
  LandmarkKind,
  MapAtmosphereSpec,
  MapLandmark,
  RegionBiomeId,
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

export function lookupMapAtmosphere(
  regionId: RegionBiomeId | string,
  mapX: number,
  mapY: number
): MapAtmosphereSpec | undefined {
  return ATMOSPHERE_INDEX.get(atmosphereKey(regionId, mapX, mapY));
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
