// Shared types for the 60fps canvas battle VFX engine (BattleVfxCanvas), its recipe catalog and resolver.
// Pure data shapes only: no game rules, no DOM. Painted sprites live in apps/web/public/assets/vfx/.
import type { BodyPartSlot, RootClassId } from "../creatureRegistry";

/** The 28 painted 320x320 RGBA FX sprites: four per root class plus four celestial ultra motifs. */
export const VFX_SPRITE_IDS = [
  "emberoth-slash",
  "emberoth-wings",
  "emberoth-halo",
  "emberoth-burst",
  "thalune-slash",
  "thalune-halo",
  "thalune-wave",
  "thalune-dome",
  "noctharn-scythes",
  "noctharn-sigil",
  "noctharn-venom",
  "noctharn-vortex",
  "gravorn-quake",
  "gravorn-spikes",
  "gravorn-shield",
  "gravorn-meteor",
  "zephyrn-cyclone",
  "zephyrn-slash",
  "zephyrn-lightning",
  "zephyrn-wings",
  "briaroth-whip",
  "briaroth-bloom",
  "briaroth-roots",
  "briaroth-ward",
  "ultra-halo",
  "ultra-slash",
  "ultra-wings",
  "ultra-vortex",
] as const;

export type VfxSpriteId = (typeof VFX_SPRITE_IDS)[number];

/** Runtime URL of a painted FX sprite (served from apps/web/public). */
export const vfxSpriteUrl = (id: VfxSpriteId): string => `/assets/vfx/${id}.png`;

/** Motion choreographies the canvas engine knows how to animate. */
export const VFX_ARCHETYPES = [
  "slash-sweep",
  "twin-cross-slash",
  "flurry-barrage",
  "volumetric-beam",
  "fractal-lightning",
  "comet-dash",
  "projectile-volley",
  "sky-meteor",
  "ground-eruption",
  "tidal-wave",
  "cyclone-vortex",
  "wing-unfurl",
  "halo-bloom",
  "dome-shield",
  "hex-curse",
  "shadow-veil",
  "whip-lash",
  "spore-blossom",
] as const;

export type VfxArchetype = (typeof VFX_ARCHETYPES)[number];

export const PARTICLE_KINDS = [
  "spark",
  "ember",
  "droplet",
  "petal",
  "shard",
  "smoke",
  "star",
  "bubble",
  "feather",
  "rune",
  "leaf",
  "wisp",
] as const;

export type ParticleKind = (typeof PARTICLE_KINDS)[number];

export type VfxShake = "none" | "light" | "medium" | "heavy";

/** Where the delivery lands. Status accents follow their own side rule (debuffs on foes, buffs on friends). */
export type VfxTargetMode = "single-enemy" | "all-enemies" | "self" | "ally" | "all-allies";

/** Lingering status motif drawn after impact. Labels follow the battle effect menu, plus thorns for unlabelled damage over time. */
export type VfxStatusAccent =
  | "burn"
  | "poison"
  | "thorns"
  | "stun"
  | "slow"
  | "haste"
  | "expose"
  | "empower"
  | "provoke"
  | "invisible"
  | "cleanse"
  | "shield"
  | "heal"
  | "regen";

export type VfxTrailStyle = "ribbon" | "sparks" | "smoke" | "droplets" | "leaves" | "feathers" | "shards" | "none";

export interface VfxRecipe {
  /** Catalog key: a common skill id, "plain-attack", "rare:<class>:<part>", "ultra:<part>" or "generic:<effect>". */
  readonly id: string;
  readonly spritePrimary: VfxSpriteId;
  readonly spriteSecondary?: VfxSpriteId;
  readonly archetype: VfxArchetype;
  /** Whole cast length, 1080..1450 ms. */
  readonly durationMs: number;
  /** Moment the hit (or the blessing) lands, inside the delivery window. */
  readonly impactMs: number;
  readonly shake: VfxShake;
  readonly hitCount: 1 | 2 | 3 | 4;
  readonly targetMode: VfxTargetMode;
  readonly primaryColor: string;
  readonly secondaryColor: string;
  readonly coreColor: string;
  readonly particleKind: ParticleKind;
  /** Physics particles for the impact and ambience, 80..220. */
  readonly particleCount: number;
  readonly statusAccent?: VfxStatusAccent;
  /** Beam thickness in CSS px at scale 1 (volumetric-beam only). */
  readonly beamWidth?: number;
  readonly trailStyle?: VfxTrailStyle;
  /** Overall size multiplier; rare ultimates use 1.32 and ultra skills use 1.4. */
  readonly scale?: number;
  /** Body part the cast leaves from (crown beams leave the head, tail lashes leave the tail). */
  readonly originPart?: BodyPartSlot;
  readonly rare?: boolean;
  readonly ultra?: boolean;
  /** Short plain description of the motif, for QA tooling and tests. */
  readonly motifLabel: string;
}

/** A point inside the arena, normalised 0..1 on each axis. `size` is the fighter's height as a share of arena height. */
export interface VfxAnchorPoint {
  readonly x: number;
  readonly y: number;
  readonly size?: number;
}

/** Everything the resolver may know about a cast. Any field can be missing (hidden or sealed skills). */
export interface ResolveAaaSkillVfxInput {
  readonly skillId?: string | null;
  readonly artKey?: string | null;
  readonly rootClassId?: RootClassId | string | null;
  readonly partSlot?: BodyPartSlot | string | null;
  readonly rare?: boolean | null;
  readonly ultra?: boolean | null;
  readonly effectType?: string | null;
  readonly effectKind?: string | null;
}

export const VFX_DURATION_RANGE = { min: 1080, max: 1450 } as const;
export const VFX_PARTICLE_RANGE = { min: 80, max: 220 } as const;
