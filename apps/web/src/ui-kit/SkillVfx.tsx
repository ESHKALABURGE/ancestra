// Per-skill 60fps AAA battle animation engine (#565, #537, #207).
// Renders lore-matched canvas VFX for all 72 common skills, 24 rare body-part slots (zero rare names/IDs
// in browser code for Season 1 Seed safety), plain attack, and classless fallbacks via <BattleVfxCanvas />,
// while preserving backward compatibility for existing SkillVfxProps and battle effect resolver helpers.
import type { BodyPartSlot, RootClassId } from "./creatureRegistry";
import { cx } from "./cx";
import { PixelIcon } from "./PixelIcon";
import { resolveAaaSkillVfx } from "./vfx/aaaVfxCatalog";
import type { VfxAnchorPoint } from "./vfx/aaaVfxTypes";
import { BattleVfxCanvas } from "./vfx/BattleVfxCanvas";

export type VfxDirection = "to-right" | "to-left";

/** Canonical 14 generic battle effect types from docs/design/battle.md section 7.1. */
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
  "mana",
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
  /** Root class of the SKILL being cast (used for subtle accent tinting, fallback matching & callout emblem). */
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
  /** Rare (tier 3) skill: selects the class + body-part rare ultimate recipe and golden grandeur. */
  rare?: boolean;
  /** Classless mythic ultra skill: selects the celestial ultra body-part recipe and imperial gold starlight aura. */
  ultra?: boolean;
  /** EX gene skill: adds crisp golden sparkle burst and gilded callout flare. */
  ex?: boolean;
  /** Permanent common skill id or "plain-attack" for bespoke AAA canvas animation lookup. */
  skillId?: string | null;
  /** Optional permanent art key override (used in sealed Season 1 worlds). */
  artKey?: string | null;
  /** Body part slot (used for caster origin anchor and zero-leak rare body-part ultimates). */
  partSlot?: BodyPartSlot | null;
  /** Normalized 0..1 arena position of the casting creature. */
  origin?: VfxAnchorPoint | null;
  /** Normalized 0..1 arena positions of the struck or blessed target(s). */
  targets?: readonly VfxAnchorPoint[] | null;
  /** Optional deterministic 0..1 animation scrub progress for visual QA frames. */
  scrubProgress?: number;
  /** Optional callback fired once the animation finishes. */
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

/** Canonical elemental palettes for the First Six root classes (used for callouts and backward-compatible helpers). */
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
    primary: "#1E5EC2",
    secondary: "#6EC0FF",
    highlight: "#F2FAFF",
    deep: "#113270",
    spark: "#9ED4FF",
  },
  zephyrn: {
    id: "zephyrn",
    motif: "windslash",
    label: "Gale",
    primary: "#D9A124",
    secondary: "#FFF3C4",
    highlight: "#FFFFFF",
    deep: "#6B4E10",
    spark: "#FFE899",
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
    case "mana":
      return { effectType: "mana" };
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
    case "mana":
      return { effectType: "mana" };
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

/**
 * Full-arena 60fps AAA battle animation overlay (#565, #537, #207).
 * Mount over a battle stage; toggle `active={true}` with the cast's skill id, body part,
 * real fighter coordinates, and battle effect fallback to render painted FX sprites and physics particles.
 */
export function SkillVfx({
  rootClassId,
  active,
  direction = "to-right",
  effectType,
  effectKind,
  skillName,
  rare = false,
  ultra = false,
  ex = false,
  skillId,
  artKey,
  partSlot,
  origin,
  targets,
  scrubProgress,
  onComplete,
  className,
}: SkillVfxProps) {
  const cfg = ELEMENT_VFX_CONFIG[rootClassId] ?? ELEMENT_VFX_CONFIG.emberoth;
  const resolved = normalizeEffectProps(effectType, effectKind);
  const isRare = rare || ultra;
  const recipe = resolveAaaSkillVfx({
    skillId,
    artKey,
    rootClassId: ultra ? "ultra" : cfg.id,
    partSlot,
    rare: isRare,
    ultra,
    effectType: ultra && effectType === undefined ? undefined : resolved.effectType,
    effectKind: ultra && effectType === undefined ? undefined : resolved.effectKind,
  });

  return (
    <div
      className={cx(
        "anc-vfx",
        `anc-vfx--${cfg.id}`,
        `anc-vfx--${direction}`,
        `anc-vfx--effect-${resolved.effectType}`,
        resolved.effectKind && `anc-vfx--kind-${resolved.effectKind}`,
        active && "anc-vfx--active",
        isRare && "anc-vfx--rare",
        ultra && "anc-vfx--ultra",
        ex && "anc-vfx--ex",
        className,
      )}
      data-vfx-class={ultra ? "ultra" : cfg.id}
      data-vfx-motif={recipe.archetype}
      data-vfx-recipe={recipe.id}
      data-vfx-active={active ? "true" : "false"}
      data-vfx-direction={direction}
      data-effect-type={resolved.effectType}
      data-effect-kind={resolved.effectKind}
      data-vfx-rare={isRare ? "true" : undefined}
      data-vfx-ultra={ultra ? "true" : undefined}
      data-vfx-ex={ex ? "true" : undefined}
      aria-hidden={!active || !skillName}
    >
      {active && (
        <BattleVfxCanvas
          recipe={recipe}
          active={active}
          origin={origin}
          targets={targets}
          direction={direction}
          ex={ex}
          rare={isRare}
          ultra={ultra}
          scrubProgress={scrubProgress}
          seed={skillName ?? skillId ?? recipe.id}
          onComplete={onComplete}
        />
      )}
      {active && skillName && (
        <div className="anc-vfx__banner" role="status" aria-live="polite">
          <PixelIcon name={ultra ? "sparkle" : cfg.id} scale={1} className="anc-vfx__banner-icon" />
          <span className="anc-vfx__banner-name">{skillName}</span>
          {ex && <span className="anc-vfx__banner-ex">EX</span>}
        </div>
      )}
    </div>
  );
}
