// PLACEHOLDER CONTENT. NOT REAL GAME CONTENT.
//
// Three made-up classes and their made-up skills, so the game rules can be built and tested
// before the real creatures exist. Nothing here was designed: the names, the tiers and every
// number are invented, and none of it says anything about Jason's classes.
//
// Card #109 swaps these for Jason's first real class. Nothing a player sees may ever use this file.
import type { BodyPart, CreatureClass, CreatureSkill, SkillEffect } from "../../../contracts/src/index.ts";

function placeholderSkill(
  colour: "Red" | "Blue" | "Green",
  part: BodyPart,
  number: number,
  details: { tier: number; cost?: number; rare?: boolean; target: CreatureSkill["target"]; effects: CreatureSkill["effects"] },
): CreatureSkill {
  const classId = `placeholder-${colour.toLowerCase()}`;
  return {
    id: `${classId}-${part}-${number}`,
    name: `Placeholder ${colour} ${part[0].toUpperCase()}${part.slice(1)} ${number}`,
    classId,
    part,
    tier: details.tier,
    rare: details.rare ?? false,
    ...(details.cost !== undefined && { cost: details.cost }),
    target: details.target,
    effects: details.effects,
    exEffects: madeUpExVersion(details.effects),
  };
}

/**
 * An invented EX version: the same effects, with every strength a fifth higher. It only fills the shape.
 * What an EX version really adds is Jason's to design, skill by skill (#24).
 */
function madeUpExVersion(effects: CreatureSkill["effects"]): CreatureSkill["exEffects"] {
  return effects.map((effect) =>
    "strength" in effect ? { ...effect, strength: Math.round(effect.strength * 1.2) } : effect,
  ) as CreatureSkill["exEffects"];
}

/** Mana for a strong placeholder skill that is still less than the 5 a creature holds on its first turn. */
const PAYABLE_AT_ONCE = 4;
const strike = (strength: number): SkillEffect => ({ effect: "strike", strength });
const heal = (strength: number): SkillEffect => ({ effect: "heal", strength });
const shield = (strength: number, turns: number): SkillEffect => ({ effect: "shield", strength, turns });

