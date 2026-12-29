// Practice-world visual lookup + Season 1 Seed server-first skill & body-part art resolvers (#522).
// Season 1 Seed contract (docs/design/season-seed.md §5):
// Screens ALWAYS prefer server-supplied `name`, `classId`, `rarity`/`rare`, `description`, `originStory`,
// `artAssetKey`, and `artUrl`/`rareArtUrl`/`partArtUrl` via `resolveSkillCardVisual` and `getPartVisualAsset`.
// `SKILL_VISUAL_LOOKUP` is retained strictly as a practice-world fallback when server payloads omit those fields.
import {
  isCreatureClassId,
  isRootClassId,
  type CreatureClassId,
  type CreaturePartSlot,
  type CreaturePartSpec,
  type RootClassId,
} from "./creatureRegistry";

export type SkillRarity = "common" | "uncommon" | "rare";

export interface SkillVisualInfo {
  skillId: string;
  classId: RootClassId;
  part: CreaturePartSlot;
  name: string;
  rare: boolean;
}

/**
 * Server-supplied skill metadata accepted by Season 1 Seed-ready UI helpers.
 * Every field is optional so practice-world responses, test fixtures, and Season 1 generated skill payloads
 * (with new names, rarities, origin stories, reused art keys, and private rare-art URLs) all resolve with
 * server data strictly taking precedence over the local practice table.
 */
export interface ServerSkillMetadata {
  skillId?: string | null;
  name?: string | null;
  classId?: CreatureClassId | string | null;
  rootClassId?: CreatureClassId | string | null;
  part?: CreaturePartSlot | null;
  partSlot?: CreaturePartSlot | null;
  rarity?: SkillRarity | string | null;
  rare?: boolean | null;
  description?: string | null;
  exDescription?: string | null;
  originStory?: string | null;
  /** Static art filename key when a Season 1 common/uncommon skill reuses an existing picture. */
  artAssetKey?: string | null;
  assetKey?: string | null;
  /** Server-provided card art URL (e.g., private Convex URL for one of the 30 Season 1 rare cards). */
  artUrl?: string | null;
  cardArtUrl?: string | null;
  rareArtUrl?: string | null;
  /** Server-provided body-part sprite URL (e.g., private Convex URL for one of the 30 Season 1 rare parts). */
  partArtUrl?: string | null;
  rarePartArtUrl?: string | null;
  /** Optional per-hand arms sprite URLs (#536): a rare arms part drawn as two separate hands. */
  partArtUrlLeft?: string | null;
  partArtUrlRight?: string | null;
  rarePartArtUrlLeft?: string | null;
  rarePartArtUrlRight?: string | null;
  partBackArtUrl?: string | null;
  hasBackLayer?: boolean;
  /** Optional discovery status flags from server payloads (D-75, battle.md §5.2). */
  hidden?: boolean;
  discovered?: boolean;
  known?: boolean;
  /** Optional nested visual look object for a body part (used even when the skill card is masked as "?"). */
  partVisual?: Partial<ServerPartLook> | null;
}

/**
 * Server-supplied body-part visual appearance for a creature slot (battle.md §5.2, season-seed.md §2.3).
 * Sent even for undiscovered ("?") skills so players visually spot a rare body part on a wild or opponent
 * creature before discovering the skill's name, description, or origin story.
 */
export interface ServerPartLook {
  part: CreaturePartSlot;
  key?: string;
  skillId?: string | null;
  classId?: CreatureClassId | string | null;
  rootClassId?: CreatureClassId | string | null;
  artAssetKey?: string | null;
  assetKey?: string | null;
  partArtUrl?: string | null;
  rarePartArtUrl?: string | null;
  /** Optional per-hand arms sprite URLs (#536): a rare arms part drawn as two separate hands. */
  partArtUrlLeft?: string | null;
  partArtUrlRight?: string | null;
  rarePartArtUrlLeft?: string | null;
  rarePartArtUrlRight?: string | null;
  artUrl?: string | null;
  partBackArtUrl?: string | null;
  hasBackLayer?: boolean;
  ex?: boolean;
}

export interface ResolvedSkillCardVisual {
  skillId?: string;
  /** Static art asset filename key used when no server-provided artUrl is present. */
  artAssetKey?: string;
  name?: string;
  classId?: CreatureClassId;
  rootClassId?: RootClassId;
  part?: CreaturePartSlot;
  rarity?: SkillRarity;
  rare: boolean;
  description?: string;
  originStory?: string;
  /** Resolved collectible skill card illustration URL (server rareArtUrl/cardArtUrl/artUrl wins first). */
  artUrl: string | null;
  /** Resolved body-part sprite PNG URL (server rarePartArtUrl/partArtUrl wins first). */
  partArtUrl: string | null;
  /**
   * Per-hand arms sprite URLs (#536). Both are null unless the server sent a safe left or right arms URL;
   * a side the server left out falls back to `partArtUrl` (the single picture, then the practice default).
   */
  partArtUrlLeft: string | null;
  partArtUrlRight: string | null;
  /** Optional server-provided back-layer PNG URL for split rare mantles. */
  partBackArtUrl: string | null;
}

