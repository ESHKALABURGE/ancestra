import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import zlib from "node:zlib";
import { beforeAll, describe, expect, test } from "vitest";
import { BODY_FIT, fitPart, type Piece } from "./creatureFit";
import {
  CREATURE_CLASS_IDS,
  BODY_EYES,
  CREATURE_PART_SLOTS,
  ROOT_CLASS_IDS,
  type CreaturePartSlot,
  type RootClassId,
} from "./creatureRegistry";

const THIS_DIR = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(THIS_DIR, "../../../..");
const CONTENT_CLASSES_DIR = path.join(REPO_ROOT, "content/classes");
const CREATURES_ASSETS_DIR = path.join(REPO_ROOT, "apps/web/public/assets/creatures");

const PNG_SIGNATURE = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
const EXPECTED_PART_SIZE = 256;
const MAX_ASSET_BYTES = 5 * 1024 * 1024;
const BORDER_PX = 2;
const TRANSPARENT_ALPHA_MAX = 15; // alpha < 16 is transparent
const MIN_BORDER_TRANSPARENT_RATIO = 0.96;
const MIN_OPAQUE_FILL_RATIO = 0.04;
const MAX_OPAQUE_FILL_RATIO = 0.88;
const MOUNT_OPAQUE_ALPHA_MIN = 64;
const WHITE_PATCH_ALPHA_MIN = 128;
const ALL_SLOTS_WHITE_RGB_MIN = 248;
const ALL_SLOTS_MAX_WHITE_PATCH_PX = 449; // fail at >= 450 connected pure-white pixels
const HOLLOW_SLOT_WHITE_RGB_MIN = 250;
const HOLLOW_SLOT_MAX_WHITE_PATCH_PX = 249; // fail at >= 250 connected pure-white pixels on hollow crowns/mantles

interface DecodedPng {
  width: number;
  height: number;
  bitDepth: number;
  colorType: number;
  compression: number;
  filter: number;
  interlace: number;
  rgba: Uint8Array;
}

interface PartMetrics {
  borderTransparentRatio: number;
  maxCornerAlpha: number;
  opaqueRatio: number;
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  maxWhitePatch248: number;
  maxWhitePatch250: number;
}

interface SkillRecord {
  id: string;
  classId: RootClassId;
  part: CreaturePartSlot;
}

interface ExpectedPartAsset {
  classId: RootClassId;
  slot: CreaturePartSlot;
  skillId: string;
  variant: "primary" | "armLeft" | "armRight";
  relativePath: string;
  absolutePath: string;
}

function paethPredictor(a: number, b: number, c: number): number {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  if (pa <= pb && pa <= pc) return a;
  if (pb <= pc) return b;
  return c;
}

