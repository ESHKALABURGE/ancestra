// One skill on one creature, ready to show: its painting, its facts and its words.
import { rarityLevel, rarityName, resolveSkillCardVisual, type ServerSkillMetadata } from "../ui-kit";
import { classOf, type OwnCreature, type OwnPart } from "./CreatureLook";
import { resolveSkillOriginStory } from "./classLore";
import { costWords, fullWords, shortWords, skillFacts, type SkillFact } from "./skillFacts";

export const MISSING_SKILL = "This skill is missing from the game right now.";

export interface CardFacts {
  part: OwnPart;
  name: string;
  /** What it does, as small pictures with numbers. Empty while the skill is missing from the game: then nothing can be said about it. */
  facts: readonly SkillFact[];
  /** The mana it costs, from the server. Null while the skill is missing. */
  cost: number | null;
  art: string | null;
  classId: string;
  rare: boolean;
  /** 1 common, 2 uncommon, 3 rare. Null while the server has only said that it is not rare. */
  level: number | null;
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
    return { part, name: "Unknown skill", facts: [], cost: null, art: null, classId, rare: false, level: null, short: MISSING_SKILL, full: MISSING_SKILL };
  }
  return {
    part,
    name: skill.name,
    facts: skillFacts(skill),
    cost: skill.cost ?? null,
    art: look.artUrl ?? null,
    classId,
    rare: look.rare,
    level: rarityLevel(look.rarity, look.rare),
    short: shortWords(skill),
    full: fullWords(skill),
    own: skill.description,
    exWords: skill.exDescription,
    story: resolveSkillOriginStory(skill),
  };
}

/** Everything a card does and what it costs, for a label. */
export const cardWords = ({ full, cost }: Pick<CardFacts, "full" | "cost">) => (cost === null ? full : `${full} ${costWords(cost)}`);

/** A card's name for a label, with what its border and its corner show: "Sunfire Halo, rare, EX". */
export const cardLabel = ({ name, level }: Pick<CardFacts, "name" | "level">, ex: boolean) => [name, rarityName(level), ex ? "EX" : null].filter(Boolean).join(", ");
