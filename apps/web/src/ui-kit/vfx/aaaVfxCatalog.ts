// Lore-faithful VFX recipes for the plain attack, every common skill in content/classes/*.json (20 per class)
// and the 30 rare body-part slots. Rare skills are keyed only as "rare:<class>:<part>": no rare skill id or
// name is ever written here. Recipes are built from compact rows plus per-family palettes (the four common
// families of each class follow the order of the parts in the class file: two tier-1, then two tier-2).
import {
  CREATURE_PART_SLOTS,
  ROOT_CLASS_IDS,
  isRootClassId,
  type CreaturePartSlot,
  type RootClassId,
} from "../creatureRegistry";
import { lookupSkillVisual } from "../skillLookup";
import type {
  ParticleKind,
  ResolveAaaSkillVfxInput,
  VfxArchetype,
  VfxRecipe,
  VfxShake,
  VfxSpriteId,
  VfxStatusAccent,
  VfxTargetMode,
  VfxTrailStyle,
} from "./aaaVfxTypes";

type Pal = readonly [primary: string, secondary: string, core: string];
interface RowOpts {
  shake?: VfxShake;
  scale?: number;
  beam?: number;
  trail?: VfxTrailStyle;
  dur?: number;
  impact?: number;
  count?: number;
  pal?: Pal;
}
type Row = readonly [
  id: string,
  archetype: VfxArchetype,
  primary: VfxSpriteId,
  secondary: VfxSpriteId | null,
  mode: VfxTargetMode,
  hits: 1 | 2 | 3 | 4,
  particle: ParticleKind,
  accent: VfxStatusAccent | null,
  motif: string,
  opts?: RowOpts,
];
/** A row without its id (rare and generic rows get their key from where they sit). */
type Body = Row extends readonly [string, ...infer Rest] ? Rest : never;
type ClassRows = Readonly<Record<CreaturePartSlot, readonly [Row, Row, Row, Row]>>;

/** Per-archetype defaults: duration, impact, shake, particle count, trail. */
const ARCH: Readonly<Record<VfxArchetype, readonly [number, number, VfxShake, number, VfxTrailStyle]>> = {
  "slash-sweep": [1120, 430, "light", 120, "sparks"],
  "twin-cross-slash": [1180, 470, "medium", 140, "sparks"],
  "flurry-barrage": [1240, 380, "light", 150, "sparks"],
  "volumetric-beam": [1300, 560, "medium", 150, "ribbon"],
  "fractal-lightning": [1240, 480, "medium", 140, "sparks"],
  "comet-dash": [1180, 520, "medium", 140, "ribbon"],
  "projectile-volley": [1260, 540, "light", 150, "ribbon"],
  "sky-meteor": [1320, 640, "heavy", 180, "ribbon"],
  "ground-eruption": [1260, 520, "heavy", 170, "shards"],
  "tidal-wave": [1340, 600, "medium", 200, "droplets"],
  "cyclone-vortex": [1300, 560, "medium", 170, "feathers"],
  "wing-unfurl": [1280, 520, "none", 130, "feathers"],
  "halo-bloom": [1220, 480, "none", 120, "none"],
  "dome-shield": [1240, 500, "light", 110, "none"],
  "hex-curse": [1260, 540, "light", 120, "smoke"],
  "shadow-veil": [1220, 500, "none", 120, "smoke"],
  "whip-lash": [1200, 500, "medium", 130, "ribbon"],
  "spore-blossom": [1260, 520, "none", 140, "leaves"],
};

/** Four common families per class, in part order: [tier-1 a, tier-1 b, tier-2 a, tier-2 b]. */
const FAMILY: Readonly<Record<RootClassId, readonly [Pal, Pal, Pal, Pal]>> = {
  emberoth: [["#FF9F1C", "#FFE066", "#FFFBE8"], ["#F25C2A", "#FFB347", "#FFF1D0"], ["#E63B1F", "#FF8C2B", "#FFE7A8"], ["#FF6A13", "#FFD54A", "#FFFFFF"]],
  thalune: [["#3FB8E8", "#B5F1FF", "#FFFFFF"], ["#1FA4D4", "#8BEAF5", "#F0FFFF"], ["#1B86B5", "#5FD3DF", "#E6FDFF"], ["#1C5FA8", "#46B8E8", "#DFF6FF"]],
  noctharn: [["#A44FC2", "#F09AD6", "#FFF0FA"], ["#6A3CC0", "#B88CFF", "#F2E8FF"], ["#3B3FA8", "#8C9BFF", "#EEF0FF"], ["#3FAE45", "#B06CE8", "#EFFFD8"]],
  gravorn: [["#C29A5B", "#F0D9A0", "#FFF8E8"], ["#647A8C", "#B9CAD6", "#F4F8FB"], ["#9A6229", "#E0A54A", "#FFF0D0"], ["#857258", "#E8C46A", "#FFF6DC"]],
  zephyrn: [["#3FD6B8", "#DFFFF6", "#FFFFFF"], ["#36BCD8", "#BDF6FF", "#FFFFFF"], ["#22A890", "#96F0DC", "#F2FFFC"], ["#5468D8", "#9EE8FF", "#F4FBFF"]],
  briaroth: [["#8DB236", "#F2D45C", "#FFFBE0"], ["#5EC23E", "#C8FF8A", "#F8FFE8"], ["#2A9450", "#86E07A", "#EFFFE6"], ["#4A8228", "#D9475A", "#FFF0E8"]],
};

