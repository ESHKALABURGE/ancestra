import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import zlib from "node:zlib";
import { describe, expect, test } from "vitest";
import {
  CLASS_CHROMA_KEY,
  type ChromaMode,
  crc32,
  decodePngBuffer,
  extractChromaKeyRgba,
  isChromaGreenPixel,
  isChromaKeyPixel,
  isChromaMagentaPixel,
  parseArgs,
  parseSizeList,
  resolveChromaMode,
  validatePngBuffer,
  validatePngFile,
  validateTargets,
} from "./validate-creature-art.mjs";

const PNG_SIG = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
const VALIDATOR_SCRIPT = path.resolve(import.meta.dirname, "validate-creature-art.mjs");
const REPO_ROOT = path.resolve(import.meta.dirname, "..");

function makeChunk(type: string, data: Buffer): Buffer {
  const typeBuf = Buffer.from(type, "ascii");
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcInput = Buffer.concat([typeBuf, data]);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(crcInput), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

function encodePng(
  width: number,
  height: number,
  colorType: 2 | 6,
  fillPixel: (x: number, y: number) => readonly [number, number, number, number?],
  filterType: 0 | 1 | 2 = 0,
): Buffer {
  const channels = colorType === 6 ? 4 : 3;
  const stride = width * channels;
  const raw = Buffer.alloc(height * (stride + 1));
  const rawRows = Buffer.alloc(height * stride);

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const [r, g, b, a = 255] = fillPixel(x, y);
      const off = (y * width + x) * channels;
      rawRows[off] = r;
      rawRows[off + 1] = g;
      rawRows[off + 2] = b;
      if (colorType === 6) rawRows[off + 3] = a;
    }
  }

  for (let y = 0; y < height; y++) {
    const outRow = y * (stride + 1);
    const inRow = y * stride;
    raw[outRow] = filterType;
    for (let i = 0; i < stride; i++) {
      const cur = rawRows[inRow + i];
      if (filterType === 1) {
        const left = i >= channels ? rawRows[inRow + i - channels] : 0;
        raw[outRow + 1 + i] = (cur - left) & 0xff;
      } else if (filterType === 2) {
        const up = y > 0 ? rawRows[inRow - stride + i] : 0;
        raw[outRow + 1 + i] = (cur - up) & 0xff;
      } else {
        raw[outRow + 1 + i] = cur;
      }
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // 8-bit depth
  ihdr[9] = colorType;
  ihdr[10] = 0; // deflate
  ihdr[11] = 0; // standard filter
  ihdr[12] = 0; // non-interlaced

  const idat = zlib.deflateSync(raw);
  return Buffer.concat([PNG_SIG, makeChunk("IHDR", ihdr), makeChunk("IDAT", idat), makeChunk("IEND", Buffer.alloc(0))]);
}

function encodeRgbaPixels(width: number, height: number, rgba: Uint8Array): Buffer {
  return encodePng(width, height, 6, (x, y) => {
    const off = (y * width + x) * 4;
    return [rgba[off], rgba[off + 1], rgba[off + 2], rgba[off + 3]];
  });
}

/** Synthetic Cartoon Cel-Shaded sprite: transparent background + #1E172E ink border + 2-tone sunlit fill. */
function makeValidCelSprite(size: number, filterType: 0 | 1 | 2 = 0): Buffer {
  const cx = size / 2;
  const cy = size / 2;
  const outerR = size * 0.28;
  const innerR = size * 0.245;

  return encodePng(
    size,
    size,
    6,
    (x, y) => {
      const dx = x - cx;
      const dy = y - cy;
      const d = Math.hypot(dx, dy);
      if (d > outerR) return [0, 0, 0, 0];
      // Bold #1E172E dark-plum cel outline
      if (d >= innerR) return [0x1e, 0x17, 0x2e, 255];
      // Crisp 2-tone cel shading (overhead sunlit highlight + shaded underside)
      if (dy < 0) return [0xf2, 0xb3, 0x3d, 255];
      return [0xb5, 0x40, 0x2f, 255];
    },
    filterType,
  );
}

/**
 * Synthetic hollow cel-shaded crown ring (with white pearl gem inside outline!).
 * When `leakedInterior` is null, the enclosed hole is cleanly transparent (alpha=0).
 * When `leakedInterior` is set, raw chroma-key RGB fills the enclosed hole to test `chroma-leak`.
 */
function makeHollowCrownSprite(leakedInterior: readonly [number, number, number] | null): Buffer {
  const size = 256;
  const cx = 128;
  const cy = 128;
  return encodePng(size, size, 6, (x, y) => {
    const d = Math.hypot(x - cx, y - cy);
    // Pure-white pearl highlight mounted at top of crown ring (must stay intact!)
    if (Math.hypot(x - cx, y - 56) <= 10) {
      return Math.hypot(x - cx, y - 56) >= 7 ? [0x1e, 0x17, 0x2e, 255] : [255, 255, 255, 255];
    }
    if (d > 82) return [0, 0, 0, 0];
    if (d >= 75) return [0x1e, 0x17, 0x2e, 255]; // outer #1E172E ink
    if (d > 48) return y < cy ? [0xf2, 0xb3, 0x3d, 255] : [0xe0, 0x6d, 0x44, 255]; // gold cel band
    if (d >= 42) return [0x1e, 0x17, 0x2e, 255]; // inner #1E172E ink
    // Enclosed hollow center of crown ring
    if (leakedInterior) return [leakedInterior[0], leakedInterior[1], leakedInterior[2], 255];
    return [0, 0, 0, 0];
  });
}

/**
 * Builds a synthetic cel-shaded hollow ring sprite whose body band cycles across an explicit list of class
 * RGB swatches (bounded by #1E172E dark-plum outlines), either already transparent or on a raw chroma backdrop.
 */
function makePaletteSwatchCrownRgba(
  swatches: ReadonlyArray<readonly [number, number, number]>,
  background: readonly [number, number, number, number],
): Uint8Array {
  const size = 256;
  const cx = 128;
  const cy = 128;
  const rgba = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const off = (y * size + x) * 4;
      const d = Math.hypot(x - cx, y - cy);
      let px: readonly [number, number, number, number];
      if (d > 82 || d < 42) {
        px = background;
      } else if (d >= 75 || d <= 48) {
        px = [0x1e, 0x17, 0x2e, 255]; // #1E172E outer & inner cel ink
      } else {
        const angle = Math.atan2(y - cy, x - cx) + Math.PI; // 0 .. 2*PI
        const bucket = Math.min(swatches.length - 1, Math.floor((angle / (2 * Math.PI)) * swatches.length));
        const [r, g, b] = swatches[bucket];
        px = [r, g, b, 255];
      }
      rgba[off] = px[0];
      rgba[off + 1] = px[1];
      rgba[off + 2] = px[2];
      rgba[off + 3] = px[3];
    }
  }
  return rgba;
}

