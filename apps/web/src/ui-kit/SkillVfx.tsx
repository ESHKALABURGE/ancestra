// 6-Element Root-Class Battle VFX Engine (#207).
// Pure $0-cost integer-snapped 16-bit HTML5 Canvas + pixelated CSS particle engine.
// Always tied strictly to the *skill's* rootClassId (e.g. a Thalune casting a Noctharn skill fires Noctharn shadow-venom).
import { useEffect, useRef } from "react";
import type { RootClassId } from "./creatureRegistry";
import { cx } from "./cx";
import { PixelIcon } from "./PixelIcon";

export type VfxDirection = "to-right" | "to-left";

export interface SkillVfxProps {
  /** Root class of the SKILL being cast (drives the elemental palette and particle geometry). */
  rootClassId: RootClassId;
  /** Whether the VFX burst is currently playing. */
  active: boolean;
  /** Travel direction across the battle arena. Defaults to "to-right" (player -> wild). */
  direction?: VfxDirection;
  /** Optional skill name shown in a crisp 16-bit battle callout ribbon during the cast. */
  skillName?: string;
  /** Rare (tier 3) skill: increases particle density and adds an impact shockwave ring. */
  rare?: boolean;
  /** EX gene skill: adds golden-prismatic pixel sparkles and gilded ribbon flare. */
  ex?: boolean;
  /** Optional callback fired once the burst animation finishes (~760ms). */
  onComplete?: () => void;
  className?: string;
}

export interface ElementVfxConfig {
  id: RootClassId;
  motif: "fireball" | "boulder" | "tidal" | "windslash" | "shadowvenom" | "thornyvine";
  label: string;
  primary: string;
  secondary: string;
  highlight: string;
  deep: string;
  spark: string;
}

/** Canonical elemental palettes & particle motifs for the First Six root classes. */
export const ELEMENT_VFX_CONFIG: Record<RootClassId, ElementVfxConfig> = {
  emberoth: {
    id: "emberoth",
    motif: "fireball",
    label: "Flame",
    primary: "#E85D2A",
    secondary: "#F2B33D",
    highlight: "#FFF4B8",
    deep: "#8E281C",
    spark: "#FFD84D",
  },
  gravorn: {
    id: "gravorn",
    motif: "boulder",
    label: "Stone",
    primary: "#9B907E",
    secondary: "#CFC6B4",
    highlight: "#F4EDE0",
    deep: "#5A5144",
    spark: "#E6C775",
  },
  thalune: {
    id: "thalune",
    motif: "tidal",
    label: "Tide",
    primary: "#318FB5",
    secondary: "#5FD3DF",
    highlight: "#E6FDFF",
    deep: "#1E4F70",
    spark: "#B3F6FF",
  },
  zephyrn: {
    id: "zephyrn",
    motif: "windslash",
    label: "Gale",
    primary: "#43ABA5",
    secondary: "#A6F0EC",
    highlight: "#FFFFFF",
    deep: "#226163",
    spark: "#D8FFFC",
  },
  noctharn: {
    id: "noctharn",
    motif: "shadowvenom",
    label: "Shadow",
    primary: "#7D4CC4",
    secondary: "#C49BFF",
    highlight: "#F0DEFF",
    deep: "#251B38",
    spark: "#7AE582",
  },
  briaroth: {
    id: "briaroth",
    motif: "thornyvine",
    label: "Briar",
    primary: "#3F8734",
    secondary: "#87D158",
    highlight: "#E0FF9E",
    deep: "#244D1E",
    spark: "#F7C948",
  },
};

export interface VfxParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
  kind: "pixel" | "spark" | "shard" | "star" | "droplet" | "slash";
}

export const VFX_CANVAS_WIDTH = 160;
export const VFX_CANVAS_HEIGHT = 96;
export const VFX_DURATION_MS = 760;

/** Deterministic PRNG so burst patterns stay crisp and testable. */
function makeRng(seedStr: string): () => number {
  let state = 2166136261;
  for (let i = 0; i < seedStr.length; i += 1) {
    state ^= seedStr.charCodeAt(i);
    state = Math.imul(state, 16777619);
  }
  return () => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return ((state >>> 0) % 10_000) / 10_000;
  };
}

