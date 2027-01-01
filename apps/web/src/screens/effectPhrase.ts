import type { CreatureSkill, SkillEffect } from "../../../../packages/contracts/src/index.ts";
import type { CreatureClassId, RootClassId, SkillCardMetric } from "../ui-kit";

const roundsWord = (rounds: number) => `${rounds} ${rounds === 1 ? "round" : "rounds"}`;
const forRounds = (rounds: number) => `for ${roundsWord(rounds)}`;
/** Damage over time is called burn or poison when the skill says which it is. */
const DAMAGE_OVER_TIME_WORDS = { damageOverTime: "Damage over time", burn: "Burn", poison: "Poison" };

/**
 * One skill effect as a short plain phrase, such as "Strike, strength 30" or "Shield 25 for 2 rounds".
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
      return `Shield ${effect.strength} ${forRounds(effect.turns)}`;
    case "recovery":
      return `Recovery ${effect.strength} shared over ${roundsWord(effect.turns)}`;
    case "damageOverTime":
      return `${DAMAGE_OVER_TIME_WORDS[effect.kind ?? "damageOverTime"]}, strength ${effect.strength} shared over ${roundsWord(effect.turns)}`;
    case "stun":
      return "Stun";
    case "provoke":
      return `Provoke ${forRounds(effect.turns)}`;
    case "speed":
      return `Speed ${effect.direction} ${effect.strength}% ${forRounds(effect.turns)}`;
    case "invisible":
      return "Invisible";
    case "cleanse":
      return "Cleanse";
    case "empowerExpose":
      return `${effect.kind === "empower" ? "Empower" : "Expose"} ${effect.strength}% ${forRounds(effect.turns)}`;
    case "mana":
      return `Mana ${effect.strength}`;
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

/** Short target badge labels for collectible 16-bit SkillCard metric trays. */
export const TARGET_SHORT_LABELS: Readonly<Record<CreatureSkill["target"], string>> = {
  oneEnemy: "1 Enemy",
  allEnemies: "All Enemies",
  oneAlly: "1 Ally",
  allAllies: "All Allies",
  self: "Self",
};

/** Compact target badge label for collectible SkillCard trays. */
export function targetShortLabel(target: CreatureSkill["target"]): string {
  return TARGET_SHORT_LABELS[target];
}

/**
 * Converts server-provided `SkillEffect[]` into scannable 16-bit `SkillCardMetric[]` badges.
 * Strictly honors `effect.kind` when provided by the server; for untagged legacy `damageOverTime`,
 * uses `rootClassId` to show Fire (`burn`) vs Night (`poison`) icons.
 */
export function skillEffectsToMetrics(
  effects: readonly SkillEffect[],
  rootClassId?: RootClassId | CreatureClassId | string,
): SkillCardMetric[] {
  const classKey = rootClassId?.trim().toLowerCase();
  return effects.map((effect): SkillCardMetric => {
    const label = effectPhrase(effect);
    switch (effect.effect) {
      case "strike":
        return { kind: "strike", value: String(effect.strength), label };
      case "sweep":
        return { kind: "sweep", value: String(effect.strength), sub: "ALL", label };
      case "flurry":
        return { kind: "flurry", value: String(effect.strength), sub: `${effect.hits}x`, label };
      case "heal":
        return { kind: "heal", value: `+${effect.strength}`, label };
      case "shield":
        return { kind: "shield", value: String(effect.strength), sub: `${effect.turns}R`, label };
      case "recovery":
        return { kind: "recovery", value: `+${effect.strength}`, sub: `${effect.turns}R`, label };
      case "damageOverTime": {
        const kind =
          effect.kind === "burn"
            ? "burn"
            : effect.kind === "poison"
              ? "poison"
              : classKey === "emberoth"
                ? "burn"
                : classKey === "noctharn"
                  ? "poison"
                  : "dot";
        return { kind, value: String(effect.strength), sub: `${effect.turns}R`, label };
      }
      case "stun":
        return { kind: "stun", value: "STUN", label };
      case "provoke":
        return { kind: "provoke", value: "TAUNT", sub: `${effect.turns}R`, label };
      case "speed":
        return {
          kind: effect.direction === "up" ? "speedUp" : "speedDown",
          value: `${effect.direction === "up" ? "+" : "-"}${effect.strength}%`,
          sub: `${effect.turns}R`,
          label,
        };
      case "invisible":
        return { kind: "invisible", value: "STEALTH", label };
      case "cleanse":
        return { kind: "cleanse", value: "CLEANSE", label };
      case "empowerExpose":
        return {
          kind: effect.kind === "empower" ? "empower" : "expose",
          value: `${effect.kind === "empower" ? "+" : "-"}${effect.strength}%`,
          sub: `${effect.turns}R`,
          label,
        };
      case "mana":
        return { kind: "mana", value: `+${effect.strength}`, label };
      default: {
        const missing: never = effect;
        return missing;
      }
    }
  });
}
