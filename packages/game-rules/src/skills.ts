// What the game rules add to a skill: the group each effect on the menu belongs to.
//
// The shapes themselves (a body part, a skill, an effect, a class) are the shared ones in
// packages/contracts. They are not copied here.
import type { CreatureSkill, SkillEffect } from "../../contracts/src/index.ts";

/**
 * The group each effect on the menu belongs to (battle.md 7.1). The wild creature styles read these (7.5).
 * If an effect is added to the shared shapes and not here, this file stops type-checking.
 */
export const EFFECT_GROUPS = {
  strike: "damage",
  sweep: "damage",
  flurry: "damage",
  heal: "survival",
  shield: "survival",
  recovery: "survival",
  damageOverTime: "lingering",
  stun: "control",
  provoke: "control",
  speed: "tempo",
  invisible: "evasion",
  cleanse: "cleanup",
  empowerExpose: "offenceSupport",
  mana: "mana",
} as const satisfies Record<SkillEffect["effect"], string>;
export type EffectName = keyof typeof EFFECT_GROUPS;
export type EffectGroup = (typeof EFFECT_GROUPS)[EffectName];

/** The groups a skill's effects belong to, without repeats. */
export function effectGroups(skill: CreatureSkill): EffectGroup[] {
  return [...new Set(skill.effects.map((effect) => EFFECT_GROUPS[effect.effect]))];
}