/** Generates the initial burst particle set for a given root class, direction, and rarity/EX modifiers. */
export function createVfxParticles(
  rootClassId: RootClassId,
  direction: VfxDirection,
  options?: { rare?: boolean; ex?: boolean; seed?: string },
): VfxParticle[] {
  const cfg = ELEMENT_VFX_CONFIG[rootClassId];
  const rare = options?.rare ?? false;
  const ex = options?.ex ?? false;
  const dir = direction === "to-right" ? 1 : -1;
  const startX = direction === "to-right" ? 20 : VFX_CANVAS_WIDTH - 20;
  const rand = makeRng(`${rootClassId}:${direction}:${rare ? 1 : 0}:${ex ? 1 : 0}:${options?.seed ?? ""}`);

  const baseCount = rare ? 38 : 26;
  const particles: VfxParticle[] = [];
  const palette = [cfg.primary, cfg.secondary, cfg.highlight, cfg.deep, cfg.spark];

  for (let i = 0; i < baseCount; i += 1) {
    const spreadY = (rand() - 0.5) * 44;
    const speed = 1.6 + rand() * 3.1;
    let kind: VfxParticle["kind"] = "pixel";
    if (cfg.motif === "boulder") kind = i % 3 === 0 ? "shard" : "pixel";
    else if (cfg.motif === "tidal") kind = "droplet";
    else if (cfg.motif === "windslash" || cfg.motif === "shadowvenom") kind = i % 2 === 0 ? "slash" : "spark";
    else if (cfg.motif === "fireball" || cfg.motif === "thornyvine") kind = i % 3 === 0 ? "spark" : "pixel";

    particles.push({
      x: startX + dir * (rand() * 24),
      y: VFX_CANVAS_HEIGHT / 2 + spreadY,
      vx: dir * speed,
      vy: (rand() - 0.5) * (cfg.motif === "boulder" ? 2.4 : 1.5),
      size: cfg.motif === "boulder" ? 3 + Math.floor(rand() * 4) : 2 + Math.floor(rand() * 3),
      color: palette[Math.floor(rand() * palette.length)],
      life: 0,
      maxLife: 0.45 + rand() * 0.55,
      kind,
    });
  }

  if (ex) {
    const exColors = ["#FFD84D", "#FFFFFF", "#FF9E3D", "#8CF4FF"];
    const starCount = rare ? 18 : 12;
    for (let i = 0; i < starCount; i += 1) {
      particles.push({
        x: startX + dir * (rand() * 48),
        y: 16 + rand() * (VFX_CANVAS_HEIGHT - 32),
        vx: dir * (1.2 + rand() * 2.4),
        vy: (rand() - 0.5) * 1.1,
        size: 3 + (i % 2),
        color: exColors[i % exColors.length],
        life: 0,
        maxLife: 0.55 + rand() * 0.45,
        kind: "star",
      });
    }
  }

  return particles;
}

function drawPixelStar(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, color: string) {
  const x = Math.round(cx);
  const y = Math.round(cy);
  ctx.fillStyle = color;
  ctx.fillRect(x - r, y, r * 2 + 1, 1);
  ctx.fillRect(x, y - r, 1, r * 2 + 1);
  if (r >= 3) {
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(x, y, 1, 1);
  }
}

