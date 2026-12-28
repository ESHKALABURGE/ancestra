#!/usr/bin/env node
/**
 * Project Ancestra: Zero-Dependency Creature & Rare-Art PNG Validator (#525)
 *
 * Pure Node.js PNG signature, chunk CRC32, IHDR, zlib-inflate, scanline-unfilter,
 * and RGBA pixel scanner covering BOTH Season 1 rare asset pipelines:
 *   1. Cartoon Cel-Shaded creature sprites:
 *      - Class base bodies: 512x512 8-bit RGBA transparent PNG (<= 600 KB)
 *      - Modular body parts & split -left/-right gauntlets: 256x256 8-bit RGBA PNG (<= 600 KB)
 *      - Automated chroma-leak check catching unremoved #00FF00 green or #FF00FF magenta
 *        backgrounds (including enclosed hollow ring/halo/circlet interiors)
 *   2. Painterly full-bleed skill-card illustrations (--type card):
 *      - Exact 280x210 4:3 8-bit RGB/RGBA PNG (<= 200 KB), zero transparency holes,
 *        high visual variance
 *
 * Usage:
 *   node scripts/validate-creature-art.mjs <file-or-dir...> [options]
 *
 * Options:
 *   --type <sprite|body|part|card>   Validation profile (default: sprite -> 512x512 or 256x256)
 *   --kind <sprite|body|part|card>   Alias for --type
 *   --chroma <green|magenta|none>    Required explicit chroma-leak mode for sprites ("auto" disallowed)
 *   --class <class-id>               Class shorthand mapping deterministically to --chroma:
 *                                    emberoth|gravorn|thalune -> green; noctharn|zephyrn|briaroth -> magenta
 *   --size <WxH[,WxH...]>            Override exact allowed dimensions (e.g. --size 256x256)
 *   --max-kb <number>                Override max file size in KB (default: 600 sprite, 200 card)
 *   --json                           Emit machine-readable JSON diagnostics
 *   --sealed                         Zero-leak blind mode: prints ONLY "PASS" or "FAIL (<checks>)"
 *   -h, --help                       Show usage
 */

import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";

const PNG_SIGNATURE = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

/**
 * Canonical per-class studio chroma-key backdrop mapping (docs/design/rare-art-recipe.md §1.4).
 *   - Vivid green (#00FF00): Emberoth, Gravorn, Thalune
 *   - Vivid magenta (#FF00FF): Noctharn (protects #88E58F jade glow), Zephyrn (protects cyan-greens),
 *     Briaroth (protects foliage greens)
 */
export const CLASS_CHROMA_KEY = Object.freeze({
  emberoth: "green",
  gravorn: "green",
  thalune: "green",
  zephyrn: "magenta",
  noctharn: "magenta",
  briaroth: "magenta",
});

export const DEFAULT_THRESHOLDS = Object.freeze({
  spriteSizes: Object.freeze([
    Object.freeze({ width: 512, height: 512 }),
    Object.freeze({ width: 256, height: 256 }),
  ]),
  bodySize: Object.freeze({ width: 512, height: 512 }),
  partSize: Object.freeze({ width: 256, height: 256 }),
  cardSize: Object.freeze({ width: 280, height: 210 }),
  maxBytes: 600 * 1024,
  cardMaxBytes: 200 * 1024,
  borderWidthPx: 2,
  transparentAlphaMax: 15, // alpha < 16 is transparent
  minBorderTransparency: 0.96, // >= 96% of 2px perimeter transparent
  minOpaqueFill: 0.06, // >= 6% silhouette fill
  maxOpaqueFill: 0.86, // <= 86% silhouette fill
  chromaAlphaMin: 200, // opaque pixels checked for residual chroma key
  chromaPrimaryMin: 180, // strict studio chroma: green G >= 180 or magenta R,B >= 180
  chromaOtherMax: 70, // strict studio chroma: green R,B <= 70 or magenta G <= 70
  chromaDespillMin: 20, // 1-2px edge despill threshold adjacent to cleared chroma
  chromaDespillBalanceMax: 45, // magenta fringe |R - B| <= 45 (protects purples/pinks)
  maxChromaLeakRatio: 0.0025, // <= 0.25% of opaque pixels may match raw chroma key
  inkAlphaMin: 128,
  inkLuminanceMax: 100, // detects #1E172E dark-plum ink and dark cel outline pixels
  minDarkInkPixels: 48,
  minDarkInkRatio: 0.005, // >= 0.5% of opaque foreground pixels
  cardMinLumaStdDev: 16, // full-bleed painterly cards must be rich, non-blank artwork
});

const VALID_TYPES = new Set(["sprite", "body", "part", "card"]);
const VALID_CHROMA_MODES = new Set(["green", "magenta", "none"]);

/**
 * Strict vivid chroma-green studio backdrop rule (#00FF00).
 * Single source of truth shared by §4.4 extraction and `chroma-leak` validation.
 * Never collides with Thalune aqua/turquoise (#318FB5, #5FD3DF, #7ED8E4), Emberoth, or Gravorn.
 */
