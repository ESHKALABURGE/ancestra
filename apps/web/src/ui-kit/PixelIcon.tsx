// Pixel-art menu icons (D-82 base skin, D-83 crisp pixels).
// Each glyph is a 12×12 grid: "#" is an ink pixel, "." is empty. Drawn at whole-number zoom only.
import { cx } from "./cx";

export const PIXEL_ICON_GRID = 12;

export const PIXEL_GLYPHS = {
  tasks: [
    "............",
    ".##########.",
    ".#........#.",
    ".#......#.#.",
    ".#.....##.#.",
    ".#.#..##..#.",
    ".#.####...#.",
    ".#..##....#.",
    ".#........#.",
    ".#........#.",
    ".##########.",
    "............",
  ],
  feed: [
    "............",
    ".##########.",
    ".#........#.",
    ".#.######.#.",
    ".#........#.",
    ".#.####...#.",
    ".#........#.",
    ".#.######.#.",
    ".#........#.",
    ".##########.",
    "..##........",
    "..#.........",
  ],
  world: [
    "............",
    "....####....",
    "...######...",
    "..###..###..",
    "..##....##..",
    "..###..###..",
    "...######...",
    "...######...",
    "....####....",
    ".....##.....",
    ".....##.....",
    "............",
  ],
  team: [
    "............",
    "..##....##..",
    ".####..####.",
    ".####..####.",
    "..##....##..",
    "............",
    ".####..####.",
    "######.#####",
    "######.#####",
    "######.#####",
    "............",
    "............",
  ],
  pvp: [
    "#..........#",
    ".#........#.",
    "..#......#..",
    "...#....#...",
    "....#..#....",
    ".....##.....",
    ".....##.....",
    "....#..#....",
    "..##....##..",
    ".##......##.",
    ".#........#.",
    "............",
  ],
  energy: [
    "......#####.",
    ".....#####..",
    "....#####...",
    "...#####....",
    "..#########.",
    ".#########..",
    "......####..",
    ".....####...",
    "....###.....",
    "...##.......",
    "..#.........",
    "............",
  ],
  bell: [
    ".....##.....",
    "....####....",
    "...######...",
    "...######...",
    "...######...",
    "..########..",
    "..########..",
    ".##########.",
    ".##########.",
    "............",
    "....####....",
    ".....##.....",
  ],
} as const satisfies Record<string, readonly string[]>;

export type PixelIconName = keyof typeof PIXEL_GLYPHS;

export function isPixelIconName(name: string): name is PixelIconName {
  return Object.hasOwn(PIXEL_GLYPHS, name);
}

/** Allowed zoom levels: whole numbers only, so pixels never blur (art-rig.md §1). */
export type PixelIconScale = 1 | 2 | 3;

/** One SVG path made of 1×1 squares, merging runs of filled pixels on each row. */
export function glyphPath(rows: readonly string[]): string {
  const parts: string[] = [];
  rows.forEach((row, y) => {
    let x = 0;
    while (x < row.length) {
      if (row[x] !== "#") {
        x += 1;
        continue;
      }
      let end = x;
      while (end < row.length && row[end] === "#") end += 1;
      parts.push(`M${x} ${y}h${end - x}v1h-${end - x}z`);
      x = end;
    }
  });
  return parts.join("");
}

export interface PixelIconProps {
  name: PixelIconName;
  /** Zoom: 1 = 12px, 2 = 24px (default), 3 = 36px. */
  scale?: PixelIconScale;
  className?: string;
}

/** Decorative pixel icon in the current text colour. Always hidden from screen readers: pair it with a text label. */
export function PixelIcon({ name, scale = 2, className }: PixelIconProps) {
  const size = PIXEL_ICON_GRID * scale;
  return (
    <svg
      className={cx("anc-icon", className)}
      width={size}
      height={size}
      viewBox={`0 0 ${PIXEL_ICON_GRID} ${PIXEL_ICON_GRID}`}
      shapeRendering="crispEdges"
      aria-hidden="true"
      focusable="false"
    >
      <path fill="currentColor" d={glyphPath(PIXEL_GLYPHS[name])} />
    </svg>
  );
}