/** Synthetic 280x210 full-bleed painterly illustrated fantasy skill card PNG. */
function makeValidSkillCard(width = 280, height = 210): Buffer {
  const cx = width / 2;
  const cy = height / 2;
  return encodePng(width, height, 2, (x, y) => {
    const d = Math.hypot(x - cx, y - cy);
    if (d < 46) return [0xff, 0xe1, 0x7d]; // radiant focal relic core
    if (d < 72) return [0xe0, 0x6d, 0x44]; // fiery glow ring
    if (y > height * 0.72) return [0x2e, 0x1e, 0x24]; // dark obsidian ground vignette
    return [0x4a, 0x31, 0x33]; // atmospheric background
  });
}

describe("unified chroma-key mapping, strict pixel rules, and class-palette safety", () => {
  test("maps Emberoth/Gravorn/Thalune to green and Noctharn/Zephyrn/Briaroth to magenta deterministically", () => {
    expect(CLASS_CHROMA_KEY).toEqual({
      emberoth: "green",
      gravorn: "green",
      thalune: "green",
      zephyrn: "magenta",
      noctharn: "magenta",
      briaroth: "magenta",
    });

    expect(resolveChromaMode("part", null, "emberoth")).toBe("green");
    expect(resolveChromaMode("part", null, "gravorn")).toBe("green");
    expect(resolveChromaMode("part", null, "thalune")).toBe("green");
    expect(resolveChromaMode("part", null, "zephyrn")).toBe("magenta");
    expect(resolveChromaMode("part", null, "noctharn")).toBe("magenta");
    expect(resolveChromaMode("part", null, "briaroth")).toBe("magenta");
    expect(resolveChromaMode("card", null, null)).toBe("none");
  });

  test("rejects 'auto' and omitted chroma mode on sprites (fail-closed) and rejects class/chroma conflicts", () => {
    expect(() => resolveChromaMode("part", "auto")).toThrow(/auto.*disallowed/i);
    expect(() => resolveChromaMode("part", null, null)).toThrow(/missing required chroma mode/i);
    expect(() => resolveChromaMode("sprite", null, null)).toThrow(/missing required chroma mode/i);
    expect(() => resolveChromaMode("body", null, null)).toThrow(/missing required chroma mode/i);
    expect(() => resolveChromaMode("part", "green", "noctharn")).toThrow(/conflicts with class/i);
    expect(() => resolveChromaMode("part", "magenta", "thalune")).toThrow(/conflicts with class/i);
    expect(() => resolveChromaMode("card", "auto")).toThrow(/auto.*disallowed/i);

    const validPart = makeValidCelSprite(256);
    expect(() => validatePngBuffer(validPart, { type: "part" })).toThrow(/missing required chroma mode/i);
    expect(() => validatePngBuffer(validPart, { type: "part", chroma: "auto" as unknown as ChromaMode })).toThrow(
      /auto.*disallowed/i,
    );
    expect(() => parseArgs(["node", VALIDATOR_SCRIPT, "part.png", "--type", "part", "--chroma", "auto"])).toThrow(
      /auto/i,
    );
  });

  test("enforces exact strict pixel boundaries for magenta (R>=180, B>=180, G<=70) and green (G>=180, R<=70, B<=70)", () => {
    // Magenta boundaries
    expect(isChromaMagentaPixel(255, 0, 255)).toBe(true);
    expect(isChromaMagentaPixel(180, 70, 180)).toBe(true);
    expect(isChromaMagentaPixel(180, 71, 180)).toBe(false);
    expect(isChromaMagentaPixel(179, 70, 180)).toBe(false);
    expect(isChromaMagentaPixel(180, 70, 179)).toBe(false);
    expect(isChromaKeyPixel(240, 24, 236, "magenta")).toBe(true);

    // Green boundaries
    expect(isChromaGreenPixel(0, 255, 0)).toBe(true);
    expect(isChromaGreenPixel(70, 180, 70)).toBe(true);
    expect(isChromaGreenPixel(71, 180, 70)).toBe(false);
    expect(isChromaGreenPixel(70, 180, 71)).toBe(false);
    expect(isChromaGreenPixel(70, 179, 70)).toBe(false);
    expect(isChromaKeyPixel(24, 235, 30, "green")).toBe(true);

    expect(isChromaKeyPixel(255, 0, 255, "none")).toBe(false);
    expect(() => isChromaKeyPixel(255, 0, 255, "auto")).toThrow(/invalid chroma mode/i);
  });

  test("Noctharn sprite with #88E58F jade glow, #7D4CC4/#B95BEF/#C49BFF purples, and pinks PASSES 100% intact under --chroma magenta", () => {
    // Includes Noctharn's canonical jade accent (#88E58F), Venom Glare greens, Shadow Stare vivid purples
    // (#B95BEF / #BA5DEF that previously false-failed at 7.7% / 11.6%), lavenders (#7D4CC4 / #9E7BD6 / #C49BFF / #E9D9FF),
    // and pinks (#E87CA8 / #FF69B4).
    const noctharnSwatches: ReadonlyArray<readonly [number, number, number]> = [
      [0x88, 0xe5, 0x8f], // #88E58F Noctharn signature jade venom glow
      [0x7f, 0xb8, 0x7d], // #7FB87D Venom Glare jade
      [0x5d, 0x3e, 0x8f], // #5D3E8F Noctharn primary eclipse violet
      [0x7d, 0x4c, 0xc4], // #7D4CC4 Noctharn purple shading
      [0x9e, 0x7b, 0xd6], // #9E7BD6 Noctharn highlight purple
      [0xb9, 0x5b, 0xef], // #B95BEF Shadow Stare bright purple (failed old loose magenta rule!)
      [0xba, 0x5d, 0xef], // #BA5DEF Shadow Stare bright purple
      [0xc4, 0x9b, 0xff], // #C49BFF lavender highlight
      [0xe9, 0xd9, 0xff], // #E9D9FF pale moonlight lavender
      [0xe8, 0x7c, 0xa8], // #E87CA8 soft pink accent
      [0xff, 0x69, 0xb4], // #FF69B4 vivid pink highlight
    ];

    for (const [r, g, b] of noctharnSwatches) {
      expect(isChromaMagentaPixel(r, g, b)).toBe(false);
    }

    // 1. Validate transparent Noctharn sprite directly under --chroma magenta and --class noctharn
    const transparentRgba = makePaletteSwatchCrownRgba(noctharnSwatches, [0, 0, 0, 0]);
    const transparentPng = encodeRgbaPixels(256, 256, transparentRgba);
    const magentaRes = validatePngBuffer(transparentPng, {
      type: "part",
      chroma: "magenta",
      label: "noctharn-jade-purple.png",
    });
    expect(magentaRes.passed).toBe(true);
    expect(magentaRes.failedChecks).toEqual([]);
    expect(magentaRes.metrics.chromaLeakPixels).toBe(0);
    expect(magentaRes.metrics.chromaLeakPct).toBe(0);

    const classRes = validatePngBuffer(transparentPng, {
      type: "part",
      classId: "noctharn",
      label: "noctharn-by-class.png",
    });
    expect(classRes.passed).toBe(true);
    expect(classRes.chroma).toBe("magenta");
    expect(classRes.metrics.chromaLeakPixels).toBe(0);

    // 2. End-to-end §4.4 extraction from a solid #FF00FF backdrop clears outer canvas + hollow interior
    // while keeping 100% of Noctharn's jade, purple, lavender, and pink pixels completely untouched!
    const rawOnMagenta = makePaletteSwatchCrownRgba(noctharnSwatches, [255, 0, 255, 255]);
    let expectedArtPixels = 0;
    for (let i = 0; i < rawOnMagenta.length; i += 4) {
      if (!(rawOnMagenta[i] === 255 && rawOnMagenta[i + 1] === 0 && rawOnMagenta[i + 2] === 255)) {
        expectedArtPixels++;
      }
    }

    const extracted = extractChromaKeyRgba(rawOnMagenta, 256, 256, "magenta");
    let survivingArtPixels = 0;
    for (let i = 0; i < extracted.rgba.length; i += 4) {
      if (extracted.rgba[i + 3] === 255) survivingArtPixels++;
    }
    expect(survivingArtPixels).toBe(expectedArtPixels);
    // Enclosed hollow center (128, 128) and outer corner (0, 0) are 100% transparent
    expect(extracted.rgba[(128 * 256 + 128) * 4 + 3]).toBe(0);
    expect(extracted.rgba[3]).toBe(0);

    const extractedPng = encodeRgbaPixels(256, 256, extracted.rgba);
    const extractedRes = validatePngBuffer(extractedPng, { type: "part", classId: "noctharn" });
    expect(extractedRes.passed).toBe(true);
    expect(extractedRes.metrics.chromaLeakPixels).toBe(0);
    expect(extractedRes.metrics.borderTransparencyPct).toBe(100);
  });

  test("Briaroth foliage greens and Zephyrn cyan-greens PASS 100% intact under --chroma magenta", () => {
    const briarothSwatches: ReadonlyArray<readonly [number, number, number]> = [
      [0x3a, 0x74, 0x30], // #3A7430 Briaroth primary
      [0x49, 0x84, 0x3b], // #49843B Briaroth mid
      [0x86, 0xc8, 0x5a], // #86C85A Briaroth highlight
      [0x8d, 0xc6, 0x55], // #8DC655 Sprout Gaze foliage green
      [0x95, 0xcc, 0x5f], // #95CC5F Sprout Gaze leaf highlight
      [0xf2, 0xc7, 0x5c], // #F2C75C Briaroth sunlit amber
    ];
    const zephyrnSwatches: ReadonlyArray<readonly [number, number, number]> = [
      [0x2a, 0x7b, 0x78], // #2A7B78 Zephyrn primary teal
      [0x4e, 0xa6, 0xa0], // #4EA6A0 Zephyrn mid cyan-green
      [0x89, 0xd1, 0x9a], // #89D19A Gust Slicers wind green
      [0xb2, 0xf0, 0xe8], // #B2F0E8 Zephyrn highlight
      [0xff, 0xf3, 0xb0], // #FFF3B0 storm gold
    ];

    const briarothExtracted = extractChromaKeyRgba(
      makePaletteSwatchCrownRgba(briarothSwatches, [255, 0, 255, 255]),
      256,
      256,
      "magenta",
    );
    const briarothRes = validatePngBuffer(encodeRgbaPixels(256, 256, briarothExtracted.rgba), {
      type: "part",
      classId: "briaroth",
    });
    expect(briarothRes.passed).toBe(true);
    expect(briarothRes.chroma).toBe("magenta");
    expect(briarothRes.metrics.chromaLeakPixels).toBe(0);

    const zephyrnExtracted = extractChromaKeyRgba(
      makePaletteSwatchCrownRgba(zephyrnSwatches, [255, 0, 255, 255]),
      256,
      256,
      "magenta",
    );
    const zephyrnRes = validatePngBuffer(encodeRgbaPixels(256, 256, zephyrnExtracted.rgba), {
      type: "part",
      classId: "zephyrn",
    });
    expect(zephyrnRes.passed).toBe(true);
    expect(zephyrnRes.chroma).toBe("magenta");
    expect(zephyrnRes.metrics.chromaLeakPixels).toBe(0);
  });

  test("Thalune sprite with #318FB5/#5FD3DF cyan/aqua PASSES under --chroma green while leaked #00FF00 FAILS chroma-leak", () => {
    const thaluneSwatches: ReadonlyArray<readonly [number, number, number]> = [
      [0x28, 0x6c, 0x8a], // #286C8A Thalune primary ocean
      [0x31, 0x8f, 0xb5], // #318FB5 Thalune turquoise
      [0x5f, 0xd3, 0xdf], // #5FD3DF Thalune bright cyan/aqua
      [0x7e, 0xd8, 0xe4], // #7ED8E4 Thalune highlight
      [0xd9, 0xfa, 0xff], // #D9FAFF sea pearl glow
    ];

    for (const [r, g, b] of thaluneSwatches) {
      expect(isChromaGreenPixel(r, g, b)).toBe(false);
    }

    // End-to-end extraction from solid #00FF00 green backdrop preserves 100% of Thalune aqua/turquoise
    const rawOnGreen = makePaletteSwatchCrownRgba(thaluneSwatches, [0, 255, 0, 255]);
    const extracted = extractChromaKeyRgba(rawOnGreen, 256, 256, "green");
    expect(extracted.rgba[(128 * 256 + 128) * 4 + 3]).toBe(0);

    const thalunePng = encodeRgbaPixels(256, 256, extracted.rgba);
    const thaluneRes = validatePngBuffer(thalunePng, { type: "part", chroma: "green", label: "thalune-aqua.png" });
    expect(thaluneRes.passed).toBe(true);
    expect(thaluneRes.failedChecks).toEqual([]);
    expect(thaluneRes.metrics.chromaLeakPixels).toBe(0);

    const thaluneByClass = validatePngBuffer(thalunePng, { type: "part", classId: "thalune" });
    expect(thaluneByClass.passed).toBe(true);
    expect(thaluneByClass.chroma).toBe("green");

    // Leaked #00FF00 (and noisy green matching G>=180, R<=70, B<=70) FAILS with chroma-leak
    const leakedPureGreen = makeHollowCrownSprite([0, 255, 0]);
    const pureRes = validatePngBuffer(leakedPureGreen, { type: "part", chroma: "green" });
    expect(pureRes.passed).toBe(false);
    expect(pureRes.failedChecks).toEqual(["chroma-leak"]);
    expect(pureRes.metrics.chromaLeakPixels).toBeGreaterThan(1000);

    const leakedNoisyGreen = makeHollowCrownSprite([45, 215, 55]);
    const noisyRes = validatePngBuffer(leakedNoisyGreen, { type: "part", classId: "thalune" });
    expect(noisyRes.passed).toBe(false);
    expect(noisyRes.failedChecks).toEqual(["chroma-leak"]);
  });

  test("leaked #FF00FF and noisy studio magenta patch (R>=180, B>=180, G<=70) FAILS with chroma-leak", () => {
    const leakedPureMagenta = makeHollowCrownSprite([255, 0, 255]);
    const pureRes = validatePngBuffer(leakedPureMagenta, { type: "part", chroma: "magenta" });
    expect(pureRes.passed).toBe(false);
    expect(pureRes.failedChecks).toEqual(["chroma-leak"]);
    expect(pureRes.metrics.chromaLeakPixels).toBeGreaterThan(1000);
    expect(pureRes.metrics.chromaLeakPct).toBeGreaterThan(0.25);

    const leakedNoisyMagenta = makeHollowCrownSprite([210, 45, 205]);
    const noisyRes = validatePngBuffer(leakedNoisyMagenta, { type: "part", classId: "noctharn" });
    expect(noisyRes.passed).toBe(false);
    expect(noisyRes.failedChecks).toEqual(["chroma-leak"]);

    // Green-only mode ignores magenta pixels (and vice versa)
    const greenOnlyRes = validatePngBuffer(leakedPureMagenta, { type: "part", chroma: "green" });
    expect(greenOnlyRes.passed).toBe(true);
    const magentaOnlyOnGreen = validatePngBuffer(makeHollowCrownSprite([0, 255, 0]), {
      type: "part",
      chroma: "magenta",
    });
    expect(magentaOnlyOnGreen.passed).toBe(true);
  });
});

