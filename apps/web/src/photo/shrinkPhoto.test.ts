import { expect, test } from "vitest";
import { PHOTO_LONGEST_SIDE, PHOTO_MAX_BYTES } from "../../../../packages/game-rules/src/photo.ts";
import { fitInside, longestFor, smallEnough } from "./shrinkPhoto";

/** A made-up photo whose JPEG takes `weight` bytes for each pixel at full quality. It writes down every try. */
function photo(width: number, height: number, weight: number) {
  const tries: [number, number, number][] = [];
  const save = async (w: number, h: number, quality: number) => {
    tries.push([w, h, quality]);
    return new Blob([new Uint8Array(Math.round(w * h * quality * weight))]);
  };
  return { tries, width, height, save };
}

test("a photo keeps its shape, and a small one is never made bigger", () => {
  expect(fitInside(4032, 3024, 1280)).toEqual({ width: 1280, height: 960 });
  expect(fitInside(3024, 4032, 1280)).toEqual({ width: 960, height: 1280 });
  expect(fitInside(300, 200, 1280)).toEqual({ width: 300, height: 200 });
  expect(fitInside(9000, 2, 1280)).toEqual({ width: 1280, height: 1 });
});

test("an ordinary photo is saved once, at the longest side and the best quality", async () => {
  const ordinary = photo(4032, 3024, 0.15);
  await smallEnough(ordinary);
  expect(ordinary.tries).toEqual([[PHOTO_LONGEST_SIDE, 960, 0.8]]);
});

test("a tall screenshot stays longer, so its words can be read, with no more pixels than an ordinary photo", async () => {
  expect([longestFor(4032, 3024), longestFor(3000, 3000), longestFor(100, 90_000)]).toEqual([1280, 1280, 2560]);
  const screenshot = photo(1179, 2556, 0.15);
  await smallEnough(screenshot);
  const [[width, height]] = screenshot.tries;
  expect(height).toBeGreaterThan(1600);
  expect(width / height).toBeCloseTo(1179 / 2556, 2);
  expect(width * height).toBeLessThanOrEqual(1280 * 960 * 1.01);
});

test("a photo that stays too big gets a lower quality first, and a smaller size after that", async () => {
  const busy = photo(4000, 4000, 0.4);
  expect((await smallEnough(busy)).size).toBeLessThanOrEqual(PHOTO_MAX_BYTES);
  expect(busy.tries).toEqual([
    [1280, 1280, 0.8],
    [1280, 1280, 0.65],
    [1280, 1280, 0.5],
    [960, 960, 0.8],
    [960, 960, 0.65],
    [960, 960, 0.5],
  ]);
});

test("one that never fits is refused in words the player can read", async () => {
  await expect(smallEnough(photo(4000, 4000, 50))).rejects.toThrow("could not be made small enough");
});
