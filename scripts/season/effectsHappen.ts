import { BODY_PARTS, type CreatureClass, type CreatureSkill, type SkillEffect } from "../../packages/contracts/src/index.ts";
import { legalMoves, playMove, startBattle, STARTING_BATTLE_RULES as RULES, type Battle, type BattleCreature, type BattleEvent } from "../../packages/game-rules/src/battle/battle";
import { statsFor, STARTING_CREATURE_STAT_SETTINGS } from "../../packages/game-rules/src/creature/class-and-stats";
import { seededRandom } from "../../packages/game-rules/src/random";

/** The name an effect on a skill has once it is on a creature. */
export const kindOf = (effect: SkillEffect) => {
  if (effect.effect === "speed") return effect.direction === "up" ? "speedUp" : "speedDown";
  if (effect.effect === "damageOverTime") return effect.kind ?? effect.effect;
  return effect.effect === "empowerExpose" ? effect.kind : effect.effect;
};

/** True when an event shows this effect of the skill really happening. */
const shows = (event: BattleEvent, effect: SkillEffect) => {
  if (event.type === "damage") return ["strike", "sweep", "flurry"].includes(effect.effect);
  if (event.type === "heal") return effect.effect === "heal";
  if (event.type === "effectRemoved") return effect.effect === "cleanse";
  if (event.type === "manaGained") return effect.effect === "mana";
  return (event.type === "effectApplied" || event.type === "effectRefreshed") && event.effect === kindOf(effect);
};

/** One skill for each part. Another `turn` takes other ones. */
const oneOfEach = (one: CreatureClass, turn = 0) =>
  BODY_PARTS.map((part) => {
    const options = one.skills.filter((skill) => skill.part === part);
    return options[turn % options.length];
  });
const fighter = (id: string, side: string, one: CreatureClass, skills: CreatureSkill[], exSkillIds: string[] = []): BattleCreature => ({
  id,
  side,
  classId: one.id,
  matchingParts: BODY_PARTS.length,
  ...statsFor(one.id, BODY_PARTS.length, STARTING_CREATURE_STAT_SETTINGS),
  skills,
  exSkillIds,
});

const MOST_FIGHTS = 60;

/**
 * Plays two against two with "user" using the skill whenever it can, on the most hurt creature allowed, and
 * returns the effects of it that were never seen to happen in any of several fights.
 */
export function effectsThatNeverHappen(classes: readonly CreatureClass[], one: CreatureClass, skill: CreatureSkill, ex: boolean): SkillEffect[] {
  let missing: SkillEffect[] = [...(ex ? skill.exEffects : skill.effects)];
  for (let seed = 1; seed <= MOST_FIGHTS && missing.length > 0; seed += 1) {
    const random = seededRandom(seed);
    // Other skills beside it each time: a stronger Speed Up of the same creature, say, would hide a weak one for good.
    const skills = oneOfEach(one, seed).map((other) => (other.part === skill.part ? skill : other));
    // And other enemies: a Cleanse only does something against one that leaves harm behind.
    const foe = classes[seed % classes.length];
    const theirs = oneOfEach(foe, seed);
    const friends = [fighter("user", "left", one, skills, ex ? [skill.id] : []), fighter("friend", "left", one, oneOfEach(one, seed))];
    let battle: Battle = startBattle([...friends, fighter("foe-1", "right", foe, theirs), fighter("foe-2", "right", foe, theirs)], RULES, random);
    for (let turn = 0; turn < 80 && battle.actorId !== null && missing.length > 0; turn += 1) {
      const moves = legalMoves(battle, RULES);
      const move = (battle.actorId === "user" && moves.find(({ skillId }) => skillId === skill.id)) || moves[Math.floor(random() * moves.length)];
      const healthOf = (id: string) => battle.fighters.find((other) => other.id === id)!.health;
      const targetId = move.targets && [...move.targets].sort((a, b) => healthOf(a) - healthOf(b))[0];
      const { battle: after, events } = playMove(battle, targetId ? { skillId: move.skillId, targetId } : { skillId: move.skillId }, RULES, random);
      const own = events.filter((event) => "skillId" in event && event.skillId === skill.id && "byId" in event && event.byId === "user");
      missing = missing.filter((effect) => !own.some((event) => shows(event, effect)));
      battle = after;
    }
  }
  return missing;
}
