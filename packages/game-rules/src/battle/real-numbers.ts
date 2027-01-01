// What a skill really does on the creature that has it: the numbers on its card.
//
// A number written on a skill is its strength for an Attack of 100 (creatures.md 6.2). A creature with another Attack
// does more or less with it, and something on the creature, like Empower, can change that again for a while. Nothing is
// worked out here in a way of its own: these are the functions a real hit goes through (`damage.ts`, `combos.ts`),
// aimed at a stand-in enemy with nothing on it and an ordinary Defense, before chance and luck.
//
// What belongs to the enemy is left out on purpose: its Defense, its shield, Expose on it, and how its class stands
// against this one. All of that is another number for every enemy.
import type { SkillEffect } from "../../../contracts/src/index.ts";
import { STARTING_CREATURE_STAT_SETTINGS } from "../creature/class-and-stats";
import { comboShare } from "./combos";
import { adjustedDamage, type AdjustmentCause, type Stats } from "./damage";
import { effectSide, skillInForce } from "./moves";
import { STRENGTH_MEANINGS } from "./settings";
import { effectOn, fighterOf, otherSide, type Battle, type BattleRules, type EffectKind, type Fighter } from "./state";

/** One thing on the creature that changes its numbers for now, and by how much: 20 for 20% more, -10 for 10% less. */
export type NumberCause = Cause & { percent: number };
/** `combo` is the skill's own combo (battle.md 7.2), set off by an effect that is on the creature: which one, and who put it there. */
type Cause = AdjustmentCause | { kind: "combo"; has: EffectKind; byId: string; skillId: string | null };

export interface RealNumbers {
  /** The skill's effects with what they do right now. Percents, turns and mana stay as they are written. */
  effects: SkillEffect[];
  /** The same with nothing temporary counted: what this creature always does with the skill. */
  normal: SkillEffect[];
  /** Why the two differ, one entry for each thing. Empty when they are the same. */
  causes: NumberCause[];
}

const { plainStats, plainLuckyHitChance } = STARTING_CREATURE_STAT_SETTINGS;
const ORDINARY: Stats = { ...plainStats, luck: plainLuckyHitChance };
const STAND_IN = "stand-in";
/** The formula takes a random source and has no use for one. */
const NO_CHANCE = () => 0.5;

const isDamage = (effect: SkillEffect) =>
  effect.effect === "strike" || effect.effect === "sweep" || effect.effect === "flurry" || effect.effect === "damageOverTime";
const isHealth = (effect: SkillEffect) => effect.effect === "heal" || effect.effect === "recovery" || effect.effect === "shield";
const withStrength = (effect: SkillEffect, strength: number): SkillEffect => ({ ...effect, strength: STRENGTH_MEANINGS.points(strength) }) as SkillEffect;

/** What a creature with these stats does with a skill, with nothing on it. For a creature that is not in a battle. */
export const normalEffects = (stats: Stats, effects: readonly SkillEffect[], rules: Pick<BattleRules, "damage">): SkillEffect[] =>
  effects.map((effect) =>
    isDamage(effect) && "strength" in effect
      ? withStrength(effect, rules.damage({ attacker: stats, defender: ORDINARY, strength: effect.strength }, NO_CHANCE))
      : effect,
  );

/** What a creature in a battle does with one of its skills, or with the plain attack, at this moment. */
export function realNumbers(battle: Battle, creatureId: string, skillId: string, rules: BattleRules): RealNumbers {
  const attacker = fighterOf(battle, creatureId);
  const skill = skillInForce(attacker, skillId, rules);
  const target: Fighter = {
    id: STAND_IN,
    side: otherSide(battle, attacker.side),
    stats: ORDINARY,
    skills: [],
    health: ORDINARY.health,
    defeated: false,
    mana: 0,
    effects: [],
    cannotBeStunned: false,
    roundsUntilItCanHide: 0,
  };
  const met: Battle = { ...battle, fighters: [...battle.fighters, target] };
  const causes = new Map<string, NumberCause>();
  const found = (cause: Cause | undefined, share: number) => {
    if (cause && share !== 0) causes.set(cause.kind, { ...cause, percent: Math.round(share * 1000) / 10 });
  };

  const normal = normalEffects(attacker.stats, skill.effects, rules);
  const effects = skill.effects.map((effect, place) => {
    if (!("strength" in effect) || !(isDamage(effect) || isHealth(effect))) return effect;
    const aimedAtEnemies = skill.target === "oneEnemy" || skill.target === "allEnemies";
    const onItself = skill.target === "self" || (aimedAtEnemies && effectSide(effect) === "ally");
    const landsOnId = onItself ? attacker.id : STAND_IN;
    const combo = comboShare(met, { actorId: attacker.id, skill, effect, landsOnId, chosenId: STAND_IN });
    let strength = effect.strength * (1 + combo);
    if (isDamage(effect)) {
      const hit = { attacker, target, battle: met, skillId, strength: effect.strength, comboShare: combo };
      strength = adjustedDamage(hit, rules, NO_CHANCE).adjusted;
      for (const adjustment of rules.damageAdjustments) found(adjustment.cause?.(hit), adjustment(hit));
    }
    // The stand-in carries nothing, so a combo that is set off was set off by something on the creature itself.
    const setOffBy = skill.strongerIf && effectOn(attacker, skill.strongerIf.has);
    if (setOffBy) found({ kind: "combo", has: setOffBy.kind, byId: setOffBy.byId, skillId: setOffBy.skillId }, combo);
    const now = withStrength(effect, strength);
    return "strength" in now && "strength" in normal[place] && now.strength === normal[place].strength ? normal[place] : now;
  });
  const changed = effects.some((effect, place) => effect !== normal[place]);
  return { effects, normal, causes: changed ? [...causes.values()] : [] };
}