/** Rare ultimates get one richer palette per class. */
const RARE_PAL: Readonly<Record<RootClassId, Pal>> = {
  emberoth: ["#FFAA14", "#FFF1A6", "#FFFFFF"],
  thalune: ["#1A56C4", "#3FD6F2", "#F2FFFF"],
  noctharn: ["#4E2398", "#E8B84A", "#FFF6E0"],
  gravorn: ["#B07E28", "#FFD86A", "#FFFBEA"],
  zephyrn: ["#6E52F2", "#7FF7FF", "#FFFFFF"],
  briaroth: ["#348A36", "#E8C25A", "#FFFBE6"],
};

const GOLD: Pal = ["#E8A93A", "#FFE9A8", "#FFFDF2"];
const WARM_HEAL: Pal = ["#F28A4B", "#FFD27A", "#FFF8E6"];
const LIFE: Pal = ["#45C46E", "#C8F59A", "#F6FFEE"];

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

function build(row: Row, pal: Pal, part: CreaturePartSlot | undefined, tier: 1 | 2 | 3): VfxRecipe {
  const [id, archetype, spritePrimary, secondary, targetMode, hitCount, particleKind, accent, motifLabel, o = {}] = row;
  const [dDur, dImpact, dShake, dCount, dTrail] = ARCH[archetype];
  const rare = tier === 3;
  const durationMs = clamp(o.dur ?? (rare ? dDur + 110 : dDur + (tier === 2 ? 60 : 0)), rare ? 1350 : 1080, 1450);
  const impactMs = Math.round(o.impact ?? (dImpact * durationMs) / dDur);
  const shake: VfxShake = o.shake ?? (rare ? (dShake === "none" ? "light" : "heavy") : dShake);
  const p = o.pal ?? pal;
  return {
    id,
    archetype,
    spritePrimary,
    spriteSecondary: secondary ?? undefined,
    durationMs,
    impactMs,
    shake,
    hitCount,
    targetMode,
    primaryColor: p[0],
    secondaryColor: p[1],
    coreColor: p[2],
    particleKind,
    particleCount: clamp(o.count ?? (rare ? 210 : dCount + (tier === 2 ? 20 : 0)), 80, 220),
    statusAccent: accent ?? undefined,
    beamWidth: o.beam,
    trailStyle: o.trail ?? dTrail,
    scale: o.scale ?? (rare ? 1.32 : tier === 2 ? 1.08 : 1),
    originPart: part,
    rare: rare || undefined,
    motifLabel,
  };
}

