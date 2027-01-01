// 60fps HTML5 canvas battle VFX engine: dual-pass painted sprite compositing (contrast halo, source-over paint,
// additive bloom), closed-form physics particles, 18 motion archetypes, status accents and EX gold bursts.
// Every frame is a pure function of time t, so `scrubProgress` renders exact, repeatable QA frames.
// Decorative only: every battle outcome comes from the server.
import { useEffect, useRef } from "react";
import type { BodyPartSlot } from "../creatureRegistry";
import {
  VFX_SPRITE_IDS,
  vfxSpriteUrl,
  type ParticleKind,
  type VfxAnchorPoint,
  type VfxRecipe,
  type VfxSpriteId,
  type VfxStatusAccent,
} from "./aaaVfxTypes";
import { picture } from "../pictures";

export interface BattleVfxCanvasProps {
  recipe: VfxRecipe;
  active: boolean;
  /** Caster position, normalised inside the arena. Falls back to the usual formation spot. */
  origin?: VfxAnchorPoint | null;
  /** Struck or blessed fighters, normalised inside the arena. */
  targets?: readonly VfxAnchorPoint[] | null;
  direction?: "to-right" | "to-left";
  ex?: boolean;
  rare?: boolean;
  ultra?: boolean;
  /** 0..1 freezes one exact frame for visual QA; the cast never completes while scrubbing. */
  scrubProgress?: number;
  seed?: string | number;
  onComplete?: () => void;
  className?: string;
}

/** Initial bitmap size before the first measure (kept for server markup and old tests). */
export const BATTLE_VFX_CANVAS_FALLBACK = { width: 160, height: 96 } as const;
const REDUCED_MOTION_HOLD_MS = 260;
const HIT_STOP_MS = 65;
/** Cinematic pacing multiplier (1.65x gives Summoners War / Epic Seven readable theatrical flow). */
export const VFX_PLAYBACK_PACE = 1.65;
const TAU = Math.PI * 2;

// ------------------------------------------------------------------ sprite cache
const SPRITE_CACHE = new Map<VfxSpriteId, HTMLImageElement>();
const spriteListeners = new Set<() => void>();

function spriteImage(id: VfxSpriteId | undefined): HTMLImageElement | null {
  if (!id || typeof Image === "undefined") return null;
  let img = SPRITE_CACHE.get(id);
  if (!img) {
    img = new Image();
    img.decoding = "async";
    img.addEventListener("load", () => spriteListeners.forEach((fn) => fn()));
    // On a page from before a new version the copy is gone. The picture itself is always there.
    img.addEventListener("error", () => (img!.src = vfxSpriteUrl(id)), { once: true });
    img.src = picture(vfxSpriteUrl(id));
    SPRITE_CACHE.set(id, img);
  }
  return img.complete && img.naturalWidth > 0 ? img : null;
}

/** Warms the cache so the first cast already has its painted sprites decoded. */
export function preloadVfxSprites(ids: readonly VfxSpriteId[] = VFX_SPRITE_IDS): void {
  ids.forEach((id) => spriteImage(id));
}

/** Once per picture that is really asked for, in this order. The rest of the list waits its turn. */
let warming: Promise<void> = Promise.resolve();

/**
 * Fetches the painted effects a fight will likely need, before the first blow. They are large, so they come one after
 * the other, those of the classes in this fight first, and only once the creatures themselves are on the screen.
 */
export function warmVfxSprites(classIds: readonly string[], ready: () => Promise<void>): void {
  const isInFight = (id: VfxSpriteId) => classIds.some((classId) => id.startsWith(`${classId}-`));
  const order = [...VFX_SPRITE_IDS.filter(isInFight), ...VFX_SPRITE_IDS.filter((id) => !isInFight(id))];
  warming = warming.then(ready).then(async () => {
    for (const id of order) {
      if (spriteImage(id)) continue;
      const image = SPRITE_CACHE.get(id);
      if (!image) return;
      if (image.complete) continue;
      await new Promise<void>((resolve) => {
        image.addEventListener("load", () => resolve(), { once: true });
        image.addEventListener("error", () => resolve(), { once: true });
      });
    }
  });
}

type Anchor = "center" | "ground" | "disc";
/** ground: stands on the floor; disc: a floor ring centred on the feet; flat: a face-on ring that needs tilting. */
const SPRITE_META: Readonly<Record<VfxSpriteId, { anchor: Anchor; flat?: boolean; slash?: boolean }>> = {
  "emberoth-slash": { anchor: "center", slash: true },
  "emberoth-wings": { anchor: "center" },
  "emberoth-halo": { anchor: "center", flat: true },
  "emberoth-burst": { anchor: "ground" },
  "thalune-slash": { anchor: "center", slash: true },
  "thalune-halo": { anchor: "center" },
  "thalune-wave": { anchor: "ground" },
  "thalune-dome": { anchor: "ground" },
  "noctharn-scythes": { anchor: "center", slash: true },
  "noctharn-sigil": { anchor: "center", flat: true },
  "noctharn-venom": { anchor: "ground" },
  "noctharn-vortex": { anchor: "center", flat: true },
  "gravorn-quake": { anchor: "disc" },
  "gravorn-spikes": { anchor: "ground" },
  "gravorn-shield": { anchor: "ground" },
  "gravorn-meteor": { anchor: "ground" },
  "zephyrn-cyclone": { anchor: "ground" },
  "zephyrn-slash": { anchor: "center", slash: true },
  "zephyrn-lightning": { anchor: "ground" },
  "zephyrn-wings": { anchor: "center" },
  "briaroth-whip": { anchor: "center", slash: true },
  "briaroth-bloom": { anchor: "ground" },
  "briaroth-roots": { anchor: "ground" },
  "briaroth-ward": { anchor: "center" },
  "ultra-halo": { anchor: "center", flat: true },
  "ultra-slash": { anchor: "center", slash: true },
  "ultra-wings": { anchor: "center" },
  "ultra-vortex": { anchor: "center", flat: true },
};

// ------------------------------------------------------------------ math, colour, rng
type RGB = readonly [number, number, number];
const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const seg = (t: number, a: number, b: number) => clamp01((t - a) / Math.max(1, b - a));
const easeOut = (u: number) => 1 - (1 - u) ** 3;
const easeIn = (u: number) => u * u * u;
const easeInOut = (u: number) => (u < 0.5 ? 4 * u * u * u : 1 - (-2 * u + 2) ** 3 / 2);
/** Elastic settle that overshoots to about 1.18 before resting on 1. */
const elastic = (u: number) => (u <= 0 ? 0 : u >= 1 ? 1 : 1 + 2 ** (-9 * u) * Math.sin((u * 9 - 0.75) * (TAU / 3.2)));
/** 0 before a, up to 1 over `inMs`, hold, down to 0 by b over `outMs`. */
const env = (t: number, a: number, b: number, inMs: number, outMs: number) => Math.min(seg(t, a, a + inMs), 1 - seg(t, b - outMs, b));
const lerp = (a: number, b: number, u: number) => a + (b - a) * u;

