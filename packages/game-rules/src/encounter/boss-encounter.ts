// What a boss group is, as data, and the check that an entry can be used (card #115).
//
// What the docs decide, and where (docs/design/battle.md section 3, D-63):
// - a boss is a specially written group that fights by the normal battle rules: one boss plus escorts, within
//   the usual limit of three creatures a side (3.1);
// - its exact creatures, genes, styles and sharpness are written once and are fixed, so nothing about the
//   group is drawn at random (3.1);
// - the boss may carry skills no player can ever have, built from the menu of skill effects (3.1, 3.5), so the
//   entry carries those skills itself. The escorts carry ordinary player skills, because they can be captured (3.2);
// - a boss entry has its own EX value (docs/design/breeding-ex.md section 2.2) and, for its escorts, a capture
//   modifier like any encounter table (docs/design/capture.md section 2);
// - version 1 builds no special boss rules, and the entry is shaped so a later boss can carry them (3.1).
//
// This file says what an entry looks like and whether it can be used with the classes. Whether it is inside
// the public limits a boss must be written within (3.5) is ./boss-limits.ts.
//
// Nothing here prints anything. A real boss is kept sealed (3.5), so whoever runs the check on one decides
// what to say about it: pass or fail, and nothing else.
import {
  BODY_PARTS,
  creatureSkillSchema,
  type BodyPart,
  type Creature,
  type CreatureClass,
  type CreatureSkill,
} from "../../../contracts/src/index.ts";
import { PLAIN_ATTACK_ID, REST_ID } from "../battle/state";
import { WILD_STYLES, type WildStyle } from "../battle/wild-picker";
import { MOST_WILD_CREATURES, type WildCreature } from "./wild-group";

/** What a creature of a boss group is: the boss itself, or one of its escorts (3.1). */
export const BOSS_ROLES = ["boss", "escort"] as const;
export type BossRole = (typeof BOSS_ROLES)[number];

/** One creature of a boss group. Unlike a wild creature from a table, nothing about it is drawn: it is written out. */
export interface BossGroupCreature {
  /** `boss` for the one creature that can never be captured (D-18), `escort` for the others (D-19). */
  role: BossRole;
  /**
   * Its four genes in the shared shape, one skill on each body part. `ex` alone says a gene uses the EX version
   * of its skill: a wild creature earned no EX points, so `exPoints` is always 0.
   */
  genes: Creature["genes"];
  /** Its behaviour style (battle.md 2.3). */
  style: WildStyle;
}

/**
 * Room for a later boss to carry a rule of its own, such as an extra turn or a second phase (3.1).
 * Version 1 builds none: no kind is known, so the check refuses an entry that lists any.
 */
export interface BossSpecialRule {
  kind: string;
}

/**
 * STAND-IN for the shared shape of a boss entry. Like an encounter table (./wild-group.ts), its shape is not an
 * agreed shared shape yet. Once it is, it lives in packages/contracts and this goes.
 */
export interface BossEncounter {
  /** The name a fight uses to ask for this boss: the map's `bossRef` (docs/design/world.md section 2.2). */
  id: string;
  /** What the boss is called, over its Health in the fight and on its tile. Left out, it is called by its class. */
  name?: string;
  /** One line the player reads on its tile, before they pay. */
  tileLine?: string;
  /**
   * One picture of the whole boss, looking to the right. In the practice world it is a file name in
   * apps/web/public/assets/bosses/. In a sealed world it is the name the picture is kept under in the server's private
   * storage (convex/pictures.ts). Left out, the boss is drawn from the parts of its class like every creature.
   */
  picture?: string;
  /**
   * The awakened boss: it opens at a total level of its own, gives one try a day, and a win gives an echo
   * (docs/decisions/2027-01-01-the-awakened-boss.md).
   */
  awakened?: true;
  /** How well each creature of the group thinks, from 0 to 1 (battle.md 2.1). */
  sharpness: number;
  /**
   * The mana the boss itself gains at the start of each of its turns (battle.md 7.2). Left out, it gains what every
   * creature gains, as its escorts always do.
   */
  manaGain?: number;
  /**
   * Added to the capture chance of every escort (capture.md 2). 0 leaves it alone, 0.2 adds 20 points,
   * -0.1 takes 10 away. The boss itself is never rolled for.
   */
  captureModifier: number;
  /** What a win against this boss adds to one gene of each winning creature (breeding-ex.md 2.2). There is no bonus. */
  exValue: number;
  /**
   * The group, in the order it stands in the battle: from one to three creatures, exactly one of them the boss.
   */
  creatures: readonly BossGroupCreature[];
  /**
   * The skills only this boss carries, each in the shared shape of a skill and so built from the menu of skill
   * effects (battle.md 7). No player can ever have one: only the boss may carry them, and it cannot be captured or bred.
   */
  ownSkills: readonly CreatureSkill[];
  /** Left out, or empty, in version 1. See `BossSpecialRule`. */
  specialRules?: readonly BossSpecialRule[];
}

