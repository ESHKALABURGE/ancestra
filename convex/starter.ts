import type { BodyPart, Creature, CreatureSkill, Gene } from "../packages/contracts/src/index.ts";
import { drawStarter } from "../packages/game-rules/src/starter.ts";
import { skillDetails, withOrigin, type SkillWithOrigin } from "./discovery";
import { starterClasses } from "./theWorld";

/** One part of the first creature, as it is revealed. The server always sends all of it; samples in the screens' tests may leave some out. */
export type StarterSkill = Partial<SkillWithOrigin> & { name: string; skillId?: string; part: BodyPart };
interface NewStarter {
  genes: Creature["genes"];
  shown: { className: string; skills: StarterSkill[] };
}

/** A new player's first creature: what is saved, and what the player is shown. Null if there is no such class. */
export function newStarter(classId: string, roll: () => number): NewStarter | null {
  const creatureClass = starterClasses().find((c) => c.id === classId);
  if (!creatureClass) return null;
  const { crown, eyes, arms, mantle, tail } = drawStarter(creatureClass, roll);
  const gene = (skill: CreatureSkill): Gene => ({ skillId: skill.id, ex: false, exPoints: 0 });
  const genes: Creature["genes"] = { crown: gene(crown), eyes: gene(eyes), arms: gene(arms), mantle: gene(mantle), tail: gene(tail) };
  // The creature is the player's from now on, so its skills are discovered and nothing on them is hidden (D-75).
  const skills = [crown, eyes, arms, mantle, tail].map((skill) => ({
    skillId: skill.id,
    part: skill.part,
    ...withOrigin(skill, skillDetails(skill, false)),
  }));
  return { genes, shown: { className: creatureClass.name, skills } };
}