/** Zero-dependency PNG decoder supporting standard 8-bit RGBA (colorType 6) images. */
function decodePng(buf: Buffer): DecodedPng {
  if (buf.length < 33 || !buf.subarray(0, 8).equals(PNG_SIGNATURE)) {
    throw new Error("Invalid PNG signature");
  }

  let offset = 8;
  let width = 0;
  let height = 0;
  let bitDepth = 0;
  let colorType = 0;
  let compression = 0;
  let filter = 0;
  let interlace = 0;
  let sawIhdr = false;
  let sawIend = false;
  const idatChunks: Buffer[] = [];

  while (offset + 8 <= buf.length) {
    const length = buf.readUInt32BE(offset);
    const type = buf.subarray(offset + 4, offset + 8).toString("ascii");
    const dataStart = offset + 8;
    const dataEnd = dataStart + length;
    if (dataEnd + 4 > buf.length) {
      throw new Error(`Truncated PNG chunk '${type}'`);
    }
    const data = buf.subarray(dataStart, dataEnd);

    if (type === "IHDR") {
      if (length !== 13) throw new Error(`Invalid IHDR chunk length ${length}`);
      width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
      bitDepth = data[8];
      colorType = data[9];
      compression = data[10];
      filter = data[11];
      interlace = data[12];
      sawIhdr = true;
    } else if (type === "IDAT") {
      idatChunks.push(data);
    } else if (type === "IEND") {
      sawIend = true;
      break;
    }
    offset = dataEnd + 4;
  }

  if (!sawIhdr || !sawIend) {
    throw new Error("Missing required IHDR or IEND chunk");
  }
  if (width === 0 || height === 0) {
    throw new Error(`Invalid PNG dimensions ${width}x${height}`);
  }
  if (bitDepth !== 8 || colorType !== 6 || compression !== 0 || filter !== 0 || interlace !== 0) {
    return {
      width,
      height,
      bitDepth,
      colorType,
      compression,
      filter,
      interlace,
      rgba: new Uint8Array(0),
    };
  }

  const inflated = zlib.inflateSync(Buffer.concat(idatChunks));
  const bpp = 4;
  const stride = width * bpp;
  const expectedBytes = height * (stride + 1);
  if (inflated.length !== expectedBytes) {
    throw new Error(`Unexpected PNG pixel payload size (${inflated.length} != ${expectedBytes})`);
  }

  const rgba = new Uint8Array(width * height * bpp);
  for (let y = 0; y < height; y++) {
    const filterType = inflated[y * (stride + 1)];
    const rowIn = y * (stride + 1) + 1;
    const rowOut = y * stride;
    for (let x = 0; x < stride; x++) {
      const raw = inflated[rowIn + x];
      const a = x >= bpp ? rgba[rowOut + x - bpp] : 0;
      const b = y > 0 ? rgba[rowOut - stride + x] : 0;
      const c = x >= bpp && y > 0 ? rgba[rowOut - stride + x - bpp] : 0;
      let val: number;
      if (filterType === 0) val = raw;
      else if (filterType === 1) val = (raw + a) & 0xff;
      else if (filterType === 2) val = (raw + b) & 0xff;
      else if (filterType === 3) val = (raw + ((a + b) >> 1)) & 0xff;
      else if (filterType === 4) val = (raw + paethPredictor(a, b, c)) & 0xff;
      else throw new Error(`Unsupported PNG filter type ${filterType}`);
      rgba[rowOut + x] = val;
    }
  }

  return { width, height, bitDepth, colorType, compression, filter, interlace, rgba };
}

function largestWhiteComponent(rgba: Uint8Array, width: number, height: number, minRgb: number): number {
  const total = width * height;
  const visited = new Uint8Array(total);
  const queue = new Int32Array(total);
  let largest = 0;

  for (let i = 0; i < total; i++) {
    if (visited[i]) continue;
    const p = i * 4;
    if (
      rgba[p + 3] < WHITE_PATCH_ALPHA_MIN ||
      rgba[p] < minRgb ||
      rgba[p + 1] < minRgb ||
      rgba[p + 2] < minRgb
    ) {
      continue;
    }

    let head = 0;
    let tail = 0;
    queue[tail++] = i;
    visited[i] = 1;

    while (head < tail) {
      const cur = queue[head++];
      const cx = cur % width;
      const cy = (cur - cx) / width;

      if (cx > 0) {
        const nb = cur - 1;
        const np = nb * 4;
        if (
          !visited[nb] &&
          rgba[np + 3] >= WHITE_PATCH_ALPHA_MIN &&
          rgba[np] >= minRgb &&
          rgba[np + 1] >= minRgb &&
          rgba[np + 2] >= minRgb
        ) {
          visited[nb] = 1;
          queue[tail++] = nb;
        }
      }
      if (cx + 1 < width) {
        const nb = cur + 1;
        const np = nb * 4;
        if (
          !visited[nb] &&
          rgba[np + 3] >= WHITE_PATCH_ALPHA_MIN &&
          rgba[np] >= minRgb &&
          rgba[np + 1] >= minRgb &&
          rgba[np + 2] >= minRgb
        ) {
          visited[nb] = 1;
          queue[tail++] = nb;
        }
      }
      if (cy > 0) {
        const nb = cur - width;
        const np = nb * 4;
        if (
          !visited[nb] &&
          rgba[np + 3] >= WHITE_PATCH_ALPHA_MIN &&
          rgba[np] >= minRgb &&
          rgba[np + 1] >= minRgb &&
          rgba[np + 2] >= minRgb
        ) {
          visited[nb] = 1;
          queue[tail++] = nb;
        }
      }
      if (cy + 1 < height) {
        const nb = cur + width;
        const np = nb * 4;
        if (
          !visited[nb] &&
          rgba[np + 3] >= WHITE_PATCH_ALPHA_MIN &&
          rgba[np] >= minRgb &&
          rgba[np + 1] >= minRgb &&
          rgba[np + 2] >= minRgb
        ) {
          visited[nb] = 1;
          queue[tail++] = nb;
        }
      }
    }

    if (tail > largest) largest = tail;
  }

  return largest;
}

