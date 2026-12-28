// Shared Daylight Shrine RPG screen styling and crisp 12x12 pixel emblems for Game, Tasks, Feed, and Unlocks (#86, #90, #41).
// Uses design tokens from ../ui-kit so every screen shares Artsy Option #3 "Daylight Shrine & Stone" (D-82, D-83).
import { createElement } from "react";
import type { LifeSkillId } from "../../../../packages/contracts/src/index.ts";
import { breakpoints, glyphPath, MIN_TAP_TARGET, PIXEL_ICON_GRID, type PixelIconScale } from "../ui-kit";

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
  // Dumbbell for Strength
  strength: [
    "............",
    "............",
    "..##....##..",
    ".###....###.",
    ".###....###.",
    "############",
    "############",
    ".###....###.",
    ".###....###.",
    "..##....##..",
    "............",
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
  strength: {
    id: "strength",
    guildLabel: "Iron Hall Guild",
    glyph: "strength",
    accentVar: "var(--anc-color-class-noctharn)",
    softVar: "var(--anc-color-class-noctharn-soft)",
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

/** Widest phone viewport matching AppShell's mobile frame (#169, screens.md §1, §3). */
export const CORE_PHONE_MAX_WIDTH = `${breakpoints.tablet - 0.02}px`;

/** Portrait phone stacking threshold covering 375px-430px iPhones up through 540px narrow viewports (#170). */
export const CORE_COMPACT_PHONE_MAX_WIDTH = "540px";

const tapTarget = `var(--anc-tap, ${MIN_TAP_TARGET}px)`;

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
  width: 100%;
  min-width: 0;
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
   Guild Accent Tokens & Shared Quest Chips (TasksScreen.tsx)
   ========================================================================== */
.anc-core-guild--running { --anc-guild-accent: var(--anc-color-class-zephyrn); --anc-guild-soft: var(--anc-color-class-zephyrn-soft); }
.anc-core-guild--tennis { --anc-guild-accent: var(--anc-color-class-emberoth); --anc-guild-soft: var(--anc-color-class-emberoth-soft); }
.anc-core-guild--golf { --anc-guild-accent: var(--anc-color-class-briaroth); --anc-guild-soft: var(--anc-color-class-briaroth-soft); }
.anc-core-guild--survival { --anc-guild-accent: var(--anc-color-class-thalune); --anc-guild-soft: var(--anc-color-class-thalune-soft); }
.anc-core-guild--cooking { --anc-guild-accent: var(--anc-color-class-wanderyn); --anc-guild-soft: var(--anc-color-class-wanderyn-soft); }
.anc-core-guild--strength { --anc-guild-accent: var(--anc-color-class-noctharn); --anc-guild-soft: var(--anc-color-class-noctharn-soft); }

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
  touch-action: manipulation;
  -webkit-tap-highlight-color: transparent;
}

.anc-core-tick-btn--done.anc-button:disabled {
  opacity: 1;
  background: linear-gradient(180deg, #539745 0%, var(--anc-color-moss) 100%);
  color: var(--anc-color-white);
  border-color: ${ink};
  box-shadow: inset 0 2px 0 rgba(255, 255, 255, 0.25), 0 2px 0 ${ink};
  cursor: default;
}

/* ==========================================================================
   Zero-Scroll Multi-Tier Tabbed Quest Chronicle (TasksScreen.tsx)
   ========================================================================== */
.anc-qb {
  display: flex;
  flex-direction: column;
  width: 100%;
  max-width: 1120px;
  margin: 0 auto;
  height: calc(100dvh - 152px);
  min-height: 420px;
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background: linear-gradient(180deg, var(--anc-color-parchment-light) 0%, var(--anc-color-parchment) 100%);
  box-shadow:
    inset 0 2px 0 var(--anc-color-white),
    inset 0 -3px 0 var(--anc-color-parchment-deep),
    0 4px 0 var(--anc-color-stone-shadow);
  overflow: hidden;
}

@media (min-width: ${breakpoints.tablet}px) {
  .anc-qb {
    height: calc(100dvh - 160px);
    min-height: 460px;
  }
}

@media (min-width: ${breakpoints.laptop}px) {
  .anc-qb {
    height: calc(100dvh - 130px);
    min-height: 480px;
  }
}

/* Compact Header Strip */
.anc-qb-header {
  flex: none;
  background: linear-gradient(180deg, var(--anc-color-timber-light) 0%, var(--anc-color-timber) 24%, var(--anc-color-timber-dark) 100%);
  color: var(--anc-color-parchment-light);
  border-bottom: 2px solid ${ink};
}

.anc-qb-header__row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--anc-space-sm);
  flex-wrap: wrap;
  padding: 8px var(--anc-space-md);
}