// ---------------------------------------------------------------------------------------------------------
// Common skills, in the exact part order of content/classes/<class>.json.
// ---------------------------------------------------------------------------------------------------------
const COMMON_ROWS: Readonly<Record<RootClassId, ClassRows>> = {
  emberoth: {
    crown: [
      ["spark-tuft", "sky-meteor", "emberoth-burst", "emberoth-halo", "single-enemy", 1, "spark", "expose", "A falling spark marks one foe", { scale: 0.82, shake: "light" }],
      ["ember-circlet", "hex-curse", "emberoth-halo", "emberoth-burst", "all-enemies", 1, "ember", "expose", "A ring of embers settles over every foe"],
      ["flame-crest", "halo-bloom", "emberoth-halo", "emberoth-burst", "all-allies", 1, "ember", "empower", "The crest flares like a signal fire"],
      ["furnace-horns", "volumetric-beam", "emberoth-burst", "emberoth-burst", "single-enemy", 1, "ember", "stun", "White-hot horn ray dazes a foe", { beam: 16 }],
    ],
    eyes: [
      ["spark-glance", "comet-dash", "emberoth-burst", null, "single-enemy", 1, "spark", "empower", "A sharp look throws a spark", { scale: 0.8, shake: "light" }],
      ["ember-gaze", "volumetric-beam", "emberoth-halo", "emberoth-halo", "ally", 1, "ember", "regen", "A glowing look warms a friend", { beam: 12, shake: "none", pal: WARM_HEAL }],
      ["burning-stare", "volumetric-beam", "emberoth-burst", "emberoth-burst", "single-enemy", 1, "ember", "burn", "Molten long stare scorches a foe", { beam: 20 }],
      ["furnace-glare", "halo-bloom", "emberoth-halo", "emberoth-burst", "ally", 1, "ember", "empower", "A fierce glare fires up a friend"],
    ],
    arms: [
      ["fiery-fists", "comet-dash", "emberoth-burst", null, "single-enemy", 1, "ember", null, "One strong burning punch"],
      ["ember-claws", "slash-sweep", "emberoth-slash", "emberoth-burst", "single-enemy", 1, "ember", "burn", "Hot claws rake and ignite"],
      ["flame-whip", "whip-lash", "emberoth-slash", "emberoth-burst", "all-enemies", 1, "ember", null, "A whip of fire lashes every foe"],
      ["furnace-hammers", "sky-meteor", "emberoth-burst", "gravorn-quake", "single-enemy", 1, "ember", "expose", "Furnace hammer slam cracks the ground", { scale: 1.12 }],
    ],
    mantle: [
      ["smoke-cloak", "shadow-veil", "emberoth-burst", null, "single-enemy", 1, "smoke", "invisible", "Strike, then vanish in smoke"],
      ["ash-coat", "comet-dash", "emberoth-burst", null, "single-enemy", 1, "smoke", "shield", "An ashen blow settles into a shield"],
      ["flame-cape", "cyclone-vortex", "emberoth-slash", "emberoth-burst", "all-enemies", 1, "ember", "burn", "A swirling burning cape sweeps every foe"],
      ["furnace-shell", "dome-shield", "gravorn-shield", "emberoth-burst", "self", 1, "ember", "burn", "Closes up in a glowing furnace shell"],
    ],
    tail: [
      ["spark-trail", "comet-dash", "emberoth-halo", null, "self", 1, "spark", "haste", "Races off in a shower of sparks"],
      ["ember-lash", "whip-lash", "emberoth-slash", "emberoth-burst", "single-enemy", 1, "ember", "burn", "A burning tail lash"],
      ["comet-tail", "comet-dash", "emberoth-halo", null, "ally", 1, "spark", "haste", "A streak of light carries a friend", { shake: "none" }],
      ["furnace-flail", "slash-sweep", "emberoth-slash", "emberoth-burst", "all-enemies", 1, "ember", "burn", "A white-hot flail swing", { scale: 1.15, shake: "medium" }],
    ],
  },
  thalune: {
    crown: [
      ["dew-drops", "projectile-volley", "thalune-halo", null, "single-enemy", 3, "droplet", "expose", "Cold dew drops find the gaps", { scale: 0.85, trail: "droplets" }],
      ["stream-fins", "volumetric-beam", "thalune-halo", "thalune-halo", "ally", 1, "bubble", "cleanse", "A clean stream washes a friend", { beam: 13, shake: "none" }],
      ["river-crest", "tidal-wave", "thalune-wave", "thalune-halo", "all-enemies", 1, "droplet", "slow", "A rushing river slows every foe", { scale: 0.95 }],
      ["tide-crown", "tidal-wave", "thalune-wave", "thalune-dome", "single-enemy", 1, "droplet", "stun", "A wave crashes over one foe"],
    ],
    eyes: [
      ["dew-eyes", "halo-bloom", "thalune-halo", null, "ally", 1, "droplet", "heal", "Bright dew falls on a friend"],
      ["stream-gaze", "volumetric-beam", "thalune-halo", "thalune-halo", "ally", 1, "bubble", "regen", "A calm look settles on a friend", { beam: 10, shake: "none" }],
      ["river-stare", "cyclone-vortex", "thalune-halo", null, "ally", 1, "bubble", "heal", "A river whirl heals a friend", { shake: "none" }],
      ["tide-gaze", "tidal-wave", "thalune-wave", "thalune-halo", "all-allies", 1, "droplet", "heal", "A gentle tide rolls over the team", { shake: "none" }],
    ],
    arms: [
      ["dew-ribbons", "whip-lash", "thalune-slash", "thalune-halo", "single-enemy", 1, "droplet", "heal", "Ribbons of water snap at a foe"],
      ["stream-darts", "projectile-volley", "thalune-halo", null, "all-enemies", 3, "droplet", "heal", "A volley of glowing hydro darts", { trail: "droplets" }],
      ["river-lash", "flurry-barrage", "thalune-slash", "thalune-halo", "single-enemy", 3, "droplet", "cleanse", "Quick river lashes"],
      ["tide-crushers", "tidal-wave", "thalune-wave", "thalune-dome", "all-enemies", 1, "droplet", "regen", "A crushing wave falls on every foe", { scale: 1.2, shake: "heavy" }],
    ],
    mantle: [
      ["dew-veil", "dome-shield", "thalune-dome", "thalune-halo", "ally", 1, "droplet", "heal", "A cool veil of dew shields a friend", { scale: 0.92 }],
      ["stream-cloak", "cyclone-vortex", "thalune-halo", null, "self", 1, "bubble", "cleanse", "Running water washes this creature", { shake: "none" }],
      ["river-robe", "dome-shield", "thalune-dome", "thalune-halo", "ally", 1, "bubble", "regen", "A flowing river robe wraps a friend"],
      ["tide-shell", "dome-shield", "thalune-dome", "thalune-wave", "self", 1, "droplet", "shield", "A shell of tide water closes around", { scale: 1.12 }],
    ],
    tail: [
      ["dew-trail", "comet-dash", "thalune-halo", null, "self", 1, "droplet", "haste", "Slips away along a dew trail", { trail: "droplets" }],
      ["stream-tail", "cyclone-vortex", "thalune-halo", null, "single-enemy", 1, "bubble", "slow", "A strong current drags at a foe"],
      ["river-bend", "comet-dash", "thalune-halo", null, "ally", 1, "droplet", "haste", "Carries a friend round the bend", { shake: "none" }],
      ["tide-tail", "tidal-wave", "thalune-wave", "thalune-halo", "ally", 1, "droplet", "heal", "A rising tide lifts a friend", { count: 180, shake: "none" }],
    ],
  },
  noctharn: {
    crown: [
      ["dusk-ears", "hex-curse", "noctharn-sigil", null, "single-enemy", 1, "rune", "expose", "A weak spot heard in the dark"],
      ["shadow-horns", "whip-lash", "noctharn-scythes", "noctharn-vortex", "single-enemy", 1, "wisp", "slow", "Shadow tendrils pull at a foe"],
      ["midnight-plume", "projectile-volley", "noctharn-vortex", null, "single-enemy", 3, "feather", "stun", "A flash of dark feathers", { trail: "feathers" }],
      ["venom-crest", "comet-dash", "noctharn-venom", null, "single-enemy", 1, "bubble", "poison", "A venom glob from the crest"],
    ],
    eyes: [
      ["dusk-gaze", "halo-bloom", "noctharn-sigil", null, "self", 1, "wisp", "heal", "Rests in the last light of dusk"],
      ["shadow-stare", "volumetric-beam", "noctharn-sigil", "noctharn-venom", "single-enemy", 1, "bubble", "poison", "A long poisoning stare", { beam: 14 }],
      ["midnight-gaze", "shadow-veil", "noctharn-vortex", null, "self", 1, "smoke", "invisible", "Melts into the night"],
      ["venom-glare", "hex-curse", "noctharn-sigil", "noctharn-venom", "single-enemy", 1, "bubble", "poison", "A glare drinks a foe's strength"],
    ],
    arms: [
      ["dusk-claws", "flurry-barrage", "noctharn-scythes", null, "single-enemy", 3, "wisp", "regen", "Quick claws from the dusk"],
      ["shadow-needles", "projectile-volley", "noctharn-vortex", null, "single-enemy", 3, "rune", "invisible", "Thrown needles of shadow", { trail: "smoke" }],
      ["midnight-blades", "twin-cross-slash", "noctharn-scythes", null, "all-enemies", 1, "wisp", "empower", "Dark blades cut every foe"],
      ["venom-claws", "flurry-barrage", "noctharn-scythes", "noctharn-venom", "single-enemy", 3, "bubble", "poison", "Quick poisoned scratches"],
    ],
    mantle: [
      ["dusk-cloak", "shadow-veil", "noctharn-venom", "noctharn-vortex", "single-enemy", 1, "smoke", "poison", "Poison flicked from under the cloak"],
      ["shadow-shroud", "shadow-veil", "noctharn-vortex", null, "self", 1, "wisp", "cleanse", "Harm slips off into shadow"],
      ["midnight-cape", "shadow-veil", "noctharn-vortex", null, "ally", 1, "smoke", "empower", "A cape thrown over a friend"],
      ["venom-shawl", "spore-blossom", "noctharn-venom", "noctharn-sigil", "all-enemies", 1, "smoke", "poison", "A shawl of poison mist settles"],
    ],
    tail: [
      ["dusk-tail", "whip-lash", "noctharn-venom", null, "single-enemy", 1, "bubble", "poison", "A poison sting, then away"],
      ["shadow-trail", "cyclone-vortex", "noctharn-vortex", null, "all-enemies", 1, "wisp", "expose", "A confusing trail of shadow"],
      ["midnight-lash", "whip-lash", "noctharn-scythes", "noctharn-vortex", "all-enemies", 1, "wisp", "invisible", "A lash from the dark at every foe"],
      ["venom-barb", "projectile-volley", "noctharn-venom", null, "single-enemy", 1, "bubble", "poison", "A venomous barb", { trail: "ribbon" }],
    ],
  },
  gravorn: {
    crown: [
      ["pebble-ring", "halo-bloom", "gravorn-quake", null, "self", 1, "shard", "provoke", "A ring of pebbles circles the head"],
      ["slate-visor", "hex-curse", "gravorn-quake", null, "single-enemy", 1, "shard", "shield", "A stone visor spots a weak point"],
      ["boulder-brow", "volumetric-beam", "gravorn-spikes", "gravorn-quake", "single-enemy", 1, "shard", "slow", "A heavy glare slows a foe", { beam: 18 }],
      ["cliff-horns", "dome-shield", "gravorn-shield", "gravorn-quake", "self", 1, "shard", "provoke", "Stands as firm as a cliff"],
    ],
    eyes: [
      ["pebble-gaze", "halo-bloom", "emberoth-halo", null, "self", 1, "wisp", "regen", "Rests like a stone in the sun"],
      ["slate-stare", "hex-curse", "gravorn-quake", null, "all-enemies", 1, "shard", "expose", "A cold stare finds every crack"],
      ["boulder-stare", "dome-shield", "gravorn-shield", null, "self", 1, "shard", "regen", "Refuses to move"],
      ["cliff-glare", "volumetric-beam", "gravorn-spikes", "gravorn-quake", "single-enemy", 1, "shard", "expose", "Dares a foe to come closer", { beam: 16 }],
    ],
    arms: [
      ["pebble-knuckles", "comet-dash", "gravorn-quake", null, "single-enemy", 1, "shard", "provoke", "A pebble-knuckle punch"],
      ["slate-blades", "flurry-barrage", "gravorn-spikes", null, "single-enemy", 3, "shard", "shield", "Thin slate blades cut fast"],
      ["boulder-fists", "comet-dash", "gravorn-meteor", "gravorn-quake", "single-enemy", 1, "shard", "stun", "A rock-hard punch dazes a foe", { shake: "heavy" }],
      ["cliff-breakers", "ground-eruption", "gravorn-spikes", "gravorn-quake", "all-enemies", 1, "shard", "cleanse", "Slams the ground under every foe"],
    ],
    mantle: [
      ["pebble-coat", "dome-shield", "gravorn-shield", null, "self", 1, "shard", null, "A coat of small stones"],
      ["slate-plates", "ground-eruption", "gravorn-spikes", "gravorn-quake", "ally", 1, "shard", "shield", "Stone plates rise before a friend", { shake: "light" }],
      ["boulder-shell", "dome-shield", "gravorn-shield", "gravorn-quake", "self", 1, "shard", "cleanse", "Rolls up inside a boulder", { scale: 1.12 }],
      ["cliff-wall", "ground-eruption", "gravorn-spikes", "gravorn-quake", "all-allies", 1, "shard", "shield", "A stone wall rises for the team", { shake: "medium" }],
    ],
    tail: [
      ["pebble-rattle", "cyclone-vortex", "gravorn-quake", null, "self", 1, "shard", "provoke", "A teasing pebble rattle", { scale: 0.85, shake: "none" }],
      ["slate-tail", "sky-meteor", "gravorn-shield", "gravorn-quake", "ally", 1, "shard", "shield", "A slab drops before a friend", { shake: "light" }],
      ["boulder-flail", "whip-lash", "gravorn-meteor", "gravorn-quake", "single-enemy", 1, "shard", "stun", "A swinging boulder flail", { shake: "heavy" }],
      ["cliff-sweeper", "slash-sweep", "gravorn-quake", null, "all-enemies", 1, "shard", "provoke", "A sweeping cliff tail", { shake: "medium" }],
    ],
  },
  zephyrn: {
    crown: [
      ["breath-plume", "cyclone-vortex", "zephyrn-cyclone", null, "single-enemy", 1, "feather", "haste", "Steals the wind from a foe"],
      ["breeze-feathers", "projectile-volley", "zephyrn-slash", null, "single-enemy", 3, "feather", "expose", "Feathers read the wind", { trail: "feathers" }],
      ["gust-crest", "wing-unfurl", "zephyrn-wings", "zephyrn-slash", "ally", 1, "feather", "haste", "A gust at a friend's back"],
      ["gale-horns", "tidal-wave", "zephyrn-slash", null, "all-enemies", 1, "feather", "slow", "A strong headwind slows every foe"],
    ],
    eyes: [
      ["breath-gaze", "projectile-volley", "zephyrn-slash", null, "single-enemy", 3, "wisp", "empower", "Quick puffs of air", { trail: "smoke" }],
      ["breeze-eyes", "shadow-veil", "zephyrn-cyclone", null, "self", 1, "feather", "invisible", "Drifts away on the breeze"],
      ["gust-glare", "cyclone-vortex", "zephyrn-cyclone", null, "self", 1, "feather", "empower", "Eyes narrowed against the wind", { shake: "none" }],
      ["gale-stare", "tidal-wave", "zephyrn-slash", "zephyrn-wings", "all-allies", 1, "feather", "haste", "Wind turned behind the team", { shake: "none" }],
    ],
    arms: [
      ["breath-fins", "flurry-barrage", "zephyrn-slash", null, "single-enemy", 3, "feather", null, "Thin fins slice fast"],
      ["breeze-blades", "twin-cross-slash", "zephyrn-slash", null, "single-enemy", 3, "feather", "haste", "Light blades cross-cut"],
      ["gust-slicers", "flurry-barrage", "zephyrn-slash", "zephyrn-cyclone", "single-enemy", 3, "feather", "slow", "Quick slices of wind"],
      ["gale-scythes", "twin-cross-slash", "zephyrn-slash", null, "all-enemies", 3, "feather", "haste", "Spinning gale scythes with whirling feathers"],
    ],
    mantle: [
      ["breath-wisps", "shadow-veil", "zephyrn-cyclone", null, "self", 1, "wisp", "shield", "Fades into wisps of cloud"],
      ["breeze-scarf", "cyclone-vortex", "zephyrn-slash", null, "ally", 1, "feather", "shield", "A soft scarf of wind", { shake: "none" }],
      ["gust-wings", "wing-unfurl", "zephyrn-wings", null, "self", 1, "feather", "invisible", "Leaps out of sight on a gust"],
      ["gale-cloak", "tidal-wave", "zephyrn-slash", "zephyrn-cyclone", "all-enemies", 3, "feather", "shield", "A cloak of wind buffets every foe"],
    ],
    tail: [
      ["breath-ribbon", "comet-dash", "zephyrn-slash", null, "ally", 1, "wisp", "regen", "A ribbon of fresh air follows a friend", { shake: "none" }],
      ["breeze-streamer", "whip-lash", "zephyrn-slash", null, "single-enemy", 1, "feather", "slow", "A long streamer tangles a foe"],
      ["gust-tail", "slash-sweep", "zephyrn-slash", null, "single-enemy", 1, "feather", "haste", "Whips a foe with a sudden gust"],
      ["gale-whirl", "cyclone-vortex", "zephyrn-cyclone", null, "all-enemies", 3, "feather", "expose", "Spins through every foe"],
    ],
  },
  briaroth: {
    crown: [
      ["seed-cap", "projectile-volley", "briaroth-ward", null, "single-enemy", 3, "leaf", "slow", "Sticky seeds scatter", { trail: "leaves" }],
      ["sprout-leaves", "spore-blossom", "briaroth-bloom", null, "single-enemy", 1, "leaf", "stun", "Sleepy leaves drift over a foe"],
      ["vine-crown", "ground-eruption", "briaroth-roots", "briaroth-ward", "single-enemy", 1, "leaf", "stun", "Vines wrap up a foe", { shake: "medium" }],
      ["bramble-horns", "hex-curse", "briaroth-ward", null, "all-enemies", 1, "leaf", "slow", "A tangle of brambles"],
    ],
    eyes: [
      ["seed-eyes", "halo-bloom", "emberoth-halo", "briaroth-bloom", "self", 1, "wisp", "regen", "Soaks up the sun"],
      ["sprout-gaze", "spore-blossom", "briaroth-bloom", null, "ally", 1, "leaf", "heal", "New leaves grow over a friend"],
      ["vine-stare", "volumetric-beam", "briaroth-ward", "briaroth-bloom", "ally", 1, "leaf", "empower", "Strength lent along a vine", { beam: 12, shake: "none" }],
      ["bramble-glare", "volumetric-beam", "briaroth-bloom", "briaroth-roots", "single-enemy", 1, "leaf", "expose", "A prickly glare", { beam: 14 }],
    ],
    arms: [
      ["seed-slingers", "projectile-volley", "briaroth-bloom", null, "all-enemies", 3, "leaf", null, "Slings seeds at every foe", { trail: "leaves" }],
      ["sprout-fists", "comet-dash", "briaroth-bloom", null, "single-enemy", 1, "leaf", "cleanse", "A fresh leafy punch"],
      ["vine-snares", "whip-lash", "briaroth-whip", "briaroth-ward", "single-enemy", 1, "leaf", "slow", "A snapping vine snare"],
      ["bramble-grips", "ground-eruption", "briaroth-roots", "briaroth-ward", "all-enemies", 3, "leaf", "slow", "Brambles grab every foe", { shake: "medium" }],
    ],
    mantle: [
      ["seed-husk", "spore-blossom", "briaroth-bloom", "briaroth-ward", "self", 1, "petal", "cleanse", "Comes out fresh from a husk"],
      ["sprout-cloak", "dome-shield", "briaroth-ward", null, "ally", 1, "leaf", "empower", "Young leaves shield a friend"],
      ["vine-drape", "ground-eruption", "briaroth-roots", "briaroth-ward", "ally", 1, "leaf", "shield", "Living vines drape a friend", { shake: "none" }],
      ["bramble-coat", "dome-shield", "briaroth-ward", "briaroth-roots", "self", 1, "leaf", "thorns", "A coat of brambles"],
    ],
    tail: [
      ["seed-rattle", "hex-curse", "briaroth-ward", null, "single-enemy", 1, "leaf", "expose", "A puzzling seed rattle"],
      ["sprout-tail", "ground-eruption", "briaroth-roots", null, "single-enemy", 1, "leaf", "stun", "Sprouts wrap a foe's feet", { scale: 0.82, shake: "light" }],
      ["vine-tail", "whip-lash", "briaroth-whip", "briaroth-ward", "all-enemies", 1, "leaf", "slow", "Long vines tangle every foe"],
      ["bramble-tail", "tidal-wave", "briaroth-whip", "briaroth-roots", "all-enemies", 1, "leaf", "thorns", "Brambles dragged through every foe"],
    ],
  },
};

