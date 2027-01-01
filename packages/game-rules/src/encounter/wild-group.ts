// Making a wild group: the one to three wild creatures a player meets, drawn from an encounter table (card #102).
//
// What the docs decide, and where:
// - a group is one to three creatures, set per table: D-17, docs/design/battle.md section 2.5;
// - a wild creature is a class plus four genes, one skill on each body part: D-20, D-23;
// - every table has a sharpness, and each wild creature in it has a style: battle.md 2.1 and 2.3;
// - every table has a capture modifier and an EX value: docs/design/capture.md section 2,
//   docs/design/breeding-ex.md section 2.2;
// - a wild creature may have EX skills, set per table: breeding-ex.md 2.4;
// - a rare skill is found only where a table allows it: D-28;
// - the second region's table names the class its region favours: battle.md 6.2.
//
// What the docs do not decide is a setting or a table field below, each marked STAND-IN.
//
// Everything random comes from the fight's own seeded source, so the same table and the same
// seed always give the same group (battle.md 2.2).
import { BODY_PARTS, type BodyPart, type Creature, type CreatureClass, type CreatureSkill } from "../../../contracts/src/index.ts";
import { WILD_STYLES, type WildStyle } from "../battle/wild-picker";
import { MOST_RARE_PARTS } from "../creature/rare-parts";
import { randomIndex, shuffled, type Random } from "../random";
import { mapKey, START_MAP, type MapPlace } from "../worldMap";

/** The most wild creatures in one group (D-17, D-45). */
export const MOST_WILD_CREATURES = 3;

// The launch styles (battle.md 2.3) have one home: battle/wild-picker.ts, where each style's smart
// choice is built. They are passed on here, so a table can be written and checked from this file alone.
export { WILD_STYLES, type WildStyle };

/** One kind of wild creature a table can send. */
export interface EncounterTableCreature {
  /** The class most of its parts come from. */
  classId: string;
  /** Its behaviour style (battle.md 2.3). */
  style: WildStyle;
  /** How often it appears, next to the other entries: an entry with weight 2 appears twice as often as one with weight 1. */
  weight: number;
}

/** One group size a table can send. */
export interface EncounterTableGroupSize {
  /** How many wild creatures: 1, 2 or 3. */
  size: number;
  /** How often this size appears, next to the other sizes. */
  weight: number;
}

/**
 * STAND-IN for the shared shape of an encounter table. That shape is not agreed yet. Once it is, it
 * lives in packages/contracts, the real tables are files in content/encounters/ (card #67), and this goes.
 *
 * It holds only what the docs say a table decides. The fields marked "not read here" are checked
 * by `checkEncounterTable` and used by other rules (capture, EX progress, the region modifier).
 */
export interface EncounterTable {
  /** The name a fight uses to ask for this table (`encounterRef` in docs/design/world.md section 2.2). */
  id: string;
  /** The region this table belongs to, as content/regions/ names it. */
  regionId: string;
  /** How well its creatures think, from 0 to 1 (battle.md 2.1). Not read here. */
  sharpness: number;
  /**
   * Added to the capture chance of every creature met through this table (capture.md 2).
   * 0 leaves it alone, 0.2 adds 20 points, -0.1 takes 10 away. Not read here.
   */
  captureModifier: number;
  /** What a win against this table adds to one gene of each winning creature (breeding-ex.md 2.2). Not read here. */
  exValue: number;
  /**
   * How many of each wild creature's four genes are EX, from 0 to 4 (breeding-ex.md 2.4).
   * Justin sets it for each table (content/encounters/README.md). Which of its genes they are is drawn at random.
   */
  exGenes: number;
  /**
   * The class the region favours, if it has one (battle.md 6.2). Every table of the region names the same one.
   * Not read here.
   */
  favouredClassId?: string;
  /**
   * Which rarity levels its ordinary skills come from: 1 is common and 2 is uncommon. Left out, both. Rare skills
   * are not named here: `rareSkillIds` lists each one.
   */
  skillTiers?: readonly number[];
  /**
   * The chance, from 0 to 1, that a part comes from another class in the table, so how pure its creatures are.
   * Left out, the one in the settings.
   */
  mixedPartChance?: number;
  /** How big a group is, and how often (D-17). */
  groupSizes: readonly EncounterTableGroupSize[];
  /** Which wild creatures appear, and how often. */
  creatures: readonly EncounterTableCreature[];
  /**
   * The rare skills that can appear from this table. A rare skill that is not listed never appears (D-28).
   * They stand in the order in which they open: where they open in steps, every step takes as many from the top
   * (`withRareSteps`).
   */
  rareSkillIds: readonly string[];
}

