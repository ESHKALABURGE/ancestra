// Soundtrack playlist catalog and region-to-music zone resolver for Project Ancestra (#494).
// 12 lightweight 128k orchestral MP3 tracks:
// - 1 Sign-In opening theme
// - 3 looping exploration tracks per launch region (Wakeshore, Cinderback, Underglow)
// - 2 dramatic upbeat JRPG battle themes (PvE Wild Clash & Boss / PvP Colosseum Duel)

export type MusicZoneId = "signin" | "wakeshore" | "cinderback" | "underglow" | "battle" | "pvp";

export type RegionMusicZoneId = "wakeshore" | "cinderback" | "underglow";

export interface MusicTrack {
  /** Stable unique identifier matching the mastered MP3 asset basename. */
  readonly id: string;
  /** Human-readable display title shown in subtle soundtrack indicators (zero em dashes). */
  readonly title: string;
  /** Soundtrack zone this track belongs to. */
  readonly zone: MusicZoneId;
  /** File basename under apps/web/public/assets/audio/music/. */
  readonly filename: string;
  /** Public runtime URL served from Vite's public/ directory. */
  readonly src: string;
}

export type RegionMusicInput =
  | string
  | number
  | {
      regionId?: string | null;
      regionLabel?: string | null;
      biome?: string | null;
      regionCell?: { x: number; y: number } | null;
      regionIndex?: number | null;
    }
  | null
  | undefined;

const MUSIC_PUBLIC_DIR = "/assets/audio/music";

function createTrack(zone: MusicZoneId, id: string, title: string): MusicTrack {
  const filename = `${id}.mp3`;
  return Object.freeze({
    id,
    title,
    zone,
    filename,
    src: `${MUSIC_PUBLIC_DIR}/${filename}`,
  });
}

export const MUSIC_ZONE_LABELS: Readonly<Record<MusicZoneId, string>> = Object.freeze({
  signin: "Main Theme",
  wakeshore: "Wakeshore",
  cinderback: "Cinderback",
  underglow: "Underglow",
  battle: "Wild Battle",
  pvp: "Boss & Colosseum Duel",
});

/**
 * Canonical soundtrack playlists for Project Ancestra:
 * - signin: Sunrise Overture (looping opening theme)
 * - wakeshore (Region 1 / Awakening Coast): 3 sunlit woodland & coastal tracks rotating continuously
 * - cinderback (Region 2 / Volcanic Slopes): 3 intense volcanic tracks rotating continuously
 * - underglow (Region 3 / Glowing Caverns): 3 dreamy twilight tracks rotating continuously
 * - battle (PvE Wild Encounters): Blades of Awakening -> Throne of the Ancients rotating continuously
 * - pvp (Boss & Live PvP Colosseum Duels): Throne of the Ancients -> Blades of Awakening rotating continuously
 */
export const MUSIC_PLAYLISTS: Readonly<Record<MusicZoneId, readonly MusicTrack[]>> = Object.freeze({
  signin: Object.freeze([createTrack("signin", "signin-sunrise-overture", "Sunrise Overture")]),
  wakeshore: Object.freeze([
    createTrack("wakeshore", "r1-waterwheel-grove", "Sunlit Waterwheels of the Grove"),
    createTrack("wakeshore", "r1-waterwheel-meadow", "Waterwheel Meadow"),
    createTrack("wakeshore", "r1-prelude-of-ancestra", "Prelude of Ancestra"),
  ]),
  cinderback: Object.freeze([
    createTrack("cinderback", "r2-cataclysm-ash-throne", "Cataclysm of the Ash Throne"),
    createTrack("cinderback", "r2-cinderback-requiem", "Cinderback Requiem"),
    createTrack("cinderback", "r2-obsidian-requiem", "Obsidian Requiem"),
  ]),
  underglow: Object.freeze([
    createTrack("underglow", "r3-forgotten-stars-waltz", "Waltz of Forgotten Stars"),
    createTrack("underglow", "r3-lantern-moths", "Lantern Moths"),
    createTrack("underglow", "r3-glowmoss-shrine", "Glowmoss Shrine"),
  ]),
  battle: Object.freeze([
    createTrack("battle", "battle-wild-clash", "Blades of Awakening"),
    createTrack("battle", "battle-boss-duel", "Throne of the Ancients"),
  ]),
  pvp: Object.freeze([
    createTrack("pvp", "battle-boss-duel", "Throne of the Ancients"),
    createTrack("pvp", "battle-wild-clash", "Blades of Awakening"),
  ]),
});

