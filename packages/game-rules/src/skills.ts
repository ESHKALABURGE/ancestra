// The shape of a body part, a skill and a class, as the game rules read them.
//
// STAND-IN for card #33 (the agreed data shapes, Kristian). When those shapes exist in
// packages/contracts, the rules read them from there and this file goes.
// The skill shape follows docs/design/battle.md section 7 (the menu of skill effects).

/**
 * STAND-IN for card #20 (Jason's five body parts). Every creature has one gene per part.
 * If the list changes, change it here and nowhere else.
 */
export const BODY_PARTS = ["crown", "eyes", "arms", "mantle", "tail"] as const;
export type BodyPart = (typeof BODY_PARTS)[number];

/** The group each effect on the menu belongs to (battle.md 7.1). The wild creature styles read these (7.5). */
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
} as const;
export type EffectName = keyof typeof EFFECT_GROUPS;
export type EffectGroup = (typeof EFFECT_GROUPS)[EffectName];

/**
 * One effect from the menu, with the numbers it needs.
 * `strength` is how strong it is and `turns` is how long it lasts. What the numbers mean
 * waits for the damage formula (#28); how big they are is Jason's.
 */
export type SkillEffect =
  | { effect: "strike"; strength: number }
  | { effect: "sweep"; strength: number }
  | { effect: "flurry"; strength: number; hits: number }
  | { effect: "heal"; strength: number }
  | { effect: "shield"; strength: number; turns: number }
  | { effect: "recovery"; strength: number; turns: number }
  | { effect: "damageOverTime"; strength: number; turns: number }
  | { effect: "stun" }
  | { effect: "provoke"; turns: number }
  | { effect: "speed"; direction: "up" | "down"; strength: number; turns: number }
  | { effect: "invisible" }
  | { effect: "cleanse" }
  | { effect: "empowerExpose"; kind: "empower" | "expose"; strength: number; turns: number };

/** Who a skill targets (battle.md 7.2). */
export const TARGETS = ["oneEnemy", "allEnemies", "oneAlly", "allAllies", "self"] as const;
export type Target = (typeof TARGETS)[number];

export interface Skill {
  id: string;
  name: string;
  /** The class this skill belongs to. */
  classId: string;
  /** The body part this skill sits on. */
  part: BodyPart;
  /** STAND-IN for card #136 (Jason). A whole number; 1 is the lowest tier. */
  tier: number;
  /** STAND-IN for card #136 (Jason). A rare skill is found only in particular regions. */
  rare: boolean;
  target: Target;
  /** One or two effects from the menu (battle.md 7.2). */
  effects: [SkillEffect] | [SkillEffect, SkillEffect];
}

export interface CreatureClass {
  id: string;
  name: string;
  skills: Skill[];
}

/** The groups a skill's effects belong to, without repeats. */
export function effectGroups(skill: Skill): EffectGroup[] {
  return [...new Set(skill.effects.map((effect) => EFFECT_GROUPS[effect.effect]))];
}
