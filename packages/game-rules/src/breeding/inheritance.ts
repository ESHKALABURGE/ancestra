// Inheritance and mutation: the four genes an offspring gets from its two parents.
// The rules are in docs/design/breeding-ex.md sections 1 and 3.2 (D-64). Section numbers below point there.
import { MOST_RARE_PARTS } from "../creature/rare-parts";
import { randomIndex, type Random } from "../random";
import { BODY_PARTS, type BodyPart, type CreatureSkill } from "../../../contracts/src/index.ts";

export interface InheritanceSettings {
  /** The chance that one part mutates when both parents are pure (1.2). */
  mutationChancePure: number;
  /** The chance that one part mutates when both parents are fully mixed (1.2). */
  mutationChanceMixed: number;
  /** What each breed the two parents have already done adds to that chance (3.2). */
  mutationChancePerPastBreed: number;
  /** The chance a fed creature gives its own skill on the part it helps (1.6). The parents share the rest. */
  feedShare: number;
  /** What each fed creature adds to the chance that a rare skill is offered (1.6). */
  rareChancePerFed: number;
}

/** The most creatures one egg can be fed (1.6). */
export const MOST_FED = 3;

/** One creature that is fed to an egg, and the part it helps (1.6). */
export interface Fed {
  part: BodyPart;
  /** The skill it carries on that part. */
  skillId: string;
}

/** What is done for an egg besides choosing its parents. */
export interface Feeding {
  fed: readonly Fed[];
  /** The part the player chose for the rare skill. Only with at least one fed creature. */
  rarePart?: BodyPart;
  /** The rare skills that are open to this player, of every class and part. */
  openRares: readonly CreatureSkill[];
  /** The gold parts the player chose (1.7). Left out, they are the parts that need gold, when those are few enough. */
  gold?: readonly BodyPart[];
}
export const NOTHING_FED: Feeding = { fed: [], openRares: [] };

/** Starting settings, to be tuned after playing (#138). */
export const STARTING_INHERITANCE_SETTINGS: InheritanceSettings = {
  mutationChancePure: 0.02,
  mutationChanceMixed: 0.1,
  mutationChancePerPastBreed: 0.005,
  feedShare: 0.2,
  rareChancePerFed: 0.02,
};

/** A creature's four genes: the id of the skill it carries on each body part. */
export type Genes = Record<BodyPart, string>;

export interface Parent {
  genes: Genes;
  /** How many of its four genes match its class, from 0 to 4 (1.2). */
  purity: number;
  /** How many times it has bred before this egg (3.1). */
  breedCount: number;
}

