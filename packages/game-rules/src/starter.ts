import { BODY_PARTS, type BodyPart, type CreatureClass, type CreatureSkill } from "../../contracts/src/index.ts";

// The starter creature: docs/design/creatures.md section 7 (Jason, #48).

/** The skills a starter of this class can have on one part: the common ones, which are tier 1. */
export const starterSkills = (creatureClass: CreatureClass, part: BodyPart): CreatureSkill[] =>
  creatureClass.skills.filter((skill) => skill.part === part && skill.tier === 1 && !skill.rare);

/** Draws one starter: every part is of the chosen class, and each of its common skills is equally likely. */
export function drawStarter(creatureClass: CreatureClass, roll: () => number): Record<BodyPart, CreatureSkill> {
  const draw = (part: BodyPart): [BodyPart, CreatureSkill] => {
    const choices = starterSkills(creatureClass, part);
    if (!choices.length) throw new Error(`${creatureClass.name} has no common skill for the ${part}.`);
    return [part, choices[Math.floor(roll() * choices.length)]];
  };
  return Object.fromEntries(BODY_PARTS.map(draw)) as Record<BodyPart, CreatureSkill>;
}
