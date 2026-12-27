import type { SkillEffect } from "../../../../packages/contracts/src/index.ts";

const turnsWord = (turns: number) => `${turns} ${turns === 1 ? "turn" : "turns"}`;
const forTurns = (turns: number) => `for ${turnsWord(turns)}`;
/** Damage over time is called burn or poison when the skill says which it is. */
const DAMAGE_OVER_TIME_WORDS = { damageOverTime: "Damage over time", burn: "Burn", poison: "Poison" };

/**
 * One skill effect as a short plain phrase, such as "Strike, strength 30" or "Shield 25 for 2 turns".
 * It only puts the server's numbers into words. The effects are the menu in docs/design/battle.md section 7, and
 * what each number means is Jason's guide in content/classes/README.md: some are a total that is shared out.
 */
export function effectPhrase(effect: SkillEffect): string {
  switch (effect.effect) {
    case "strike":
      return `Strike, strength ${effect.strength}`;
    case "sweep":
      return `Sweep, strength ${effect.strength}`;
    case "flurry":
      return `Flurry, strength ${effect.strength} shared over ${effect.hits} hits`;
    case "heal":
      return `Heal ${effect.strength}`;
    case "shield":
      return `Shield ${effect.strength} ${forTurns(effect.turns)}`;
    case "recovery":
      return `Recovery ${effect.strength} shared over ${turnsWord(effect.turns)}`;
    case "damageOverTime":
      return `${DAMAGE_OVER_TIME_WORDS[effect.kind ?? "damageOverTime"]}, strength ${effect.strength} shared over ${turnsWord(effect.turns)}`;
    case "stun":
      return "Stun";
    case "provoke":
      return `Provoke ${forTurns(effect.turns)}`;
    case "speed":
      return `Speed ${effect.direction} ${effect.strength}% ${forTurns(effect.turns)}`;
    case "invisible":
      return "Invisible";
    case "cleanse":
      return "Cleanse";
    case "empowerExpose":
      return `${effect.kind === "empower" ? "Empower" : "Expose"} ${effect.strength}% ${forTurns(effect.turns)}`;
    default: {
      // If the menu gains an effect, this line stops type checking until the effect has a phrase.
      const missing: never = effect;
      return missing;
    }
  }
}

/** Everything a skill does, as one short line: its one or two effects joined by "plus". */
export function skillPhrase(effects: readonly SkillEffect[]): string {
  return effects.map(effectPhrase).join(" plus ");
}

/** A skill's own words as the server sends them. `exDescription` is there only when the skill runs as EX. */
export interface SkillWordsToSay {
  description?: string;
  exDescription?: string;
}

/** What a skill does in its own words, then what its EX version adds. Empty when the server sent no words. */
export function descriptionPhrase({ description, exDescription }: SkillWordsToSay): string {
  return [description, exDescription && `EX: ${exDescription}`].filter(Boolean).join(" ");
}

/** A line about a skill with the skill's own words at the end, if it has any. */
export const withDescription = (line: string, words: SkillWordsToSay) => [line, descriptionPhrase(words)].filter(Boolean).join(" ");