export const SKILL_VISUAL_LOOKUP: Readonly<Record<string, SkillVisualInfo>> = {
  "seed-cap": { skillId: "seed-cap", classId: "briaroth", part: "crown", name: "Seed Cap", rare: false },
  "sprout-leaves": { skillId: "sprout-leaves", classId: "briaroth", part: "crown", name: "Sprout Leaves", rare: false },
  "vine-crown": { skillId: "vine-crown", classId: "briaroth", part: "crown", name: "Vine Crown", rare: false },
  "bramble-horns": { skillId: "bramble-horns", classId: "briaroth", part: "crown", name: "Bramble Horns", rare: false },
  "elderwood-antlers": { skillId: "elderwood-antlers", classId: "briaroth", part: "crown", name: "Elderwood Antlers", rare: true },
  "seed-eyes": { skillId: "seed-eyes", classId: "briaroth", part: "eyes", name: "Seed Eyes", rare: false },
  "sprout-gaze": { skillId: "sprout-gaze", classId: "briaroth", part: "eyes", name: "Sprout Gaze", rare: false },
  "vine-stare": { skillId: "vine-stare", classId: "briaroth", part: "eyes", name: "Vine Stare", rare: false },
  "bramble-glare": { skillId: "bramble-glare", classId: "briaroth", part: "eyes", name: "Bramble Glare", rare: false },
  "elderwood-gaze": { skillId: "elderwood-gaze", classId: "briaroth", part: "eyes", name: "Elderwood Gaze", rare: true },
  "seed-slingers": { skillId: "seed-slingers", classId: "briaroth", part: "arms", name: "Seed Slingers", rare: false },
  "sprout-fists": { skillId: "sprout-fists", classId: "briaroth", part: "arms", name: "Sprout Fists", rare: false },
  "vine-snares": { skillId: "vine-snares", classId: "briaroth", part: "arms", name: "Vine Snares", rare: false },
  "bramble-grips": { skillId: "bramble-grips", classId: "briaroth", part: "arms", name: "Bramble Grips", rare: false },
  "elderwood-roots": { skillId: "elderwood-roots", classId: "briaroth", part: "arms", name: "Elderwood Roots", rare: true },
  "seed-husk": { skillId: "seed-husk", classId: "briaroth", part: "mantle", name: "Seed Husk", rare: false },
  "sprout-cloak": { skillId: "sprout-cloak", classId: "briaroth", part: "mantle", name: "Sprout Cloak", rare: false },
  "vine-drape": { skillId: "vine-drape", classId: "briaroth", part: "mantle", name: "Vine Drape", rare: false },
  "bramble-coat": { skillId: "bramble-coat", classId: "briaroth", part: "mantle", name: "Bramble Coat", rare: false },
  "elderwood-bark": { skillId: "elderwood-bark", classId: "briaroth", part: "mantle", name: "Elderwood Bark", rare: true },
  "seed-rattle": { skillId: "seed-rattle", classId: "briaroth", part: "tail", name: "Seed Rattle", rare: false },
  "sprout-tail": { skillId: "sprout-tail", classId: "briaroth", part: "tail", name: "Sprout Tail", rare: false },
  "vine-tail": { skillId: "vine-tail", classId: "briaroth", part: "tail", name: "Vine Tail", rare: false },
  "bramble-tail": { skillId: "bramble-tail", classId: "briaroth", part: "tail", name: "Bramble Tail", rare: false },
  "elderwood-tail": { skillId: "elderwood-tail", classId: "briaroth", part: "tail", name: "Elderwood Tail", rare: true },
  "spark-tuft": { skillId: "spark-tuft", classId: "emberoth", part: "crown", name: "Spark Tuft", rare: false },
  "ember-circlet": { skillId: "ember-circlet", classId: "emberoth", part: "crown", name: "Ember Circlet", rare: false },
  "flame-crest": { skillId: "flame-crest", classId: "emberoth", part: "crown", name: "Flame Crest", rare: false },
  "furnace-horns": { skillId: "furnace-horns", classId: "emberoth", part: "crown", name: "Furnace Horns", rare: false },
  "sunfire-halo": { skillId: "sunfire-halo", classId: "emberoth", part: "crown", name: "Sunfire Halo", rare: true },
  "spark-glance": { skillId: "spark-glance", classId: "emberoth", part: "eyes", name: "Spark Glance", rare: false },
  "ember-gaze": { skillId: "ember-gaze", classId: "emberoth", part: "eyes", name: "Ember Gaze", rare: false },
  "burning-stare": { skillId: "burning-stare", classId: "emberoth", part: "eyes", name: "Burning Stare", rare: false },
  "furnace-glare": { skillId: "furnace-glare", classId: "emberoth", part: "eyes", name: "Furnace Glare", rare: false },
  "eyes-of-the-sun": { skillId: "eyes-of-the-sun", classId: "emberoth", part: "eyes", name: "Eyes of the Sun", rare: true },
  "fiery-fists": { skillId: "fiery-fists", classId: "emberoth", part: "arms", name: "Fiery Fists", rare: false },
  "ember-claws": { skillId: "ember-claws", classId: "emberoth", part: "arms", name: "Ember Claws", rare: false },
  "flame-whip": { skillId: "flame-whip", classId: "emberoth", part: "arms", name: "Flame Whip", rare: false },
  "furnace-hammers": { skillId: "furnace-hammers", classId: "emberoth", part: "arms", name: "Furnace Hammers", rare: false },
  "sunforged-blades": { skillId: "sunforged-blades", classId: "emberoth", part: "arms", name: "Sunforged Blades", rare: true },
  "smoke-cloak": { skillId: "smoke-cloak", classId: "emberoth", part: "mantle", name: "Smoke Cloak", rare: false },
  "ash-coat": { skillId: "ash-coat", classId: "emberoth", part: "mantle", name: "Ash Coat", rare: false },
  "flame-cape": { skillId: "flame-cape", classId: "emberoth", part: "mantle", name: "Flame Cape", rare: false },
  "furnace-shell": { skillId: "furnace-shell", classId: "emberoth", part: "mantle", name: "Furnace Shell", rare: false },
  "sunrise-wings": { skillId: "sunrise-wings", classId: "emberoth", part: "mantle", name: "Sunrise Wings", rare: true },
  "spark-trail": { skillId: "spark-trail", classId: "emberoth", part: "tail", name: "Spark Trail", rare: false },
  "ember-lash": { skillId: "ember-lash", classId: "emberoth", part: "tail", name: "Ember Lash", rare: false },
  "comet-tail": { skillId: "comet-tail", classId: "emberoth", part: "tail", name: "Comet Tail", rare: false },
  "furnace-flail": { skillId: "furnace-flail", classId: "emberoth", part: "tail", name: "Furnace Flail", rare: false },
  "sunstreak": { skillId: "sunstreak", classId: "emberoth", part: "tail", name: "Sunstreak", rare: true },
  "pebble-ring": { skillId: "pebble-ring", classId: "gravorn", part: "crown", name: "Pebble Ring", rare: false },
  "slate-visor": { skillId: "slate-visor", classId: "gravorn", part: "crown", name: "Slate Visor", rare: false },
  "boulder-brow": { skillId: "boulder-brow", classId: "gravorn", part: "crown", name: "Boulder Brow", rare: false },
  "cliff-horns": { skillId: "cliff-horns", classId: "gravorn", part: "crown", name: "Cliff Horns", rare: false },
  "mountain-crown": { skillId: "mountain-crown", classId: "gravorn", part: "crown", name: "Mountain Crown", rare: true },
  "pebble-gaze": { skillId: "pebble-gaze", classId: "gravorn", part: "eyes", name: "Pebble Gaze", rare: false },
  "slate-stare": { skillId: "slate-stare", classId: "gravorn", part: "eyes", name: "Slate Stare", rare: false },
  "boulder-stare": { skillId: "boulder-stare", classId: "gravorn", part: "eyes", name: "Boulder Stare", rare: false },
  "cliff-glare": { skillId: "cliff-glare", classId: "gravorn", part: "eyes", name: "Cliff Glare", rare: false },
  "mountain-gaze": { skillId: "mountain-gaze", classId: "gravorn", part: "eyes", name: "Mountain Gaze", rare: true },
  "pebble-knuckles": { skillId: "pebble-knuckles", classId: "gravorn", part: "arms", name: "Pebble Knuckles", rare: false },
  "slate-blades": { skillId: "slate-blades", classId: "gravorn", part: "arms", name: "Slate Blades", rare: false },
  "boulder-fists": { skillId: "boulder-fists", classId: "gravorn", part: "arms", name: "Boulder Fists", rare: false },
  "cliff-breakers": { skillId: "cliff-breakers", classId: "gravorn", part: "arms", name: "Cliff Breakers", rare: false },
  "mountain-hammers": { skillId: "mountain-hammers", classId: "gravorn", part: "arms", name: "Mountain Hammers", rare: true },
  "pebble-coat": { skillId: "pebble-coat", classId: "gravorn", part: "mantle", name: "Pebble Coat", rare: false },
  "slate-plates": { skillId: "slate-plates", classId: "gravorn", part: "mantle", name: "Slate Plates", rare: false },
  "boulder-shell": { skillId: "boulder-shell", classId: "gravorn", part: "mantle", name: "Boulder Shell", rare: false },
  "cliff-wall": { skillId: "cliff-wall", classId: "gravorn", part: "mantle", name: "Cliff Wall", rare: false },
  "mountain-back": { skillId: "mountain-back", classId: "gravorn", part: "mantle", name: "Mountain Back", rare: true },
  "pebble-rattle": { skillId: "pebble-rattle", classId: "gravorn", part: "tail", name: "Pebble Rattle", rare: false },
  "slate-tail": { skillId: "slate-tail", classId: "gravorn", part: "tail", name: "Slate Tail", rare: false },
  "boulder-flail": { skillId: "boulder-flail", classId: "gravorn", part: "tail", name: "Boulder Flail", rare: false },
  "cliff-sweeper": { skillId: "cliff-sweeper", classId: "gravorn", part: "tail", name: "Cliff Sweeper", rare: false },
  "mountain-quake": { skillId: "mountain-quake", classId: "gravorn", part: "tail", name: "Mountain Quake", rare: true },
  "dusk-ears": { skillId: "dusk-ears", classId: "noctharn", part: "crown", name: "Dusk Ears", rare: false },
  "shadow-horns": { skillId: "shadow-horns", classId: "noctharn", part: "crown", name: "Shadow Horns", rare: false },
  "midnight-plume": { skillId: "midnight-plume", classId: "noctharn", part: "crown", name: "Midnight Plume", rare: false },
  "venom-crest": { skillId: "venom-crest", classId: "noctharn", part: "crown", name: "Venom Crest", rare: false },
  "eclipse-crown": { skillId: "eclipse-crown", classId: "noctharn", part: "crown", name: "Eclipse Crown", rare: true },
  "dusk-gaze": { skillId: "dusk-gaze", classId: "noctharn", part: "eyes", name: "Dusk Gaze", rare: false },
  "shadow-stare": { skillId: "shadow-stare", classId: "noctharn", part: "eyes", name: "Shadow Stare", rare: false },
  "midnight-gaze": { skillId: "midnight-gaze", classId: "noctharn", part: "eyes", name: "Midnight Gaze", rare: false },
  "venom-glare": { skillId: "venom-glare", classId: "noctharn", part: "eyes", name: "Venom Glare", rare: false },
  "eclipse-eyes": { skillId: "eclipse-eyes", classId: "noctharn", part: "eyes", name: "Eclipse Eyes", rare: true },
  "dusk-claws": { skillId: "dusk-claws", classId: "noctharn", part: "arms", name: "Dusk Claws", rare: false },
  "shadow-needles": { skillId: "shadow-needles", classId: "noctharn", part: "arms", name: "Shadow Needles", rare: false },
  "midnight-blades": { skillId: "midnight-blades", classId: "noctharn", part: "arms", name: "Midnight Blades", rare: false },
  "venom-claws": { skillId: "venom-claws", classId: "noctharn", part: "arms", name: "Venom Claws", rare: false },
  "eclipse-scythes": { skillId: "eclipse-scythes", classId: "noctharn", part: "arms", name: "Eclipse Scythes", rare: true },
  "dusk-cloak": { skillId: "dusk-cloak", classId: "noctharn", part: "mantle", name: "Dusk Cloak", rare: false },
  "shadow-shroud": { skillId: "shadow-shroud", classId: "noctharn", part: "mantle", name: "Shadow Shroud", rare: false },
  "midnight-cape": { skillId: "midnight-cape", classId: "noctharn", part: "mantle", name: "Midnight Cape", rare: false },
  "venom-shawl": { skillId: "venom-shawl", classId: "noctharn", part: "mantle", name: "Venom Shawl", rare: false },
  "eclipse-veil": { skillId: "eclipse-veil", classId: "noctharn", part: "mantle", name: "Eclipse Veil", rare: true },
  "dusk-tail": { skillId: "dusk-tail", classId: "noctharn", part: "tail", name: "Dusk Tail", rare: false },
  "shadow-trail": { skillId: "shadow-trail", classId: "noctharn", part: "tail", name: "Shadow Trail", rare: false },
  "midnight-lash": { skillId: "midnight-lash", classId: "noctharn", part: "tail", name: "Midnight Lash", rare: false },
  "venom-barb": { skillId: "venom-barb", classId: "noctharn", part: "tail", name: "Venom Barb", rare: false },
  "eclipse-tail": { skillId: "eclipse-tail", classId: "noctharn", part: "tail", name: "Eclipse Tail", rare: true },
  "dew-drops": { skillId: "dew-drops", classId: "thalune", part: "crown", name: "Dew Drops", rare: false },
  "stream-fins": { skillId: "stream-fins", classId: "thalune", part: "crown", name: "Stream Fins", rare: false },
  "river-crest": { skillId: "river-crest", classId: "thalune", part: "crown", name: "River Crest", rare: false },
  "tide-crown": { skillId: "tide-crown", classId: "thalune", part: "crown", name: "Tide Crown", rare: false },
  "ocean-halo": { skillId: "ocean-halo", classId: "thalune", part: "crown", name: "Ocean Halo", rare: true },
  "dew-eyes": { skillId: "dew-eyes", classId: "thalune", part: "eyes", name: "Dew Eyes", rare: false },
  "stream-gaze": { skillId: "stream-gaze", classId: "thalune", part: "eyes", name: "Stream Gaze", rare: false },
  "river-stare": { skillId: "river-stare", classId: "thalune", part: "eyes", name: "River Stare", rare: false },
  "tide-gaze": { skillId: "tide-gaze", classId: "thalune", part: "eyes", name: "Tide Gaze", rare: false },
  "ocean-eyes": { skillId: "ocean-eyes", classId: "thalune", part: "eyes", name: "Ocean Eyes", rare: true },
  "dew-ribbons": { skillId: "dew-ribbons", classId: "thalune", part: "arms", name: "Dew Ribbons", rare: false },
  "stream-darts": { skillId: "stream-darts", classId: "thalune", part: "arms", name: "Stream Darts", rare: false },
  "river-lash": { skillId: "river-lash", classId: "thalune", part: "arms", name: "River Lash", rare: false },
  "tide-crushers": { skillId: "tide-crushers", classId: "thalune", part: "arms", name: "Tide Crushers", rare: false },
  "ocean-hands": { skillId: "ocean-hands", classId: "thalune", part: "arms", name: "Ocean Hands", rare: true },
  "dew-veil": { skillId: "dew-veil", classId: "thalune", part: "mantle", name: "Dew Veil", rare: false },
  "stream-cloak": { skillId: "stream-cloak", classId: "thalune", part: "mantle", name: "Stream Cloak", rare: false },
  "river-robe": { skillId: "river-robe", classId: "thalune", part: "mantle", name: "River Robe", rare: false },
  "tide-shell": { skillId: "tide-shell", classId: "thalune", part: "mantle", name: "Tide Shell", rare: false },
  "ocean-mantle": { skillId: "ocean-mantle", classId: "thalune", part: "mantle", name: "Ocean Mantle", rare: true },
  "dew-trail": { skillId: "dew-trail", classId: "thalune", part: "tail", name: "Dew Trail", rare: false },
  "stream-tail": { skillId: "stream-tail", classId: "thalune", part: "tail", name: "Stream Tail", rare: false },
  "river-bend": { skillId: "river-bend", classId: "thalune", part: "tail", name: "River Bend", rare: false },
  "tide-tail": { skillId: "tide-tail", classId: "thalune", part: "tail", name: "Tide Tail", rare: false },
  "ocean-swell": { skillId: "ocean-swell", classId: "thalune", part: "tail", name: "Ocean Swell", rare: true },
  "breath-plume": { skillId: "breath-plume", classId: "zephyrn", part: "crown", name: "Breath Plume", rare: false },
  "breeze-feathers": { skillId: "breeze-feathers", classId: "zephyrn", part: "crown", name: "Breeze Feathers", rare: false },
  "gust-crest": { skillId: "gust-crest", classId: "zephyrn", part: "crown", name: "Gust Crest", rare: false },
  "gale-horns": { skillId: "gale-horns", classId: "zephyrn", part: "crown", name: "Gale Horns", rare: false },
  "storm-crown": { skillId: "storm-crown", classId: "zephyrn", part: "crown", name: "Storm Crown", rare: true },
  "breath-gaze": { skillId: "breath-gaze", classId: "zephyrn", part: "eyes", name: "Breath Gaze", rare: false },
  "breeze-eyes": { skillId: "breeze-eyes", classId: "zephyrn", part: "eyes", name: "Breeze Eyes", rare: false },
  "gust-glare": { skillId: "gust-glare", classId: "zephyrn", part: "eyes", name: "Gust Glare", rare: false },
  "gale-stare": { skillId: "gale-stare", classId: "zephyrn", part: "eyes", name: "Gale Stare", rare: false },
  "storm-gaze": { skillId: "storm-gaze", classId: "zephyrn", part: "eyes", name: "Storm Gaze", rare: true },
  "breath-fins": { skillId: "breath-fins", classId: "zephyrn", part: "arms", name: "Breath Fins", rare: false },
  "breeze-blades": { skillId: "breeze-blades", classId: "zephyrn", part: "arms", name: "Breeze Blades", rare: false },
  "gust-slicers": { skillId: "gust-slicers", classId: "zephyrn", part: "arms", name: "Gust Slicers", rare: false },
  "gale-scythes": { skillId: "gale-scythes", classId: "zephyrn", part: "arms", name: "Gale Scythes", rare: false },
  "storm-talons": { skillId: "storm-talons", classId: "zephyrn", part: "arms", name: "Storm Talons", rare: true },
  "breath-wisps": { skillId: "breath-wisps", classId: "zephyrn", part: "mantle", name: "Breath Wisps", rare: false },
  "breeze-scarf": { skillId: "breeze-scarf", classId: "zephyrn", part: "mantle", name: "Breeze Scarf", rare: false },
  "gust-wings": { skillId: "gust-wings", classId: "zephyrn", part: "mantle", name: "Gust Wings", rare: false },
  "gale-cloak": { skillId: "gale-cloak", classId: "zephyrn", part: "mantle", name: "Gale Cloak", rare: false },
  "storm-wings": { skillId: "storm-wings", classId: "zephyrn", part: "mantle", name: "Storm Wings", rare: true },
  "breath-ribbon": { skillId: "breath-ribbon", classId: "zephyrn", part: "tail", name: "Breath Ribbon", rare: false },
  "breeze-streamer": { skillId: "breeze-streamer", classId: "zephyrn", part: "tail", name: "Breeze Streamer", rare: false },
  "gust-tail": { skillId: "gust-tail", classId: "zephyrn", part: "tail", name: "Gust Tail", rare: false },
  "gale-whirl": { skillId: "gale-whirl", classId: "zephyrn", part: "tail", name: "Gale Whirl", rare: false },
  "storm-spiral": { skillId: "storm-spiral", classId: "zephyrn", part: "tail", name: "Storm Spiral", rare: true },
};

