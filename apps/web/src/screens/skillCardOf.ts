// One skill on one creature, ready to show: its painting, its badge and its words.
import { resolveSkillCardVisual, type ServerSkillMetadata } from "../ui-kit";
import { classOf, type OwnCreature, type OwnPart } from "./CreatureLook";
import { resolveSkillOriginStory } from "./classLore";
import { fullWords, shortWords, skillBadge, type SkillBadge } from "./skillFacts";

export const MISSING_SKILL = "This skill is missing from the game right now.";

export interface CardFacts {
  part: OwnPart;
  name: string;
  /** Null while the skill is missing from the game: then nothing can be said about it. */
  badge: SkillBadge | null;
  art: string | null;
  classId: string;
  rare: boolean;
  short: string;
  full: string;
  /** What the skill says in its own words. A condition, like "if it is burning", is only in here. */
  own?: string;
  exWords?: string;
  story?: string;
}

export function cardOf(creature: OwnCreature, part: OwnPart): CardFacts {
  const { skill } = part;
  const server: ServerSkillMetadata = { ...(skill as Partial<ServerSkillMetadata> | null), skillId: part.skillId, part: part.part, name: skill?.name };
  const look = resolveSkillCardVisual(server, classOf(creature));
  const classId = look.classId ?? classOf(creature);
  if (!skill) {
    return { part, name: "Unknown skill", badge: null, art: null, classId, rare: false, short: MISSING_SKILL, full: MISSING_SKILL };
  }
  return {
    part,
    name: skill.name,
    badge: skillBadge(skill),
    art: look.artUrl ?? null,
    classId,
    rare: look.rare,
    short: shortWords(skill),
    full: fullWords(skill),
    own: skill.description,
    exWords: skill.exDescription,
    story: resolveSkillOriginStory(skill),
  };
}
