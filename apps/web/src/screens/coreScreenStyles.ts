// Shared Daylight Shrine RPG screen styling and crisp 12x12 pixel emblems for Game, Tasks, Feed, and Unlocks (#86, #90, #41).
// Uses design tokens from ../ui-kit so every screen shares Artsy Option #3 "Daylight Shrine & Stone" (D-82, D-83).
import { createElement } from "react";
import type { LifeSkillId } from "../../../../packages/contracts/src/index.ts";
import { breakpoints, glyphPath, PIXEL_ICON_GRID, type PixelIconScale } from "../ui-kit";

export const CORE_PIXEL_GLYPHS = {
  // Winged boot for Running
  running: [
    "............",
    "....###.....",
    "...####.....",
    "..#####.....",
    ".###.##.....",
    "....####....",
    "....#####...",
    "...#######..",
    "..#########.",
    "..#########.",
    "..#########.",
    "............",
  ],
  // Racquet & court ball for Tennis
  tennis: [
    "....####....",
    "...######...",
    "..##.##.##..",
    "..########..",
    "..##.##.##..",
    "...######...",
    "....####....",
    ".....##...##",
    ".....##...##",
    ".....##.....",
    "....####....",
    "............",
  ],
  // Flagstick & green cup for Golf
  golf: [
    "............",
    "....##......",
    "....######..",
    "....#######.",
    "....######..",
    "....##......",
    "....##......",
    "....##......",
    "....##......",
    "..######....",
    ".##########.",
    "............",
  ],
  // Vitality spring drop for Survival (hydration, sleep, nutrition)
  survival: [
    ".....##.....",
    ".....##.....",
    "....####....",
    "...######...",
    "..##.#####..",
    "..#.######..",
    ".##.#######.",
    ".##########.",
    ".##########.",
    "..########..",
    "...######...",
    "............",
  ],
  // Steaming hearth cauldron for Cooking
  cooking: [
    "...#..#..#..",
    "..#..#..#...",
    "............",
    "..########..",
    ".##########.",
    "##.######.##",
    ".##########.",
    ".##########.",
    "..########..",
    "...######...",
    "..##....##..",
    "............",
  ],
  // Bold wax-seal checkmark
  check: [
    "............",
    ".........##.",
    "........###.",
    ".......###..",
    "..##..###...",
    ".###.###....",
    "..#####.....",
    "...###......",
    "....#.......",
    "............",
    "............",
    "............",
  ],
  // Carved stone padlock
  lock: [
    "............",
    "....####....",
    "...##..##...",
    "...##..##...",
    "..########..",
    "..########..",
    "..###..###..",
    "..###..###..",
    "..####.###..",
    "..########..",
    "..########..",
    "............",
  ],
  // Open shrine seal / unlocked padlock
  unlock: [
    "............",
    "......####..",
    ".....##..##.",
    ".........##.",
    "..########..",
    "..########..",
    "..###..###..",
    "..###..###..",
    "..####.###..",
    "..########..",
    "..########..",
    "............",
  ],
  // Sunlit energy bolt
  energy: [
    "......###...",
    ".....###....",
    "....###.....",
    "...###......",
    "..########..",
    "..########..",
    "......###...",
    ".....###....",
    "....###.....",
    "...###......",
    "..###.......",
    "............",
  ],
  // Radiant XP star
  xp: [
    ".....##.....",
    ".....##.....",
    "....####....",
    "..########..",
    ".##########.",
    "...######...",
    "...######...",
    "..###..###..",
    "..##....##..",
    ".##......##.",
    "............",
    "............",
  ],
  // Adventure chronicle scroll
  scroll: [
    "..########..",
    ".##......##.",
    ".##.####.##.",
    "..#......#..",
    "..#.####.#..",
    "..#......#..",
    "..#.###..#..",
    "..#......#..",
    ".##......##.",
    ".##########.",
    "..########..",
    "............",
  ],
  // Milestone shrine chalice / trophy
  trophy: [
    "............",
    "..########..",
    ".##########.",
    ".#.######.#.",
    ".#.######.#.",
    "..########..",
    "...######...",
    "....####....",
    ".....##.....",
    "...######...",
    "..########..",
    "............",
  ],
} as const satisfies Record<string, readonly string[]>;

export type CorePixelGlyphName = keyof typeof CORE_PIXEL_GLYPHS;

export interface LifeSkillGuildMeta {
  id: LifeSkillId;
  guildLabel: string;
  glyph: CorePixelGlyphName;
  accentVar: string;
  softVar: string;
}