export function isChromaGreenPixel(r, g, b) {
  return (
    g >= DEFAULT_THRESHOLDS.chromaPrimaryMin &&
    r <= DEFAULT_THRESHOLDS.chromaOtherMax &&
    b <= DEFAULT_THRESHOLDS.chromaOtherMax
  );
}

/**
 * Strict vivid chroma-magenta studio backdrop rule (#FF00FF).
 * Single source of truth shared by §4.4 extraction and `chroma-leak` validation.
 * Never collides with Noctharn jade (#88E58F), Noctharn purples/lavenders
 * (#5D3E8F, #7D4CC4, #9E7BD6, #B95BEF, #C49BFF, #E9D9FF) or pinks, Zephyrn cyan-greens, or Briaroth greens.
 */
export function isChromaMagentaPixel(r, g, b) {
  return (
    r >= DEFAULT_THRESHOLDS.chromaPrimaryMin &&
    b >= DEFAULT_THRESHOLDS.chromaPrimaryMin &&
    g <= DEFAULT_THRESHOLDS.chromaOtherMax
  );
}

/**
 * Unified deterministic chroma-key pixel predicate shared by §4.4 extraction and `chroma-leak` checks.
 */
export function isChromaKeyPixel(r, g, b, chroma) {
  if (chroma === "green") return isChromaGreenPixel(r, g, b);
  if (chroma === "magenta") return isChromaMagentaPixel(r, g, b);
  if (chroma === "none") return false;
  throw new Error(
    `Invalid chroma mode "${chroma}" (expected explicit "green", "magenta", or "none"; "auto" is disallowed)`,
  );
}

/**
 * Resolves and strictly enforces the chroma-key validation mode.
 *   - For `card`: defaults to `"none"` (cards are full-bleed paintings without chroma backdrops).
 *   - For `sprite`, `body`, `part`: REQUIRES an explicit `chroma` ("green", "magenta", or "none")
 *     or `classId` (deterministically mapped via CLASS_CHROMA_KEY). Omitted values and `"auto"` fail closed.
 */
export function resolveChromaMode(type, chroma = null, classId = null) {
  const normClass =
    classId !== undefined && classId !== null && String(classId).trim() !== ""
      ? String(classId).trim().toLowerCase()
      : null;

  if (normClass !== null && !Object.prototype.hasOwnProperty.call(CLASS_CHROMA_KEY, normClass)) {
    throw new Error(
      `Unknown class "${classId}" (expected one of: ${Object.keys(CLASS_CHROMA_KEY).join(", ")})`,
    );
  }

  const normChroma =
    chroma !== undefined && chroma !== null && String(chroma).trim() !== ""
      ? String(chroma).trim().toLowerCase()
      : null;

  if (normChroma === "auto") {
    throw new Error(
      'Chroma mode "auto" is disallowed; pass explicit --chroma green|magenta|none or --class <class-id>',
    );
  }
  if (normChroma !== null && !VALID_CHROMA_MODES.has(normChroma)) {
    throw new Error(`Unknown chroma mode "${chroma}" (expected green, magenta, or none)`);
  }

  if (type === "card") {
    if (normChroma !== null && normChroma !== "none") {
      throw new Error(`Chroma mode "${normChroma}" does not apply to --type card (use none or omit --chroma)`);
    }
    return "none";
  }

  if (normChroma !== null) {
    if (normClass !== null && normChroma !== "none" && CLASS_CHROMA_KEY[normClass] !== normChroma) {
      throw new Error(
        `Chroma mode "${normChroma}" conflicts with class "${normClass}" (expected "${CLASS_CHROMA_KEY[normClass]}")`,
      );
    }
    return normChroma;
  }

  if (normClass !== null) {
    return CLASS_CHROMA_KEY[normClass];
  }

  throw new Error(
    'Missing required chroma mode for sprite validation: pass explicit --chroma green|magenta|none or --class <class-id> ("auto" guessing is disallowed)',
  );
}

/**
 * Deterministic §4.4 global chroma-key extraction + 1-2px anti-aliased edge despill & #1E172E ink cleanup.
 * Shares `isChromaKeyPixel` directly with `validatePngBuffer` so extraction and QA thresholds cannot drift.
 */
