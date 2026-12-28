// Inheritance and mutation: the five genes an offspring gets from its two parents.
// The rules are in docs/design/breeding-ex.md sections 1 and 3.2 (D-64). Section numbers below point there.
import { randomIndex, type Random } from "../random";
import { BODY_PARTS, type BodyPart, type CreatureSkill } from "../../../contracts/src/index.ts";

export interface InheritanceSettings {
  /** The chance that one part mutates when both parents are pure (1.2). */
  mutationChancePure: number;
  /** The chance that one part mutates when both parents are fully mixed (1.2). */
  mutationChanceMixed: number;
  /** What each breed the two parents have already done adds to that chance (3.2). */
  mutationChancePerPastBreed: number;
}

/** Starting settings, to be tuned after playing (#138). */
export const STARTING_INHERITANCE_SETTINGS: InheritanceSettings = {
  mutationChancePure: 0.02,
  mutationChanceMixed: 0.1,
  mutationChancePerPastBreed: 0.005,
};

/** A creature's five genes: the id of the skill it carries on each body part. */
export type Genes = Record<BodyPart, string>;

export interface Parent {
  genes: Genes;
  /** How many of its five genes match its class, from 0 to 5 (1.2). */
  purity: number;
  /** How many times it has bred before this egg (3.1). */
  breedCount: number;
}

export interface Offspring {
  genes: Genes;
  /** Which parent the coin flip chose for each part. */
  flips: Record<BodyPart, "first" | "second">;
  /** The parts where a mutation changed the gene. */
  mutatedParts: BodyPart[];
}

/**
 * The chance that one part mutates (1.2 and 3.2).
 * It runs in proportion from the pure setting to the mixed setting as the parents' average
 * purity falls, and every breed the parents have already done adds a little more.
 */
export function mutationChance(first: Parent, second: Parent, settings: InheritanceSettings): number {
  checkSettings(settings);
  for (const parent of [first, second]) {
    if (!(parent.purity >= 0 && parent.purity <= BODY_PARTS.length)) {
      throw new Error(`Purity must be from 0 to ${BODY_PARTS.length}.`);
    }
    if (!(parent.breedCount >= 0)) throw new Error("A breed count cannot be below zero.");
  }
  const mixedShare = 1 - (first.purity + second.purity) / (2 * BODY_PARTS.length);
  const fromPurity = settings.mutationChancePure + (settings.mutationChanceMixed - settings.mutationChancePure) * mixedShare;
  const fromBreeding = settings.mutationChancePerPastBreed * (first.breedCount + second.breedCount);
  return Math.min(1, fromPurity + fromBreeding);
}

/**
 * Every skill a mutation could put in the place of `flipped`: the same part and the same class, the same tier or
 * lower, and not rare (1.2).
 */
export const mutationFits = (flipped: CreatureSkill, skills: readonly CreatureSkill[]): CreatureSkill[] =>
  skills.filter(
    (skill) =>
      skill.id !== flipped.id &&
      skill.part === flipped.part &&
      skill.classId === flipped.classId &&
      skill.tier <= flipped.tier &&
      !skill.rare,
  );

/** The skill a parent carries on one part. An error when there is no such skill for that part. */
export function geneOn(parent: Parent, part: BodyPart, byId: ReadonlyMap<string, CreatureSkill>): CreatureSkill {
  const skill = byId.get(parent.genes[part]);
  if (!skill) throw new Error(`No skill has the id ${parent.genes[part]}.`);
  if (skill.part !== part) throw new Error(`The skill ${skill.id} does not belong on the ${part}.`);
  return skill;
}

/**
 * Works out an offspring's five genes.
 *
 * For each part the coin flip goes first and picks a parent. The mutation roll goes second
 * and can only swap the gene for another skill of the same part and the same class, of the
 * same tier or lower, that is not rare. If no skill fits, nothing happens (1.2).
 *
 * `skills` is every skill in the game. The offspring starts with no EX (1.3); recording that,
 * and its two parents, is for the server.
 */
export function breedOffspring(
  first: Parent,
  second: Parent,
  skills: readonly CreatureSkill[],
  settings: InheritanceSettings,
  random: Random,
): Offspring {
  const chance = mutationChance(first, second, settings);
  const byId = new Map(skills.map((skill) => [skill.id, skill]));

  const genes = {} as Genes;
  const flips = {} as Offspring["flips"];
  const mutatedParts: BodyPart[] = [];
  for (const part of BODY_PARTS) {
    const fromFirst = geneOn(first, part, byId);
    const fromSecond = geneOn(second, part, byId);
    flips[part] = random() < 0.5 ? "first" : "second";
    let gene = flips[part] === "first" ? fromFirst : fromSecond;

    if (random() < chance) {
      const fits = mutationFits(gene, skills);
      if (fits.length > 0) {
        gene = fits[randomIndex(random, fits.length)];
        mutatedParts.push(part);
      }
    }
    genes[part] = gene.id;
  }
  return { genes, flips, mutatedParts };
}

function checkSettings(settings: InheritanceSettings): void {
  const chances = [settings.mutationChancePure, settings.mutationChanceMixed, settings.mutationChancePerPastBreed];
  if (chances.some((chance) => !(chance >= 0 && chance <= 1))) {
    throw new Error("Every mutation setting must be from 0 to 1.");
  }
}