export interface WildGroupSettings {
  /**
   * The chance, from 0 to 1, that one part of a wild creature comes from another class in its table.
   * Only for a table that does not say it itself. Every launch table does (content/encounters/). At 0 every wild
   * creature is pure.
   */
  mixedPartChance: number;
  /**
   * The chance, from 0 to 1, that a part carries a rare skill, when its table allows one for that class and part.
   * How often a rare skill the table allows really appears. Justin's starting number, to be tuned (#138).
   * At 0 none does. The same seed then gives the same group, with an ordinary skill of the same class and part
   * wherever a rare one would have been: that is what a player below the level for rare creatures meets.
   */
  rareSkillChance: number;
}

/** Starting settings, for a table that does not say. Both are to be tuned after playing (#138). */
export const STARTING_WILD_GROUP_SETTINGS: WildGroupSettings = {
  mixedPartChance: 0.2,
  rareSkillChance: 0.08,
};

/** What these rules read from a class. The shared class shape fits it, and so do the placeholder classes. */
export type WildGroupClass = Pick<CreatureClass, "id"> & {
  skills: readonly Pick<CreatureSkill, "id" | "classId" | "part" | "rare" | "tier">[];
};

/** One wild creature, ready for a fight. Its class, purity and stats are worked out from its genes (D-22). */
export interface WildCreature {
  /** Four genes in the shared shape, one skill on each body part. */
  genes: Creature["genes"];
  /** Its behaviour style, from its entry in the table (battle.md 2.3). */
  style: WildStyle;
}

/**
 * The table a fight on this map is drawn from. On the map where everyone starts, a wild group is always one
 * creature, because a new player has one creature too (battle.md 2.5). Every other map uses the table as it is written.
 * It holds for every player who stands there, new or not, so nothing is saved per player.
 */
export function tableOnMap(table: EncounterTable, place: MapPlace): EncounterTable {
  return mapKey(place) === mapKey(START_MAP) ? { ...table, groupSizes: [{ size: 1, weight: 1 }] } : table;
}

/**
 * The table for a player who has reached `open` of the `steps` in which its rare skills open (world.md 6.2): it keeps
 * the rare skills of those steps. A skill of a later step is an ordinary one of the same class and part until then.
 */
export function withRareSteps(table: EncounterTable, open: number, steps: number): EncounterTable {
  return { ...table, rareSkillIds: table.rareSkillIds.slice(0, Math.ceil((table.rareSkillIds.length * open) / steps)) };
}

/** How many wild creatures a fight has. It is the first thing drawn from the fight's seed, so it can be known before the group is made. */
export const wildGroupSize = (table: EncounterTable, random: Random): number => pickByWeight(table.groupSizes, random).size;

