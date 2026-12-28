// What the Collection page shows for what was pressed. No markup here, so every rule can be tested on its own.
import { bodyPart, type BodyPart } from "../../../../packages/contracts/src/index.ts";
import { isRootClassId, ROOT_CLASS_IDS, type RootClassId } from "../ui-kit";
import { classOf, type OwnCreature } from "./CreatureLook";
import { cardOf, type CardFacts } from "./skillCardOf";

/** Places across and down: a grid is never smaller than this, so both stay the same size as they fill up. */
export const ACROSS = 5;

/** A skill the player has on at least one creature. The server does not say which other skills there are. */
export interface OwnSkill {
  id: string;
  classId: RootClassId;
  part: BodyPart;
  card: CardFacts;
  ex: boolean;
  /** The creatures that have it. */
  on: readonly OwnCreature["id"][];
}

/** Every skill the player has, once each. An EX one wins over a normal one, because it is the better picture to show. */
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
        card: known && (known.ex || !part.ex) ? known.card : card,
        ex: part.ex || (known?.ex ?? false),
        on: [...(known?.on ?? []), creature.id],
      });
    }
  }
  return [...found.values()];
}

/** The skills of one class in rows of five, a row for each body part (more if a part has more), with null for an empty place. */
export function skillRows(skills: readonly OwnSkill[], classId: RootClassId): (OwnSkill | null)[] {
  return bodyPart.options.flatMap((part) => {
    const row: (OwnSkill | null)[] = skills.filter((skill) => skill.classId === classId && skill.part === part);
    return fill(row, ACROSS);
  });
}

/** Adds empty places until the last row is full and there are at least `least` places. */
export function fill<T>(items: readonly T[], least: number): (T | null)[] {
  const places = Math.max(least, Math.ceil(items.length / ACROSS) * ACROSS);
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
