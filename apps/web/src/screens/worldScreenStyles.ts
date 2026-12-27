import { createElement } from "react";

// Daylight Shrine Overworld & Cartographer's Atlas styles and biome helpers (#95, #294, D-82, D-83).
// Mounted once inside WorldScreen so the full-screen 15x15 pixel overworld, floating in-world HUD,
// semi-translucent 8-way compass rose, Terrain Key popover, and Island Atlas overlay share the
// exact Artsy Option 3 sunlit shrine aesthetic without colliding with ui-kit classes.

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
    islandTitle: "Sunlit Coast",
    terrainTag: "Coastal Meadow & Sea",
    deepKind: "water",
    wildKind: "grass",
    accentVar: "var(--anc-color-moss)",
    softVar: "var(--anc-color-class-briaroth-soft)",
  },
  "region-2": {
    id: "region-2",
    islandTitle: "Volcanic Ridge",
    terrainTag: "Ashen Slopes & Basalt",
    deepKind: "lava",
    wildKind: "cinder",
    accentVar: "var(--anc-color-ember)",
    softVar: "var(--anc-color-class-emberoth-soft)",
  },
  "locked-region": {
    id: "locked-region",
    islandTitle: "Magma Caldera",
    terrainTag: "Obsidian Core & Lava",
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
 * region label, or world region grid cell. Supports both Kristian's #400 region names
 * (Wakeshore, Cinderback, Underglow) and current develop names (Awakening Coast, Volcano Slopes,
 * Inside the Volcano, Region 1/2/3).
 */
export function resolveBiomeId(input: {
  regionId?: string | null;
  regionLabel?: string | null;
  regionCell?: { x: number; y: number } | null;
}): BiomeId {
  const { regionId, regionLabel, regionCell } = input;
  const id = (regionId ?? "").trim().toLowerCase();
  if (id === "region-1" || id === "wakeshore" || id === "awakening-coast") return "region-1";
  if (id === "region-2" || id === "cinderback" || id === "volcano-slopes") return "region-2";
  if (id === "locked-region" || id === "underglow" || id === "inside-the-volcano") return "locked-region";

  const label = (regionLabel ?? "").toLowerCase();
  if (/underglow|locked|region\s*3|inside|caldera|core|obsidian|depths/.test(label)) return "locked-region";
  if (/cinderback|region\s*2|slope|ash|volcano|basalt|cinder/.test(label)) return "region-2";
  if (/wakeshore|region\s*1|coast|awakening|beach|shore|grove/.test(label)) return "region-1";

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
   Full-Screen Immersive RPG Overworld Viewport & Atmospheric Biome Framing
   ========================================================================== */
.anc-frame__main:has(> .anc-world-viewport) {
  padding: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.anc-world-viewport {
  position: relative;
  width: 100%;
  flex: 1 1 auto;
  min-height: calc(100dvh - 56px);
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  isolation: isolate;
  box-sizing: border-box;
}
.anc-world-viewport *,
.anc-world-viewport *::before,
.anc-world-viewport *::after {
  box-sizing: border-box;
}

@media (max-width: 767px) {
  .anc-frame:has(.anc-frame__nav) .anc-world-viewport {
    min-height: calc(100dvh - 116px);
  }
}
@media (min-width: 768px) and (max-width: 1023px) {
  .anc-frame:has(.anc-frame__nav) .anc-world-viewport {
    min-height: calc(100dvh - 112px);
  }
}

.anc-world-viewport::before {
  content: "";
  position: absolute;
  inset: 0;
  pointer-events: none;
  z-index: 0;
  background-image:
    linear-gradient(90deg, rgba(251, 243, 222, 0.045) 1px, transparent 1px),
    linear-gradient(180deg, rgba(251, 243, 222, 0.045) 1px, transparent 1px);
  background-size: 24px 24px;
}

.anc-world-viewport--region-1 {
  background:
    radial-gradient(ellipse 74% 64% at 50% 46%, rgba(242, 179, 61, 0.22) 0%, transparent 66%),
    radial-gradient(circle at 16% 84%, rgba(63, 122, 51, 0.36) 0%, transparent 52%),
    radial-gradient(circle at 84% 22%, rgba(59, 110, 168, 0.42) 0%, transparent 56%),
    linear-gradient(180deg, #1F4E69 0%, #245B56 50%, #1B3B34 100%);
}
.anc-world-viewport--region-2 {
  background:
    radial-gradient(ellipse 72% 62% at 50% 60%, rgba(242, 138, 61, 0.26) 0%, transparent 62%),
    radial-gradient(circle at 18% 82%, rgba(181, 64, 47, 0.4) 0%, transparent 54%),
    radial-gradient(circle at 82% 20%, rgba(110, 74, 46, 0.38) 0%, transparent 52%),
    linear-gradient(180deg, #2A2026 0%, #3E2422 52%, #23151B 100%);
}
.anc-world-viewport--locked-region {
  background:
    radial-gradient(ellipse 70% 62% at 50% 50%, rgba(145, 92, 224, 0.3) 0%, transparent 64%),
    radial-gradient(circle at 22% 80%, rgba(255, 166, 61, 0.24) 0%, transparent 50%),
    radial-gradient(circle at 80% 24%, rgba(107, 79, 160, 0.44) 0%, transparent 54%),
    linear-gradient(180deg, #1B152A 0%, #2B1D42 52%, #181024 100%);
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
.anc-world-loading-card {
  position: relative;
  z-index: 2;
  display: inline-flex;
  align-items: center;
  gap: var(--anc-space-sm);
  padding: var(--anc-space-md) var(--anc-space-lg);
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-md);
  background: rgba(251, 243, 222, 0.94);
  color: ${ink};
  font-family: var(--anc-font-heading);
  font-weight: 800;
  box-shadow:
    inset 0 2px 0 var(--anc-color-white),
    inset 0 -2px 0 var(--anc-color-parchment-deep),
    0 6px 20px rgba(15, 10, 26, 0.45);
}

/* ==========================================================================
   Edge-to-Edge 15x15 Pixel World Stage & Slim Gilded Shrine Bezel
   ========================================================================== */
.anc-world-stage {
  position: absolute;
  inset: 0;
  z-index: 1;
  container-type: size;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 10px;
  overflow: hidden;
}

.anc-world-board {
  position: relative;
  width: min(100%, calc(100dvh - 76px));
  width: min(100cqw, 100cqh);
  aspect-ratio: 1;
  max-width: 100%;
  max-height: 100%;
  padding: 5px;
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-md);
  background: linear-gradient(
    180deg,
    var(--anc-color-timber-light) 0%,
    var(--anc-color-timber) 20%,
    var(--anc-color-timber-dark) 100%
  );
  box-shadow:
    inset 0 0 0 2px var(--anc-color-sunlight),
    0 14px 40px rgba(15, 10, 26, 0.58),
    0 0 0 1px rgba(255, 225, 125, 0.24);
}
.anc-world-board__inner {
  position: relative;
  width: 100%;
  height: 100%;
  border: 2px solid ${ink};
  border-radius: 2px;
  background: ${ink};
  overflow: hidden;
}

@media (max-width: 767px) {
  .anc-world-stage {
    padding: 0;
  }
  .anc-world-board {
    border-radius: 0;
    border-left: 0;
    border-right: 0;
    padding: 3px 0;
  }
  .anc-world-board__inner {
    border-left: 0;
    border-right: 0;
    border-radius: 0;
  }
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
  height: 100%;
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

/* Entrance & Side Entrance Shrine Beacon Overlays */
.anc-tile--entrance {
  z-index: 1;
}
.anc-tile__entrance-rim {
  position: absolute;
  inset: 1px;
  pointer-events: none;
  border: 1px solid rgba(255, 225, 125, 0.85);
  box-shadow: inset 0 0 4px rgba(242, 179, 61, 0.65);
}
.anc-tile--side-entrance {
  z-index: 1;
}
.anc-tile__side-entrance-rim {
  position: absolute;
  inset: 1px;
  pointer-events: none;
  border: 1px dashed rgba(255, 225, 125, 0.78);
  box-shadow: inset 0 0 4px rgba(59, 110, 168, 0.55);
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
   In-World Floating Minimalist RPG HUD Topbar & Action Dock
   ========================================================================== */
.anc-world-topbar {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  z-index: 10;
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px;
  padding: 10px 12px;
  pointer-events: none;
}

.anc-world-hud-float {
  pointer-events: auto;
  display: flex;
  flex-direction: column;
  gap: 5px;
  max-width: min(410px, 100%);
  padding: 7px 10px;
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-md);
  background: rgba(251, 243, 222, 0.88);
  backdrop-filter: blur(8px);
  box-shadow:
    inset 0 2px 0 rgba(255, 255, 255, 0.65),
    0 4px 12px rgba(15, 10, 26, 0.36);
}
.anc-world-hud-float--region-1 {
  border-top: 4px solid var(--anc-color-moss);
}
.anc-world-hud-float--region-2 {
  border-top: 4px solid var(--anc-color-ember);
}
.anc-world-hud-float--locked-region {
  border-top: 4px solid var(--anc-color-plum);
}

.anc-world-hud__title-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}
.anc-world-hud__region {
  margin: 0;
  font-family: var(--anc-font-heading);
  font-size: 0.98rem;
  font-weight: 800;
  letter-spacing: 0.03em;
  line-height: 1.2;
  color: ${ink};
}
.anc-world-hud__biome {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 2px 7px;
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background: var(--anc-color-parchment-light);
  font-family: var(--anc-font-pixel);
  font-size: 0.62rem;
  font-weight: 700;
  color: ${ink};
  box-shadow: 0 2px 0 rgba(30, 23, 46, 0.32);
}
.anc-world-hud__biome-swatch {
  width: 14px;
  height: 14px;
  border: 1px solid ${ink};
  image-rendering: pixelated;
  image-rendering: crisp-edges;
  display: block;
  flex: none;
}

.anc-world-hud__badges {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px;
  margin: 0;
}
.anc-world-hud__badges .anc-badge {
  font-size: 0.68rem;
  padding: 2px 6px;
}

/* Top-Right Floating In-World Tool Dock */
.anc-world-dock {
  pointer-events: auto;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: 6px;
  margin-left: auto;
}

.anc-world-toolbtn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-height: var(--anc-tap);
  min-width: var(--anc-tap);
  padding: 6px 10px;
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background: rgba(251, 243, 222, 0.9);
  backdrop-filter: blur(8px);
  color: ${ink};
  font-family: var(--anc-font-heading);
  font-size: 0.82rem;
  font-weight: 800;
  letter-spacing: 0.02em;
  line-height: 1;
  cursor: pointer;
  box-shadow:
    inset 0 2px 0 rgba(255, 255, 255, 0.72),
    inset 0 -2px 0 var(--anc-color-parchment-deep),
    0 3px 0 ${ink},
    0 5px 12px rgba(15, 10, 26, 0.34);
  transition: transform 60ms steps(1), background-color 90ms ease, opacity 120ms ease;
}
.anc-world-toolbtn--subtle {
  background: rgba(246, 231, 193, 0.78);
  color: var(--anc-color-ink-soft);
}
.anc-world-toolbtn--active {
  background: linear-gradient(
    180deg,
    var(--anc-color-gold-bright) 0%,
    var(--anc-color-sunlight) 64%,
    var(--anc-color-sunlight-deep) 100%
  );
  color: ${ink};
  box-shadow:
    inset 0 2px 0 rgba(255, 255, 255, 0.78),
    inset 0 -2px 0 rgba(163, 106, 18, 0.48),
    0 3px 0 ${ink};
}
@media (hover: hover) {
  .anc-world-toolbtn:hover {
    background: var(--anc-color-parchment-light);
    color: ${ink};
    transform: translateY(-1px);
  }
  .anc-world-toolbtn--active:hover {
    background: linear-gradient(
      180deg,
      var(--anc-color-gold-bright) 0%,
      var(--anc-color-sunlight) 64%,
      var(--anc-color-sunlight-deep) 100%
    );
  }
}
.anc-world-toolbtn:active {
  transform: translateY(1px);
}
.anc-world-toolbtn:focus-visible {
  outline: 3px solid var(--anc-color-gold-bright);
  outline-offset: 2px;
}

.anc-world-kbd {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 18px;
  height: 18px;
  padding: 0 4px;
  border: 1px solid ${ink};
  border-radius: 3px;
  background: rgba(30, 23, 46, 0.84);
  color: var(--anc-color-gold-bright);
  font-family: var(--anc-font-pixel);
  font-size: 0.58rem;
  font-weight: 700;
  line-height: 1;
}

@media (max-width: 520px) {
  .anc-world-topbar {
    padding: 8px;
    gap: 6px;
  }
  .anc-world-hud-float {
    width: 100%;
    max-width: 100%;
    padding: 6px 8px;
  }
  .anc-world-hud__region {
    font-size: 0.9rem;
  }
  .anc-world-toolbtn {
    padding: 6px 8px;
    font-size: 0.76rem;
    gap: 4px;
  }
  .anc-world-kbd {
    display: none;
  }
}

/* ==========================================================================
   Floating In-World Compass Rose (ArrowPad) & Bottom-Left Status / Hint Bar
   ========================================================================== */
.anc-world-pad-dock {
  position: absolute;
  right: 14px;
  bottom: 14px;
  z-index: 9;
  display: flex;
  flex-direction: column;
  align-items: flex-end;
}

.anc-compass {
  position: relative;
  display: inline-grid;
  grid-template-columns: repeat(3, 48px);
  grid-template-rows: repeat(3, 48px);
  gap: 5px;
  place-items: center;
  padding: 10px;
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
.anc-compass--floating {
  grid-template-columns: repeat(3, 44px);
  grid-template-rows: repeat(3, 44px);
  gap: 4px;
  padding: 8px;
  border-width: 2px;
  border-radius: 18px;
  background: radial-gradient(
    circle at 50% 35%,
    rgba(251, 243, 222, 0.84) 0%,
    rgba(226, 218, 203, 0.72) 52%,
    rgba(110, 74, 46, 0.78) 100%
  );
  backdrop-filter: blur(6px);
  box-shadow:
    inset 0 0 0 2px rgba(242, 179, 61, 0.85),
    0 6px 18px rgba(15, 10, 26, 0.42);
  opacity: 0.74;
  transition: opacity 140ms ease, transform 140ms ease;
}
@media (hover: hover) {
  .anc-compass--floating:hover,
  .anc-compass--floating:focus-within {
    opacity: 1;
  }
}
@media (hover: none) {
  .anc-compass--floating {
    opacity: 0.9;
  }
}
.anc-compass--disabled {
  filter: saturate(0.55);
  opacity: 0.52;
}

.anc-compass__slot {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 48px;
  height: 48px;
}
.anc-compass--floating .anc-compass__slot {
  width: 44px;
  height: 44px;
}

.anc-button.anc-compass__btn {
  width: 46px;
  height: 46px;
  min-width: var(--anc-tap);
  min-height: var(--anc-tap);
  padding: 0;
  border-radius: 8px;
}
.anc-compass--floating .anc-button.anc-compass__btn {
  width: 44px;
  height: 44px;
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
    0 2px 0 ${ink};
}
.anc-button.anc-compass__btn--diagonal {
  width: 44px;
  height: 44px;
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
  width: 38px;
  height: 38px;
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

/* Bottom-Left RPG Toast Status & Keyboard Hint */
.anc-world-bottom-left {
  position: absolute;
  left: 12px;
  bottom: 14px;
  z-index: 9;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 6px;
  max-width: min(360px, calc(100% - 196px));
  pointer-events: none;
}
.anc-world-bottom-left--wide {
  max-width: min(460px, calc(100% - 24px));
}

.anc-world-status {
  margin: 0;
  min-height: 1.45em;
  font-size: 0.86rem;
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
.anc-world-status--toast {
  pointer-events: auto;
  min-height: 0;
}
.anc-world-status--toast:empty {
  visibility: hidden;
  height: 0;
  padding: 0;
  border: 0;
  overflow: hidden;
}
.anc-world-status--toast:not(:empty) {
  padding: 7px 11px;
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background: rgba(251, 243, 222, 0.94);
  backdrop-filter: blur(6px);
  color: ${ink};
  box-shadow:
    inset 4px 0 0 var(--anc-color-sunlight),
    0 4px 12px rgba(15, 10, 26, 0.42);
}

.anc-world-hint {
  margin: 0;
  padding: 4px 9px;
  border: 1px solid rgba(255, 225, 125, 0.35);
  border-radius: var(--anc-radius-sm);
  background: rgba(30, 23, 46, 0.72);
  backdrop-filter: blur(4px);
  color: var(--anc-color-parchment-light);
  font-size: 0.74rem;
  font-weight: 700;
  line-height: 1.3;
  text-shadow: 0 1px 0 ${ink};
}

@media (max-width: 520px) {
  .anc-world-pad-dock {
    right: 8px;
    bottom: 10px;
  }
  .anc-world-bottom-left {
    left: 8px;
    bottom: 10px;
    max-width: calc(100% - 184px);
  }
  .anc-world-hint {
    font-size: 0.68rem;
    padding: 3px 7px;
  }
}

/* ==========================================================================
   Dramatic Floating Wild Encounter, Boss Offer & Contest Overlays
   ========================================================================== */
.anc-world-encounter-dock {
  position: absolute;
  left: 50%;
  bottom: 18px;
  transform: translateX(-50%);
  z-index: 15;
  width: min(560px, calc(100% - 20px));
}

.anc-encounter-banner {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--anc-space-md);
  margin: 0;
  padding: var(--anc-space-sm) var(--anc-space-md);
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-md);
  background: linear-gradient(180deg, rgba(255, 243, 225, 0.97) 0%, rgba(251, 224, 212, 0.96) 100%);
  backdrop-filter: blur(8px);
  box-shadow:
    inset 0 0 0 2px var(--anc-color-ember),
    inset 0 0 0 4px var(--anc-color-sunlight),
    0 4px 0 ${ink},
    0 12px 30px rgba(15, 10, 26, 0.55);
}
.anc-encounter-banner--boss {
  background: linear-gradient(180deg, rgba(255, 246, 224, 0.98) 0%, rgba(246, 221, 189, 0.97) 100%);
  box-shadow:
    inset 0 0 0 2px var(--anc-color-gold-border),
    inset 0 0 0 4px var(--anc-color-gold-bright),
    0 4px 0 ${ink},
    0 12px 32px rgba(15, 10, 26, 0.58);
}
.anc-encounter-banner--contest {
  background: linear-gradient(180deg, rgba(236, 228, 247, 0.97) 0%, rgba(221, 207, 238, 0.96) 100%);
  box-shadow:
    inset 0 0 0 2px var(--anc-color-plum),
    inset 0 0 0 4px var(--anc-color-parchment-light),
    0 4px 0 ${ink},
    0 12px 28px rgba(15, 10, 26, 0.5);
}
.anc-encounter-banner__lead {
  display: flex;
  align-items: center;
  gap: var(--anc-space-sm);
  flex: 1 1 240px;
  min-width: 0;
}
.anc-encounter-banner__text {
  display: flex;
  flex-direction: column;
  gap: 3px;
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
.anc-encounter-banner__crest--contest {
  background: linear-gradient(180deg, #7D5DB8 0%, var(--anc-color-plum) 100%);
  animation: none;
}
.anc-encounter-banner__copy {
  margin: 0;
  color: ${ink};
  font-size: 0.92rem;
  line-height: 1.4;
}
.anc-encounter-banner__copy strong {
  font-family: var(--anc-font-heading);
  color: var(--anc-color-ember);
}
.anc-encounter-banner--contest .anc-encounter-banner__copy strong {
  color: var(--anc-color-plum);
}
.anc-encounter-banner__cost {
  margin: 0;
  color: var(--anc-color-ink-soft);
  font-size: 0.82rem;
  font-weight: 700;
  line-height: 1.35;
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
   Floating Translucent Terrain Key Popover
   ========================================================================== */
.anc-world-key-popover {
  position: absolute;
  top: 64px;
  right: 12px;
  z-index: 16;
  width: min(340px, calc(100% - 24px));
  max-height: calc(100% - 84px);
  overflow-y: auto;
  padding: var(--anc-space-md);
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-md);
  background: linear-gradient(180deg, rgba(251, 243, 222, 0.95) 0%, rgba(246, 231, 193, 0.94) 100%);
  backdrop-filter: blur(10px);
  box-shadow:
    inset 0 2px 0 var(--anc-color-white),
    inset 0 -2px 0 var(--anc-color-parchment-deep),
    0 4px 0 ${ink},
    0 12px 28px rgba(15, 10, 26, 0.48);
}

@media (max-width: 520px) {
  .anc-world-key-popover {
    top: 112px;
    left: 8px;
    right: 8px;
    width: auto;
    max-height: calc(100% - 124px);
  }
}

.anc-world-popover__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--anc-space-xs);
  margin: 0 0 var(--anc-space-sm);
  padding-bottom: var(--anc-space-xs);
  border-bottom: 2px solid var(--anc-color-parchment-deep);
}
.anc-world-popover__title {
  display: inline-flex;
  align-items: center;
  gap: var(--anc-space-xs);
  margin: 0;
  font-family: var(--anc-font-heading);
  font-size: 0.95rem;
  font-weight: 800;
  letter-spacing: 0.03em;
  color: ${ink};
}

.anc-world-closebtn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 34px;
  height: 34px;
  min-width: 34px;
  min-height: 34px;
  padding: 0;
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background: var(--anc-color-parchment-light);
  color: ${ink};
  cursor: pointer;
  box-shadow: 0 2px 0 ${ink};
}
@media (hover: hover) {
  .anc-world-closebtn:hover {
    background: var(--anc-color-gold-bright);
  }
}
.anc-world-closebtn:focus-visible {
  outline: 3px solid var(--anc-color-gold-bright);
  outline-offset: 2px;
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
  background: rgba(251, 243, 222, 0.88);
  min-width: 0;
}
.anc-legend__item--blocked {
  border-color: var(--anc-color-stone-dark);
  background: rgba(207, 198, 180, 0.5);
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
.anc-legend__thumb--side {
  border-style: dashed;
  border-color: var(--anc-color-sky);
}
.anc-legend-note {
  margin: var(--anc-space-sm) 0 0;
  padding-top: var(--anc-space-xs);
  border-top: 1px dashed var(--anc-color-stone-dark);
  font-size: 0.74rem;
  font-weight: 600;
  line-height: 1.35;
  color: var(--anc-color-ink-soft);
}

/* ==========================================================================
   Floating In-World Island Atlas Overlay (WorldMapCard)
   ========================================================================== */
.anc-world-atlas-backdrop {
  position: absolute;
  inset: 0;
  z-index: 20;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 12px;
  background: rgba(30, 23, 46, 0.62);
  backdrop-filter: blur(4px);
}

.anc-world-atlas-panel {
  width: min(940px, 100%);
  max-height: 100%;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  border: 3px solid ${ink};
  border-radius: var(--anc-radius-md);
  background: linear-gradient(180deg, var(--anc-color-parchment-light) 0%, var(--anc-color-parchment) 100%);
  box-shadow:
    inset 0 0 0 2px var(--anc-color-sunlight),
    0 18px 46px rgba(15, 10, 26, 0.62);
}

.anc-world-atlas-panel__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--anc-space-sm);
  padding: 10px 14px;
  background: linear-gradient(
    180deg,
    var(--anc-color-timber-light) 0%,
    var(--anc-color-timber) 20%,
    var(--anc-color-timber-dark) 100%
  );
  color: var(--anc-color-parchment-light);
  border-bottom: 2px solid ${ink};
  box-shadow: inset 0 -2px 0 var(--anc-color-sunlight);
}
.anc-world-atlas-panel__title {
  display: inline-flex;
  align-items: center;
  gap: var(--anc-space-sm);
  margin: 0;
  font-family: var(--anc-font-heading);
  font-size: 1.05rem;
  font-weight: 800;
  letter-spacing: 0.04em;
  color: var(--anc-color-parchment-light);
  text-shadow: 0 2px 0 ${ink};
}
.anc-world-atlas-panel__actions {
  display: inline-flex;
  align-items: center;
  gap: var(--anc-space-sm);
}
.anc-world-atlas-panel__shortcut {
  font-family: var(--anc-font-pixel);
  font-size: 0.62rem;
  color: var(--anc-color-gold-bright);
  opacity: 0.9;
}
.anc-world-atlas-panel__body {
  padding: var(--anc-space-md);
  overflow-y: auto;
  overflow-x: hidden;
}

@media (max-width: 520px) {
  .anc-world-atlas-backdrop {
    padding: 8px;
  }
  .anc-world-atlas-panel__header {
    padding: 8px 10px;
  }
  .anc-world-atlas-panel__body {
    padding: var(--anc-space-sm);
  }
  .anc-world-atlas-panel__shortcut {
    display: none;
  }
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
@media (min-width: 820px) {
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
  min-width: 0;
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
  .anc-atlas-chart {
    padding: 10px;
  }
  .anc-atlas-grid { gap: 6px; }
  .anc-button.anc-atlas-cell { padding: 6px; min-height: 80px; }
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
  font-size: 0.58rem;
  padding: 1px 4px;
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
  font-size: 0.8rem;
  font-weight: 800;
  line-height: 1.2;
  color: ${ink};
  overflow-wrap: break-word;
}
.anc-atlas-cell__sub {
  font-size: 0.68rem;
  font-weight: 700;
  color: var(--anc-color-ink-soft);
  line-height: 1.2;
  overflow-wrap: break-word;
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