export interface Offspring {
  genes: Genes;
  /** Who each part came from: a parent, or a creature that was fed. */
  flips: Record<BodyPart, "first" | "second" | "fed">;
  /** The parts where a mutation changed the gene. */
  mutatedParts: BodyPart[];
  /** A rare skill the player may take in the place of the one on this part, or pass. Left out when none came. */
  offer?: { part: BodyPart; skillId: string };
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

/**
 * Whose skill a part takes before any mutation, with the chance of each, from 0 to 1 (1.6). Every creature fed to the
 * part has its own share, and the two parents have the same share of the rest. Without food it is the coin flip (1.1).
 */
export function sharesOf(part: BodyPart, first: Parent, second: Parent, fed: readonly Fed[], settings: InheritanceSettings): { skillId: string; from: "first" | "second" | "fed"; chance: number }[] {
  const here = fed.filter((one) => one.part === part);
  const rest = 1 - here.length * settings.feedShare;
  return [
    { skillId: first.genes[part], from: "first", chance: rest / 2 },
    { skillId: second.genes[part], from: "second", chance: rest / 2 },
    ...here.map(({ skillId }) => ({ skillId, from: "fed" as const, chance: settings.feedShare })),
  ];
}

/** The parts of an egg that could hatch rare: where a parent or a fed creature has a rare skill, and the one chosen for the rare roll (1.7). */
export function partsWantingGold(first: Parent, second: Parent, { fed, rarePart }: Pick<Feeding, "fed" | "rarePart">, byId: ReadonlyMap<string, Pick<CreatureSkill, "rare">>): BodyPart[] {
  const isRare = (skillId: string) => byId.get(skillId)?.rare === true;
  return BODY_PARTS.filter(
    (part) => part === rarePart || isRare(first.genes[part]) || isRare(second.genes[part]) || fed.some((one) => one.part === part && isRare(one.skillId)),
  );
}

/**
 * The gold parts of an egg: the only ones that can hatch rare. A creature has at most `MOST_RARE_PARTS` of those, so
 * when more parts want gold the player has to choose that many of them. Null while they still have to.
 */
export function goldPartsOf(wanting: readonly BodyPart[], chosen: readonly BodyPart[] = []): BodyPart[] | null {
  if (wanting.length <= MOST_RARE_PARTS) return [...wanting];
  const gold = wanting.filter((part) => chosen.includes(part));
  return gold.length === MOST_RARE_PARTS ? gold : null;
}

/**
 * What the shares of a part that is not gold become: every rare skill makes way for the ordinary skills of its class and
 * part. Half of its share goes to the uncommon ones and half to the common ones, shared equally among them (1.7).
 */
export function withoutRares<T extends { skillId: string; chance: number }>(shares: readonly T[], skills: readonly CreatureSkill[]): T[] {
  return shares.flatMap((share): T[] => {
    const rare = skills.find(({ id }) => id === share.skillId);
    if (!rare?.rare) return [share];
    const ordinary = skills.filter((skill) => !skill.rare && skill.part === rare.part && skill.classId === rare.classId);
    const levels = [ordinary.filter(({ tier }) => tier > 1), ordinary.filter(({ tier }) => tier <= 1)].filter(({ length }) => length > 0);
    if (levels.length === 0) throw new Error(`${rare.classId} has no ordinary skill for the ${rare.part}.`);
    return levels.flatMap((level) => level.map(({ id }) => ({ ...share, skillId: id, chance: share.chance / levels.length / level.length })));
  });
}

/** The chance that a rare skill is offered, from 0 to 1. None without food, a chosen part, or an open rare skill for that part. */
export const rareOfferChance = ({ fed, rarePart, openRares }: Feeding, settings: InheritanceSettings): number =>
  rarePart !== undefined && openRares.some(({ part }) => part === rarePart) ? fed.length * settings.rareChancePerFed : 0;

/** The skill a parent carries on one part. An error when there is no such skill for that part. */
export function geneOn(parent: Parent, part: BodyPart, byId: ReadonlyMap<string, CreatureSkill>): CreatureSkill {
  const skill = byId.get(parent.genes[part]);
  if (!skill) throw new Error(`No skill has the id ${parent.genes[part]}.`);
  if (skill.part !== part) throw new Error(`The skill ${skill.id} does not belong on the ${part}.`);
  return skill;
}

/**
 * Works out an offspring's four genes.
 *
 * For each part the coin flip goes first and picks a parent. On a part that is not gold a rare skill makes way for an
 * ordinary one (1.7). The mutation roll goes second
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
  feeding: Feeding = NOTHING_FED,
): Offspring {
  const chance = mutationChance(first, second, settings);
  const byId = new Map(skills.map((skill) => [skill.id, skill]));
  if (feeding.fed.length > MOST_FED) throw new Error(`An egg can be fed at most ${MOST_FED} creatures.`);

  const gold = goldPartsOf(partsWantingGold(first, second, feeding, byId), feeding.gold);
  if (!gold) throw new Error(`Choose ${MOST_RARE_PARTS} gold parts for this egg.`);

  const genes = {} as Genes;
  const flips = {} as Offspring["flips"];
  const mutatedParts: BodyPart[] = [];
  for (const part of BODY_PARTS) {
    geneOn(first, part, byId);
    geneOn(second, part, byId);
    const given = sharesOf(part, first, second, feeding.fed, settings);
    const shares = gold.includes(part) ? given : withoutRares(given, skills);
    let left = random();
    const picked = shares.find((share) => (left -= share.chance) < 0) ?? shares[shares.length - 1];
    flips[part] = picked.from;
    let gene = byId.get(picked.skillId);
    if (gene?.part !== part) throw new Error(`The skill ${picked.skillId} does not belong on the ${part}.`);

    if (random() < chance) {
      const fits = mutationFits(gene, skills);
      if (fits.length > 0) {
        gene = fits[randomIndex(random, fits.length)];
        mutatedParts.push(part);
      }
    }
    genes[part] = gene.id;
  }
  // The rare skill comes last, so food changes none of the rolls before it. It never replaces anything by itself.
  const offerChance = feeding.rarePart !== undefined && !gold.includes(feeding.rarePart) ? 0 : rareOfferChance(feeding, settings);
  if (offerChance === 0 || random() >= offerChance) return { genes, flips, mutatedParts };
  const part = feeding.rarePart!;
  const fits = feeding.openRares.filter((skill) => skill.part === part && skill.id !== genes[part]);
  if (fits.length === 0) return { genes, flips, mutatedParts };
  return { genes, flips, mutatedParts, offer: { part, skillId: fits[randomIndex(random, fits.length)].id } };
}

function checkSettings(settings: InheritanceSettings): void {
  const chances = [settings.mutationChancePure, settings.mutationChanceMixed, settings.mutationChancePerPastBreed, settings.feedShare, settings.rareChancePerFed];
  if (chances.some((chance) => !(chance >= 0 && chance <= 1))) {
    throw new Error("Every mutation setting must be from 0 to 1.");
  }
}