.anc-qb-header__brand {
  display: flex;
  align-items: center;
  gap: var(--anc-space-sm);
  min-width: 0;
}

.anc-qb-header__medallion {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  flex: none;
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background: linear-gradient(180deg, var(--anc-color-gold-bright) 0%, var(--anc-color-sunlight) 100%);
  color: ${ink};
  box-shadow: inset 0 1px 0 var(--anc-color-white), 0 2px 0 ${ink};
}

.anc-qb-header__titles {
  min-width: 0;
}

.anc-qb-header__title {
  margin: 0;
  font-family: var(--anc-font-heading);
  font-size: 1.12rem;
  font-weight: 800;
  line-height: 1.15;
  letter-spacing: 0.02em;
  color: var(--anc-color-parchment-light);
  text-shadow: 0 2px 0 ${ink};
}

.anc-qb-header__meta {
  margin: 1px 0 0;
  font-family: var(--anc-font-pixel);
  font-size: 0.6rem;
  letter-spacing: 0.04em;
  color: var(--anc-color-gold-bright);
  opacity: 0.94;
}

.anc-qb-header__chips {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}

.anc-qb-chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 3px 8px;
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background: rgba(30, 23, 46, 0.36);
  color: var(--anc-color-parchment-light);
  font-family: var(--anc-font-numeric);
  font-variant-numeric: tabular-nums;
  font-size: 0.74rem;
  font-weight: 800;
  white-space: nowrap;
  box-shadow: inset 0 1px 0 rgba(255, 225, 125, 0.2);
}

.anc-qb-chip--energy {
  background: linear-gradient(180deg, var(--anc-color-gold-bright) 0%, var(--anc-color-sunlight) 100%);
  color: ${ink};
  box-shadow: inset 0 1px 0 var(--anc-color-white), 0 1px 0 ${ink};
}

