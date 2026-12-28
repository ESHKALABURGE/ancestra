import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import zlib from "node:zlib";
import { describe, expect, test } from "vitest";
import {
  crc32,
  decodePngBuffer,
  parseArgs,
  parseSizeList,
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

describe("validate-creature-art PNG decoder and checks", () => {
  test("passes a valid 256x256 transparent Cartoon Cel-Shaded part sprite", () => {
    const buf = makeValidCelSprite(256, 1);
    const result = validatePngBuffer(buf, { type: "part", label: "synthetic-part.png" });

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
    const result = validatePngBuffer(cleanCrown, { type: "part", chroma: "auto", label: "clean-hollow-crown.png" });

    expect(result.passed).toBe(true);
    expect(result.failedChecks).toEqual([]);
    expect(result.metrics.borderTransparencyPct).toBe(100);
    expect(result.metrics.chromaLeakPixels).toBe(0);
    expect(result.metrics.chromaLeakPct).toBe(0);
  });

  test("fails a hollow crown with leaked chroma-green (#00FF00) interior", () => {
    const leakedGreenCrown = makeHollowCrownSprite([0, 255, 0]);
    const autoRes = validatePngBuffer(leakedGreenCrown, { type: "part", chroma: "auto" });
    expect(autoRes.passed).toBe(false);
    expect(autoRes.failedChecks).toEqual(["chroma-leak"]);
    expect(autoRes.metrics.chromaLeakPixels).toBeGreaterThan(1000);
    expect(autoRes.metrics.chromaLeakPct).toBeGreaterThan(0.25);

    const greenRes = validatePngBuffer(leakedGreenCrown, { type: "part", chroma: "green" });
    expect(greenRes.passed).toBe(false);
    expect(greenRes.failedChecks).toEqual(["chroma-leak"]);

    // Magenta-only mode ignores green pixels (used for Briaroth foliage sprites)
    const magentaOnlyRes = validatePngBuffer(leakedGreenCrown, { type: "part", chroma: "magenta" });
    expect(magentaOnlyRes.passed).toBe(true);
  });

  test("fails a hollow crown with leaked chroma-magenta (#FF00FF) interior", () => {
    const leakedMagentaCrown = makeHollowCrownSprite([255, 0, 255]);
    const autoRes = validatePngBuffer(leakedMagentaCrown, { type: "part", chroma: "auto" });
    expect(autoRes.passed).toBe(false);
    expect(autoRes.failedChecks).toEqual(["chroma-leak"]);
    expect(autoRes.metrics.chromaLeakPct).toBeGreaterThan(0.25);

    const magentaRes = validatePngBuffer(leakedMagentaCrown, { type: "part", chroma: "magenta" });
    expect(magentaRes.passed).toBe(false);
    expect(magentaRes.failedChecks).toEqual(["chroma-leak"]);

    const greenOnlyRes = validatePngBuffer(leakedMagentaCrown, { type: "part", chroma: "green" });
    expect(greenOnlyRes.passed).toBe(true);
  });

  test("passes a valid 512x512 transparent Cartoon Cel-Shaded body sprite", () => {
    const buf = makeValidCelSprite(512, 2);
    const result = validatePngBuffer(buf, { type: "body", label: "synthetic-body.png" });

    expect(result.passed).toBe(true);
    expect(result.metrics.width).toBe(512);
    expect(result.metrics.height).toBe(512);

    // Also passes in default "sprite" mode accepting both 512x512 and 256x256
    const autoResult = validatePngBuffer(buf, { label: "synthetic-body.png" });
    expect(autoResult.passed).toBe(true);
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
    const result = validatePngBuffer(buf, { type: "part" });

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
    const result = validatePngBuffer(buf, { type: "part" });

    expect(result.passed).toBe(false);
    expect(result.failedChecks).toContain("border-transparency");
    expect(result.failedChecks).toContain("silhouette-fill");
    expect(result.metrics.borderTransparencyPct).toBe(0);
  });

  test("fails a blank fully-transparent PNG", () => {
    const buf = encodePng(256, 256, 6, () => [0, 0, 0, 0]);
    const result = validatePngBuffer(buf, { type: "part" });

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
    const result = validatePngBuffer(buf, { type: "part" });

    expect(result.passed).toBe(false);
    expect(result.failedChecks).toContain("silhouette-fill");
    expect(result.metrics.opaqueFillPct).toBeGreaterThan(86);
  });

  test("fails wrong dimensions (e.g. 96x96 legacy sprite or 128x128)", () => {
    const buf = makeValidCelSprite(96);
    const result = validatePngBuffer(buf, { type: "part" });

    expect(result.passed).toBe(false);
    expect(result.failedChecks).toEqual(["dimensions"]);

    // Configurable allowedSizes override accepts custom size cleanly
    const customOk = validatePngBuffer(buf, {
      type: "sprite",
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
    const result = validatePngBuffer(buf, { type: "part" });

    expect(result.passed).toBe(false);
    expect(result.failedChecks).toEqual(["dark-ink"]);
    expect(result.metrics.darkInkPixels).toBe(0);
  });

  test("fails corrupted or non-PNG buffers cleanly", () => {
    const fakeJpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46]);
    const result = validatePngBuffer(fakeJpeg, { type: "part" });

    expect(result.passed).toBe(false);
    expect(result.failedChecks).toContain("png-valid");
    expect(() => decodePngBuffer(fakeJpeg)).toThrow(/Invalid PNG signature/i);
  });

  test("fails PNG files exceeding the file-size cap (600 KB sprite / 200 KB card)", () => {
    const spriteBuf = makeValidCelSprite(256);
    const spriteRes = validatePngBuffer(spriteBuf, { type: "part", maxBytes: 128 });
    expect(spriteRes.passed).toBe(false);
    expect(spriteRes.failedChecks).toEqual(["file-size"]);

    const cardBuf = makeValidSkillCard(280, 210);
    const cardRes = validatePngBuffer(cardBuf, { type: "card", maxBytes: 128 });
    expect(cardRes.passed).toBe(false);
    expect(cardRes.failedChecks).toEqual(["file-size"]);
  });

  test("CLI supports --type part/card, --chroma, directory scan, --json diagnostics, and zero-leak --sealed mode", () => {
    const tmpDir = mkdtempSync(path.join(os.tmpdir(), "ancestra-art-validator-"));
    try {
      const goodPart = path.join(tmpDir, "secret-solar-halo.png");
      const leakedChromaPart = path.join(tmpDir, "secret-leaked-ring.png");
      const badPart = path.join(tmpDir, "secret-broken-box.png");
      const goodCard = path.join(tmpDir, "secret-card-art.png");
      writeFileSync(goodPart, makeHollowCrownSprite(null));
      writeFileSync(leakedChromaPart, makeHollowCrownSprite([0, 255, 0]));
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

      const failChromaSealed = spawnSync(
        process.execPath,
        [VALIDATOR_SCRIPT, leakedChromaPart, "--type", "part", "--sealed"],
        { encoding: "utf8" },
      );
      expect(failChromaSealed.status).toBe(1);
      expect(failChromaSealed.stdout.trim()).toBe("FAIL (chroma-leak)");
      expect(failChromaSealed.stdout).not.toContain("secret-leaked-ring");

      const passCardSealed = spawnSync(process.execPath, [VALIDATOR_SCRIPT, goodCard, "--type", "card", "--sealed"], {
        encoding: "utf8",
      });
      expect(passCardSealed.status).toBe(0);
      expect(passCardSealed.stdout.trim()).toBe("PASS");
      expect(passCardSealed.stdout).not.toContain("secret-card-art");

      const failSealed = spawnSync(process.execPath, [VALIDATOR_SCRIPT, badPart, "--type", "part", "--sealed"], {
        encoding: "utf8",
      });
      expect(failSealed.status).toBe(1);
      expect(failSealed.stdout.trim()).toMatch(/^FAIL \([^)]+\)$/);
      expect(failSealed.stdout).toContain("alpha-channel");
      expect(failSealed.stdout).not.toContain("secret-broken-box");

      const jsonOut = execFileSync(process.execPath, [VALIDATOR_SCRIPT, goodPart, "--type", "part", "--json"], {
        encoding: "utf8",
      });
      const parsed = JSON.parse(jsonOut) as { passed: boolean; totalCount: number; passedCount: number };
      expect(parsed.passed).toBe(true);
      expect(parsed.totalCount).toBe(1);
      expect(parsed.passedCount).toBe(1);

      const dirReport = validateTargets([goodPart, badPart], { type: "part" });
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
        "--chroma",
        "magenta",
        "--size",
        "256x256",
        "--max-kb",
        "500",
      ]);
      expect(parsedArgs.type).toBe("part");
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
const rehearsalDir = process.env.ANCESTRA_REHEARSAL_DIR;

describe("throwaway cel-shaded rehearsal assets", () => {
  test.runIf(Boolean(rehearsalAsset && existsSync(rehearsalAsset)))(
    "passes real throwaway chroma-extracted rare part rehearsal PNG",
    () => {
      const result = validatePngFile(rehearsalAsset!, { type: "part", chroma: "auto" });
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
