// Clean, Smooth Cartoon Cel-Shaded 13-Effect Battle Animation Engine (#537, #207).
// Keyed strictly to the 13 generic battle effects in docs/design/battle.md section 7.1 (100% Season 1 Seed-proof).
// Uses crisp anti-aliased SVG + CSS cel-shaded impact graphics (stroke="#1E172E", 2-tone cel fills, subtle class
// accent tinting on damage effects only) with full backward compatibility for existing SkillVfxProps & helpers.
import { useEffect, useRef } from "react";
import type { RootClassId } from "./creatureRegistry";
import { cx } from "./cx";
import { PixelIcon } from "./PixelIcon";

export type VfxDirection = "to-right" | "to-left";

/** Canonical 13 generic battle effect types from docs/design/battle.md section 7.1. */
export const BATTLE_EFFECT_TYPES = [
  "strike",
  "sweep",
  "flurry",
  "heal",
  "shield",
  "recovery",
  "dot",
  "stun",
  "provoke",
  "speed",
  "invisible",
  "cleanse",
  "empowerExpose",
] as const;

export type BattleEffectType = (typeof BATTLE_EFFECT_TYPES)[number];

/** Minimal structural shape matching server-provided SkillEffect entries without coupling ui-kit to game rules. */
export interface BattleEffectDescriptor {
  readonly effect: string;
  readonly kind?: string;
  readonly direction?: string;
}

/** Minimal structural shape for inferring a visible cast's effect from server BattleEvent entries. */
export interface BattleEventEffectHint {
  readonly type: string;
  readonly targetId?: string | null;
  readonly effect?: string;
  readonly reason?: string;
  readonly skillId?: string | null;
}

/** Normalized battle effect type plus optional sub-kind ("burn", "poison", "dot", "speedUp", "speedDown", "empower", "expose"). */
export interface ResolvedBattleEffect {
  readonly effectType: BattleEffectType;
  readonly effectKind?: string;
}

