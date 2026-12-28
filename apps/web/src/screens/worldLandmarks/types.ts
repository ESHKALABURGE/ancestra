// Shared TypeScript contract for bespoke 27-map environmental landmarks (#479).
// Pure visual storytelling metadata anchored strictly to Kristian's locked 15x15 tile matrices.

export type RegionBiomeId = "region-1" | "region-2" | "locked-region";

export type LandmarkKind =
  // Wakeshore coastal props
  | "driftwood_dock"
  | "sun_shrine_arch"
  | "tidepool_ring"
  | "lighthouse_ruin"
  | "sea_stack_arch"
  | "wildflower_cairn"
  | "harbor_lantern"
  | "coral_outcrop"
  | "ancient_waystone"
  | "wind_chime_post"
  // Cinderback volcanic props
  | "fumarole_vent"
  | "obsidian_arch"
  | "charred_totem"
  | "basalt_pillar"
  | "magma_fissure"
  | "ash_cairn"
  | "ember_brazier"
  | "caldera_monolith"
  | "slag_ribcage"
  | "lava_bridge_post"
  // Underglow cavern props
  | "crystal_spire"
  | "spore_lantern"
  | "glow_pool"
  | "rune_obelisk"
  | "fungal_canopy_arch"
  | "prism_cluster"
  | "cavern_waterfall"
  | "amethyst_geode"
  | "echo_bell_stone"
  | "luminous_root_bridge";

export type AmbientParticleKind =
  | "sea_petals"
  | "gull_shadows"
  | "mist_wisps"
  | "rising_embers"
  | "ash_drift"
  | "heat_shimmer"
  | "spore_fireflies"
  | "crystal_motes"
  | "cavern_droplets";

export interface MapLandmark {
  /** Exact 0-based grid coordinate (0..14) verified against content/regions/*.json */
  x: number;
  y: number;
  kind: LandmarkKind;
  /** Short poetic label for screen-reader/tooltip flavor (zero em dashes!) */
  label: string;
  /** Tile symbol verified at (x, y) in Kristian's locked matrix ('.', '*', '+', '~', '=', '#', 'T') */
  anchorTile: "." | "*" | "+" | "~" | "=" | "#" | "T";
  /** Optional subtle scale (0.85..1.25) */
  scale?: number;
  /** Optional subtle tint hex accent */
  accent?: string;
}

export interface MapAtmosphereSpec {
  regionId: RegionBiomeId;
  mapX: 0 | 1 | 2;
  mapY: 0 | 1 | 2;
  /** Distinct poetic sub-name for this map sector (2-4 words, zero em dashes!) */
  sectorName: string;
  /** One-sentence atmospheric flavor line (<= 14 words, zero em dashes!) */
  subtitle: string;
  /** Subtle ambient particle effect floating above this map */
  ambient: AmbientParticleKind;
  /** Ambient lighting tint overlay (subtle rgba string, e.g. "rgba(255, 224, 150, 0.08)") */
  tintOverlay: string;
  /** 5 to 9 hand-placed landmarks strictly verified against non-entrance/non-boss coordinates */
  landmarks: readonly MapLandmark[];
}

/**
 * Server-supplied landmark placement sent by a Season 1 Seed map payload (docs/design/season-seed.md §5).
 * When the live server generates new 15x15 map layouts and sends coordinates directly, these placements
 * replace the practice-world fallback coordinates without requiring client code changes.
 */
export interface MapLandmarkPlacement {
  /** Exact 0-based grid coordinate (0..14) on the server's 15x15 map. */
  x: number;
  y: number;
  kind: LandmarkKind;
  /** Optional short label for screen-reader/tooltip flavor (zero em dashes). Defaults to a readable kind label. */
  label?: string;
  /** Optional tile symbol verified by the server at (x, y). */
  anchorTile?: "." | "*" | "+" | "~" | "=" | "#" | "T";
  /** Optional subtle scale (clamped to 0.85..1.25). */
  scale?: number;
  /** Optional subtle tint hex accent. */
  accent?: string;
}

/**
 * Optional Season 1 Seed server-supplied atmosphere override for a map.
 * Any field provided by the server takes precedence over the practice-world registry (`lookupMapAtmosphere`).
 */
export interface ServerMapAtmosphere {
  regionId?: RegionBiomeId | string;
  mapX?: number;
  mapY?: number;
  sectorName?: string;
  subtitle?: string;
  ambient?: AmbientParticleKind;
  tintOverlay?: string;
  landmarks?: readonly MapLandmarkPlacement[];
}

/** Whether rendered landmark coordinates came from a Season 1 server payload or the practice-world fallback registry. */
export type LandmarkDataSource = "server" | "practice";

export interface ResolvedMapAtmosphere {
  atmosphere: MapAtmosphereSpec;
  landmarkSource: LandmarkDataSource;
}
