// What a skill may give in mana (docs/design/battle.md 7.2). The content check holds every class file to it, and
// the season seed is meant to follow the same rule (docs/design/season-seed.md section 3).
import type { CreatureSkill, SkillEffect } from "../../../contracts/src/index.ts";
import { STARTING_BATTLE_SETTINGS } from "../battle/settings.ts";

export const MANA_LIMITS = {
  /**
   * After its cost, a skill may leave the creature using it, or its whole side, with at most this much more mana. It
   * is what Rest gives, so mana can be moved around and saved up, but no skill makes more of it than resting would.
   */
  mostGained: STARTING_BATTLE_SETTINGS.mana.rest,
  /** One friend gets at most this much from one use. */
  mostForOneFriend: 3,
} as const;

/** How many teammates a skill for the whole team gives mana to, in a team of three. */
const TEAMMATES = 2;

/** What is wrong with the mana a skill costs and gives, in its normal or its EX version. Empty when it is fine. */
export function manaProblems(skill: Pick<CreatureSkill, "cost" | "target" | "effects" | "exEffects">): string[] {
  if (skill.cost === undefined) return ["needs a cost, from 0 to 10 mana"];
  const givenBy = (effects: readonly SkillEffect[]) => effects.reduce((total, effect) => (effect.effect === "mana" ? total + effect.strength : total), 0);
  const given = Math.max(givenBy(skill.effects), givenBy(skill.exEffects));
  if (given === 0) return [];
  const problems: string[] = [];
  const { mostGained, mostForOneFriend } = MANA_LIMITS;
  if (skill.target === "oneAlly" && given > mostForOneFriend) problems.push(`gives one friend ${given} mana, and ${mostForOneFriend} is the most`);
  const gained = given * (skill.target === "allAllies" ? TEAMMATES : 1) - skill.cost;
  if (gained > mostGained) problems.push(`gives ${gained} more mana than it costs, and ${mostGained} is the most`);
  return problems;
}
