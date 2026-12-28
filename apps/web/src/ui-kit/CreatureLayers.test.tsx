import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";
import { CreatureLayers, snapScale, toCoord, toPixel, type CreatureLayer } from "./CreatureLayers";

const body: CreatureLayer = { id: "body", src: "/assets/body.png", x: 0, y: 0, zIndex: 0 };
const horn: CreatureLayer = { id: "horn", src: "/assets/horn.png", x: 40, y: 4, zIndex: 3, width: 16, height: 12 };
const tail: CreatureLayer = { id: "tail", src: "/assets/tail.png", x: 70, y: 50, zIndex: 1, width: 20, height: 20, flipX: true };

const html = (el: Parameters<typeof renderToStaticMarkup>[0]) => renderToStaticMarkup(el);

describe("snapScale", () => {
  test.each([
    [1, 1],
    [2, 2],
    [4, 4],
    [2.4, 2],
    [2.6, 3],
    [0, 1],
    [-3, 1],
    [9, 4],
    [Number.NaN, 1],
  ])("%s -> %s", (input, expected) => {
    expect(snapScale(input)).toBe(expected);
  });
});

describe("toPixel", () => {
  test("rounds to whole integers and guards bad input", () => {
    expect(toPixel(3)).toBe(3);
    expect(toPixel(3.4)).toBe(3);
    expect(toPixel(3.6)).toBe(4);
    expect(toPixel(Number.NaN)).toBe(0);
    expect(toPixel(Number.POSITIVE_INFINITY)).toBe(0);
  });
});

describe("toCoord", () => {
  test("preserves smooth sub-pixel cel-shaded coordinates to 2 decimal places and guards bad input", () => {
    expect(toCoord(37.125)).toBe(37.13);
    expect(toCoord(74.25)).toBe(74.25);
    expect(toCoord(-7.125)).toBe(-7.12);
    expect(toCoord(Number.NaN)).toBe(0);
    expect(toCoord(Number.POSITIVE_INFINITY)).toBe(0);
  });
});

describe("CreatureLayers", () => {
  test("is one labelled image with decorative layers", () => {
    const out = html(<CreatureLayers layers={[body]} label="Test creature" />);
    expect(out).toContain('role="img"');
    expect(out).toContain('aria-label="Test creature"');
    expect(out).toContain('alt=""');
  });

  test("sizes the canvas at native size times the integer scale", () => {
    const out = html(<CreatureLayers layers={[body]} label="c" scale={3} />);
    expect(out).toContain("width:288px;height:288px");
    expect(out).toContain('data-scale="3"');
    expect(out).toContain('width="288" height="288"');
  });

  test("snaps a fractional scale so layout boxes stay predictable", () => {
    const out = html(<CreatureLayers layers={[body]} label="c" scale={1.13} />);
    expect(out).toContain('data-scale="1"');
    expect(out).toContain("width:96px;height:96px");
  });

  test("places calibrated cel-shaded parts at smooth scaled socket positions", () => {
    const out = html(<CreatureLayers layers={[{ ...horn, x: 40.4, y: 3.6 }]} label="c" scale={2} />);
    expect(out).toContain('width="32" height="24"');
    expect(out).toContain("left:80.8px;top:7.2px;width:32px;height:24px;z-index:3");
  });

  test("draws layers bottom to top by zIndex regardless of input order", () => {
    const out = html(<CreatureLayers layers={[horn, body, tail]} label="c" />);
    const order = [...out.matchAll(/data-layer="([^"]+)"/g)].map((m) => m[1]);
    expect(order).toEqual(["body", "tail", "horn"]);
  });

  test("flips a part horizontally and marks EX parts", () => {
    const out = html(<CreatureLayers layers={[tail, { ...horn, ex: true }]} label="c" />);
    expect(out).toMatch(/class="anc-creature__layer anc-creature__layer--flip"[^>]*data-layer="tail"|data-layer="tail"[^>]*class="anc-creature__layer anc-creature__layer--flip"/);
    expect(out).toContain("anc-creature__layer--ex");
    expect(out.match(/anc-creature__layer--ex/g)).toHaveLength(1);
  });

  test("respects a custom canvas size", () => {
    const out = html(<CreatureLayers layers={[body]} label="c" canvasSize={64} scale={2} />);
    expect(out).toContain("width:128px;height:128px");
  });

  test("shows an empty placeholder when no art exists yet", () => {
    const out = html(<CreatureLayers layers={[]} label="Unknown creature" />);
    expect(out).toContain("anc-creature--empty");
    expect(out).not.toContain("<img");
  });

  test("does not mutate the caller's layer array", () => {
    const layers = [horn, body];
    html(<CreatureLayers layers={layers} label="c" />);
    expect(layers.map((l) => l.id)).toEqual(["horn", "body"]);
  });
});
