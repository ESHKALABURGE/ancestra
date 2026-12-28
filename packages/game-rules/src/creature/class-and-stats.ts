// A creature's class, purity and stats, worked out from its five genes (card #101).
// They are never saved, so they can never disagree with the genes (D-22).
//
// The rules are Jason's:
// - when a creature belongs to a class and when it is a Wanderyn: docs/design/creatures.md section 1.3
//   (pull request 258),
// - the five stats and the class bonuses: sections 3.1 and 3.2,
// - stats come only from class and matching parts: section 3.4 (pull request 260).
//
// Lucky hits and Thalune's healing are worked out here as numbers only. Using them in a fight is another card.
import { BODY_PARTS, type Creature, type CreatureClass } from "../../../contracts/src/index.ts";
import type { Stats } from "../battle/damage";

/**
 * The class id of a creature that belongs to none of the classes (creatures.md 1.3).
 * This is its one home. The battle rules read it from here (battle/class-circle.ts).
 */
export const WANDERYN_CLASS_ID = "wanderyn";

/**
 * How big a bonus is for each number of matching parts, in percent, exactly as the table in
 * creatures.md 3.2 writes it: `{ 3: 10, 4: 20, 5: 30 }` is +10%, +20% and +30%.
 */
export type BonusSizes = Record<number, number>;

/** The one bonus a class gives (creatures.md 3.2). */
export type ClassBonus =
  /** Adds this percent of the plain stat on top of it. */
  | { kind: "raiseStat"; stat: "health" | "attack" | "defense" | "speed"; percent: BonusSizes }
  /** Its chance of a lucky hit is this percent, in place of the plain chance. */
  | { kind: "luckyHitChance"; percent: BonusSizes }
  /** Heals its team for this percent of the damage it deals. */
  | { kind: "teamHealing"; percent: BonusSizes };

export interface CreatureStatSettings {
  /**
   * How many of the five parts must come from one class for the creature to belong to it (1.3).
   * It must be more than half of the parts, so two classes can never tie.
   */
  partsNeededForClass: number;
  /** What a Wanderyn starts from, and any class with no numbers of its own (6.1). */
  plainStats: Omit<Stats, "luck">;
  /** What each class starts from in place of the plain Health and Attack, by class id, before its bonus (6.1). */
  classStarts: Record<string, Pick<Stats, "health" | "attack">>;
  /** The chance of a lucky hit for a creature with no Luck bonus, from 0 to 1 (3.1). */
  plainLuckyHitChance: number;
  /** The bonus of each class, by class id (3.2). A class that is not listed gets no bonus. */
  classBonuses: Record<string, ClassBonus>;
}

/**
 * Jason's starting numbers (creatures.md 6.1, #28), built to his open pull request 271 (#348). They are to be
 * tuned after playing (#138). Only Health and Attack differ between classes: tough classes hit softer.
 */
export const STARTING_PLAIN_STATS: CreatureStatSettings["plainStats"] = { health: 80, attack: 100, defense: 100, speed: 100 };
export const STARTING_CLASS_STARTS: CreatureStatSettings["classStarts"] = {
  emberoth: { health: 75, attack: 105 },
  gravorn: { health: 90, attack: 90 },
  thalune: { health: 80, attack: 105 },
  zephyrn: { health: 70, attack: 105 },
  noctharn: { health: 75, attack: 110 },
  briaroth: { health: 90, attack: 95 },
};

/** The bonus table from creatures.md 3.2. Starting numbers, to be tuned after playing. */
export const STARTING_CLASS_BONUSES: Record<string, ClassBonus> = {
  emberoth: { kind: "raiseStat", stat: "attack", percent: { 3: 10, 4: 20, 5: 30 } },
  gravorn: { kind: "raiseStat", stat: "defense", percent: { 3: 3.5, 4: 7, 5: 10.5 } },
  thalune: { kind: "teamHealing", percent: { 3: 6, 4: 12, 5: 18 } },
  zephyrn: { kind: "raiseStat", stat: "speed", percent: { 3: 4, 4: 8, 5: 12 } },
  noctharn: { kind: "luckyHitChance", percent: { 3: 25, 4: 40, 5: 55 } },
  briaroth: { kind: "raiseStat", stat: "health", percent: { 3: 10, 4: 20, 5: 30 } },
};

