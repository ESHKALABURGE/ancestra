import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { softLookCss } from "../ui-kit/softLook";
import { lightAt, LIGHTS } from "./dayLight";
import { dayLightCss } from "./dayLightStyles";
import { lampsOn, MapLight, type MapLightProps } from "./MapLight";

const at = (utc: string, zone = "UTC") => lightAt(Date.parse(`2027-01-15T${utc}Z`), zone);

test("the four lights of a day, and the hours they change", () => {
  expect(["04:59", "05:00", "08:59", "09:00", "16:59", "17:00", "19:59", "20:00", "00:00"].map((time) => at(time))).toEqual([
    "night", "morning", "morning", "day", "day", "evening", "evening", "night", "night",
  ]);
});

test("it is the hour where the player lives, at the same moment for everybody", () => {
  expect([at("12:00", "Asia/Manila"), at("12:00", "Europe/London"), at("12:00", "America/Los_Angeles"), at("23:30", "Asia/Kolkata")]).toEqual(["night", "day", "night", "morning"]);
});

const map = (details: Partial<MapLightProps> = {}): MapLightProps => ({ biome: "region-1", tiles: ["..=", "...", "..."], entrances: [], landmarks: [], ...details });

test("a map nobody drew by hand is lit too: at its entrances, at what shines, and at the lava of a volcano", () => {
  expect(lampsOn(map())).toEqual([]);
  expect(lampsOn(map({ entrances: [{ x: 1, y: 0 }], landmarks: [{ x: 0, y: 2, kind: "harbor_lantern" }, { x: 2, y: 2, kind: "driftwood_dock" }] })).map(({ x, y, glow }) => [x, y, glow])).toEqual([[1, 0, "gate"], [0, 2, "warm"]]);
  expect(lampsOn(map({ biome: "region-2" })).map(({ x, y, glow }) => [x, y, glow])).toEqual([[2, 0, "lava"]]);
});

test("the light is only seen: nothing in it can be pressed or is read out", () => {
  const html = renderToStaticMarkup(<MapLight {...map()} />);
  expect(html).toContain('aria-hidden="true"');
  expect(html).not.toMatch(/<button|onclick/i);
  expect(dayLightCss).toContain("pointer-events: none");
});

test("under the ground every hour is the same, in a fight, on Home and on the map", () => {
  expect(renderToStaticMarkup(<MapLight {...map({ biome: "locked-region" })} />)).toContain("data-under");
  expect(dayLightCss).toMatch(/\.anc-light\[data-under\] > i \{ opacity: 0 !important/);
  expect(softLookCss).toMatch(/\.anc-frame\[data-place="underglow"\][^{]*\{ --anc-sky: linear-gradient\(transparent, transparent\)/);
});

test("only opacity moves, and nothing does for who asked for less motion", () => {
  const moving = [...dayLightCss.matchAll(/transition: ([^;}]*)/g)].map(([, what]) => what.trim());
  expect(new Set(moving)).toEqual(new Set(["opacity 4s linear", "none"]));
  expect(dayLightCss).toMatch(/prefers-reduced-motion: reduce\) \{[^}]*transition: none/);
});

test("every light but the day has its colours over the paintings and over the map", () => {
  for (const light of LIGHTS.filter((one) => one !== "day")) {
    expect(softLookCss).toContain(`:root[data-light="${light}"] { --anc-sky:`);
    expect(dayLightCss).toContain(`[data-light="${light}"] .anc-light__${light}`);
  }
});
