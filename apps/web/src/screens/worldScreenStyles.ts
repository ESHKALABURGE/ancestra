import { createElement } from "react";

// Daylight Shrine Overworld & Cartographer's Atlas styles and biome helpers (#95, #294, D-82, D-83).
// Mounted once inside WorldScreen so the 15x15 pixel overworld, 8-way compass rose, and island atlas
// share the exact Artsy Option 3 sunlit shrine aesthetic without colliding with ui-kit classes.

export type BiomeId = "region-1" | "region-2" | "locked-region";

export type TileAssetName =
  | "open"
  | "wild"
  | "shallow"
  | "deep"
  | "rock"
  | "trees"
  | "safe_path"
  | "landmark";

export interface BiomeVisualMeta {
  id: BiomeId;
  islandTitle: string;
  terrainTag: string;
  deepKind: "water" | "lava";
  wildKind: "grass" | "cinder" | "magma";
  accentVar: string;
  softVar: string;
}

export const PLAYER_SPRITE_SRC = "/assets/ui/player-overworld.png";

export const BIOME_META: Record<BiomeId, BiomeVisualMeta> = {
  "region-1": {
    id: "region-1",
    islandTitle: "Awakening Coast",
    terrainTag: "Sunlit Coast · Meadow & Sea",
    deepKind: "water",
    wildKind: "grass",
    accentVar: "var(--anc-color-moss)",
    softVar: "var(--anc-color-class-briaroth-soft)",
  },
  "region-2": {
    id: "region-2",
    islandTitle: "Volcano Slopes",
    terrainTag: "Ashen Ridge · Basalt & Lava",
    deepKind: "lava",
    wildKind: "cinder",
    accentVar: "var(--anc-color-ember)",
    softVar: "var(--anc-color-class-emberoth-soft)",
  },
  "locked-region": {
    id: "locked-region",
    islandTitle: "Inside the Volcano",
    terrainTag: "Volcanic Core · Obsidian & Magma",
    deepKind: "lava",
    wildKind: "magma",
    accentVar: "var(--anc-color-plum)",
    softVar: "var(--anc-color-class-noctharn-soft)",
  },
};

const SYMBOL_TO_ASSET: Record<string, TileAssetName> = {
  ".": "open",
  "*": "wild",
  "~": "shallow",
  "=": "deep",
  "#": "rock",
  T: "trees",
  "+": "safe_path",
  P: "safe_path",
  _: "safe_path",
};

/** Maps a map tile symbol from Kristian's 15x15 matrix to its 32x32 PNG tile filename. */
export function tileAssetForSymbol(symbol: string): TileAssetName {
  return SYMBOL_TO_ASSET[symbol] ?? "open";
}

/** Builds the public URL for a 32x32 biome tile PNG. */
export function tileImageSrc(biome: BiomeId, asset: TileAssetName): string {
  return `/assets/tiles/${biome}/${asset}.png`;
}

/**
 * Resolves the active biome folder (`region-1`, `region-2`, or `locked-region`) from region id,
 * region label, or world region grid cell so every map always loads the matching biome tileset.
 */
export function resolveBiomeId(input: {
  regionId?: string | null;
  regionLabel?: string | null;
  regionCell?: { x: number; y: number } | null;
}): BiomeId {
  const { regionId, regionLabel, regionCell } = input;
  if (regionId === "region-1" || regionId === "region-2" || regionId === "locked-region") {
    return regionId;
  }

  const label = (regionLabel ?? "").toLowerCase();
  if (/locked|region\s*3|inside|caldera|core|obsidian|depths/.test(label)) return "locked-region";
  if (/region\s*2|slope|ash|volcano|basalt|cinder/.test(label)) return "region-2";
  if (/region\s*1|coast|awakening|beach|shore|grove/.test(label)) return "region-1";

  if (regionCell) {
    if (regionCell.x === 0 && regionCell.y === 0) return "locked-region";
    if (regionCell.x === 0 && regionCell.y === 1) return "region-2";
    if (regionCell.x === 1 && regionCell.y === 1) return "region-1";
  }

  return "region-1";
}

const ink = "var(--anc-color-ink)";

