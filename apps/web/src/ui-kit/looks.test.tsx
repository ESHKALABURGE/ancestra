import { readdirSync, readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";
import { ThemeStyles } from "./index";
import { LOOKS, looksCss, lookVariables, type Look, type LookRole } from "./looks";

type Color = [r: number, g: number, b: number, a: number];
/** Every colour written in a value, in order: "#RRGGBB" and "rgba(r, g, b, a)". */
const colorsIn = (value: string): Color[] =>
  [...value.matchAll(/#([0-9a-f]{6})\b|rgba\(([^)]+)\)/gi)].map(([, hex, rgba]) =>
    hex ? ([0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16)).concat(1) as Color) : (rgba!.split(",").map(Number) as Color),
  );
const over = ([r, g, b, a]: Color, under: Color): Color => [r, g, b].map((c, i) => c * a + under[i]! * (1 - a)).concat(1) as Color;
const luminance = (color: Color) => {
  const [r, g, b] = color.map((c) => (c / 255 <= 0.03928 ? c / 255 / 12.92 : ((c / 255 + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
};
const contrast = (a: Color, b: Color) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi! + 0.05) / (lo! + 0.05);
};

const GRAIN_SPECK: Color = [97, 56, 20, 0.35];
/** How far a panel has faded towards its edge colour in its own corner: the gradient is larger than the panel (softLook.ts). */
const CORNER = 0.3;
/** Every colour a surface can have under a word: the panel's middle and corner, plain and where a speck of the grain lies. */
function surfaces(look: Look, on: LookRole | null): Color[] {
  const at = lookVariables(look);
  const value = (role: LookRole) => colorsIn(at[`--anc-${role}`]!);
  const [middle] = value("paper"), [edge] = value("paper-edge");
  const sheet = [middle!, over([edge![0], edge![1], edge![2], CORNER], middle!)];
  // Parchment is darkened by its specks (multiply), leather is lightened by them.
  const grained = look === "dark" ? [...sheet, ...sheet.map((color) => over(GRAIN_SPECK, color))] : sheet;
  return on === null ? grained : grained.flatMap((under) => value(on).map((color) => over(color, under)));
}
const worst = (look: Look, word: LookRole, on: LookRole | null) => {
  const [color] = colorsIn(lookVariables(look)[`--anc-${word}`]!);
  return Math.min(...surfaces(look, on).map((under) => contrast(over(color!, under), under)));
};

describe("the two looks", () => {
  test("say the same roles, and every one of them has a value", () => {
    const [dark, cream] = LOOKS.map(lookVariables);
    expect(Object.keys(dark!)).toEqual(Object.keys(cream!));
    for (const value of [...Object.values(dark!), ...Object.values(cream!)]) expect(value).not.toBe("");
    expect(looksCss.match(/--anc-text:/g)).toHaveLength(2);
  });

  test("the page is cream until it says dark, and dark is dark for the browser's own fields too", () => {
    const [cream, dark] = looksCss.split(':root[data-look="dark"] {');
    expect(cream).toContain("--anc-paper: #FBF3DE;");
    expect(dark).toContain("color-scheme: dark;");
    expect(dark).toContain("--anc-paper: #33231A;");
    expect(renderToStaticMarkup(<ThemeStyles />)).toContain(':root[data-look="dark"]');
  });

  const words: [LookRole, (LookRole | null)[]][] = [
    ["text", [null, "field", "field-soft", "field-hover", "field-lit", "input", "input-focus", "plate", "chosen", "chosen-soft", "raised", "unread", "caught", "objected", "answered", "sunk", "sunk-reason", "ghost-hover"]],
    ["heading", [null, "field", "input", "chosen", "chosen-soft", "raised", "caught", "objected", "answered", "ghost-hover"]],
    ["heading-deep", [null]],
    ["heading-hover", [null]],
    ["quiet", [null, "field", "sunk", "sunk-soft"]],
    ["quiet-raised", ["plate", "chosen", "unread"]],
    ["hint", [null, "field"]],
    ["link", [null]],
    ["award", [null]],
    ["good", [null]],
    ["added", [null]],
    ["bad", [null]],
    ["refused", [null]],
    ["said", [null, "field-hover"]],
    ["done-text", ["done"]],
  ];
  const all = LOOKS.flatMap((look) => words.flatMap(([word, on]) => on.map((surface) => [look, word, surface] as const)));
  test.each(all)("%s: %s is easy to read on %s", (look, word, on) => {
    expect(worst(look, word, on)).toBeGreaterThanOrEqual(4.5);
  });

  // Signs, large numbers, and in cream the reds and golds that were there before the second look.
  test.each(LOOKS.flatMap((look) => (["bolt", "win", "alarm"] as const).map((word) => [look, word] as const)))("%s: %s stands out on a panel", (look, word) => {
    expect(worst(look, word, null)).toBeGreaterThanOrEqual(3);
  });
  test("in the dark look the carved ?, the + of an empty place and the cup stand out too", () => {
    for (const word of ["carved", "mark", "cup"] as const) expect(worst("dark", word, null), word).toBeGreaterThanOrEqual(3);
  });

  test("no stylesheet names a colour of the cream panels itself: it would stay cream in the dark", () => {
    const folder = new URL("../", import.meta.url);
    const files = ["screens/", "ui-kit/"].flatMap((dir) => readdirSync(new URL(dir, folder)).filter((name) => /(Styles|Look)\.ts$/.test(name)).map((name) => dir + name));
    expect(files.length).toBeGreaterThan(12);
    for (const file of files) {
      const css = readFileSync(new URL(file, folder), "utf8");
      // The grain lies only on panels, and on one round button of a fight that is the same in both looks.
      for (const [, selector, body] of css.matchAll(/([^{}]*)\{([^{}]*var\(--anc-grain\)[^{}]*)\}/g)) {
        if (selector!.includes(".anc-iconbtn")) continue;
        expect(body, `${file}: ${selector!.trim()}`).toContain("var(--anc-paper)");
        if (body!.includes("blend-mode")) expect(body, `${file}: ${selector!.trim()}`).toContain("var(--anc-grain-mix)");
      }
      expect(css, file).not.toMatch(/background: rgba\(255, 255, 255, 0\.(4|45|55|75)\)/);
      // The plain attack's card is parchment in both looks.
      expect(css.replace(/^\.anc-skill-card--plain .*$/gm, ""), file).not.toMatch(/color: #(6A5238|A8640F|8A3518|A32B18|A3241A|2B6B22)\b/);
    }
  });
});
