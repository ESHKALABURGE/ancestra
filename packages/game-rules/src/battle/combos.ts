// Combos: a skill whose hit, heal or shield is stronger when something is already true.
// The rule is in docs/design/battle.md sections 7.2 and 7.3. Which skills have one is in content/classes/.
import { COMBO_MAKES_STRONGER, type SkillEffect } from "../../../contracts/src/index.ts";
import { effectOn, fighterOf, type Battle } from "./state";
import { effectSide, type BattleSkill } from "./moves";

/** One effect of a skill, about to land on one creature. */
export interface ComboQuestion {
  actorId: string;
  skill: BattleSkill;
  effect: SkillEffect;
  /** The creature the effect lands on. */
  landsOnId: string;
  /** The creature the player chose for the skill, if it takes one. */
  chosenId: string | null;
}

/**
 * How much stronger a combo makes one effect on one creature, as a share: 0.5 for half as much again, and 0
 * when there is no combo, it does not cover this effect, or what it looks for is not there.
 *
 * `battle` is the battle as it was before the skill was used, so a skill never sets off its own combo.
 * "The target" is the creature the effect lands on. When a skill on an enemy heals or shields its user, it is
 * the enemy that was chosen.
 */
export function comboShare(battle: Battle, { actorId, skill, effect, landsOnId, chosenId }: ComboQuestion): number {
  const combo = skill.strongerIf;
  if (!combo) return 0;
  const covered: readonly SkillEffect["effect"][] = COMBO_MAKES_STRONGER[combo.makes];
  if (!covered.includes(effect.effect)) return 0;
  const aimedAtEnemies = skill.target === "oneEnemy" || skill.target === "allEnemies";
  const targetId = aimedAtEnemies && effectSide(effect) === "ally" ? chosenId : landsOnId;
  const judgedId = combo.who === "self" ? actorId : targetId;
  if (judgedId === null || !effectOn(fighterOf(battle, judgedId), combo.has)) return 0;
  return combo.byPercent / 100;
}