export function extractChromaKeyRgba(rgba, width, height, chroma) {
  if (chroma !== "green" && chroma !== "magenta") {
    throw new Error(`extractChromaKeyRgba requires explicit chroma "green" or "magenta", got "${chroma}"`);
  }
  const out = new Uint8Array(rgba);
  const totalPixels = width * height;
  const cleared = new Uint8Array(totalPixels);
  let clearedPixels = 0;

  // Step 1: Global chroma-key pass (clears outer canvas AND enclosed hollow ring/halo interiors).
  for (let p = 0; p < totalPixels; p++) {
    const idx = p * 4;
    if (out[idx + 3] > 0 && isChromaKeyPixel(out[idx], out[idx + 1], out[idx + 2], chroma)) {
      out[idx] = 0;
      out[idx + 1] = 0;
      out[idx + 2] = 0;
      out[idx + 3] = 0;
      cleared[p] = 1;
      clearedPixels++;
    }
  }

  // Step 2: 1-2px anti-aliased fringe despill & #1E172E ink cleanup strictly adjacent to cleared chroma.
  let despilledPixels = 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const p = y * width + x;
      if (cleared[p]) continue;
      const idx = p * 4;
      const a = out[idx + 3];
      if (a === 0) continue;

      let nearCleared = false;
      for (let dy = -2; dy <= 2 && !nearCleared; dy++) {
        const ny = y + dy;
        if (ny < 0 || ny >= height) continue;
        const rowOff = ny * width;
        for (let dx = -2; dx <= 2; dx++) {
          const nx = x + dx;
          if (nx < 0 || nx >= width) continue;
          if (cleared[rowOff + nx]) {
            nearCleared = true;
            break;
          }
        }
      }
      if (!nearCleared) continue;

      const r = out[idx];
      const g = out[idx + 1];
      const b = out[idx + 2];

      if (chroma === "green") {
        const maxRB = Math.max(r, b);
        const spill = g - maxRB;
        if (spill > DEFAULT_THRESHOLDS.chromaDespillMin) {
          despilledPixels++;
          if (maxRB <= 65 && spill >= 60) {
            // Anti-aliased blend between #00FF00 background and #1E172E dark-plum ink
            const alphaScale = Math.max(0, 1 - spill / 170);
            out[idx] = 30;
            out[idx + 1] = 23;
            out[idx + 2] = 46;
            out[idx + 3] = Math.round(a * alphaScale);
          } else {
            out[idx + 1] = maxRB;
            if (spill >= 80) {
              out[idx + 3] = Math.round(a * Math.max(0.15, 1 - spill / 220));
            }
          }
        }
      } else {
        const minRB = Math.min(r, b);
        const spill = minRB - g;
        if (
          spill > DEFAULT_THRESHOLDS.chromaDespillMin &&
          Math.abs(r - b) <= DEFAULT_THRESHOLDS.chromaDespillBalanceMax
        ) {
          despilledPixels++;
          if (g <= 65 && spill >= 60) {
            // Anti-aliased blend between #FF00FF background and #1E172E dark-plum ink
            const alphaScale = Math.max(0, 1 - spill / 170);
            out[idx] = 30;
            out[idx + 1] = 23;
            out[idx + 2] = 46;
            out[idx + 3] = Math.round(a * alphaScale);
          } else {
            out[idx] = Math.max(0, r - spill);
            out[idx + 2] = Math.max(0, b - spill);
            if (spill >= 80) {
              out[idx + 3] = Math.round(a * Math.max(0.15, 1 - spill / 220));
            }
          }
        }
      }
    }
  }

  return { rgba: out, clearedPixels, despilledPixels };
}

const CRC32_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

export function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC32_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function paethPredictor(a, b, c) {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  if (pa <= pb && pa <= pc) return a;
  if (pb <= pc) return b;
  return c;
}

/**
 * Parses a size specification like "256x256" or "512x512,256x256".
 */
export function parseSizeList(spec) {
  const parts = String(spec)
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  if (parts.length === 0) {
    throw new Error(`Invalid --size specification: "${spec}"`);
  }
  return parts.map((item) => {
    const m = /^(\d+)x(\d+)$/i.exec(item);
    if (!m) {
      throw new Error(`Invalid size "${item}" (expected WxH such as 256x256)`);
    }
    const width = Number.parseInt(m[1], 10);
    const height = Number.parseInt(m[2], 10);
    if (width <= 0 || height <= 0) {
      throw new Error(`Size dimensions must be positive: "${item}"`);
    }
    return { width, height };
  });
}

function defaultSizesForType(type) {
  if (type === "body") return [DEFAULT_THRESHOLDS.bodySize];
  if (type === "part") return [DEFAULT_THRESHOLDS.partSize];
  if (type === "card") return [DEFAULT_THRESHOLDS.cardSize];
  return [...DEFAULT_THRESHOLDS.spriteSizes];
}

function defaultMaxBytesForType(type) {
  return type === "card" ? DEFAULT_THRESHOLDS.cardMaxBytes : DEFAULT_THRESHOLDS.maxBytes;
}

/**
 * Decodes a non-interlaced 8-bit or 16-bit PNG buffer into normalized RGBA8 pixels.
 */