function analyzePartPixels(png: DecodedPng): PartMetrics {
  const { width, height, rgba } = png;
  let borderTotal = 0;
  let borderTransparent = 0;
  let opaquePixels = 0;
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;

  const maxCornerAlpha = Math.max(
    rgba[3],
    rgba[(width - 1) * 4 + 3],
    rgba[(height - 1) * width * 4 + 3],
    rgba[((height - 1) * width + (width - 1)) * 4 + 3],
  );

  for (let y = 0; y < height; y++) {
    const yOnBorder = y < BORDER_PX || y >= height - BORDER_PX;
    for (let x = 0; x < width; x++) {
      const a = rgba[(y * width + x) * 4 + 3];
      if (yOnBorder || x < BORDER_PX || x >= width - BORDER_PX) {
        borderTotal++;
        if (a <= TRANSPARENT_ALPHA_MAX) borderTransparent++;
      }
      if (a > TRANSPARENT_ALPHA_MAX) {
        opaquePixels++;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  return {
    borderTransparentRatio: borderTotal > 0 ? borderTransparent / borderTotal : 0,
    maxCornerAlpha,
    opaqueRatio: opaquePixels / (width * height),
    minX,
    minY,
    maxX,
    maxY,
    maxWhitePatch248: largestWhiteComponent(rgba, width, height, ALL_SLOTS_WHITE_RGB_MIN),
    maxWhitePatch250: largestWhiteComponent(rgba, width, height, HOLLOW_SLOT_WHITE_RGB_MIN),
  };
}

function validatePartPngBuffer(
  buf: Buffer,
  slot: CreaturePartSlot,
  label: string,
): { errors: string[]; png?: DecodedPng; metrics?: PartMetrics } {
  const errors: string[] = [];
  if (buf.length > MAX_ASSET_BYTES) {
    errors.push(`${label}: exceeds 5 MB limit (${buf.length} bytes)`);
  }

  let png: DecodedPng;
  try {
    png = decodePng(buf);
  } catch (err) {
    errors.push(`${label}: ${(err as Error).message}`);
    return { errors };
  }

  if (png.width !== EXPECTED_PART_SIZE || png.height !== EXPECTED_PART_SIZE) {
    errors.push(`${label}: expected ${EXPECTED_PART_SIZE}x${EXPECTED_PART_SIZE}, got ${png.width}x${png.height}`);
  }
  if (png.bitDepth !== 8 || png.colorType !== 6 || png.interlace !== 0) {
    errors.push(
      `${label}: expected 8-bit non-interlaced RGBA (colorType 6), got bitDepth=${png.bitDepth}, colorType=${png.colorType}, interlace=${png.interlace}`,
    );
  }
  if (png.rgba.length === 0) {
    return { errors, png };
  }

  const metrics = analyzePartPixels(png);

  if (metrics.maxCornerAlpha > TRANSPARENT_ALPHA_MAX) {
    errors.push(`${label}: corners must be transparent (maxCornerAlpha=${metrics.maxCornerAlpha})`);
  }
  if (metrics.borderTransparentRatio < MIN_BORDER_TRANSPARENT_RATIO) {
    errors.push(
      `${label}: 2px outer border only ${(metrics.borderTransparentRatio * 100).toFixed(2)}% transparent (min ${MIN_BORDER_TRANSPARENT_RATIO * 100}%)`,
    );
  }
  if (metrics.opaqueRatio < MIN_OPAQUE_FILL_RATIO || metrics.opaqueRatio > MAX_OPAQUE_FILL_RATIO) {
    errors.push(
      `${label}: opaque silhouette fill ${(metrics.opaqueRatio * 100).toFixed(2)}% outside allowed ${MIN_OPAQUE_FILL_RATIO * 100}%..${MAX_OPAQUE_FILL_RATIO * 100}% range`,
    );
  }
  if (
    metrics.maxX < 0 ||
    metrics.minX < BORDER_PX ||
    metrics.minY < BORDER_PX ||
    metrics.maxX > png.width - 1 - BORDER_PX ||
    metrics.maxY > png.height - 1 - BORDER_PX
  ) {
    errors.push(
      `${label}: artwork clips canvas edge (bbox=[${metrics.minX},${metrics.minY}]..[${metrics.maxX},${metrics.maxY}])`,
    );
  }
  if (metrics.maxWhitePatch248 > ALL_SLOTS_MAX_WHITE_PATCH_PX) {
    errors.push(
      `${label}: large enclosed pure-white patch detected (${metrics.maxWhitePatch248} connected px >= ${ALL_SLOTS_MAX_WHITE_PATCH_PX + 1})`,
    );
  }
  if ((slot === "crown" || slot === "mantle") && metrics.maxWhitePatch250 > HOLLOW_SLOT_MAX_WHITE_PATCH_PX) {
    errors.push(
      `${label}: hollow ${slot} contains enclosed pure-white background patch (${metrics.maxWhitePatch250} connected px >= ${HOLLOW_SLOT_MAX_WHITE_PATCH_PX + 1})`,
    );
  }

  return { errors, png, metrics };
}

/** Lays a decoded part PNG on a decoded body PNG the way the game does, turned and mirrored, and counts the opaque pixels on the body. */
function countMountOverlapPixels(body: DecodedPng, bodyOpaqueMask: Uint8Array, part: DecodedPng, piece: Piece): number {
  const { x, y, width, height, rotate = 0, flip } = piece;
  if (width <= 0 || height <= 0) return 0;
  const cx = x + width / 2;
  const cy = y + height / 2;
  const cos = Math.cos((rotate * Math.PI) / 180);
  const sin = Math.sin((rotate * Math.PI) / 180);
  const reach = Math.hypot(width, height) / 2;

  let overlap = 0;
  for (let by = Math.max(0, Math.floor(cy - reach)); by < Math.min(body.height, cy + reach); by++) {
    for (let bx = Math.max(0, Math.floor(cx - reach)); bx < Math.min(body.width, cx + reach); bx++) {
      if (!bodyOpaqueMask[by * body.width + bx]) continue;
      const dx = bx + 0.5 - cx;
      const dy = by + 0.5 - cy;
      const across = (dx * cos + dy * sin) * (flip ? -1 : 1);
      const px = Math.floor((across / width + 0.5) * part.width);
      const py = Math.floor(((dy * cos - dx * sin) / height + 0.5) * part.height);
      if (px < 0 || px >= part.width || py < 0 || py >= part.height) continue;
      if (part.rgba[(py * part.width + px) * 4 + 3] >= MOUNT_OPAQUE_ALPHA_MIN) overlap++;
    }
  }
  return overlap;
}

function buildOpaqueMask(png: DecodedPng): Uint8Array {
  const total = png.width * png.height;
  const mask = new Uint8Array(total);
  for (let i = 0; i < total; i++) {
    if (png.rgba[i * 4 + 3] >= MOUNT_OPAQUE_ALPHA_MIN) mask[i] = 1;
  }
  return mask;
}

function loadCanonicalSkills(): SkillRecord[] {
  const skills: SkillRecord[] = [];
  for (const classId of ROOT_CLASS_IDS) {
    const filePath = path.join(CONTENT_CLASSES_DIR, `${classId}.json`);
    const parsed = JSON.parse(fs.readFileSync(filePath, "utf8")) as {
      skills: Array<{ id: string; classId: RootClassId; part: CreaturePartSlot }>;
    };
    for (const sk of parsed.skills) {
      skills.push({ id: sk.id, classId, part: sk.part });
    }
  }
  return skills;
}

/** The eyes that belong to a body. They are drawn like a part, but no skill goes with them. */
const OWN_EYES: readonly SkillRecord[] = ROOT_CLASS_IDS.map((classId) => ({ id: BODY_EYES[classId]!.skillId, classId, part: "eyes" }));

/** Pictures of skills that the game no longer has. They may lie in the folders until somebody takes them out. */
const LEFT_OVER: ReadonlySet<string> = new Set([
  "boulder-brow", "boulder-shell", "boulder-stare", "bramble-coat", "bramble-tail", "breath-gaze", "burning-stare",
  "cliff-breakers", "cliff-glare", "cliff-sweeper", "dew-eyes", "dusk-gaze", "eclipse-eyes", "elderwood-gaze",
  "eyes-of-the-sun", "flame-whip", "furnace-flail", "furnace-glare", "furnace-horns", "furnace-shell", "gale-cloak",
  "gale-horns", "gale-scythes", "gale-stare", "gust-glare", "gust-tail", "midnight-gaze", "midnight-lash",
  "mountain-gaze", "ocean-eyes", "pebble-gaze", "river-crest", "river-lash", "seed-eyes", "spark-glance",
  "sprout-gaze", "storm-gaze", "stream-gaze", "tide-gaze", "tide-shell", "tide-tail", "venom-claws", "venom-crest",
  "venom-glare", "venom-shawl", "vine-crown", "vine-snares", "vine-stare",
]);

function buildExpectedPartAssets(skills: readonly SkillRecord[]): ExpectedPartAsset[] {
  const assets: ExpectedPartAsset[] = [];
  for (const sk of skills) {
    const baseRel = `${sk.classId}/${sk.part}/${sk.id}.png`;
    assets.push({
      classId: sk.classId,
      slot: sk.part,
      skillId: sk.id,
      variant: "primary",
      relativePath: baseRel,
      absolutePath: path.join(CREATURES_ASSETS_DIR, baseRel),
    });
    if (sk.part === "arms") {
      const leftRel = `${sk.classId}/arms/${sk.id}-left.png`;
      const rightRel = `${sk.classId}/arms/${sk.id}-right.png`;
      assets.push(
        {
          classId: sk.classId,
          slot: "arms",
          skillId: sk.id,
          variant: "armLeft",
          relativePath: leftRel,
          absolutePath: path.join(CREATURES_ASSETS_DIR, leftRel),
        },
        {
          classId: sk.classId,
          slot: "arms",
          skillId: sk.id,
          variant: "armRight",
          relativePath: rightRel,
          absolutePath: path.join(CREATURES_ASSETS_DIR, rightRel),
        },
      );
    }
  }
  return assets;
}

/** Minimal zero-dependency PNG encoder used to synthesize known-bad fixtures in memory. */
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

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC32_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makePngChunk(type: string, data: Buffer): Buffer {
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, "ascii");
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

function encodeSyntheticPng(
  width: number,
  height: number,
  channels: Uint8Array,
  colorType: 2 | 6 = 6,
): Buffer {
  const bpp = colorType === 6 ? 4 : 3;
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bitDepth
  ihdr[9] = colorType;
  ihdr[10] = 0; // compression
  ihdr[11] = 0; // filter
  ihdr[12] = 0; // interlace

  const stride = width * bpp;
  const raw = Buffer.alloc(height * (stride + 1));
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0; // Filter None
    raw.set(channels.subarray(y * stride, (y + 1) * stride), y * (stride + 1) + 1);
  }

  return Buffer.concat([
    PNG_SIGNATURE,
    makePngChunk("IHDR", ihdr),
    makePngChunk("IDAT", zlib.deflateSync(raw)),
    makePngChunk("IEND", Buffer.alloc(0)),
  ]);
}

function paintRect(
  rgba: Uint8Array,
  width: number,
  x0: number,
  y0: number,
  w: number,
  h: number,
  r: number,
  g: number,
  b: number,
  a: number,
): void {
  for (let y = y0; y < y0 + h; y++) {
    for (let x = x0; x < x0 + w; x++) {
      const p = (y * width + x) * 4;
      rgba[p] = r;
      rgba[p + 1] = g;
      rgba[p + 2] = b;
      rgba[p + 3] = a;
    }
  }
}

describe("cel-shaded creature part PNG assets (#524)", () => {
  let skills: SkillRecord[] = [];
  let expectedAssets: ExpectedPartAsset[] = [];
  const decodedParts = new Map<string, { asset: ExpectedPartAsset; png: DecodedPng; metrics: PartMetrics }>();
  const assetErrors: string[] = [];

  // Decode and validate all 150 assets once so both integrity and 7-body mounting tests stay fast (<2s total).
  beforeAll(() => {
    skills = loadCanonicalSkills();
    expectedAssets = buildExpectedPartAssets([...skills, ...OWN_EYES]);
    decodedParts.clear();
    assetErrors.length = 0;

    for (const asset of expectedAssets) {
      if (!fs.existsSync(asset.absolutePath)) {
        assetErrors.push(`${asset.relativePath}: file missing`);
        continue;
      }
      const buf = fs.readFileSync(asset.absolutePath);
      const result = validatePartPngBuffer(buf, asset.slot, asset.relativePath);
      assetErrors.push(...result.errors);
      if (result.png && result.metrics) {
        decodedParts.set(asset.relativePath, { asset, png: result.png, metrics: result.metrics });
      }
    }
  });

  test("matches 1:1 with all 96 class skills, 48 split arm gauntlets and the eyes of 6 bodies (150 PNGs, no file that nobody knows)", () => {
    expect(skills).toHaveLength(96);
    expect(expectedAssets).toHaveLength(150);

    const expectedSet = new Set(expectedAssets.map((a) => a.relativePath));
    const actualFiles: string[] = [];

    for (const classId of ROOT_CLASS_IDS) {
      for (const slot of CREATURE_PART_SLOTS) {
        const slotDir = path.join(CREATURES_ASSETS_DIR, classId, slot);
        const entries = fs.readdirSync(slotDir);
        for (const entry of entries) {
          actualFiles.push(`${classId}/${slot}/${entry}`);
        }
      }
    }

    const missing = [...expectedSet].filter((rel) => !actualFiles.includes(rel));
    const unexpected = actualFiles.filter((rel) => !expectedSet.has(rel) && !LEFT_OVER.has(path.basename(rel, ".png").replace(/-(left|right)$/, "")));

    expect(missing).toEqual([]);
    expect(unexpected).toEqual([]);
    for (const { skillId } of expectedAssets) expect(LEFT_OVER.has(skillId), skillId).toBe(false);
  });

  test("validates every part PNG is 256x256 8-bit RGBA, <=5 MB, transparent border/corners, bounded silhouette, and free of enclosed white patches", () => {
    expect(decodedParts.size).toBe(150);
    expect(assetErrors).toEqual([]);
  });

  test("confirms zero-gap mounting for all 150 part PNGs across all 7 class bodies", () => {
    const mountFailures: string[] = [];
    let checkedMounts = 0;

    for (const bodyClassId of CREATURE_CLASS_IDS) {
      const bodyPath = path.join(CREATURES_ASSETS_DIR, bodyClassId, "body.png");
      expect(fs.existsSync(bodyPath)).toBe(true);
      const bodyPng = decodePng(fs.readFileSync(bodyPath));
      expect(bodyPng.rgba.length).toBeGreaterThan(0);
      const bodyMask = buildOpaqueMask(bodyPng);

      for (const { asset, png } of decodedParts.values()) {
        const pieces = fitPart(BODY_FIT[bodyClassId], asset.slot, asset.skillId);
        const piece = pieces.find(({ half }) => half === (asset.variant === "armRight" ? "right" : "left")) ?? pieces.find(({ half }) => half !== "skin")!;
        const overlap = countMountOverlapPixels(bodyPng, bodyMask, png, piece);
        checkedMounts++;
        if (overlap === 0) {
          mountFailures.push(`${asset.relativePath} on ${bodyClassId} (${asset.variant}): 0 overlapping pixels (gap)`);
        }
      }
    }

    expect(checkedMounts).toBe(150 * 7);
    expect(mountFailures).toEqual([]);
  });
});

describe("creature part PNG validator catches known-bad fixtures", () => {
  test("passes a clean synthetic 256x256 RGBA part fixture and mounted body contact", () => {
    const partRgba = new Uint8Array(256 * 256 * 4);
    paintRect(partRgba, 256, 64, 64, 128, 128, 220, 90, 40, 255);
    const buf = encodeSyntheticPng(256, 256, partRgba, 6);

    const res = validatePartPngBuffer(buf, "crown", "good-crown.png");
    expect(res.errors).toEqual([]);

    const bodyRgba = new Uint8Array(512 * 512 * 4);
    paintRect(bodyRgba, 512, 180, 120, 160, 260, 100, 140, 180, 255);
    const bodyPng = decodePng(encodeSyntheticPng(512, 512, bodyRgba, 6));
    const mounted: Piece = { x: 192, y: 107, width: 128, height: 128 };

    expect(countMountOverlapPixels(bodyPng, buildOpaqueMask(bodyPng), res.png!, mounted)).toBeGreaterThan(0);
  });

  test("rejects non-PNG data, wrong dimensions, and non-RGBA colorType", () => {
    expect(validatePartPngBuffer(Buffer.from("not-a-png"), "crown", "bad-sig.png").errors[0]).toContain(
      "Invalid PNG signature",
    );

    const smallRgba = new Uint8Array(96 * 96 * 4);
    paintRect(smallRgba, 96, 24, 24, 48, 48, 180, 50, 50, 255);
    const wrongSize = validatePartPngBuffer(encodeSyntheticPng(96, 96, smallRgba, 6), "crown", "legacy-96.png");
    expect(wrongSize.errors.some((e) => e.includes("expected 256x256, got 96x96"))).toBe(true);

    const rgbOnly = new Uint8Array(256 * 256 * 3);
    const noAlpha = validatePartPngBuffer(encodeSyntheticPng(256, 256, rgbOnly, 2), "crown", "rgb-no-alpha.png");
    expect(noAlpha.errors.some((e) => e.includes("colorType=2"))).toBe(true);
  });

  test("rejects opaque corners/borders, empty canvas, edge-clipped artwork, and overfilled canvas", () => {
    // Solid opaque background
    const solidBg = new Uint8Array(256 * 256 * 4);
    paintRect(solidBg, 256, 0, 0, 256, 256, 40, 40, 40, 255);
    const solidRes = validatePartPngBuffer(encodeSyntheticPng(256, 256, solidBg, 6), "tail", "opaque-bg.png");
    expect(solidRes.errors.some((e) => e.includes("corners must be transparent"))).toBe(true);
    expect(solidRes.errors.some((e) => e.includes("2px outer border"))).toBe(true);
    expect(solidRes.errors.some((e) => e.includes("outside allowed"))).toBe(true);

    // Fully transparent empty canvas
    const empty = new Uint8Array(256 * 256 * 4);
    const emptyRes = validatePartPngBuffer(encodeSyntheticPng(256, 256, empty, 6), "eyes", "empty.png");
    expect(emptyRes.errors.some((e) => e.includes("opaque silhouette fill 0.00%"))).toBe(true);

    // Artwork clipping right edge (x = 255) while corners remain transparent
    const clipped = new Uint8Array(256 * 256 * 4);
    paintRect(clipped, 256, 120, 80, 136, 96, 120, 200, 90, 255);
    const clippedRes = validatePartPngBuffer(encodeSyntheticPng(256, 256, clipped, 6), "arms", "clipped.png");
    expect(clippedRes.errors.some((e) => e.includes("artwork clips canvas edge"))).toBe(true);
  });

  test("rejects enclosed pure-white background patches inside hollow crowns/mantles and across any slot", () => {
    const hollowCrown = new Uint8Array(256 * 256 * 4);
    paintRect(hollowCrown, 256, 50, 50, 156, 156, 180, 120, 40, 255);
    // 20x20 = 400 connected pure-white pixels trapped inside the crown ring (>= 250 threshold)
    paintRect(hollowCrown, 256, 118, 118, 20, 20, 255, 255, 255, 255);
    const crownRes = validatePartPngBuffer(encodeSyntheticPng(256, 256, hollowCrown, 6), "crown", "white-hole-crown.png");
    expect(crownRes.errors.some((e) => e.includes("hollow crown contains enclosed pure-white background patch"))).toBe(true);

    const anySlotWhite = new Uint8Array(256 * 256 * 4);
    paintRect(anySlotWhite, 256, 50, 50, 156, 156, 90, 90, 160, 255);
    // 25x25 = 625 connected pure-white pixels (>= 450 threshold)
    paintRect(anySlotWhite, 256, 100, 100, 25, 25, 250, 250, 250, 255);
    const tailRes = validatePartPngBuffer(encodeSyntheticPng(256, 256, anySlotWhite, 6), "tail", "white-hole-tail.png");
    expect(tailRes.errors.some((e) => e.includes("large enclosed pure-white patch detected"))).toBe(true);
  });

  test("rejects a detached floating part that leaves a gap against a 512x512 body", () => {
    const partRgba = new Uint8Array(256 * 256 * 4);
    paintRect(partRgba, 256, 64, 64, 128, 128, 220, 90, 40, 255);
    const partRes = validatePartPngBuffer(encodeSyntheticPng(256, 256, partRgba, 6), "crown", "floating-crown.png");
    expect(partRes.errors).toEqual([]);

    const bodyRgba = new Uint8Array(512 * 512 * 4);
    paintRect(bodyRgba, 512, 180, 260, 160, 200, 100, 140, 180, 255);
    const bodyPng = decodePng(encodeSyntheticPng(512, 512, bodyRgba, 6));
    // High above the body: the part ends at 85px and the body starts at 260px.
    const floating: Piece = { x: 213, y: 0, width: 85, height: 85 };

    expect(countMountOverlapPixels(bodyPng, buildOpaqueMask(bodyPng), partRes.png!, floating)).toBe(0);
  });
});