/**
 * Practice-world fallback lookup for a skill's root genetic class & slot metadata.
 * Prefer `resolveSkillCardVisual(skillFromServer)` in screens so Season 1 server fields always win first.
 */
export function lookupSkillVisual(skillId: string): SkillVisualInfo | undefined {
  return SKILL_VISUAL_LOOKUP[skillId];
}

const ALL_PRACTICE_SKILL_VISUALS: readonly SkillVisualInfo[] = Object.values(SKILL_VISUAL_LOOKUP);

/**
 * Practice-world fallback lookup by body-part slot and skill display name (used only when a legacy
 * starter payload omits `skillId` / `artAssetKey` / `artUrl`).
 */
export function lookupPracticeSkillByName(
  part: CreaturePartSlot,
  name: string,
  preferredClassId?: string,
): SkillVisualInfo | undefined {
  const normalizedName = name.trim().toLowerCase();
  if (!normalizedName) return undefined;
  const preferred = preferredClassId?.trim().toLowerCase();
  return (
    (preferred
      ? ALL_PRACTICE_SKILL_VISUALS.find(
          (entry) => entry.part === part && entry.classId === preferred && entry.name.toLowerCase() === normalizedName,
        )
      : undefined) ??
    ALL_PRACTICE_SKILL_VISUALS.find((entry) => entry.part === part && entry.name.toLowerCase() === normalizedName)
  );
}