export function decodePngBuffer(input) {
  const buf = Buffer.isBuffer(input) ? input : Buffer.from(input);
  if (buf.length < 33 || !buf.subarray(0, 8).equals(PNG_SIGNATURE)) {
    throw new Error("Invalid PNG signature or truncated file");
  }

  let offset = 8;
  let width = 0;
  let height = 0;
  let bitDepth = 0;
  let colorType = 0;
  let compression = 0;
  let filterMethod = 0;
  let interlace = 0;
  let sawIhdr = false;
  let sawIend = false;
  let palette = null;
  let trns = null;
  const idatChunks = [];

  while (offset + 12 <= buf.length) {
    const length = buf.readUInt32BE(offset);
    const type = buf.subarray(offset + 4, offset + 8).toString("ascii");
    const dataStart = offset + 8;
    const dataEnd = dataStart + length;
    if (dataEnd + 4 > buf.length) {
      throw new Error(`Truncated PNG chunk "${type}"`);
    }

    const expectedCrc = buf.readUInt32BE(dataEnd);
    const actualCrc = crc32(buf.subarray(offset + 4, dataEnd));
    if (actualCrc !== expectedCrc) {
      throw new Error(`CRC32 mismatch in PNG chunk "${type}"`);
    }

    const chunk = buf.subarray(dataStart, dataEnd);
    if (!sawIhdr && type !== "IHDR") {
      throw new Error(`Expected IHDR as first PNG chunk, found "${type}"`);
    }

    if (type === "IHDR") {
      if (length !== 13) {
        throw new Error(`Invalid IHDR length ${length} (expected 13)`);
      }
      width = chunk.readUInt32BE(0);
      height = chunk.readUInt32BE(4);
      bitDepth = chunk[8];
      colorType = chunk[9];
      compression = chunk[10];
      filterMethod = chunk[11];
      interlace = chunk[12];
      sawIhdr = true;
    } else if (type === "PLTE") {
      palette = chunk;
    } else if (type === "tRNS") {
      trns = chunk;
    } else if (type === "IDAT") {
      idatChunks.push(chunk);
    } else if (type === "IEND") {
      sawIend = true;
      break;
    }

    offset = dataEnd + 4;
  }

  if (!sawIhdr || !sawIend || width <= 0 || height <= 0) {
    throw new Error("Missing IHDR/IEND or invalid dimensions");
  }
  if (compression !== 0 || filterMethod !== 0) {
    throw new Error(`Unsupported PNG compression=${compression} or filter=${filterMethod}`);
  }
  if (interlace !== 0) {
    throw new Error("Interlaced Adam7 PNGs are not supported; export non-interlaced PNG");
  }
  if (bitDepth !== 8 && bitDepth !== 16) {
    throw new Error(`Unsupported PNG bitDepth=${bitDepth} (expected 8 or 16)`);
  }
  if (colorType === 3 && bitDepth !== 8) {
    throw new Error(`Indexed PNG must be 8-bit, got bitDepth=${bitDepth}`);
  }
  if (idatChunks.length === 0) {
    throw new Error("Missing IDAT image payload");
  }

  const channelCounts = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 };
  const channels = channelCounts[colorType];
  if (!channels) {
    throw new Error(`Unsupported PNG colorType=${colorType}`);
  }
  if (colorType === 3 && (!palette || palette.length < 3 || palette.length % 3 !== 0)) {
    throw new Error("Indexed PNG missing valid PLTE palette chunk");
  }

  const bytesPerSample = bitDepth / 8;
  const bpp = channels * bytesPerSample;
  const stride = width * bpp;
  const expectedRawLen = height * (stride + 1);

  let raw;
  try {
    raw = zlib.inflateSync(Buffer.concat(idatChunks));
  } catch (err) {
    throw new Error(`Failed to inflate PNG IDAT stream: ${err.message}`);
  }

  if (raw.length < expectedRawLen) {
    throw new Error(`Decompressed PNG payload too short (${raw.length} < ${expectedRawLen})`);
  }

  const recon = Buffer.allocUnsafe(height * stride);
  for (let y = 0; y < height; y++) {
    const rowStart = y * (stride + 1);
    const filterType = raw[rowStart];
    const srcOff = rowStart + 1;
    const dstOff = y * stride;

    for (let i = 0; i < stride; i++) {
      const x = raw[srcOff + i];
      const a = i >= bpp ? recon[dstOff + i - bpp] : 0;
      const b = y > 0 ? recon[dstOff - stride + i] : 0;
      const c = y > 0 && i >= bpp ? recon[dstOff - stride + i - bpp] : 0;
      let val;
      if (filterType === 0) val = x;
      else if (filterType === 1) val = (x + a) & 0xff;
      else if (filterType === 2) val = (x + b) & 0xff;
      else if (filterType === 3) val = (x + ((a + b) >> 1)) & 0xff;
      else if (filterType === 4) val = (x + paethPredictor(a, b, c)) & 0xff;
      else throw new Error(`Invalid PNG scanline filter type ${filterType}`);
      recon[dstOff + i] = val;
    }
  }

  const rgba = new Uint8Array(width * height * 4);
  const totalPixels = width * height;

  if (colorType === 6) {
    for (let p = 0; p < totalPixels; p++) {
      const s = p * bpp;
      const d = p * 4;
      rgba[d] = recon[s];
      rgba[d + 1] = recon[s + bytesPerSample];
      rgba[d + 2] = recon[s + bytesPerSample * 2];
      rgba[d + 3] = recon[s + bytesPerSample * 3];
    }
  } else if (colorType === 2) {
    for (let p = 0; p < totalPixels; p++) {
      const s = p * bpp;
      const d = p * 4;
      rgba[d] = recon[s];
      rgba[d + 1] = recon[s + bytesPerSample];
      rgba[d + 2] = recon[s + bytesPerSample * 2];
      rgba[d + 3] = 255;
    }
  } else if (colorType === 4) {
    for (let p = 0; p < totalPixels; p++) {
      const s = p * bpp;
      const d = p * 4;
      const g = recon[s];
      rgba[d] = g;
      rgba[d + 1] = g;
      rgba[d + 2] = g;
      rgba[d + 3] = recon[s + bytesPerSample];
    }
  } else if (colorType === 0) {
    for (let p = 0; p < totalPixels; p++) {
      const g = recon[p * bpp];
      const d = p * 4;
      rgba[d] = g;
      rgba[d + 1] = g;
      rgba[d + 2] = g;
      rgba[d + 3] = 255;
    }
  } else if (colorType === 3) {
    const paletteEntries = palette.length / 3;
    for (let p = 0; p < totalPixels; p++) {
      const idx = recon[p];
      if (idx >= paletteEntries) {
        throw new Error(`Palette index ${idx} out of range (entries=${paletteEntries})`);
      }
      const d = p * 4;
      rgba[d] = palette[idx * 3];
      rgba[d + 1] = palette[idx * 3 + 1];
      rgba[d + 2] = palette[idx * 3 + 2];
      rgba[d + 3] = trns && idx < trns.length ? trns[idx] : 255;
    }
  }

  const hasAlpha = colorType === 6 || colorType === 4 || (colorType === 3 && Boolean(trns));
  return { width, height, bitDepth, colorType, hasAlpha, rgba };
}

