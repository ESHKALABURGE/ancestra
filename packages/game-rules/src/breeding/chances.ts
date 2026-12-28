// What an egg could become, before it is bred: for each part the chance of every skill, and for the whole creature the
// chance of every class with its purity. Worked out from the same steps as `breedOffspring` (inheritance.ts): it asks
// the same functions for the mutation chance and for what a mutation can do, so the two cannot drift apart.
// The rules are in docs/design/breeding-ex.md sections 1 and 3.2.
import { BODY_PARTS, type BodyPart, type CreatureClass, type CreatureSkill } from "../../../contracts/src/index.ts";
import { classAndPurity, type CreatureStatSettings } from "../creature/class-and-stats";
import { geneOn, mutationChance, mutationFits, type Genes, type InheritanceSettings, type Parent } from "./inheritance";

/** One skill a part could get. */
export interface PartOutcome {
  skillId: string;
  /** From 0 to 1. The chances of one part add up to 1. */
  chance: number;
  /** Which parent has it. Null when neither does: then only a mutation brings it. */
  from: "first" | "second" | "both" | null;
}

export interface PartChances {
  part: BodyPart;
  /** The skills of the parents first, then what a mutation could bring, the likeliest first. */
  outcomes: PartOutcome[];
  /** The chance that a mutation changes this part, from 0 to 1. */
  mutates: number;
}

/** What each part of an egg of these two could get, and how likely that is. `skills` is every skill in the game. */
export function partChances(first: Parent, second: Parent, skills: readonly CreatureSkill[], settings: InheritanceSettings): PartChances[] {
  const chance = mutationChance(first, second, settings);
  const byId = new Map(skills.map((skill) => [skill.id, skill]));
  return BODY_PARTS.map((part) => {
    const pair = [geneOn(first, part, byId), geneOn(second, part, byId)] as const;
    const found = new Map<string, number>(pair.map(({ id }) => [id, 0]));
    const add = (id: string, more: number) => found.set(id, (found.get(id) ?? 0) + more);
    let mutates = 0;
    for (const flipped of pair) {
      const fits = mutationFits(flipped, skills);
      // With nothing to change into, a mutation does nothing (1.2).
      const changed = fits.length === 0 ? 0 : chance / 2;
      add(flipped.id, 1 / 2 - changed);
      for (const { id } of fits) add(id, changed / fits.length);
      mutates += changed;
    }
    const fromOf = (id: string) => (pair[0].id === pair[1].id && id === pair[0].id ? "both" : id === pair[0].id ? "first" : id === pair[1].id ? "second" : null);
    const outcomes = [...found].map(([skillId, own]): PartOutcome => ({ skillId, chance: own, from: fromOf(skillId) }));
    const [parents, others] = [outcomes.filter(({ from }) => from), outcomes.filter(({ from }) => !from)];
    return { part, mutates, outcomes: [...parents, ...others.sort((a, b) => b.chance - a.chance)] };
  });
}

/** The chance that at least one of the five parts mutates. The parts are rolled one by one, so they do not touch each other. */
export const anyMutates = (parts: readonly Pick<PartChances, "mutates">[]): number => 1 - parts.reduce((none, { mutates }) => none * (1 - mutates), 1);

export interface ClassOutcome {
  classId: string;
  /** From 0 to 1. The chances of all of them add up to 1. */
  chance: number;
  /** The fewest and the most of its five parts that could come from its class. 0 for a Wanderyn. */
  fewestParts: number;
  mostParts: number;
}

/**
 * Which class an egg of these two could be, and how pure, the likeliest first. Only the coin flips decide this: a
 * mutation never changes the class of a part (1.2).
 */
export function classChances(first: Parent, second: Parent, classes: readonly CreatureClass[], settings: CreatureStatSettings): ClassOutcome[] {
  const ways = 2 ** BODY_PARTS.length;
  const found = new Map<string, ClassOutcome>();
  for (let way = 0; way < ways; way += 1) {
    const gene = (part: BodyPart, place: number) => ({ skillId: (way & (1 << place) ? second : first).genes[part], ex: false, exPoints: 0 });
    const genes = Object.fromEntries(BODY_PARTS.map((part, place) => [part, gene(part, place)])) as Record<keyof Genes, ReturnType<typeof gene>>;
    const { classId, matchingParts } = classAndPurity(genes, classes, settings);
    const before = found.get(classId) ?? { classId, chance: 0, fewestParts: matchingParts, mostParts: matchingParts };
    found.set(classId, {
      classId,
      chance: before.chance + 1 / ways,
      fewestParts: Math.min(before.fewestParts, matchingParts),
      mostParts: Math.max(before.mostParts, matchingParts),
    });
  }
  return [...found.values()].sort((a, b) => b.chance - a.chance);
}