/** Flattened readonly catalog of all 12 unique mastered soundtrack MP3 assets. */
export const ALL_MUSIC_TRACKS: readonly MusicTrack[] = Object.freeze([
  ...MUSIC_PLAYLISTS.signin,
  ...MUSIC_PLAYLISTS.wakeshore,
  ...MUSIC_PLAYLISTS.cinderback,
  ...MUSIC_PLAYLISTS.underglow,
  MUSIC_PLAYLISTS.battle[0],
  MUSIC_PLAYLISTS.pvp[0],
]);

/** Type guard verifying whether an arbitrary value is a valid MusicZoneId. */
export function isMusicZoneId(value: unknown): value is MusicZoneId {
  return (
    value === "signin" ||
    value === "wakeshore" ||
    value === "cinderback" ||
    value === "underglow" ||
    value === "battle" ||
    value === "pvp"
  );
}

/** Type guard verifying whether a music zone represents one of the three overworld launch regions. */
export function isRegionMusicZoneId(value: unknown): value is RegionMusicZoneId {
  return value === "wakeshore" || value === "cinderback" || value === "underglow";
}

function matchRegionKey(raw: string | null | undefined): RegionMusicZoneId | null {
  const key = (raw ?? "").trim().toLowerCase();
  if (!key) return null;

  if (
    key === "underglow" ||
    key === "locked-region" ||
    key === "locked region" ||
    key === "inside-the-volcano" ||
    key === "inside the volcano" ||
    key === "region-3" ||
    key === "region 3" ||
    key === "r3" ||
    key === "3"
  ) {
    return "underglow";
  }

  if (
    key === "cinderback" ||
    key === "region-2" ||
    key === "region 2" ||
    key === "volcano-slopes" ||
    key === "volcano slopes" ||
    key === "r2" ||
    key === "2"
  ) {
    return "cinderback";
  }

  if (
    key === "wakeshore" ||
    key === "region-1" ||
    key === "region 1" ||
    key === "awakening-coast" ||
    key === "awakening coast" ||
    key === "r1" ||
    key === "1"
  ) {
    return "wakeshore";
  }

  if (/underglow|locked|region[\s_-]*3|inside|caldera|core|obsidian|depths|cavern|glowmoss|twilight/.test(key)) {
    return "underglow";
  }
  if (/cinderback|region[\s_-]*2|slope|ash|volcano|basalt|cinder/.test(key)) {
    return "cinderback";
  }
  if (/wakeshore|region[\s_-]*1|coast|awakening|beach|shore|grove|meadow/.test(key)) {
    return "wakeshore";
  }

  return null;
}

function matchRegionIndex(index: number | null | undefined): RegionMusicZoneId | null {
  if (typeof index !== "number" || !Number.isFinite(index)) return null;
  const rounded = Math.trunc(index);
  if (rounded === 3) return "underglow";
  if (rounded === 2) return "cinderback";
  if (rounded === 1) return "wakeshore";
  return null;
}

function matchRegionCell(cell: { x: number; y: number } | null | undefined): RegionMusicZoneId | null {
  if (!cell) return null;
  if (cell.x === 0 && cell.y === 0) return "underglow";
  if (cell.x === 0 && cell.y === 1) return "cinderback";
  if (cell.x === 1 && cell.y === 1) return "wakeshore";
  return null;
}

/**
 * Maps a region key, label, 1-based launch region index (1, 2, 3), biome id, or world grid cell
 * to its corresponding gameplay music zone:
 * - Region 1 (Wakeshore / Awakening Coast / region-1 / cell 1,1) -> "wakeshore"
 * - Region 2 (Cinderback / Volcano Slopes / region-2 / cell 0,1) -> "cinderback"
 * - Region 3 (Underglow / Inside the Volcano / locked-region / cell 0,0) -> "underglow"
 * Falls back cleanly to "wakeshore" when no known region context is present.
 */
export function resolveMusicZoneForRegion(regionKeyOrIndex?: RegionMusicInput): RegionMusicZoneId {
  if (regionKeyOrIndex === null || regionKeyOrIndex === undefined) {
    return "wakeshore";
  }

  if (typeof regionKeyOrIndex === "number") {
    return matchRegionIndex(regionKeyOrIndex) ?? "wakeshore";
  }

  if (typeof regionKeyOrIndex === "string") {
    return matchRegionKey(regionKeyOrIndex) ?? "wakeshore";
  }

  return (
    matchRegionKey(regionKeyOrIndex.biome) ??
    matchRegionKey(regionKeyOrIndex.regionId) ??
    matchRegionKey(regionKeyOrIndex.regionLabel) ??
    matchRegionCell(regionKeyOrIndex.regionCell) ??
    matchRegionIndex(regionKeyOrIndex.regionIndex) ??
    "wakeshore"
  );
}