/** A longer one does not fit over the boss's Health, or in the note on its tile. */
const LONGEST_BOSS_NAME = 20;
const LONGEST_TILE_LINE = 90;

/** What the check reads from a class. The shared class shape fits it. */
type ClassForBoss = Pick<CreatureClass, "id"> & { skills: readonly Pick<CreatureSkill, "id" | "part">[] };

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const isNumber = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value);

/**
 * Says everything that stops a boss entry from being used with these classes, each as one plain sentence.
 * An empty list means it can be used. `entry` may be anything at all, such as a file that has just been
 * unsealed, so nothing about it is taken on trust.
 *
 * `classes` is every class in the game.
 */
export function bossEncounterProblems(entry: unknown, classes: readonly ClassForBoss[]): string[] {
  if (!isObject(entry)) return ["A boss entry must be a list of named fields."];
  const problems: string[] = [];

  if (typeof entry.id !== "string" || entry.id === "") problems.push("A boss entry needs an id: the name the map uses for it.");
  for (const [field, words, most] of [["name", "name", LONGEST_BOSS_NAME], ["tileLine", "line for its tile", LONGEST_TILE_LINE]] as const) {
    const said = entry[field];
    if (said === undefined || (typeof said === "string" && said.trim() !== "" && said.length <= most)) continue;
    problems.push(`A boss entry's ${words} must be from 1 to ${most} letters, or left out.`);
  }
  if (entry.picture !== undefined && !(typeof entry.picture === "string" && /^[a-z0-9-]+$/.test(entry.picture))) {
    problems.push("A boss entry's picture must be a file name in small letters, digits and dashes, or left out.");
  }
  if (entry.awakened !== undefined && entry.awakened !== true) problems.push("A boss entry's awakened must be true, or left out.");
  if (!(isNumber(entry.sharpness) && entry.sharpness >= 0 && entry.sharpness <= 1)) {
    problems.push("A boss entry needs a sharpness from 0 to 1.");
  }
  if (entry.manaGain !== undefined && !(isNumber(entry.manaGain) && Number.isInteger(entry.manaGain) && entry.manaGain >= 0)) {
    problems.push("A boss entry's mana gain must be a whole number of 0 or more.");
  }
  if (!isNumber(entry.captureModifier)) problems.push("A boss entry needs a capture modifier that is a number.");
  if (!(isNumber(entry.exValue) && entry.exValue >= 0)) problems.push("A boss entry needs an EX value of 0 or more.");
  if (entry.specialRules !== undefined && !(Array.isArray(entry.specialRules) && entry.specialRules.length === 0)) {
    problems.push("A boss entry cannot carry special rules yet: version 1 has none.");
  }

  // The skills only the boss carries.
  const classIds = new Set(classes.map((creatureClass) => creatureClass.id));
  const classSkills = new Map(classes.flatMap((creatureClass) => creatureClass.skills).map((skill) => [skill.id, skill]));
  const ownSkills = new Map<string, CreatureSkill>();
  if (!Array.isArray(entry.ownSkills)) {
    problems.push("A boss entry needs a list of the boss's own skills. The list may be empty.");
  } else {
    entry.ownSkills.forEach((written: unknown, index) => {
      const name = `The boss's own skill number ${index + 1}`;
      const read = creatureSkillSchema.safeParse(written);
      if (!read.success) {
        // Only where it went wrong is said, never what was written there.
        const where = [...new Set(read.error.issues.map((issue) => issue.path.join(".") || "the skill itself"))].join(", ");
        problems.push(`${name} is not in the agreed shape of a skill. Look at: ${where}.`);
        return;
      }
      const skill = read.data;
      if (skill.id === PLAIN_ATTACK_ID) problems.push(`${name} has the id of the plain attack.`);
      if (skill.id === REST_ID) problems.push(`${name} has the id of Rest.`);
      if (classSkills.has(skill.id)) problems.push(`${name} has the id of a skill a player can have: ${skill.id}.`);
      if (ownSkills.has(skill.id)) problems.push(`${name} has the same id as another of the boss's own skills: ${skill.id}.`);
      if (!classIds.has(skill.classId)) problems.push(`${name} belongs to the class ${skill.classId}, which does not exist.`);
      ownSkills.set(skill.id, skill);
    });
  }

  // The group.
  if (!Array.isArray(entry.creatures) || entry.creatures.length < 1 || entry.creatures.length > MOST_WILD_CREATURES) {
    problems.push(`A boss group has from 1 to ${MOST_WILD_CREATURES} creatures.`);
    return problems;
  }
  const carried = new Set<string>();
  let bosses = 0;
  entry.creatures.forEach((written: unknown, index) => {
    const name = `Creature number ${index + 1} of the boss group`;
    if (!isObject(written)) {
      problems.push(`${name} must be a list of named fields.`);
      return;
    }
    const isBoss = written.role === "boss";
    if (isBoss) bosses += 1;
    else if (written.role !== "escort") problems.push(`${name} must be marked as the boss or as an escort.`);
    if (!WILD_STYLES.includes(written.style as WildStyle)) problems.push(`${name} needs one of the styles: ${WILD_STYLES.join(", ")}.`);

    const genes = isObject(written.genes) ? written.genes : {};
    for (const part of BODY_PARTS) {
      const gene = genes[part];
      if (!isObject(gene) || typeof gene.skillId !== "string" || typeof gene.ex !== "boolean") {
        problems.push(`${name} needs a gene for the ${part}: a skill, and whether it is EX.`);
        continue;
      }
      if (gene.exPoints !== 0) problems.push(`${name} must have 0 EX points on the ${part}: a wild creature earns none.`);
      const own = ownSkills.get(gene.skillId);
      const skill: { part: BodyPart } | undefined = own ?? classSkills.get(gene.skillId);
      if (!skill) {
        problems.push(`${name} has a skill on the ${part} that does not exist: ${gene.skillId}.`);
        continue;
      }
      if (skill.part !== part) problems.push(`${name} has the skill ${gene.skillId} on the ${part}, where it does not belong.`);
      if (own) {
        carried.add(own.id);
        // An escort can be captured, so it may carry only skills a player can have (3.1, 3.2).
        if (!isBoss) problems.push(`${name} is an escort, so it cannot carry the boss's own skill ${own.id}.`);
      }
    }
  });
  if (bosses !== 1) problems.push("A boss group has exactly one creature marked as the boss.");
  for (const skillId of ownSkills.keys()) {
    if (!carried.has(skillId)) problems.push(`The boss's own skill ${skillId} is not on the boss.`);
  }
  return problems;
}