describe("validate-creature-art PNG decoder and checks", () => {
  test("passes a valid 256x256 transparent Cartoon Cel-Shaded part sprite", () => {
    const buf = makeValidCelSprite(256, 1);
    const result = validatePngBuffer(buf, { type: "part", chroma: "green", label: "synthetic-part.png" });

    expect(result.passed).toBe(true);
    expect(result.failedChecks).toEqual([]);
    expect(result.metrics.width).toBe(256);
    expect(result.metrics.height).toBe(256);
    expect(result.metrics.hasAlpha).toBe(true);
    expect(result.metrics.borderTransparencyPct).toBe(100);
    expect(result.metrics.opaqueFillPct).toBeGreaterThanOrEqual(6);
    expect(result.metrics.opaqueFillPct).toBeLessThanOrEqual(86);
    expect(result.metrics.chromaLeakPixels).toBe(0);
    expect(result.metrics.chromaLeakPct).toBe(0);
    expect(result.metrics.darkInkPixels).toBeGreaterThanOrEqual(48);
  });

  test("passes a clean chroma-extracted hollow crown with transparent center and intact white pearl", () => {
    const cleanCrown = makeHollowCrownSprite(null);
    const result = validatePngBuffer(cleanCrown, {
      type: "part",
      chroma: "green",
      label: "clean-hollow-crown.png",
    });

    expect(result.passed).toBe(true);
    expect(result.failedChecks).toEqual([]);
    expect(result.metrics.borderTransparencyPct).toBe(100);
    expect(result.metrics.chromaLeakPixels).toBe(0);
    expect(result.metrics.chromaLeakPct).toBe(0);
  });

  test("passes a valid 512x512 transparent Cartoon Cel-Shaded body sprite", () => {
    const buf = makeValidCelSprite(512, 2);
    const result = validatePngBuffer(buf, { type: "body", chroma: "none", label: "synthetic-body.png" });

    expect(result.passed).toBe(true);
    expect(result.metrics.width).toBe(512);
    expect(result.metrics.height).toBe(512);

    // Also passes in "sprite" mode accepting both 512x512 and 256x256 with explicit chroma
    const spriteResult = validatePngBuffer(buf, { chroma: "none", label: "synthetic-body.png" });
    expect(spriteResult.passed).toBe(true);
  });

  test("passes a valid 280x210 full-bleed painterly skill-card illustration (--type card)", () => {
    const buf = makeValidSkillCard(280, 210);
    const result = validatePngBuffer(buf, { type: "card", label: "synthetic-card.png" });

    expect(result.passed).toBe(true);
    expect(result.failedChecks).toEqual([]);
    expect(result.metrics.width).toBe(280);
    expect(result.metrics.height).toBe(210);
    expect(result.metrics.transparentHoles).toBe(0);
    expect(result.metrics.lumaStdDev).toBeGreaterThanOrEqual(16);
    expect(result.metrics.sizeKB).toBeLessThanOrEqual(200);
  });

  test("fails a card illustration with transparency holes or wrong dimensions", () => {
    const withHole = encodePng(280, 210, 6, (x, y) => {
      if (x < 10 && y < 10) return [0, 0, 0, 0]; // transparency hole
      return x < 140 ? [0x28, 0x6c, 0x8a, 255] : [0xd9, 0xfa, 0xff, 255];
    });
    const holeResult = validatePngBuffer(withHole, { type: "card" });
    expect(holeResult.passed).toBe(false);
    expect(holeResult.failedChecks).toEqual(["card-opacity"]);
    expect(holeResult.metrics.transparentHoles).toBe(100);

    const wrongSizeCard = makeValidSkillCard(256, 256);
    const sizeResult = validatePngBuffer(wrongSizeCard, { type: "card" });
    expect(sizeResult.passed).toBe(false);
    expect(sizeResult.failedChecks).toEqual(["dimensions"]);
  });

  test("fails a flat blank 280x210 skill-card illustration", () => {
    const buf = encodePng(280, 210, 2, () => [0xf6, 0xe7, 0xc1]);
    const result = validatePngBuffer(buf, { type: "card" });

    expect(result.passed).toBe(false);
    expect(result.failedChecks).toEqual(["card-variance"]);
  });

  test("fails an opaque RGB PNG with a solid white background box", () => {
    const buf = encodePng(256, 256, 2, (x, y) => {
      const d = Math.hypot(x - 128, y - 128);
      if (d <= 64 && d >= 56) return [0x1e, 0x17, 0x2e];
      if (d < 56) return [0xf2, 0xb3, 0x3d];
      return [255, 255, 255];
    });
    const result = validatePngBuffer(buf, { type: "part", chroma: "green" });

    expect(result.passed).toBe(false);
    expect(result.failedChecks).toContain("alpha-channel");
    expect(result.failedChecks).toContain("border-transparency");
    expect(result.failedChecks).toContain("silhouette-fill");
  });

  test("fails an RGBA PNG whose solid white background was not removed", () => {
    const buf = encodePng(256, 256, 6, (x, y) => {
      const d = Math.hypot(x - 128, y - 128);
      if (d <= 64 && d >= 56) return [0x1e, 0x17, 0x2e, 255];
      if (d < 56) return [0xf2, 0xb3, 0x3d, 255];
      return [255, 255, 255, 255];
    });
    const result = validatePngBuffer(buf, { type: "part", chroma: "green" });

    expect(result.passed).toBe(false);
    expect(result.failedChecks).toContain("border-transparency");
    expect(result.failedChecks).toContain("silhouette-fill");
    expect(result.metrics.borderTransparencyPct).toBe(0);
  });

  test("fails a blank fully-transparent PNG", () => {
    const buf = encodePng(256, 256, 6, () => [0, 0, 0, 0]);
    const result = validatePngBuffer(buf, { type: "part", chroma: "green" });

    expect(result.passed).toBe(false);
    expect(result.failedChecks).toContain("silhouette-fill");
    expect(result.failedChecks).toContain("dark-ink");
    expect(result.metrics.opaqueFillPct).toBe(0);
  });

  test("fails an overfilled solid block exceeding 86% fill even with transparent border", () => {
    const buf = encodePng(256, 256, 6, (x, y) => {
      if (x < 3 || x >= 253 || y < 3 || y >= 253) return [0, 0, 0, 0];
      if (x < 6 || x >= 250 || y < 6 || y >= 250) return [0x1e, 0x17, 0x2e, 255];
      return [0xe0, 0x6d, 0x44, 255];
    });
    const result = validatePngBuffer(buf, { type: "part", chroma: "green" });

    expect(result.passed).toBe(false);
    expect(result.failedChecks).toContain("silhouette-fill");
    expect(result.metrics.opaqueFillPct).toBeGreaterThan(86);
  });

  test("fails wrong dimensions (e.g. 96x96 legacy sprite or 128x128)", () => {
    const buf = makeValidCelSprite(96);
    const result = validatePngBuffer(buf, { type: "part", chroma: "green" });

    expect(result.passed).toBe(false);
    expect(result.failedChecks).toEqual(["dimensions"]);

    // Configurable allowedSizes override accepts custom size cleanly
    const customOk = validatePngBuffer(buf, {
      type: "sprite",
      chroma: "none",
      allowedSizes: parseSizeList("96x96"),
    });
    expect(customOk.passed).toBe(true);
  });

  test("fails a sprite missing dark-ink cel outlines", () => {
    const buf = encodePng(256, 256, 6, (x, y) => {
      const d = Math.hypot(x - 128, y - 128);
      if (d > 68) return [0, 0, 0, 0];
      return [0xff, 0xe8, 0xa8, 255]; // pale pastel blob, zero dark outlines
    });
    const result = validatePngBuffer(buf, { type: "part", chroma: "green" });

    expect(result.passed).toBe(false);
    expect(result.failedChecks).toEqual(["dark-ink"]);
    expect(result.metrics.darkInkPixels).toBe(0);
  });

  test("fails corrupted or non-PNG buffers cleanly", () => {
    const fakeJpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46]);
    const result = validatePngBuffer(fakeJpeg, { type: "part", chroma: "green" });

    expect(result.passed).toBe(false);
    expect(result.failedChecks).toContain("png-valid");
    expect(() => decodePngBuffer(fakeJpeg)).toThrow(/Invalid PNG signature/i);
  });

  test("fails PNG files exceeding the file-size cap (600 KB sprite / 200 KB card)", () => {
    const spriteBuf = makeValidCelSprite(256);
    const spriteRes = validatePngBuffer(spriteBuf, { type: "part", chroma: "green", maxBytes: 128 });
    expect(spriteRes.passed).toBe(false);
    expect(spriteRes.failedChecks).toEqual(["file-size"]);

    const cardBuf = makeValidSkillCard(280, 210);
    const cardRes = validatePngBuffer(cardBuf, { type: "card", maxBytes: 128 });
    expect(cardRes.passed).toBe(false);
    expect(cardRes.failedChecks).toEqual(["file-size"]);
  });

  test("CLI enforces explicit --chroma/--class (rejects auto/omitted on sprites) and zero-leak --sealed mode", () => {
    const tmpDir = mkdtempSync(path.join(os.tmpdir(), "ancestra-art-validator-"));
    try {
      const goodPart = path.join(tmpDir, "secret-solar-halo.png");
      const leakedGreenPart = path.join(tmpDir, "secret-leaked-green-ring.png");
      const leakedMagentaPart = path.join(tmpDir, "secret-leaked-magenta-ring.png");
      const badPart = path.join(tmpDir, "secret-broken-box.png");
      const goodCard = path.join(tmpDir, "secret-card-art.png");
      writeFileSync(goodPart, makeHollowCrownSprite(null));
      writeFileSync(leakedGreenPart, makeHollowCrownSprite([0, 255, 0]));
      writeFileSync(leakedMagentaPart, makeHollowCrownSprite([255, 0, 255]));
      writeFileSync(
        badPart,
        encodePng(256, 256, 2, () => [255, 255, 255]),
      );
      writeFileSync(goodCard, makeValidSkillCard(280, 210));

      const passSealed = spawnSync(
        process.execPath,
        [VALIDATOR_SCRIPT, goodPart, "--type", "part", "--chroma", "green", "--sealed"],
        { encoding: "utf8" },
      );
      expect(passSealed.status).toBe(0);
      expect(passSealed.stdout.trim()).toBe("PASS");
      expect(passSealed.stdout).not.toContain("secret-solar-halo");

      const passClassSealed = spawnSync(
        process.execPath,
        [VALIDATOR_SCRIPT, goodPart, "--type", "part", "--class", "noctharn", "--sealed"],
        { encoding: "utf8" },
      );
      expect(passClassSealed.status).toBe(0);
      expect(passClassSealed.stdout.trim()).toBe("PASS");

      const failChromaGreenSealed = spawnSync(
        process.execPath,
        [VALIDATOR_SCRIPT, leakedGreenPart, "--type", "part", "--class", "thalune", "--sealed"],
        { encoding: "utf8" },
      );
      expect(failChromaGreenSealed.status).toBe(1);
      expect(failChromaGreenSealed.stdout.trim()).toBe("FAIL (chroma-leak)");
      expect(failChromaGreenSealed.stdout).not.toContain("secret-leaked-green-ring");

      const failChromaMagentaSealed = spawnSync(
        process.execPath,
        [VALIDATOR_SCRIPT, leakedMagentaPart, "--type", "part", "--class", "noctharn", "--sealed"],
        { encoding: "utf8" },
      );
      expect(failChromaMagentaSealed.status).toBe(1);
      expect(failChromaMagentaSealed.stdout.trim()).toBe("FAIL (chroma-leak)");
      expect(failChromaMagentaSealed.stdout).not.toContain("secret-leaked-magenta-ring");

      // Omitted --chroma / --class on sprite fails closed (never guesses)
      const missingChromaSealed = spawnSync(
        process.execPath,
        [VALIDATOR_SCRIPT, goodPart, "--type", "part", "--sealed"],
        { encoding: "utf8" },
      );
      expect(missingChromaSealed.status).toBe(1);
      expect(missingChromaSealed.stdout.trim()).toBe("FAIL (validator-error)");
      expect(missingChromaSealed.stdout).not.toContain("secret-solar-halo");

      // Explicit --chroma auto is rejected
      const autoChromaSealed = spawnSync(
        process.execPath,
        [VALIDATOR_SCRIPT, goodPart, "--type", "part", "--chroma", "auto", "--sealed"],
        { encoding: "utf8" },
      );
      expect(autoChromaSealed.status).toBe(1);
      expect(autoChromaSealed.stdout.trim()).toBe("FAIL (validator-error)");

      const passCardSealed = spawnSync(process.execPath, [VALIDATOR_SCRIPT, goodCard, "--type", "card", "--sealed"], {
        encoding: "utf8",
      });
      expect(passCardSealed.status).toBe(0);
      expect(passCardSealed.stdout.trim()).toBe("PASS");
      expect(passCardSealed.stdout).not.toContain("secret-card-art");

      const failSealed = spawnSync(
        process.execPath,
        [VALIDATOR_SCRIPT, badPart, "--type", "part", "--chroma", "green", "--sealed"],
        { encoding: "utf8" },
      );
      expect(failSealed.status).toBe(1);
      expect(failSealed.stdout.trim()).toMatch(/^FAIL \([^)]+\)$/);
      expect(failSealed.stdout).toContain("alpha-channel");
      expect(failSealed.stdout).not.toContain("secret-broken-box");

      const jsonOut = execFileSync(
        process.execPath,
        [VALIDATOR_SCRIPT, goodPart, "--type", "part", "--chroma", "green", "--json"],
        { encoding: "utf8" },
      );
      const parsed = JSON.parse(jsonOut) as { passed: boolean; totalCount: number; passedCount: number };
      expect(parsed.passed).toBe(true);
      expect(parsed.totalCount).toBe(1);
      expect(parsed.passedCount).toBe(1);

      const dirReport = validateTargets([goodPart, badPart], { type: "part", chroma: "green" });
      expect(dirReport.passed).toBe(false);
      expect(dirReport.totalCount).toBe(2);
      expect(dirReport.passedCount).toBe(1);
      expect(dirReport.failedCount).toBe(1);

      const parsedArgs = parseArgs([
        "node",
        VALIDATOR_SCRIPT,
        goodPart,
        "--type",
        "part",
        "--class",
        "noctharn",
        "--chroma",
        "magenta",
        "--size",
        "256x256",
        "--max-kb",
        "500",
      ]);
      expect(parsedArgs.type).toBe("part");
      expect(parsedArgs.classId).toBe("noctharn");
      expect(parsedArgs.chroma).toBe("magenta");
      expect(parsedArgs.allowedSizes).toEqual([{ width: 256, height: 256 }]);
      expect(parsedArgs.maxBytes).toBe(500 * 1024);
    } finally {
      rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  test("validates merged 280x210 painterly fantasy skill-card reference assets in repo (--type card)", () => {
    const sampleCards = [
      path.join(REPO_ROOT, "apps/web/public/assets/skill-cards/emberoth/ember-circlet.png"),
      path.join(REPO_ROOT, "apps/web/public/assets/skill-cards/thalune/dew-drops.png"),
      path.join(REPO_ROOT, "apps/web/public/assets/skill-cards/emberoth/sunfire-halo.png"),
      path.join(REPO_ROOT, "apps/web/public/assets/skill-cards/thalune/ocean-mantle.png"),
    ];
    for (const cardPath of sampleCards) {
      expect(existsSync(cardPath)).toBe(true);
      const res = validatePngFile(cardPath, { type: "card" });
      expect(res.passed).toBe(true);
      expect(res.metrics.width).toBe(280);
      expect(res.metrics.height).toBe(210);
      expect(res.metrics.transparentHoles).toBe(0);
      expect(res.metrics.sizeKB).toBeLessThanOrEqual(200);
      expect(res.metrics.lumaStdDev).toBeGreaterThanOrEqual(16);
    }
  });
});