/**
 * Validates a PNG buffer against Project Ancestra's creature sprite or skill-card contract.
 */
export function validatePngBuffer(input, options = {}) {
  const buf = Buffer.isBuffer(input) ? input : Buffer.from(input);
  const type = options.type ?? options.kind ?? "sprite";
  if (!VALID_TYPES.has(type)) {
    throw new Error(`Unknown validation type "${type}" (expected sprite, body, part, or card)`);
  }
  const chroma = resolveChromaMode(type, options.chroma ?? null, options.classId ?? null);

  const label = options.label ?? "<buffer>";
  const allowedSizes = options.allowedSizes ?? defaultSizesForType(type);
  const maxBytes = options.maxBytes ?? defaultMaxBytesForType(type);
  const bytes = buf.length;
  const sizeKB = Number((bytes / 1024).toFixed(2));
  const checks = [];

  const fileSizePassed = bytes > 0 && bytes <= maxBytes;
  checks.push({
    id: "file-size",
    passed: fileSizePassed,
    detail: fileSizePassed
      ? `${sizeKB} KB <= ${(maxBytes / 1024).toFixed(0)} KB`
      : `${sizeKB} KB exceeds ${(maxBytes / 1024).toFixed(0)} KB cap (or empty file)`,
  });

  let decoded;
  try {
    decoded = decodePngBuffer(buf);
    checks.push({
      id: "png-valid",
      passed: true,
      detail: `Valid ${decoded.bitDepth}-bit PNG (colorType=${decoded.colorType})`,
    });
  } catch (err) {
    checks.push({
      id: "png-valid",
      passed: false,
      detail: err.message,
    });
    const failedChecks = checks.filter((c) => !c.passed).map((c) => c.id);
    return {
      label,
      type,
      kind: type,
      chroma,
      passed: false,
      failedChecks,
      checks,
      metrics: {
        bytes,
        sizeKB,
        width: null,
        height: null,
        colorType: null,
        hasAlpha: null,
        borderTransparencyPct: null,
        opaqueFillPct: null,
        transparentHoles: null,
        chromaLeakPixels: null,
        chromaLeakPct: null,
        darkInkPixels: null,
        darkInkPct: null,
        lumaStdDev: null,
      },
    };
  }

  const { width, height, colorType, hasAlpha, rgba } = decoded;
  const dimsPassed = allowedSizes.some((s) => s.width === width && s.height === height);
  const allowedText = allowedSizes.map((s) => `${s.width}x${s.height}`).join(" or ");
  checks.push({
    id: "dimensions",
    passed: dimsPassed,
    detail: dimsPassed
      ? `${width}x${height} matches allowed (${allowedText})`
      : `${width}x${height} does not match allowed (${allowedText})`,
  });

  const totalPixels = width * height;
  const bw = DEFAULT_THRESHOLDS.borderWidthPx;
  let borderTotal = 0;
  let borderTransparent = 0;
  let opaqueFillCount = 0;
  let transparentHoles = 0;
  let chromaOpaqueCount = 0;
  let chromaLeakPixels = 0;
  let inkForegroundCount = 0;
  let darkInkPixels = 0;
  let lumaSum = 0;
  let lumaSqSum = 0;

  for (let y = 0; y < height; y++) {
    const isBorderY = y < bw || y >= height - bw;
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      const r = rgba[idx];
      const g = rgba[idx + 1];
      const b = rgba[idx + 2];
      const a = rgba[idx + 3];

      if (isBorderY || x < bw || x >= width - bw) {
        borderTotal++;
        if (a <= DEFAULT_THRESHOLDS.transparentAlphaMax) {
          borderTransparent++;
        }
      }

      if (a > DEFAULT_THRESHOLDS.transparentAlphaMax) {
        opaqueFillCount++;
      }
      if (a < 255) {
        transparentHoles++;
      }

      if (a >= DEFAULT_THRESHOLDS.chromaAlphaMin) {
        chromaOpaqueCount++;
        if (chroma !== "none" && isChromaKeyPixel(r, g, b, chroma)) {
          chromaLeakPixels++;
        }
      }

      const luma = 0.299 * r + 0.587 * g + 0.114 * b;
      lumaSum += luma;
      lumaSqSum += luma * luma;

      if (a >= DEFAULT_THRESHOLDS.inkAlphaMin) {
        inkForegroundCount++;
        if (luma <= DEFAULT_THRESHOLDS.inkLuminanceMax) {
          darkInkPixels++;
        }
      }
    }
  }

  const borderTransparency = borderTotal > 0 ? borderTransparent / borderTotal : 0;
  const opaqueFill = totalPixels > 0 ? opaqueFillCount / totalPixels : 0;
  const chromaLeakRatio = chromaOpaqueCount > 0 ? chromaLeakPixels / chromaOpaqueCount : 0;
  const darkInkRatio = inkForegroundCount > 0 ? darkInkPixels / inkForegroundCount : 0;
  const lumaMean = totalPixels > 0 ? lumaSum / totalPixels : 0;
  const lumaVariance = totalPixels > 0 ? Math.max(0, lumaSqSum / totalPixels - lumaMean * lumaMean) : 0;
  const lumaStdDev = Math.sqrt(lumaVariance);

  if (type === "card") {
    const noTransparencyHoles = (colorType === 2 || colorType === 6) && transparentHoles === 0;
    checks.push({
      id: "card-opacity",
      passed: noTransparencyHoles,
      detail: noTransparencyHoles
        ? `Full-bleed opaque card art (0 transparency holes, colorType=${colorType})`
        : `Card art must be full-bleed 8-bit RGB/RGBA with 0 transparency holes (found ${transparentHoles} non-opaque pixel(s), colorType=${colorType})`,
    });

    const varianceOk = lumaStdDev >= DEFAULT_THRESHOLDS.cardMinLumaStdDev;
    checks.push({
      id: "card-variance",
      passed: varianceOk,
      detail: varianceOk
        ? `High visual variance (luminance stddev ${lumaStdDev.toFixed(2)} >= ${DEFAULT_THRESHOLDS.cardMinLumaStdDev})`
        : `Blank or low-variance card frame (luminance stddev ${lumaStdDev.toFixed(2)} < ${DEFAULT_THRESHOLDS.cardMinLumaStdDev})`,
    });
  } else {
    checks.push({
      id: "alpha-channel",
      passed: hasAlpha,
      detail: hasAlpha
        ? `RGBA alpha channel present (colorType=${colorType})`
        : `Missing alpha channel (colorType=${colorType}; opaque RGB PNGs with solid boxes are rejected)`,
    });

    const borderPassed = hasAlpha && borderTransparency >= DEFAULT_THRESHOLDS.minBorderTransparency;
    checks.push({
      id: "border-transparency",
      passed: borderPassed,
      detail: borderPassed
        ? `2px perimeter ${(borderTransparency * 100).toFixed(2)}% transparent (>= ${(DEFAULT_THRESHOLDS.minBorderTransparency * 100).toFixed(0)}%)`
        : `2px perimeter only ${(borderTransparency * 100).toFixed(2)}% transparent (requires >= ${(DEFAULT_THRESHOLDS.minBorderTransparency * 100).toFixed(0)}%; unremoved background or edge clipping)`,
    });

    const fillPassed =
      opaqueFill >= DEFAULT_THRESHOLDS.minOpaqueFill && opaqueFill <= DEFAULT_THRESHOLDS.maxOpaqueFill;
    checks.push({
      id: "silhouette-fill",
      passed: fillPassed,
      detail: fillPassed
        ? `Opaque silhouette fill ${(opaqueFill * 100).toFixed(2)}% within 6%..86%`
        : `Opaque silhouette fill ${(opaqueFill * 100).toFixed(2)}% outside 6%..86% (blank canvas or solid block)`,
    });

    if (chroma !== "none") {
      const chromaPassed = chromaLeakRatio <= DEFAULT_THRESHOLDS.maxChromaLeakRatio;
      checks.push({
        id: "chroma-leak",
        passed: chromaPassed,
        detail: chromaPassed
          ? `Zero raw chroma-key leak (${chromaLeakPixels} px, ${(chromaLeakRatio * 100).toFixed(2)}% <= ${(DEFAULT_THRESHOLDS.maxChromaLeakRatio * 100).toFixed(2)}%, mode=${chroma})`
          : `Residual raw chroma-key pixels detected (${chromaLeakPixels} px, ${(chromaLeakRatio * 100).toFixed(2)}% > ${(DEFAULT_THRESHOLDS.maxChromaLeakRatio * 100).toFixed(2)}%, mode=${chroma}; enclosed ring/halo interior or background not keyed cleanly)`,
      });
    }

    const darkInkPassed =
      darkInkPixels >= DEFAULT_THRESHOLDS.minDarkInkPixels &&
      darkInkRatio >= DEFAULT_THRESHOLDS.minDarkInkRatio;
    checks.push({
      id: "dark-ink",
      passed: darkInkPassed,
      detail: darkInkPassed
        ? `Bold dark-ink outlines detected (${darkInkPixels} px, ${(darkInkRatio * 100).toFixed(2)}% of foreground)`
        : `Insufficient dark-ink cel outlines (${darkInkPixels} px, ${(darkInkRatio * 100).toFixed(2)}%; need >= ${DEFAULT_THRESHOLDS.minDarkInkPixels} px and >= ${(DEFAULT_THRESHOLDS.minDarkInkRatio * 100).toFixed(1)}%)`,
    });
  }

  const failedChecks = checks.filter((c) => !c.passed).map((c) => c.id);
  return {
    label,
    type,
    kind: type,
    chroma,
    passed: failedChecks.length === 0,
    failedChecks,
    checks,
    metrics: {
      bytes,
      sizeKB,
      width,
      height,
      colorType,
      hasAlpha,
      borderTransparencyPct: Number((borderTransparency * 100).toFixed(2)),
      opaqueFillPct: Number((opaqueFill * 100).toFixed(2)),
      transparentHoles,
      chromaLeakPixels,
      chromaLeakPct: Number((chromaLeakRatio * 100).toFixed(2)),
      darkInkPixels,
      darkInkPct: Number((darkInkRatio * 100).toFixed(2)),
      lumaStdDev: Number(lumaStdDev.toFixed(2)),
    },
  };
}