// ---------------------------------------------------------------------------------------------------------
// Rare body-part ultimates: keyed only by class and part. Grand dual-sprite layering, 1350..1450 ms, scale 1.32.
// ---------------------------------------------------------------------------------------------------------
const RARE_ROWS: Readonly<Record<RootClassId, Readonly<Record<CreaturePartSlot, Body>>>> = {
  emberoth: {
    crown: ["hex-curse", "emberoth-halo", "emberoth-burst", "all-enemies", 1, "ember", "burn", "A solar ring scorches every foe"],
    eyes: ["halo-bloom", "emberoth-halo", "emberoth-wings", "all-allies", 1, "ember", "regen", "Warm solar light blesses the team"],
    arms: ["twin-cross-slash", "emberoth-slash", "emberoth-burst", "all-enemies", 2, "ember", "burn", "Glowing solar blades cut every foe"],
    mantle: ["wing-unfurl", "emberoth-wings", "emberoth-halo", "all-allies", 1, "feather", "shield", "Wide wings of solar light"],
    tail: ["comet-dash", "emberoth-burst", "emberoth-slash", "all-enemies", 2, "spark", "haste", "A blazing streak through every foe"],
  },
  thalune: {
    crown: ["halo-bloom", "thalune-halo", "thalune-slash", "all-allies", 1, "bubble", "cleanse", "A ring of sea water washes the team"],
    eyes: ["volumetric-beam", "thalune-halo", "thalune-halo", "all-allies", 1, "droplet", "heal", "A deep blue gaze heals the team", { beam: 14 }],
    arms: ["tidal-wave", "thalune-wave", "thalune-slash", "all-enemies", 1, "droplet", "slow", "Huge hands of sea water", { count: 220 }],
    mantle: ["dome-shield", "thalune-dome", "thalune-wave", "all-allies", 1, "bubble", "shield", "A wide cloak of sea water"],
    tail: ["tidal-wave", "thalune-wave", "thalune-halo", "all-allies", 1, "droplet", "haste", "A great swell carries the team"],
  },
  noctharn: {
    crown: ["hex-curse", "noctharn-sigil", "noctharn-vortex", "all-enemies", 1, "rune", "expose", "Darkness falls over every foe"],
    eyes: ["shadow-veil", "noctharn-vortex", "emberoth-halo", "self", 1, "smoke", "invisible", "Vanishes behind a dark sun"],
    arms: ["flurry-barrage", "noctharn-scythes", "noctharn-venom", "all-enemies", 3, "bubble", "poison", "Curved shadows cut and poison every foe"],
    mantle: ["shadow-veil", "noctharn-vortex", "noctharn-sigil", "all-allies", 1, "smoke", "invisible", "A dark veil hides the team"],
    tail: ["cyclone-vortex", "noctharn-vortex", "noctharn-venom", "all-enemies", 1, "wisp", "poison", "Darkness sweeps over every foe"],
  },
  gravorn: {
    crown: ["ground-eruption", "gravorn-spikes", "gravorn-shield", "self", 1, "shard", "provoke", "Rises like a great peak"],
    eyes: ["dome-shield", "gravorn-shield", "gravorn-quake", "all-allies", 1, "star", "regen", "A watchful stone guard over the team"],
    arms: ["sky-meteor", "gravorn-meteor", "gravorn-quake", "all-enemies", 1, "shard", "shield", "Great stone hammers fall on every foe"],
    mantle: ["dome-shield", "gravorn-shield", "gravorn-spikes", "all-allies", 1, "shard", "cleanse", "The team shelters behind a stone back"],
    tail: ["ground-eruption", "gravorn-spikes", "gravorn-quake", "all-enemies", 1, "shard", "expose", "The ground shakes under every foe"],
  },
  zephyrn: {
    crown: ["cyclone-vortex", "zephyrn-cyclone", "zephyrn-lightning", "all-allies", 1, "feather", "haste", "A tempest gathers behind the team"],
    eyes: ["halo-bloom", "zephyrn-slash", "zephyrn-cyclone", "all-allies", 1, "wisp", "shield", "The calm eye of the tempest"],
    arms: ["fractal-lightning", "zephyrn-lightning", "zephyrn-slash", "single-enemy", 3, "spark", "expose", "Lightning-quick talons tear a foe"],
    mantle: ["wing-unfurl", "zephyrn-wings", "zephyrn-cyclone", "all-allies", 1, "feather", "shield", "Great wings cover the team"],
    tail: ["cyclone-vortex", "zephyrn-cyclone", "zephyrn-lightning", "all-enemies", 1, "feather", "haste", "A spiral of wind hits every foe"],
  },
  briaroth: {
    crown: ["ground-eruption", "briaroth-roots", "briaroth-ward", "single-enemy", 1, "leaf", "stun", "Ancient horns pin down a foe"],
    eyes: ["spore-blossom", "briaroth-bloom", "briaroth-ward", "all-allies", 1, "petal", "heal", "The oldest tree watches over the team"],
    arms: ["ground-eruption", "briaroth-roots", "briaroth-ward", "all-enemies", 1, "leaf", "slow", "Great roots burst under every foe"],
    mantle: ["dome-shield", "briaroth-ward", "briaroth-bloom", "all-allies", 1, "leaf", "cleanse", "Living wood shelters the team"],
    tail: ["whip-lash", "briaroth-whip", "briaroth-roots", "all-enemies", 1, "leaf", "thorns", "Thorny roots lash every foe"],
  },
};