/** Guard accepting relative app paths, HTTPS/HTTP URLs, data:image URIs, and blob URLs while rejecting unsafe schemes. */
export function isSafeArtUrl(url: string | null | undefined): url is string {
  if (typeof url !== "string") return false;
  const trimmed = url.trim();
  if (!trimmed) return false;
  return (
    trimmed.startsWith("/") ||
    trimmed.startsWith("https://") ||
    trimmed.startsWith("http://") ||
    trimmed.startsWith("data:image/") ||
    trimmed.startsWith("blob:")
  );
}

function firstSafeArtUrl(...candidates: Array<string | null | undefined>): string | null {
  for (const candidate of candidates) {
    if (isSafeArtUrl(candidate)) return candidate.trim();
  }
  return null;
}

type SidedPartArtSource =
  | Partial<Pick<ServerPartLook, "partArtUrlLeft" | "partArtUrlRight" | "rarePartArtUrlLeft" | "rarePartArtUrlRight">>
  | null
  | undefined;

/**
 * Server-sent per-hand arms URLs (#536), safe-filtered. Sources are given highest priority first; within each
 * source `rarePartArtUrl{Side}` beats `partArtUrl{Side}`. A side stays null when no safe URL was sent for it,
 * so the caller falls through to the single-picture chain (`rarePartArtUrl` > `partArtUrl` > practice default).
 * Only the arms slot is split into two hands; any other slot always returns nulls.
 */