/**
 * Reads and validates a single PNG file on disk.
 */
export function validatePngFile(filePath, options = {}) {
  const absPath = path.resolve(filePath);
  const buf = fs.readFileSync(absPath);
  return validatePngBuffer(buf, {
    ...options,
    label: options.label ?? filePath,
  });
}

function collectPngFiles(targetPath, out = []) {
  const stat = fs.statSync(targetPath);
  if (stat.isFile()) {
    out.push(targetPath);
    return out;
  }
  if (stat.isDirectory()) {
    const entries = fs.readdirSync(targetPath, { withFileTypes: true }).sort((a, b) =>
      a.name.localeCompare(b.name),
    );
    for (const entry of entries) {
      const child = path.join(targetPath, entry.name);
      if (entry.isDirectory()) {
        collectPngFiles(child, out);
      } else if (entry.isFile() && entry.name.toLowerCase().endsWith(".png")) {
        out.push(child);
      }
    }
  }
  return out;
}

/**
 * Validates one or more file/directory targets and returns an aggregate report.
 */
export function validateTargets(targets, options = {}) {
  const files = [];
  for (const target of targets) {
    if (!fs.existsSync(target)) {
      throw new Error(`Target path not found: ${target}`);
    }
    collectPngFiles(target, files);
  }
  if (files.length === 0) {
    throw new Error("No PNG files found in target path(s)");
  }

  const results = files.map((f) => validatePngFile(f, options));
  const failed = results.filter((r) => !r.passed);
  return {
    passed: failed.length === 0,
    totalCount: results.length,
    passedCount: results.length - failed.length,
    failedCount: failed.length,
    results,
  };
}