/** Crisp kinetic golden cross-slash with a shockwave and sparks. */
export const PLAIN_ATTACK_VFX: VfxRecipe = build(
  ["plain-attack", "twin-cross-slash", "gravorn-quake", null, "single-enemy", 1, "spark", null, "Kinetic golden cross-slash", { dur: 1080, impact: 420, shake: "light", count: 96, pal: GOLD }],
  GOLD,
  "arms",
  1,
);

interface RecipeHome {
  readonly classId: RootClassId;
  readonly part: CreaturePartSlot;
}

const common: Record<string, VfxRecipe> = {};
const rareRecipes: Record<string, VfxRecipe> = {};
const homes = new Map<string, RecipeHome>();
const byClass = new Map<RootClassId, VfxRecipe[]>();

for (const classId of ROOT_CLASS_IDS) {
  const list: VfxRecipe[] = [];
  for (const part of CREATURE_PART_SLOTS) {
    COMMON_ROWS[classId][part].forEach((row, index) => {
      const made = build(row, FAMILY[classId][index], part, index < 2 ? 1 : 2);
      common[made.id] = made;
      homes.set(made.id, { classId, part });
      list.push(made);
    });
    const key = `rare:${classId}:${part}`;
    const rareRow = RARE_ROWS[classId][part];
    const made = build([key, ...rareRow] as Row, RARE_PAL[classId], part, 3);
    rareRecipes[key] = made;
    homes.set(key, { classId, part });
  }
  byClass.set(classId, list);
}