export const worldScreenCss = `
/* ==========================================================================
   World Screen Stack & Overworld Shrine Card
   ========================================================================== */
.anc-world-stack {
  display: grid;
  gap: var(--anc-space-lg);
  max-width: 1120px;
  margin: 0 auto;
}

.anc-world-card {
  overflow: hidden;
}
.anc-world-card--region-1 {
  box-shadow:
    inset 0 4px 0 var(--anc-color-moss),
    inset 0 -2px 0 var(--anc-color-parchment-deep),
    0 4px 0 var(--anc-color-stone-shadow);
}
.anc-world-card--region-2 {
  box-shadow:
    inset 0 4px 0 var(--anc-color-ember),
    inset 0 -2px 0 var(--anc-color-parchment-deep),
    0 4px 0 var(--anc-color-stone-shadow);
}
.anc-world-card--locked-region {
  box-shadow:
    inset 0 4px 0 var(--anc-color-plum),
    inset 0 -2px 0 var(--anc-color-parchment-deep),
    0 4px 0 var(--anc-color-stone-shadow);
}

.anc-world-loading {
  display: flex;
  align-items: center;
  gap: var(--anc-space-sm);
  margin: 0;
  font-family: var(--anc-font-heading);
  font-weight: 800;
  color: var(--anc-color-ink-soft);
}

/* Explorer HUD Header Strip */
.anc-world-hud {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--anc-space-sm);
  margin: 0 0 var(--anc-space-md);
  padding: var(--anc-space-sm) var(--anc-space-md);
  border: 2px solid var(--anc-color-stone-dark);
  border-radius: var(--anc-radius-sm);
  background: linear-gradient(180deg, rgba(251, 243, 222, 0.92) 0%, rgba(234, 211, 160, 0.72) 100%);
  box-shadow: inset 0 2px 0 rgba(255, 255, 255, 0.65);
}
.anc-world-hud__badges {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--anc-space-xs);
  margin: 0;
}
.anc-world-hud__biome {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 3px var(--anc-space-sm);
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background: var(--anc-color-parchment-light);
  font-family: var(--anc-font-pixel);
  font-size: 0.68rem;
  font-weight: 700;
  color: ${ink};
  box-shadow: 0 2px 0 var(--anc-color-stone-shadow);
}
.anc-world-hud__biome-swatch {
  width: 16px;
  height: 16px;
  border: 1px solid ${ink};
  image-rendering: pixelated;
  image-rendering: crisp-edges;
  display: block;
}

/* Live Explorer Feedback Ticker */
.anc-world-status {
  margin: 0;
  min-height: 1.45em;
  font-size: 0.88rem;
  font-weight: 700;
  color: var(--anc-color-ink-soft);
}
.anc-world-status:not(:empty) {
  padding: var(--anc-space-xs) var(--anc-space-sm);
  border: 2px solid var(--anc-color-timber);
  border-radius: var(--anc-radius-sm);
  background: var(--anc-color-parchment-light);
  color: ${ink};
  box-shadow: inset 3px 0 0 var(--anc-color-sunlight);
}

/* Exciting RPG Wild Encounter Banner */
.anc-encounter-banner {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--anc-space-md);
  margin: 0 0 var(--anc-space-md);
  padding: var(--anc-space-sm) var(--anc-space-md);
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background: linear-gradient(180deg, #FFF3E1 0%, #FBE0D4 100%);
  box-shadow:
    inset 0 0 0 2px var(--anc-color-ember),
    inset 0 0 0 4px var(--anc-color-sunlight),
    0 4px 0 ${ink};
}
.anc-encounter-banner__lead {
  display: flex;
  align-items: center;
  gap: var(--anc-space-sm);
  flex: 1 1 260px;
  min-width: 0;
}
.anc-encounter-banner__crest {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  flex: none;
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background: linear-gradient(180deg, #D3513D 0%, var(--anc-color-ember) 100%);
  color: var(--anc-color-gold-bright);
  box-shadow: inset 0 2px 0 rgba(255, 225, 125, 0.35), 0 2px 0 ${ink};
  animation: anc-encounter-pulse 1.4s steps(2) infinite;
}
.anc-encounter-banner__copy {
  margin: 0;
  color: ${ink};
  font-size: 0.94rem;
  line-height: 1.4;
}
.anc-encounter-banner__copy strong {
  font-family: var(--anc-font-heading);
  color: var(--anc-color-ember);
}
.anc-encounter-banner__actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--anc-space-sm);
  margin: 0;
}

@keyframes anc-encounter-pulse {
  0%, 100% { transform: scale(1); filter: brightness(1); }
  50% { transform: scale(1.04); filter: brightness(1.12); }
}

/* ==========================================================================
   Side-by-Side 16-Bit Overworld Layout (Map Left, Explorer Deck Right)
   ========================================================================== */
.anc-overworld-layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--anc-space-lg);
  align-items: start;
}

@media (min-width: 920px) {
  .anc-overworld-layout {
    grid-template-columns: minmax(0, 512px) minmax(260px, 1fr);
  }
}

/* Ornate Carved-Timber & Gilded Shrine Map Frame (510px outer = exact 480px inner = 15 x 32px) */
.anc-map-stage {
  display: flex;
  flex-direction: column;
  align-items: center;
  width: 100%;
  min-width: 0;
}

.anc-map-frame {
  position: relative;
  width: 100%;
  max-width: 510px;
  padding: 10px;
  border: 3px solid ${ink};
  border-radius: var(--anc-radius-md);
  background: linear-gradient(
    180deg,
    var(--anc-color-timber-light) 0%,
    var(--anc-color-timber) 14%,
    var(--anc-color-timber-dark) 100%
  );
  box-shadow:
    inset 0 2px 0 rgba(255, 225, 125, 0.35),
    inset 0 0 0 2px var(--anc-color-gold-border),
    inset 0 -3px 0 rgba(30, 23, 46, 0.45),
    0 5px 0 var(--anc-color-stone-shadow);
}
.anc-map-frame::before,
.anc-map-frame::after {
  content: "";
  position: absolute;
  left: 6px;
  right: 6px;
  height: 6px;
  pointer-events: none;
  background-image:
    radial-gradient(circle at 3px 3px, var(--anc-color-gold-bright) 0 2px, ${ink} 2px 3px, transparent 3px),
    radial-gradient(circle at calc(100% - 3px) 3px, var(--anc-color-gold-bright) 0 2px, ${ink} 2px 3px, transparent 3px);
}
.anc-map-frame::before { top: 5px; }
.anc-map-frame::after { bottom: 5px; }

.anc-map-frame__inner {
  position: relative;
  border: 2px solid ${ink};
  border-radius: 2px;
  background: ${ink};
  box-shadow:
    0 0 0 2px var(--anc-color-sunlight),
    inset 0 0 0 1px rgba(255, 225, 125, 0.25);
  overflow: hidden;
}

/* ==========================================================================
   Seamless 15x15 Pixel-Art Tile Grid & Living Biome Shimmers
   ========================================================================== */
.anc-grid--art {
  line-height: 0;
  gap: 0;
}
.anc-grid--overworld {
  width: 100%;
  aspect-ratio: 1;
}
.anc-grid--art .anc-grid__cell {
  position: relative;
  aspect-ratio: 1;
  display: block;
  min-width: 0;
  min-height: 0;
}

.anc-tile {
  position: relative;
  width: 100%;
  height: 100%;
  display: block;
  overflow: hidden;
}
.anc-tile__img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
  image-rendering: pixelated;
  image-rendering: crisp-edges;
  pointer-events: none;
  user-select: none;
}

/* Subtle Living Overworld Animations (stepped 16-bit timing) */
.anc-tile--wild::after {
  content: "";
  position: absolute;
  inset: 0;
  pointer-events: none;
  background: radial-gradient(circle at 65% 35%, rgba(255, 225, 125, 0.22) 0%, transparent 58%);
  animation: anc-tile-wild-sway 2.6s steps(2) infinite;
  animation-delay: var(--anc-tile-delay, 0s);
}
.anc-tile--wild-cinder::after,
.anc-tile--wild-magma::after {
  background: radial-gradient(circle at 50% 50%, rgba(255, 196, 82, 0.34) 0%, rgba(181, 64, 47, 0.14) 55%, transparent 78%);
}

.anc-tile--shallow::after {
  content: "";
  position: absolute;
  inset: 0;
  pointer-events: none;
  background: linear-gradient(125deg, transparent 22%, rgba(255, 255, 255, 0.28) 48%, transparent 74%);
  animation: anc-tile-water-glint 2.8s steps(3) infinite;
  animation-delay: var(--anc-tile-delay, 0s);
}

.anc-tile--deep-water::after {
  content: "";
  position: absolute;
  inset: 0;
  pointer-events: none;
  background: linear-gradient(180deg, rgba(164, 224, 255, 0.22) 0%, transparent 45%, rgba(30, 23, 46, 0.14) 100%);
  animation: anc-tile-wave-drift 3.2s steps(3) infinite;
  animation-delay: var(--anc-tile-delay, 0s);
}

.anc-tile--deep-lava::after {
  content: "";
  position: absolute;
  inset: 0;
  pointer-events: none;
  background: radial-gradient(circle at 50% 50%, rgba(255, 225, 125, 0.32) 0%, rgba(226, 86, 36, 0.16) 60%, transparent 100%);
  animation: anc-tile-lava-pulse 2.2s steps(3) infinite;
  animation-delay: var(--anc-tile-delay, 0s);
}

@keyframes anc-tile-wild-sway {
  0%, 100% { opacity: 0.28; transform: translate(0, 0); }
  50% { opacity: 0.78; transform: translate(1px, -1px); }
}
@keyframes anc-tile-water-glint {
  0%, 100% { opacity: 0.2; }
  50% { opacity: 0.75; }
}
@keyframes anc-tile-wave-drift {
  0%, 100% { opacity: 0.28; transform: translateY(0); }
  50% { opacity: 0.7; transform: translateY(1px); }
}
@keyframes anc-tile-lava-pulse {
  0%, 100% { opacity: 0.35; filter: brightness(0.96); }
  50% { opacity: 0.88; filter: brightness(1.16); }
}

/* Entrance Shrine Beacon Overlay */
.anc-tile--entrance {
  z-index: 1;
}
.anc-tile__entrance-rim {
  position: absolute;
  inset: 1px;
  pointer-events: none;
  border: 1px solid rgba(255, 225, 125, 0.78);
  box-shadow: inset 0 0 4px rgba(242, 179, 61, 0.55);
}

/* Glowing Crimson-Gold Boss Seal Aura */
.anc-tile--boss {
  z-index: 2;
}
.anc-tile__boss-aura {
  position: absolute;
  inset: 0;
  pointer-events: none;
  display: flex;
  align-items: center;
  justify-content: center;
  background: radial-gradient(circle at 50% 50%, rgba(255, 216, 77, 0.38) 0%, rgba(181, 64, 47, 0.52) 64%, rgba(30, 23, 46, 0.2) 100%);
  box-shadow:
    inset 0 0 0 2px var(--anc-color-gold-bright),
    inset 0 0 6px var(--anc-color-ember);
  animation: anc-boss-seal-glow 1.5s steps(3) infinite;
}
.anc-tile__boss-crest {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 72%;
  height: 72%;
  border: 1px solid ${ink};
  border-radius: 3px;
  background: rgba(181, 64, 47, 0.92);
  color: var(--anc-color-gold-bright);
  box-shadow: 0 0 6px rgba(255, 216, 77, 0.85);
}

@keyframes anc-boss-seal-glow {
  0%, 100% { filter: brightness(0.96); }
  50% { filter: brightness(1.22); }
}

/* Traveler Overworld Sprite + Crisp Golden Ring */
.anc-tile--player {
  z-index: 4;
  overflow: visible;
}
.anc-tile__player-ring {
  position: absolute;
  inset: 6%;
  pointer-events: none;
  border-radius: 999px;
  border: 2px solid var(--anc-color-gold-bright);
  background: radial-gradient(circle at 50% 62%, rgba(255, 225, 125, 0.38) 0%, rgba(30, 23, 46, 0.32) 70%, transparent 100%);
  box-shadow:
    0 0 0 1px ${ink},
    0 0 6px rgba(255, 216, 77, 0.9);
  animation: anc-player-ring-glow 1.8s steps(2) infinite;
}
.anc-tile__player-sprite {
  position: absolute;
  left: -4%;
  top: -8%;
  width: 108%;
  height: 108%;
  object-fit: contain;
  image-rendering: pixelated;
  image-rendering: crisp-edges;
  pointer-events: none;
  user-select: none;
  filter:
    drop-shadow(0 1px 0 #1E172E)
    drop-shadow(1px 0 0 #1E172E)
    drop-shadow(-1px 0 0 #1E172E)
    drop-shadow(0 2px 2px rgba(30, 23, 46, 0.55));
  animation: anc-traveler-bob 1.1s steps(2) infinite;
}

@keyframes anc-player-ring-glow {
  0%, 100% { opacity: 0.86; }
  50% { opacity: 1; }
}
@keyframes anc-traveler-bob {
  0%, 100% { transform: translateY(0); }
  50% { transform: translateY(-2px); }
}

/* ==========================================================================
   Right Explorer Control Deck (Compass Rose + Visual Tile Legend)
   ========================================================================== */
.anc-overworld-deck {
  display: grid;
  gap: var(--anc-space-md);
}

.anc-deck-panel {
  padding: var(--anc-space-md);
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background: linear-gradient(180deg, var(--anc-color-stone-light) 0%, var(--anc-color-stone) 100%);
  box-shadow:
    inset 0 2px 0 rgba(255, 255, 255, 0.55),
    inset 0 -2px 0 var(--anc-color-stone-dark),
    0 3px 0 var(--anc-color-stone-shadow);
}
.anc-deck-panel--parchment {
  background: linear-gradient(180deg, var(--anc-color-parchment-light) 0%, var(--anc-color-parchment) 100%);
  box-shadow:
    inset 0 2px 0 var(--anc-color-white),
    inset 0 -2px 0 var(--anc-color-parchment-deep),
    0 3px 0 var(--anc-color-stone-shadow);
}
.anc-deck-panel__title {
  display: flex;
  align-items: center;
  gap: var(--anc-space-xs);
  margin: 0 0 var(--anc-space-sm);
  padding-bottom: var(--anc-space-xs);
  border-bottom: 2px solid var(--anc-color-stone-dark);
  font-family: var(--anc-font-heading);
  font-size: 0.92rem;
  font-weight: 800;
  letter-spacing: 0.03em;
  color: ${ink};
}
.anc-deck-panel--parchment .anc-deck-panel__title {
  border-bottom-color: var(--anc-color-parchment-deep);
}

.anc-deck-compass-wrap {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--anc-space-sm);
}

/* ==========================================================================
   Carved-Stone & Gilded 8-Way Compass Rose D-Pad (ArrowPad)
   ========================================================================== */
.anc-compass {
  position: relative;
  display: inline-grid;
  grid-template-columns: repeat(3, 52px);
  grid-template-rows: repeat(3, 52px);
  gap: 6px;
  place-items: center;
  padding: 12px;
  border: 3px solid ${ink};
  border-radius: 16px;
  background: radial-gradient(
    circle at 50% 35%,
    var(--anc-color-parchment-light) 0%,
    var(--anc-color-stone-light) 44%,
    var(--anc-color-stone-dark) 100%
  );
  box-shadow:
    inset 0 0 0 2px var(--anc-color-sunlight),
    inset 0 0 0 4px var(--anc-color-timber-dark),
    0 4px 0 var(--anc-color-stone-shadow);
}
.anc-compass--disabled {
  filter: saturate(0.6);
}

.anc-compass__slot {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 52px;
  height: 52px;
}

.anc-button.anc-compass__btn {
  width: 50px;
  height: 50px;
  min-width: var(--anc-tap);
  min-height: var(--anc-tap);
  padding: 0;
  border-radius: 8px;
}
.anc-button.anc-compass__btn--cardinal {
  background: linear-gradient(
    180deg,
    var(--anc-color-gold-bright) 0%,
    var(--anc-color-sunlight) 64%,
    var(--anc-color-sunlight-deep) 100%
  );
  color: ${ink};
  box-shadow:
    inset 0 2px 0 rgba(255, 255, 255, 0.72),
    inset 0 -3px 0 rgba(163, 106, 18, 0.45),
    0 3px 0 ${ink};
}
.anc-button.anc-compass__btn--diagonal {
  width: 46px;
  height: 46px;
  border-radius: 10px;
  background: linear-gradient(
    180deg,
    var(--anc-color-parchment-light) 0%,
    var(--anc-color-parchment) 65%,
    var(--anc-color-parchment-deep) 100%
  );
  color: var(--anc-color-timber-dark);
  box-shadow:
    inset 0 2px 0 rgba(255, 255, 255, 0.75),
    inset 0 -2px 0 rgba(110, 74, 46, 0.28),
    0 2px 0 ${ink};
}

.anc-compass__jewel {
  grid-row: 2;
  grid-column: 2;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  border: 2px solid ${ink};
  border-radius: 999px;
  background: radial-gradient(
    circle at 38% 32%,
    var(--anc-color-timber-light) 0%,
    var(--anc-color-timber-dark) 72%,
    ${ink} 100%
  );
  box-shadow:
    inset 0 0 0 2px var(--anc-color-sunlight),
    0 2px 0 ${ink};
  color: var(--anc-color-gold-bright);
}
.anc-compass--disabled .anc-compass__jewel {
  color: var(--anc-color-ember);
}

.anc-compass__hint {
  margin: 0;
  font-size: 0.8rem;
  line-height: 1.4;
  color: var(--anc-color-ink-soft);
  text-align: center;
}

/* Visual Tile Legend with Real Mini Tile Thumbnails */
.anc-legend-markers {
  display: flex;
  flex-wrap: wrap;
  gap: var(--anc-space-xs);
  margin: 0 0 var(--anc-space-sm);
  padding: 0;
  list-style: none;
}
.anc-legend-markers__chip {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 3px 7px;
  border: 2px solid var(--anc-color-stone-dark);
  border-radius: var(--anc-radius-sm);
  background: var(--anc-color-parchment-light);
  font-size: 0.78rem;
  font-weight: 700;
  color: ${ink};
}

.anc-legend-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 6px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.anc-legend__item {
  display: flex;
  align-items: center;
  gap: 7px;
  padding: 4px 6px;
  border: 2px solid var(--anc-color-parchment-deep);
  border-radius: var(--anc-radius-sm);
  background: rgba(251, 243, 222, 0.82);
  min-width: 0;
}
.anc-legend__item--blocked {
  border-color: var(--anc-color-stone-dark);
  background: rgba(207, 198, 180, 0.45);
}
.anc-legend__thumb {
  width: 24px;
  height: 24px;
  flex: none;
  border: 2px solid ${ink};
  border-radius: 2px;
  object-fit: cover;
  image-rendering: pixelated;
  image-rendering: crisp-edges;
  display: block;
}
.anc-legend__thumb--sprite {
  background: var(--anc-color-stone-light);
  object-fit: contain;
}
.anc-legend__thumb--boss {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background: var(--anc-color-ember);
  color: var(--anc-color-gold-bright);
}
.anc-legend__text {
  font-size: 0.76rem;
  line-height: 1.25;
  color: ${ink};
  font-weight: 700;
  min-width: 0;
  overflow-wrap: break-word;
}
.anc-legend__symbol {
  font-family: var(--anc-font-pixel);
  font-size: 0.68rem;
  color: var(--anc-color-timber);
}
.anc-legend__blocked {
  color: var(--anc-color-ember);
  font-weight: 800;
}

/* ==========================================================================
   One-Island Cartographer's Atlas (WorldMapCard)
   ========================================================================== */
.anc-atlas-layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--anc-space-lg);
  align-items: start;
}
@media (min-width: 860px) {
  .anc-atlas-layout {
    grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr);
  }
}

.anc-atlas-chart {
  padding: var(--anc-space-md);
  border: 3px solid ${ink};
  border-radius: var(--anc-radius-md);
  background:
    linear-gradient(90deg, rgba(59, 110, 168, 0.12) 1px, transparent 1px),
    linear-gradient(180deg, rgba(59, 110, 168, 0.12) 1px, transparent 1px),
    radial-gradient(circle at 38% 54%, rgba(246, 231, 193, 0.65) 0%, rgba(193, 217, 224, 0.78) 68%, rgba(140, 179, 200, 0.88) 100%);
  background-size: 24px 24px, 24px 24px, 100% 100%;
  box-shadow:
    inset 0 0 0 2px var(--anc-color-parchment-light),
    inset 0 0 0 4px var(--anc-color-timber),
    0 4px 0 var(--anc-color-stone-shadow);
}
.anc-atlas-chart__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--anc-space-sm);
  margin-bottom: var(--anc-space-sm);
  padding-bottom: var(--anc-space-xs);
  border-bottom: 2px dashed rgba(110, 74, 46, 0.45);
}
.anc-atlas-chart__caption {
  font-family: var(--anc-font-heading);
  font-size: 0.88rem;
  font-weight: 800;
  letter-spacing: 0.04em;
  color: ${ink};
}
.anc-atlas-chart__compass {
  font-family: var(--anc-font-pixel);
  font-size: 0.66rem;
  padding: 2px 6px;
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background: var(--anc-color-parchment-light);
  color: var(--anc-color-timber-dark);
}

.anc-atlas-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
}

.anc-button.anc-atlas-cell {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: stretch;
  justify-content: space-between;
  gap: 4px;
  min-height: 92px;
  width: 100%;
  padding: 8px;
  text-align: left;
  border-radius: var(--anc-radius-sm);
}
.anc-button.anc-atlas-cell--uncharted {
  align-items: center;
  justify-content: center;
  text-align: center;
  background: rgba(234, 211, 160, 0.35);
  border-style: dashed;
  border-color: rgba(74, 63, 92, 0.45);
  color: var(--anc-color-ink-soft);
  font-family: var(--anc-font-pixel);
  font-size: 0.68rem;
  opacity: 0.72;
}
.anc-button.anc-atlas-cell--region-1 {
  background: linear-gradient(180deg, #EDF7E4 0%, #D7ECC9 100%);
  border-color: ${ink};
  box-shadow: inset 0 3px 0 var(--anc-color-moss), 0 3px 0 ${ink};
}
.anc-button.anc-atlas-cell--region-1::before {
  content: "";
  position: absolute;
  left: -10px;
  top: 50%;
  transform: translateY(-50%);
  width: 10px;
  height: 10px;
  background: var(--anc-color-sunlight);
  border-top: 2px solid ${ink};
  border-bottom: 2px solid ${ink};
  pointer-events: none;
  z-index: 2;
}
.anc-button.anc-atlas-cell--region-2 {
  background: linear-gradient(180deg, #F8ECE6 0%, #EAD3C4 100%);
  border-color: ${ink};
  box-shadow: inset 0 3px 0 var(--anc-color-ember), 0 3px 0 ${ink};
}
.anc-button.anc-atlas-cell--region-2::before {
  content: "";
  position: absolute;
  top: -10px;
  left: 50%;
  transform: translateX(-50%);
  width: 10px;
  height: 10px;
  background: var(--anc-color-ember);
  border-left: 2px solid ${ink};
  border-right: 2px solid ${ink};
  pointer-events: none;
  z-index: 2;
}
.anc-button.anc-atlas-cell--locked-region {
  background: linear-gradient(180deg, #ECE4F4 0%, #D9CCE8 100%);
  border-color: ${ink};
  box-shadow: inset 0 3px 0 var(--anc-color-plum), 0 3px 0 ${ink};
}
.anc-button.anc-atlas-cell[aria-pressed="true"] {
  outline: 3px solid var(--anc-color-sunlight);
  outline-offset: 1px;
  box-shadow:
    inset 0 0 0 2px var(--anc-color-gold-bright),
    0 3px 0 ${ink};
}
@media (hover: hover) {
  .anc-button.anc-atlas-cell:not(:disabled):hover {
    filter: brightness(1.04);
    transform: translateY(-1px);
  }
}

.anc-atlas-cell__top {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 4px;
}
@media (max-width: 520px) {
  .anc-atlas-grid { gap: 6px; }
  .anc-button.anc-atlas-cell { padding: 6px; min-height: 82px; }
  .anc-button.anc-atlas-cell--region-1::before { left: -8px; width: 8px; }
  .anc-button.anc-atlas-cell--region-2::before { top: -8px; height: 8px; }
}
.anc-atlas-cell__thumb {
  width: 24px;
  height: 24px;
  border: 2px solid ${ink};
  border-radius: 2px;
  image-rendering: pixelated;
  image-rendering: crisp-edges;
  display: block;
  flex: none;
}
.anc-atlas-cell__seal {
  font-family: var(--anc-font-pixel);
  font-size: 0.6rem;
  padding: 1px 5px;
  border: 1px solid ${ink};
  border-radius: 2px;
  line-height: 1.3;
}
.anc-atlas-cell__seal--open {
  background: var(--anc-color-moss);
  color: var(--anc-color-white);
}
.anc-atlas-cell__seal--locked {
  background: var(--anc-color-mystery-bg);
  color: var(--anc-color-gold-bright);
}
.anc-atlas-cell__name {
  font-family: var(--anc-font-heading);
  font-size: 0.82rem;
  font-weight: 800;
  line-height: 1.2;
  color: ${ink};
}
.anc-atlas-cell__sub {
  font-size: 0.7rem;
  font-weight: 700;
  color: var(--anc-color-ink-soft);
  line-height: 1.2;
}
.anc-atlas-cell__you {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  color: var(--anc-color-gold-border);
  font-weight: 900;
}

/* Selected Region Dossier & 3x3 Visited-Map Mini-Grid */
.anc-atlas-dossier {
  display: grid;
  gap: var(--anc-space-sm);
  padding: var(--anc-space-md);
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background: linear-gradient(180deg, var(--anc-color-parchment-light) 0%, var(--anc-color-parchment) 100%);
  box-shadow:
    inset 0 2px 0 var(--anc-color-white),
    inset 0 -2px 0 var(--anc-color-parchment-deep),
    0 3px 0 var(--anc-color-stone-shadow);
}
.anc-atlas-dossier__header {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--anc-space-xs);
  padding-bottom: var(--anc-space-xs);
  border-bottom: 2px solid var(--anc-color-parchment-deep);
}
.anc-atlas-dossier__title {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--anc-space-xs);
  margin: 0;
  font-family: var(--anc-font-heading);
  font-size: 1.05rem;
  font-weight: 800;
  color: ${ink};
}
.anc-atlas-dossier__biome {
  font-family: var(--anc-font-pixel);
  font-size: 0.66rem;
  color: var(--anc-color-ink-soft);
}

.anc-atlas-gate {
  display: flex;
  align-items: flex-start;
  gap: var(--anc-space-sm);
  margin: 0;
  padding: var(--anc-space-sm);
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background: linear-gradient(180deg, var(--anc-color-mystery-edge) 0%, var(--anc-color-mystery-bg) 100%);
  color: var(--anc-color-parchment-light);
  font-size: 0.84rem;
  font-weight: 700;
  box-shadow: inset 0 0 0 1px rgba(255, 216, 77, 0.35);
}

.anc-minimap-frame {
  width: 100%;
  max-width: 272px;
  padding: 6px;
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background: var(--anc-color-timber-dark);
  box-shadow: inset 0 0 0 2px var(--anc-color-sunlight-deep), 0 3px 0 var(--anc-color-stone-shadow);
}
.anc-minimap-grid {
  gap: 4px;
}

.anc-minimap-cell {
  position: relative;
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  border: 2px solid ${ink};
  border-radius: 3px;
  overflow: hidden;
  text-align: center;
}
.anc-minimap-cell__bg {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  image-rendering: pixelated;
  image-rendering: crisp-edges;
  opacity: 0.88;
  pointer-events: none;
}
.anc-minimap-cell__scrim {
  position: relative;
  z-index: 1;
  display: inline-flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  padding: 2px 5px;
  border-radius: 3px;
  background: rgba(30, 23, 46, 0.72);
  color: var(--anc-color-parchment-light);
  font-family: var(--anc-font-pixel);
  font-size: 0.62rem;
  line-height: 1.2;
}
.anc-minimap-cell--current {
  border-color: var(--anc-color-gold-bright);
  box-shadow: inset 0 0 0 2px var(--anc-color-sunlight), 0 0 0 1px ${ink};
}
.anc-minimap-cell--current .anc-minimap-cell__scrim {
  background: rgba(30, 23, 46, 0.82);
  color: var(--anc-color-gold-bright);
}
.anc-minimap-cell__sprite {
  width: 24px;
  height: 24px;
  object-fit: contain;
  image-rendering: pixelated;
  image-rendering: crisp-edges;
  display: block;
}
.anc-minimap-cell--boss {
  border-color: var(--anc-color-ember);
  box-shadow: inset 0 0 0 2px var(--anc-color-gold-bright);
}
.anc-minimap-cell--boss .anc-minimap-cell__scrim {
  background: rgba(181, 64, 47, 0.9);
  color: var(--anc-color-gold-bright);
}
.anc-minimap-cell--unseen {
  background: linear-gradient(180deg, var(--anc-color-mystery-edge) 0%, var(--anc-color-mystery-bg) 100%);
  color: var(--anc-color-ex-gleam);
}
.anc-minimap-cell--unseen .anc-minimap-cell__q {
  font-family: var(--anc-font-pixel);
  font-size: 1rem;
  font-weight: 700;
  color: var(--anc-color-ex-gleam);
}
.anc-minimap-cell__coord {
  position: absolute;
  top: 2px;
  left: 3px;
  z-index: 2;
  font-family: var(--anc-font-pixel);
  font-size: 0.55rem;
  color: var(--anc-color-parchment-light);
  text-shadow: 0 1px 0 ${ink}, 1px 0 0 ${ink};
}

.anc-atlas-legend {
  margin: 0;
  font-size: 0.8rem;
  font-weight: 700;
  color: var(--anc-color-ink-soft);
}
.anc-atlas-tip {
  margin: 0;
  padding: var(--anc-space-xs) var(--anc-space-sm);
  border-left: 3px solid var(--anc-color-sky);
  background: rgba(59, 110, 168, 0.1);
  border-radius: 2px;
  font-size: 0.82rem;
  font-weight: 600;
  color: ${ink};
}

/* Fast-Travel Confirmation & Route Tray */
.anc-travel-confirm {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--anc-space-sm);
  margin: 0;
  padding: var(--anc-space-sm) var(--anc-space-md);
  border: 2px solid var(--anc-color-gold-border);
  border-radius: var(--anc-radius-sm);
  background: linear-gradient(180deg, var(--anc-color-white) 0%, var(--anc-color-parchment-light) 100%);
  box-shadow: inset 0 0 0 2px var(--anc-color-sunlight), 0 3px 0 var(--anc-color-gold-border);
  font-size: 0.88rem;
  font-weight: 700;
  color: ${ink};
}
.anc-travel-routes {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

/* Reduced Motion Accessibility */
@media (prefers-reduced-motion: reduce) {
  .anc-encounter-banner__crest,
  .anc-tile--wild::after,
  .anc-tile--shallow::after,
  .anc-tile--deep-water::after,
  .anc-tile--deep-lava::after,
  .anc-tile__boss-aura,
  .anc-tile__player-ring,
  .anc-tile__player-sprite {
    animation: none;
  }
}
`;

/** Injects the Daylight Shrine overworld stylesheet once per WorldScreen mount. */
export function WorldScreenStyles() {
  return createElement("style", {
    "data-ancestra-world-screen": "",
    dangerouslySetInnerHTML: { __html: worldScreenCss },
  });
}