export function parseArgs(argv) {
  const args = {
    targets: [],
    type: "sprite",
    kind: "sprite",
    chroma: null,
    classId: null,
    allowedSizes: null,
    maxBytes: null,
    json: false,
    sealed: false,
    help: false,
  };

  for (let i = 2; i < argv.length; i++) {
    const token = argv[i];
    if (token === "-h" || token === "--help") {
      args.help = true;
    } else if (token === "--json") {
      args.json = true;
    } else if (token === "--sealed") {
      args.sealed = true;
    } else if ((token === "--type" || token === "--kind") && argv[i + 1]) {
      const val = argv[++i].trim().toLowerCase();
      if (!VALID_TYPES.has(val)) {
        throw new Error(`Invalid ${token} "${val}" (expected sprite, body, part, or card)`);
      }
      args.type = val;
      args.kind = val;
    } else if (token === "--chroma" && argv[i + 1]) {
      const val = argv[++i].trim().toLowerCase();
      if (val === "auto") {
        throw new Error(
          'Invalid --chroma "auto": automatic guessing is disallowed; pass explicit --chroma green|magenta|none or --class <class-id>',
        );
      }
      if (!VALID_CHROMA_MODES.has(val)) {
        throw new Error(`Invalid --chroma "${val}" (expected green, magenta, or none)`);
      }
      args.chroma = val;
    } else if (token === "--class" && argv[i + 1]) {
      const val = argv[++i].trim().toLowerCase();
      if (!Object.prototype.hasOwnProperty.call(CLASS_CHROMA_KEY, val)) {
        throw new Error(
          `Invalid --class "${val}" (expected one of: ${Object.keys(CLASS_CHROMA_KEY).join(", ")})`,
        );
      }
      args.classId = val;
    } else if (token === "--size" && argv[i + 1]) {
      args.allowedSizes = parseSizeList(argv[++i]);
    } else if (token === "--max-kb" && argv[i + 1]) {
      const kb = Number(argv[++i]);
      if (!Number.isFinite(kb) || kb <= 0) {
        throw new Error(`Invalid --max-kb value (expected positive number)`);
      }
      args.maxBytes = Math.round(kb * 1024);
    } else if (token.startsWith("-")) {
      throw new Error(`Unknown option: ${token}`);
    } else {
      args.targets.push(token);
    }
  }

  return args;
}