/**
 * Makes the wild group for one fight: one to three wild creatures, each with four genes.
 *
 * How a group is drawn:
 * 1. The group size is drawn from the table's sizes, by weight.
 * 2. Each creature is drawn from the table's creatures, by weight. The same entry can be drawn more than once.
 * 3. Each of its four parts comes from its own class, or, with the table's chance of a mixed part, from
 *    another class in the table. A creature with many mixed parts can come out as another class or as a Wanderyn.
 * 4. The part's skill is one of that class's skills for that part that are not rare and of a rarity level the
 *    table allows, each equally likely.
 *    If the table allows a rare skill for that class and part, the part carries it with the chance in the settings,
 *    until the creature has as many as one may have. The parts are drawn in a random order, so none is favoured.
 * 5. As many genes as the table says are EX, on parts picked at random.
 *
 * `classes` is every class in the game. `random` is the fight's own seeded source.
 * The sharpness, capture modifier and EX value are not copied onto the creatures: read them from the table.
 */
export function makeWildGroup(
  table: EncounterTable,
  classes: readonly WildGroupClass[],
  settings: WildGroupSettings,
  random: Random,
): WildCreature[] {
  checkSettings(settings);
  checkEncounterTable(table, classes);

  const mixedPartChance = table.mixedPartChance ?? settings.mixedPartChance;
  const size = wildGroupSize(table, random);
  const group: WildCreature[] = [];
  for (let count = 0; count < size; count += 1) {
    const entry = pickByWeight(table.creatures, random);
    const others = table.creatures.filter((other) => other.classId !== entry.classId);

    const genes = {} as Creature["genes"];
    let rareParts = 0;
    for (const part of shuffled(BODY_PARTS, random)) {
      const mixed = random() < mixedPartChance && others.length > 0;
      const classId = mixed ? pickByWeight(others, random).classId : entry.classId;
      const { common, rare } = skillsFor(classId, part, table, classes);
      // The chance is always rolled, so a full creature does not shift what the seed gives the next one.
      const useRare = rare.length > 0 && random() < settings.rareSkillChance && rareParts < MOST_RARE_PARTS;
      if (useRare) rareParts += 1;
      const choices = useRare ? rare : common;
      genes[part] = { skillId: choices[randomIndex(random, choices.length)], ex: false, exPoints: 0 };
    }
    // A wild creature earned no EX points: `ex` alone says the gene uses the EX version of its skill.
    if (table.exGenes > 0) {
      for (const part of shuffled(BODY_PARTS, random).slice(0, table.exGenes)) genes[part].ex = true;
    }
    group.push({ genes, style: entry.style });
  }
  return group;
}

/**
 * Checks that a table can be used with these classes, and throws a plain error if not.
 * `makeWildGroup` runs it on every call. It is exported so the content check can use it on the real tables.
 */
