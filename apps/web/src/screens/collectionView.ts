// What the Collection page shows for what was pressed. No markup here, so every rule can be tested on its own.
import { BODY_PARTS, type BodyPart } from "../../../../packages/contracts/src/index.ts";
import { isRootClassId, ROOT_CLASS_IDS, type RootClassId } from "../ui-kit";
import { classOf, type OwnCreature } from "./CreatureLook";
import { cardOf, seenCard, type CardFacts, type SkillBook } from "./skillCardOf";

/** Places across and down: a grid is never smaller than this, so both stay the same size as they fill up. */
export const ACROSS = 5;
/** How many skills: a body part of a class has this many. */
export const SKILLS_ACROSS = 4;

/** A skill the player has on at least one creature. */
export interface OwnSkill {
  id: string;
  classId: RootClassId;
  part: BodyPart;
  card: CardFacts;
  /** Whether at least one creature has it as EX. */
  ex: boolean;
  /** Its card as EX, once a creature has it so. */
  exCard?: CardFacts;
  /** The creatures that have it, and those of them that have it as EX. */
  on: readonly OwnCreature["id"][];
  exOn: readonly OwnCreature["id"][];
}

/** Every skill the player has, once each. EX belongs to one creature and not to all that have the skill, so both versions are kept apart. */
export function ownSkills(creatures: readonly OwnCreature[]): OwnSkill[] {
  const found = new Map<string, OwnSkill>();
  for (const creature of creatures) {
    for (const part of creature.parts) {
      if (!part.skill) continue;
      // Here a skill stands on its own, so it has its own numbers and not those of the creature it is found on.
      const card = cardOf(creature, { ...part, skill: { ...part.skill, effects: part.skill.basicEffects ?? part.skill.effects } });
      if (!isRootClassId(card.classId)) continue;
      const known = found.get(part.skillId);
      found.set(part.skillId, {
        id: part.skillId,
        classId: card.classId,
        part: part.part,
        // The normal card, or the EX one while no creature has it normal.
        card: known && (part.ex || !known.card.part.ex) ? known.card : card,
        ex: part.ex || (known?.ex ?? false),
        exCard: known?.exCard ?? (part.ex ? card : undefined),
        on: [...(known?.on ?? []), creature.id],
        exOn: [...(known?.exOn ?? []), ...(part.ex ? [creature.id] : [])],
      });
    }
  }
  return [...found.values()];
}

/** One place on the skills side: a skill the player has, one they have only seen, or one they have not discovered. */
export type SkillPlace = ({ kind: "own" } & OwnSkill) | { kind: "seen"; id: string; part: BodyPart; card: CardFacts } | { kind: "hidden"; id: string; part: BodyPart };

/**
 * The skills of one class in rows of four, a row for each body part (more if a part has more), with null for an empty
 * place. Those that are not discovered come last, so their places say nothing about them. The server only tells how
 * many there are. Until it has, nothing stands there.
 */
export function skillRows(skills: readonly OwnSkill[], classId: RootClassId, book?: SkillBook | null): (SkillPlace | null)[] {
  return BODY_PARTS.flatMap((part) => {
    const own = skills.filter((skill) => skill.classId === classId && skill.part === part);
    const seen = (book?.discovered ?? []).filter((one) => one.part === part && one.skill.classId === classId && !own.some(({ id }) => id === one.skillId));
    const hidden = Math.max(0, (book?.count[classId]?.[part] ?? 0) - own.length - seen.length);
    const row: SkillPlace[] = [
      ...own.map((skill) => ({ kind: "own" as const, ...skill })),
      ...seen.map((one) => ({ kind: "seen" as const, id: one.skillId, part, card: seenCard(one) })),
      ...Array.from({ length: hidden }, (_, index) => ({ kind: "hidden" as const, id: `${part} ${index}`, part })),
    ];
    return fill(row, SKILLS_ACROSS, SKILLS_ACROSS);
  });
}

/** Adds empty places until the last row is full and there are at least `least` places. */
export function fill<T>(items: readonly T[], least: number, across = ACROSS): (T | null)[] {
  const places = Math.max(least, Math.ceil(items.length / across) * across);
  return [...items, ...Array.from({ length: places - items.length }, () => null)];
}

/** The team first, in its own order, then the rest as the server lists them. */
export const teamFirst = (creatures: readonly OwnCreature[]) =>
  [...creatures].sort((a, b) => (a.teamPosition ?? Number.MAX_SAFE_INTEGER) - (b.teamPosition ?? Number.MAX_SAFE_INTEGER));

/** How many skills of each class a creature has. */
export function classCounts(creature: OwnCreature, skills: readonly OwnSkill[]): Record<RootClassId, number> {
  const mine = new Set(creature.parts.map(({ skillId }) => skillId));
  return Object.fromEntries(
    ROOT_CLASS_IDS.map((classId) => [classId, skills.filter((skill) => skill.classId === classId && mine.has(skill.id)).length]),
  ) as Record<RootClassId, number>;
}

export interface Shown {
  classId: RootClassId;
  /** One of the two at most: a creature lights up its skills, and a skill leaves only the creatures that have it. */
  creature: OwnCreature["id"] | null;
  skill: string | null;
  /** Whether the skills are shown as EX. */
  ex?: boolean;
  /** Which of the two grids a phone shows. A computer shows both. */
  grid: "creatures" | "skills";
}

/** Opens on the class of the first creature, so a new player does not start on an empty grid. */
export function firstShown(creatures: readonly OwnCreature[]): Shown {
  const first = creatures[0] && classOf(creatures[0]);
  return { classId: first && isRootClassId(first) ? first : ROOT_CLASS_IDS[0], creature: null, skill: null, grid: "creatures" };
}

/** A press on a creature: its skills light up, in the class it has most of. The same press again puts it back. */
export function pressCreature(shown: Shown, creature: OwnCreature, skills: readonly OwnSkill[]): Shown {
  if (shown.creature === creature.id) return { ...shown, creature: null };
  const counts = classCounts(creature, skills);
  const most = ROOT_CLASS_IDS.reduce((best, classId) => (counts[classId] > counts[best] ? classId : best));
  return { classId: counts[most] > 0 ? most : shown.classId, creature: creature.id, skill: null, grid: "skills" };
}

/** A press on a skill: only the creatures that have it stay. The same press again puts them all back. */
export const pressSkill = (shown: Shown, skill: string): Shown =>
  shown.skill === skill ? { ...shown, skill: null } : { ...shown, creature: null, skill, grid: "creatures" };