function formatSealedOutput(report) {
  if (report.passed) return "PASS";
  const checks = [...new Set(report.results.flatMap((r) => r.failedChecks))];
  return `FAIL (${checks.join(", ")})`;
}

function printUsage() {
  console.log(
    [
      "Usage: node scripts/validate-creature-art.mjs <file-or-dir...> [options]",
      "",
      "Options:",
      "  --type <sprite|body|part|card>   Profile (sprite: 512x512/256x256, card: 280x210)",
      "  --kind <sprite|body|part|card>   Alias for --type",
      "  --chroma <green|magenta|none>    Required explicit chroma mode for sprites (no auto)",
      "  --class <class-id>               Class shorthand (emberoth/gravorn/thalune=green; noctharn/zephyrn/briaroth=magenta)",
      "  --size <WxH[,WxH...]>            Override allowed dimensions (e.g. 256x256)",
      "  --max-kb <number>                Override max PNG size in KB (default: 600 sprite, 200 card)",
      "  --json                           Emit JSON diagnostics",
      "  --sealed                         Blind zero-leak output: PASS or FAIL (<checks>)",
      "  -h, --help                       Show this help",
    ].join("\n"),
  );
}

const isMain =
  process.argv[1] &&
  fs.realpathSync(fileURLToPath(import.meta.url)) === fs.realpathSync(path.resolve(process.argv[1]));

if (isMain) {
  try {
    const args = parseArgs(process.argv);
    if (args.help) {
      printUsage();
      process.exit(0);
    }
    if (args.targets.length === 0) {
      if (args.sealed) {
        console.log("FAIL (missing-target)");
      } else {
        console.error("FAIL: provide at least one PNG file or directory path.");
        printUsage();
      }
      process.exit(1);
    }

    const resolvedChroma = resolveChromaMode(args.type, args.chroma, args.classId);

    const report = validateTargets(args.targets, {
      type: args.type,
      chroma: resolvedChroma,
      classId: args.classId ?? undefined,
      allowedSizes: args.allowedSizes ?? undefined,
      maxBytes: args.maxBytes ?? undefined,
    });

    if (args.sealed) {
      console.log(formatSealedOutput(report));
    } else if (args.json) {
      console.log(JSON.stringify(report, null, 2));
    } else {
      for (const r of report.results) {
        if (r.passed) {
          const m = r.metrics;
          const summary =
            r.type === "card"
              ? `${m.width}x${m.height}, ${m.sizeKB}KB, holes=${m.transparentHoles}, stddev=${m.lumaStdDev}`
              : `${m.width}x${m.height}, ${m.sizeKB}KB, border=${m.borderTransparencyPct}%, fill=${m.opaqueFillPct}%, chroma-leak=${m.chromaLeakPct}%, ink=${m.darkInkPct}%`;
          console.log(`PASS ${r.label} (${summary})`);
        } else {
          console.log(`FAIL (${r.failedChecks.join(", ")}) ${r.label}`);
          for (const c of r.checks.filter((x) => !x.passed)) {
            console.log(`  - ${c.id}: ${c.detail}`);
          }
        }
      }
      console.log(
        `${report.passed ? "PASS" : "FAIL"}: ${report.passedCount}/${report.totalCount} PNG file(s) validated.`,
      );
    }

    process.exit(report.passed ? 0 : 1);
  } catch (err) {
    if (process.argv.includes("--sealed")) {
      console.log("FAIL (validator-error)");
    } else {
      console.error(`FAIL (validator-error): ${err.message}`);
    }
    process.exit(1);
  }
}