/** True when the entry can be used with these classes. From then on it can be read as a `BossEncounter`. */
export const isBossEncounter = (entry: unknown, classes: readonly ClassForBoss[]): entry is BossEncounter =>
  bossEncounterProblems(entry, classes).length === 0;

/** The place of the boss in its group, counted from 0. */
export const bossPlace = (boss: Pick<BossEncounter, "creatures">): number =>
  boss.creatures.findIndex((creature) => creature.role === "boss");

/** The group as the battle meets it: the same creatures in the same order, each with its genes and its style. */
export const bossGroup = (boss: Pick<BossEncounter, "creatures">): WildCreature[] =>
  boss.creatures.map(({ genes, style }) => ({ genes, style }));

/**
 * The class list the boss itself is read with: every class, with each of the boss's own skills added to the
 * class it belongs to. With it the boss's class, stats and skills are worked out the same way as any creature's.
 *
 * Use it for the boss only. Everything else, the escorts included, is read with the real class list, so one of
 * the boss's own skills can never be found on a creature a player could own.
 */
export function classesForBoss<Class extends Pick<CreatureClass, "id" | "skills">>(
  classes: readonly Class[],
  boss: Pick<BossEncounter, "ownSkills">,
): Class[] {
  return classes.map((creatureClass) => ({
    ...creatureClass,
    skills: [...creatureClass.skills, ...boss.ownSkills.filter((skill) => skill.classId === creatureClass.id)],
  }));
}