export function resolveSidedPartArtUrls(
  slot: CreaturePartSlot | null | undefined,
  ...sources: SidedPartArtSource[]
): { left: string | null; right: string | null } {
  if (slot !== "arms") return { left: null, right: null };
  return {
    left: firstSafeArtUrl(...sources.flatMap((src) => [src?.rarePartArtUrlLeft, src?.partArtUrlLeft])),
    right: firstSafeArtUrl(...sources.flatMap((src) => [src?.rarePartArtUrlRight, src?.partArtUrlRight])),
  };
}

function normalizeSkillRarity(value: string | null | undefined): SkillRarity | undefined {
  if (typeof value !== "string") return undefined;
  const key = value.trim().toLowerCase();
  if (key === "common" || key === "uncommon" || key === "rare") return key;
  return undefined;
}

/**
 * Resolves the collectible 16-bit skill card illustration path for a skill.
 * If `rareArtUrl` is supplied by the server, it strictly takes precedence over any static path.
 * Otherwise uses the skill's root class from `SKILL_VISUAL_LOOKUP`, falling back to `fallbackClassId`.
 * Returns `"/assets/skill-cards/common/plain-attack.png"` for `"plain-attack"` and `null` when unresolvable.
 */
export function skillCardArtSrc(
  skillId: string,
  fallbackClassId?: CreatureClassId,
  rareArtUrl?: string | null,
): string | null {
  if (isSafeArtUrl(rareArtUrl)) return rareArtUrl.trim();
  const normalizedId = skillId.trim();
  if (!normalizedId) return null;
  if (normalizedId === "plain-attack") return "/assets/skill-cards/common/plain-attack.png";
  const visual = lookupSkillVisual(normalizedId);
  const rootClassId = visual?.classId ?? fallbackClassId;
  if (!rootClassId) return null;
  return `/assets/skill-cards/${rootClassId}/${normalizedId}.png`;
}

