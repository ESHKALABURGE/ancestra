// What a skill does, said short enough for a card. The numbers and whom it hits come from the server; this only finds
// the words, and which one number stands on the card's badge.
import type { CreatureSkill, SkillEffect } from "../../../../packages/contracts/src/index.ts";
import type { SkillMetricKind } from "../ui-kit/SkillCardIcons";

/** The shapes a badge can have. `plain` is a round one with a picture instead of a number. */
export type BadgeShape = "damage" | "heal" | "burn" | "poison" | "shield" | "faster" | "slower" | "exposed" | "stronger" | "mana" | "plain";

export interface SkillBadge {
  shape: BadgeShape;
  /** The number on it, or null when the effect has none, like a stun. */
  number: string | null;
  icon: SkillMetricKind;
}

/** Which way something on the creature moves the number on the badge, or nothing while it is the creature's normal one. */
export type Trend = "up" | "down" | null;
export function badgeTrend({ effects: [now], changed }: Pick<SkillToSay, "effects"> & { changed?: { normal: readonly SkillEffect[] } }): Trend {
  const normal = changed?.normal[0];
  if (!now || !normal || !("strength" in now) || !("strength" in normal) || now.strength === normal.strength) return null;
  return now.strength > normal.strength ? "up" : "down";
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
const turns = (count: number) => `${count} ${count === 1 ? "turn" : "turns"}`;

/** The badge of the skill's first effect: the thing it is for. */
export function skillBadge({ effects }: SkillToSay): SkillBadge | null {
  const [first] = effects;
  if (!first) return null;
  switch (first.effect) {
    case "strike":
    case "sweep":
    case "flurry":
      return { shape: "damage", number: String(first.strength), icon: first.effect };
    case "heal":
    case "recovery":
      return { shape: "heal", number: String(first.strength), icon: first.effect };
    case "damageOverTime":
      return first.kind === "poison"
        ? { shape: "poison", number: String(first.strength), icon: "poison" }
        : { shape: "burn", number: String(first.strength), icon: "burn" };
    case "shield":
      return { shape: "shield", number: String(first.strength), icon: "shield" };
    case "speed":
      return first.direction === "up"
        ? { shape: "faster", number: `${first.strength}%`, icon: "speedUp" }
        : { shape: "slower", number: `${first.strength}%`, icon: "speedDown" };
    case "empowerExpose":
      return first.kind === "empower"
        ? { shape: "stronger", number: `${first.strength}%`, icon: "empower" }
        : { shape: "exposed", number: `${first.strength}%`, icon: "expose" };
    case "mana":
      return { shape: "mana", number: `+${first.strength}`, icon: "mana" };
    case "stun":
    case "provoke":
    case "invisible":
    case "cleanse":
      return { shape: "plain", number: null, icon: first.effect };
    default: {
      const missing: never = first;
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
      return say(`Heals ${who} over time.`, `Heals ${who} for ${effect.strength} over ${turns(effect.turns)}.`);
    case "damageOverTime": {
      const verb = effect.kind === "burn" ? "Burns" : effect.kind === "poison" ? "Poisons" : "Hurts";
      return say(`${verb} ${who}${effect.kind ? "" : " over time"}.`, `${verb} ${who} for ${effect.strength} over ${turns(effect.turns)}.`);
    }
    case "shield":
      return say(`Shields ${who}.`, `Shields ${who} from ${effect.strength} for ${turns(effect.turns)}.`);
    case "stun":
      return say(`Stuns ${who}.`, `Stuns ${who} for 1 turn.`);
    case "provoke":
      return say("Enemies must aim at it.", `Enemies must aim at it for ${turns(effect.turns)}.`);
    case "invisible":
      return say(`Hides ${who}.`, `Hides ${who} for 1 turn.`);
    case "cleanse":
      return `Takes bad effects off ${who}.`;
    case "speed": {
      const way = effect.direction === "up" ? "faster" : "slower";
      return say(`Makes ${who} ${way}.`, `Makes ${who} ${effect.strength}% ${way} for ${turns(effect.turns)}.`);
    }
    case "empowerExpose": {
      const self = who === "itself";
      if (effect.kind === "empower") {
        return say(`Makes ${who} hit harder.`, `Makes ${who} hit ${effect.strength}% harder for ${turns(effect.turns)}.`);
      }
      return say(
        `Makes ${who} take more damage.`,
        `${many || !self ? `Makes ${who} take` : "Takes"} ${effect.strength}% more damage for ${turns(effect.turns)}.`,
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
/** With every number: "Hits 1 enemy for 15. Shields itself from 15 for 2 turns." */
export const fullWords = (skill: SkillToSay) => sentences(skill, true);
