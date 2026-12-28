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
  // Camera, for the photo of an entry
  camera: [
    "............",
    "....####....",
    "...######...",
    ".##########.",
    ".####..####.",
    ".###....###.",
    ".##..##..##.",
    ".###....###.",
    ".####..####.",
    ".##########.",
    "............",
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
   Phone Layout for Tasks & Feed Screens (#170, screens.md §1, §3, §4)
   ========================================================================== */
@media (max-width: ${CORE_PHONE_MAX_WIDTH}) {
  .anc-core-notice-card__actions .anc-button {
    min-height: ${tapTarget};
    min-width: ${tapTarget};
    touch-action: manipulation;
    -webkit-tap-highlight-color: transparent;
  }

  .anc-core-loader__stage {
    width: min(216px, 100%);
  }
}

/* Portrait phone stacking (375px-430px iPhones up through 540px narrow viewports) */
@media (max-width: ${CORE_COMPACT_PHONE_MAX_WIDTH}) {

  .anc-core-loader__body {
    padding: var(--anc-space-lg) var(--anc-space-md);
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