/** Default visual parts for a class (used for starter previews or when a wild creature's skill is hidden by '?'). */
export const DEFAULT_CLASS_PARTS: Readonly<Record<RootClassId, readonly { skillId: string; classId: RootClassId; part: CreaturePartSlot }[]>> = {
  emberoth: [{ skillId: "spark-tuft", classId: "emberoth", part: "crown" }, { skillId: "spark-glance", classId: "emberoth", part: "eyes" }, { skillId: "fiery-fists", classId: "emberoth", part: "arms" }, { skillId: "smoke-cloak", classId: "emberoth", part: "mantle" }, { skillId: "spark-trail", classId: "emberoth", part: "tail" }],
  gravorn: [{ skillId: "pebble-ring", classId: "gravorn", part: "crown" }, { skillId: "pebble-gaze", classId: "gravorn", part: "eyes" }, { skillId: "pebble-knuckles", classId: "gravorn", part: "arms" }, { skillId: "pebble-coat", classId: "gravorn", part: "mantle" }, { skillId: "pebble-rattle", classId: "gravorn", part: "tail" }],
  thalune: [{ skillId: "dew-drops", classId: "thalune", part: "crown" }, { skillId: "dew-eyes", classId: "thalune", part: "eyes" }, { skillId: "dew-ribbons", classId: "thalune", part: "arms" }, { skillId: "dew-veil", classId: "thalune", part: "mantle" }, { skillId: "dew-trail", classId: "thalune", part: "tail" }],
  zephyrn: [{ skillId: "breath-plume", classId: "zephyrn", part: "crown" }, { skillId: "breath-gaze", classId: "zephyrn", part: "eyes" }, { skillId: "breath-fins", classId: "zephyrn", part: "arms" }, { skillId: "breath-wisps", classId: "zephyrn", part: "mantle" }, { skillId: "breath-ribbon", classId: "zephyrn", part: "tail" }],
  noctharn: [{ skillId: "dusk-ears", classId: "noctharn", part: "crown" }, { skillId: "dusk-gaze", classId: "noctharn", part: "eyes" }, { skillId: "dusk-claws", classId: "noctharn", part: "arms" }, { skillId: "dusk-cloak", classId: "noctharn", part: "mantle" }, { skillId: "dusk-tail", classId: "noctharn", part: "tail" }],
  briaroth: [{ skillId: "seed-cap", classId: "briaroth", part: "crown" }, { skillId: "seed-eyes", classId: "briaroth", part: "eyes" }, { skillId: "seed-slingers", classId: "briaroth", part: "arms" }, { skillId: "seed-husk", classId: "briaroth", part: "mantle" }, { skillId: "seed-rattle", classId: "briaroth", part: "tail" }],
};

/** Returns a fresh default part spec for a `(RootClassId, CreaturePartSlot)` pair without hardcoding skill names in screens. */
export function getDefaultPartForSlot(classId: RootClassId, slot: CreaturePartSlot): CreaturePartSpec | undefined {
  const found = DEFAULT_CLASS_PARTS[classId].find((entry) => entry.part === slot);
  return found ? { ...found } : undefined;
}

/**
 * Resolves the body-part sprite PNG path for a creature gene (Season 1 Seed §2.1 & §2.3).
 * - Always prefers an explicit server-supplied `rareArtUrl` (private Convex URL for Season 1 rare parts).
 * - Otherwise resolves `/assets/creatures/<classId>/<slot>/<assetKey>.png`.
 * - Falls back to the class's default slot artwork when `assetKey` is omitted.
 */