export function checkEncounterTable(table: EncounterTable, classes: readonly WildGroupClass[]): void {
  if (!table.id || !table.regionId) throw new Error("An encounter table needs an id and the id of its region.");
  const name = `The encounter table ${table.id}`;
  const classIds = new Set(classes.map((creatureClass) => creatureClass.id));
  const skills = new Map(classes.flatMap((creatureClass) => creatureClass.skills).map((skill) => [skill.id, skill]));

  if (!(table.sharpness >= 0 && table.sharpness <= 1)) throw new Error(`${name} needs a sharpness from 0 to 1.`);
  if (!Number.isFinite(table.captureModifier)) throw new Error(`${name} needs a capture modifier that is a number.`);
  if (!(table.exValue >= 0 && Number.isFinite(table.exValue))) throw new Error(`${name} needs an EX value of 0 or more.`);
  if (!Number.isInteger(table.exGenes) || table.exGenes < 0 || table.exGenes > BODY_PARTS.length) {
    throw new Error(`${name} must say how many genes are EX as a whole number from 0 to ${BODY_PARTS.length}.`);
  }
  if (table.mixedPartChance !== undefined && !(table.mixedPartChance >= 0 && table.mixedPartChance <= 1)) {
    throw new Error(`${name} needs a chance of a mixed part from 0 to 1.`);
  }
  if (table.skillTiers?.length === 0) throw new Error(`${name} allows no rarity level at all.`);
  if (table.favouredClassId !== undefined && !classIds.has(table.favouredClassId)) {
    throw new Error(`${name} favours the class ${table.favouredClassId}, which does not exist.`);
  }

  if (table.groupSizes.length === 0) throw new Error(`${name} lists no group sizes.`);
  const sizes = new Set<number>();
  for (const { size, weight } of table.groupSizes) {
    if (!Number.isInteger(size) || size < 1 || size > MOST_WILD_CREATURES) {
      throw new Error(`${name} has a group size of ${size}. A wild group is from 1 to ${MOST_WILD_CREATURES} creatures.`);
    }
    if (sizes.has(size)) throw new Error(`${name} lists the group size ${size} twice.`);
    sizes.add(size);
    checkWeight(weight, `${name}, group size ${size}`);
  }

  if (table.creatures.length === 0) throw new Error(`${name} lists no creatures.`);
  const entries = new Set<string>();
  for (const { classId, style, weight } of table.creatures) {
    if (!classIds.has(classId)) throw new Error(`${name} lists the class ${classId}, which does not exist.`);
    if (!WILD_STYLES.includes(style)) throw new Error(`${name} gives ${classId} the style ${style}, which does not exist.`);
    if (entries.has(`${classId} ${style}`)) throw new Error(`${name} lists ${classId} with the style ${style} twice.`);
    entries.add(`${classId} ${style}`);
    checkWeight(weight, `${name}, ${classId}`);
  }

  const tableClassIds = new Set(table.creatures.map((entry) => entry.classId));
  for (const skillId of table.rareSkillIds) {
    const skill = skills.get(skillId);
    if (!skill) throw new Error(`${name} allows the rare skill ${skillId}, which does not exist.`);
    if (!skill.rare) throw new Error(`${name} allows ${skillId} as a rare skill, but that skill is not rare.`);
    if (!tableClassIds.has(skill.classId)) {
      throw new Error(`${name} allows the rare skill ${skillId}, but its class ${skill.classId} is not in the table.`);
    }
  }

  for (const classId of tableClassIds) {
    for (const part of BODY_PARTS) {
      // A rare skill is not enough: a player below the level for rare creatures needs an ordinary one in its place.
      if (skillsFor(classId, part, table, classes).common.length === 0) {
        throw new Error(`${name} lists the class ${classId}, which has no ordinary skill it can use for the ${part}.`);
      }
    }
  }
}

/** The ids of the skills a part of one class can carry from this table: the ordinary ones of its rarity levels, and the rare ones it allows. */
function skillsFor(
  classId: string,
  part: BodyPart,
  table: EncounterTable,
  classes: readonly WildGroupClass[],
): { common: string[]; rare: string[] } {
  const common: string[] = [];
  const rare: string[] = [];
  for (const creatureClass of classes) {
    for (const skill of creatureClass.skills) {
      if (skill.classId !== classId || skill.part !== part) continue;
      if (!skill.rare) {
        if (!table.skillTiers || table.skillTiers.includes(skill.tier)) common.push(skill.id);
      } else if (table.rareSkillIds.includes(skill.id)) rare.push(skill.id);
    }
  }
  return { common, rare };
}

/** Picks one item, each as often as its weight says. */
function pickByWeight<T extends { weight: number }>(items: readonly T[], random: Random): T {
  const total = items.reduce((sum, item) => sum + item.weight, 0);
  let left = random() * total;
  for (const item of items) {
    left -= item.weight;
    if (left < 0) return item;
  }
  return items[items.length - 1];
}

function checkWeight(weight: number, where: string): void {
  if (!(weight > 0 && Number.isFinite(weight))) throw new Error(`${where}: a weight must be above zero.`);
}

function checkSettings(settings: WildGroupSettings): void {
  const chances = [settings.mixedPartChance, settings.rareSkillChance];
  if (chances.some((chance) => !(chance >= 0 && chance <= 1))) {
    throw new Error("Every wild group setting must be from 0 to 1.");
  }
}
