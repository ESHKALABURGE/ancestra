// The shared soft look: what it promises on a phone (the three faults seen on an iPhone) and to the other screens.
import { existsSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";
import { PhoneTools } from "../screens/ProfileScreen";
import { AppShell, PLACE_IDS, ThemeStyles, cssVariables, softLookCss } from "./index";
import { PHONE_MAX_WIDTH, kitCss } from "./styles";

const phone = softLookCss.slice(softLookCss.indexOf(`@media (max-width: ${PHONE_MAX_WIDTH})`));
const rule = (css: string, selector: string) => {
  const at = css.indexOf(`${selector} {`);
  return at < 0 ? "" : css.slice(css.indexOf("{", at) + 1, css.indexOf("}", at));
};

describe("soft look", () => {
  test("is loaded after the kit, so it wins without touching the kit's own rules", () => {
    const out = renderToStaticMarkup(<ThemeStyles />);
    expect(out.indexOf(softLookCss.trim().slice(0, 60))).toBeGreaterThan(out.indexOf(kitCss.trim().slice(0, 40)));
  });

  test("every var() it uses is a token or defined here", () => {
    const defined = new Set([...Object.keys(cssVariables()), ...[...softLookCss.matchAll(/(--anc-[a-z-]+):/g)].map((m) => m[1])]);
    for (const [, name] of softLookCss.matchAll(/var\((--[a-z0-9-]+)/g)) expect(defined, name).toContain(name);
  });

  test("the place you are in is behind the page, and its painting exists", () => {
    expect(renderToStaticMarkup(<AppShell activeId="tasks" place="cinderback" />)).toContain('data-place="cinderback"');
    for (const id of PLACE_IDS) {
      expect(softLookCss).toContain(`[data-place="${id}"]`);
      expect(existsSync(new URL(`../../public/assets/battle/bg-${id}.png`, import.meta.url)), id).toBe(true);
    }
  });
});

describe("on an iPhone", () => {
  test("the page itself never scrolls: the frame is pinned to what Safari leaves free, and no wider than the phone", () => {
    const frame = rule(phone, ".anc-frame");
    expect(frame).toContain("position: fixed");
    expect(frame).toMatch(/height: 100svh; $/); // the last height wins: the screen with Safari's bars shown
    expect(frame).toContain("max-width: 100vw");
    expect(rule(phone, "html:has(.anc-frame), body:has(.anc-frame)")).toContain("overflow: hidden");
  });

  test("the top bar stays under the camera cutout, and the menu above the home bar", () => {
    expect(rule(phone, ".anc-frame__header")).toContain("env(safe-area-inset-top");
    expect(rule(softLookCss, ".anc-frame__header")).toContain("env(safe-area-inset-top");
    expect(rule(phone, ".anc-nav")).toContain("env(safe-area-inset-bottom");
  });

  test("sound and the guide leave the narrow header, and are on the Profile page instead", () => {
    expect(rule(phone, ".anc-status .anc-status__guide, .anc-status .anc-status__sound")).toContain("display: none");
    expect(rule(phone, ".anc-phone-tools")).toContain("display: grid");
    const out = renderToStaticMarkup(<PhoneTools />);
    expect(out).toContain("anc-sound-toggle");
    expect(out).toContain('aria-haspopup="dialog"');
  });

  test("fields have 16px letters, because Safari zooms in on smaller ones and stays zoomed", () => {
    const fields = softLookCss.slice(softLookCss.indexOf(".anc-frame input:not"));
    expect(fields.slice(0, fields.indexOf("}"))).toContain("font-size: 1rem");
  });
});
