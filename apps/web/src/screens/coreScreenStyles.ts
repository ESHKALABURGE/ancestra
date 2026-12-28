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
  .anc-core-notice-card__actions .anc-button {
    min-height: ${tapTarget};
    min-width: ${tapTarget};
    touch-action: manipulation;
    -webkit-tap-highlight-color: transparent;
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
}
`;

/** Mounts the Daylight Shrine stylesheet for core screens (Game, Tasks, Feed, Unlocks). */
export function CoreScreenStyles() {
  return createElement("style", {
    "data-ancestra-core-screens": "",
    dangerouslySetInnerHTML: { __html: coreScreenCss },
  });
}