// Optional throwaway rehearsal verification against local cel-shaded assets outside the repo.
// Never copies throwaway files into git; activates whenever ANCESTRA_REHEARSAL_ASSET / ANCESTRA_REHEARSAL_DIR is set.
const rehearsalAsset = process.env.ANCESTRA_REHEARSAL_ASSET;
const rehearsalChroma = process.env.ANCESTRA_REHEARSAL_CHROMA;
const rehearsalClass = process.env.ANCESTRA_REHEARSAL_CLASS;
const rehearsalDir = process.env.ANCESTRA_REHEARSAL_DIR;

describe("throwaway cel-shaded rehearsal assets", () => {
  test.runIf(Boolean(rehearsalAsset && existsSync(rehearsalAsset)))(
    "passes real throwaway chroma-extracted rare part rehearsal PNG",
    () => {
      const result = validatePngFile(rehearsalAsset!, {
        type: "part",
        chroma: (rehearsalChroma as ChromaMode | undefined) ?? (rehearsalClass ? undefined : "magenta"),
        classId: rehearsalClass,
      });
      expect(result.passed).toBe(true);
      expect(result.metrics.width).toBe(256);
      expect(result.metrics.height).toBe(256);
      expect(result.metrics.hasAlpha).toBe(true);
      expect(result.metrics.borderTransparencyPct).toBeGreaterThanOrEqual(96);
      expect(result.metrics.opaqueFillPct).toBeGreaterThanOrEqual(6);
      expect(result.metrics.opaqueFillPct).toBeLessThanOrEqual(86);
      expect(result.metrics.chromaLeakPct).toBeLessThanOrEqual(0.25);
      expect(result.metrics.darkInkPixels).toBeGreaterThanOrEqual(48);
    },
  );

  test.runIf(Boolean(rehearsalDir && existsSync(rehearsalDir)))(
    "passes full throwaway cel-shaded reference directory (bodies, parts, and split gauntlets)",
    () => {
      const report = validateTargets([rehearsalDir!], { type: "sprite", chroma: "none" });
      expect(report.passed).toBe(true);
      expect(report.totalCount).toBeGreaterThan(0);
      expect(report.failedCount).toBe(0);
    },
  );
});
