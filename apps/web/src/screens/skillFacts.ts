// What a skill does, said short enough for a card. The numbers and whom it hits come from the server; this only finds
// the words, and the small pictures with numbers that stand on a card.
import type { CreatureSkill, SkillEffect } from "../../../../packages/contracts/src/index.ts";
import type { SkillMetricKind } from "../ui-kit/SkillCardIcons";

/** Which way something on the creature moves a number, or nothing while it is the creature's normal one. */
export type Trend = "up" | "down" | null;

/** One thing a skill does, as a small picture and its number. */
export interface SkillFact {
  icon: SkillMetricKind;
  /** Null when there is none, like for a stun. */
  number: string | null;
  trend: Trend;
}

/** What a skill costs, for those who listen: the crystal on a card is only a picture. */
export const costWords = (cost: number) => `Costs ${cost} mana.`;

export interface SkillToSay {
  target?: CreatureSkill["target"];
  effects: readonly SkillEffect[];
}

const WHO: Record<CreatureSkill["target"], string> = {
  oneEnemy: "1 enemy",
  allEnemies: "all enemies",
  oneAlly: "1 friend",
  allAllies: "all friends",
  self: "itself",
};
const rounds = (count: number) => `${count} ${count === 1 ? "round" : "rounds"}`;

/**
 * A skill's own words, when they say more than its numbers do: a condition, like "harder if it is burning", stands
 * nowhere else. Anything else would say the same thing twice. Every season writes a condition with one of these words
 * (docs/process/season-session.md, step 2).
 */
export const conditionIn = (description: string | undefined): string | undefined => (description && /\b(if|when|while|already|from hiding)\b/i.test(description) ? description : undefined);

/** A card has room for this many. A skill says first what it is for, so what is left out is the least of it, and is in the words. */
export const MOST_FACTS = 3;

/** What a skill does, in its own order: for a hit that burns, the hit and then the burn. */
export const skillFacts = ({ effects, changed }: Pick<SkillToSay, "effects"> & { changed?: { normal: readonly SkillEffect[] } }): SkillFact[] =>
  effects.slice(0, MOST_FACTS).map((effect, place) => ({ ...pictured(effect), trend: trendOf(effect, changed?.normal[place]) }));

function trendOf(now: SkillEffect, normal: SkillEffect | undefined): Trend {
  if (!normal || !("strength" in now) || !("strength" in normal) || now.strength === normal.strength) return null;
  return now.strength > normal.strength ? "up" : "down";
}

function pictured(effect: SkillEffect): Omit<SkillFact, "trend"> {
  switch (effect.effect) {
    case "strike":
    case "sweep":
    case "flurry":
    case "heal":
    case "recovery":
    case "shield":
      return { icon: effect.effect, number: String(effect.strength) };
    case "damageOverTime":
      return { icon: effect.kind ?? "dot", number: String(effect.strength) };
    case "speed":
      return { icon: effect.direction === "up" ? "speedUp" : "speedDown", number: `${effect.strength}%` };
    case "empowerExpose":
      return { icon: effect.kind, number: `${effect.strength}%` };
    case "mana":
      return { icon: "mana", number: `+${effect.strength}` };
    case "stun":
    case "provoke":
    case "invisible":
    case "cleanse":
      return { icon: effect.effect, number: null };
    default: {
      const missing: never = effect;
      return missing;
    }
  }
}

/** Effects that are meant for an enemy. On a skill that hits enemies, all others are for the creature itself (battle.md 7.3). */
const harms = (effect: SkillEffect): boolean => {
  switch (effect.effect) {
    case "strike":
    case "sweep":
    case "flurry":
    case "damageOverTime":
    case "stun":
      return true;
    case "speed":
      return effect.direction === "down";
    case "empowerExpose":
      return effect.kind === "expose";
    default:
      return false;
  }
};

function sentence(effect: SkillEffect, who: string, numbers: boolean, more: boolean): string {
  const many = who.startsWith("all") || who === "them";
  const say = (short: string, full: string) => (numbers ? full : short);
  switch (effect.effect) {
    case "strike":
    case "sweep":
      return say(`Hits ${who}.`, `Hits ${who} for ${effect.strength}.`);
    case "flurry":
      if (more) return say(`Hits ${effect.hits} more times.`, `Hits ${effect.hits} more times, ${effect.strength} in all.`);
      return say(`Hits ${who} ${effect.hits} times.`, `Hits ${who} ${effect.hits} times, ${effect.strength} in all.`);
    case "heal":
      return say(`Heals ${who}.`, `Heals ${who} for ${effect.strength}.`);
    case "recovery":
      return say(`Heals ${who} over time.`, `Heals ${who} for ${effect.strength} over ${rounds(effect.turns)}.`);
    case "damageOverTime": {
      const verb = effect.kind === "burn" ? "Burns" : effect.kind === "poison" ? "Poisons" : "Hurts";
      return say(`${verb} ${who}${effect.kind ? "" : " over time"}.`, `${verb} ${who} for ${effect.strength} over ${rounds(effect.turns)}.`);
    }
    case "shield":
      return say(`Shields ${who}.`, `Shields ${who} from ${effect.strength} for ${rounds(effect.turns)}.`);
    case "stun":
      return say(`Stuns ${who}.`, `Stuns ${who} for 1 turn.`);
    case "provoke":
      return say("Enemies must aim at it.", `Enemies must aim at it for ${rounds(effect.turns)}.`);
    case "invisible":
      return say(`Hides ${who}.`, `Hides ${who} until the end of the next round.`);
    case "cleanse":
      return `Takes bad effects off ${who}.`;
    case "speed": {
      const way = effect.direction === "up" ? "faster" : "slower";
      return say(`Makes ${who} ${way}.`, `Makes ${who} ${effect.strength}% ${way} for ${rounds(effect.turns)}.`);
    }
    case "empowerExpose": {
      const self = who === "itself";
      if (effect.kind === "empower") {
        return say(`Makes ${who} hit harder.`, `Makes ${who} hit ${effect.strength}% harder for ${rounds(effect.turns)}.`);
      }
      return say(
        `Makes ${who} take more damage.`,
        `${many || !self ? `Makes ${who} take` : "Takes"} ${effect.strength}% more damage for ${rounds(effect.turns)}.`,
      );
    }
    case "mana":
      return say(`Gives ${who} mana.`, `Gives ${who} ${effect.strength} mana.`);
    default: {
      const missing: never = effect;
      return missing;
    }
  }
}

function sentences({ target = "oneEnemy", effects }: SkillToSay, numbers: boolean): string {
  const enemies = target === "oneEnemy" || target === "allEnemies";
  const said = new Set<string>();
  return effects
    .map((effect) => {
      const who = enemies && !harms(effect) ? "itself" : WHO[target];
      const again = said.has(who);
      said.add(who);
      const pronoun = who === "itself" ? "itself" : who.startsWith("all") ? "them" : "it";
      return sentence(effect, again ? pronoun : who, numbers, again);
    })
    .join(" ");
}

/** For the card itself: "Hits 1 enemy. Shields itself." */
export const shortWords = (skill: SkillToSay) => sentences(skill, false);
/** With every number: "Hits 1 enemy for 15. Shields itself from 15 for 2 rounds." */
export const fullWords = (skill: SkillToSay) => sentences(skill, true);
