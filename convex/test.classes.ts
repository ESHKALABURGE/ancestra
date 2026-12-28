import { creatureClassSchema, type CreatureClass, type CreatureSkill, type SkillEffect } from "../packages/contracts/src/index.ts";
import { PLACEHOLDER_CLASSES } from "../packages/game-rules/src/placeholders/placeholder-classes.ts";

// FOR TESTS ONLY. NOT REAL GAME CONTENT.
//
// The made-up placeholder classes, in the agreed shape of a class file, for a test to use in place of
// the real class list. Put these lines at the top of a test file in this folder:
//   import { vi } from "vitest";
//   vi.mock("./classes", async () => ({ CLASSES: (await import("./test.classes")).TEST_CLASSES }));
//
// Convex leaves out any file with two dots in its name, so this one is never part of the running game.

/** How much stronger a made-up EX version is than the plain one. Invented, like everything else here. */
export const TEST_EX_EXTRA_STRENGTH = 5;

const stronger = (effect: SkillEffect): SkillEffect =>
  "strength" in effect && effect.effect !== "mana" ? { ...effect, strength: effect.strength + TEST_EX_EXTRA_STRENGTH } : effect;

/**
 * A combo on every attack, so the tests of what a browser is sent can look for it. It never changes a fight: a
 * creature using a skill is never stunned.
 */
const NEVER_TRUE: CreatureSkill["strongerIf"] = { who: "self", has: "stun", makes: "hit", byPercent: 50 };

export const TEST_CLASSES: CreatureClass[] = PLACEHOLDER_CLASSES.map((placeholder) =>
  creatureClassSchema.parse({
    ...placeholder,
    theme: "Made up for tests",
    bonus: {},
    skills: placeholder.skills.map((skill) => ({
      ...skill,
      description: `Made-up words of ${skill.name}.`,
      exDescription: `Made-up EX words of ${skill.name}.`,
      exEffects: skill.effects.map(stronger),
      ...(skill.effects.some(({ effect }) => effect === "strike" || effect === "sweep" || effect === "flurry") && { strongerIf: NEVER_TRUE }),
    })),
  }),
);