/** Draws one integer-snapped 16-bit VFX frame at normalized progress `t` in [0, 1]. */
function drawVfxFrame(
  ctx: CanvasRenderingContext2D,
  rootClassId: RootClassId,
  direction: VfxDirection,
  t: number,
  particles: readonly VfxParticle[],
  rare: boolean,
  ex: boolean,
) {
  const cfg = ELEMENT_VFX_CONFIG[rootClassId];
  const dir = direction === "to-right" ? 1 : -1;
  const startX = direction === "to-right" ? 18 : VFX_CANVAS_WIDTH - 18;
  const endX = direction === "to-right" ? VFX_CANVAS_WIDTH - 22 : 22;
  const travel = Math.min(1, t / 0.68);
  const impact = t > 0.55 ? (t - 0.55) / 0.45 : 0;
  const headX = Math.round(startX + (endX - startX) * travel);
  const midY = Math.round(VFX_CANVAS_HEIGHT / 2);

  ctx.clearRect(0, 0, VFX_CANVAS_WIDTH, VFX_CANVAS_HEIGHT);

  // 1. Class-specific primary elemental geometry
  if (cfg.motif === "fireball") {
    // Blazing pixel fireball core + trailing flame tongues
    const radius = rare ? 13 : 10;
    for (let k = 4; k >= 0; k -= 1) {
      const tx = Math.round(headX - dir * k * 7);
      const ty = Math.round(midY + Math.sin(t * 18 + k) * 4);
      const r = Math.max(3, radius - k * 2);
      ctx.fillStyle = k === 0 ? "#1E172E" : cfg.deep;
      ctx.fillRect(tx - r - 1, ty - r - 1, (r + 1) * 2, (r + 1) * 2);
      ctx.fillStyle = k <= 1 ? cfg.primary : cfg.secondary;
      ctx.fillRect(tx - r, ty - r, r * 2, r * 2);
      ctx.fillStyle = k === 0 ? cfg.highlight : cfg.secondary;
      ctx.fillRect(tx - Math.floor(r * 0.5), ty - Math.floor(r * 0.5), Math.max(2, r), Math.max(2, r));
    }
  } else if (cfg.motif === "boulder") {
    // Tumbling stone boulders + ground shockwave pillars
    for (let b = 0; b < 3; b += 1) {
      const bx = Math.round(headX - dir * b * 14);
      const arc = Math.round(-Math.sin(travel * Math.PI) * 18 + b * 6);
      const by = midY + arc;
      const sz = (rare ? 11 : 9) - b * 2;
      ctx.fillStyle = "#1E172E";
      ctx.fillRect(bx - sz - 1, by - sz - 1, sz * 2 + 2, sz * 2 + 2);
      ctx.fillStyle = cfg.deep;
      ctx.fillRect(bx - sz, by - sz, sz * 2, sz * 2);
      ctx.fillStyle = cfg.primary;
      ctx.fillRect(bx - sz, by - sz, sz * 2 - 2, sz * 2 - 3);
      ctx.fillStyle = cfg.highlight;
      ctx.fillRect(bx - sz + 1, by - sz + 1, Math.max(2, sz - 2), 3);
    }
    // Shockwave slab on impact
    if (impact > 0) {
      const w = Math.round(impact * 36);
      ctx.fillStyle = cfg.secondary;
      ctx.fillRect(Math.round(endX - w / 2), midY + 18, w, 4);
      ctx.fillStyle = cfg.highlight;
      ctx.fillRect(Math.round(endX - w / 3), midY + 15, Math.round((w * 2) / 3), 3);
    }
  } else if (cfg.motif === "tidal") {
    // Surging turquoise tidal wave crest + foam
    for (let col = 0; col < 10; col += 1) {
      const wx = Math.round(headX - dir * col * 6);
      const waveH = Math.max(4, Math.round((rare ? 26 : 20) - col * 2 + Math.sin(t * 14 + col) * 4));
      const topY = midY + 14 - waveH;
      ctx.fillStyle = "#1E172E";
      ctx.fillRect(wx - 4, topY - 1, 8, waveH + 2);
      ctx.fillStyle = col < 3 ? cfg.secondary : cfg.primary;
      ctx.fillRect(wx - 3, topY, 6, waveH);
      ctx.fillStyle = cfg.highlight;
      ctx.fillRect(wx - 3, topY, 6, 3);
    }
  } else if (cfg.motif === "windslash") {
    // Razor cyan-silver wind crescents + speed lines
    for (let s = 0; s < 5; s += 1) {
      const sy = Math.round(18 + s * 15);
      const sx = Math.round(headX - dir * ((s * 13) % 34));
      const len = rare ? 34 : 24;
      ctx.fillStyle = s % 2 === 0 ? cfg.highlight : cfg.secondary;
      ctx.fillRect(dir > 0 ? sx - len : sx, sy, len, 2);
    }
    // Twin wind crescents
    for (let c = 0; c < 2; c += 1) {
      const cx = Math.round(headX - dir * c * 14);
      const cy = midY + (c === 0 ? -6 : 8);
      for (let dy = -12; dy <= 12; dy += 2) {
        const bend = Math.round((dy * dy) / 24) * -dir;
        ctx.fillStyle = cfg.primary;
        ctx.fillRect(cx + bend - 2, cy + dy, 5, 2);
        ctx.fillStyle = cfg.highlight;
        ctx.fillRect(cx + bend, cy + dy, 2, 2);
      }
    }
  } else if (cfg.motif === "shadowvenom") {
    // Wicked Noctharn violet shadow-venom slashes + dark crescent orbs
    for (let o = 0; o < 3; o += 1) {
      const angle = t * 10 + o * 2.1;
      const ox = Math.round(headX - dir * o * 10 + Math.cos(angle) * 8);
      const oy = Math.round(midY + Math.sin(angle) * 14);
      ctx.fillStyle = "#1E172E";
      ctx.fillRect(ox - 5, oy - 5, 10, 10);
      ctx.fillStyle = cfg.primary;
      ctx.fillRect(ox - 4, oy - 4, 8, 8);
      ctx.fillStyle = o === 0 ? cfg.spark : cfg.secondary;
      ctx.fillRect(ox - 2, oy - 2, 4, 4);
    }
    // Diagonal violet X-slash at target on impact
    if (impact > 0.05) {
      const span = Math.round(Math.min(1, impact * 1.6) * (rare ? 26 : 20));
      for (let i = -span; i <= span; i += 2) {
        ctx.fillStyle = cfg.deep;
        ctx.fillRect(endX + i - 2, midY + i - 2, 5, 5);
        ctx.fillRect(endX + i - 2, midY - i - 2, 5, 5);
        ctx.fillStyle = cfg.secondary;
        ctx.fillRect(endX + i - 1, midY + i - 1, 3, 3);
        ctx.fillRect(endX + i - 1, midY - i - 1, 3, 3);
        ctx.fillStyle = cfg.highlight;
        ctx.fillRect(endX + i, midY + i, 1, 1);
      }
    }
  } else if (cfg.motif === "thornyvine") {
    // Lashing thorny emerald pixel vines weaving across the arena
    const steps = Math.max(2, Math.round(travel * 28));
    for (let i = 0; i <= steps; i += 1) {
      const frac = i / 28;
      const vx = Math.round(startX + (endX - startX) * frac);
      const vy = Math.round(midY + Math.sin(frac * Math.PI * 3.5 + t * 8) * 14);
      ctx.fillStyle = "#1E172E";
      ctx.fillRect(vx - 3, vy - 3, 6, 6);
      ctx.fillStyle = i % 3 === 0 ? cfg.secondary : cfg.primary;
      ctx.fillRect(vx - 2, vy - 2, 4, 4);
      if (i % 4 === 0) {
        // Pixel thorn spike
        ctx.fillStyle = cfg.highlight;
        ctx.fillRect(vx - 1, vy - 5, 2, 3);
        ctx.fillStyle = cfg.spark;
        ctx.fillRect(vx + 1, vy + 3, 2, 2);
      }
    }
  }

  // 2. Impact shockwave ring (stronger on rare & EX)
  if (impact > 0 && impact < 0.95) {
    const ringR = Math.round(6 + impact * (rare || ex ? 32 : 22));
    ctx.fillStyle = ex ? "#FFD84D" : cfg.highlight;
    for (let a = 0; a < 16; a += 1) {
      const rad = (a / 16) * Math.PI * 2;
      const rx = Math.round(endX + Math.cos(rad) * ringR);
      const ry = Math.round(midY + Math.sin(rad) * ringR);
      ctx.fillRect(rx - 1, ry - 1, 3, 3);
    }
  }

  // 3. Pixel particles (elemental + EX golden prismatic stars)
  const frames = t * 28;
  for (const p of particles) {
    if (t > p.maxLife) continue;
    const px = Math.round(p.x + p.vx * frames);
    const py = Math.round(p.y + p.vy * frames + (cfg.motif === "boulder" ? frames * frames * 0.06 : 0));
    if (p.kind === "star") {
      drawPixelStar(ctx, px, py, p.size, p.color);
    } else if (p.kind === "slash") {
      ctx.fillStyle = p.color;
      ctx.fillRect(px - 3, py, 7, 2);
    } else {
      ctx.fillStyle = "#1E172E";
      ctx.fillRect(px - 1, py - 1, p.size + 2, p.size + 2);
      ctx.fillStyle = p.color;
      ctx.fillRect(px, py, p.size, p.size);
    }
  }
}