export const LIFE_SKILL_GUILD_META: Readonly<Record<LifeSkillId, LifeSkillGuildMeta>> = {
  running: {
    id: "running",
    guildLabel: "Swift Stride Guild",
    glyph: "running",
    accentVar: "var(--anc-color-class-zephyrn)",
    softVar: "var(--anc-color-class-zephyrn-soft)",
  },
  tennis: {
    id: "tennis",
    guildLabel: "Court Rally Guild",
    glyph: "tennis",
    accentVar: "var(--anc-color-class-emberoth)",
    softVar: "var(--anc-color-class-emberoth-soft)",
  },
  golf: {
    id: "golf",
    guildLabel: "Fairway Precision Guild",
    glyph: "golf",
    accentVar: "var(--anc-color-class-briaroth)",
    softVar: "var(--anc-color-class-briaroth-soft)",
  },
  survival: {
    id: "survival",
    guildLabel: "Vitality Spring Guild",
    glyph: "survival",
    accentVar: "var(--anc-color-class-thalune)",
    softVar: "var(--anc-color-class-thalune-soft)",
  },
  cooking: {
    id: "cooking",
    guildLabel: "Hearth & Feast Guild",
    glyph: "cooking",
    accentVar: "var(--anc-color-class-wanderyn)",
    softVar: "var(--anc-color-class-wanderyn-soft)",
  },
};

export interface CorePixelIconProps {
  name: CorePixelGlyphName;
  scale?: PixelIconScale;
  className?: string;
}

/** Crisp 12x12 integer-scaled pixel icon rendered in currentColor. Decorative: pair with text. */
export function CorePixelIcon({ name, scale = 2, className }: CorePixelIconProps) {
  const size = PIXEL_ICON_GRID * scale;
  return createElement(
    "svg",
    {
      className: className ? `anc-icon ${className}` : "anc-icon",
      width: size,
      height: size,
      viewBox: `0 0 ${PIXEL_ICON_GRID} ${PIXEL_ICON_GRID}`,
      shapeRendering: "crispEdges",
      "aria-hidden": "true",
      focusable: "false",
    },
    createElement("path", { fill: "currentColor", d: glyphPath(CORE_PIXEL_GLYPHS[name]) }),
  );
}

const ink = "var(--anc-color-ink)";

