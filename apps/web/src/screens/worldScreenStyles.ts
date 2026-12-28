import { createElement } from "react";
import { breakpoints } from "../ui-kit/tokens";

// Daylight Shrine Overworld & Cartographer's Atlas styles and biome helpers (#95, #171, #294, D-82, D-83).
// Mounted once inside WorldScreen so the full-screen 15x15 pixel overworld, floating in-world HUD,
// semi-translucent 8-way compass rose, Terrain Key popover, and Island Atlas overlay share the
// exact Artsy Option 3 sunlit shrine aesthetic without colliding with ui-kit classes.

/** Widest phone viewport: stops just under the tablet breakpoint (screens.md §1, #169, #171). */
export const WORLD_PHONE_MAX_WIDTH = `${breakpoints.tablet - 0.02}px`;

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
  background: var(--anc-board-backdrop, ${ink});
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
   Seamless 15x15 Connected Autotiling Canvas & Living Biome Shimmers
   ========================================================================== */
.anc-grid--art {
  position: relative;
  line-height: 0;
  gap: 0;
}
.anc-grid--layered {
  isolation: isolate;
}
.anc-grid__underlay {
  position: absolute;
  inset: 0;
  z-index: 0;
  pointer-events: none;
  overflow: hidden;
}
.anc-autotile-canvas {
  display: block;
  width: 100%;
  height: 100%;
  shape-rendering: geometricPrecision;
  pointer-events: none;
  user-select: none;
}
.anc-grid--overworld {
  width: 100%;
  height: 100%;
  aspect-ratio: 1;
}
.anc-grid--art .anc-grid__cell {
  position: relative;
  z-index: 1;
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

/* Clickable Adjacent Movement Highlight & Tactile Step Trigger */
.anc-tile--adjacent {
  z-index: 2;
}
.anc-tile__step-btn {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  padding: 0;
  border: 0;
  background: transparent;
  cursor: pointer;
  z-index: 3;
  transition: background-color 110ms ease, box-shadow 110ms ease;
}
.anc-tile__step-btn::before {
  content: "";
  position: absolute;
  inset: 14%;
  border-radius: 5px;
  border: 1.5px solid rgba(255, 232, 146, 0.34);
  box-shadow: inset 0 0 4px rgba(255, 225, 125, 0.14);
  pointer-events: none;
  transition: inset 110ms ease, border-color 110ms ease, background-color 110ms ease, box-shadow 110ms ease;
}
@media (hover: hover) {
  .anc-tile__step-btn:hover::before {
    inset: 6%;
    border-color: rgba(255, 232, 146, 0.94);
    background: rgba(255, 225, 125, 0.16);
    box-shadow:
      0 0 0 1px rgba(30, 23, 46, 0.52),
      inset 0 0 8px rgba(255, 225, 125, 0.44);
  }
}
.anc-tile__step-btn:active::before {
  inset: 10%;
  background: rgba(255, 225, 125, 0.28);
}
.anc-tile__step-btn:focus-visible {
  outline: none;
}
.anc-tile__step-btn:focus-visible::before {
  inset: 4%;
  border: 2px solid var(--anc-color-gold-bright);
  background: rgba(255, 225, 125, 0.22);
  box-shadow: 0 0 0 2px ${ink};
}

/* Subtle Living Overworld Animations (organic soft glows with zero square grid edges) */
.anc-tile--wild::after {
  content: "";
  position: absolute;
  inset: 0;
  pointer-events: none;
  background: radial-gradient(circle at 60% 42%, rgba(255, 235, 145, 0.18) 0%, transparent 62%);
  animation: anc-tile-wild-sway 2.8s steps(2) infinite;
  animation-delay: var(--anc-tile-delay, 0s);
}
.anc-tile--wild-cinder::after {
  background: radial-gradient(circle at 52% 48%, rgba(255, 186, 82, 0.26) 0%, rgba(226, 94, 40, 0.1) 48%, transparent 72%);
}
.anc-tile--wild-magma::after {
  background: radial-gradient(circle at 50% 46%, rgba(126, 245, 228, 0.26) 0%, rgba(192, 132, 252, 0.14) 52%, transparent 74%);
}

.anc-tile--shallow::after {
  content: "";
  position: absolute;
  inset: 0;
  pointer-events: none;
  background: radial-gradient(ellipse 65% 42% at 50% 48%, rgba(255, 255, 255, 0.24) 0%, transparent 68%);
  animation: anc-tile-water-glint 3s steps(3) infinite;
  animation-delay: var(--anc-tile-delay, 0s);
}

.anc-tile--deep-water::after {
  content: "";
  position: absolute;
  inset: 0;
  pointer-events: none;
  background: radial-gradient(ellipse 70% 44% at 50% 44%, rgba(155, 227, 247, 0.16) 0%, transparent 68%);
  animation: anc-tile-wave-drift 3.4s steps(3) infinite;
  animation-delay: var(--anc-tile-delay, 0s);
}

.anc-tile--deep-lava::after {
  content: "";
  position: absolute;
  inset: 0;
  pointer-events: none;
  background: radial-gradient(circle at 50% 50%, rgba(255, 232, 132, 0.26) 0%, rgba(242, 114, 38, 0.12) 55%, transparent 78%);
  animation: anc-tile-lava-pulse 2.4s steps(3) infinite;
  animation-delay: var(--anc-tile-delay, 0s);
}

@keyframes anc-tile-wild-sway {
  0%, 100% { opacity: 0.22; transform: translate(0, 0); }
  50% { opacity: 0.72; transform: translate(1px, -1px); }
}
@keyframes anc-tile-water-glint {
  0%, 100% { opacity: 0.18; }
  50% { opacity: 0.72; }
}
@keyframes anc-tile-wave-drift {
  0%, 100% { opacity: 0.22; transform: translateY(0); }
  50% { opacity: 0.65; transform: translateY(1px); }
}
@keyframes anc-tile-lava-pulse {
  0%, 100% { opacity: 0.3; filter: brightness(0.98); }
  50% { opacity: 0.85; filter: brightness(1.14); }
}

/* Entrance & Side Entrance Soft Organic Shrine Beacon Halos */
.anc-tile--entrance {
  z-index: 2;
}
.anc-tile__entrance-rim {
  position: absolute;
  inset: 8%;
  border-radius: 999px;
  pointer-events: none;
  border: 1.5px solid rgba(255, 225, 125, 0.78);
  box-shadow: 0 0 6px rgba(242, 179, 61, 0.55);
}
.anc-tile--side-entrance {
  z-index: 2;
}
.anc-tile__side-entrance-rim {
  position: absolute;
  inset: 10%;
  border-radius: 6px;
  pointer-events: none;
  border: 1.5px solid rgba(255, 225, 125, 0.68);
  box-shadow: 0 0 5px rgba(255, 225, 125, 0.45);
}

/* Glowing Crimson-Gold Boss Seal Aura */
.anc-tile--boss {
  z-index: 3;
}
.anc-tile__boss-aura {
  position: absolute;
  inset: 4%;
  border-radius: 999px;
  pointer-events: none;
  display: flex;
  align-items: center;
  justify-content: center;
  background: radial-gradient(circle at 50% 50%, rgba(255, 216, 77, 0.38) 0%, rgba(181, 64, 47, 0.48) 64%, transparent 100%);
  box-shadow:
    inset 0 0 0 1.5px var(--anc-color-gold-bright),
    0 0 8px rgba(242, 114, 38, 0.65);
  animation: anc-boss-seal-glow 1.5s steps(3) infinite;
}
.anc-tile__boss-crest {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 68%;
  height: 68%;
  border: 1.5px solid ${ink};
  border-radius: 4px;
  background: rgba(181, 64, 47, 0.94);
  color: var(--anc-color-gold-bright);
  box-shadow: 0 0 6px rgba(255, 216, 77, 0.9);
}

@keyframes anc-boss-seal-glow {
  0%, 100% { filter: brightness(0.96); }
  50% { filter: brightness(1.22); }
}

/* Traveler Overworld Sprite + Grounded Standing Shadow + Crisp Golden Glow Ring */
.anc-tile--player {
  z-index: 5;
  overflow: visible;
}
.anc-tile__player-shadow {
  position: absolute;
  left: 16%;
  right: 16%;
  bottom: 6%;
  height: 24%;
  border-radius: 999px;
  pointer-events: none;
  background: radial-gradient(ellipse at center, rgba(18, 12, 30, 0.62) 0%, rgba(18, 12, 30, 0) 76%);
}
.anc-tile__player-ring {
  position: absolute;
  inset: 5%;
  pointer-events: none;
  border-radius: 999px;
  border: 2px solid var(--anc-color-gold-bright);
  background: radial-gradient(circle at 50% 62%, rgba(255, 225, 125, 0.38) 0%, rgba(30, 23, 46, 0.24) 68%, transparent 100%);
  box-shadow:
    0 0 0 1px ${ink},
    0 0 9px rgba(255, 216, 77, 0.95);
  animation: anc-player-ring-glow 1.8s steps(2) infinite;
}
.anc-tile__player-sprite {
  position: absolute;
  left: -6%;
  top: -12%;
  width: 112%;
  height: 112%;
  object-fit: contain;
  image-rendering: pixelated;
  image-rendering: crisp-edges;
  pointer-events: none;
  user-select: none;
  filter:
    drop-shadow(0 1px 0 #1E172E)
    drop-shadow(1px 0 0 #1E172E)
    drop-shadow(-1px 0 0 #1E172E)
    drop-shadow(0 2px 3px rgba(30, 23, 46, 0.62));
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
.anc-world-hud__sector-tag {
  font-size: 0.72rem;
  padding: 2px 8px 2px 6px;
}
.anc-world-hud__sector-tag .anc-wl-sector-tag__tip {
  left: 0;
  transform: translateY(-2px);
  text-align: left;
}
.anc-world-hud__sector-tag:hover .anc-wl-sector-tag__tip,
.anc-world-hud__sector-tag:focus-visible .anc-wl-sector-tag__tip {
  transform: translateY(0);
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
  width: min(980px, 100%);
  max-height: 100%;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  box-sizing: border-box;
  border: 3px solid ${ink};
  border-radius: var(--anc-radius-md);
  background: linear-gradient(180deg, var(--anc-color-parchment-light) 0%, var(--anc-color-parchment) 100%);
  box-shadow:
    inset 0 0 0 2px var(--anc-color-sunlight),
    0 18px 46px rgba(15, 10, 26, 0.62);
}
.anc-world-atlas-panel *,
.anc-world-atlas-panel *::before,
.anc-world-atlas-panel *::after,
.anc-atlas-macro,
.anc-atlas-macro *,
.anc-region-view,
.anc-region-view * {
  box-sizing: border-box;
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
   Illustrated Fantasy Island Overmap & Full-Card Region Zoom (WorldMapCard)
   ========================================================================== */
.anc-atlas-macro {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  min-width: 0;
  gap: var(--anc-space-sm);
  animation: anc-atlas-zoom-out 220ms cubic-bezier(0.22, 1, 0.36, 1) both;
}

@keyframes anc-atlas-zoom-in {
  0% {
    opacity: 0;
    transform: scale(0.93);
  }
  100% {
    opacity: 1;
    transform: scale(1);
  }
}

@keyframes anc-atlas-zoom-out {
  0% {
    opacity: 0;
    transform: scale(1.03);
  }
  100% {
    opacity: 1;
    transform: scale(1);
  }
}

.anc-overmap-frame {
  position: relative;
  padding: 6px;
  border: 3px solid ${ink};
  border-radius: var(--anc-radius-md);
  background: linear-gradient(
    180deg,
    var(--anc-color-timber-light) 0%,
    var(--anc-color-timber) 20%,
    var(--anc-color-timber-dark) 100%
  );
  box-shadow:
    inset 0 0 0 2px var(--anc-color-sunlight),
    0 5px 0 var(--anc-color-stone-shadow),
    0 12px 28px rgba(15, 10, 26, 0.34);
}

.anc-overmap-stage {
  position: relative;
  aspect-ratio: 16 / 9;
  width: 100%;
  overflow: hidden;
  border: 2px solid ${ink};
  border-radius: 4px;
  background: #1B5572;
  isolation: isolate;
}

.anc-overmap-svg {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  display: block;
  user-select: none;
}

.anc-overmap-terrain-img {
  image-rendering: pixelated;
  image-rendering: crisp-edges;
}

.anc-territory__hit {
  fill: transparent;
  stroke: none;
  transition: fill 130ms ease;
}
.anc-territory--open {
  cursor: pointer;
}
.anc-territory--locked {
  cursor: pointer;
}
@media (hover: hover) {
  .anc-territory--open:hover .anc-territory__hit,
  .anc-territory--open.anc-territory--hovered .anc-territory__hit {
    fill: rgba(255, 236, 162, 0.16);
  }
  .anc-territory--locked:hover .anc-territory__hit,
  .anc-territory--locked.anc-territory--hovered .anc-territory__hit {
    fill: rgba(255, 216, 77, 0.08);
  }
}

.anc-island-seafoam {
  animation: anc-seafoam-drift 12s linear infinite;
}
.anc-ocean-waves {
  animation: anc-ocean-sway 7.5s ease-in-out infinite;
}

.anc-compass-rose__cardinal {
  font-family: var(--anc-font-pixel);
  font-size: 9px;
  font-weight: 700;
  fill: var(--anc-color-parchment-light);
  stroke: ${ink};
  stroke-width: 2.5px;
  paint-order: stroke;
}
.anc-compass-rose__cardinal--n {
  fill: var(--anc-color-gold-bright);
  font-size: 10px;
}

.anc-overmap-hud {
  position: absolute;
  top: 12px;
  left: 22px;
  right: 22px;
  z-index: 6;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  pointer-events: none;
}
.anc-overmap-hud__caption {
  padding: 0;
  border: 0;
  background: transparent;
  font-family: "Cinzel", Georgia, serif;
  font-size: 0.72rem;
  font-weight: 700;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: rgba(255, 248, 230, 0.92);
  text-shadow:
    0 1px 0 rgba(24, 15, 8, 0.95),
    0 -1px 0 rgba(24, 15, 8, 0.82),
    1px 0 0 rgba(24, 15, 8, 0.85),
    -1px 0 0 rgba(24, 15, 8, 0.85),
    0 2px 5px rgba(15, 10, 26, 0.8);
}

/* ==========================================================================
   Animated 100% Opaque 16-Bit SVG Cloud Banks & Uncharted Hotspots
   ========================================================================== */
.anc-svg-cloud-drift--a {
  animation: anc-cloud-drift-slow 9.5s ease-in-out infinite;
}
.anc-svg-cloud-drift--b {
  animation: anc-cloud-drift-med 7.8s ease-in-out infinite;
}
.anc-svg-cloud-drift--c {
  animation: anc-cloud-drift-alt 11s ease-in-out infinite;
}

.anc-overmap-uncharted-hotspot {
  position: absolute;
  transform: translate(-50%, -50%);
  width: 22%;
  height: 22%;
  z-index: 5;
  display: flex;
  align-items: center;
  justify-content: center;
  background: transparent;
  border: 0;
  cursor: default;
  outline: none;
}
.anc-overmap-uncharted-hotspot:focus-visible {
  outline: 2px dashed var(--anc-color-gold-bright);
  outline-offset: 2px;
  border-radius: 10px;
}

@keyframes anc-seafoam-drift {
  0% { stroke-dashoffset: 0; }
  100% { stroke-dashoffset: 50; }
}
@keyframes anc-ocean-sway {
  0%, 100% { transform: translateX(0); }
  50% { transform: translateX(5px); }
}
@keyframes anc-cloud-drift-slow {
  0%, 100% { transform: translate(0, 0); }
  50% { transform: translate(7px, -2px); }
}
@keyframes anc-cloud-drift-med {
  0%, 100% { transform: translate(0, 0); }
  50% { transform: translate(-7px, 2px); }
}
@keyframes anc-cloud-drift-alt {
  0%, 100% { transform: translate(0, 0); }
  35% { transform: translate(5px, 2px); }
  70% { transform: translate(-5px, -2px); }
}
@keyframes anc-lotr-diamond-pulse {
  0%, 100% { opacity: 0.84; }
  50% { opacity: 1; }
}

/* ==========================================================================
   Boxless Tolkien-Style Cartographic Overmap Lettering (95%+ Visible Artwork)
   ========================================================================== */
.anc-sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}

.anc-lotr-name {
  font-family: "Cinzel", Georgia, serif;
  paint-order: stroke;
  stroke-linejoin: round;
  transition: fill 150ms ease, filter 150ms ease, opacity 150ms ease;
}
.anc-lotr-name--open {
  font-size: 14.5px;
  font-weight: 700;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  fill: #FFF8E6;
  stroke: rgba(24, 15, 8, 0.92);
  stroke-width: 3.4px;
}
.anc-lotr-label--current .anc-lotr-name--open {
  fill: #FFFBF0;
}
.anc-lotr-label--open.anc-lotr-label--hovered .anc-lotr-name--open {
  fill: #FFE88A;
  filter: drop-shadow(0 0 6px rgba(255, 214, 77, 0.78));
}

.anc-lotr-here {
  font-family: "Cinzel", Georgia, serif;
  font-size: 7.5px;
  font-weight: 700;
  letter-spacing: 0.18em;
  text-transform: uppercase;
  fill: #FFE484;
  stroke: rgba(24, 15, 8, 0.94);
  stroke-width: 2.5px;
  stroke-linejoin: round;
  paint-order: stroke;
}
.anc-lotr-compass-diamond {
  fill: #FFE484;
  stroke: rgba(24, 15, 8, 0.94);
  stroke-width: 1.2px;
  stroke-linejoin: round;
  animation: anc-lotr-diamond-pulse 2s ease-in-out infinite;
}

.anc-lotr-count {
  font-family: "Cinzel", Georgia, serif;
  font-size: 9.5px;
  font-weight: 700;
  letter-spacing: 0.1em;
  fill: #F9E3A6;
  stroke: rgba(24, 15, 8, 0.94);
  stroke-width: 2.6px;
  stroke-linejoin: round;
  paint-order: stroke;
  transition: fill 150ms ease;
}
.anc-lotr-label--open.anc-lotr-label--hovered .anc-lotr-count {
  fill: #FFF8E6;
}
.anc-lotr-boss-crown {
  transition: transform 150ms ease, filter 150ms ease;
}
.anc-lotr-label--open.anc-lotr-label--hovered .anc-lotr-boss-crown {
  filter: drop-shadow(0 0 4px rgba(255, 216, 77, 0.72));
}

.anc-lotr-name--locked {
  font-size: 12px;
  font-weight: 600;
  font-style: italic;
  letter-spacing: 0.13em;
  fill: #DDD4EE;
  stroke: rgba(18, 12, 26, 0.92);
  stroke-width: 3px;
}
.anc-lotr-lock-crest {
  transition: filter 150ms ease;
}
.anc-lotr-label--locked.anc-lotr-label--hovered .anc-lotr-name--locked,
.anc-lotr-label--locked.anc-lotr-label--inspected .anc-lotr-name--locked {
  fill: #FFE89E;
  filter: drop-shadow(0 0 5px rgba(255, 216, 77, 0.6));
}
.anc-lotr-label--locked.anc-lotr-label--hovered .anc-lotr-lock-crest,
.anc-lotr-label--locked.anc-lotr-label--inspected .anc-lotr-lock-crest {
  filter: drop-shadow(0 0 6px rgba(255, 216, 77, 0.76));
}

.anc-lotr-name--uncharted {
  font-size: 11px;
  font-weight: 600;
  font-style: italic;
  letter-spacing: 0.16em;
  fill: #CFC8BA;
  stroke: rgba(18, 22, 34, 0.72);
  stroke-width: 2.2px;
  opacity: 0.48;
}
.anc-lotr-label--uncharted.anc-lotr-label--hovered .anc-lotr-name--uncharted {
  fill: #FFF4D6;
  opacity: 0.92;
}

/* Transparent, 100% boxless accessible interactive hit-areas aligned to SVG lettering */
.anc-map-pin {
  position: absolute;
  transform: translate(-50%, -50%);
  z-index: 7;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 24%;
  height: 18%;
  min-width: 96px;
  min-height: 44px;
  padding: 0;
  border: 0;
  border-radius: 10px;
  background: transparent;
  box-shadow: none;
  cursor: pointer;
}
.anc-map-pin:hover,
.anc-map-pin:focus-visible {
  z-index: 10;
}
.anc-map-pin:focus-visible {
  outline: 2px dashed var(--anc-color-gold-bright);
  outline-offset: 2px;
}

.anc-map-pin-locked {
  position: absolute;
  transform: translate(-50%, -50%);
  z-index: 7;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 22%;
  height: 20%;
  min-width: 88px;
  min-height: 44px;
  padding: 0;
  border: 0;
  border-radius: 10px;
  background: transparent;
  box-shadow: none;
  cursor: pointer;
}
.anc-map-pin-locked:hover,
.anc-map-pin-locked:focus-visible {
  z-index: 10;
}
.anc-map-pin-locked:focus-visible {
  outline: 2px dashed var(--anc-color-gold-bright);
  outline-offset: 2px;
}

.anc-overmap-pill {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  padding: 2px 7px;
  border: 2px solid #4A311E;
  border-radius: 4px;
  background: linear-gradient(180deg, #FDF6E3 0%, #EFE0BC 100%);
  color: #3B2514;
  font-family: var(--anc-font-pixel);
  font-size: 0.56rem;
  font-weight: 700;
  line-height: 1.3;
  white-space: nowrap;
  box-shadow: 0 2px 0 #3B2514;
}
.anc-overmap-pill--boss {
  border-color: #3B2514;
  background: linear-gradient(180deg, #CC4C37 0%, #9E3021 100%);
  color: var(--anc-color-gold-bright);
}

/* Hover/focus unlock-requirement parchment note on locked region */
.anc-overmap-beacon__tooltip {
  position: absolute;
  top: calc(100% + 4px);
  left: 50%;
  transform: translateX(-50%) translateY(-2px);
  z-index: 12;
  padding: 4px 9px;
  border: 2px solid #4A311E;
  border-radius: var(--anc-radius-sm);
  background: linear-gradient(180deg, #FDF6E3 0%, #EFE0BC 100%);
  color: #3B2514;
  font-family: var(--anc-font-pixel);
  font-size: 0.54rem;
  font-weight: 700;
  white-space: nowrap;
  pointer-events: none;
  opacity: 0;
  transition: opacity 130ms ease, transform 130ms ease;
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.78),
    0 2px 0 #3B2514,
    0 6px 14px rgba(15, 10, 26, 0.55);
}
.anc-map-pin-locked:hover .anc-overmap-beacon__tooltip,
.anc-map-pin-locked:focus-visible .anc-overmap-beacon__tooltip {
  opacity: 1;
  transform: translateX(-50%) translateY(0);
}

/* Locked Region Gate Callout Banner beneath Overmap */
.anc-overmap-gate-banner {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--anc-space-sm);
  padding: 9px 12px;
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background: linear-gradient(180deg, var(--anc-color-mystery-edge) 0%, var(--anc-color-mystery-bg) 100%);
  color: var(--anc-color-parchment-light);
  box-shadow:
    inset 0 0 0 1px rgba(255, 216, 77, 0.42),
    0 3px 0 ${ink};
}
.anc-overmap-gate-banner__lead {
  display: flex;
  align-items: center;
  gap: var(--anc-space-sm);
  min-width: 0;
  flex: 1 1 220px;
}
.anc-overmap-gate-banner__crest {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  flex: none;
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background: rgba(30, 23, 46, 0.78);
  color: var(--anc-color-gold-bright);
}
.anc-overmap-gate-banner__copy {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.anc-overmap-gate-banner__title {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  margin: 0;
  font-family: var(--anc-font-heading);
  font-size: 0.9rem;
}
.anc-overmap-gate-banner__detail {
  margin: 0;
  font-size: 0.8rem;
  font-weight: 600;
  color: var(--anc-color-parchment);
}
.anc-shrine-gate-hide {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 34px;
  padding: 5px 12px;
  border: 2px solid #2A190D;
  border-radius: var(--anc-radius-sm);
  background: linear-gradient(180deg, #7B5232 0%, #5B3B22 58%, #402815 100%);
  color: #FDF6E3;
  font-family: "Cinzel", Georgia, serif;
  font-size: 0.76rem;
  font-weight: 700;
  letter-spacing: 0.05em;
  cursor: pointer;
  box-shadow:
    inset 0 1px 0 rgba(255, 224, 146, 0.42),
    0 2px 0 #1A0F07;
  transition: transform 90ms ease, border-color 110ms ease, box-shadow 110ms ease;
}
@media (hover: hover) {
  .anc-shrine-gate-hide:hover {
    border-color: #F5C242;
    transform: translateY(-1px);
    box-shadow:
      inset 0 1px 0 rgba(255, 235, 175, 0.56),
      0 3px 0 #1A0F07,
      0 0 10px rgba(245, 194, 66, 0.4);
  }
}
.anc-shrine-gate-hide:active {
  transform: translateY(1px);
  box-shadow: inset 0 1px 0 rgba(20, 12, 6, 0.35), 0 1px 0 #1A0F07;
}
.anc-shrine-gate-hide:focus-visible {
  outline: 3px solid var(--anc-color-gold-bright);
  outline-offset: 2px;
}

/* ==========================================================================
   Daylight Shrine Carved Parchment & Gilded Brass Fast-Travel Controls
   ========================================================================== */
.anc-overmap-footer {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  min-width: 0;
  gap: 8px;
}
.anc-overmap-footer__hint {
  margin: 0;
  font-size: 0.8rem;
  font-weight: 700;
  color: var(--anc-color-ink-soft);
}
.anc-overmap-quicktravel {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 10px;
  padding: 8px 10px;
  border: 2px solid #4A311E;
  border-radius: 6px;
  background: linear-gradient(180deg, rgba(253, 246, 227, 0.94) 0%, rgba(239, 224, 188, 0.9) 100%);
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.78),
    inset 0 -2px 0 rgba(163, 106, 18, 0.18),
    0 2px 0 rgba(59, 37, 20, 0.32);
}
.anc-overmap-quicktravel__label {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-family: "Cinzel", Georgia, serif;
  font-size: 0.78rem;
  font-weight: 800;
  letter-spacing: 0.04em;
  color: #3B2514;
}
.anc-overmap-quicktravel__star {
  color: #E09F24;
  flex: none;
}

.anc-shrine-travel-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-height: 36px;
  padding: 4px 9px 4px 8px;
  border: 2px solid #4A311E;
  border-radius: 6px;
  background: linear-gradient(180deg, #FDF6E3 0%, #EFE0BC 100%);
  color: #3B2514;
  font-family: "Cinzel", Georgia, serif;
  font-size: 0.76rem;
  font-weight: 800;
  letter-spacing: 0.03em;
  line-height: 1.1;
  cursor: pointer;
  white-space: nowrap;
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.78),
    inset 0 -2px 0 rgba(138, 92, 34, 0.2),
    0 2px 0 #3B2514;
  transition:
    transform 90ms ease,
    border-color 110ms ease,
    box-shadow 110ms ease,
    background 110ms ease;
}
.anc-shrine-travel-btn__crest {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: #7B4E26;
  flex: none;
}
.anc-shrine-travel-btn__label {
  color: #3B2514;
}
.anc-shrine-travel-btn--boss {
  border-color: #9A3324;
  background: linear-gradient(180deg, #FFF3E2 0%, #F4D8BE 100%);
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.78),
    inset 0 0 0 1px rgba(245, 194, 66, 0.5),
    0 2px 0 #5C1D14;
}
.anc-shrine-travel-btn--boss .anc-shrine-travel-btn__crest {
  color: #B5402F;
}
@media (hover: hover) {
  .anc-shrine-travel-btn:hover {
    border-color: #F5C242;
    background: linear-gradient(180deg, #FFFBF0 0%, #F6E6BD 100%);
    transform: translateY(-1px);
    box-shadow:
      inset 0 1px 0 rgba(255, 255, 255, 0.9),
      0 3px 0 #3B2514,
      0 0 12px rgba(245, 194, 66, 0.5);
  }
}
.anc-shrine-travel-btn:active {
  transform: translateY(1px);
  box-shadow:
    inset 0 1px 2px rgba(59, 37, 20, 0.24),
    0 1px 0 #3B2514;
}
.anc-shrine-travel-btn:focus-visible {
  outline: 3px solid var(--anc-color-gold-bright);
  outline-offset: 2px;
}

.anc-shrine-energy-coin {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 3px;
  padding: 2px 7px;
  border: 1.5px solid #4A311E;
  border-radius: 999px;
  background: linear-gradient(180deg, #FFE89E 0%, #F5C242 58%, #D99B26 100%);
  color: #2B1A0D;
  font-family: var(--anc-font-body);
  font-size: 0.68rem;
  font-weight: 900;
  font-variant-numeric: tabular-nums;
  letter-spacing: 0.02em;
  line-height: 1.1;
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.72),
    0 1px 0 rgba(59, 37, 20, 0.45);
  flex: none;
}
.anc-shrine-energy-coin--compact {
  padding: 1px 6px;
  font-size: 0.64rem;
}
.anc-shrine-energy-coin__bolt {
  color: #4A280A;
  flex: none;
}

/* Carved Dark-Timber & Antique-Brass Back to World Map Ribbon Button */
.anc-shrine-back-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-height: 36px;
  padding: 6px 13px;
  border: 2px solid #2A190D;
  border-radius: 6px;
  background: linear-gradient(180deg, #7C5333 0%, #5B3B22 55%, #412816 100%);
  color: #FDF6E3;
  font-family: "Cinzel", Georgia, serif;
  font-size: 0.8rem;
  font-weight: 700;
  letter-spacing: 0.04em;
  line-height: 1.1;
  white-space: nowrap;
  cursor: pointer;
  box-shadow:
    inset 0 1px 0 rgba(255, 224, 146, 0.46),
    inset 0 -2px 0 rgba(24, 13, 6, 0.52),
    0 2px 0 #24150A;
  transition: transform 90ms ease, border-color 110ms ease, box-shadow 110ms ease, filter 110ms ease;
}
.anc-shrine-back-btn__arrow {
  color: #FFE17D;
  font-weight: 800;
  transition: transform 110ms ease;
}
@media (hover: hover) {
  .anc-shrine-back-btn:hover {
    border-color: #F5C242;
    transform: translateY(-1px);
    box-shadow:
      inset 0 1px 0 rgba(255, 236, 178, 0.62),
      inset 0 -2px 0 rgba(24, 13, 6, 0.52),
      0 3px 0 #24150A,
      0 0 12px rgba(245, 194, 66, 0.44);
  }
  .anc-shrine-back-btn:hover .anc-shrine-back-btn__arrow {
    transform: translateX(-2px);
  }
}
.anc-shrine-back-btn:active {
  transform: translateY(1px);
  box-shadow:
    inset 0 2px 3px rgba(20, 11, 5, 0.45),
    0 1px 0 #24150A;
}
.anc-shrine-back-btn:focus-visible {
  outline: 3px solid var(--anc-color-gold-bright);
  outline-offset: 2px;
}

/* Mobile responsiveness for the 16:9 Cohesive Continent Overmap (390px zero overflow) */
@media (max-width: 620px) {
  .anc-overmap-frame {
    padding: 4px;
  }
  .anc-overmap-hud {
    top: 7px;
    left: 14px;
    right: 14px;
  }
  .anc-overmap-hud__caption {
    font-size: 0.48rem;
    letter-spacing: 0.1em;
  }
  .anc-lotr-name--open {
    font-size: 16.5px;
    letter-spacing: 0.12em;
    stroke-width: 3.6px;
  }
  .anc-lotr-here {
    font-size: 8.5px;
    letter-spacing: 0.14em;
    stroke-width: 2.6px;
  }
  .anc-lotr-count {
    font-size: 10.5px;
    stroke-width: 2.8px;
  }
  .anc-lotr-name--locked {
    font-size: 14.5px;
    letter-spacing: 0.11em;
    stroke-width: 3.4px;
  }
  .anc-lotr-name--uncharted {
    font-size: 12.5px;
    letter-spacing: 0.13em;
    stroke-width: 2.6px;
  }
  .anc-map-pin,
  .anc-map-pin-locked {
    min-width: 64px;
    min-height: 36px;
  }
  .anc-overmap-beacon__tooltip {
    font-size: 0.44rem;
    padding: 2px 6px;
  }
  .anc-overmap-quicktravel {
    padding: 7px 8px;
    gap: 6px;
  }
  .anc-shrine-travel-btn {
    min-height: 34px;
    padding: 4px 7px;
    font-size: 0.7rem;
  }
  .anc-shrine-back-btn {
    min-height: 34px;
    padding: 5px 10px;
    font-size: 0.72rem;
  }
}

/* ==========================================================================
   Full-Card Zoomed Region View (3x3 Biome Map Breakdown, No Nested Card)
   ========================================================================== */
.anc-region-view {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  min-width: 0;
  gap: var(--anc-space-md);
  animation: anc-atlas-zoom-in 240ms cubic-bezier(0.22, 1, 0.36, 1) both;
}

.anc-region-view__topbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--anc-space-sm);
  padding-bottom: var(--anc-space-sm);
  border-bottom: 2px solid var(--anc-color-parchment-deep);
}
.anc-region-view__back {
  white-space: nowrap;
}

.anc-region-view__identity {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
.anc-region-view__title {
  margin: 0;
  font-family: var(--anc-font-heading);
  font-size: 1.15rem;
  font-weight: 800;
  letter-spacing: 0.02em;
  color: ${ink};
}
.anc-region-view__biome {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 2px 8px;
  border: 2px solid #4A311E;
  border-radius: var(--anc-radius-sm);
  background: linear-gradient(180deg, #FDF6E3 0%, #EFE0BC 100%);
  font-family: var(--anc-font-pixel);
  font-size: 0.62rem;
  font-weight: 700;
  color: #3B2514;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.75);
}
.anc-region-view__biome-swatch {
  width: 14px;
  height: 14px;
  border: 1px solid #4A311E;
  image-rendering: pixelated;
  image-rendering: crisp-edges;
  display: block;
  flex: none;
}

.anc-region-view__stats {
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}

/* Biome-Themed 3x3 Interactive Map Grid Stage */
.anc-region-grid-stage {
  width: 100%;
  max-width: 680px;
  margin: 0 auto;
  padding: 12px;
  border: 3px solid #3B2514;
  border-radius: var(--anc-radius-md);
  box-shadow:
    inset 0 0 0 2px var(--anc-color-sunlight),
    0 4px 0 var(--anc-color-stone-shadow);
}
.anc-region-grid-stage--region-1 {
  background:
    radial-gradient(circle at 18% 82%, rgba(63, 122, 51, 0.34) 0%, transparent 56%),
    radial-gradient(circle at 82% 18%, rgba(59, 110, 168, 0.32) 0%, transparent 58%),
    linear-gradient(180deg, #275A57 0%, #1E443B 100%);
}
.anc-region-grid-stage--region-2 {
  background:
    radial-gradient(circle at 50% 42%, rgba(242, 138, 61, 0.3) 0%, transparent 62%),
    radial-gradient(circle at 18% 84%, rgba(181, 64, 47, 0.38) 0%, transparent 52%),
    linear-gradient(180deg, #3B2322 0%, #24161A 100%);
}
.anc-region-grid-stage--locked-region {
  background:
    radial-gradient(circle at 50% 45%, rgba(145, 92, 224, 0.32) 0%, transparent 62%),
    radial-gradient(circle at 22% 82%, rgba(255, 166, 61, 0.24) 0%, transparent 50%),
    linear-gradient(180deg, #281B3E 0%, #171025 100%);
}

.anc-region-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;
}

.anc-region-tile {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: space-between;
  gap: 5px;
  min-height: 122px;
  min-width: 0;
  width: 100%;
  padding: 7px 6px;
  border: 2px solid #4A311E;
  border-radius: 7px;
  overflow: hidden;
  text-align: center;
  color: var(--anc-color-parchment-light);
  background: ${ink};
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.28),
    0 3px 0 #2B1A0D;
}
.anc-region-view--region-1 .anc-region-tile--current,
.anc-region-view--region-1 .anc-region-tile--travel,
.anc-region-view--region-1 .anc-region-tile--visited {
  background: linear-gradient(180deg, #4B8D4E 0%, #2F6644 100%);
}
.anc-region-view--region-2 .anc-region-tile--current,
.anc-region-view--region-2 .anc-region-tile--travel,
.anc-region-view--region-2 .anc-region-tile--visited {
  background: linear-gradient(180deg, #6A3A34 0%, #3E2226 100%);
}
.anc-region-view--locked-region .anc-region-tile--current,
.anc-region-view--locked-region .anc-region-tile--travel,
.anc-region-view--locked-region .anc-region-tile--visited {
  background: linear-gradient(180deg, #523978 0%, #2C1D46 100%);
}

button.anc-region-tile--travel {
  cursor: pointer;
  font: inherit;
  border-color: #4A311E;
  box-shadow:
    inset 0 1px 0 rgba(255, 245, 210, 0.55),
    inset 0 0 0 1px rgba(245, 194, 66, 0.35),
    0 3px 0 #3B2514;
  transition: transform 90ms ease, box-shadow 110ms ease, border-color 110ms ease, filter 110ms ease;
}
@media (hover: hover) {
  button.anc-region-tile--travel:hover {
    transform: translateY(-2px);
    border-color: #F5C242;
    box-shadow:
      inset 0 0 0 2px #F5C242,
      0 5px 0 #3B2514,
      0 0 18px rgba(245, 194, 66, 0.58);
    filter: brightness(1.05);
  }
  button.anc-region-tile--travel:hover .anc-region-tile__footer--travel {
    border-color: #F5C242;
    background: linear-gradient(180deg, #FFFBF0 0%, #F7E1A4 100%);
  }
}
button.anc-region-tile--travel:active {
  transform: translateY(1px);
  box-shadow:
    inset 0 1px 2px rgba(42, 25, 13, 0.45),
    0 1px 0 #3B2514;
}
button.anc-region-tile--travel:focus-visible {
  outline: 3px solid var(--anc-color-gold-bright);
  outline-offset: 2px;
}

.anc-region-tile--selected {
  border-color: #F5C242;
  box-shadow:
    inset 0 0 0 2px #FFE484,
    0 0 0 2px #F5C242,
    0 0 18px rgba(255, 216, 77, 0.72);
}

.anc-region-tile--current {
  border-color: #FFE17D;
  box-shadow:
    inset 0 0 0 2px #F5C242,
    0 0 0 1px #3B2514,
    0 3px 0 #3B2514,
    0 0 18px rgba(255, 216, 77, 0.65);
}

.anc-region-tile--boss {
  border-color: #C94A34;
  box-shadow:
    inset 0 0 0 2px #F5C242,
    0 3px 0 #4A1811,
    0 0 12px rgba(201, 74, 52, 0.42);
}

.anc-region-tile__bg {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  image-rendering: pixelated;
  image-rendering: crisp-edges;
  opacity: 0.86;
  pointer-events: none;
}
svg.anc-region-tile__bg {
  transform: scale(1.75);
  transform-origin: center;
  opacity: 0.72;
}

.anc-region-tile__coord {
  position: relative;
  z-index: 2;
  align-self: flex-start;
  padding: 2px 6px;
  border: 1.5px solid #4A311E;
  border-radius: 4px;
  background: linear-gradient(180deg, rgba(253, 246, 227, 0.94) 0%, rgba(239, 224, 188, 0.92) 100%);
  font-family: var(--anc-font-pixel);
  font-size: 0.54rem;
  font-weight: 700;
  color: #3B2514;
  line-height: 1.2;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.72), 0 1px 0 rgba(59, 37, 20, 0.55);
}
.anc-region-tile__coord--current {
  border-color: #4A311E;
  background: linear-gradient(180deg, #FFE89E 0%, #F2B33D 100%);
  color: #2B1A0D;
}
.anc-region-tile__coord--mist {
  border-color: rgba(168, 158, 144, 0.45);
  background: rgba(54, 49, 45, 0.86);
  color: #D7CFC1;
  box-shadow: none;
}

.anc-region-tile__center {
  position: relative;
  z-index: 2;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 38px;
}

.anc-region-tile__traveler-ring {
  position: absolute;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 42px;
  height: 42px;
  border-radius: 999px;
  border: 2px solid #FFE17D;
  background: radial-gradient(circle, rgba(255, 228, 132, 0.44) 0%, rgba(59, 37, 20, 0.48) 76%);
  box-shadow: 0 0 12px rgba(255, 216, 77, 0.9);
}
.anc-region-tile__compass-star {
  color: rgba(255, 228, 132, 0.52);
  animation: anc-lotr-diamond-pulse 2.2s ease-in-out infinite;
}
.anc-region-tile__sprite {
  position: relative;
  z-index: 1;
  width: 32px;
  height: 32px;
  object-fit: contain;
  image-rendering: pixelated;
  image-rendering: crisp-edges;
  display: block;
  filter: drop-shadow(0 2px 0 ${ink});
  animation: anc-traveler-bob 1.1s steps(2) infinite;
}

.anc-region-tile__boss-badge {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 3px 8px;
  border: 2px solid #3B2514;
  border-radius: 5px;
  background: linear-gradient(180deg, #CC4C37 0%, #9E3021 100%);
  color: var(--anc-color-gold-bright);
  font-family: var(--anc-font-pixel);
  font-size: 0.6rem;
  font-weight: 700;
  box-shadow:
    inset 0 1px 0 rgba(255, 224, 146, 0.42),
    0 2px 0 #3B2514;
}
.anc-region-tile__seen-badge {
  padding: 2px 8px;
  border: 1.5px solid #4A311E;
  border-radius: 999px;
  background: rgba(253, 246, 227, 0.88);
  color: #4A311E;
  font-family: "Cinzel", Georgia, serif;
  font-size: 0.64rem;
  font-weight: 800;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.7), 0 1px 0 rgba(59, 37, 20, 0.45);
}

.anc-region-tile__footer {
  position: relative;
  z-index: 2;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  width: 100%;
  padding: 4px 6px;
  border: 1.5px solid #4A311E;
  border-radius: 5px;
  background: rgba(59, 37, 20, 0.86);
  color: var(--anc-color-parchment-light);
  font-family: "Cinzel", Georgia, serif;
  font-size: 0.68rem;
  font-weight: 800;
  letter-spacing: 0.04em;
  line-height: 1.15;
  overflow-wrap: break-word;
}
.anc-region-tile__footer--current {
  border-color: #4A311E;
  background: linear-gradient(180deg, #FFE89E 0%, #F5C242 62%, #DC9D24 100%);
  color: #2B1A0D;
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.78),
    0 2px 0 #3B2514;
}
.anc-region-tile__footer-star {
  color: #4A311E;
  flex: none;
}
.anc-region-tile__footer--travel {
  border: 2px solid #4A311E;
  background: linear-gradient(180deg, #FDF6E3 0%, #EFE0BC 100%);
  color: #3B2514;
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.78),
    0 2px 0 #3B2514;
  transition: border-color 110ms ease, background 110ms ease;
}
.anc-region-tile__travel-word {
  text-transform: uppercase;
  letter-spacing: 0.06em;
  font-size: 0.64rem;
}
.anc-region-tile__footer--seen {
  border-color: #5E4A36;
  background: linear-gradient(180deg, rgba(235, 224, 202, 0.88) 0%, rgba(206, 192, 166, 0.86) 100%);
  color: #4A311E;
}

/* Muted Weathered-Stone Unvisited Fog Cells inside Region View */
.anc-region-tile--mist {
  background: linear-gradient(180deg, #625B53 0%, #45403B 55%, #34302D 100%);
  border-color: #544D46;
  box-shadow:
    inset 0 1px 0 rgba(232, 224, 210, 0.16),
    inset 0 -2px 0 rgba(22, 18, 16, 0.45),
    0 2px 0 #26221F;
}
.anc-region-tile__mist-clouds {
  position: absolute;
  inset: 0;
  pointer-events: none;
  overflow: hidden;
}
.anc-mist-puff {
  position: absolute;
  border-radius: 999px;
  background: radial-gradient(
    ellipse at center,
    rgba(235, 228, 214, 0.28) 0%,
    rgba(182, 176, 166, 0.14) 58%,
    transparent 78%
  );
  animation: anc-mist-drift 8.5s ease-in-out infinite;
}
.anc-mist-puff--a {
  left: -18%;
  top: 14%;
  width: 82%;
  height: 52%;
}
.anc-mist-puff--b {
  right: -18%;
  bottom: 10%;
  width: 80%;
  height: 50%;
  animation-delay: -4.2s;
}
@keyframes anc-mist-drift {
  0%, 100% { transform: translateX(0); opacity: 0.65; }
  50% { transform: translateX(8px); opacity: 0.95; }
}

.anc-region-tile__q {
  font-family: "Cinzel", Georgia, serif;
  font-size: 1.25rem;
  font-weight: 800;
  color: #CFC6B4;
  text-shadow: 0 2px 0 #24201D;
}
.anc-region-tile__footer--mist {
  background: rgba(46, 42, 39, 0.82);
  color: #C8BFB0;
  border-color: rgba(168, 158, 144, 0.34);
  font-size: 0.6rem;
}

.anc-region-view__footer {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  min-width: 0;
  gap: 8px;
}

@media (max-width: 560px) {
  .anc-region-grid-stage {
    padding: 8px;
  }
  .anc-region-grid {
    gap: 6px;
  }
  .anc-region-tile {
    min-height: 98px;
    padding: 5px 4px;
    gap: 3px;
  }
  .anc-region-tile__coord {
    font-size: 0.46rem;
    padding: 1px 4px;
  }
  .anc-region-tile__sprite {
    width: 24px;
    height: 24px;
  }
  .anc-region-tile__traveler-ring {
    width: 32px;
    height: 32px;
  }
  .anc-region-tile__boss-badge,
  .anc-region-tile__seen-badge {
    font-size: 0.5rem;
    padding: 2px 5px;
  }
  .anc-region-tile__footer {
    font-size: 0.54rem;
    padding: 3px 4px;
    gap: 3px;
  }
  .anc-region-tile__travel-word {
    font-size: 0.52rem;
  }
  .anc-shrine-energy-coin--compact {
    font-size: 0.54rem;
    padding: 1px 4px;
  }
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
  justify-content: space-between;
  gap: 8px 12px;
  margin: 0;
  padding: 9px 12px;
  border: 2px solid #4A311E;
  border-radius: 6px;
  background: linear-gradient(180deg, #FDF6E3 0%, #EFE0BC 100%);
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.82),
    inset 0 0 0 2px rgba(245, 194, 66, 0.48),
    0 3px 0 #3B2514;
  font-size: 0.86rem;
  font-weight: 700;
  color: #3B2514;
}
.anc-travel-confirm__prompt {
  flex: 1 1 200px;
}
.anc-travel-confirm__actions {
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}
.anc-shrine-confirm-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-height: 36px;
  padding: 5px 12px;
  border: 2px solid #4A311E;
  border-radius: 6px;
  font-family: "Cinzel", Georgia, serif;
  font-size: 0.78rem;
  font-weight: 800;
  letter-spacing: 0.04em;
  cursor: pointer;
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.76),
    0 2px 0 #3B2514;
  transition: transform 90ms ease, border-color 110ms ease, box-shadow 110ms ease;
}
.anc-shrine-confirm-btn--go {
  background: linear-gradient(180deg, #FFE89E 0%, #F5C242 58%, #D99B26 100%);
  color: #2B1A0D;
}
.anc-shrine-confirm-btn--stay {
  background: linear-gradient(180deg, #FDF6E3 0%, #EFE0BC 100%);
  color: #3B2514;
}
@media (hover: hover) {
  .anc-shrine-confirm-btn:hover {
    border-color: #F5C242;
    transform: translateY(-1px);
    box-shadow:
      inset 0 1px 0 rgba(255, 255, 255, 0.9),
      0 3px 0 #3B2514,
      0 0 12px rgba(245, 194, 66, 0.48);
  }
}
.anc-shrine-confirm-btn:active {
  transform: translateY(1px);
  box-shadow: inset 0 1px 2px rgba(59, 37, 20, 0.28), 0 1px 0 #3B2514;
}
.anc-shrine-confirm-btn:focus-visible {
  outline: 3px solid var(--anc-color-gold-bright);
  outline-offset: 2px;
}

.anc-travel-routes {
  display: flex;
  flex-wrap: wrap;
  gap: 7px;
}

/* ==========================================================================
   Touch Ergonomics & Mobile Phone Layout (#171, screens.md §1/§3/§4, D-69)
   ========================================================================== */
.anc-tile__step-btn,
.anc-world-toolbtn,
.anc-world-closebtn,
.anc-compass,
.anc-button.anc-compass__btn,
.anc-map-pin,
.anc-map-pin-locked,
.anc-shrine-travel-btn,
.anc-shrine-back-btn,
.anc-shrine-confirm-btn,
.anc-shrine-gate-hide,
button.anc-region-tile--travel {
  touch-action: manipulation;
  -webkit-tap-highlight-color: transparent;
}

.anc-compass,
.anc-button.anc-compass__btn {
  user-select: none;
  -webkit-user-select: none;
}

@media (max-width: ${WORLD_PHONE_MAX_WIDTH}) {
  /* Viewport fills AppShell's bounded phone 1fr main slot and clears #169's raised World medallion */
  .anc-frame__main:has(> .anc-world-viewport) {
    overflow: hidden;
    max-width: 100%;
  }
  .anc-world-viewport {
    --anc-world-dock-clearance: calc(var(--anc-tap) / 2 + 10px);
    width: 100%;
    max-width: 100%;
    flex-direction: column;
    align-items: stretch;
    justify-content: flex-start;
    overflow: hidden;
    overflow-x: hidden;
    overscroll-behavior: contain;
  }
  .anc-frame .anc-world-viewport,
  .anc-frame:has(.anc-frame__nav) .anc-world-viewport {
    height: 100%;
    min-height: 0;
    flex: 1 1 0;
  }
  .anc-frame--focus .anc-world-viewport {
    --anc-world-dock-clearance: calc(10px + env(safe-area-inset-bottom, 0px));
  }
  .anc-world-loading-card {
    margin: auto;
  }

  /* Stacked top HUD + single-row 44px tool dock above the 15x15 stage (zero overlap on board tiles) */
  .anc-world-topbar {
    position: relative;
    top: auto;
    left: auto;
    right: auto;
    order: 1;
    flex: 0 0 auto;
    width: 100%;
    max-width: 100%;
    min-width: 0;
    padding: 6px 8px 4px;
    gap: 5px;
    pointer-events: auto;
  }
  .anc-world-hud-float {
    width: 100%;
    max-width: 100%;
    min-width: 0;
    padding: 5px 8px;
    gap: 3px;
  }
  .anc-world-hud__title-row {
    gap: 5px;
    justify-content: space-between;
    min-width: 0;
  }
  .anc-world-hud__region {
    font-size: 0.88rem;
    min-width: 0;
    overflow-wrap: anywhere;
  }
  .anc-world-hud__biome {
    font-size: 0.58rem;
    padding: 2px 6px;
    gap: 4px;
  }
  .anc-world-hud__sector-tag {
    font-size: 0.66rem;
    padding: 2px 7px 2px 5px;
    max-width: 100%;
  }
  .anc-world-hud__badges {
    gap: 4px;
  }
  .anc-world-hud__badges .anc-badge {
    font-size: 0.64rem;
    padding: 1px 5px;
  }

  .anc-world-dock {
    width: 100%;
    max-width: 100%;
    min-width: 0;
    margin-left: 0;
    flex-wrap: nowrap;
    justify-content: stretch;
    gap: 6px;
  }
  .anc-world-toolbtn {
    flex: 1 1 auto;
    min-width: var(--anc-tap);
    min-height: var(--anc-tap);
    padding: 6px 6px;
    font-size: 0.74rem;
    gap: 4px;
    white-space: nowrap;
  }
  .anc-world-kbd {
    display: none;
  }

  /* Edge-to-edge 15x15 overworld stage aligned right below top HUD, clearing the bottom dock */
  .anc-world-stage {
    position: relative;
    inset: auto;
    order: 2;
    flex: 1 1 auto;
    min-width: 0;
    min-height: 0;
    width: 100%;
    max-width: 100%;
    padding: 0 0 var(--anc-world-dock-clearance);
    align-items: flex-start;
    justify-content: center;
  }
  .anc-world-board {
    width: min(100%, calc(100dvh - 250px));
    width: min(100cqw, 100cqh);
    max-width: 100%;
    max-height: 100%;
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

  /* Thumb-ergonomic 8-way Compass Rose D-pad (>= 44px targets) docked safely above #169 bottom dock */
  .anc-world-pad-dock {
    right: 8px;
    bottom: var(--anc-world-dock-clearance);
  }
  .anc-compass--floating {
    grid-template-columns: repeat(3, var(--anc-tap));
    grid-template-rows: repeat(3, var(--anc-tap));
    gap: 5px;
    padding: 7px;
    border-radius: 16px;
    opacity: 0.94;
  }
  .anc-compass--floating .anc-compass__slot {
    width: var(--anc-tap);
    height: var(--anc-tap);
  }
  .anc-compass--floating .anc-button.anc-compass__btn {
    width: var(--anc-tap);
    height: var(--anc-tap);
    min-width: var(--anc-tap);
    min-height: var(--anc-tap);
  }

  /* Bottom-left RPG status toast clears the D-pad and bottom dock; hide desktop keyboard shortcut hint */
  .anc-world-bottom-left {
    left: 8px;
    bottom: var(--anc-world-dock-clearance);
    max-width: calc(100% - 180px);
  }
  .anc-world-bottom-left--wide {
    max-width: calc(100% - 16px);
  }
  .anc-world-hint {
    display: none;
  }

  /* Floating wild encounter, boss challenge, and contest banners clear the raised World medallion */
  .anc-world-encounter-dock {
    bottom: var(--anc-world-dock-clearance);
    width: calc(100% - 16px);
    max-width: 440px;
  }
  .anc-encounter-banner {
    padding: 10px 12px;
    gap: 10px;
  }
  .anc-encounter-banner__lead {
    flex: 1 1 100%;
  }
  .anc-encounter-banner__copy {
    font-size: 0.86rem;
  }
  .anc-encounter-banner__actions {
    width: 100%;
    gap: 8px;
  }
  .anc-encounter-banner__actions .anc-button {
    flex: 1 1 0;
    min-height: var(--anc-tap);
    touch-action: manipulation;
  }

  /* Bottom-anchored Terrain Key drawer cleanly clears top HUD and #169 bottom dock */
  .anc-world-key-popover {
    top: auto;
    left: 8px;
    right: 8px;
    bottom: var(--anc-world-dock-clearance);
    width: auto;
    max-width: calc(100% - 16px);
    max-height: calc(100% - var(--anc-world-dock-clearance) - 56px);
    padding: 10px 12px;
    overflow-y: auto;
    overflow-x: hidden;
    overscroll-behavior: contain;
    -webkit-overflow-scrolling: touch;
  }
  .anc-world-closebtn {
    width: var(--anc-tap);
    height: var(--anc-tap);
    min-width: var(--anc-tap);
    min-height: var(--anc-tap);
  }
  .anc-legend-grid {
    gap: 6px;
  }
  .anc-legend__item {
    min-width: 0;
    padding: 4px 5px;
    gap: 6px;
  }
  .anc-legend__text {
    font-size: 0.72rem;
  }

  /* Full-card Island Atlas & Region Zoom modal fills phone viewport cleanly above #169 bottom dock */
  .anc-world-atlas-backdrop {
    padding: 4px 4px var(--anc-world-dock-clearance);
    align-items: stretch;
    overflow: hidden;
  }
  .anc-world-atlas-panel {
    width: 100%;
    max-width: 100%;
    max-height: 100%;
    min-height: 0;
    border-width: 2px;
  }
  .anc-world-atlas-panel__header {
    padding: 6px 10px;
    flex: 0 0 auto;
  }
  .anc-world-atlas-panel__title {
    font-size: 0.94rem;
    gap: 6px;
  }
  .anc-world-atlas-panel__shortcut {
    display: none;
  }
  .anc-world-atlas-panel__body {
    padding: 6px 8px 10px;
    flex: 1 1 auto;
    min-height: 0;
    max-width: 100%;
    overflow-y: auto;
    overflow-x: hidden;
    overscroll-behavior: contain;
    -webkit-overflow-scrolling: touch;
  }

  /* World Overmap: crisp boxless Tolkien cartographic labels legible at 375px to 430px */
  .anc-atlas-macro {
    min-width: 0;
    max-width: 100%;
    gap: 8px;
  }
  .anc-overmap-frame {
    padding: 3px;
    border-width: 2px;
    max-width: 100%;
  }
  .anc-overmap-stage {
    border-width: 1.5px;
    max-width: 100%;
  }
  .anc-overmap-hud {
    top: 6px;
    left: 10px;
    right: 10px;
  }
  .anc-overmap-hud__caption {
    font-size: 0.56rem;
    letter-spacing: 0.08em;
  }
  .anc-compass-rose__cardinal {
    font-size: 12px;
    stroke-width: 3px;
  }
  .anc-compass-rose__cardinal--n {
    font-size: 13px;
  }
  .anc-lotr-here-group {
    transform: translateY(-9px);
  }
  .anc-lotr-meta-row {
    transform: translateY(9px);
  }
  .anc-lotr-name--open {
    font-size: 24px;
    letter-spacing: 0.07em;
    stroke-width: 4.8px;
  }
  .anc-lotr-here {
    font-size: 14px;
    letter-spacing: 0.1em;
    stroke-width: 3.4px;
  }
  .anc-lotr-count {
    font-size: 16px;
    letter-spacing: 0.08em;
    stroke-width: 3.6px;
  }
  .anc-lotr-name--locked {
    font-size: 21px;
    letter-spacing: 0.07em;
    stroke-width: 4.2px;
    transform: translateY(5px);
  }
  .anc-lotr-name--uncharted {
    font-size: 17px;
    letter-spacing: 0.1em;
    stroke-width: 3.4px;
    opacity: 0.65;
  }
  .anc-map-pin,
  .anc-map-pin-locked {
    min-width: 72px;
    min-height: var(--anc-tap);
  }
  .anc-overmap-beacon__tooltip {
    display: none;
  }

  /* Locked region gate callout, quick-travel routes, and travel confirmation (all >= 44px) */
  .anc-overmap-gate-banner {
    padding: 9px 10px;
    gap: 8px;
  }
  .anc-shrine-gate-hide {
    min-height: var(--anc-tap);
    padding: 6px 14px;
    font-size: 0.78rem;
  }
  .anc-overmap-footer {
    min-width: 0;
    max-width: 100%;
    gap: 8px;
  }
  .anc-overmap-footer__hint {
    font-size: 0.78rem;
  }
  .anc-overmap-quicktravel {
    flex-direction: column;
    align-items: stretch;
    padding: 8px;
    gap: 7px;
  }
  .anc-travel-routes {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 6px;
    width: 100%;
  }
  .anc-travel-routes > span {
    display: flex;
    min-width: 0;
  }
  .anc-shrine-travel-btn {
    width: 100%;
    min-width: 0;
    min-height: var(--anc-tap);
    padding: 6px 8px;
    font-size: 0.74rem;
    gap: 5px;
  }
  .anc-travel-confirm {
    padding: 10px;
    gap: 8px;
  }
  .anc-travel-confirm__prompt {
    flex: 1 1 100%;
    font-size: 0.84rem;
    line-height: 1.35;
  }
  .anc-travel-confirm__actions {
    display: flex;
    width: 100%;
    gap: 8px;
  }
  .anc-shrine-confirm-btn {
    flex: 1 1 0;
    min-height: var(--anc-tap);
    padding: 6px 10px;
    font-size: 0.78rem;
  }

  /* Full-Card Zoomed Region Atlas View (3x3 Biome Map Breakdown) on Phone */
  .anc-region-view {
    min-width: 0;
    max-width: 100%;
    gap: 10px;
  }
  .anc-region-view__topbar {
    gap: 8px;
    padding-bottom: 8px;
  }
  .anc-shrine-back-btn {
    min-height: var(--anc-tap);
    padding: 6px 12px;
    font-size: 0.78rem;
  }
  .anc-region-view__stats {
    margin-left: auto;
    gap: 5px;
  }
  .anc-region-view__identity {
    order: 3;
    flex: 1 1 100%;
    gap: 6px;
  }
  .anc-region-view__title {
    font-size: 1.02rem;
  }
  .anc-region-grid-stage {
    padding: 6px;
    border-width: 2px;
    max-width: 100%;
  }
  .anc-region-grid {
    gap: 6px;
  }
  .anc-region-tile {
    min-height: 104px;
    padding: 5px 4px;
    gap: 4px;
  }
  .anc-region-tile__coord {
    font-size: 0.48rem;
    padding: 1px 4px;
  }
  .anc-region-tile__sprite {
    width: 26px;
    height: 26px;
  }
  .anc-region-tile__traveler-ring {
    width: 34px;
    height: 34px;
  }
  .anc-region-tile__boss-badge,
  .anc-region-tile__seen-badge {
    font-size: 0.52rem;
    padding: 2px 5px;
  }
  .anc-region-tile__footer {
    font-size: 0.56rem;
    padding: 3px 4px;
    gap: 3px;
  }
  .anc-region-tile__travel-word {
    font-size: 0.54rem;
  }
  .anc-shrine-energy-coin--compact {
    font-size: 0.56rem;
    padding: 1px 4px;
  }
  .anc-region-view__footer {
    min-width: 0;
    max-width: 100%;
    gap: 8px;
  }
}

/* Short-landscape phone refinement: keep HUD + tool dock on one compact strip for board height */
@media (max-width: ${WORLD_PHONE_MAX_WIDTH}) and (max-height: 500px) {
  .anc-world-topbar {
    flex-wrap: nowrap;
    align-items: center;
  }
  .anc-world-hud-float {
    width: auto;
    flex: 1 1 auto;
  }
  .anc-world-dock {
    width: auto;
    flex: 0 0 auto;
  }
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
  .anc-tile__player-sprite,
  .anc-atlas-macro,
  .anc-region-view,
  .anc-island-seafoam,
  .anc-ocean-waves,
  .anc-svg-cloud-drift--a,
  .anc-svg-cloud-drift--b,
  .anc-svg-cloud-drift--c,
  .anc-lotr-compass-diamond,
  .anc-region-tile__compass-star,
  .anc-region-tile__sprite,
  .anc-mist-puff {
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