.anc-qb-chip--xp {
  background: linear-gradient(180deg, #EDE3FA 0%, #D9C8F2 100%);
  color: ${ink};
  box-shadow: inset 0 1px 0 var(--anc-color-white), 0 1px 0 ${ink};
}

.anc-qb-chip--guilds {
  background: linear-gradient(180deg, var(--anc-color-parchment-light) 0%, var(--anc-color-parchment-deep) 100%);
  color: ${ink};
  box-shadow: inset 0 1px 0 var(--anc-color-white), 0 1px 0 ${ink};
}

.anc-qb-chip--complete {
  background: linear-gradient(180deg, #539745 0%, var(--anc-color-moss) 100%);
  color: var(--anc-color-white);
}

.anc-qb-header__progress {
  height: 5px;
  background: rgba(30, 23, 46, 0.45);
  border-top: 1px solid rgba(30, 23, 46, 0.7);
}

.anc-qb-header__progress-fill {
  height: 100%;
  background: linear-gradient(90deg, var(--anc-color-sunlight) 0%, var(--anc-color-gold-bright) 55%, #6AC15A 100%);
  transition: width 120ms steps(4);
}

/* Tier-1 Primary Category Nav Bar */
.anc-qb-tabs {
  flex: none;
  display: flex;
  align-items: stretch;
  gap: 4px;
  padding: 6px var(--anc-space-sm) 0;
  background: linear-gradient(180deg, var(--anc-color-timber-dark) 0%, #5B3820 100%);
  border-bottom: 2px solid ${ink};
  overflow-x: auto;
  scrollbar-width: none;
  -webkit-overflow-scrolling: touch;
}
.anc-qb-tabs::-webkit-scrollbar { display: none; }

.anc-qb-tab {
  position: relative;
  flex: 0 0 auto;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-height: 38px;
  padding: 6px 11px;
  border: 2px solid rgba(30, 23, 46, 0.65);
  border-bottom: 0;
  border-radius: var(--anc-radius-sm) var(--anc-radius-sm) 0 0;
  background: rgba(30, 23, 46, 0.28);
  color: var(--anc-color-parchment);
  font-family: var(--anc-font-pixel);
  font-size: 0.66rem;
  font-weight: 700;
  letter-spacing: 0.02em;
  white-space: nowrap;
  cursor: pointer;
  touch-action: manipulation;
  -webkit-tap-highlight-color: transparent;
  text-shadow: 0 1px 0 ${ink};
  transition: background-color 60ms steps(1), color 60ms steps(1);
}

@media (min-width: ${breakpoints.laptop}px) {
  .anc-qb-tabs {
    padding: 6px var(--anc-space-md) 0;
    gap: 6px;
  }
  .anc-qb-tab {
    flex: 1 1 0;
    padding: 7px 10px;
    font-size: 0.68rem;
  }
}

.anc-qb-tab--active {
  background: linear-gradient(180deg, var(--anc-color-gold-bright) 0%, var(--anc-color-sunlight) 26%, var(--anc-color-parchment-light) 26%, var(--anc-color-parchment-light) 100%);
  color: ${ink};
  border-color: ${ink};
  text-shadow: none;
  box-shadow: inset 0 2px 0 rgba(255, 255, 255, 0.7);
  z-index: 2;
}

.anc-qb-tab:focus-visible {
  outline: 3px solid var(--anc-color-gold-bright);
  outline-offset: -3px;
}

@media (hover: hover) {
  .anc-qb-tab:not(.anc-qb-tab--active):hover {
    background: var(--anc-color-timber-light);
    color: var(--anc-color-white);
    border-color: var(--anc-color-sunlight);
  }
}

.anc-qb-tab__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: none;
}

.anc-qb-tab__count {
  display: inline-flex;
  align-items: center;
  padding: 1px 5px;
  border: 1px solid ${ink};
  border-radius: 3px;
  background: rgba(30, 23, 46, 0.42);
  color: var(--anc-color-gold-bright);
  font-family: var(--anc-font-numeric);
  font-variant-numeric: tabular-nums;
  font-size: 0.68rem;
  font-weight: 800;
  line-height: 1.2;
  text-shadow: none;
}

.anc-qb-tab--active .anc-qb-tab__count {
  background: var(--anc-color-timber-dark);
  color: var(--anc-color-gold-bright);
}

/* Tier-2 Sub-Navigation Skill Filter Bar */
.anc-qb-subtabs {
  flex: none;
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 7px var(--anc-space-sm);
  background: linear-gradient(180deg, var(--anc-color-parchment-deep) 0%, var(--anc-color-parchment) 100%);
  border-bottom: 2px solid var(--anc-color-stone-dark);
  overflow-x: auto;
  scrollbar-width: none;
  -webkit-overflow-scrolling: touch;
}
.anc-qb-subtabs::-webkit-scrollbar { display: none; }

@media (min-width: ${breakpoints.laptop}px) {
  .anc-qb-subtabs {
    padding: 7px var(--anc-space-md);
  }
}

.anc-qb-subtab {
  flex: 0 0 auto;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  min-height: 30px;
  padding: 4px 10px;
  border: 2px solid var(--anc-color-stone-dark);
  border-radius: 999px;
  background: var(--anc-color-parchment-light);
  color: ${ink};
  font-family: var(--anc-font-body);
  font-size: 0.78rem;
  font-weight: 800;
  white-space: nowrap;
  cursor: pointer;
  touch-action: manipulation;
  -webkit-tap-highlight-color: transparent;
  box-shadow: inset 0 1px 0 var(--anc-color-white), 0 1px 0 rgba(30, 23, 46, 0.16);
  transition: transform 60ms steps(1), background-color 60ms steps(1), border-color 60ms steps(1);
}

.anc-qb-subtab__icon {
  color: var(--anc-guild-accent, var(--anc-color-timber));
}

.anc-qb-subtab__count {
  padding: 0 5px;
  border-radius: 999px;
  background: var(--anc-color-parchment-deep);
  color: var(--anc-color-ink-soft);
  font-family: var(--anc-font-numeric);
  font-variant-numeric: tabular-nums;
  font-size: 0.7rem;
  font-weight: 800;
}

.anc-qb-subtab--done .anc-qb-subtab__count {
  background: var(--anc-color-class-briaroth-soft);
  color: var(--anc-color-moss);
}

.anc-qb-subtab--active {
  border-color: ${ink};
  background: var(--anc-guild-accent, var(--anc-color-timber));
  color: var(--anc-color-white);
  box-shadow: inset 0 2px 0 rgba(255, 255, 255, 0.28), 0 2px 0 ${ink};
}

.anc-qb-subtab--active .anc-qb-subtab__icon {
  color: var(--anc-color-white);
}

.anc-qb-subtab--active .anc-qb-subtab__count {
  background: rgba(30, 23, 46, 0.35);
  color: var(--anc-color-gold-bright);
}

.anc-qb-subtab:focus-visible {
  outline: 3px solid var(--anc-color-gold-border);
  outline-offset: 2px;
}

@media (hover: hover) {
  .anc-qb-subtab:not(.anc-qb-subtab--active):hover {
    border-color: ${ink};
    background: var(--anc-guild-soft, var(--anc-color-white));
  }
}

/* Bounded Active Viewport Pane */
.anc-qb-pane {
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
  padding: var(--anc-space-sm);
}

@media (min-width: ${breakpoints.laptop}px) {
  .anc-qb-pane {
    padding: var(--anc-space-md);
  }
}

.anc-qb-status {
  margin-bottom: var(--anc-space-sm);
}

.anc-qb-pane__inner {
  display: grid;
  gap: var(--anc-space-sm);
  align-content: start;
}

/* Inline Skill Focus Ribbon (shown when filtered to a single guild) */
.anc-qb-skill-strip {
  display: grid;
  gap: var(--anc-space-xs);
  padding: 8px 12px;
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background: linear-gradient(180deg, var(--anc-color-white) 0%, var(--anc-guild-soft, var(--anc-color-parchment-light)) 100%);
  box-shadow: inset 4px 0 0 var(--anc-guild-accent, var(--anc-color-timber)), 0 2px 0 var(--anc-color-stone-shadow);
}

@media (min-width: ${breakpoints.tablet}px) {
  .anc-qb-skill-strip {
    grid-template-columns: auto minmax(200px, 1fr);
    align-items: center;
    gap: var(--anc-space-md);
  }
}

.anc-qb-skill-strip__id {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.anc-qb-skill-strip__emblem {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  flex: none;
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background: var(--anc-guild-accent, var(--anc-color-timber));
  color: var(--anc-color-white);
  box-shadow: 0 1px 0 ${ink};
}

.anc-qb-skill-strip__text {
  display: grid;
  min-width: 0;
}

.anc-qb-skill-strip__name {
  font-family: var(--anc-font-heading);
  font-size: 0.96rem;
  font-weight: 800;
  line-height: 1.15;
  color: ${ink};
}

.anc-qb-skill-strip__guild {
  font-size: 0.72rem;
  font-weight: 700;
  color: var(--anc-color-ink-soft);
}

.anc-qb-skill-strip__badges {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  margin-left: auto;
}

.anc-qb-level-pill {
  padding: 2px 7px;
  font-size: 0.68rem;
}

.anc-qb-skill-strip__bar {
  min-width: 0;
}

/* Compact Scannable Quest Card Grid */
.anc-qb-grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: 8px;
  margin: 0;
  padding: 0;
  list-style: none;
}

@media (min-width: ${breakpoints.laptop}px) {
  .anc-qb-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 10px;
  }
}

.anc-qb-card {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--anc-space-sm);
  padding: 10px 12px;
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background: linear-gradient(180deg, var(--anc-color-white) 0%, var(--anc-color-parchment-light) 100%);
  box-shadow:
    inset 4px 0 0 var(--anc-guild-accent, var(--anc-color-timber)),
    0 2px 0 var(--anc-color-parchment-deep);
  transition: transform 60ms steps(1), box-shadow 60ms steps(1);
}

@media (hover: hover) {
  .anc-qb-card:not(.anc-qb-card--done):hover {
    transform: translateY(-1px);
    box-shadow:
      inset 4px 0 0 var(--anc-guild-accent, var(--anc-color-timber)),
      0 3px 0 var(--anc-color-stone-shadow);
  }
}

.anc-qb-card--done {
  background: linear-gradient(180deg, #F0F8EC 0%, var(--anc-color-class-briaroth-soft) 100%);
  border-color: var(--anc-color-moss);
  box-shadow:
    inset 4px 0 0 var(--anc-color-moss),
    0 2px 0 rgba(63, 122, 51, 0.25);
}

.anc-qb-card__info {
  display: grid;
  gap: 4px;
  min-width: 0;
  flex: 1;
}

.anc-qb-card__meta {
  display: flex;
  align-items: center;
  gap: 5px;
  flex-wrap: wrap;
}

.anc-qb-card__guild-chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 1px 6px;
  border: 1px solid ${ink};
  border-radius: 3px;
  background: var(--anc-guild-accent, var(--anc-color-timber));
  color: var(--anc-color-white);
  font-family: var(--anc-font-pixel);
  font-size: 0.58rem;
  font-weight: 700;
  line-height: 1.3;
}

.anc-qb-card__guild-lv {
  padding-left: 4px;
  border-left: 1px solid rgba(255, 255, 255, 0.45);
  color: var(--anc-color-gold-bright);
}

.anc-qb-card__title {
  font-size: 0.94rem;
  font-weight: 800;
  color: ${ink};
  line-height: 1.22;
  overflow-wrap: anywhere;
}

.anc-qb-card--done .anc-qb-card__title {
  color: var(--anc-color-moss);
}

/* Empty State Shrine Card */
.anc-qb-empty {
  display: grid;
  justify-items: center;
  gap: var(--anc-space-sm);
  padding: var(--anc-space-xl) var(--anc-space-md);
  border: 2px dashed var(--anc-color-stone-dark);
  border-radius: var(--anc-radius-sm);
  background: rgba(251, 243, 222, 0.78);
  text-align: center;
}

.anc-qb-empty--quests {
  border-style: solid;
  border-color: var(--anc-color-gold-border);
  background: linear-gradient(180deg, var(--anc-color-white) 0%, var(--anc-color-parchment-light) 100%);
  box-shadow: inset 0 0 0 1px var(--anc-color-sunlight), 0 3px 0 var(--anc-color-stone-shadow);
}

.anc-qb-empty__crest {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 52px;
  height: 52px;
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background: linear-gradient(180deg, var(--anc-color-gold-bright) 0%, var(--anc-color-sunlight) 100%);
  color: ${ink};
  box-shadow: inset 0 2px 0 var(--anc-color-white), 0 3px 0 ${ink};
}

.anc-qb-empty__title {
  margin: 0;
  font-family: var(--anc-font-heading);
  font-size: 1.12rem;
  font-weight: 800;
  color: ${ink};
}

.anc-qb-empty__copy {
  margin: 0;
  max-width: 44ch;
  font-size: 0.9rem;
  color: var(--anc-color-ink-soft);
}

/* Skills & Unlocks Dedicated Tab Pane */
.anc-qb-skills-pane {
  display: grid;
  gap: var(--anc-space-md);
  align-content: start;
}

.anc-qb-skills-pane .anc-card + .anc-card {
  margin-top: 0;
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

.anc-core-chronicle__status {
  margin-bottom: var(--anc-space-md);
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
.anc-core-entry--strength { --anc-entry-accent: var(--anc-color-class-noctharn); }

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

.anc-core-entry__deed {
  display: inline-flex;
  align-items: center;
  gap: var(--anc-space-xs);
  flex-wrap: wrap;
  min-width: 0;
}

.anc-core-entry__task {
  margin: 0;
  font-size: 0.98rem;
  font-weight: 700;
  color: ${ink};
  overflow-wrap: anywhere;
}

.anc-core-entry--removed .anc-core-entry__card {
  background: linear-gradient(180deg, var(--anc-color-stone-light) 0%, var(--anc-color-stone) 100%);
  border-color: var(--anc-color-stone-shadow);
  box-shadow: inset 4px 0 0 var(--anc-color-stone-shadow), 0 2px 0 var(--anc-color-stone-dark);
}

.anc-core-entry--removed .anc-core-entry__task {
  color: var(--anc-color-ink-soft);
  text-decoration: line-through;
}

.anc-core-removed-badge {
  background: var(--anc-color-stone-tile);
  color: var(--anc-color-ink-soft);
  border-color: var(--anc-color-stone-shadow);
}

.anc-core-xp-ribbon {
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.35),
    0 0 0 1px var(--anc-color-sunlight),
    0 2px 0 ${ink};
}

.anc-core-entry__actions {
  display: flex;
  align-items: flex-start;
  gap: var(--anc-space-xs);
  flex-wrap: wrap;
  padding-top: var(--anc-space-xs);
  border-top: 1px dashed var(--anc-color-parchment-deep);
}

.anc-core-honesty-control {
  display: flex;
  align-items: center;
  gap: var(--anc-space-xs);
  flex-wrap: wrap;
}

.anc-core-honesty-control form {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
  width: 100%;
  padding: 6px 8px;
  border: 2px solid var(--anc-color-stone-dark);
  border-radius: var(--anc-radius-sm);
  background: var(--anc-color-parchment);
}

.anc-core-honesty-control label {
  font-size: 0.82rem;
  font-weight: 800;
  color: ${ink};
}

.anc-core-honesty-control input {
  flex: 1 1 180px;
  min-width: 0;
  min-height: 34px;
  padding: 4px 8px;
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background: var(--anc-color-white);
  color: ${ink};
  font: inherit;
  font-size: 0.86rem;
}

.anc-core-honesty-control [role="alert"] {
  display: block;
  width: 100%;
  margin-bottom: 4px;
  font-size: 0.84rem;
  color: var(--anc-color-ember);
}

.anc-core-objections {
  display: grid;
  gap: 6px;
  margin: var(--anc-space-xs) 0 0;
  padding: 0;
  list-style: none;
}

.anc-core-objection {
  display: grid;
  gap: 6px;
  padding: 8px 10px;
  border: 2px solid var(--anc-color-ember);
  border-radius: var(--anc-radius-sm);
  background: var(--anc-color-class-emberoth-soft);
  box-shadow: inset 3px 0 0 var(--anc-color-ember);
}

.anc-core-objection__row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: var(--anc-space-sm);
  flex-wrap: wrap;
}

.anc-core-objection__copy {
  font-size: 0.88rem;
  color: ${ink};
  line-height: 1.35;
  min-width: 0;
  overflow-wrap: anywhere;
}

.anc-core-objection__who {
  font-weight: 800;
}

.anc-core-objection__actions {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}

.anc-core-objection__reply {
  margin: 0;
  padding: 6px 10px;
  border-left: 3px solid var(--anc-color-timber);
  border-radius: 0 var(--anc-radius-sm) var(--anc-radius-sm) 0;
  background: var(--anc-color-parchment-light);
  font-size: 0.86rem;
  color: ${ink};
  overflow-wrap: anywhere;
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
  overflow-wrap: anywhere;
}

.anc-core-milestone__req {
  margin: 2px 0 0;
  font-size: 0.82rem;
  font-weight: 700;
  color: var(--anc-color-ink-soft);
}

/* ==========================================================================
   Phone Layout for Tasks & Feed Screens (#170, screens.md §1, §3, §4)
   ========================================================================== */
@media (max-width: ${CORE_PHONE_MAX_WIDTH}) {
  /* Zero horizontal overflow and bottom safe clearance above #169 mobile dock */
  .anc-core-stack {
    gap: var(--anc-space-md);
    max-width: 100%;
    overflow-x: hidden;
    padding-bottom: calc(var(--anc-space-md) + ${tapTarget} / 2 + env(safe-area-inset-bottom, 0px));
  }

  /* Single-scroll natural flow inside AppFrame's scrolling main viewport (no nested scroll trap) */
  .anc-qb {
    height: auto;
    min-height: 0;
    max-width: 100%;
    overflow: hidden;
    overflow-x: hidden;
    margin-bottom: calc(var(--anc-space-sm) + ${tapTarget} / 2 + env(safe-area-inset-bottom, 0px));
  }

  .anc-qb-pane {
    overflow-y: visible;
    overflow-x: hidden;
    padding: 10px 10px calc(var(--anc-space-md) + env(safe-area-inset-bottom, 0px));
  }

  .anc-qb-header__row {
    padding: 8px 12px;
    gap: 8px;
  }

  .anc-qb-header__title {
    font-size: 1.06rem;
    line-height: 1.2;
  }

  .anc-qb-header__meta {
    font-size: 0.66rem;
    overflow-wrap: anywhere;
  }

  .anc-qb-chip {
    padding: 4px 8px;
    font-size: 0.74rem;
  }

  /* Thumb-friendly horizontal tab strips (>= 44px tap targets + scroll snap) */
  .anc-qb-tabs {
    gap: 6px;
    padding: 8px 10px 0;
    overscroll-behavior-x: contain;
    scroll-snap-type: x proximity;
  }

  .anc-qb-tab {
    min-height: ${tapTarget};
    min-width: ${tapTarget};
    padding: 8px 12px;
    font-size: 0.7rem;
    scroll-snap-align: start;
    touch-action: manipulation;
    -webkit-tap-highlight-color: transparent;
  }

  .anc-qb-tab:active {
    transform: translateY(1px);
  }

  .anc-qb-subtabs {
    gap: 8px;
    padding: 8px 10px;
    overscroll-behavior-x: contain;
    scroll-snap-type: x proximity;
  }

  .anc-qb-subtab {
    min-height: ${tapTarget};
    min-width: ${tapTarget};
    padding: 8px 12px;
    font-size: 0.82rem;
    scroll-snap-align: start;
    touch-action: manipulation;
    -webkit-tap-highlight-color: transparent;
  }

  .anc-qb-subtab:active {
    transform: translateY(1px);
  }

  /* Single-column Tasks grids, readable card typography, and >= 44px Tick/CTA buttons */
  .anc-qb-grid {
    grid-template-columns: minmax(0, 1fr);
    gap: 10px;
  }

  .anc-qb-skill-strip {
    grid-template-columns: minmax(0, 1fr);
    padding: 10px 12px;
  }

  .anc-qb-card {
    padding: 10px 12px;
    min-width: 0;
  }

  .anc-qb-card__guild-chip {
    font-size: 0.64rem;
    padding: 2px 7px;
  }

  .anc-core-rhythm {
    font-size: 0.64rem;
    padding: 2px 7px;
  }

  .anc-core-quest__activity,
  .anc-core-quest__xp-note {
    font-size: 0.78rem;
  }

  .anc-qb-card__title {
    font-size: 0.96rem;
    line-height: 1.3;
  }

  .anc-core-tick-btn,
  .anc-core-tick-btn.anc-button--small {
    min-height: ${tapTarget};
    min-width: ${tapTarget};
    touch-action: manipulation;
    -webkit-tap-highlight-color: transparent;
  }

  .anc-qb-empty .anc-button,
  .anc-core-notice-card__actions .anc-button {
    min-height: ${tapTarget};
    min-width: ${tapTarget};
    touch-action: manipulation;
    -webkit-tap-highlight-color: transparent;
  }

  .anc-core-ladder {
    grid-template-columns: minmax(0, 1fr);
    gap: 10px;
  }

  /* Feed chronicle overflow guard, >= 44px honesty controls, and iOS anti-zoom 1rem inputs */
  .anc-core-chronicle {
    max-width: 100%;
    overflow-x: hidden;
  }

  .anc-core-chronicle__header > div {
    min-width: 0;
  }

  .anc-core-entry__card {
    min-width: 0;
  }

  .anc-core-entry__task {
    font-size: 0.98rem;
    line-height: 1.32;
  }

  .anc-core-skill-pill {
    font-size: 0.68rem;
  }

  .anc-core-objection__copy,
  .anc-core-objection__reply {
    font-size: 0.9rem;
    line-height: 1.4;
  }

  .anc-core-entry__actions .anc-button,
  .anc-core-objection__actions .anc-button,
  .anc-core-honesty-control .anc-button {
    min-height: ${tapTarget};
    min-width: ${tapTarget};
    touch-action: manipulation;
    -webkit-tap-highlight-color: transparent;
  }

  .anc-core-honesty-control input,
  .anc-frame .anc-core-honesty-control input:not([type="checkbox"]):not([type="radio"]):not([type="range"]) {
    min-height: ${tapTarget};
    font-size: 1rem;
    padding: var(--anc-space-sm) var(--anc-space-md);
  }

  .anc-core-honesty-control [role="alert"] {
    font-size: 0.88rem;
    line-height: 1.4;
    overflow-wrap: anywhere;
  }

  .anc-core-status-banner {
    overflow-wrap: anywhere;
    font-size: 0.9rem;
    line-height: 1.35;
  }

  .anc-core-loader__stage {
    width: min(216px, 100%);
  }
}

/* Portrait phone stacking (375px-430px iPhones up through 540px narrow viewports) */
@media (max-width: ${CORE_COMPACT_PHONE_MAX_WIDTH}) {
  /* TasksScreen single-column card stacking and full-width thumb actions */
  .anc-qb-header__row {
    flex-direction: column;
    align-items: stretch;
    padding: 10px 12px;
    gap: 8px;
  }

  .anc-qb-header__chips {
    width: 100%;
    gap: 6px;
  }

  .anc-qb-skill-strip__id {
    flex-wrap: wrap;
  }

  .anc-qb-card {
    flex-direction: column;
    align-items: stretch;
    gap: 10px;
    padding: 12px;
  }

  .anc-core-tick-btn,
  .anc-core-tick-btn.anc-button--small {
    width: 100%;
  }

  .anc-qb-empty {
    padding: var(--anc-space-lg) var(--anc-space-sm);
  }

  .anc-qb-empty .anc-button {
    width: 100%;
    max-width: 280px;
  }

  .anc-core-unlocks__header {
    flex-direction: column;
    align-items: flex-start;
    gap: var(--anc-space-sm);
  }

  .anc-core-milestone {
    flex-wrap: wrap;
    align-items: flex-start;
    padding: 10px 12px;
  }

  /* FeedScreen single-column card stacking (reclaims left timeline rail on narrow phones) */
  .anc-core-chronicle__header {
    flex-direction: column;
    align-items: flex-start;
    gap: var(--anc-space-sm);
    padding: var(--anc-space-md);
  }

  .anc-core-chronicle__eyebrow {
    font-size: 0.62rem;
    flex-wrap: wrap;
  }

  .anc-core-chronicle__title {
    font-size: 1.2rem;
    line-height: 1.2;
  }

  .anc-core-chronicle__subtitle {
    font-size: 0.84rem;
    line-height: 1.35;
  }

  .anc-core-chronicle__body {
    padding: 10px;
  }

  .anc-core-timeline {
    gap: 10px;
  }

  .anc-core-timeline::before {
    display: none;
  }

  .anc-core-entry {
    grid-template-columns: minmax(0, 1fr);
    gap: 0;
  }

  .anc-core-avatar-crest {
    position: absolute;
    top: 14px;
    left: 16px;
    width: 36px;
    height: 36px;
    font-size: 0.95rem;
    z-index: 2;
    box-shadow: inset 0 2px 0 rgba(255, 255, 255, 0.3), 0 2px 0 ${ink};
  }

  .anc-core-entry__card {
    padding: 12px 12px 12px 14px;
    gap: var(--anc-space-sm);
  }

  .anc-core-entry__top {
    flex-direction: column;
    align-items: flex-start;
    justify-content: center;
    gap: 2px;
    min-height: 38px;
    padding-left: 46px;
  }

  .anc-core-entry__who {
    overflow-wrap: anywhere;
    line-height: 1.2;
  }

  .anc-core-entry__body {
    flex-direction: column;
    align-items: flex-start;
    gap: var(--anc-space-xs);
  }

  .anc-core-entry__deed {
    width: 100%;
  }

  .anc-core-entry__actions {
    flex-direction: column;
    align-items: stretch;
    gap: var(--anc-space-sm);
    padding-top: var(--anc-space-sm);
  }

  .anc-core-honesty-control {
    width: 100%;
    gap: var(--anc-space-sm);
  }

  .anc-core-honesty-control form {
    flex-direction: column;
    align-items: stretch;
    gap: var(--anc-space-sm);
    padding: var(--anc-space-sm);
  }

  .anc-core-honesty-control label {
    width: 100%;
    line-height: 1.35;
  }

  .anc-core-honesty-control input,
  .anc-frame .anc-core-honesty-control input:not([type="checkbox"]):not([type="radio"]):not([type="range"]) {
    width: 100%;
    flex: none;
  }

  .anc-core-honesty-control .anc-button,
  .anc-core-entry__actions .anc-button,
  .anc-core-objection__actions .anc-button {
    width: 100%;
  }

  .anc-core-objection {
    padding: 10px;
    gap: var(--anc-space-sm);
  }

  .anc-core-objection__row {
    flex-direction: column;
    align-items: stretch;
    gap: var(--anc-space-sm);
  }

  .anc-core-objection__actions {
    width: 100%;
    flex-direction: column;
    align-items: stretch;
    gap: var(--anc-space-sm);
  }

  .anc-core-loader__body {
    padding: var(--anc-space-lg) var(--anc-space-md);
  }

  .anc-core-loading-card {
    padding: var(--anc-space-md);
  }
}

/* ==========================================================================
   Reduced Motion
   ========================================================================== */
@media (prefers-reduced-motion: reduce) {
  .anc-core-loader__dot { animation: none; }
  .anc-qb-card,
  .anc-qb-tab,
  .anc-qb-subtab,
  .anc-qb-header__progress-fill { transition: none; }
  .anc-qb-tab:active,
  .anc-qb-subtab:active { transform: none; }
}
`;

/** Mounts the Daylight Shrine stylesheet for core screens (Game, Tasks, Feed, Unlocks). */
export function CoreScreenStyles() {
  return createElement("style", {
    "data-ancestra-core-screens": "",
    dangerouslySetInnerHTML: { __html: coreScreenCss },
  });
}