/**
 * 6-Element Root-Class Battle VFX overlay (#207).
 * Mount over a battle stage; toggle `active={true}` with the cast skill's `rootClassId` to fire an unmistakable 16-bit burst.
 */
export function SkillVfx({
  rootClassId,
  active,
  direction = "to-right",
  skillName,
  rare = false,
  ex = false,
  onComplete,
  className,
}: SkillVfxProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const cfg = ELEMENT_VFX_CONFIG[rootClassId];

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) {
      if (active) onComplete?.();
      return;
    }
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      if (active) onComplete?.();
      return;
    }

    if (!active) {
      ctx.clearRect(0, 0, VFX_CANVAS_WIDTH, VFX_CANVAS_HEIGHT);
      return;
    }

    const particles = createVfxParticles(rootClassId, direction, { rare, ex, seed: skillName });
    const reduced =
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (reduced) {
      drawVfxFrame(ctx, rootClassId, direction, 0.65, particles, rare, ex);
      const timer = window.setTimeout(() => onComplete?.(), 360);
      return () => window.clearTimeout(timer);
    }

    let rafId = 0;
    const start = performance.now();

    const step = (now: number) => {
      const elapsed = now - start;
      const t = Math.min(1, elapsed / VFX_DURATION_MS);
      drawVfxFrame(ctx, rootClassId, direction, t, particles, rare, ex);
      if (t < 1) {
        rafId = window.requestAnimationFrame(step);
      } else {
        ctx.clearRect(0, 0, VFX_CANVAS_WIDTH, VFX_CANVAS_HEIGHT);
        onComplete?.();
      }
    };

    rafId = window.requestAnimationFrame(step);
    return () => {
      window.cancelAnimationFrame(rafId);
      ctx.clearRect(0, 0, VFX_CANVAS_WIDTH, VFX_CANVAS_HEIGHT);
    };
  }, [active, rootClassId, direction, skillName, rare, ex, onComplete]);

  return (
    <div
      className={cx(
        "anc-vfx",
        `anc-vfx--${rootClassId}`,
        `anc-vfx--${direction}`,
        active && "anc-vfx--active",
        rare && "anc-vfx--rare",
        ex && "anc-vfx--ex",
        className,
      )}
      data-vfx-class={rootClassId}
      data-vfx-motif={cfg.motif}
      data-vfx-active={active ? "true" : "false"}
      data-vfx-direction={direction}
      data-vfx-rare={rare ? "true" : undefined}
      data-vfx-ex={ex ? "true" : undefined}
      aria-hidden={!active || !skillName}
    >
      <canvas
        ref={canvasRef}
        className="anc-vfx__canvas"
        width={VFX_CANVAS_WIDTH}
        height={VFX_CANVAS_HEIGHT}
        aria-hidden="true"
      />
      {active && <span className="anc-vfx__burst" aria-hidden="true" />}
      {active && skillName && (
        <div className="anc-vfx__banner" role="status" aria-live="polite">
          <PixelIcon name={rootClassId} scale={1} className="anc-vfx__banner-icon" />
          <span className="anc-vfx__banner-name">{skillName}</span>
          {ex && <span className="anc-vfx__banner-ex">EX</span>}
        </div>
      )}
    </div>
  );
}