const rgbMemo = new Map<string, RGB>();
function rgb(hex: string): RGB {
  let c = rgbMemo.get(hex);
  if (!c) {
    const n = Number.parseInt(hex.replace("#", "").slice(0, 6), 16) || 0;
    c = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    rgbMemo.set(hex, c);
  }
  return c;
}
const mix = (a: RGB, b: RGB, u: number): RGB => [lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)];
const rgba = (c: RGB, a: number) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${clamp01(a).toFixed(3)})`;
const WHITE: RGB = [255, 255, 255];
const GOLD: RGB = [255, 214, 92];

function hashSeed(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i += 1) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}
function makeRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ------------------------------------------------------------------ offscreen helpers (glow, tint, sheen)
const GLOW = new Map<string, HTMLCanvasElement>();
function glowSprite(c: RGB): HTMLCanvasElement | null {
  if (typeof document === "undefined") return null;
  const key = `${c[0] | 0},${c[1] | 0},${c[2] | 0}`;
  let cv = GLOW.get(key);
  if (!cv) {
    if (GLOW.size > 256) GLOW.clear();
    cv = document.createElement("canvas");
    cv.width = cv.height = 64;
    const g = cv.getContext("2d");
    if (g) {
      const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      grad.addColorStop(0, "rgba(255,255,255,1)");
      grad.addColorStop(0.2, rgba(c, 0.95));
      grad.addColorStop(0.55, rgba(c, 0.32));
      grad.addColorStop(1, rgba(c, 0));
      g.fillStyle = grad;
      g.fillRect(0, 0, 64, 64);
    }
    GLOW.set(key, cv);
  }
  return cv;
}
function drawGlow(ctx: CanvasRenderingContext2D, c: RGB, x: number, y: number, r: number, alpha: number): void {
  const img = alpha > 0.004 && r > 0.5 ? glowSprite(c) : null;
  if (!img) return;
  ctx.globalAlpha = clamp01(alpha);
  ctx.drawImage(img, x - r, y - r, r * 2, r * 2);
}

const TINT = new Map<string, HTMLCanvasElement>();
function tintedSprite(id: VfxSpriteId, img: HTMLImageElement, hex: string): HTMLCanvasElement | null {
  const key = `${id}|${hex}`;
  let cv = TINT.get(key);
  if (!cv && typeof document !== "undefined") {
    cv = document.createElement("canvas");
    cv.width = cv.height = 192;
    const g = cv.getContext("2d");
    if (g) {
      g.drawImage(img, 0, 0, 192, 192);
      g.globalCompositeOperation = "source-in";
      g.fillStyle = hex;
      g.fillRect(0, 0, 192, 192);
    }
    TINT.set(key, cv);
  }
  return cv ?? null;
}

let SCRATCH: HTMLCanvasElement | null = null;
/** Diagonal specular gleam masked to the sprite's own alpha, added on top. Draws in the current local space. */
function sheen(ctx: CanvasRenderingContext2D, img: HTMLImageElement, dx: number, dy: number, w: number, h: number, u: number, alpha: number): void {
  if (alpha <= 0.01 || typeof document === "undefined") return;
  SCRATCH ??= document.createElement("canvas");
  SCRATCH.width = SCRATCH.height = 192;
  const g = SCRATCH.getContext("2d");
  if (!g) return;
  const band = lerp(-0.6, 1.6, u) * 192;
  const grad = g.createLinearGradient(band - 60, band - 120, band + 60, band + 120);
  grad.addColorStop(0, "rgba(255,255,255,0)");
  grad.addColorStop(0.5, "rgba(255,255,255,0.95)");
  grad.addColorStop(1, "rgba(255,255,255,0)");
  g.globalCompositeOperation = "source-over";
  g.fillStyle = grad;
  g.fillRect(0, 0, 192, 192);
  g.globalCompositeOperation = "destination-in";
  g.drawImage(img, 0, 0, 192, 192);
  ctx.globalCompositeOperation = "lighter";
  ctx.globalAlpha = clamp01(alpha);
  ctx.drawImage(SCRATCH, dx, dy, w, h);
}

// ------------------------------------------------------------------ frame + stage
interface Pt {
  x: number;
  y: number;
  /** Fighter height in px. */
  s: number;
}
interface Impact {
  pt: Pt;
  t: number;
  big: boolean;
}
interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  g: number;
  k: number;
  born: number;
  life: number;
  size: number;
  rot: number;
  spin: number;
  kind: ParticleKind;
  wob: number;
  wf: number;
  ph: number;
  c: readonly [RGB, RGB, RGB];
}
interface Scene {
  key: string;
  impacts: Impact[];
  parts: Particle[];
  gather: { a: number; r: number; d: number; s: number }[];
}
interface Frame {
  ctx: CanvasRenderingContext2D;
  W: number;
  H: number;
  /** How far the canvas goes past the stage, to each side and below it. */
  side: number;
  below: number;
  /** Cast time in ms, and the same with the slash hit-stop folded in. */
  t: number;
  dt: number;
  r: VfxRecipe;
  dir: 1 | -1;
  O: Pt;
  src: Pt;
  T: Pt[];
  foes: Pt[];
  friends: Pt[];
  P: RGB;
  S: RGB;
  C: RGB;
  k: number;
  U: number;
  bloom: number;
  imp: number;
  dur: number;
  ex: boolean;
  rare: boolean;
  ultra: boolean;
  seed: number;
  scene: Scene;
}

const PART_OFFSET: Readonly<Record<BodyPartSlot, readonly [number, number]>> = {
  crown: [0.05, -0.42],
  arms: [0.3, 0.02],
  mantle: [0, -0.04],
  tail: [-0.32, 0.14],
};
const partPoint = (p: Pt, part: BodyPartSlot | undefined, dir: number): Pt => {
  const o = part ? PART_OFFSET[part] : ([0.12, -0.08] as const);
  return { x: p.x + o[0] * p.s * dir, y: p.y + o[1] * p.s, s: p.s };
};
const groundY = (p: Pt) => p.y + p.s * 0.50;
const near = (a: Pt, b: Pt) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y) < 6;

function resolveStage(W: number, H: number, r: VfxRecipe, origin: VfxAnchorPoint | null | undefined, targets: readonly VfxAnchorPoint[] | null | undefined, dir: 1 | -1) {
  const toPt = (a: VfxAnchorPoint): Pt => ({ x: a.x * W, y: a.y * H, s: Math.max(44, (a.size ?? 0.27) * H) });
  const O = toPt(origin ?? { x: dir > 0 ? 0.27 : 0.73, y: 0.55 });
  const measured = (targets ?? []).map(toPt);
  const foeSide = (p: Pt) => (p.x - W / 2) * dir > 0;
  let foes = measured.filter(foeSide);
  let friends = measured.filter((p) => !foeSide(p));
  if (!foes.length) {
    foes = ([[0.74, 0.54], [0.66, 0.4], [0.82, 0.66]] as const).map(([x, y]) => toPt({ x: dir > 0 ? x : 1 - x, y, size: origin?.size }));
    if (r.targetMode === "single-enemy") foes = foes.slice(0, 1);
  }
  if (!friends.length) friends = [O];
  const mode = r.targetMode;
  const T =
    mode === "single-enemy"
      ? [foes[0]]
      : mode === "all-enemies"
        ? foes
        : mode === "self"
          ? [O]
          : mode === "ally"
            ? [friends.find((p) => !near(p, O)) ?? friends[0]]
            : friends;
  return { O, T, foes, friends };
}

// ------------------------------------------------------------------ painted sprite (dual pass)
interface PaintOpts {
  alpha?: number;
  rot?: number;
  sx?: number;
  sy?: number;
  flip?: boolean;
  anchor?: Anchor;
  bloom?: number;
  /** Perspective squash applied before rotation, so a face-on ring spins inside a tilted plane. */
  tilt?: number;
  clip?: (ctx: CanvasRenderingContext2D, w: number, h: number) => void;
  gleam?: number;
  gleamAlpha?: number;
}

function paint(f: Frame, id: VfxSpriteId | undefined, x: number, y: number, size: number, o: PaintOpts = {}): void {
  const alpha = o.alpha ?? 1;
  if (!id || alpha <= 0.004 || size <= 1) return;
  const { ctx } = f;
  const anchor = o.anchor ?? SPRITE_META[id].anchor;
  const img = spriteImage(id);
  const w = size;
  const h = size;
  const dx = -w / 2;
  const dy = anchor === "ground" ? -h : -h / 2;
  ctx.save();
  ctx.translate(x, y);
  if (o.tilt) ctx.scale(1, o.tilt);
  if (o.rot) ctx.rotate(o.rot);
  ctx.scale((o.flip ? -1 : 1) * (o.sx ?? 1), o.sy ?? 1);
  if (o.clip) {
    ctx.beginPath();
    o.clip(ctx, w, h);
    ctx.clip();
  }
  if (img) {
    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = clamp01(alpha);
    ctx.drawImage(img, dx, dy, w, h);
    const bloom = (o.bloom ?? f.bloom) * alpha;
    if (bloom > 0.01) {
      const g = 1.04;
      ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha = clamp01(bloom);
      ctx.drawImage(img, dx - (w * (g - 1)) / 2, dy - h * (g - 1) * (anchor === "ground" ? 1 : 0.5), w * g, h * g);
    }
    if (o.gleam !== undefined) sheen(ctx, img, dx, dy, w, h, o.gleam, (o.gleamAlpha ?? 0.55) * alpha);
  } else {
    // Procedural volumetric stand-in while the PNG decodes, so a frame is never blank.
    const cy = anchor === "ground" ? -h * 0.38 : 0;
    ctx.globalCompositeOperation = "lighter";
    drawGlow(ctx, f.P, 0, cy, w * 0.42, alpha * 0.75);
    drawGlow(ctx, f.S, 0, cy, w * 0.27, alpha * 0.85);
    drawGlow(ctx, f.C, 0, cy, w * 0.12, alpha);
  }
  ctx.restore();
}

// ------------------------------------------------------------------ closed-form physics particles
/** gravity (px/s^2, negative is buoyancy), drag (1/s), speed, life (ms), size (px), additive, curl wobble (px). */
const KIND: Readonly<Record<ParticleKind, readonly [number, number, number, number, number, number, number, number, 0 | 1, number]>> = {
  spark: [420, 2.4, 240, 560, 360, 680, 1.4, 2.8, 1, 0],
  ember: [-70, 1.5, 90, 280, 620, 1100, 2, 4.4, 1, 16],
  droplet: [680, 0.9, 170, 430, 480, 880, 2.2, 4.6, 0, 0],
  petal: [80, 2.4, 70, 210, 820, 1300, 4, 7, 0, 22],
  shard: [940, 0.7, 210, 500, 600, 1000, 3.5, 8, 0, 0],
  smoke: [-45, 2.8, 30, 130, 700, 1200, 10, 22, 0, 10],
  star: [40, 2.6, 100, 320, 480, 900, 2.6, 5.5, 1, 6],
  bubble: [-95, 2, 40, 170, 700, 1200, 3, 7, 0, 12],
  feather: [70, 3, 90, 270, 820, 1300, 6, 10, 0, 26],
  rune: [-35, 2.4, 50, 160, 700, 1100, 5, 9, 1, 8],
  leaf: [95, 2.6, 80, 250, 820, 1300, 5, 9, 0, 24],
  wisp: [-55, 2.2, 40, 170, 700, 1200, 6, 12, 1, 18],
};
const SUPPORT_ARCHETYPES = new Set(["halo-bloom", "dome-shield", "spore-blossom", "wing-unfurl", "shadow-veil", "hex-curse", "cyclone-vortex"]);

/** Position of a particle at age `a` seconds: drag + gravity solved exactly, plus a curl-like wobble. */
function particleAt(q: Particle, a: number): [number, number, number, number] {
  const e = Math.exp(-q.k * a);
  const f = q.k > 0 ? (1 - e) / q.k : a;
  const gk = q.k > 0 ? q.g / q.k : 0;
  const x = q.x + q.vx * f + q.wob * Math.sin(q.wf * a + q.ph);
  const y = q.k > 0 ? q.y + gk * a + (q.vy - gk) * f : q.y + q.vy * a + 0.5 * q.g * a * a;
  return [x, y, q.vx * e, gk + (q.vy - gk) * e];
}

function spawn(out: Particle[], rnd: () => number, kind: ParticleKind, x: number, y: number, born: number, U: number, cols: readonly [RGB, RGB, RGB], spread: number, up: number, push: number): void {
  const [g, k, v0, v1, l0, l1, s0, s1, , wob] = KIND[kind];
  const ang = -Math.PI / 2 + (rnd() - 0.5) * spread;
  const v = lerp(v0, v1, rnd()) * U;
  out.push({
    x,
    y,
    vx: Math.cos(ang) * v + push * U,
    vy: Math.sin(ang) * v - up * U,
    g: g * U,
    k,
    born,
    life: lerp(l0, l1, rnd()),
    size: lerp(s0, s1, rnd()) * U,
    rot: rnd() * TAU,
    spin: (rnd() - 0.5) * 9,
    kind,
    wob: wob * U * (0.5 + rnd()),
    wf: 3 + rnd() * 5,
    ph: rnd() * TAU,
    c: cols,
  });
}

function buildScene(f: Omit<Frame, "scene" | "ctx" | "t" | "dt">, key: string): Scene {
  const rnd = makeRng(f.seed);
  const { r, T, imp, U, dir } = f;
  const impacts: Impact[] = [];
  const multi = r.archetype === "flurry-barrage" || r.archetype === "projectile-volley" || r.archetype === "twin-cross-slash";
  const travel = r.archetype === "tidal-wave" || r.archetype === "cyclone-vortex" || r.archetype === "whip-lash" || r.archetype === "comet-dash";
  const span = Math.max(1, Math.abs(T[T.length - 1].x - T[0].x));
  T.forEach((pt, i) => {
    const lag = travel && T.length > 1 ? (Math.abs(pt.x - T[0].x) / span) * 220 : i * 45;
    const hits = multi ? r.hitCount : 1;
    for (let h = 0; h < hits; h += 1) impacts.push({ pt, t: imp + lag + h * (r.archetype === "twin-cross-slash" ? 90 : 105), big: h === hits - 1 });
  });
  const parts: Particle[] = [];
  const cols: readonly [RGB, RGB, RGB] = [f.C, f.S, f.P];
  const support = SUPPORT_ARCHETYPES.has(r.archetype);
  const ambient = support ? Math.round(r.particleCount * 0.45) : 0;
  const burst = r.particleCount - ambient;
  const groundy = r.archetype === "ground-eruption" || r.archetype === "sky-meteor" || r.archetype === "tidal-wave";
  impacts.forEach((hit, i) => {
    const n = Math.round(burst / impacts.length) + (i === 0 ? burst % impacts.length : 0);
    const y = groundy ? groundY(hit.pt) - hit.pt.s * 0.08 : hit.pt.y;
    for (let j = 0; j < n; j += 1) {
      spawn(parts, rnd, r.particleKind, hit.pt.x + (rnd() - 0.5) * hit.pt.s * 0.3, y + (rnd() - 0.5) * hit.pt.s * 0.2, hit.t + rnd() * 40, U, cols, groundy ? 2.2 : TAU, groundy ? 120 : 30, support ? 0 : dir * 60);
    }
    if (r.particleKind !== "spark" && !support) {
      for (let j = 0; j < 14; j += 1) spawn(parts, rnd, "spark", hit.pt.x, hit.pt.y, hit.t, U, [WHITE, f.C, f.S], TAU, 20, dir * 80);
    }
  });
  for (let j = 0; j < ambient; j += 1) {
    const pt = T[j % T.length];
    const a = rnd() * TAU;
    spawn(parts, rnd, r.particleKind, pt.x + Math.cos(a) * pt.s * 0.45, groundY(pt) - rnd() * pt.s * 0.5 + Math.sin(a) * pt.s * 0.1, imp - 220 + rnd() * 640, U * 0.55, cols, 1.2, 50, 0);
  }
  if (f.ex) {
    impacts.filter((hit) => hit.big).forEach((hit) => {
      for (let j = 0; j < 22; j += 1) spawn(parts, rnd, "star", hit.pt.x, hit.pt.y - hit.pt.s * 0.1, hit.t + 30, U, [WHITE, GOLD, [255, 170, 40]], TAU, 40, 0);
    });
  }
  const gather = Array.from({ length: 40 }, () => ({ a: rnd() * TAU, r: lerp(0.9, 1.9, rnd()), d: rnd() * 0.45, s: lerp(1.2, 2.6, rnd()) }));
  return { key, impacts, parts, gather };
}

function drawParticle(f: Frame, q: Particle): void {
  const age = f.t - q.born;
  if (age < 0 || age > q.life) return;
  const { ctx } = f;
  const lf = age / q.life;
  const [x, y, vx, vy] = particleAt(q, age / 1000);
  const col = lf < 0.5 ? mix(q.c[0], q.c[1], lf * 2) : mix(q.c[1], q.c[2], (lf - 0.5) * 2);
  const a = Math.min(1, lf * 12) * (1 - lf) ** 1.3;
  const s = q.size;
  const rot = q.rot + q.spin * (age / 1000);
  const additive = KIND[q.kind][8] === 1;
  ctx.globalCompositeOperation = additive ? "lighter" : "source-over";
  switch (q.kind) {
    case "spark": {
      ctx.strokeStyle = rgba(col, a);
      ctx.lineWidth = s;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(x - vx * 0.03, y - vy * 0.03);
      ctx.lineTo(x, y);
      ctx.globalAlpha = 1;
      ctx.stroke();
      return;
    }
    case "ember":
    case "wisp":
    case "rune":
      drawGlow(ctx, col, x, y, s * (q.kind === "wisp" ? 2.6 : 3.2), a * 0.9);
      if (q.kind === "rune") {
        ctx.globalAlpha = a;
        ctx.strokeStyle = rgba(WHITE, a);
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(x, y, s * 0.6, rot, rot + 4.4);
        ctx.moveTo(x - s * 0.5, y);
        ctx.lineTo(x + s * 0.5, y);
        ctx.stroke();
      }
      return;
    case "smoke":
      drawGlow(ctx, mix(col, [70, 62, 80], 0.65), x, y, s * (1 + lf * 1.4), a * 0.32);
      return;
    case "star":
      ctx.globalAlpha = 1;
      ctx.fillStyle = rgba(col, a);
      ctx.beginPath();
      for (let i = 0; i < 8; i += 1) {
        const rr = i % 2 === 0 ? s : s * 0.32;
        const an = rot + (i * Math.PI) / 4;
        ctx.lineTo(x + Math.cos(an) * rr, y + Math.sin(an) * rr);
      }
      ctx.fill();
      return;
    default:
      break;
  }
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(q.kind === "droplet" ? Math.atan2(vy, vx) : rot);
  ctx.globalAlpha = a;
  ctx.fillStyle = rgba(col, 1);
  ctx.beginPath();
  if (q.kind === "droplet") {
    ctx.moveTo(s * 1.6, 0);
    ctx.quadraticCurveTo(0, -s, -s * 0.8, 0);
    ctx.quadraticCurveTo(0, s, s * 1.6, 0);
  } else if (q.kind === "shard") {
    ctx.moveTo(0, -s);
    ctx.lineTo(s * 0.7, s * 0.6);
    ctx.lineTo(-s * 0.6, s * 0.4);
  } else if (q.kind === "bubble") {
    ctx.arc(0, 0, s * 0.8, 0, TAU);
    ctx.strokeStyle = rgba(col, 1);
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.fillStyle = rgba(WHITE, 0.7);
    ctx.beginPath();
    ctx.arc(-s * 0.3, -s * 0.3, s * 0.22, 0, TAU);
  } else if (q.kind === "feather" || q.kind === "leaf" || q.kind === "petal") {
    const l = q.kind === "petal" ? s * 0.8 : s;
    ctx.moveTo(-l, 0);
    ctx.quadraticCurveTo(0, -l * (q.kind === "feather" ? 0.32 : 0.55), l, 0);
    ctx.quadraticCurveTo(0, l * (q.kind === "feather" ? 0.32 : 0.55), -l, 0);
  }
  ctx.fill();
  if (q.kind === "shard" || q.kind === "leaf" || q.kind === "feather") {
    ctx.strokeStyle = rgba(q.kind === "shard" ? mix(col, WHITE, 0.6) : mix(col, [20, 30, 20], 0.35), 0.8);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-s * 0.8, 0);
    ctx.lineTo(s * 0.8, 0);
    ctx.stroke();
  }
  ctx.restore();
}

// ------------------------------------------------------------------ shared strokes
type XY = [number, number];
const quad = (a: { x: number; y: number }, c: { x: number; y: number }, b: { x: number; y: number }, u: number): XY => {
  const m = 1 - u;
  return [m * m * a.x + 2 * m * u * c.x + u * u * b.x, m * m * a.y + 2 * m * u * c.y + u * u * b.y];
};
const enemyMode = (r: VfxRecipe) => r.targetMode === "single-enemy" || r.targetMode === "all-enemies";
const isRing = (id: VfxSpriteId) => SPRITE_META[id].flat === true || id === "thalune-halo" || id === "briaroth-ward";

/** Tapered additive ribbon through `pts` (index 0 is the head). `profile` maps 0..1 along the strip to width. */
function drawRibbon(f: Frame, pts: XY[], width: number, alpha: number, profile = (v: number) => (1 - v) ** 1.15): void {
  const n = pts.length;
  if (n < 2 || alpha <= 0.01) return;
  const { ctx } = f;
  const left: XY[] = [];
  const right: XY[] = [];
  for (let i = 0; i < n; i += 1) {
    const [x0, y0] = pts[Math.max(0, i - 1)];
    const [x2, y2] = pts[Math.min(n - 1, i + 1)];
    const l = Math.hypot(x2 - x0, y2 - y0) || 1;
    const w = width * 0.5 * profile(i / (n - 1));
    left.push([pts[i][0] - ((y2 - y0) / l) * w, pts[i][1] + ((x2 - x0) / l) * w]);
    right.push([pts[i][0] + ((y2 - y0) / l) * w, pts[i][1] - ((x2 - x0) / l) * w]);
  }
  const grad = ctx.createLinearGradient(pts[0][0], pts[0][1], pts[n - 1][0], pts[n - 1][1]);
  grad.addColorStop(0, rgba(f.C, alpha));
  grad.addColorStop(0.3, rgba(f.S, alpha * 0.85));
  grad.addColorStop(1, rgba(f.P, 0));
  ctx.globalCompositeOperation = "lighter";
  ctx.globalAlpha = 1;
  ctx.fillStyle = grad;
  ctx.beginPath();
  left.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  for (let i = n - 1; i >= 0; i -= 1) ctx.lineTo(right[i][0], right[i][1]);
  ctx.closePath();
  ctx.fill();
}

function strokePath(ctx: CanvasRenderingContext2D, pts: XY[], layers: readonly (readonly [number, RGB, number])[], alpha: number): void {
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.globalAlpha = 1;
  for (const [lw, c, a] of layers) {
    ctx.lineWidth = lw;
    ctx.strokeStyle = rgba(c, a * alpha);
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.stroke();
  }
}

function drawStarburst(f: Frame, x: number, y: number, R: number, spin: number, a: number): void {
  if (a <= 0.01 || R <= 1) return;
  const { ctx } = f;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(spin);
  ctx.globalCompositeOperation = "lighter";
  ctx.globalAlpha = 1;
  for (let i = 0; i < 8; i += 1) {
    const an = (i * TAU) / 8;
    const len = R * (i % 2 ? 0.5 : 1);
    ctx.fillStyle = rgba(i % 2 ? f.S : f.C, a * 0.85);
    ctx.beginPath();
    ctx.moveTo(Math.cos(an) * len, Math.sin(an) * len);
    ctx.lineTo(Math.cos(an + 1.4) * R * 0.09, Math.sin(an + 1.4) * R * 0.09);
    ctx.lineTo(Math.cos(an - 1.4) * R * 0.09, Math.sin(an - 1.4) * R * 0.09);
    ctx.fill();
  }
  drawGlow(ctx, f.C, 0, 0, R * 0.7, a);
  ctx.restore();
}

/** Procedural projectile head styled by the recipe's particle kind (fireball, water orb, rock, leaf, feather). */
function drawHead(f: Frame, x: number, y: number, rad: number, rot: number, alpha: number): void {
  const { ctx } = f;
  const kind = f.r.particleKind;
  ctx.globalCompositeOperation = "lighter";
  drawGlow(ctx, f.P, x, y, rad * 3.2, alpha * 0.55);
  drawGlow(ctx, f.S, x, y, rad * 1.9, alpha * 0.85);
  drawGlow(ctx, f.C, x, y, rad * 1.05, alpha);
  if (kind !== "shard" && kind !== "leaf" && kind !== "feather" && kind !== "petal" && kind !== "rune") return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.globalCompositeOperation = "source-over";
  ctx.globalAlpha = clamp01(alpha);
  ctx.fillStyle = rgba(kind === "shard" ? mix(f.P, [58, 46, 36], 0.35) : f.P, 1);
  ctx.beginPath();
  if (kind === "shard") {
    ctx.moveTo(-rad, -rad * 0.4);
    ctx.lineTo(rad * 0.2, -rad);
    ctx.lineTo(rad, rad * 0.1);
    ctx.lineTo(-rad * 0.1, rad * 0.9);
  } else {
    ctx.moveTo(-rad * 1.5, 0);
    ctx.quadraticCurveTo(0, -rad * 0.75, rad * 1.5, 0);
    ctx.quadraticCurveTo(0, rad * 0.75, -rad * 1.5, 0);
  }
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = rgba(f.C, 0.85);
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.restore();
}

/** Painted impact composition (primary) plus an optional floor ring (secondary), elastic pop then fade. */
function drawImpactSprite(f: Frame, pt: Pt, at: number, scale = 1, useSecondary = true): void {
  const age = f.t - at;
  const a = age < 0 ? 0 : env(f.t, at, at + 600, 20, 320);
  if (a <= 0.01) return;
  const pop = 0.55 + 0.5 * elastic(seg(age, 0, 340));
  const place = (id: VfxSpriteId, mul: number, alpha: number, floor: boolean) => {
    const m = SPRITE_META[id];
    const atFloor = m.anchor !== "center" || (floor && m.flat === true);
    paint(f, id, pt.x, atFloor ? groundY(pt) + (m.anchor === "ground" ? pt.s * 0.04 : 0) : pt.y, pt.s * mul * f.k * pop * scale, {
      alpha,
      tilt: m.flat ? (floor ? 0.36 : 0.62) : undefined,
      rot: m.flat ? age * 0.0025 : 0,
      anchor: atFloor && m.anchor !== "ground" ? "center" : undefined,
    });
  };
  place(f.r.spritePrimary, 1.25, a, false);
  if (useSecondary && f.r.spriteSecondary) place(f.r.spriteSecondary, 1.5, a * 0.85, true);
}

// ------------------------------------------------------------------ phase 1, contrast, impacts, flash
function drawAnticipation(f: Frame): void {
  const { ctx, t, dur, W, H, O, src } = f;
  const vig = env(t, 0, dur, dur * 0.2, dur * 0.35) * (f.ultra ? 0.42 : f.rare || f.ex ? 0.34 : 0.2);
  if (vig > 0.01) {
    const g = ctx.createRadialGradient(W / 2, H * 0.55, Math.min(W, H) * 0.25, W / 2, H * 0.55, Math.max(W, H) * 0.75);
    g.addColorStop(0, "rgba(10,6,20,0)");
    g.addColorStop(1, `rgba(10,6,20,${vig.toFixed(3)})`);
    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = 1;
    ctx.fillStyle = g;
    fillAll(f);
  }
  if (f.rare || f.ex || f.ultra) {
    const a = env(t, dur * 0.02, dur * 0.34, 60, 140);
    const rnd = makeRng(f.seed ^ Math.floor(t / 40));
    const rayCount = f.ultra ? 42 : 30;
    ctx.globalCompositeOperation = "lighter";
    for (let i = 0; a > 0.01 && i < rayCount; i += 1) {
      const an = rnd() * TAU;
      const r0 = O.s * (0.9 + rnd() * 0.6);
      const r1 = r0 + O.s * (0.8 + rnd() * 1.6);
      const rayCol = f.ultra ? (i % 3 === 0 ? f.P : i % 3 === 1 ? f.S : f.C) : i % 3 ? WHITE : f.S;
      strokePath(ctx, [[O.x + Math.cos(an) * r0, O.y + Math.sin(an) * r0], [O.x + Math.cos(an) * r1, O.y + Math.sin(an) * r1]], [[1 + rnd() * 2.2, rayCol, 0.35 + rnd() * 0.5]], a);
    }
  }
  const ca = env(t, 0, dur * 0.5, dur * 0.08, dur * 0.2);
  if (ca > 0.01) {
    const rr = O.s * 0.62 * easeOut(seg(t, 0, dur * 0.22)) * f.k;
    ctx.save();
    ctx.translate(O.x, groundY(O));
    ctx.scale(1, 0.32);
    ctx.globalCompositeOperation = "lighter";
    drawGlow(ctx, f.P, 0, 0, rr * 0.95, ca * 0.45);
    ctx.globalAlpha = 1;
    ctx.lineWidth = 3;
    ctx.strokeStyle = rgba(f.P, ca * 0.85);
    ctx.beginPath();
    ctx.arc(0, 0, rr, 0, TAU);
    ctx.stroke();
    if (f.ultra) {
      ctx.lineWidth = 2;
      ctx.strokeStyle = rgba(f.S, ca * 0.82);
      ctx.beginPath();
      ctx.arc(0, 0, rr * 1.18, 0, TAU);
      ctx.stroke();
    }
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = rgba(f.C, ca);
    ctx.beginPath();
    ctx.arc(0, 0, rr * 0.78, 0, TAU);
    for (let i = 0; i < 12; i += 1) {
      const an = t * 0.004 + (i * TAU) / 12;
      ctx.moveTo(Math.cos(an) * rr * 0.8, Math.sin(an) * rr * 0.8);
      ctx.lineTo(Math.cos(an) * rr * 0.98, Math.sin(an) * rr * 0.98);
    }
    ctx.stroke();
    ctx.restore();
  }
  const gEnd = dur * 0.24;
  if (t < gEnd + 160) {
    ctx.globalCompositeOperation = "lighter";
    for (const g of f.scene.gather) {
      const u = seg(t, g.d * gEnd, gEnd);
      if (u <= 0 || u >= 1) continue;
      const e = easeIn(u);
      const rad = src.s * g.r * (1 - e);
      const an = g.a + e * 1.6;
      const x = src.x + Math.cos(an) * rad;
      const y = src.y + Math.sin(an) * rad * 0.8;
      drawGlow(ctx, f.S, x, y, g.s * 3.2 * f.U, 1 - u * 0.4);
      drawGlow(ctx, WHITE, x, y, g.s * f.U, 0.9);
    }
    drawGlow(ctx, f.C, src.x, src.y, src.s * 0.38 * easeIn(seg(t, 0, gEnd)) + 1, env(t, 0, gEnd + 160, 80, 140) * 0.9);
  }
}

function drawContrast(f: Frame): void {
  const { ctx, t, dur } = f;
  const a = env(t, dur * 0.1, dur * 0.96, dur * 0.16, dur * 0.3) * 0.44;
  if (a < 0.01) return;
  ctx.globalCompositeOperation = "source-over";
  ctx.globalAlpha = 1;
  for (const p of [...f.T, f.src]) {
    const rr = p.s * 1.25 * f.k;
    const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, rr);
    g.addColorStop(0, `rgba(14,10,26,${a.toFixed(3)})`);
    g.addColorStop(0.6, `rgba(14,10,26,${(a * 0.55).toFixed(3)})`);
    g.addColorStop(1, "rgba(14,10,26,0)");
    ctx.fillStyle = g;
    ctx.fillRect(p.x - rr, p.y - rr, rr * 2, rr * 2);
  }
}

function drawImpacts(f: Frame): void {
  const { ctx, t } = f;
  const soft = !enemyMode(f.r);
  for (const hit of f.scene.impacts) {
    const age = t - hit.t;
    if (age < 0 || age > 640) continue;
    const { pt } = hit;
    for (let k = 0; k < (hit.big && !soft ? 2 : 1); k += 1) {
      const u = seg(age, k * 90, 430 + k * 90);
      if (u <= 0 || u >= 1) continue;
      const rr = pt.s * lerp(0.2, soft ? 1.1 : 1.55, easeOut(u)) * f.k;
      const a = (1 - u) ** 1.4 * (soft ? 0.6 : 1);
      ctx.save();
      ctx.translate(pt.x, groundY(pt) - pt.s * 0.04);
      ctx.scale(1, 0.3);
      ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha = 1;
      ctx.lineWidth = (soft ? 3 : 7) * (1 - u) + 1;
      ctx.strokeStyle = rgba(f.P, a * 0.75);
      ctx.beginPath();
      ctx.arc(0, 0, rr, 0, TAU);
      ctx.stroke();
      ctx.lineWidth = 2.2;
      ctx.strokeStyle = rgba(f.C, a);
      ctx.beginPath();
      ctx.arc(0, 0, rr, 0, TAU);
      ctx.stroke();
      ctx.restore();
    }
    const fa = (1 - seg(age, 0, 170)) ** 2 * (hit.big ? 1 : 0.6) * (soft ? 0.55 : 1);
    if (fa > 0.01) {
      ctx.globalCompositeOperation = "lighter";
      drawGlow(ctx, f.C, pt.x, pt.y, pt.s * 0.55 * f.k * (0.6 + 0.5 * seg(age, 0, 80)), fa * 0.42);
      drawGlow(ctx, f.S, pt.x, pt.y, pt.s * 0.95 * f.k, fa * 0.28);
    }
  }
}

/** Chromatic flash burst at the first impact: offset magenta and cyan blooms around a white core. */
function drawFlash(f: Frame): void {
  const first = f.scene.impacts[0];
  const age = first ? f.t - first.t : -1;
  if (!first || age < 0 || age > 150) return;
  const a = (1 - age / 150) ** 2 * (f.ultra ? 0.24 : !enemyMode(f.r) ? 0.08 : f.rare ? 0.20 : 0.14);
  const { ctx, W, H } = f;
  ctx.globalCompositeOperation = "lighter";
  ctx.globalAlpha = 1;
  const bands: readonly (readonly [number, RGB])[] = f.ultra
    ? [[-8, [245, 194, 66]], [8, [154, 123, 255]], [0, [255, 253, 245]]]
    : [[-7, [255, 60, 110]], [7, [60, 220, 255]], [0, WHITE]];
  for (const [dx, c] of bands) {
    const g = ctx.createRadialGradient(first.pt.x + dx * f.U, first.pt.y, 0, first.pt.x + dx * f.U, first.pt.y, Math.max(W, H) * 0.5);
    g.addColorStop(0, rgba(c, a));
    g.addColorStop(1, rgba(c, 0));
    ctx.fillStyle = g;
    fillAll(f);
  }
}

// ------------------------------------------------------------------ phase 2: delivery archetypes (part 1)
/** slash-sweep, twin-cross-slash, flurry-barrage: radial clip-wipe reveal, ghosts, white-hot spine, hit-stop. */
function drawSlashes(f: Frame): void {
  const { r, dt, imp, dir } = f;
  const painted = SPRITE_META[r.spritePrimary].slash === true;
  const count = r.archetype === "slash-sweep" ? 1 : r.archetype === "twin-cross-slash" ? Math.max(2, r.hitCount) : r.hitCount;
  const gap = r.archetype === "twin-cross-slash" ? 90 : 105;
  const flurry = r.archetype === "flurry-barrage";
  f.T.forEach((pt, ti) => {
    for (let i = 0; i < count; i += 1) {
      const s0 = imp - 120 + ti * 45 + i * gap;
      if (dt < s0) continue;
      const u = easeOut(seg(dt, s0, s0 + 160));
      const fade = 1 - seg(dt, s0 + 160 + HIT_STOP_MS + 60, s0 + 540);
      if (fade <= 0) continue;
      const size = pt.s * 1.6 * f.k * (flurry ? 0.78 : 1);
      const flip = (i % 2 === 1) !== (dir < 0);
      const rot = flurry ? (i - (count - 1) / 2) * 0.6 : i === 0 ? -0.08 : 0.18;
      const cx = pt.x + (flurry ? (i - (count - 1) / 2) * pt.s * 0.12 : 0);
      const cy = pt.y - pt.s * 0.04;
      const stretch = 1 + 0.24 * (1 - u);
      const wipe = (ctx: CanvasRenderingContext2D, w: number) => {
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, w * 0.78, 2.6, 2.6 - u * 3.7, true);
        ctx.closePath();
      };
      if (painted) {
        for (let g = 2; g >= 1; g -= 1) {
          paint(f, r.spritePrimary, cx, cy, size, { rot: rot - g * 0.2 * (flip ? -1 : 1), flip, alpha: fade * (0.38 / g) * u, sx: stretch, bloom: 0.38, clip: wipe });
        }
        paint(f, r.spritePrimary, cx, cy, size, { rot, flip, alpha: fade, sx: stretch, clip: wipe });
      }
      drawSpine(f, cx, cy, size, rot, flip, u, fade, painted);
      const impactId = painted ? r.spriteSecondary : r.spritePrimary;
      if (impactId) {
        const ia = env(dt, s0 + 130, s0 + 620, 30, 280);
        const m = SPRITE_META[impactId];
        paint(f, impactId, pt.x, m.anchor === "center" ? pt.y : groundY(pt), pt.s * 1.1 * f.k * (0.65 + 0.45 * easeOut(seg(dt, s0 + 130, s0 + 300))), { alpha: ia * 0.9, tilt: m.flat ? 0.5 : undefined });
      }
    }
  });
}

/** White-hot Bezier arc spine on top of a slash; for non-slash sprites it also paints a procedural crescent. */
function drawSpine(f: Frame, x: number, y: number, w: number, rot: number, flip: boolean, u: number, alpha: number, painted: boolean): void {
  if (u <= 0.01 || alpha <= 0.01) return;
  const { ctx } = f;
  const a = { x: -0.38 * w, y: 0.3 * w };
  const c = { x: 0.28 * w, y: 0.26 * w };
  const b = { x: 0.3 * w, y: -0.34 * w };
  const pts: XY[] = [];
  for (let i = 0; i <= 20; i += 1) pts.unshift(quad(a, c, b, (i / 20) * u));
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.scale(flip ? -1 : 1, 1);
  if (!painted) drawRibbon(f, pts, w * 0.2, alpha, (v) => Math.sin(Math.PI * clamp01(v)) ** 0.7);
  ctx.globalCompositeOperation = "lighter";
  strokePath(ctx, pts, [[6 * f.U, f.P, 0.5], [3 * f.U, f.S, 0.8], [1.3 * f.U, WHITE, 1]], alpha);
  ctx.restore();
}

/** Living plasma ray: scrolling sinusoidal edges, flickering core layers, helical threads, flare and corona. */
function drawBeam(f: Frame): void {
  const { ctx, t, imp, r } = f;
  const time = t / 1000;
  f.T.forEach((pt, i) => {
    const st = imp - 150 + i * 40;
    const grow = easeOut(seg(t, st, st + 150));
    const life = env(t, st, imp + f.dur * 0.22 + 120 + i * 40, 60, 200);
    if (life <= 0.01) return;
    const { x: sx, y: sy } = f.src;
    const tx = pt.x;
    const ty = pt.y - pt.s * 0.05;
    const L = Math.hypot(tx - sx, ty - sy) * grow;
    const bw = (r.beamWidth ?? 14) * f.k * f.U * (0.75 + 0.25 * life);
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(Math.atan2(ty - sy, tx - sx));
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = 1;
    const steps = Math.max(8, Math.round(L / 10));
    ([[2.3, f.P, 0.3], [1.45, f.S, 0.5], [0.82, f.C, 0.75], [0.3, WHITE, 0.95]] as const).forEach(([m, col, al], li) => {
      const half = bw * m * 0.5 * life * (0.92 + 0.08 * Math.sin(time * 90 + li));
      ctx.fillStyle = rgba(col, al * life);
      ctx.beginPath();
      for (let s = 0; s <= steps; s += 1) {
        const x = (s / steps) * L;
        ctx.lineTo(x, -half * Math.min(1, x / (bw * 1.5 + 1)) * (1 + 0.2 * Math.sin(x * 0.04 - time * 26 + li)));
      }
      for (let s = steps; s >= 0; s -= 1) {
        const x = (s / steps) * L;
        ctx.lineTo(x, half * Math.min(1, x / (bw * 1.5 + 1)) * (1 + 0.2 * Math.sin(x * 0.045 - time * 24 + li * 1.7)));
      }
      ctx.closePath();
      ctx.fill();
    });
    for (let h = 0; h < 2; h += 1) {
      const pts: XY[] = [];
      for (let x = 0; x <= L; x += 6) pts.push([x, Math.sin(x * 0.05 - time * 18 + h * Math.PI) * bw * 0.75 * life]);
      strokePath(ctx, pts, [[1.6 * f.U, h ? f.C : f.S, 0.8]], life);
    }
    for (let b = 0; b < 6; b += 1) drawGlow(ctx, f.C, (time * 900 + (b * L) / 6) % Math.max(1, L), 0, bw * 0.9, 0.55 * life);
    ctx.restore();
    drawStarburst(f, sx, sy, f.src.s * 0.42 * f.k * (0.85 + 0.15 * Math.sin(time * 40)), time * 2.4, life);
    paint(f, r.spritePrimary, sx, sy, f.src.s * 0.55 * f.k, { anchor: "center", rot: isRing(r.spritePrimary) ? time * 3 : 0, alpha: life * 0.7, tilt: SPRITE_META[r.spritePrimary].flat ? 0.6 : undefined });
    if (grow > 0.97) {
      const sec = r.spriteSecondary ?? r.spritePrimary;
      const m = SPRITE_META[sec];
      paint(f, sec, tx, m.anchor === "center" ? ty : groundY(pt), pt.s * 1.3 * f.k * (0.92 + 0.12 * Math.sin(time * 30)), { alpha: life, rot: isRing(sec) ? time * 1.2 : 0, tilt: m.flat ? 0.55 : undefined });
      drawGlow(ctx, f.C, tx, ty, bw * 2.2, life * 0.8);
    }
  });
}

/** Recursive midpoint displacement with branches; `out` receives the main polyline after its start point. */
function bolt(rnd: () => number, x1: number, y1: number, x2: number, y2: number, disp: number, depth: number, out: XY[], branches: XY[][] | null): void {
  if (depth === 0) {
    out.push([x2, y2]);
    return;
  }
  const l = Math.hypot(x2 - x1, y2 - y1) || 1;
  const o = (rnd() - 0.5) * disp;
  const mx = (x1 + x2) / 2 - ((y2 - y1) / l) * o;
  const my = (y1 + y2) / 2 + ((x2 - x1) / l) * o;
  if (branches && depth >= 3 && rnd() < 0.3) {
    const br: XY[] = [[mx, my]];
    bolt(rnd, mx, my, mx + (x2 - x1) * 0.5 + (rnd() - 0.5) * l * 0.4, my + (y2 - y1) * 0.5, disp * 0.5, depth - 2, br, null);
    branches.push(br);
  }
  bolt(rnd, x1, y1, mx, my, disp * 0.55, depth - 1, out, branches);
  bolt(rnd, mx, my, x2, y2, disp * 0.55, depth - 1, out, branches);
}

function drawLightning(f: Frame): void {
  const { ctx, t, imp, r } = f;
  const bucket = Math.floor(t / 45);
  const layers = (k: number) => [[9 * k, f.P, 0.3], [4 * k, f.S, 0.65], [1.6 * k, WHITE, 1]] as const;
  f.T.forEach((pt, ti) => {
    const vis = env(t, imp - 90 + ti * 50, imp + 430 + ti * 50, 20, 160);
    if (vis <= 0.01) return;
    const flick = (bucket + ti) % 3 === 2 ? 0.35 : 1;
    const rnd = makeRng(f.seed ^ (bucket * 7919 + ti * 104729));
    const gx = pt.x;
    const gy = groundY(pt) - pt.s * 0.1;
    const sx = gx + (rnd() - 0.5) * pt.s * 0.8;
    const main: XY[] = [[sx, -10]];
    const branches: XY[][] = [];
    bolt(rnd, sx, -10, gx, gy, pt.s * 0.9, 6, main, branches);
    ctx.globalCompositeOperation = "lighter";
    strokePath(ctx, main, layers(f.U), vis * flick);
    branches.forEach((b) => strokePath(ctx, b, layers(f.U * 0.6), vis * flick * 0.6));
    const cm: XY[] = [[f.src.x, f.src.y]];
    bolt(rnd, f.src.x, f.src.y, pt.x, pt.y, pt.s * 0.5, 5, cm, null);
    strokePath(ctx, cm, layers(f.U * 0.7), vis * flick * 0.7);
    const size = pt.s * 1.5 * f.k;
    const img = spriteImage(r.spritePrimary);
    if (img) {
      for (const [dx, hex] of [[-4, "#FF3C78"], [4, "#3CE6FF"]] as const) {
        const tc = tintedSprite(r.spritePrimary, img, hex);
        ctx.globalAlpha = 0.35 * vis * flick;
        if (tc) ctx.drawImage(tc, gx - size / 2 + dx * f.U, groundY(pt) + pt.s * 0.06 - size, size, size);
      }
    }
    paint(f, r.spritePrimary, gx, groundY(pt) + pt.s * 0.06, size, { alpha: vis * (0.6 + 0.4 * flick) });
    for (let g = 0; g < 3; g += 1) {
      const y0 = groundY(pt) + pt.s * 0.04;
      const arc: XY[] = [[gx, y0]];
      bolt(rnd, gx, y0, gx + (rnd() - 0.5) * pt.s * 1.4, y0 + pt.s * (0.02 + rnd() * 0.1), pt.s * 0.18, 4, arc, null);
      strokePath(ctx, arc, layers(f.U * 0.5), vis * flick * 0.6);
    }
    if (r.spriteSecondary) paint(f, r.spriteSecondary, pt.x, pt.y, pt.s * 1.2 * f.k, { alpha: env(t, imp, imp + 400, 30, 200) * 0.8, rot: -0.2 });
  });
  const sky = env(t, imp - 90, imp + 70, 10, 120) * 0.22;
  if (sky > 0.01) {
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = 1;
    ctx.fillStyle = rgba(mix(f.S, WHITE, 0.6), sky);
    fillAll(f);
  }
}

/** comet-dash: curved Bezier flight (or a loop round the caster, or hops through every foe) with a ribbon trail. */
function drawComet(f: Frame): void {
  const { t, imp, r } = f;
  const self = r.targetMode === "self";
  const legs = self ? [f.O] : f.T;
  legs.forEach((pt, i) => {
    const arrive = imp + i * 110;
    const launch = i === 0 ? arrive - 300 : arrive - 110;
    const from = i === 0 ? f.src : legs[i - 1];
    const dist = Math.hypot(pt.x - from.x, pt.y - from.y);
    const ctrl = { x: (from.x + pt.x) / 2, y: Math.min(from.y, pt.y) - dist * (r.targetMode === "ally" ? 0.42 : 0.22) };
    const path = (u: number): XY => {
      if (!self) return quad(from, ctrl, { x: pt.x, y: pt.y - pt.s * 0.05 }, u);
      const an = -Math.PI / 2 + u * TAU * 1.15 * f.dir;
      return [pt.x + Math.cos(an) * pt.s * 0.62, pt.y - pt.s * 0.05 + Math.sin(an) * pt.s * 0.3];
    };
    const st = self ? imp - 380 : launch;
    const span = self ? 520 : arrive - launch;
    const u = seg(t, st, st + span);
    const vis = env(t, st, st + span + 90, 30, 110);
    if (u > 0 && vis > 0.01) {
      const e = self ? easeInOut(u) : easeIn(u) * 0.35 + u * 0.65;
      const trail: XY[] = [];
      for (let k = 0; k < 16; k += 1) trail.push(path(Math.max(0, e - k * 0.03)));
      drawRibbon(f, trail, pt.s * 0.24 * f.k, vis * 0.95);
      drawHead(f, trail[0][0], trail[0][1], pt.s * 0.12 * f.k, t * 0.012, vis);
      const rnd = makeRng(f.seed + i * 31);
      for (let k = 0; k < 18; k += 1) {
        const su = k / 18;
        const age = (e - su) * span;
        if (su > e || age > 380) continue;
        const [px, py] = path(su);
        drawGlow(f.ctx, f.S, px + (rnd() - 0.5) * 9, py + (rnd() - 0.5) * 9 + age * 0.03, 3 * f.U * (2 - age / 380), (1 - age / 380) * 0.7);
      }
    }
    if (!self) drawImpactSprite(f, pt, arrive);
  });
  if (self) drawImpactSprite(f, f.O, imp + 140, 0.9);
}

/** projectile-volley: hitCount glowing lances per target on varied arcs, each with its own trail and burst. */
function drawVolley(f: Frame): void {
  const { t, imp, r } = f;
  let idx = 0;
  f.T.forEach((pt, ti) => {
    for (let h = 0; h < r.hitCount; h += 1, idx += 1) {
      const arrive = imp + ti * 45 + h * 105;
      const launch = arrive - 280;
      const rnd = makeRng(f.seed + idx * 977);
      const off = (rnd() - 0.5) * pt.s * 0.3;
      const to = { x: pt.x + off * 0.4, y: pt.y + off * 0.5, s: pt.s };
      const ctrl = { x: (f.src.x + to.x) / 2, y: (f.src.y + to.y) / 2 - Math.abs(to.x - f.src.x) * (idx % 2 ? 1 : -0.4) * (0.12 + rnd() * 0.2) };
      const u = seg(t, launch, arrive);
      const vis = env(t, launch, arrive + 60, 20, 60);
      if (u > 0 && vis > 0.01) {
        const trail: XY[] = [];
        for (let k = 0; k < 12; k += 1) trail.push(quad(f.src, ctrl, to, Math.max(0, u - k * 0.045)));
        drawRibbon(f, trail, pt.s * 0.1 * f.k, vis * 0.9);
        drawHead(f, trail[0][0], trail[0][1], pt.s * 0.065 * f.k, Math.atan2(trail[0][1] - trail[1][1], trail[0][0] - trail[1][0]), vis);
      }
      drawImpactSprite(f, to, arrive, h === r.hitCount - 1 ? 0.85 : 0.55, h === r.hitCount - 1);
    }
  });
}

/** sky-meteor: accelerating diagonal plunge from the sky with a blazing ribbon, then the painted crater burst. */
function drawMeteor(f: Frame): void {
  const { t, imp, dir } = f;
  f.T.forEach((pt, i) => {
    const arrive = imp + i * 45;
    const u = seg(t, arrive - 300, arrive);
    if (u > 0 && u < 1) {
      const gx = pt.x;
      const gy = groundY(pt) - pt.s * 0.14;
      const sx = gx - 160 * dir * f.U;
      const e = easeIn(u);
      const trail: XY[] = [];
      for (let k = 0; k < 14; k += 1) {
        const uu = Math.max(0, e - k * 0.05);
        trail.push([lerp(sx, gx, uu), lerp(-60, gy, uu)]);
      }
      drawRibbon(f, trail, pt.s * 0.42 * f.k, 1);
      drawHead(f, trail[0][0], trail[0][1], pt.s * 0.16 * f.k, t * 0.02, 1);
    }
    drawImpactSprite(f, pt, arrive, 1.1);
  });
}


// ------------------------------------------------------------------ phase 2: delivery archetypes (part 2)
/** ground-eruption: cracking ground fissure, elastic rising crystal/thorn/fire pillar + optional quake disc. */
function drawGroundEruption(f: Frame): void {
  const { ctx, t, imp, r } = f;
  f.T.forEach((pt, i) => {
    const at = imp + i * 55;
    const pre = env(t, at - 220, at + 140, 80, 120);
    const gy = groundY(pt) + pt.s * 0.04;
    if (pre > 0.01) {
      ctx.save();
      ctx.translate(pt.x, gy);
      ctx.scale(1, 0.32);
      ctx.globalCompositeOperation = "lighter";
      drawGlow(ctx, f.P, 0, 0, pt.s * 0.9 * f.k * easeOut(seg(t, at - 220, at)), pre * 0.85);
      ctx.strokeStyle = rgba(f.C, pre);
      ctx.lineWidth = 2.6 * f.U;
      for (let k = 0; k < 6; k += 1) {
        const an = (k * TAU) / 6 + 0.3;
        const len = pt.s * (0.45 + 0.35 * ((k * 7) % 3) * 0.3) * easeOut(seg(t, at - 180, at));
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(an) * len * 0.55, Math.sin(an) * len * 0.55);
        ctx.lineTo(Math.cos(an + 0.16) * len, Math.sin(an + 0.16) * len);
        ctx.stroke();
      }
      ctx.restore();
    }
    const vis = env(t, at - 50, at + 680, 90, 260);
    if (vis <= 0.01) return;
    const rise = elastic(seg(t, at - 50, at + 210));
    const size = pt.s * 1.48 * f.k;
    const wob = 1 + 0.04 * Math.sin(t * 0.025 + i);
    paint(f, r.spritePrimary, pt.x, gy, size, {
      anchor: "ground",
      alpha: vis,
      sx: (0.72 + 0.32 * Math.min(1.15, rise)) * wob,
      sy: Math.max(0.08, rise),
      clip: (c, w, h) => {
        c.rect(-w * 0.7, -h * Math.min(1.15, rise), w * 1.4, h * Math.min(1.15, rise) + 8);
      },
    });
    if (r.spriteSecondary) {
      const m = SPRITE_META[r.spriteSecondary];
      paint(f, r.spriteSecondary, pt.x, gy, pt.s * 1.65 * f.k * (0.65 + 0.45 * easeOut(seg(t, at, at + 240))), {
        anchor: m.anchor === "ground" ? "ground" : "center",
        alpha: vis * 0.88,
        tilt: m.flat ? 0.36 : undefined,
      });
    }
  });
}

/** tidal-wave: rushing sweeping wave surge surging across the enemy side with cresting foam and spray. */
function drawTidalWave(f: Frame): void {
  const { t, imp, r, dir } = f;
  const startX = lerp(f.O.x, f.T[0].x, 0.35);
  const endX = f.T[f.T.length - 1].x + f.T[0].s * 0.55 * dir;
  const baseY = groundY(f.T[0]) + f.T[0].s * 0.06;
  const u = seg(t, imp - 240, imp + 460);
  const vis = env(t, imp - 240, imp + 640, 120, 260);
  if (vis > 0.01) {
    const x = lerp(startX, endX, easeInOut(u));
    const swell = 0.7 + 0.48 * Math.sin(Math.min(1, u * 1.25) * Math.PI);
    const size = f.T[0].s * 1.85 * f.k;
    paint(f, r.spritePrimary, x - dir * size * 0.16, baseY, size * 0.86, {
      anchor: "ground",
      flip: dir < 0,
      alpha: vis * 0.42,
      sx: 1.15,
      sy: swell * 0.85,
      bloom: 0.34,
    });
    paint(f, r.spritePrimary, x, baseY, size, {
      anchor: "ground",
      flip: dir < 0,
      alpha: vis,
      sx: 1 + 0.14 * Math.sin(t * 0.018),
      sy: Math.max(0.55, swell),
    });
  }
  f.T.forEach((pt, i) => {
    if (r.spriteSecondary) {
      const hitAt = imp + i * 70;
      const a = env(t, hitAt, hitAt + 520, 40, 240);
      paint(f, r.spriteSecondary, pt.x, pt.y, pt.s * 1.25 * f.k * (0.7 + 0.35 * easeOut(seg(t, hitAt, hitAt + 200))), {
        alpha: a * 0.85,
        rot: (t - hitAt) * 0.002 * dir,
      });
    }
  });
}

/** cyclone-vortex: spinning towering whirlwind traveling or anchoring across target(s) with orbiting wind ribbons. */
function drawCyclone(f: Frame): void {
  const { ctx, t, imp, r, dir } = f;
  const time = t / 1000;
  f.T.forEach((pt, i) => {
    const at = imp - 120 + i * 65;
    const vis = env(t, at, at + 780, 110, 260);
    if (vis <= 0.01) return;
    const grow = elastic(seg(t, at, at + 260));
    const gy = groundY(pt) + pt.s * 0.05;
    const sway = Math.sin(time * 16 + i) * pt.s * 0.06;
    const size = pt.s * 1.65 * f.k;
    if (r.spritePrimary === "ultra-vortex") {
      paint(f, r.spritePrimary, pt.x + sway, pt.y, size, {
        anchor: "center",
        alpha: vis,
        rot: time * 2.6 * dir,
        sx: 0.72 + 0.34 * grow,
        sy: Math.max(0.2, grow),
        gleam: seg(t, at + 120, at + 620),
        gleamAlpha: 0.62,
      });
    } else {
      paint(f, r.spritePrimary, pt.x + sway, gy, size, {
        anchor: "ground",
        alpha: vis,
        sx: (0.72 + 0.34 * grow) * (1 + 0.08 * Math.sin(time * 22 + i)),
        sy: Math.max(0.2, grow),
        flip: Math.floor(t / 130 + i) % 2 === 1 && r.spritePrimary === "zephyrn-cyclone" ? false : dir < 0,
      });
    }
    // Swirling 3D helical wind ribbons climbing up the vortex
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (let ring = 0; ring < 3; ring += 1) {
      const prog = ((time * 1.8 + ring * 0.33) % 1);
      const ry = gy - prog * pt.s * 1.35;
      const rx = pt.s * (0.28 + prog * 0.45) * f.k;
      ctx.save();
      ctx.translate(pt.x + sway * (1 - prog * 0.5), ry);
      ctx.scale(1, 0.28);
      ctx.rotate(time * 7 * dir + ring * 2.1);
      ctx.strokeStyle = rgba(ring === 0 ? f.C : f.S, vis * (1 - prog) * 0.85);
      ctx.lineWidth = 3.2 * f.U;
      ctx.beginPath();
      ctx.arc(0, 0, rx, 0, Math.PI * 1.45);
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
    if (r.spriteSecondary) {
      const m = SPRITE_META[r.spriteSecondary];
      paint(f, r.spriteSecondary, pt.x, m.anchor === "ground" ? gy : pt.y, pt.s * 1.2 * f.k, {
        alpha: vis * 0.72,
        rot: m.flat ? time * 3.5 * dir : 0,
        tilt: m.flat ? 0.38 : undefined,
      });
    }
  });
}

/** wing-unfurl: dramatic symmetrical phoenix/gale wings literally flapping open with radiant lift & feathers. */
function drawWingUnfurl(f: Frame): void {
  const { ctx, t, imp, r } = f;
  const time = t / 1000;
  f.T.forEach((pt, i) => {
    const at = imp - 180 + i * 50;
    const vis = env(t, at, at + 880, 120, 280);
    if (vis <= 0.01) return;
    const open = elastic(seg(t, at, at + 280));
    const flap = 1 + 0.1 * Math.sin((t - at) * 0.015);
    const lift = Math.sin((t - at) * 0.012) * pt.s * 0.05;
    const cy = pt.y - pt.s * 0.14 + lift;
    const size = pt.s * 2.05 * f.k;
    // Radiant ascending pillar of sunlight/wind behind the wings
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    const colW = pt.s * 0.78 * f.k;
    const g = ctx.createLinearGradient(pt.x, groundY(pt), pt.x, cy - pt.s * 0.9);
    g.addColorStop(0, rgba(f.P, vis * 0.38));
    g.addColorStop(0.55, rgba(f.C, vis * 0.28));
    g.addColorStop(1, rgba(f.C, 0));
    ctx.fillStyle = g;
    ctx.fillRect(pt.x - colW / 2, cy - pt.s * 0.9, colW, pt.s * 1.55);
    ctx.restore();
    // Main flapping painted wings
    paint(f, r.spritePrimary, pt.x, cy, size, {
      anchor: "center",
      alpha: vis,
      sx: Math.max(0.14, open * flap),
      sy: 0.78 + 0.25 * open,
      gleam: seg(t, at + 160, at + 560),
      gleamAlpha: 0.65,
    });
    if (r.spriteSecondary) {
      const m = SPRITE_META[r.spriteSecondary];
      paint(f, r.spriteSecondary, pt.x, m.anchor === "ground" ? groundY(pt) : pt.y + pt.s * 0.18, pt.s * 1.45 * f.k * open, {
        anchor: m.anchor === "ground" ? "ground" : "center",
        alpha: vis * 0.8,
        tilt: m.flat ? 0.38 : undefined,
        rot: m.flat ? time * 2.2 : 0,
      });
    }
  });
}

/** halo-bloom: 3D tilted spinning solar/ocean/nature halo ring + ascending healing/blessing light rays. */
function drawHalo(f: Frame): void {
  const { ctx, t, imp, r } = f;
  const time = t / 1000;
  f.T.forEach((pt, i) => {
    const at = imp - 180 + i * 55;
    const vis = env(t, at, at + 880, 120, 280);
    if (vis <= 0.01) return;
    const open = elastic(seg(t, at, at + 260));
    const gy = groundY(pt) - pt.s * 0.04;
    // Soft vertical blessing shaft
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    const shaftW = pt.s * 0.9 * f.k * open;
    const grad = ctx.createLinearGradient(pt.x, gy, pt.x, pt.y - pt.s * 0.85);
    grad.addColorStop(0, rgba(f.P, vis * 0.42));
    grad.addColorStop(0.5, rgba(f.S, vis * 0.26));
    grad.addColorStop(1, rgba(f.C, 0));
    ctx.fillStyle = grad;
    ctx.fillRect(pt.x - shaftW / 2, pt.y - pt.s * 0.85, shaftW, pt.s * 1.3);
    ctx.restore();
    // Primary tilted spinning halo around target feet/body
    const m = SPRITE_META[r.spritePrimary];
    paint(f, r.spritePrimary, pt.x, m.anchor === "ground" ? gy : pt.y - pt.s * 0.08, pt.s * 1.6 * f.k * open, {
      anchor: m.anchor === "ground" ? "ground" : "center",
      alpha: vis,
      tilt: m.flat ? 0.52 : undefined,
      rot: m.flat ? time * 2.1 : Math.sin(time * 4) * 0.08,
      gleam: seg(t, at + 120, at + 600),
      gleamAlpha: 0.6,
    });
    // Overhead crown ring accent
    if (r.spriteSecondary) {
      const sm = SPRITE_META[r.spriteSecondary];
      paint(f, r.spriteSecondary, pt.x, sm.anchor === "ground" ? gy : pt.y - pt.s * 0.28, pt.s * 1.25 * f.k * open, {
        anchor: sm.anchor === "ground" ? "ground" : "center",
        alpha: vis * 0.85,
        tilt: sm.flat ? 0.42 : undefined,
        rot: sm.flat ? -time * 2.6 : 0,
      });
    }
  });
}

/** dome-shield: elastic snap-in protective crystal/runic barrier dome with sweeping diagonal specular sheen. */
function drawShield(f: Frame): void {
  const { ctx, t, imp, r } = f;
  f.T.forEach((pt, i) => {
    const at = imp - 160 + i * 50;
    const vis = env(t, at, at + 880, 90, 260);
    if (vis <= 0.01) return;
    const snap = elastic(seg(t, at, at + 240));
    const pulse = 1 + 0.03 * Math.sin((t - at) * 0.02);
    const gy = groundY(pt) + pt.s * 0.06;
    const m = SPRITE_META[r.spritePrimary];
    paint(f, r.spritePrimary, pt.x, m.anchor === "ground" ? gy : pt.y, pt.s * 1.56 * f.k * snap * pulse, {
      anchor: m.anchor === "ground" ? "ground" : "center",
      alpha: vis,
      gleam: seg(t, at + 140, at + 580),
      gleamAlpha: 0.78,
    });
    // Pulsing crisp protective outer arc
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    ctx.strokeStyle = rgba(f.C, vis * 0.7);
    ctx.lineWidth = 2.6 * f.U;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y + pt.s * 0.04, pt.s * 0.72 * f.k * snap, Math.PI * 1.05, Math.PI * 1.95);
    ctx.stroke();
    ctx.restore();
    if (r.spriteSecondary) {
      const sm = SPRITE_META[r.spriteSecondary];
      paint(f, r.spriteSecondary, pt.x, gy - pt.s * 0.04, pt.s * 1.55 * f.k * snap, {
        anchor: sm.anchor === "ground" ? "ground" : "center",
        alpha: vis * 0.7,
        tilt: sm.flat ? 0.36 : undefined,
        rot: sm.flat ? t * 0.0018 : 0,
      });
    }
  });
}

/** hex-curse: sinister arcane sigil rotating beneath/over target + tightening dark pulse & rising venom/rune wisps. */
function drawHex(f: Frame): void {
  const { ctx, t, imp, r } = f;
  const time = t / 1000;
  f.T.forEach((pt, i) => {
    const at = imp - 140 + i * 60;
    const vis = env(t, at, at + 820, 100, 260);
    if (vis <= 0.01) return;
    const open = easeOut(seg(t, at, at + 220));
    const snap = 1 - 0.14 * easeOut(seg(t, at + 220, at + 420));
    const gy = groundY(pt) - pt.s * 0.02;
    // Dark arcane contrast pool under target
    ctx.save();
    ctx.translate(pt.x, gy);
    ctx.scale(1, 0.36);
    ctx.globalCompositeOperation = "source-over";
    const dg = ctx.createRadialGradient(0, 0, 0, 0, 0, pt.s * 0.9 * f.k);
    dg.addColorStop(0, `rgba(18,8,34,${(vis * 0.65).toFixed(3)})`);
    dg.addColorStop(1, "rgba(18,8,34,0)");
    ctx.fillStyle = dg;
    ctx.fillRect(-pt.s, -pt.s, pt.s * 2, pt.s * 2);
    ctx.restore();
    const m = SPRITE_META[r.spritePrimary];
    paint(f, r.spritePrimary, pt.x, m.anchor === "ground" ? gy : pt.y - pt.s * 0.04, pt.s * 1.58 * f.k * open * snap, {
      anchor: m.anchor === "ground" ? "ground" : "center",
      alpha: vis,
      tilt: m.flat ? 0.56 : undefined,
      rot: m.flat ? time * 2.4 : 0,
    });
    if (r.spriteSecondary) {
      const sm = SPRITE_META[r.spriteSecondary];
      paint(f, r.spriteSecondary, pt.x, sm.anchor === "ground" ? gy + pt.s * 0.06 : pt.y, pt.s * 1.4 * f.k * open, {
        anchor: sm.anchor === "ground" ? "ground" : "center",
        alpha: vis * 0.9,
        tilt: sm.flat ? 0.38 : undefined,
        rot: sm.flat ? -time * 3 : 0,
      });
    }
  });
}

/** shadow-veil: swirling mist/cloak vortex enveloping target/caster with ghostly afterimage shimmer. */
function drawVeil(f: Frame): void {
  const { t, imp, r, dir } = f;
  const time = t / 1000;
  f.T.forEach((pt, i) => {
    const at = imp - 180 + i * 50;
    const vis = env(t, at, at + 860, 120, 280);
    if (vis <= 0.01) return;
    const swell = 0.65 + 0.45 * easeOut(seg(t, at, at + 280));
    const m = SPRITE_META[r.spritePrimary];
    paint(f, r.spritePrimary, pt.x, m.anchor === "ground" ? groundY(pt) : pt.y, pt.s * 1.65 * f.k * swell, {
      anchor: m.anchor === "ground" ? "ground" : "center",
      alpha: vis * 0.92,
      rot: m.flat ? time * 3.2 * dir : Math.sin(time * 8) * 0.1,
      tilt: m.flat ? 0.64 : undefined,
      bloom: 0.28,
    });
    if (r.spriteSecondary) {
      const sm = SPRITE_META[r.spriteSecondary];
      paint(f, r.spriteSecondary, pt.x, sm.anchor === "ground" ? groundY(pt) : pt.y, pt.s * 1.35 * f.k * swell, {
        anchor: sm.anchor === "ground" ? "ground" : "center",
        alpha: vis * 0.75,
        rot: sm.flat ? -time * 2.4 * dir : 0,
      });
    }
  });
}

/** whip-lash: sinusoidal glowing lash whipping from caster across target(s) with painted briar/flame/water arc. */
function drawWhip(f: Frame): void {
  const { ctx, t, imp, r, dir } = f;
  const time = t / 1000;
  f.T.forEach((pt, i) => {
    const at = imp + i * 65;
    const grow = easeOut(seg(t, at - 190, at));
    const vis = env(t, at - 190, at + 440, 50, 200);
    if (vis <= 0.01) return;
    const pts: XY[] = [];
    const steps = 22;
    for (let s = 0; s <= steps; s += 1) {
      const u = (s / steps) * grow;
      const bx = lerp(f.src.x, pt.x, u);
      const by = lerp(f.src.y, pt.y, u);
      const wave = Math.sin(u * Math.PI * 2.5 - time * 24) * Math.sin(u * Math.PI) * pt.s * 0.34;
      pts.push([bx, by + wave]);
    }
    drawRibbon(f, pts.slice().reverse(), pt.s * 0.16 * f.k, vis * 0.85);
    ctx.globalCompositeOperation = "lighter";
    strokePath(ctx, pts, [[4.5 * f.U, f.P, 0.75], [2 * f.U, f.C, 0.95]], vis);
    if (grow > 0.75) {
      const ia = env(t, at - 40, at + 480, 30, 220);
      paint(f, r.spritePrimary, pt.x, pt.y, pt.s * 1.5 * f.k * (0.75 + 0.3 * easeOut(seg(t, at - 40, at + 160))), {
        anchor: "center",
        flip: dir < 0,
        alpha: ia,
        rot: -0.14 * dir,
      });
      if (r.spriteSecondary) {
        const sm = SPRITE_META[r.spriteSecondary];
        paint(f, r.spriteSecondary, pt.x, sm.anchor === "ground" ? groundY(pt) : pt.y, pt.s * 1.15 * f.k, {
          anchor: sm.anchor === "ground" ? "ground" : "center",
          alpha: ia * 0.8,
        });
      }
    }
  });
}

/** spore-blossom: lush wildflower/spore canopy blooming outward with glowing pollen rays and swirling petals. */
function drawSpore(f: Frame): void {
  const { ctx, t, imp, r } = f;
  f.T.forEach((pt, i) => {
    const at = imp - 160 + i * 55;
    const vis = env(t, at, at + 880, 110, 280);
    if (vis <= 0.01) return;
    const bloom = elastic(seg(t, at, at + 260));
    const gy = groundY(pt) + pt.s * 0.06;
    const m = SPRITE_META[r.spritePrimary];
    paint(f, r.spritePrimary, pt.x, m.anchor === "ground" ? gy : pt.y, pt.s * 1.62 * f.k * bloom, {
      anchor: m.anchor === "ground" ? "ground" : "center",
      alpha: vis,
      sx: 0.85 + 0.2 * bloom,
      sy: bloom,
      gleam: seg(t, at + 120, at + 520),
      gleamAlpha: 0.55,
    });
    if (r.spriteSecondary) {
      const sm = SPRITE_META[r.spriteSecondary];
      paint(f, r.spriteSecondary, pt.x, sm.anchor === "ground" ? gy : pt.y - pt.s * 0.06, pt.s * 1.48 * f.k * bloom, {
        anchor: sm.anchor === "ground" ? "ground" : "center",
        alpha: vis * 0.85,
        tilt: sm.flat ? 0.45 : undefined,
        rot: sm.flat ? t * 0.002 : 0,
      });
    }
    ctx.globalCompositeOperation = "lighter";
    drawGlow(ctx, f.C, pt.x, pt.y - pt.s * 0.1, pt.s * 0.65 * f.k * bloom, vis * 0.48);
  });
}

// ------------------------------------------------------------------ phase 3: status accent & EX starburst
function drawStatusAccent(f: Frame): void {
  const accent: VfxStatusAccent | undefined = f.r.statusAccent;
  if (!accent) return;
  const { ctx, t, imp } = f;
  const a = env(t, imp + 40, f.dur, 90, 240);
  if (a <= 0.01) return;
  const time = t / 1000;
  const isBuff = accent === "heal" || accent === "regen" || accent === "shield" || accent === "haste" || accent === "empower" || accent === "cleanse" || accent === "invisible";
  const pts = isBuff ? (f.friends.length ? f.friends.slice(0, f.T.length) : [f.O]) : f.T;
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  for (const pt of pts) {
    if (accent === "stun") {
      for (let k = 0; k < 3; k += 1) {
        const an = time * 6.5 + (k * TAU) / 3;
        const sx = pt.x + Math.cos(an) * pt.s * 0.36;
        const sy = pt.y - pt.s * 0.46 + Math.sin(an) * pt.s * 0.12;
        drawStarburst(f, sx, sy, pt.s * 0.14, time * 4, a);
      }
    } else if (accent === "empower" || accent === "haste") {
      ctx.strokeStyle = rgba(accent === "haste" ? [124, 236, 228] : GOLD, a * 0.9);
      ctx.lineWidth = 3 * f.U;
      for (let k = 0; k < 3; k += 1) {
        const prog = (time * 2.2 + k * 0.33) % 1;
        const cy = groundY(pt) - prog * pt.s * 0.95;
        const w = pt.s * 0.24;
        ctx.beginPath();
        ctx.moveTo(pt.x - w, cy + w * 0.45);
        ctx.lineTo(pt.x, cy);
        ctx.lineTo(pt.x + w, cy + w * 0.45);
        ctx.stroke();
      }
    } else if (accent === "expose" || accent === "provoke") {
      const rr = pt.s * 0.42 * (1 + 0.08 * Math.sin(time * 18));
      ctx.strokeStyle = rgba([255, 92, 68], a * 0.85);
      ctx.lineWidth = 2.6 * f.U;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y - pt.s * 0.05, rr, 0, TAU);
      ctx.stroke();
    } else if (accent === "heal" || accent === "regen" || accent === "cleanse") {
      const col: RGB = accent === "cleanse" ? [168, 241, 245] : [108, 236, 146];
      ctx.strokeStyle = rgba(col, a * 0.9);
      ctx.lineWidth = 2.6 * f.U;
      for (let k = 0; k < 3; k += 1) {
        const prog = (time * 1.6 + k * 0.33) % 1;
        const cx = pt.x + (k - 1) * pt.s * 0.28;
        const cy = groundY(pt) - prog * pt.s * 0.9;
        const sz = pt.s * 0.08;
        ctx.beginPath();
        ctx.moveTo(cx - sz, cy);
        ctx.lineTo(cx + sz, cy);
        ctx.moveTo(cx, cy - sz);
        ctx.lineTo(cx, cy + sz);
        ctx.stroke();
      }
    } else if (accent === "burn" || accent === "poison" || accent === "thorns") {
      const col: RGB = accent === "burn" ? [255, 118, 42] : accent === "poison" ? [68, 238, 122] : [150, 226, 98];
      drawGlow(ctx, col, pt.x, groundY(pt) - pt.s * 0.12, pt.s * 0.52 * f.k, a * 0.45);
    }
  }
  ctx.restore();
}

function drawExBurst(f: Frame): void {
  if (!f.ex) return;
  const first = f.scene.impacts[0];
  if (!first) return;
  const age = f.t - first.t;
  if (age < -40 || age > 520) return;
  const u = seg(age, -40, 480);
  const a = env(age, -40, 480, 60, 240);
  const { ctx } = f;
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  drawStarburst(f, first.pt.x, first.pt.y - first.pt.s * 0.08, first.pt.s * 0.45 * f.k * (0.5 + 0.5 * easeOut(u)), u * 1.8, a * 0.48);
  ctx.strokeStyle = rgba(GOLD, a * 0.85);
  ctx.lineWidth = 3 * f.U;
  ctx.beginPath();
  ctx.arc(first.pt.x, first.pt.y, first.pt.s * lerp(0.25, 1.25, easeOut(u)) * f.k, 0, TAU);
  ctx.stroke();
  ctx.restore();
}

/** The whole canvas, with what goes past the stage. */
function fillAll({ ctx, W, H, side, below }: Frame): void {
  ctx.fillRect(-side, 0, W + 2 * side, H + below);
}

function renderFrame(f: Frame): void {
  const { ctx, W, H } = f;
  ctx.clearRect(-f.side, 0, W + 2 * f.side, H + f.below);
  drawAnticipation(f);
  drawContrast(f);
  switch (f.r.archetype) {
    case "slash-sweep":
    case "twin-cross-slash":
    case "flurry-barrage":
      drawSlashes(f);
      break;
    case "volumetric-beam":
      drawBeam(f);
      break;
    case "fractal-lightning":
      drawLightning(f);
      break;
    case "comet-dash":
      drawComet(f);
      break;
    case "projectile-volley":
      drawVolley(f);
      break;
    case "sky-meteor":
      drawMeteor(f);
      break;
    case "ground-eruption":
      drawGroundEruption(f);
      break;
    case "tidal-wave":
      drawTidalWave(f);
      break;
    case "cyclone-vortex":
      drawCyclone(f);
      break;
    case "wing-unfurl":
      drawWingUnfurl(f);
      break;
    case "halo-bloom":
      drawHalo(f);
      break;
    case "dome-shield":
      drawShield(f);
      break;
    case "hex-curse":
      drawHex(f);
      break;
    case "shadow-veil":
      drawVeil(f);
      break;
    case "whip-lash":
      drawWhip(f);
      break;
    case "spore-blossom":
      drawSpore(f);
      break;
  }
  drawImpacts(f);
  drawStatusAccent(f);
  for (const q of f.scene.parts) drawParticle(f, q);
  drawExBurst(f);
  drawFlash(f);
  ctx.globalCompositeOperation = "source-over";
  ctx.globalAlpha = 1;
}

// ------------------------------------------------------------------ React component
export function BattleVfxCanvas({
  recipe,
  active,
  origin,
  targets,
  direction = "to-right",
  ex = false,
  rare,
  ultra,
  scrubProgress,
  seed,
  onComplete,
  className,
}: BattleVfxCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const sceneRef = useRef<Scene | null>(null);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;
  const isUltraProp = Boolean(ultra ?? recipe.ultra);

  useEffect(() => {
    preloadVfxSprites(
      recipe.spriteSecondary ? [recipe.spritePrimary, recipe.spriteSecondary] : [recipe.spritePrimary],
    );
  }, [recipe.spritePrimary, recipe.spriteSecondary]);

  useEffect(() => {
    if (!active) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext?.("2d") ?? null;

    const reduced =
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const isUltra = Boolean(ultra ?? recipe.ultra);
    const isRare = Boolean(rare ?? recipe.rare) || isUltra;
    const wallDur = reduced ? REDUCED_MOTION_HOLD_MS : Math.round(recipe.durationMs * VFX_PLAYBACK_PACE);
    const dir: 1 | -1 = direction === "to-left" ? -1 : 1;
    const seedNum = hashSeed(`${recipe.id}|${seed ?? 0}|${direction}`);

    const drawAt = (elapsedMs: number) => {
      if (!ctx) return;
      const rect = canvas.getBoundingClientRect();
      const box = canvas.parentElement?.getBoundingClientRect() ?? rect;
      const W = Math.max(BATTLE_VFX_CANVAS_FALLBACK.width, Math.round(box.width));
      const H = Math.max(BATTLE_VFX_CANVAS_FALLBACK.height, Math.round(box.height));
      const side = Math.max(0, Math.round((rect.width - box.width) / 2));
      const below = Math.max(0, Math.round(rect.height - box.height));
      const dpr = typeof window !== "undefined" ? Math.min(2, window.devicePixelRatio || 1) : 1;
      const wide = Math.round((W + 2 * side) * dpr);
      const tall = Math.round((H + below) * dpr);
      if (canvas.width !== wide || canvas.height !== tall) {
        canvas.width = wide;
        canvas.height = tall;
      }
      ctx.setTransform(dpr, 0, 0, dpr, side * dpr, 0);

      const stage = resolveStage(W, H, recipe, origin, targets, dir);
      const src = partPoint(stage.O, recipe.originPart, dir);
      const U = Math.max(0.65, Math.min(1.6, H / 420));
      const k = (recipe.scale ?? 1) * (isRare ? 1.12 : 1) * (ex ? 1.05 : 1);
      const P = rgb(recipe.primaryColor);
      const S = rgb(recipe.secondaryColor);
      const C = rgb(recipe.coreColor);
      const imp = recipe.impactMs;
      const simMs = elapsedMs / VFX_PLAYBACK_PACE;
      const t = reduced ? imp + 40 : Math.max(0, Math.min(recipe.durationMs, simMs));
      // Fold slash hit-stop freeze into dt
      const dt = t > imp && t < imp + HIT_STOP_MS ? imp : t >= imp + HIT_STOP_MS ? t - HIT_STOP_MS * 0.5 : t;
      const base = {
        W,
        H,
        side,
        below,
        r: recipe,
        dir,
        O: stage.O,
        src,
        T: stage.T,
        foes: stage.foes,
        friends: stage.friends,
        P,
        S,
        C,
        k,
        U,
        bloom: isUltra ? 0.22 : isRare ? 0.14 : 0.10,
        imp,
        dur: recipe.durationMs,
        ex,
        rare: isRare,
        ultra: isUltra,
        seed: seedNum,
      };
      const sceneKey = `${seedNum}|${W}x${H}|${stage.O.x | 0},${stage.O.y | 0}|${stage.T.map((p) => `${p.x | 0},${p.y | 0}`).join(";")}|${ex ? 1 : 0}`;
      if (!sceneRef.current || sceneRef.current.key !== sceneKey) {
        sceneRef.current = buildScene(base, sceneKey);
      }
      renderFrame({ ...base, ctx, t, dt, scene: sceneRef.current });
    };

    if (typeof scrubProgress === "number" && Number.isFinite(scrubProgress)) {
      const targetMs = clamp01(scrubProgress) * recipe.durationMs * VFX_PLAYBACK_PACE;
      const redraw = () => drawAt(targetMs);
      spriteListeners.add(redraw);
      redraw();
      let ro: ResizeObserver | null = null;
      if (typeof ResizeObserver !== "undefined") {
        ro = new ResizeObserver(redraw);
        ro.observe(canvas);
      }
      return () => {
        spriteListeners.delete(redraw);
        ro?.disconnect();
      };
    }

    let raf = 0;
    let startTime: number | null = null;
    let finished = false;

    const finishTimer = window.setTimeout(() => {
      if (!finished) {
        finished = true;
        onCompleteRef.current?.();
      }
    }, wallDur);

    const step = (now: number) => {
      if (finished) return;
      if (startTime === null) startTime = now;
      const elapsed = now - startTime;
      drawAt(elapsed);
      if (elapsed < wallDur) {
        raf = window.requestAnimationFrame(step);
      } else {
        finished = true;
        onCompleteRef.current?.();
      }
    };

    if (typeof window !== "undefined" && typeof window.requestAnimationFrame === "function" && ctx) {
      raf = window.requestAnimationFrame(step);
    }

    return () => {
      finished = true;
      window.clearTimeout(finishTimer);
      if (raf) window.cancelAnimationFrame(raf);
    };
  }, [active, recipe, origin, targets, direction, ex, rare, ultra, scrubProgress, seed]);

  if (!active) return null;
  return (
    <canvas
      ref={canvasRef}
      className={className ? `anc-vfx-canvas ${className}` : "anc-vfx-canvas"}
      aria-hidden="true"
      data-vfx-archetype={recipe.archetype}
      data-vfx-recipe={recipe.id}
      data-vfx-ultra={isUltraProp ? "true" : undefined}
      style={{
        position: "absolute",
        // A screen can let the painting go past its stage, so that it does not end in a straight line there.
        left: "calc(-1 * var(--anc-paint-side, 0px))",
        top: 0,
        width: "calc(100% + 2 * var(--anc-paint-side, 0px))",
        height: "calc(100% + var(--anc-paint-below, 0px))",
        pointerEvents: "none",
      }}
    />
  );
}
