// What a creature may do on its turn: which of its skills are ready, and who each may be aimed at.
// The waiting times and the plain attack are Jason's (#24). Provoke and Invisible are in
// docs/design/battle.md section 7.3.
import type { CreatureSkill, SkillEffect } from "../../../contracts/src/index.ts";
import { EFFECT_GROUPS } from "../skills";
import { canBeTargeted } from "./effects";
import type { BattleSettings } from "./settings";
import {
  effectOn,
  fighterOf,
  living,
  otherSide,
  PLAIN_ATTACK_ID,
  type Battle,
  type BattleRules,
  type Fighter,
  type LegalMove,
} from "./state";

/** What the battle rules need from a skill. The plain attack has this much and nothing else. */
export type BattleSkill = Pick<CreatureSkill, "id" | "target" | "effects" | "strongerIf">;

/**
 * The plain attack (#24): a small attack on one enemy that every creature has and that is always
 * ready, so a creature can always move. It is not a gene and has no EX version.
 */
export function plainAttack(settings: BattleSettings): BattleSkill {
  return {
    id: PLAIN_ATTACK_ID,
    target: "oneEnemy",
    effects: [{ effect: "strike", strength: settings.plainAttackStrength }],
  };
}

/** True when this creature's skill is EX. */
export function isEx(fighter: Fighter, skillId: string): boolean {
  return fighter.exSkillIds?.includes(skillId) ?? false;
}

/**
 * One of a creature's skills as it runs in this battle: an EX skill uses its EX effects in place
 * of its normal ones, and nothing else about it changes. Also finds the plain attack.
 */
export function skillInForce(fighter: Fighter, skillId: string, rules: BattleRules): BattleSkill {
  if (skillId === PLAIN_ATTACK_ID) return plainAttack(rules.settings);
  const skill = fighter.skills.find((candidate) => candidate.id === skillId);
  if (!skill) throw new Error(`Creature ${fighter.id} does not have the skill ${skillId}.`);
  const { id, target, strongerIf } = skill;
  const effects = isEx(fighter, skillId) ? skill.exEffects : skill.effects;
  return { id, target, effects, ...(strongerIf && { strongerIf }) };
}

export type Rarity = "common" | "uncommon" | "rare";

/** A skill's rarity, read from its tier and its rare mark (creatures.md section 8). */
export function rarityOf(skill: Pick<CreatureSkill, "tier" | "rare">, settings: BattleSettings): Rarity {
  if (skill.rare || skill.tier >= settings.rarityByTier.rareFromTier) return "rare";
  return skill.tier >= settings.rarityByTier.uncommonFromTier ? "uncommon" : "common";
}

/**
 * How many of its own turns a skill waits after it is used (#24). The longest wait that fits counts.
 * It is read from the skill's normal effects, so a skill waits the same whether or not it is EX.
 */
export function waitFor(
  skill: Pick<CreatureSkill, "tier" | "rare" | "target" | "effects">,
  settings: BattleSettings,
): number {
  const { waits } = settings;
  const rarity = rarityOf(skill, settings);
  const has = (name: SkillEffect["effect"]) => skill.effects.some((effect) => effect.effect === name);
  const onlyAttacksOneEnemy =
    skill.target === "oneEnemy" && skill.effects.every((effect) => EFFECT_GROUPS[effect.effect] === "damage");
  const byRarity = { rare: waits.rare, uncommon: waits.uncommon, common: onlyAttacksOneEnemy ? waits.commonSingleAttack : waits.common };
  const fits = [byRarity[rarity]];
  if (has("stun")) fits.push(waits.stun);
  if (has("cleanse") && skill.target === "allAllies") fits.push(waits.cleanseWholeTeam);
  if (has("invisible")) fits.push(rarity === "rare" ? waits.invisibleOnRare : waits.invisible);
  return Math.max(...fits);
}

/** True when the skill is not waiting. The plain attack never waits. */
export function isReady(fighter: Fighter, skillId: string): boolean {
  return !((fighter.waits[skillId] ?? 0) > 0);
}

/**
 * Every move the creature whose turn it is may play: each of its skills that is ready, then the
 * plain attack, each with the targets it may choose. Provoke and Invisible are applied here.
 * It is never empty while the battle is going, and it is empty once the battle is over.
 */
export function legalMoves(battle: Battle, rules: BattleRules): LegalMove[] {
  if (battle.winner !== null || battle.actorId === null) return [];
  const actor = fighterOf(battle, battle.actorId);
  const skills: BattleSkill[] = [...actor.skills.filter((skill) => isReady(actor, skill.id)), plainAttack(rules.settings)];
  return skills.map((skill) => ({ skillId: skill.id, targets: targetsFor(battle, actor, skill.target) }));
}

/**
 * The targets the creature whose turn it is may choose for one of its skills, or for the plain attack.
 * Returns nothing when the skill does not take a chosen target: it hits a whole team, or the creature itself.
 * It does not look at whether the skill is ready. `legalMoves` does.
 */
export function legalTargets(battle: Battle, skillId: string): string[] | null {
  if (battle.winner !== null || battle.actorId === null) throw new Error("The battle is over.");
  const actor = fighterOf(battle, battle.actorId);
  const skill = skillId === PLAIN_ATTACK_ID ? null : actor.skills.find((candidate) => candidate.id === skillId);
  if (skill === undefined) throw new Error(`Creature ${actor.id} does not have the skill ${skillId}.`);
  return targetsFor(battle, actor, skill?.target ?? "oneEnemy");
}

function targetsFor(battle: Battle, actor: Fighter, target: CreatureSkill["target"]): string[] | null {
  if (target === "oneEnemy") {
    const enemies = living(battle, otherSide(battle, actor.side));
    // Invisible: the creature cannot be chosen. A side always has someone who can be (7.3, Invisible rule 1).
    const inSight = enemies.filter(canBeTargeted);
    const choosable = inSight.length > 0 ? inSight : enemies;
    // Provoke narrows the choice to the provoking creatures. It never chooses for the player (D-16).
    const provoking = choosable.filter((enemy) => effectOn(enemy, "provoke") !== undefined);
    return (provoking.length > 0 ? provoking : choosable).map((enemy) => enemy.id);
  }
  // "One ally" includes the creature itself, so a one-creature team can still use the skill.
  // Invisible hides a creature from its enemies only: its own side can still choose it.
  if (target === "oneAlly") return living(battle, actor.side).map((ally) => ally.id);
  return null;
}

/**
 * Which team an effect is meant for. A harmful effect is meant for an enemy, and a helpful one for
 * an ally. `playMove` uses this when a skill carries two effects meant for different teams.
 */
export function effectSide(effect: SkillEffect): "enemy" | "ally" {
  switch (effect.effect) {
    case "strike":
    case "sweep":
    case "flurry":
    case "damageOverTime":
    case "stun":
      return "enemy";
    case "speed":
      return effect.direction === "down" ? "enemy" : "ally";
    case "empowerExpose":
      return effect.kind === "expose" ? "enemy" : "ally";
    default:
      return "ally";
  }
}