/** Starting settings, all Jason's (creatures.md 1.3, 3.1, 3.2 and 6.1). */
export const STARTING_CREATURE_STAT_SETTINGS: CreatureStatSettings = {
  partsNeededForClass: 3,
  plainStats: STARTING_PLAIN_STATS,
  classStarts: STARTING_CLASS_STARTS,
  plainLuckyHitChance: 0.1,
  classBonuses: STARTING_CLASS_BONUSES,
};

export interface ClassAndPurity {
  /** The id of the creature's class, or `WANDERYN_CLASS_ID`. */
  classId: string;
  /**
   * How many of the five parts come from the creature's class, as a whole number.
   * A Wanderyn has no parts of its own (1.3), so for a Wanderyn this is 0.
   */
  matchingParts: number;
  /** The share of the five parts that match, from 0 to 1. 5 of 5 is 1, which is 100% (D-22). */
  purity: number;
}

export interface StatsAndHealing {
  /**
   * The five stats, in the shape the battle reads.
   * `luck` is the chance of a lucky hit, from 0 to 1: 0.1 is 1 hit in 10.
   */
  stats: Stats;
  /**
   * The share of the damage it deals that heals its team, from 0 to 1.
   * Only a Thalune has one; for everyone else it is 0.
   */
  teamHealingShare: number;
}

export interface ClassAndStats extends ClassAndPurity, StatsAndHealing {}

/**
 * Works out a creature's class and purity from its five genes (creatures.md 1.3).
 *
 * `classes` is every class in the game, so each gene's skill can be traced to its class.
 * A creature belongs to a class when enough of its parts come from it; otherwise it is a Wanderyn.
 * EX progress on a gene changes nothing here.
 */
export function classAndPurity(
  genes: Creature["genes"],
  classes: readonly CreatureClass[],
  settings: CreatureStatSettings,
): ClassAndPurity {
  checkSettings(settings);
  const skills = new Map(classes.flatMap((creatureClass) => creatureClass.skills).map((skill) => [skill.id, skill]));

  const partsFrom = new Map<string, number>();
  for (const part of BODY_PARTS) {
    const skill = skills.get(genes[part].skillId);
    if (!skill) throw new Error(`No skill has the id ${genes[part].skillId}.`);
    if (skill.part !== part) throw new Error(`The skill ${skill.id} does not belong on the ${part}.`);
    if (skill.classId === WANDERYN_CLASS_ID) {
      throw new Error(`The skill ${skill.id} cannot be a Wanderyn skill: a Wanderyn has no parts of its own.`);
    }
    partsFrom.set(skill.classId, (partsFrom.get(skill.classId) ?? 0) + 1);
  }

  for (const [classId, matchingParts] of partsFrom) {
    if (matchingParts >= settings.partsNeededForClass) {
      return { classId, matchingParts, purity: matchingParts / BODY_PARTS.length };
    }
  }
  return { classId: WANDERYN_CLASS_ID, matchingParts: 0, purity: 0 };
}

/**
 * Works out the stats of a creature of one class with that many matching parts (creatures.md 3.2 and 3.4).
 *
 * Every creature starts from its class's own numbers and gets only its class bonus. Parts that do not
 * match add nothing and nothing is random, so the same class and matching parts always give the same stats.
 * A Wanderyn starts from the plain stats and has no bonus.
 */