/** Every common skill recipe, keyed by its skill id (120 entries). */
export const AAA_COMMON_VFX: Readonly<Record<string, VfxRecipe>> = common;
/** The 30 rare ultimates, keyed strictly as "rare:<class>:<part>". */
export const AAA_RARE_VFX: Readonly<Record<string, VfxRecipe>> = rareRecipes;

/** Class and part a catalog recipe belongs to (undefined for the plain attack and generic fallbacks). */
export const aaaRecipeHome = (recipeId: string): RecipeHome | undefined => homes.get(recipeId);

// ---------------------------------------------------------------------------------------------------------
// Classless fallbacks for hidden or sealed casts, keyed by battle effect.
// ---------------------------------------------------------------------------------------------------------
const generic = (key: string, body: Body, pal: Pal): VfxRecipe => build([`generic:${key}`, ...body] as Row, pal, undefined, 1);

const GENERIC: Readonly<Record<string, VfxRecipe>> = {
  sweep: generic("sweep", ["slash-sweep", "gravorn-quake", null, "all-enemies", 1, "spark", null, "Golden sweeping arc"], GOLD),
  flurry: generic("flurry", ["flurry-barrage", "gravorn-quake", null, "single-enemy", 3, "spark", null, "Golden flurry"], GOLD),
  heal: generic("heal", ["halo-bloom", "briaroth-ward", null, "ally", 1, "wisp", "heal", "Soft healing halo"], LIFE),
  recovery: generic("recovery", ["spore-blossom", "briaroth-bloom", null, "ally", 1, "leaf", "regen", "Gentle regrowth"], LIFE),
  shield: generic("shield", ["dome-shield", "gravorn-shield", null, "ally", 1, "star", "shield", "Golden guard dome"], GOLD),
  burn: generic("burn", ["hex-curse", "emberoth-halo", "emberoth-burst", "single-enemy", 1, "ember", "burn", "Searing brand"], FAMILY.emberoth[1]),
  poison: generic("poison", ["hex-curse", "noctharn-sigil", "noctharn-venom", "single-enemy", 1, "bubble", "poison", "Creeping venom"], FAMILY.noctharn[3]),
  dot: generic("dot", ["hex-curse", "briaroth-ward", "briaroth-roots", "single-enemy", 1, "leaf", "thorns", "Lingering thorns"], FAMILY.briaroth[3]),
  stun: generic("stun", ["comet-dash", "gravorn-quake", null, "single-enemy", 1, "star", "stun", "Dazing blow"], GOLD),
  provoke: generic("provoke", ["halo-bloom", "emberoth-halo", null, "self", 1, "spark", "provoke", "Challenge ring"], ["#D9433A", "#FFB04A", "#FFF2E0"]),
  speedUp: generic("speedUp", ["comet-dash", "zephyrn-slash", null, "self", 1, "feather", "haste", "Quickening loop"], FAMILY.zephyrn[1]),
  speedDown: generic("speedDown", ["hex-curse", "thalune-halo", null, "single-enemy", 1, "droplet", "slow", "Dragging current"], FAMILY.thalune[3]),
  invisible: generic("invisible", ["shadow-veil", "noctharn-vortex", null, "self", 1, "smoke", "invisible", "Fading veil"], FAMILY.noctharn[1]),
  cleanse: generic("cleanse", ["halo-bloom", "thalune-halo", null, "ally", 1, "star", "cleanse", "Purifying ring"], ["#6FD6FF", "#FFF3B0", "#FFFFFF"]),
  mana: generic("mana", ["halo-bloom", "thalune-halo", null, "ally", 1, "star", "cleanse", "Mana ring"], ["#1F5FC4", "#4FA8F5", "#D6F1FF"]),
  empower: generic("empower", ["halo-bloom", "emberoth-halo", null, "self", 1, "spark", "empower", "Rising power"], GOLD),
  expose: generic("expose", ["hex-curse", "noctharn-sigil", null, "single-enemy", 1, "rune", "expose", "Weak-point brand"], ["#D63A4A", "#FF9A7A", "#FFF0EC"]),
};