export function getPartVisualAsset(
  classId: CreatureClassId | string,
  slot: CreaturePartSlot,
  assetKey?: string | null,
  rareArtUrl?: string | null,
): string | null {
  if (isSafeArtUrl(rareArtUrl)) return rareArtUrl.trim();
  const normalizedClass = classId.trim().toLowerCase();
  if (!normalizedClass) return null;
  const normalizedKey = assetKey?.trim();
  if (normalizedKey) {
    return `/assets/creatures/${normalizedClass}/${slot}/${normalizedKey}.png`;
  }
  if (isRootClassId(normalizedClass)) {
    const def = getDefaultPartForSlot(normalizedClass, slot);
    if (def) return `/assets/creatures/${def.classId}/${slot}/${def.skillId}.png`;
  }
  return null;
}

/** Whether a picture belongs to a skill that only a boss has. Its name starts with `boss-`. */
export const isBossSkillArt = (assetKey: string | null | undefined): boolean => Boolean(assetKey?.startsWith("boss-"));

/**
 * Server-first Season 1 Seed visual resolver for any skill card, gene, or battle move.
 * ALWAYS prefers server-supplied `name`, `classId`, `rarity`/`rare`, `description`, `originStory`,
 * `artAssetKey`, and `artUrl`/`rareArtUrl`/`partArtUrl` over `SKILL_VISUAL_LOOKUP`.
 * Falls back to `SKILL_VISUAL_LOOKUP` only for fields omitted by practice-world payloads or tests.
 */
export function resolveSkillCardVisual(
  skillFromServer: ServerSkillMetadata,
  fallbackClassId?: CreatureClassId | string | null,
): ResolvedSkillCardVisual {
  const normalizedId = skillFromServer.skillId?.trim() || undefined;
  const explicitAssetKey = skillFromServer.artAssetKey?.trim() || skillFromServer.assetKey?.trim() || undefined;
  const practice =
    (normalizedId ? lookupSkillVisual(normalizedId) : undefined) ??
    (explicitAssetKey ? lookupSkillVisual(explicitAssetKey) : undefined);

  const serverClassRaw = (skillFromServer.classId ?? skillFromServer.rootClassId ?? "").trim().toLowerCase();
  const serverClassId = serverClassRaw && isCreatureClassId(serverClassRaw) ? serverClassRaw : undefined;
  const fallbackRaw = (fallbackClassId ?? "").trim().toLowerCase();
  const normalizedFallback = fallbackRaw && isCreatureClassId(fallbackRaw) ? fallbackRaw : undefined;

  const classId: CreatureClassId | undefined = serverClassId ?? practice?.classId ?? normalizedFallback;
  const rootClassId: RootClassId | undefined =
    (serverClassId && isRootClassId(serverClassId) ? serverClassId : undefined) ??
    practice?.classId ??
    (normalizedFallback && isRootClassId(normalizedFallback) ? normalizedFallback : undefined);

  const part: CreaturePartSlot | undefined = skillFromServer.part ?? skillFromServer.partSlot ?? practice?.part;

  const normalizedRarity = normalizeSkillRarity(skillFromServer.rarity);
  const rare =
    typeof skillFromServer.rare === "boolean"
      ? skillFromServer.rare
      : normalizedRarity !== undefined
        ? normalizedRarity === "rare"
        : (practice?.rare ?? false);
  const rarity: SkillRarity | undefined = normalizedRarity ?? (rare ? "rare" : undefined);

  const name =
    skillFromServer.name?.trim() ||
    practice?.name ||
    (normalizedId === "plain-attack" ? "Plain Attack" : undefined);
  const description = skillFromServer.description?.trim() || undefined;
  const originStory = skillFromServer.originStory?.trim() || undefined;
  const artAssetKey = explicitAssetKey ?? practice?.skillId ?? normalizedId;

  const serverCardUrl = firstSafeArtUrl(
    skillFromServer.rareArtUrl,
    skillFromServer.cardArtUrl,
    skillFromServer.artUrl,
  );

  let artUrl: string | null = null;
  if (serverCardUrl) {
    artUrl = serverCardUrl;
  } else if (normalizedId === "plain-attack") {
    artUrl = "/assets/skill-cards/common/plain-attack.png";
  } else if (explicitAssetKey) {
    const assetClass = serverClassId ?? lookupSkillVisual(explicitAssetKey)?.classId ?? normalizedFallback;
    // The skills only a boss has keep their pictures with the boss.
    if (isBossSkillArt(explicitAssetKey)) artUrl = `/assets/bosses/${explicitAssetKey}.png`;
    else artUrl = assetClass ? `/assets/skill-cards/${assetClass}/${explicitAssetKey}.png` : null;
  } else if (normalizedId) {
    artUrl = serverClassId
      ? `/assets/skill-cards/${serverClassId}/${normalizedId}.png`
      : skillCardArtSrc(normalizedId, normalizedFallback);
  }

  const serverPartUrl = firstSafeArtUrl(skillFromServer.rarePartArtUrl, skillFromServer.partArtUrl);
  const partArtUrl =
    serverPartUrl ??
    (part && (rootClassId ?? classId) ? getPartVisualAsset(rootClassId ?? classId!, part, artAssetKey) : null);
  const partBackArtUrl = firstSafeArtUrl(skillFromServer.partBackArtUrl);
  const sided = resolveSidedPartArtUrls(part, skillFromServer);
  const hasSided = Boolean(sided.left || sided.right);

  return {
    skillId: normalizedId,
    artAssetKey,
    name,
    classId,
    rootClassId,
    part,
    rarity,
    rare,
    description,
    originStory,
    artUrl,
    partArtUrl,
    partArtUrlLeft: hasSided ? (sided.left ?? partArtUrl) : null,
    partArtUrlRight: hasSided ? (sided.right ?? partArtUrl) : null,
    partBackArtUrl,
  };
}

/**
 * True when a server skill card is undiscovered and MUST stay masked as "?" (D-75, docs/design/battle.md §5.2).
 * Handles Convex's canonical `hidden: true` flag plus Season 1 payloads using `discovered: false`,
 * `known: false`, or `name: "?"`.
 */