export const PLACEHOLDER_CLASSES: CreatureClass[] = [
  {
    id: "placeholder-red",
    name: "Placeholder Red",
    theme: "Placeholder",
    // No bonus: the placeholder classes are plain.
    bonus: {},
    skills: [
      placeholderSkill("Red", "crown", 1, { tier: 1, target: "oneEnemy", effects: [{ effect: "stun" }] }),
      placeholderSkill("Red", "crown", 2, { tier: 2, target: "self", effects: [{ effect: "provoke", turns: 2 }] }),
      placeholderSkill("Red", "crown", 3, { tier: 1, target: "oneAlly", effects: [heal(20)] }),
      placeholderSkill("Red", "crown", 4, {
        tier: 2,
        target: "oneAlly",
        effects: [{ effect: "empowerExpose", kind: "empower", strength: 20, turns: 2 }],
      }),
      // Two tier 1 skills on one part, so a tier 1 gene has somewhere to mutate to.
      placeholderSkill("Red", "arms", 1, { tier: 1, target: "oneEnemy", effects: [strike(30)] }),
      placeholderSkill("Red", "arms", 2, { tier: 1, target: "oneEnemy", effects: [strike(25)] }),
      placeholderSkill("Red", "arms", 3, {
        tier: 2,
        target: "oneEnemy",
        effects: [strike(40), { effect: "empowerExpose", kind: "expose", strength: 15, turns: 2 }],
      }),
      placeholderSkill("Red", "arms", 4, {
        cost: PAYABLE_AT_ONCE,
        tier: 3,
        rare: true,
        target: "oneEnemy",
        effects: [{ effect: "flurry", strength: 54, hits: 3 }],
      }),
      placeholderSkill("Red", "mantle", 1, { tier: 1, target: "self", effects: [shield(25, 2)] }),
      placeholderSkill("Red", "mantle", 2, { tier: 2, target: "allAllies", effects: [shield(15, 2)] }),
      placeholderSkill("Red", "tail", 1, {
        tier: 1,
        target: "self",
        effects: [{ effect: "speed", direction: "up", strength: 20, turns: 2 }],
      }),
      placeholderSkill("Red", "tail", 2, {
        tier: 2,
        target: "oneEnemy",
        effects: [{ effect: "speed", direction: "down", strength: 20, turns: 2 }],
      }),
    ],
  },
  {
    id: "placeholder-blue",
    name: "Placeholder Blue",
    theme: "Placeholder",
    // No bonus: the placeholder classes are plain.
    bonus: {},
    skills: [
      placeholderSkill("Blue", "crown", 1, {
        tier: 1,
        target: "allEnemies",
        effects: [{ effect: "speed", direction: "down", strength: 10, turns: 2 }],
      }),
      placeholderSkill("Blue", "crown", 2, { tier: 2, target: "oneEnemy", effects: [{ effect: "stun" }] }),
      placeholderSkill("Blue", "mantle", 3, { tier: 1, target: "oneAlly", effects: [heal(25)] }),
      placeholderSkill("Blue", "mantle", 4, { tier: 2, target: "oneAlly", effects: [{ effect: "cleanse" }, heal(15)] }),
      placeholderSkill("Blue", "mantle", 5, { tier: 3, rare: true, target: "allAllies", effects: [heal(20)] }),
      placeholderSkill("Blue", "arms", 1, { tier: 1, target: "oneEnemy", effects: [strike(25)] }),
      placeholderSkill("Blue", "arms", 2, { tier: 2, target: "allEnemies", effects: [{ effect: "sweep", strength: 15 }] }),
      placeholderSkill("Blue", "mantle", 1, {
        tier: 1,
        target: "oneAlly",
        effects: [{ effect: "recovery", strength: 24, turns: 3 }],
      }),
      placeholderSkill("Blue", "mantle", 2, { tier: 2, target: "oneAlly", effects: [shield(30, 2)] }),
      placeholderSkill("Blue", "tail", 1, { tier: 1, target: "self", effects: [{ effect: "invisible" }] }),
      placeholderSkill("Blue", "tail", 2, {
        tier: 2,
        target: "allAllies",
        effects: [{ effect: "speed", direction: "up", strength: 10, turns: 2 }],
      }),
    ],
  },
  {
    id: "placeholder-green",
    name: "Placeholder Green",
    theme: "Placeholder",
    // No bonus: the placeholder classes are plain.
    bonus: {},
    skills: [
      // Only one skill on this part, so a gene here has nowhere to mutate to.
      placeholderSkill("Green", "crown", 1, { tier: 1, target: "self", effects: [{ effect: "provoke", turns: 2 }] }),
      placeholderSkill("Green", "mantle", 3, { tier: 1, target: "oneAlly", effects: [{ effect: "cleanse" }, { effect: "mana", strength: 1 }] }),
      placeholderSkill("Green", "mantle", 4, {
        tier: 2,
        target: "allAllies",
        effects: [{ effect: "recovery", strength: 15, turns: 3 }],
      }),
      placeholderSkill("Green", "arms", 1, {
        tier: 1,
        target: "oneEnemy",
        effects: [{ effect: "damageOverTime", strength: 24, turns: 3 }],
      }),
      placeholderSkill("Green", "arms", 2, {
        tier: 2,
        target: "oneEnemy",
        effects: [{ effect: "flurry", strength: 36, hits: 3 }],
      }),
      placeholderSkill("Green", "mantle", 1, { tier: 1, target: "self", effects: [shield(20, 2)] }),
      placeholderSkill("Green", "mantle", 2, {
        tier: 2,
        target: "self",
        effects: [shield(15, 2), { effect: "recovery", strength: 10, turns: 2 }],
      }),
      placeholderSkill("Green", "tail", 1, {
        tier: 1,
        target: "oneEnemy",
        effects: [{ effect: "speed", direction: "down", strength: 15, turns: 2 }],
      }),
      placeholderSkill("Green", "tail", 2, { tier: 2, target: "self", effects: [{ effect: "invisible" }] }),
      placeholderSkill("Green", "tail", 3, {
        tier: 3,
        rare: true,
        target: "allEnemies",
        effects: [
          { effect: "sweep", strength: 12 },
          { effect: "damageOverTime", strength: 12, turns: 2 },
        ],
      }),
    ],
  },
];

/** Every placeholder skill in one list. */
export const PLACEHOLDER_SKILLS: CreatureSkill[] = PLACEHOLDER_CLASSES.flatMap((creatureClass) => creatureClass.skills);