const ENEMY_EFFECTS = new Set(["strike", "sweep", "flurry", "dot", "burn", "poison", "damageOverTime", "stun", "expose", "speedDown"]);

function effectKey(effectType?: string | null, effectKind?: string | null): string {
  if (effectType === "dot") return effectKind === "burn" || effectKind === "poison" ? effectKind : "dot";
  if (effectType === "speed") return effectKind === "speedDown" || effectKind === "down" ? "speedDown" : "speedUp";
  if (effectType === "empowerExpose") return effectKind === "expose" ? "expose" : "empower";
  return effectType ?? "strike";
}

const ACCENT_FOR: Readonly<Record<string, VfxStatusAccent>> = {
  burn: "burn", poison: "poison", dot: "thorns", stun: "stun", speedDown: "slow", speedUp: "haste", expose: "expose",
  empower: "empower", provoke: "provoke", invisible: "invisible", cleanse: "cleanse", mana: "cleanse", shield: "shield", heal: "heal", recovery: "regen",
};

/** Picks the recipe that best fits an effect, preferring the given body part. Deterministic on ties. */
function bestFit(pool: readonly VfxRecipe[], part: CreaturePartSlot | undefined, key: string): VfxRecipe | undefined {
  let best: VfxRecipe | undefined;
  let bestScore = -1;
  for (const r of pool) {
    const enemyMode = r.targetMode === "single-enemy" || r.targetMode === "all-enemies";
    let s = part && homes.get(r.id)?.part === part ? 5 : 0;
    s += ENEMY_EFFECTS.has(key) === enemyMode ? 3 : 0;
    if (key === "sweep" && r.targetMode === "all-enemies") s += 2;
    if (key === "flurry" && r.hitCount >= 3) s += 2;
    if (key === "shield" && r.archetype === "dome-shield") s += 2;
    if (ACCENT_FOR[key] && r.statusAccent === ACCENT_FOR[key]) s += 2;
    if (s > bestScore) {
      best = r;
      bestScore = s;
    }
  }
  return best;
}

