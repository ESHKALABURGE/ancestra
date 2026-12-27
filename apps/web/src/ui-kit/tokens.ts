// Design tokens for the MVP V1 base skin: Artsy #3 "Daylight Shrine & Stone" (D-82).
// Only Jasper changes these values (D-48). Final lore colours iterate here, nowhere else.

/** Colour tokens. Ink is the shared 1px outline colour from docs/design/art-rig.md, never pure black. */
export const colors = {
  ink: "#1E172E",
  inkSoft: "#4A3F5C",
  parchment: "#F6E7C1",
  parchmentLight: "#FBF3DE",
  parchmentDeep: "#EAD3A0",
  stone: "#CFC6B4",
  stoneDark: "#8E8473",
  stoneShadow: "#6B6253",
  sunlight: "#F2B33D",
  sunlightDeep: "#C98A1B",
  moss: "#3F7A33",
  ember: "#B5402F",
  sky: "#3B6EA8",
  plum: "#6B4FA0",
  exGleam: "#FFD84D",
  white: "#FFFFFF",
} as const;

export type ColorToken = keyof typeof colors;

/** Spacing scale in CSS pixels. Multiples of 4 so panels sit on a tidy grid. */
export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;

export const radius = { sm: 4, md: 8, lg: 12 } as const;

export const fonts = {
  heading: '"Palatino Linotype", Palatino, "Book Antiqua", Georgia, serif',
  body: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
  numeric: 'ui-monospace, "SF Mono", Menlo, Consolas, monospace',
} as const;

/**
 * Layout breakpoints (docs/design/screens.md §1, §3).
 * Below `tablet`: phone layout with bottom dock. From `tablet`: top nav bar. From `laptop`: left sidebar.
 */
export const breakpoints = { tablet: 768, laptop: 1024 } as const;

/** Minimum touch target on phone (screens.md §3: 44×44px). */
export const MIN_TAP_TARGET = 44;

/** Native creature canvas in pixels (art-rig.md §2; final size locks in #26). */
export const CREATURE_NATIVE_SIZE = 96;

/** Allowed integer zoom levels for pixel art (art-rig.md §1). */
export const PIXEL_SCALES = [1, 2, 3, 4] as const;
export type PixelScale = (typeof PIXEL_SCALES)[number];

const kebab = (name: string) => name.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);

/** Every token as a CSS custom property, e.g. `--anc-color-ink`. */
export function cssVariables(): Record<string, string> {
  const vars: Record<string, string> = {};
  for (const [k, v] of Object.entries(colors)) vars[`--anc-color-${kebab(k)}`] = v;
  for (const [k, v] of Object.entries(space)) vars[`--anc-space-${k}`] = `${v}px`;
  for (const [k, v] of Object.entries(radius)) vars[`--anc-radius-${k}`] = `${v}px`;
  for (const [k, v] of Object.entries(fonts)) vars[`--anc-font-${k}`] = v;
  vars["--anc-tap"] = `${MIN_TAP_TARGET}px`;
  return vars;
}