export function isUndiscoveredSkillCard(
  card:
    | {
        hidden?: boolean;
        discovered?: boolean;
        known?: boolean;
        name?: string | null;
      }
    | null
    | undefined,
): boolean {
  if (!card || typeof card !== "object") return false;
  if (card.hidden === true) return true;
  if (card.discovered === false) return true;
  if (card.known === false) return true;
  if (typeof card.name === "string" && card.name.trim() === "?") return true;
  return false;
}

/**
 * Extracts optional creature-level body-part visual looks (`partLooks` / `visualParts`) when a server
 * payload supplies them separately from `skills` (battle.md §5.2, season-seed.md §2.3).
 */
export function extractCreaturePartLooks(creature: unknown): readonly ServerPartLook[] | undefined {
  if (!creature || typeof creature !== "object") return undefined;
  const rec = creature as Record<string, unknown>;
  const list = Array.isArray(rec.partLooks)
    ? rec.partLooks
    : Array.isArray(rec.visualParts)
      ? rec.visualParts
      : undefined;
  if (!list) return undefined;
  return list.filter(
    (item): item is ServerPartLook =>
      Boolean(item) && typeof item === "object" && typeof (item as { part?: unknown }).part === "string",
  );
}

/**
 * Resolves the visible body-part layer for an undiscovered ("?") skill slot (docs/design/battle.md §5.2,
 * docs/design/season-seed.md §2.3, PR #512).
 * - Preserves the server-supplied physical part look (`rarePartArtUrl` / `partArtUrl` / `artAssetKey` / `classId`)
 *   on the creature sprite so players can visually spot rare parts in the wild before discovering the skill card.
 * - Uses an opaque non-leaking layer id (`card.key ?? "hidden-<slot>"`) so the hidden skill's id never leaks into DOM.
 * - Falls back to the class default part only when the server has not sent a specific part look.
 */
export function resolveHiddenPartVisual(
  card: Partial<ServerPartLook> & { part: CreaturePartSlot; partVisual?: Partial<ServerPartLook> | null },
  creatureClassId: string,
  creaturePartLook?: Partial<ServerPartLook> | null,
): CreaturePartSpec | undefined {
  const normalizedCreatureClass = creatureClassId.trim().toLowerCase();
  const rootFallback: RootClassId | null = isRootClassId(normalizedCreatureClass) ? normalizedCreatureClass : null;

  const nested = card.partVisual ?? undefined;
  const serverPartUrl = firstSafeArtUrl(
    creaturePartLook?.rarePartArtUrl,
    creaturePartLook?.partArtUrl,
    creaturePartLook?.artUrl,
    nested?.rarePartArtUrl,
    nested?.partArtUrl,
    nested?.artUrl,
    card.rarePartArtUrl,
    card.partArtUrl,
    card.artUrl,
  );
  const serverBackUrl = firstSafeArtUrl(
    creaturePartLook?.partBackArtUrl,
    nested?.partBackArtUrl,
    card.partBackArtUrl,
  );
  const explicitAssetKey =
    creaturePartLook?.artAssetKey?.trim() ||
    creaturePartLook?.assetKey?.trim() ||
    nested?.artAssetKey?.trim() ||
    nested?.assetKey?.trim() ||
    card.artAssetKey?.trim() ||
    card.assetKey?.trim() ||
    undefined;
  const explicitClassRaw = (
    creaturePartLook?.classId ??
    creaturePartLook?.rootClassId ??
    nested?.classId ??
    nested?.rootClassId ??
    card.classId ??
    card.rootClassId ??
    ""
  )
    .trim()
    .toLowerCase();
  const explicitClass = explicitClassRaw && isCreatureClassId(explicitClassRaw) ? explicitClassRaw : undefined;
  const hasBackLayer = Boolean(creaturePartLook?.hasBackLayer || nested?.hasBackLayer || card.hasBackLayer);
  const ex = Boolean(creaturePartLook?.ex || nested?.ex || card.ex);
  const sided = resolveSidedPartArtUrls(card.part, creaturePartLook, nested, card);

  if (serverPartUrl || explicitAssetKey || sided.left || sided.right) {
    const opaqueId = card.key?.trim() || `hidden-${card.part}`;
    // A side the server left out uses the single picture, else the class default (the opaque id is no file name).
    if (sided.left || sided.right) {
      const sideFallback =
        serverPartUrl ?? getPartVisualAsset(explicitClass ?? rootFallback ?? "", card.part, explicitAssetKey);
      sided.left = sided.left ?? sideFallback;
      sided.right = sided.right ?? sideFallback;
    }
    return {
      skillId: opaqueId,
      classId: explicitClass ?? rootFallback ?? (normalizedCreatureClass || "wanderyn"),
      part: card.part,
      ...(ex ? { ex: true } : {}),
      ...(hasBackLayer ? { hasBackLayer: true } : {}),
      ...(explicitAssetKey ? { artAssetKey: explicitAssetKey } : {}),
      ...(serverPartUrl ? { artUrl: serverPartUrl } : {}),
      ...(serverBackUrl ? { backArtUrl: serverBackUrl } : {}),
      ...(sided.left ? { artUrlLeft: sided.left } : {}),
      ...(sided.right ? { artUrlRight: sided.right } : {}),
    };
  }

  if (explicitClass && isRootClassId(explicitClass)) {
    const def = getDefaultPartForSlot(explicitClass, card.part);
    if (def) return ex ? { ...def, ex: true } : def;
  }

  if (rootFallback) {
    const def = getDefaultPartForSlot(rootFallback, card.part);
    if (def) return ex ? { ...def, ex: true } : def;
  }

  return undefined;
}
