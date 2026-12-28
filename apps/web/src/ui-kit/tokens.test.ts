import { describe, expect, test } from "vitest";
import { breakpoints, colors, cssVariables, MIN_TAP_TARGET, PIXEL_SCALES } from "./tokens";
import { lookVariables } from "./looks";
import { kitCss } from "./styles";

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const lin = (c: number) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

describe("tokens", () => {
  test("every colour is a 6-digit hex", () => {
    for (const v of Object.values(colors)) expect(v).toMatch(/^#[0-9A-F]{6}$/i);
  });

  test("ink outline matches the art spec and is never pure black", () => {
    expect(colors.ink).toBe("#1E172E");
    expect(Object.values(colors).map((c) => c.toUpperCase())).not.toContain("#000000");
  });

  // Every text-on-background pair the kit uses must pass WCAG AA (4.5:1) for normal text.
  test.each([
    ["ink on parchment", colors.ink, colors.parchment],
    ["ink on parchmentDeep", colors.ink, colors.parchmentDeep],
    ["ink on parchmentLight", colors.ink, colors.parchmentLight],
    ["ink on stone", colors.ink, colors.stone],
    ["ink on sunlight", colors.ink, colors.sunlight],
    ["ink on exGleam", colors.ink, colors.exGleam],
    ["white on ember", colors.white, colors.ember],
    ["white on moss", colors.white, colors.moss],
    ["white on sky", colors.white, colors.sky],
    ["white on plum", colors.white, colors.plum],
    ["white on stoneShadow", colors.white, colors.stoneShadow],
  ])("%s is readable", (_name, fg, bg) => {
    expect(contrast(fg, bg)).toBeGreaterThanOrEqual(4.5);
  });

  test("cssVariables exposes colours, spacing and tap size", () => {
    const vars = cssVariables();
    expect(vars["--anc-color-ink"]).toBe("#1E172E");
    expect(vars["--anc-color-parchment-deep"]).toBe(colors.parchmentDeep);
    expect(vars["--anc-space-md"]).toBe("12px");
    expect(vars["--anc-tap"]).toBe(`${MIN_TAP_TARGET}px`);
  });

  test("tap target and pixel scales follow the specs", () => {
    expect(MIN_TAP_TARGET).toBeGreaterThanOrEqual(44);
    expect(PIXEL_SCALES.every((s) => Number.isInteger(s))).toBe(true);
  });
});

describe("stylesheet", () => {
  test("every var() the stylesheet uses is defined", () => {
    const defined = new Set([...Object.keys(cssVariables()), ...Object.keys(lookVariables("cream"))]);
    defined.add("--anc-stat-color");
    defined.add("--anc-tilt-x");
    defined.add("--anc-tilt-y");
    defined.add("--anc-glint-x");
    defined.add("--anc-glint-y");
    defined.add("--anc-hit-delay");
    const used = [...kitCss.matchAll(/var\((--[a-z0-9-]+)/g)].map((m) => m[1]);
    expect(used.length).toBeGreaterThan(0);
    for (const name of used) expect(defined, name).toContain(name);
  });

  test("pixel UI accents stay crisp while cel-shaded creature layers render smooth HD (#523)", () => {
    expect(kitCss).toContain("image-rendering: pixelated");
    expect(kitCss).toContain("image-rendering: crisp-edges");
    expect(kitCss).toMatch(/\.anc-creature__layer \{[^}]*image-rendering: auto/);
    expect(kitCss).toMatch(/\.anc-creature \{[^}]*overflow: visible/);
  });

  test("layout switches at the tablet and laptop breakpoints", () => {
    expect(kitCss).toContain(`@media (min-width: ${breakpoints.tablet}px)`);
    expect(kitCss).toContain(`@media (min-width: ${breakpoints.laptop}px)`);
  });

  test("EX gleam respects reduced motion", () => {
    expect(kitCss).toContain("prefers-reduced-motion: reduce");
  });
});
