// The first thing seen while the player is looked up, and the 12x12 pixel emblems of the skills (#86, #90, #41).
import { createElement } from "react";
import type { LifeSkillId } from "../../../../packages/contracts/src/index.ts";
import { glyphPath, PIXEL_ICON_GRID, type PixelIconScale } from "../ui-kit";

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
  // Newest on top: the list with an arrow down. Turned over, it is oldest on top
  order: [
    "............",
    "..##.######.",
    "..##........",
    "..##.#####..",
    "..##........",
    "..##.####...",
    "..##........",
    "######.##...",
    ".####.......",
    "..##..#.....",
    "............",
    "............",
  ],
  // Something burning, for days in a row
  flame: [
    ".....#......",
    ".....##.....",
    "....###.....",
    "...####.#...",
    "..#####.##..",
    ".##########.",
    ".####..####.",
    ".###....###.",
    ".###....###.",
    "..###..###..",
    "...######...",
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

export const coreScreenCss = `
/* ---------- a player as a round face with their first letter, in a colour of their own ---------- */
.anc-who { --anc-who: var(--anc-color-plum); display: grid; place-items: center; flex: none; width: 40px; height: 40px; border-radius: 50%; background: radial-gradient(circle at 34% 26%, rgba(255, 255, 255, 0.5), transparent 46%), linear-gradient(transparent 40%, rgba(12, 6, 20, 0.5)), var(--anc-who); box-shadow: inset 0 1px 2px rgba(255, 255, 255, 0.4), 0 0 0 2px var(--anc-rim-gold), 0 0 0 3.5px var(--anc-rim-dark), 0 3px 5px rgba(0, 0, 0, 0.4); color: var(--anc-color-white); font: 800 1.1rem/1 var(--anc-font-heading); text-shadow: 0 1px 2px rgba(12, 6, 20, 0.9); }
.anc-who[data-turn="1"] { --anc-who: var(--anc-color-ember); }
.anc-who[data-turn="2"] { --anc-who: var(--anc-color-class-thalune); }
.anc-who[data-turn="3"] { --anc-who: var(--anc-color-moss); }

/* ---------- the first thing seen: somebody already waits on the path ---------- */
.anc-core-loader { display: grid; align-content: end; justify-items: center; gap: 26px; min-height: calc(100vh - 160px); min-height: calc(100dvh - 160px); padding-bottom: 6vh; }
.anc-core-loader__sprite { filter: drop-shadow(0 8px 6px rgba(0, 0, 0, 0.45)); }
.anc-core-loader .anc-loading { margin: 0; }
/* the one title that is too long for a phone, next to the energy and the bell */
@media (max-width: 480px) { .anc-pg-title { font-size: 0.94rem; letter-spacing: -0.02em; } .anc-pg-title--long { font-size: 0.76rem; letter-spacing: -0.04em; } }
@media (prefers-reduced-motion: reduce) { .anc-core-loader .anc-loading { animation: none; } }
`;

export function CoreScreenStyles() {
  return createElement("style", {
    "data-ancestra-core-screens": "",
    dangerouslySetInnerHTML: { __html: coreScreenCss },
  });
}
