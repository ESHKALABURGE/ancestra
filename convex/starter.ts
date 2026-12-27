import briaroth from "../content/classes/briaroth.json";
import emberoth from "../content/classes/emberoth.json";
import gravorn from "../content/classes/gravorn.json";
import noctharn from "../content/classes/noctharn.json";
import thalune from "../content/classes/thalune.json";
import zephyrn from "../content/classes/zephyrn.json";
import { creatureClassSchema, type Creature, type CreatureClass, type CreatureSkill, type Gene } from "../packages/contracts/src/index.ts";
import { drawStarter } from "../packages/game-rules/src/starter.ts";

/**
 * The classes a new player can pick from. Every one of them is Jason's file in content/classes/, never a copy.
 * STAND-IN for card #109: when Justin's list in convex/classes.ts is merged, use CLASSES from there instead.
 */
export const STARTER_CLASSES: CreatureClass[] = [briaroth, emberoth, gravorn, noctharn, thalune, zephyrn].map((file) =>
  creatureClassSchema.parse(file),
);

/** A new player's first creature: what is saved, and what the player is shown. Null if there is no such class. */
export function newStarter(classId: string, roll: () => number) {
  const creatureClass = STARTER_CLASSES.find((c) => c.id === classId);
  if (!creatureClass) return null;
  const { crown, eyes, arms, mantle, tail } = drawStarter(creatureClass, roll);
  const gene = (skill: CreatureSkill): Gene => ({ skillId: skill.id, ex: false, exPoints: 0 });
  const genes: Creature["genes"] = { crown: gene(crown), eyes: gene(eyes), arms: gene(arms), mantle: gene(mantle), tail: gene(tail) };
  const skills = [crown, eyes, arms, mantle, tail].map(({ part, name, description }) => ({ part, name, description }));
  return { genes, shown: { className: creatureClass.name, skills } };
}