export interface SkillVfxProps {
  /** Root class of the SKILL being cast (used for subtle accent tinting on damage effects & callout emblem). */
  rootClassId: RootClassId;
  /** Whether the VFX burst is currently playing. */
  active: boolean;
  /** Travel direction across the battle arena. Defaults to "to-right" (player -> wild/opponent). */
  direction?: VfxDirection;
  /** Generic battle effect type from docs/design/battle.md section 7.1. Defaults to "strike". */
  effectType?: BattleEffectType;
  /** Optional effect sub-kind ("burn", "poison", "speedUp", "speedDown", "empower", "expose"). */
  effectKind?: string;
  /** Optional skill name shown in a crisp battle callout ribbon during the cast. */
  skillName?: string;
  /** Rare (tier 3) skill: adds a clean expanding outer cel impact ring. */
  rare?: boolean;
  /** EX gene skill: adds crisp golden cel sparkles and gilded callout flare. */
  ex?: boolean;
  /** Optional callback fired once the burst animation finishes (~1000ms). */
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

/** Canonical elemental palettes for the First Six root classes (used for subtle damage accent tinting). */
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
export const VFX_DURATION_MS = 1000;

const VFX_REDUCED_MOTION_MS = 260;
const INK = "#1E172E";

/** Deterministic PRNG kept for backward compatibility with `createVfxParticles`. */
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

/**
 * Generates deterministic burst particles for a given root class, direction, and rarity/EX modifiers.
 * Preserved for backward compatibility with existing consumers and unit tests.
 */
export function createVfxParticles(
  rootClassId: RootClassId,
  direction: VfxDirection,
  options?: { rare?: boolean; ex?: boolean; seed?: string },
): VfxParticle[] {
  const cfg = ELEMENT_VFX_CONFIG[rootClassId] ?? ELEMENT_VFX_CONFIG.emberoth;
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

/** Maps a single server effect name or EffectKind string onto one of the 13 generic battle effects. */
export function resolveBattleEffectFromKind(kind?: string | null): ResolvedBattleEffect {
  switch (kind) {
    case "strike":
      return { effectType: "strike" };
    case "sweep":
      return { effectType: "sweep" };
    case "flurry":
      return { effectType: "flurry" };
    case "heal":
      return { effectType: "heal" };
    case "shield":
      return { effectType: "shield" };
    case "recovery":
      return { effectType: "recovery" };
    case "burn":
      return { effectType: "dot", effectKind: "burn" };
    case "poison":
      return { effectType: "dot", effectKind: "poison" };
    case "dot":
    case "damageOverTime":
      return { effectType: "dot", effectKind: "dot" };
    case "stun":
      return { effectType: "stun" };
    case "provoke":
      return { effectType: "provoke" };
    case "speedUp":
    case "speed":
      return { effectType: "speed", effectKind: "speedUp" };
    case "speedDown":
      return { effectType: "speed", effectKind: "speedDown" };
    case "invisible":
      return { effectType: "invisible" };
    case "cleanse":
      return { effectType: "cleanse" };
    case "empower":
    case "empowerExpose":
      return { effectType: "empowerExpose", effectKind: "empower" };
    case "expose":
      return { effectType: "empowerExpose", effectKind: "expose" };
    default:
      return { effectType: "strike" };
  }
}

function mapSingleDescriptor(entry: BattleEffectDescriptor): ResolvedBattleEffect | null {
  switch (entry.effect) {
    case "strike":
      return { effectType: "strike" };
    case "sweep":
      return { effectType: "sweep" };
    case "flurry":
      return { effectType: "flurry" };
    case "heal":
      return { effectType: "heal" };
    case "shield":
      return { effectType: "shield" };
    case "recovery":
      return { effectType: "recovery" };
    case "damageOverTime":
    case "dot": {
      const kind = entry.kind === "burn" ? "burn" : entry.kind === "poison" ? "poison" : "dot";
      return { effectType: "dot", effectKind: kind };
    }
    case "burn":
      return { effectType: "dot", effectKind: "burn" };
    case "poison":
      return { effectType: "dot", effectKind: "poison" };
    case "stun":
      return { effectType: "stun" };
    case "provoke":
      return { effectType: "provoke" };
    case "speed": {
      const isDown = entry.direction === "down" || entry.kind === "speedDown" || entry.kind === "down";
      return { effectType: "speed", effectKind: isDown ? "speedDown" : "speedUp" };
    }
    case "speedUp":
      return { effectType: "speed", effectKind: "speedUp" };
    case "speedDown":
      return { effectType: "speed", effectKind: "speedDown" };
    case "invisible":
      return { effectType: "invisible" };
    case "cleanse":
      return { effectType: "cleanse" };
    case "empowerExpose": {
      const isExpose = entry.kind === "expose";
      return { effectType: "empowerExpose", effectKind: isExpose ? "expose" : "empower" };
    }
    case "empower":
      return { effectType: "empowerExpose", effectKind: "empower" };
    case "expose":
      return { effectType: "empowerExpose", effectKind: "expose" };
    default:
      return null;
  }
}

/**
 * Picks the primary battle effect (from the 13 generic effects in docs/design/battle.md section 7.1)
 * from a server-provided skill `effects` list. Defaults cleanly to `{ effectType: "strike" }`.
 */
export function resolvePrimaryBattleEffect(
  effects?: readonly BattleEffectDescriptor[] | null,
): ResolvedBattleEffect {
  if (!effects || effects.length === 0) {
    return { effectType: "strike" };
  }
  for (const entry of effects) {
    const resolved = mapSingleDescriptor(entry);
    if (resolved) return resolved;
  }
  return { effectType: "strike" };
}

/**
 * Infers a generic battle effect from visible follow-up BattleEvents for a single cast beat
 * when a skill's own card data is hidden or unavailable. Defaults cleanly to `"strike"`.
 */
export function resolveBattleEffectFromEvents(
  events: readonly BattleEventEffectHint[],
  skillId?: string,
): ResolvedBattleEffect {
  let damageCount = 0;
  const damageTargets = new Set<string>();
  let fallbackEffect: ResolvedBattleEffect | null = null;

  for (const event of events) {
    if (event.type === "skillUsed") break;
    if (skillId && event.skillId !== undefined && event.skillId !== null && event.skillId !== skillId) {
      continue;
    }
    if (event.type === "damage") {
      damageCount += 1;
      if (event.targetId) damageTargets.add(event.targetId);
      continue;
    }
    if (fallbackEffect !== null) continue;
    if (event.type === "heal") {
      fallbackEffect = { effectType: "heal" };
    } else if (event.type === "effectRemoved" && event.reason === "cleansed") {
      fallbackEffect = { effectType: "cleanse" };
    } else if (
      (event.type === "effectApplied" || event.type === "effectRefreshed" || event.type === "effectDidNothing") &&
      event.effect
    ) {
      fallbackEffect = resolveBattleEffectFromKind(event.effect);
    }
  }

  if (damageCount >= 2 && damageTargets.size <= 1) {
    return { effectType: "flurry" };
  }
  if (damageTargets.size >= 2) {
    return { effectType: "sweep" };
  }
  if (damageCount === 1) {
    return { effectType: "strike" };
  }
  return fallbackEffect ?? { effectType: "strike" };
}

function normalizeEffectProps(effectType?: BattleEffectType, effectKind?: string): ResolvedBattleEffect {
  const type: BattleEffectType = effectType ?? "strike";
  if (type === "dot") {
    const kind = effectKind === "burn" ? "burn" : effectKind === "poison" ? "poison" : "dot";
    return { effectType: "dot", effectKind: kind };
  }
  if (type === "speed") {
    const kind = effectKind === "speedDown" || effectKind === "down" ? "speedDown" : "speedUp";
    return { effectType: "speed", effectKind: kind };
  }
  if (type === "empowerExpose") {
    const kind = effectKind === "expose" ? "expose" : "empower";
    return { effectType: "empowerExpose", effectKind: kind };
  }
  return { effectType: type };
}

/** 5-point star polygon path centered at (cx, cy) for crisp cartoon cel impact stars. */
function star5Path(cxPos: number, cyPos: number, outerR: number, innerR: number): string {
  const pts: string[] = [];
  for (let i = 0; i < 10; i += 1) {
    const angle = -Math.PI / 2 + (i * Math.PI) / 5;
    const r = i % 2 === 0 ? outerR : innerR;
    const x = +(cxPos + Math.cos(angle) * r).toFixed(1);
    const y = +(cyPos + Math.sin(angle) * r).toFixed(1);
    pts.push(`${i === 0 ? "M" : "L"}${x} ${y}`);
  }
  return `${pts.join(" ")} Z`;
}

/** 4-point cartoon cel sparkle path centered at (cx, cy). */
function sparkle4Path(cxPos: number, cyPos: number, outerR: number, innerR: number): string {
  return [
    `M${cxPos} ${cyPos - outerR}`,
    `L${cxPos + innerR} ${cyPos - innerR}`,
    `L${cxPos + outerR} ${cyPos}`,
    `L${cxPos + innerR} ${cyPos + innerR}`,
    `L${cxPos} ${cyPos + outerR}`,
    `L${cxPos - innerR} ${cyPos + innerR}`,
    `L${cxPos - outerR} ${cyPos}`,
    `L${cxPos - innerR} ${cyPos - innerR}`,
    "Z",
  ].join(" ");
}

/** Rounded plus-cross path centered at (cx, cy) for clean cel-shaded heal symbols. */
function plusCrossPath(cxPos: number, cyPos: number, arm: number, halfThickness: number): string {
  const t = halfThickness;
  const a = arm;
  return [
    `M${cxPos - t} ${cyPos - a}`,
    `H${cxPos + t}`,
    `V${cyPos - t}`,
    `H${cxPos + a}`,
    `V${cyPos + t}`,
    `H${cxPos + t}`,
    `V${cyPos + a}`,
    `H${cxPos - t}`,
    `V${cyPos + t}`,
    `H${cxPos - a}`,
    `V${cyPos - t}`,
    `H${cxPos - t}`,
    "Z",
  ].join(" ");
}

function renderEffectGeometry(
  resolved: ResolvedBattleEffect,
  cfg: ElementVfxConfig,
) {
  const { effectType, effectKind } = resolved;

  switch (effectType) {
    case "strike":
      return (
        <g data-effect-shape="strike">
          <g className="anc-vfx__piece anc-vfx__anim-slash">
            <path
              d="M 56 116 Q 108 62 184 28 Q 134 86 68 122 Q 58 122 56 116 Z"
              fill={cfg.primary}
              stroke={INK}
              strokeWidth="3.5"
              strokeLinejoin="round"
            />
            <path
              d="M 78 104 Q 114 68 168 38 Q 132 76 84 108 Z"
              fill="#FFFDF5"
              stroke={cfg.highlight}
              strokeWidth="1"
              strokeLinejoin="round"
            />
          </g>
          <g className="anc-vfx__piece anc-vfx__anim-pop">
            <path
              d={sparkle4Path(132, 68, 22, 6.5)}
              fill="#FFFDF5"
              stroke={INK}
              strokeWidth="2.8"
              strokeLinejoin="round"
            />
            <path d={sparkle4Path(132, 68, 12, 4)} fill={cfg.secondary} />
            <circle cx="172" cy="52" r="4" fill={cfg.highlight} stroke={INK} strokeWidth="2" />
            <circle cx="152" cy="96" r="3.2" fill={cfg.secondary} stroke={INK} strokeWidth="1.8" />
          </g>
        </g>
      );

    case "sweep":
      return (
        <g data-effect-shape="sweep">
          <g className="anc-vfx__piece anc-vfx__anim-sweep">
            <path
              d="M 26 98 Q 118 28 214 60 Q 134 58 42 110 Q 30 108 26 98 Z"
              fill={cfg.primary}
              stroke={INK}
              strokeWidth="3.5"
              strokeLinejoin="round"
            />
            <path
              d="M 44 92 Q 120 40 198 60 Q 128 54 54 98 Z"
              fill="#FFFDF5"
              opacity="0.92"
            />
            <path
              d="M 50 112 Q 124 68 194 86 Q 128 82 60 118 Z"
              fill={cfg.secondary}
              stroke={INK}
              strokeWidth="2.4"
              strokeLinejoin="round"
            />
            <path
              d="M 40 66 Q 64 54 88 50"
              fill="none"
              stroke={cfg.highlight}
              strokeWidth="3"
              strokeLinecap="round"
            />
            <path
              d="M 162 100 Q 186 96 206 90"
              fill="none"
              stroke={cfg.highlight}
              strokeWidth="2.6"
              strokeLinecap="round"
            />
          </g>
        </g>
      );

    case "flurry":
      return (
        <g data-effect-shape="flurry">
          <g className="anc-vfx__piece anc-vfx__anim-flurry anc-vfx__anim-flurry--1">
            <path
              d="M 60 44 Q 94 58 130 84 Q 92 72 56 54 Z"
              fill={cfg.primary}
              stroke={INK}
              strokeWidth="3"
              strokeLinejoin="round"
            />
            <path d="M 70 50 Q 96 62 120 78 Q 92 68 66 54 Z" fill="#FFFDF5" />
            <circle cx="96" cy="64" r="3.5" fill={cfg.secondary} stroke={INK} strokeWidth="2" />
          </g>
          <g className="anc-vfx__piece anc-vfx__anim-flurry anc-vfx__anim-flurry--2">
            <path
              d="M 180 42 Q 146 66 108 92 Q 140 58 174 36 Z"
              fill={cfg.secondary}
              stroke={INK}
              strokeWidth="3"
              strokeLinejoin="round"
            />
            <path d="M 170 46 Q 144 64 118 82 Q 142 58 166 42 Z" fill="#FFFDF5" />
            <circle cx="144" cy="64" r="3.5" fill={cfg.highlight} stroke={INK} strokeWidth="2" />
          </g>
          <g className="anc-vfx__piece anc-vfx__anim-flurry anc-vfx__anim-flurry--3">
            <path
              d="M 72 110 Q 118 82 172 56 Q 124 94 80 116 Z"
              fill={cfg.primary}
              stroke={INK}
              strokeWidth="3.2"
              strokeLinejoin="round"
            />
            <path d="M 86 104 Q 120 82 158 64 Q 124 90 92 108 Z" fill="#FFFDF5" />
            <path
              d={sparkle4Path(124, 84, 13, 4)}
              fill="#FFFDF5"
              stroke={INK}
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
          </g>
        </g>
      );

    case "heal":
      return (
        <g data-effect-shape="heal">
          <g className="anc-vfx__piece anc-vfx__anim-ring">
            <ellipse
              cx="120"
              cy="98"
              rx="58"
              ry="17"
              fill="#5CE08A"
              fillOpacity="0.26"
              stroke="#FFE17D"
              strokeWidth="3"
            />
            <ellipse
              cx="120"
              cy="98"
              rx="42"
              ry="11"
              fill="none"
              stroke="#B7FFD0"
              strokeWidth="2"
            />
          </g>
          <g className="anc-vfx__piece anc-vfx__anim-rise">
            <path
              d={plusCrossPath(120, 68, 20, 6.5)}
              fill="#45D47E"
              stroke={INK}
              strokeWidth="3"
              strokeLinejoin="round"
            />
            <rect x="116" y="51" width="8" height="10" rx="2" fill="#DCFFE8" />
          </g>
          <g className="anc-vfx__piece anc-vfx__anim-rise anc-vfx__delay-1">
            <path
              d={plusCrossPath(78, 84, 13, 4.5)}
              fill="#6CE89A"
              stroke={INK}
              strokeWidth="2.5"
              strokeLinejoin="round"
            />
            <circle cx="96" cy="48" r="3.5" fill="#FFE17D" stroke={INK} strokeWidth="1.8" />
          </g>
          <g className="anc-vfx__piece anc-vfx__anim-rise anc-vfx__delay-2">
            <path
              d={plusCrossPath(162, 78, 14, 4.8)}
              fill="#FFD84D"
              stroke={INK}
              strokeWidth="2.6"
              strokeLinejoin="round"
            />
            <circle cx="148" cy="46" r="3" fill="#DCFFE8" stroke={INK} strokeWidth="1.8" />
          </g>
        </g>
      );

    case "shield":
      return (
        <g data-effect-shape="shield">
          <g className="anc-vfx__piece anc-vfx__anim-ring">
            <polygon
              points="120,20 174,46 174,102 120,128 66,102 66,46"
              fill="none"
              stroke="#A6E6FF"
              strokeWidth="3"
              strokeLinejoin="round"
            />
          </g>
          <g className="anc-vfx__piece anc-vfx__anim-shield">
            <path
              d="M 120 28 L 164 50 L 160 94 Q 144 114 120 122 Q 96 114 80 94 L 76 50 Z"
              fill="#5BC0F8"
              fillOpacity="0.46"
              stroke={INK}
              strokeWidth="3.5"
              strokeLinejoin="round"
            />
            <path
              d="M 120 35 L 157 54 L 154 91 Q 140 108 120 115 Q 100 108 86 91 L 83 54 Z"
              fill="none"
              stroke="#2C82C9"
              strokeWidth="4"
              strokeLinejoin="round"
            />
            <path
              d="M 92 54 L 116 42 L 104 82 L 88 86 Z"
              fill="#EEFAFF"
              fillOpacity="0.82"
            />
            <path
              d="M 124 44 L 136 48 L 122 86 L 112 82 Z"
              fill="#EEFAFF"
              fillOpacity="0.65"
            />
            <polygon
              points="120,22 128,31 120,40 112,31"
              fill="#FFD84D"
              stroke={INK}
              strokeWidth="2.5"
              strokeLinejoin="round"
            />
          </g>
        </g>
      );

    case "recovery":
      return (
        <g data-effect-shape="recovery">
          <g className="anc-vfx__piece anc-vfx__anim-ring">
            <ellipse
              cx="120"
              cy="98"
              rx="56"
              ry="15"
              fill="#52D980"
              fillOpacity="0.2"
              stroke="#52D980"
              strokeWidth="3.2"
            />
            <ellipse
              cx="120"
              cy="64"
              rx="40"
              ry="11"
              fill="none"
              stroke="#C8FFCE"
              strokeWidth="2.5"
            />
          </g>
          <g className="anc-vfx__piece anc-vfx__anim-rise">
            <path
              d="M 86 92 Q 62 74 74 52 Q 96 58 92 84 Z"
              fill="#4AC96F"
              stroke={INK}
              strokeWidth="2.8"
              strokeLinejoin="round"
            />
            <path d="M 76 58 Q 88 64 87 80 Q 74 74 76 58 Z" fill="#C2FF9E" />
            <path d="M 86 88 Q 82 72 78 60" fill="none" stroke={INK} strokeWidth="2" strokeLinecap="round" />
          </g>
          <g className="anc-vfx__piece anc-vfx__anim-rise anc-vfx__delay-1">
            <path
              d="M 154 84 Q 178 66 166 44 Q 144 50 148 76 Z"
              fill="#4AC96F"
              stroke={INK}
              strokeWidth="2.8"
              strokeLinejoin="round"
            />
            <path d="M 164 50 Q 152 56 153 72 Q 166 66 164 50 Z" fill="#C2FF9E" />
            <path d="M 154 80 Q 158 64 162 52" fill="none" stroke={INK} strokeWidth="2" strokeLinecap="round" />
            <circle cx="120" cy="48" r="5" fill="#B8FFCA" stroke={INK} strokeWidth="2.2" />
            <circle cx="104" cy="72" r="3.5" fill="#FFE17D" stroke={INK} strokeWidth="1.8" />
            <circle cx="136" cy="64" r="3.5" fill="#6EE7A0" stroke={INK} strokeWidth="1.8" />
          </g>
        </g>
      );

    case "dot":
      if (effectKind === "burn") {
        return (
          <g data-effect-shape="burn">
            <g className="anc-vfx__piece anc-vfx__anim-rise">
              <path
                d="M 120 34 Q 144 58 138 86 Q 134 106 120 108 Q 104 106 102 86 Q 98 62 120 34 Z"
                fill="#F06429"
                stroke={INK}
                strokeWidth="3.2"
                strokeLinejoin="round"
              />
              <path
                d="M 120 56 Q 132 72 128 92 Q 120 100 112 92 Q 108 72 120 56 Z"
                fill="#FFD84D"
              />
              <circle cx="120" cy="84" r="5" fill="#FFF7CC" />
            </g>
            <g className="anc-vfx__piece anc-vfx__anim-rise anc-vfx__delay-1">
              <path
                d="M 86 58 Q 100 74 96 92 Q 92 104 84 104 Q 74 102 74 90 Q 74 74 86 58 Z"
                fill="#F06429"
                stroke={INK}
                strokeWidth="2.6"
                strokeLinejoin="round"
              />
              <path d="M 86 72 Q 92 84 88 94 Q 82 96 80 90 Q 80 80 86 72 Z" fill="#FFD84D" />
              <circle cx="98" cy="42" r="3.5" fill="#FFD84D" stroke={INK} strokeWidth="1.8" />
            </g>
            <g className="anc-vfx__piece anc-vfx__anim-rise anc-vfx__delay-2">
              <path
                d="M 154 54 Q 168 72 164 90 Q 160 102 152 102 Q 142 100 142 88 Q 142 72 154 54 Z"
                fill="#F06429"
                stroke={INK}
                strokeWidth="2.6"
                strokeLinejoin="round"
              />
              <path d="M 154 68 Q 160 80 156 90 Q 150 94 148 86 Q 148 76 154 68 Z" fill="#FFD84D" />
              <circle cx="142" cy="36" r="3.5" fill="#FF9E3D" stroke={INK} strokeWidth="1.8" />
            </g>
          </g>
        );
      }

      if (effectKind === "poison") {
        return (
          <g data-effect-shape="poison">
            <g className="anc-vfx__piece anc-vfx__anim-rise">
              <circle cx="118" cy="76" r="18" fill="#62D95B" stroke={INK} strokeWidth="3" />
              <circle cx="112" cy="70" r="5" fill="#DCFFBA" />
              <circle cx="152" cy="88" r="14" fill="#9B5DE5" stroke={INK} strokeWidth="2.8" />
              <circle cx="147" cy="83" r="4" fill="#EAD6FF" />
            </g>
            <g className="anc-vfx__piece anc-vfx__anim-rise anc-vfx__delay-1">
              <circle cx="88" cy="64" r="13" fill="#9B5DE5" stroke={INK} strokeWidth="2.8" />
              <circle cx="84" cy="59" r="3.8" fill="#EAD6FF" />
              <circle cx="86" cy="96" r="9" fill="#4CC750" stroke={INK} strokeWidth="2.4" />
              <circle cx="83" cy="93" r="2.6" fill="#DCFFBA" />
            </g>
            <g className="anc-vfx__piece anc-vfx__anim-rise anc-vfx__delay-2">
              <circle cx="148" cy="56" r="11" fill="#62D95B" stroke={INK} strokeWidth="2.6" />
              <circle cx="144" cy="52" r="3.2" fill="#DCFFBA" />
              <circle cx="124" cy="44" r="6" fill="#B57BFF" stroke={INK} strokeWidth="2.2" />
            </g>
          </g>
        );
      }

      return (
        <g data-effect-shape="dot">
          <g className="anc-vfx__piece anc-vfx__anim-pulse">
            <circle cx="120" cy="75" r="38" fill="none" stroke={INK} strokeWidth="10" />
            <circle cx="120" cy="75" r="38" fill="none" stroke="#E86A33" strokeWidth="5.5" />
            <circle cx="120" cy="75" r="25" fill="none" stroke="#FFD066" strokeWidth="3" strokeDasharray="8 6" />
            <polygon points="120,26 127,40 113,40" fill="#FFD066" stroke={INK} strokeWidth="2.4" strokeLinejoin="round" />
            <polygon points="120,124 127,110 113,110" fill="#FFD066" stroke={INK} strokeWidth="2.4" strokeLinejoin="round" />
            <polygon points="70,75 84,68 84,82" fill="#FFD066" stroke={INK} strokeWidth="2.4" strokeLinejoin="round" />
            <polygon points="170,75 156,68 156,82" fill="#FFD066" stroke={INK} strokeWidth="2.4" strokeLinejoin="round" />
            <polygon points="120,63 132,75 120,87 108,75" fill="#E86A33" stroke={INK} strokeWidth="2.6" strokeLinejoin="round" />
          </g>
        </g>
      );

    case "stun":
      return (
        <g data-effect-shape="stun">
          <g className="anc-vfx__piece anc-vfx__anim-orbit">
            <ellipse
              cx="120"
              cy="74"
              rx="54"
              ry="20"
              transform="rotate(-8 120 74)"
              fill="none"
              stroke={INK}
              strokeWidth="5"
              strokeDasharray="12 8"
              opacity="0.45"
            />
            <ellipse
              cx="120"
              cy="74"
              rx="54"
              ry="20"
              transform="rotate(-8 120 74)"
              fill="none"
              stroke="#FFE27A"
              strokeWidth="3"
              strokeDasharray="12 8"
            />
            <path
              d={star5Path(120, 48, 16, 7.2)}
              fill="#FFD84D"
              stroke={INK}
              strokeWidth="2.8"
              strokeLinejoin="round"
            />
            <path d={star5Path(120, 48, 8, 3.8)} fill="#FFF9D6" />
            <path
              d={star5Path(74, 82, 13.5, 6)}
              fill="#FFD84D"
              stroke={INK}
              strokeWidth="2.6"
              strokeLinejoin="round"
            />
            <path d={star5Path(74, 82, 6.5, 3)} fill="#FFF9D6" />
            <path
              d={star5Path(166, 70, 14.5, 6.5)}
              fill="#FFD84D"
              stroke={INK}
              strokeWidth="2.6"
              strokeLinejoin="round"
            />
            <path d={star5Path(166, 70, 7, 3.2)} fill="#FFF9D6" />
          </g>
        </g>
      );

    case "provoke":
      return (
        <g data-effect-shape="provoke">
          <g className="anc-vfx__piece anc-vfx__anim-ring">
            <circle cx="120" cy="75" r="46" fill="none" stroke={INK} strokeWidth="8.5" />
            <circle cx="120" cy="75" r="46" fill="none" stroke="#D94336" strokeWidth="4.5" />
            <circle cx="120" cy="75" r="32" fill="none" stroke="#FFB830" strokeWidth="3.5" />
          </g>
          <g className="anc-vfx__piece anc-vfx__anim-pulse">
            <path
              d="M 111 42 H 129 L 125 80 H 115 Z"
              fill="#FFD84D"
              stroke={INK}
              strokeWidth="3.2"
              strokeLinejoin="round"
            />
            <path d="M 115 46 H 121 L 119 75 H 116 Z" fill="#FFF8D6" />
            <circle cx="120" cy="95" r="7.5" fill="#E0463A" stroke={INK} strokeWidth="3" />
            <circle cx="118" cy="93" r="2.5" fill="#FFD84D" />
            <path d="M 80 42 L 90 52" stroke="#FFB830" strokeWidth="4" strokeLinecap="round" />
            <path d="M 160 42 L 150 52" stroke="#FFB830" strokeWidth="4" strokeLinecap="round" />
            <path d="M 80 108 L 90 98" stroke="#D94336" strokeWidth="4" strokeLinecap="round" />
            <path d="M 160 108 L 150 98" stroke="#D94336" strokeWidth="4" strokeLinecap="round" />
          </g>
        </g>
      );

    case "speed":
      if (effectKind === "speedDown") {
        return (
          <g data-effect-shape="speedDown">
            <g className="anc-vfx__piece anc-vfx__anim-drop">
              <path
                d="M 76 42 Q 120 62 164 42 Q 120 76 76 42 Z"
                fill="#9AB2D4"
                stroke={INK}
                strokeWidth="3"
                strokeLinejoin="round"
              />
            </g>
            <g className="anc-vfx__piece anc-vfx__anim-drop anc-vfx__delay-1">
              <path
                d="M 68 68 Q 120 92 172 68 Q 120 108 68 68 Z"
                fill="#6C83A8"
                stroke={INK}
                strokeWidth="3.2"
                strokeLinejoin="round"
              />
              <path d="M 92 78 Q 120 92 148 78 Q 120 98 92 78 Z" fill="#D9E6F7" />
            </g>
            <g className="anc-vfx__piece anc-vfx__anim-drop anc-vfx__delay-2">
              <path
                d="M 82 98 Q 120 116 158 98 Q 120 130 82 98 Z"
                fill="#52688C"
                stroke={INK}
                strokeWidth="3"
                strokeLinejoin="round"
              />
            </g>
          </g>
        );
      }

      return (
        <g data-effect-shape="speedUp">
          <g className="anc-vfx__piece anc-vfx__anim-dash">
            <path
              d="M 64 46 L 88 75 L 64 104 L 78 104 L 104 75 L 78 46 Z"
              fill="#56DCF0"
              stroke={INK}
              strokeWidth="3"
              strokeLinejoin="round"
            />
          </g>
          <g className="anc-vfx__piece anc-vfx__anim-dash anc-vfx__delay-1">
            <path
              d="M 102 44 L 128 75 L 102 106 L 118 106 L 146 75 L 118 44 Z"
              fill="#FFD84D"
              stroke={INK}
              strokeWidth="3.2"
              strokeLinejoin="round"
            />
            <path d="M 114 52 L 134 75 L 114 98 L 120 98 L 140 75 L 120 52 Z" fill="#FFF9D6" />
          </g>
          <g className="anc-vfx__piece anc-vfx__anim-dash anc-vfx__delay-2">
            <path
              d="M 142 48 L 166 75 L 142 102 L 156 102 L 180 75 L 156 48 Z"
              fill="#7CF0FF"
              stroke={INK}
              strokeWidth="3"
              strokeLinejoin="round"
            />
            <path d="M 46 46 H 74" stroke="#E8FDFF" strokeWidth="3" strokeLinecap="round" />
            <path d="M 42 104 H 70" stroke="#FFE17D" strokeWidth="3" strokeLinecap="round" />
          </g>
        </g>
      );

    case "invisible":
      return (
        <g data-effect-shape="invisible">
          <g className="anc-vfx__piece anc-vfx__anim-veil">
            <ellipse
              cx="120"
              cy="75"
              rx="56"
              ry="34"
              fill="#E8E3FF"
              fillOpacity="0.28"
              stroke="#A89AD9"
              strokeWidth="3"
            />
            <ellipse
              cx="120"
              cy="75"
              rx="42"
              ry="22"
              transform="rotate(-14 120 75)"
              fill="none"
              stroke="#F7F5FF"
              strokeWidth="3.5"
              strokeOpacity="0.88"
            />
            <ellipse
              cx="120"
              cy="75"
              rx="28"
              ry="15"
              transform="rotate(14 120 75)"
              fill="none"
              stroke={INK}
              strokeWidth="2.4"
              strokeOpacity="0.5"
              strokeDasharray="10 6"
            />
            <path d={sparkle4Path(78, 56, 10, 3)} fill="#FFFFFF" stroke={INK} strokeWidth="1.8" strokeLinejoin="round" />
            <path d={sparkle4Path(162, 60, 9, 2.8)} fill="#E8E3FF" stroke={INK} strokeWidth="1.8" strokeLinejoin="round" />
            <path d={sparkle4Path(96, 98, 8, 2.5)} fill="#FFFFFF" stroke={INK} strokeWidth="1.6" strokeLinejoin="round" />
            <path d={sparkle4Path(148, 94, 7.5, 2.4)} fill="#E8E3FF" stroke={INK} strokeWidth="1.6" strokeLinejoin="round" />
          </g>
        </g>
      );

    case "cleanse":
      return (
        <g data-effect-shape="cleanse">
          <g className="anc-vfx__piece anc-vfx__anim-bloom">
            <circle cx="120" cy="75" r="24" fill="#FFF8D1" fillOpacity="0.62" />
            <circle cx="120" cy="75" r="40" fill="none" stroke={INK} strokeWidth="8.5" strokeOpacity="0.65" />
            <circle cx="120" cy="75" r="40" fill="none" stroke="#FFE17D" strokeWidth="5" />
            <circle cx="120" cy="75" r="32" fill="none" stroke="#8CE8FF" strokeWidth="2.6" />
            <path d={sparkle4Path(120, 26, 12, 3.8)} fill="#FFFDF0" stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
            <path d={sparkle4Path(120, 124, 12, 3.8)} fill="#FFFDF0" stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
            <path d={sparkle4Path(70, 75, 12, 3.8)} fill="#FFE17D" stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
            <path d={sparkle4Path(170, 75, 12, 3.8)} fill="#FFE17D" stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
            <circle cx="88" cy="44" r="4" fill="#8CE8FF" stroke={INK} strokeWidth="2" />
            <circle cx="152" cy="44" r="4" fill="#8CE8FF" stroke={INK} strokeWidth="2" />
            <circle cx="88" cy="106" r="4" fill="#FFE17D" stroke={INK} strokeWidth="2" />
            <circle cx="152" cy="106" r="4" fill="#FFE17D" stroke={INK} strokeWidth="2" />
          </g>
        </g>
      );

    case "empowerExpose":
      if (effectKind === "expose") {
        return (
          <g data-effect-shape="expose">
            <g className="anc-vfx__piece anc-vfx__anim-ring">
              <circle
                cx="120"
                cy="75"
                r="46"
                fill="none"
                stroke="#E85342"
                strokeWidth="3.5"
                strokeDasharray="16 11"
              />
              <path d="M 120 20 V 34" stroke={INK} strokeWidth="6" strokeLinecap="round" />
              <path d="M 120 20 V 34" stroke="#F25C43" strokeWidth="3.2" strokeLinecap="round" />
              <path d="M 120 116 V 130" stroke={INK} strokeWidth="6" strokeLinecap="round" />
              <path d="M 120 116 V 130" stroke="#F25C43" strokeWidth="3.2" strokeLinecap="round" />
              <path d="M 65 75 H 79" stroke={INK} strokeWidth="6" strokeLinecap="round" />
              <path d="M 65 75 H 79" stroke="#F25C43" strokeWidth="3.2" strokeLinecap="round" />
              <path d="M 161 75 H 175" stroke={INK} strokeWidth="6" strokeLinecap="round" />
              <path d="M 161 75 H 175" stroke="#F25C43" strokeWidth="3.2" strokeLinecap="round" />
            </g>
            <g className="anc-vfx__piece anc-vfx__anim-expose">
              <path
                d="M 117 44 L 92 54 L 94 86 Q 103 99 116 106 L 111 86 L 119 74 L 112 61 Z"
                fill="#E85D4A"
                stroke={INK}
                strokeWidth="3"
                strokeLinejoin="round"
              />
              <path d="M 98 58 L 112 52 L 108 72 L 98 76 Z" fill="#FFD2C2" opacity="0.8" />
              <path
                d="M 125 44 L 150 54 L 148 86 Q 139 99 126 106 L 121 86 L 129 74 L 122 61 Z"
                fill="#D14436"
                stroke={INK}
                strokeWidth="3"
                strokeLinejoin="round"
              />
              <path
                d="M 121 44 L 116 61 L 124 74 L 116 86 L 121 106"
                fill="none"
                stroke="#FFE17D"
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </g>
          </g>
        );
      }

      return (
        <g data-effect-shape="empower">
          <g className="anc-vfx__piece anc-vfx__anim-ring">
            <ellipse
              cx="120"
              cy="96"
              rx="56"
              ry="16"
              fill="#FFE17D"
              fillOpacity="0.26"
              stroke="#F5B324"
              strokeWidth="2.8"
            />
          </g>
          <g className="anc-vfx__piece anc-vfx__anim-rise">
            <path
              d="M 92 78 L 120 42 L 148 78 L 134 78 L 120 60 L 106 78 Z"
              fill="#F5B324"
              stroke={INK}
              strokeWidth="3.2"
              strokeLinejoin="round"
            />
            <path d="M 102 74 L 120 50 L 138 74 L 130 74 L 120 60 L 110 74 Z" fill="#FFF3B0" />
          </g>
          <g className="anc-vfx__piece anc-vfx__anim-rise anc-vfx__delay-1">
            <path
              d="M 64 102 L 84 78 L 104 102 L 94 102 L 84 90 L 74 102 Z"
              fill="#FFD84D"
              stroke={INK}
              strokeWidth="2.8"
              strokeLinejoin="round"
            />
            <path
              d="M 136 102 L 156 78 L 176 102 L 166 102 L 156 90 L 146 102 Z"
              fill="#FFD84D"
              stroke={INK}
              strokeWidth="2.8"
              strokeLinejoin="round"
            />
            <path d={sparkle4Path(102, 42, 7.5, 2.4)} fill="#FFF8D6" stroke={INK} strokeWidth="1.8" strokeLinejoin="round" />
            <path d={sparkle4Path(138, 42, 7.5, 2.4)} fill="#FFF8D6" stroke={INK} strokeWidth="1.8" strokeLinejoin="round" />
          </g>
        </g>
      );
  }
}

/**
 * Clean, smooth Cartoon Cel-Shaded 13-effect battle animation overlay (#537, #207).
 * Mount over a battle stage; toggle `active={true}` with the skill's `effectType` (and optional `effectKind`)
 * to play a crisp, readable (~1000ms) anti-aliased impact animation.
 */
export function SkillVfx({
  rootClassId,
  active,
  direction = "to-right",
  effectType,
  effectKind,
  skillName,
  rare = false,
  ex = false,
  onComplete,
  className,
}: SkillVfxProps) {
  const cfg = ELEMENT_VFX_CONFIG[rootClassId] ?? ELEMENT_VFX_CONFIG.emberoth;
  const resolved = normalizeEffectProps(effectType, effectKind);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  useEffect(() => {
    if (!active) return;

    const reduced =
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const duration = reduced ? VFX_REDUCED_MOTION_MS : VFX_DURATION_MS;
    const timer = window.setTimeout(() => {
      onCompleteRef.current?.();
    }, duration);

    return () => {
      window.clearTimeout(timer);
    };
  }, [active, cfg.id, direction, resolved.effectType, resolved.effectKind, skillName, rare, ex]);

  const isDirectional =
    resolved.effectType === "strike" ||
    resolved.effectType === "sweep" ||
    resolved.effectType === "flurry" ||
    (resolved.effectType === "speed" && resolved.effectKind !== "speedDown");

  const mirrorTransform = isDirectional && direction === "to-left" ? "translate(240 0) scale(-1 1)" : undefined;

  return (
    <div
      className={cx(
        "anc-vfx",
        `anc-vfx--${cfg.id}`,
        `anc-vfx--${direction}`,
        `anc-vfx--effect-${resolved.effectType}`,
        resolved.effectKind && `anc-vfx--kind-${resolved.effectKind}`,
        active && "anc-vfx--active",
        rare && "anc-vfx--rare",
        ex && "anc-vfx--ex",
        className,
      )}
      data-vfx-class={cfg.id}
      data-vfx-motif={cfg.motif}
      data-vfx-active={active ? "true" : "false"}
      data-vfx-direction={direction}
      data-effect-type={resolved.effectType}
      data-effect-kind={resolved.effectKind}
      data-vfx-rare={rare ? "true" : undefined}
      data-vfx-ex={ex ? "true" : undefined}
      aria-hidden={!active || !skillName}
    >
      {active && <span className="anc-vfx__burst" aria-hidden="true" />}
      {active && (
        <svg
          className={cx(
            "anc-vfx__svg",
            `anc-vfx__svg--${resolved.effectType}`,
            resolved.effectKind && `anc-vfx__svg--kind-${resolved.effectKind}`,
          )}
          viewBox="0 0 240 150"
          shapeRendering="geometricPrecision"
          data-effect-type={resolved.effectType}
          data-effect-kind={resolved.effectKind}
          aria-hidden="true"
          focusable="false"
        >
          {rare && (
            <g className="anc-vfx__piece anc-vfx__anim-ring" data-vfx-rare-ring="true">
              <circle
                cx="120"
                cy="75"
                r="56"
                fill="none"
                stroke={INK}
                strokeWidth="4.5"
                strokeOpacity="0.4"
              />
              <circle
                cx="120"
                cy="75"
                r="56"
                fill="none"
                stroke="#FFF6CC"
                strokeWidth="2.4"
              />
            </g>
          )}
          <g transform={mirrorTransform}>{renderEffectGeometry(resolved, cfg)}</g>
          {ex && (
            <g className="anc-vfx__piece anc-vfx__anim-sparkle" data-vfx-ex-sparkles="true">
              <path
                d={sparkle4Path(62, 34, 10, 3)}
                fill="#FFD84D"
                stroke={INK}
                strokeWidth="2"
                strokeLinejoin="round"
              />
              <path
                d={sparkle4Path(180, 38, 11, 3.2)}
                fill="#FFF8D6"
                stroke={INK}
                strokeWidth="2"
                strokeLinejoin="round"
              />
              <path
                d={sparkle4Path(172, 114, 9, 2.8)}
                fill="#FFD84D"
                stroke={INK}
                strokeWidth="2"
                strokeLinejoin="round"
              />
            </g>
          )}
        </svg>
      )}
      {active && skillName && (
        <div className="anc-vfx__banner" role="status" aria-live="polite">
          <PixelIcon name={cfg.id} scale={1} className="anc-vfx__banner-icon" />
          <span className="anc-vfx__banner-name">{skillName}</span>
          {ex && <span className="anc-vfx__banner-ex">EX</span>}
        </div>
      )}
    </div>
  );
}