export function statsFor(classId: string, matchingParts: number, settings: CreatureStatSettings): StatsAndHealing {
  checkSettings(settings);
  const start = Object.hasOwn(settings.classStarts, classId) ? settings.classStarts[classId] : {};
  const stats: Stats = { ...settings.plainStats, ...start, luck: settings.plainLuckyHitChance };
  const plain: StatsAndHealing = { stats, teamHealingShare: 0 };

  if (classId === WANDERYN_CLASS_ID || !Object.hasOwn(settings.classBonuses, classId)) return plain;
  if (!bonusSteps(settings).includes(matchingParts)) {
    throw new Error(
      `A creature of a class has from ${settings.partsNeededForClass} to ${BODY_PARTS.length} matching parts, ` +
        `not ${matchingParts}.`,
    );
  }

  const bonus = settings.classBonuses[classId];
  const percent = bonus.percent[matchingParts];
  if (bonus.kind === "teamHealing") return { stats, teamHealingShare: percent / 100 };
  if (bonus.kind === "luckyHitChance") return { stats: { ...stats, luck: percent / 100 }, teamHealingShare: 0 };
  // Multiplying before dividing keeps whole numbers whole: 100 Health with +10% is exactly 110.
  return { stats: { ...stats, [bonus.stat]: (stats[bonus.stat] * (100 + percent)) / 100 }, teamHealingShare: 0 };
}

/**
 * Works out everything about a creature that follows from its five genes: its class, how many
 * parts match, its purity, its five stats and its healing share.
 */
export function classAndStats(
  genes: Creature["genes"],
  classes: readonly CreatureClass[],
  settings: CreatureStatSettings,
): ClassAndStats {
  const found = classAndPurity(genes, classes, settings);
  return { ...found, ...statsFor(found.classId, found.matchingParts, settings) };
}

/** Every number of matching parts a creature of a class can have: 3, 4 and 5 with the starting settings. */
function bonusSteps(settings: CreatureStatSettings): number[] {
  const steps: number[] = [];
  for (let parts = settings.partsNeededForClass; parts <= BODY_PARTS.length; parts += 1) steps.push(parts);
  return steps;
}

function checkSettings(settings: CreatureStatSettings): void {
  const needed = settings.partsNeededForClass;
  const parts = BODY_PARTS.length;
  if (!Number.isInteger(needed) || needed * 2 <= parts || needed > parts) {
    throw new Error(`The parts needed for a class must be a whole number, more than half of ${parts} and at most ${parts}.`);
  }
  if (Object.values(settings.plainStats).some((stat) => !(stat > 0 && Number.isFinite(stat)))) {
    throw new Error("Every plain stat must be above zero.");
  }
  if (!(settings.plainLuckyHitChance >= 0 && settings.plainLuckyHitChance <= 1)) {
    throw new Error("The plain chance of a lucky hit must be from 0 to 1.");
  }
  for (const [classId, bonus] of Object.entries(settings.classBonuses)) {
    // A chance or a share of damage cannot pass 100%. A raised stat can.
    const range = bonus.kind === "raiseStat" ? "of 0 or more" : "from 0 to 100";
    for (const step of bonusSteps(settings)) {
      const percent = bonus.percent[step];
      const fits = percent >= 0 && Number.isFinite(percent) && (bonus.kind === "raiseStat" || percent <= 100);
      if (!fits) throw new Error(`The bonus of ${classId} needs a size for ${step} matching parts, ${range}.`);
    }
  }
}

/** How much a creature's class raises its Attack, in percent, for the parts it has. 0 when its class gives something else. */
export function attackBonusPercent({ classId, matchingParts }: Pick<ClassAndPurity, "classId" | "matchingParts">, settings: CreatureStatSettings): number {
  const bonus = Object.hasOwn(settings.classBonuses, classId) ? settings.classBonuses[classId] : undefined;
  return bonus?.kind === "raiseStat" && bonus.stat === "attack" ? (bonus.percent[matchingParts] ?? 0) : 0;
}