const clean = (v?: string | null) => (typeof v === "string" ? v.trim().toLowerCase() : "");
const tokensOf = (v: string) => v.split(/[^a-z0-9]+/).filter(Boolean);

/**
 * Resolves the VFX recipe for a cast. Order: plain attack, exact common skill (by id or art key), rare slot
 * (rare flag + class + part, from the caller or the existing visual lookup), best common fit for the class and
 * part, then a classless effect fallback. Works for practice-world ids and for sealed Season 1 casts that only
 * carry a class, part, rare flag or effect.
 */
export function resolveAaaSkillVfx(input: ResolveAaaSkillVfxInput): VfxRecipe {
  const skillId = clean(input.skillId);
  const artKey = clean(input.artKey);
  const artTokens = tokensOf(artKey);
  // "/assets/creatures/emberoth/arms/fiery-fists-left.png" -> "fiery-fists"
  const artBase = (artKey.split("/").pop() ?? "").replace(/\.(png|webp|jpe?g|svg)$/, "").replace(/-(left|right|back)$/, "");
  if (skillId === "plain-attack" || artBase === "plain-attack") return PLAIN_ATTACK_VFX;
  const direct = common[skillId] ?? common[artBase];
  if (direct) return direct;

  const known = (skillId && lookupSkillVisual(skillId)) || (artBase && lookupSkillVisual(artBase)) || undefined;
  const classRaw = clean(input.rootClassId);
  const partRaw = clean(input.partSlot);
  const classId: RootClassId | undefined = isRootClassId(classRaw)
    ? classRaw
    : (known?.classId ?? (artTokens.find((t) => isRootClassId(t)) as RootClassId | undefined));
  const part = ((CREATURE_PART_SLOTS as readonly string[]).includes(partRaw) ? partRaw : (known?.part ?? artTokens.find((t) => (CREATURE_PART_SLOTS as readonly string[]).includes(t)))) as
    | CreaturePartSlot
    | undefined;
  const rare = Boolean(input.rare ?? known?.rare);
  const key = effectKey(input.effectType, input.effectKind);

  if (rare && classId) {
    const slot = part ? rareRecipes[`rare:${classId}:${part}`] : undefined;
    return slot ?? bestFit(CREATURE_PART_SLOTS.map((p) => rareRecipes[`rare:${classId}:${p}`]), undefined, key) ?? PLAIN_ATTACK_VFX;
  }
  if (classId) {
    const fit = bestFit(byClass.get(classId) ?? [], part, key);
    if (fit) return fit;
  }
  return key === "strike" ? PLAIN_ATTACK_VFX : (GENERIC[key] ?? PLAIN_ATTACK_VFX);
}