export const coreScreenCss = `
/* ==========================================================================
   Sunlit Shrine Loading Screen & Shell Notices (Game.tsx)
   ========================================================================== */
.anc-core-loader-wrap {
  display: grid;
  place-items: center;
  min-height: min(68vh, 520px);
  padding: var(--anc-space-md) 0;
}

.anc-core-loader {
  width: 100%;
  max-width: 460px;
  text-align: center;
  padding: 0;
  overflow: hidden;
}

.anc-core-loader__banner {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: var(--anc-space-sm);
  padding: var(--anc-space-sm) var(--anc-space-md);
  background: linear-gradient(180deg, var(--anc-color-timber-light) 0%, var(--anc-color-timber) 25%, var(--anc-color-timber-dark) 100%);
  color: var(--anc-color-gold-bright);
  border-bottom: 2px solid ${ink};
  box-shadow: inset 0 -2px 0 var(--anc-color-sunlight);
  font-family: var(--anc-font-pixel);
  font-size: 0.72rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-shadow: 0 2px 0 ${ink};
}

.anc-core-loader__body {
  display: grid;
  justify-items: center;
  gap: var(--anc-space-sm);
  padding: var(--anc-space-xl) var(--anc-space-lg);
}

.anc-core-loader__stage {
  position: relative;
  display: grid;
  place-items: center;
  width: 216px;
  height: 204px;
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background:
    radial-gradient(circle at 50% 42%, rgba(255, 225, 125, 0.7) 0%, rgba(242, 179, 61, 0.24) 44%, transparent 70%),
    linear-gradient(180deg, var(--anc-color-parchment-light) 0%, var(--anc-color-parchment) 72%, var(--anc-color-stone) 72%, var(--anc-color-stone-tile) 100%);
  box-shadow:
    inset 0 2px 0 var(--anc-color-white),
    inset 0 -4px 0 var(--anc-color-stone-dark),
    0 3px 0 var(--anc-color-stone-shadow);
  overflow: hidden;
}

.anc-core-loader__pedestal {
  position: absolute;
  bottom: 14px;
  width: 132px;
  height: 16px;
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background: linear-gradient(180deg, var(--anc-color-stone-light) 0%, var(--anc-color-stone-dark) 100%);
  box-shadow: inset 0 2px 0 rgba(255, 255, 255, 0.45);
}

.anc-core-loader__sprite {
  position: relative;
  z-index: 1;
}

.anc-core-loader__heading {
  margin: var(--anc-space-xs) 0 0;
  font-family: var(--anc-font-heading);
  font-size: 1.35rem;
  font-weight: 800;
  color: ${ink};
}

.anc-core-loader__status {
  margin: 0;
  display: inline-flex;
  align-items: center;
  gap: var(--anc-space-sm);
  padding: 4px var(--anc-space-md);
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background: var(--anc-color-parchment-deep);
  font-family: var(--anc-font-pixel);
  font-size: 0.78rem;
  font-weight: 700;
  color: ${ink};
}

.anc-core-loader__dots {
  display: inline-flex;
  gap: 4px;
  align-items: center;
}

.anc-core-loader__dot {
  width: 6px;
  height: 6px;
  border: 1px solid ${ink};
  background: var(--anc-color-sunlight);
  animation: anc-core-dot-step 1.2s steps(1) infinite;
}
.anc-core-loader__dot:nth-child(2) { animation-delay: 0.3s; }
.anc-core-loader__dot:nth-child(3) { animation-delay: 0.6s; }

.anc-core-loader__hint {
  margin: 0;
  font-size: 0.9rem;
  color: var(--anc-color-ink-soft);
  max-width: 34ch;
}

@keyframes anc-core-dot-step {
  0%, 100% { background: var(--anc-color-parchment-light); transform: translateY(0); }
  45% { background: var(--anc-color-sunlight); transform: translateY(-2px); }
}

.anc-core-notice-card {
  max-width: 640px;
  margin: 0 auto;
  display: grid;
  gap: var(--anc-space-md);
}

.anc-core-notice-card__head {
  display: flex;
  align-items: center;
  gap: var(--anc-space-md);
}

.anc-core-notice-card__medallion {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 48px;
  height: 48px;
  flex: none;
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background: linear-gradient(180deg, var(--anc-color-gold-bright) 0%, var(--anc-color-sunlight) 100%);
  color: ${ink};
  box-shadow: inset 0 2px 0 var(--anc-color-white), 0 2px 0 ${ink};
}

.anc-core-notice-card__title {
  margin: 0;
  font-family: var(--anc-font-heading);
  font-size: 1.2rem;
  font-weight: 800;
}

.anc-core-notice-card__copy {
  margin: 4px 0 0;
  color: var(--anc-color-ink-soft);
  font-size: 0.94rem;
}

.anc-core-notice-card__actions {
  display: flex;
  flex-wrap: wrap;
  gap: var(--anc-space-sm);
}

/* ==========================================================================
   Shared Screen Stack & Loading Parchment Card
   ========================================================================== */
.anc-core-stack {
  display: grid;
  gap: var(--anc-space-lg);
  max-width: 1120px;
  margin: 0 auto;
}

.anc-core-loading-card {
  display: flex;
  align-items: center;
  gap: var(--anc-space-md);
  padding: var(--anc-space-lg);
}

.anc-core-loading-card__crest {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  flex: none;
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background: var(--anc-color-parchment-deep);
  color: var(--anc-color-timber-dark);
  box-shadow: 0 2px 0 ${ink};
}

.anc-core-loading-card__text {
  margin: 0;
  font-family: var(--anc-font-pixel);
  font-size: 0.85rem;
  color: ${ink};
}

.anc-core-status-banner {
  margin: 0;
  display: flex;
  align-items: center;
  gap: var(--anc-space-sm);
  padding: var(--anc-space-sm) var(--anc-space-md);
  border: 2px solid var(--anc-color-ember);
  border-radius: var(--anc-radius-sm);
  background: var(--anc-color-class-emberoth-soft);
  color: ${ink};
  font-weight: 800;
  box-shadow: inset 4px 0 0 var(--anc-color-ember), 0 3px 0 var(--anc-color-stone-shadow);
}

/* ==========================================================================
   Daily Quest Board Hero (TasksScreen.tsx)
   ========================================================================== */
.anc-core-quest-hero {
  position: relative;
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background: linear-gradient(180deg, var(--anc-color-white) 0%, var(--anc-color-parchment-light) 35%, var(--anc-color-parchment) 100%);
  box-shadow:
    inset 0 2px 0 var(--anc-color-white),
    inset 0 -3px 0 var(--anc-color-parchment-deep),
    0 4px 0 var(--anc-color-stone-shadow);
  overflow: hidden;
}

.anc-core-quest-hero__trim {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--anc-space-sm);
  flex-wrap: wrap;
  padding: var(--anc-space-xs) var(--anc-space-md);
  background: linear-gradient(180deg, var(--anc-color-timber-light) 0%, var(--anc-color-timber) 24%, var(--anc-color-timber-dark) 100%);
  color: var(--anc-color-parchment-light);
  border-bottom: 2px solid ${ink};
  box-shadow: inset 0 -2px 0 var(--anc-color-sunlight);
}

.anc-core-quest-hero__eyebrow {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-family: var(--anc-font-pixel);
  font-size: 0.7rem;
  font-weight: 700;
  letter-spacing: 0.06em;
  color: var(--anc-color-gold-bright);
  text-shadow: 0 1px 0 ${ink};
}

.anc-core-quest-hero__day-stamp {
  font-family: var(--anc-font-pixel);
  font-size: 0.65rem;
  color: var(--anc-color-parchment);
  opacity: 0.92;
}

.anc-core-quest-hero__body {
  display: grid;
  gap: var(--anc-space-md);
  padding: var(--anc-space-md);
}

.anc-core-quest-hero__top {
  display: grid;
  gap: var(--anc-space-md);
}

.anc-core-quest-hero__title {
  margin: 0;
  font-family: var(--anc-font-heading);
  font-size: 1.45rem;
  font-weight: 800;
  letter-spacing: 0.02em;
  color: ${ink};
}

.anc-core-quest-hero__subtitle {
  margin: 4px 0 0;
  font-size: 0.95rem;
  color: var(--anc-color-ink-soft);
}

.anc-core-kpi-row {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: var(--anc-space-sm);
}

.anc-core-kpi {
  display: grid;
  gap: 2px;
  padding: var(--anc-space-sm);
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background: linear-gradient(180deg, var(--anc-color-parchment-light) 0%, var(--anc-color-parchment-deep) 100%);
  box-shadow: inset 0 2px 0 var(--anc-color-white), 0 2px 0 ${ink};
  min-width: 0;
}

.anc-core-kpi--complete {
  background: linear-gradient(180deg, var(--anc-color-class-briaroth-soft) 0%, #D2EBC8 100%);
  border-color: var(--anc-color-moss);
}

.anc-core-kpi__label {
  font-family: var(--anc-font-pixel);
  font-size: 0.6rem;
  font-weight: 700;
  text-transform: uppercase;
  color: var(--anc-color-ink-soft);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.anc-core-kpi__value {
  display: inline-flex;
  align-items: baseline;
  gap: 4px;
  font-family: var(--anc-font-numeric);
  font-variant-numeric: tabular-nums;
  font-size: 1.15rem;
  font-weight: 800;
  color: ${ink};
}

.anc-core-kpi__note {
  font-size: 0.74rem;
  font-weight: 700;
  color: var(--anc-color-ink-soft);
}

@media (min-width: ${breakpoints.tablet}px) {
  .anc-core-quest-hero__body { padding: var(--anc-space-lg); }
  .anc-core-quest-hero__top {
    grid-template-columns: minmax(0, 1.25fr) minmax(0, 1fr);
    align-items: center;
    gap: var(--anc-space-lg);
  }
}

/* ==========================================================================
   Responsive Skill Guild Cards Grid (TasksScreen.tsx)
   ========================================================================== */
.anc-core-section-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--anc-space-sm);
  flex-wrap: wrap;
}

.anc-core-section-heading__title {
  margin: 0;
  display: inline-flex;
  align-items: center;
  gap: var(--anc-space-sm);
  font-family: var(--anc-font-heading);
  font-size: 1.2rem;
  font-weight: 800;
  color: ${ink};
}

.anc-core-section-heading__sub {
  margin: 0;
  font-family: var(--anc-font-pixel);
  font-size: 0.68rem;
  color: var(--anc-color-ink-soft);
}

.anc-core-guild-grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: var(--anc-space-md);
}

.anc-core-guild {
  display: flex;
  flex-direction: column;
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background: linear-gradient(180deg, var(--anc-color-parchment-light) 0%, var(--anc-color-parchment) 100%);
  box-shadow:
    inset 0 2px 0 var(--anc-color-white),
    inset 0 -3px 0 var(--anc-color-parchment-deep),
    0 4px 0 var(--anc-color-stone-shadow);
  overflow: hidden;
}

.anc-core-guild__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--anc-space-sm);
  padding: var(--anc-space-sm) var(--anc-space-md);
  background: var(--anc-guild-accent, var(--anc-color-timber));
  color: var(--anc-color-white);
  border-bottom: 2px solid ${ink};
  box-shadow:
    inset 0 2px 0 rgba(255, 255, 255, 0.28),
    inset 0 -2px 0 rgba(30, 23, 46, 0.25);
}

.anc-core-guild--running { --anc-guild-accent: var(--anc-color-class-zephyrn); --anc-guild-soft: var(--anc-color-class-zephyrn-soft); }
.anc-core-guild--tennis { --anc-guild-accent: var(--anc-color-class-emberoth); --anc-guild-soft: var(--anc-color-class-emberoth-soft); }
.anc-core-guild--golf { --anc-guild-accent: var(--anc-color-class-briaroth); --anc-guild-soft: var(--anc-color-class-briaroth-soft); }
.anc-core-guild--survival { --anc-guild-accent: var(--anc-color-class-thalune); --anc-guild-soft: var(--anc-color-class-thalune-soft); }
.anc-core-guild--cooking { --anc-guild-accent: var(--anc-color-class-wanderyn); --anc-guild-soft: var(--anc-color-class-wanderyn-soft); }

.anc-core-guild__identity {
  display: flex;
  align-items: center;
  gap: var(--anc-space-sm);
  min-width: 0;
}

.anc-core-guild__emblem {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  flex: none;
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background: var(--anc-color-parchment-light);
  color: var(--anc-guild-accent, ${ink});
  box-shadow: inset 0 2px 0 var(--anc-color-white), 0 2px 0 ${ink};
}

.anc-core-guild__titles {
  min-width: 0;
}

.anc-core-guild__name {
  margin: 0;
  font-family: var(--anc-font-heading);
  font-size: 1.15rem;
  font-weight: 800;
  line-height: 1.15;
  letter-spacing: 0.03em;
  color: var(--anc-color-white);
  text-shadow: 0 2px 0 ${ink};
}

.anc-core-guild__meta {
  margin: 2px 0 0;
  font-size: 0.76rem;
  font-weight: 700;
  color: var(--anc-color-parchment-light);
  opacity: 0.94;
}

.anc-core-guild__crests {
  display: inline-flex;
  align-items: center;
  gap: var(--anc-space-xs);
  flex-shrink: 0;
}

.anc-core-level-crest {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 4px var(--anc-space-sm);
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background: linear-gradient(180deg, var(--anc-color-gold-bright) 0%, var(--anc-color-sunlight) 100%);
  color: ${ink};
  font-family: var(--anc-font-pixel);
  font-size: 0.76rem;
  font-weight: 700;
  box-shadow: inset 0 1px 0 var(--anc-color-white), 0 2px 0 ${ink};
  white-space: nowrap;
}

.anc-core-guild__body {
  display: grid;
  gap: var(--anc-space-md);
  padding: var(--anc-space-md);
  flex: 1;
}

.anc-core-guild__xp {
  padding: var(--anc-space-sm);
  border: 2px solid var(--anc-color-parchment-deep);
  border-radius: var(--anc-radius-sm);
  background: rgba(251, 243, 222, 0.85);
}

.anc-core-quest-list {
  display: grid;
  gap: var(--anc-space-sm);
  margin: 0;
  padding: 0;
  list-style: none;
}

.anc-core-quest {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--anc-space-sm);
  padding: var(--anc-space-sm) var(--anc-space-md);
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background: linear-gradient(180deg, var(--anc-color-white) 0%, var(--anc-color-parchment-light) 100%);
  box-shadow:
    inset 4px 0 0 var(--anc-guild-accent, var(--anc-color-timber)),
    0 2px 0 var(--anc-color-parchment-deep);
  transition: transform 60ms steps(1), box-shadow 60ms steps(1);
}

@media (hover: hover) {
  .anc-core-quest:not(.anc-core-quest--done):hover {
    transform: translateY(-1px);
    box-shadow:
      inset 4px 0 0 var(--anc-guild-accent, var(--anc-color-timber)),
      0 3px 0 var(--anc-color-stone-shadow);
  }
}

.anc-core-quest--done {
  background: linear-gradient(180deg, #F0F8EC 0%, var(--anc-color-class-briaroth-soft) 100%);
  border-color: var(--anc-color-moss);
  box-shadow:
    inset 4px 0 0 var(--anc-color-moss),
    0 2px 0 rgba(63, 122, 51, 0.25);
}

.anc-core-quest__info {
  display: grid;
  gap: 5px;
  min-width: 0;
  flex: 1;
}

.anc-core-quest__tags {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}

.anc-core-rhythm {
  display: inline-flex;
  align-items: center;
  padding: 1px 6px;
  border: 1px solid ${ink};
  border-radius: 3px;
  font-family: var(--anc-font-pixel);
  font-size: 0.6rem;
  font-weight: 700;
  letter-spacing: 0.04em;
  text-transform: uppercase;
}
.anc-core-rhythm--daily { background: var(--anc-color-gold-bright); color: ${ink}; }
.anc-core-rhythm--weekly { background: var(--anc-color-class-thalune-soft); color: ${ink}; }
.anc-core-rhythm--monthly { background: var(--anc-color-class-noctharn-soft); color: ${ink}; }

.anc-core-quest__activity {
  font-size: 0.74rem;
  font-weight: 700;
  color: var(--anc-color-ink-soft);
}

.anc-core-quest__label {
  font-size: 0.98rem;
  font-weight: 800;
  color: ${ink};
  line-height: 1.25;
}

.anc-core-quest--done .anc-core-quest__label {
  color: var(--anc-color-moss);
}

.anc-core-quest__rewards {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}

.anc-core-quest__xp-note {
  font-size: 0.72rem;
  font-weight: 700;
  color: var(--anc-color-ink-soft);
}

.anc-core-tick-btn {
  flex-shrink: 0;
  min-width: 84px;
}

.anc-core-tick-btn--done.anc-button:disabled {
  opacity: 1;
  background: linear-gradient(180deg, #539745 0%, var(--anc-color-moss) 100%);
  color: var(--anc-color-white);
  border-color: ${ink};
  box-shadow: inset 0 2px 0 rgba(255, 255, 255, 0.25), 0 2px 0 ${ink};
  cursor: default;
}

.anc-core-guild__empty {
  margin: 0;
  padding: var(--anc-space-sm);
  border: 2px dashed var(--anc-color-stone-dark);
  border-radius: var(--anc-radius-sm);
  font-size: 0.88rem;
  color: var(--anc-color-ink-soft);
  text-align: center;
}

@media (min-width: ${breakpoints.laptop}px) {
  .anc-core-guild-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: var(--anc-space-lg);
  }
  .anc-core-guild-grid > .anc-core-guild:last-child:nth-child(odd) {
    grid-column: 1 / -1;
  }
  .anc-core-guild-grid > .anc-core-guild:last-child:nth-child(odd) .anc-core-quest-list {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

/* ==========================================================================
   Town Noticeboard / Adventure Chronicle (FeedScreen.tsx)
   ========================================================================== */
.anc-core-chronicle {
  padding: 0;
  overflow: hidden;
}

.anc-core-chronicle__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--anc-space-md);
  flex-wrap: wrap;
  padding: var(--anc-space-md) var(--anc-space-lg);
  background: linear-gradient(180deg, var(--anc-color-timber-light) 0%, var(--anc-color-timber) 22%, var(--anc-color-timber-dark) 100%);
  color: var(--anc-color-parchment-light);
  border-bottom: 2px solid ${ink};
  box-shadow: inset 0 -3px 0 var(--anc-color-sunlight);
}

.anc-core-chronicle__eyebrow {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-family: var(--anc-font-pixel);
  font-size: 0.68rem;
  color: var(--anc-color-gold-bright);
  letter-spacing: 0.06em;
}

.anc-core-chronicle__title {
  margin: 4px 0 0;
  font-family: var(--anc-font-heading);
  font-size: 1.4rem;
  font-weight: 800;
  color: var(--anc-color-parchment-light);
  text-shadow: 0 2px 0 ${ink};
}

.anc-core-chronicle__subtitle {
  margin: 2px 0 0;
  font-size: 0.86rem;
  color: var(--anc-color-parchment);
  opacity: 0.92;
}

.anc-core-chronicle__stats {
  display: flex;
  align-items: center;
  gap: var(--anc-space-xs);
  flex-wrap: wrap;
}

.anc-core-chronicle__body {
  padding: var(--anc-space-md);
}

@media (min-width: ${breakpoints.tablet}px) {
  .anc-core-chronicle__body { padding: var(--anc-space-lg); }
}

.anc-core-chronicle__empty {
  display: grid;
  justify-items: center;
  gap: var(--anc-space-sm);
  padding: var(--anc-space-xl) var(--anc-space-md);
  border: 2px dashed var(--anc-color-stone-dark);
  border-radius: var(--anc-radius-sm);
  background: rgba(251, 243, 222, 0.72);
  text-align: center;
}

.anc-core-chronicle__empty-crest {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 56px;
  height: 56px;
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background: linear-gradient(180deg, var(--anc-color-gold-bright) 0%, var(--anc-color-sunlight) 100%);
  color: ${ink};
  box-shadow: inset 0 2px 0 var(--anc-color-white), 0 3px 0 ${ink};
}

.anc-core-chronicle__empty-title {
  margin: var(--anc-space-xs) 0 0;
  font-family: var(--anc-font-heading);
  font-size: 1.15rem;
  font-weight: 800;
  color: ${ink};
}

.anc-core-chronicle__empty-copy {
  margin: 0;
  font-size: 0.94rem;
  font-weight: 700;
  color: ${ink};
}

.anc-core-chronicle__empty-hint {
  margin: 0;
  font-size: 0.85rem;
  color: var(--anc-color-ink-soft);
}

.anc-core-timeline {
  position: relative;
  display: grid;
  gap: var(--anc-space-md);
  margin: 0;
  padding: 0;
  list-style: none;
}

.anc-core-timeline::before {
  content: "";
  position: absolute;
  top: 22px;
  bottom: 22px;
  left: 21px;
  width: 4px;
  background: var(--anc-color-stone-dark);
  border-left: 1px solid ${ink};
  border-right: 1px solid ${ink};
}

.anc-core-entry {
  position: relative;
  display: grid;
  grid-template-columns: 46px minmax(0, 1fr);
  gap: var(--anc-space-sm);
  align-items: start;
}

.anc-core-entry--running { --anc-entry-accent: var(--anc-color-class-zephyrn); }
.anc-core-entry--tennis { --anc-entry-accent: var(--anc-color-class-emberoth); }
.anc-core-entry--golf { --anc-entry-accent: var(--anc-color-class-briaroth); }
.anc-core-entry--survival { --anc-entry-accent: var(--anc-color-class-thalune); }
.anc-core-entry--cooking { --anc-entry-accent: var(--anc-color-class-wanderyn); }

.anc-core-avatar-crest {
  position: relative;
  z-index: 1;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 46px;
  height: 46px;
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  color: var(--anc-color-white);
  font-family: var(--anc-font-heading);
  font-size: 1.15rem;
  font-weight: 800;
  text-shadow: 0 2px 0 ${ink};
  box-shadow: inset 0 2px 0 rgba(255, 255, 255, 0.3), 0 3px 0 ${ink};
}

.anc-core-avatar-crest--0 { background: var(--anc-color-plum); }
.anc-core-avatar-crest--1 { background: var(--anc-color-class-thalune); }
.anc-core-avatar-crest--2 { background: var(--anc-color-class-emberoth); }
.anc-core-avatar-crest--3 { background: var(--anc-color-class-briaroth); }
.anc-core-avatar-crest--4 { background: var(--anc-color-timber); }
.anc-core-avatar-crest--5 { background: var(--anc-color-class-zephyrn); }

.anc-core-entry__card {
  display: grid;
  gap: var(--anc-space-xs);
  padding: var(--anc-space-sm) var(--anc-space-md);
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background: linear-gradient(180deg, var(--anc-color-white) 0%, var(--anc-color-parchment-light) 100%);
  box-shadow:
    inset 4px 0 0 var(--anc-entry-accent, var(--anc-color-timber)),
    0 3px 0 var(--anc-color-stone-shadow);
}

.anc-core-entry__top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--anc-space-xs);
  flex-wrap: wrap;
}

.anc-core-entry__who-group {
  display: inline-flex;
  align-items: center;
  gap: var(--anc-space-xs);
  flex-wrap: wrap;
}

.anc-core-entry__who {
  font-family: var(--anc-font-heading);
  font-size: 1rem;
  font-weight: 800;
  color: ${ink};
}

.anc-core-skill-pill {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 2px var(--anc-space-sm);
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background: var(--anc-entry-accent, var(--anc-color-timber));
  color: var(--anc-color-white);
  font-family: var(--anc-font-pixel);
  font-size: 0.65rem;
  font-weight: 700;
  line-height: 1.25;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.25), 0 1px 0 ${ink};
}

.anc-core-entry__time {
  font-family: var(--anc-font-numeric);
  font-size: 0.78rem;
  font-weight: 700;
  color: var(--anc-color-ink-soft);
}

.anc-core-entry__body {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--anc-space-sm);
  flex-wrap: wrap;
}

.anc-core-entry__task {
  margin: 0;
  font-size: 0.98rem;
  font-weight: 700;
  color: ${ink};
}

.anc-core-xp-ribbon {
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.35),
    0 0 0 1px var(--anc-color-sunlight),
    0 2px 0 ${ink};
}

/* ==========================================================================
   Milestone Shrine Ladder (UnlocksCard.tsx)
   ========================================================================== */
.anc-core-unlocks {
  display: grid;
  gap: var(--anc-space-md);
}

.anc-core-unlocks__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--anc-space-md);
  flex-wrap: wrap;
  padding-bottom: var(--anc-space-sm);
  border-bottom: 2px solid var(--anc-color-stone-dark);
}

.anc-core-unlocks__title-group {
  display: flex;
  align-items: center;
  gap: var(--anc-space-sm);
}

.anc-core-unlocks__seal {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  flex: none;
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background: linear-gradient(180deg, var(--anc-color-gold-bright) 0%, var(--anc-color-sunlight) 100%);
  color: ${ink};
  box-shadow: inset 0 2px 0 var(--anc-color-white), 0 3px 0 ${ink};
}

.anc-core-unlocks__heading {
  margin: 0;
  font-family: var(--anc-font-heading);
  font-size: 1.2rem;
  font-weight: 800;
  color: ${ink};
}

.anc-core-unlocks__sub {
  margin: 2px 0 0;
  font-size: 0.84rem;
  font-weight: 700;
  color: var(--anc-color-ink-soft);
}

.anc-core-unlocks__badges {
  display: inline-flex;
  align-items: center;
  gap: var(--anc-space-xs);
  flex-wrap: wrap;
}

.anc-core-unlocks__next {
  display: grid;
  gap: var(--anc-space-xs);
  padding: var(--anc-space-sm) var(--anc-space-md);
  border: 2px solid var(--anc-color-gold-border);
  border-radius: var(--anc-radius-sm);
  background: linear-gradient(180deg, var(--anc-color-parchment-light) 0%, var(--anc-color-parchment) 100%);
  box-shadow: inset 0 0 0 1px var(--anc-color-sunlight), 0 2px 0 var(--anc-color-stone-shadow);
}

.anc-core-unlocks__next-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--anc-space-sm);
  flex-wrap: wrap;
  font-size: 0.86rem;
  font-weight: 800;
  color: ${ink};
}

.anc-core-unlocks__next-tag {
  font-family: var(--anc-font-pixel);
  font-size: 0.68rem;
  color: var(--anc-color-timber-dark);
}

.anc-core-unlocks__complete {
  display: flex;
  align-items: center;
  gap: var(--anc-space-sm);
  padding: var(--anc-space-sm) var(--anc-space-md);
  border: 2px solid var(--anc-color-moss);
  border-radius: var(--anc-radius-sm);
  background: var(--anc-color-class-briaroth-soft);
  color: ${ink};
  font-weight: 800;
}

.anc-core-ladder {
  display: grid;
  grid-template-columns: 1fr;
  gap: var(--anc-space-sm);
  margin: 0;
  padding: 0;
  list-style: none;
}

@media (min-width: ${breakpoints.tablet}px) {
  .anc-core-ladder {
    grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
    gap: var(--anc-space-md);
  }
}

.anc-core-milestone {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--anc-space-sm);
  padding: var(--anc-space-sm) var(--anc-space-md);
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
}

.anc-core-milestone--reached {
  background: linear-gradient(180deg, var(--anc-color-parchment-light) 0%, var(--anc-color-class-briaroth-soft) 100%);
  border-color: var(--anc-color-moss);
  box-shadow: inset 0 2px 0 var(--anc-color-white), 0 3px 0 rgba(63, 122, 51, 0.35);
}

.anc-core-milestone--locked {
  background: linear-gradient(180deg, var(--anc-color-stone-light) 0%, var(--anc-color-stone-tile) 100%);
  box-shadow: inset 0 2px 0 rgba(255, 255, 255, 0.4), inset 0 -2px 0 var(--anc-color-stone-dark), 0 3px 0 var(--anc-color-stone-shadow);
}

.anc-core-milestone--next {
  border-color: var(--anc-color-gold-border);
  box-shadow: inset 0 0 0 1px var(--anc-color-sunlight), 0 3px 0 var(--anc-color-gold-border);
}

.anc-core-milestone__left {
  display: flex;
  align-items: center;
  gap: var(--anc-space-sm);
  min-width: 0;
}

.anc-core-milestone__plaque {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  flex: none;
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  box-shadow: 0 2px 0 ${ink};
}

.anc-core-milestone--reached .anc-core-milestone__plaque {
  background: linear-gradient(180deg, #539745 0%, var(--anc-color-moss) 100%);
  color: var(--anc-color-white);
}

.anc-core-milestone--locked .anc-core-milestone__plaque {
  background: linear-gradient(180deg, var(--anc-color-stone-dark) 0%, var(--anc-color-stone-shadow) 100%);
  color: var(--anc-color-parchment-light);
}

.anc-core-milestone--next .anc-core-milestone__plaque {
  background: linear-gradient(180deg, var(--anc-color-gold-bright) 0%, var(--anc-color-sunlight) 100%);
  color: ${ink};
}

.anc-core-milestone__body {
  min-width: 0;
}

.anc-core-milestone__name {
  margin: 0;
  font-family: var(--anc-font-heading);
  font-size: 1rem;
  font-weight: 800;
  color: ${ink};
}

.anc-core-milestone__req {
  margin: 2px 0 0;
  font-size: 0.82rem;
  font-weight: 700;
  color: var(--anc-color-ink-soft);
}

/* ==========================================================================
   Reduced Motion
   ========================================================================== */
@media (prefers-reduced-motion: reduce) {
  .anc-core-loader__dot { animation: none; }
  .anc-core-quest { transition: none; }
}
`;

/** Mounts the Daylight Shrine stylesheet for core screens (Game, Tasks, Feed, Unlocks). */
export function CoreScreenStyles() {
  return createElement("style", {
    "data-ancestra-core-screens": "",
    dangerouslySetInnerHTML: { __html: coreScreenCss },
  });
}
