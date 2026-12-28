// Each class's own effect, and the healing a Thalune gives its team (#269).
//
// What each class's effect is, and the three kinds that are allowed, are Jason's:
// docs/design/creatures.md section 3.4. Thalune's healing is in section 3.2 there.
// When these things happen in a turn is in docs/design/battle.md section 7.
//
// Everything here is a setting. The battle rules know nothing about any class: this file turns the
// settings into one damage adjustment and two small questions the rules ask (`BattleRules.atBattleStart`
// and `BattleRules.afterTurnThatHit`), and the rules do the rest the same way they do for a skill.
import { skillEffectSchema, type SkillEffect } from "../../../contracts/src/index.ts";
import { randomIndex } from "../random";
import type { DamageAdjustment } from "./damage";
import { newEffectFrom } from "./effects";
import { effectSide } from "./moves";
import {
  fighterOf,
  HARMFUL_EFFECTS,
  living,
  type BattleCreature,
  type BattleStartHook,
  type Fighter,
  type TurnThatHitHook,
} from "./state";

/** Kind 1: the creature deals more damage while something is true of the creature itself. */
export interface MoreDamageWhile {
  kind: "moreDamageWhile";
  /** The name of the effect for the screen, in lower case with dashes. */
  id: string;
  /** What must be true of the creature. Its Health below a share of its full Health is the only one so far. */
  condition: { is: "healthBelowShare"; share: number };
  /** How much more damage its hits do while that is true: 0.2 for 20% more. */
  moreDamageShare: number;
}

/** Kind 2: on a turn in which the creature hits an enemy, a chance to add one effect from the menu. */
export interface ChanceOnHit {
  kind: "chanceOnHit";
  id: string;
  /** The chance, above 0 and up to 1. It is rolled once in a turn, however many hits the turn had. */
  chance: number;
  /** The effect from the menu (battle.md 7.1), written the way a skill writes it. */
  effect: SkillEffect;
  /**
   * Who it lands on. `anEnemyItHit` is for a harmful effect: one of the enemies it hit this turn
   * that is still standing, picked at random. `mostHurtOnTeamWithSomethingToRemove` is for Cleanse:
   * the most hurt creature on its own team, itself included, that has a harmful effect on it.
   */
  landsOn: "anEnemyItHit" | "mostHurtOnTeamWithSomethingToRemove";
}

/** Kind 3: the creature starts each battle with one effect from the menu on itself. */
export interface AtBattleStart {
  kind: "atBattleStart";
  id: string;
  /** The effect from the menu (battle.md 7.1), written the way a skill writes it. */
  effect: SkillEffect;
  /** True when the effect's strength is a percent of the creature's own full Health, and not points. */
  percentOfHealth?: true;
}

/** One class's own effect. Only these three kinds are allowed (creatures.md 3.4). */
export type ClassEffectSetting = MoreDamageWhile | ChanceOnHit | AtBattleStart;

/** Each class's own effect, by the class's id in lower case. A class that is not listed has none. */
export type ClassEffectSettings = Readonly<Record<string, ClassEffectSetting>>;

/**
 * STAND-IN, for Jason to set. Jason's rule says Noctharn's poison is "small" and that over its 4 turns it is
 * worth a little under half of an ordinary attack (creatures.md 3.4). It gives no number. This is its strength over all its turns together, as on a skill
 * (`STRENGTH_MEANINGS`): 12 is 3 a turn, against an ordinary attack of 30.
 */
export const STAND_IN_SMALL_POISON_STRENGTH = 12;

/**
 * Jason's starting numbers (docs/design/creatures.md section 3.4), to be tuned after playing (#138).
 * A Wanderyn is not listed, so it has none.
 *
 * A strength here means what it means on a skill (`STRENGTH_MEANINGS`), except where `percentOfHealth` says
 * it is a percent of the creature's own full Health.
 */
export const STARTING_CLASS_EFFECTS: ClassEffectSettings = {
  // Flare Up: 20% more damage while below half of its Health.
  emberoth: {
    kind: "moreDamageWhile",
    id: "flare-up",
    condition: { is: "healthBelowShare", share: 0.5 },
    moreDamageShare: 0.2,
  },
  // Standing Stones: starts each battle with a Shield of 11% of its full Health, for 3 of its turns.
  gravorn: { kind: "atBattleStart", id: "standing-stones", effect: { effect: "shield", strength: 11, turns: 3 }, percentOfHealth: true },
  // Clear Water: when it hits, a 20% chance to Cleanse one creature on its team.
  thalune: {
    kind: "chanceOnHit",
    id: "clear-water",
    chance: 0.2,
    effect: { effect: "cleanse" },
    landsOn: "mostHurtOnTeamWithSomethingToRemove",
  },
  // Tailwind: starts each battle with 15% more Speed, for 3 of its turns.
  zephyrn: {
    kind: "atBattleStart",
    id: "tailwind",
    effect: { effect: "speed", direction: "up", strength: 15, turns: 3 },
  },
  // Venom Touch: when it hits, a 40% chance to add a small poison that lasts 4 turns.
  noctharn: {
    kind: "chanceOnHit",
    id: "venom-touch",
    chance: 0.4,
    effect: { effect: "damageOverTime", kind: "poison", strength: STAND_IN_SMALL_POISON_STRENGTH, turns: 4 },
    landsOn: "anEnemyItHit",
  },
  // Snagging Vines: when it hits, a 50% chance to slow the target by 20%, for 2 turns.
  briaroth: {
    kind: "chanceOnHit",
    id: "snagging-vines",
    chance: 0.5,
    effect: { effect: "speed", direction: "down", strength: 20, turns: 2 },
    landsOn: "anEnemyItHit",
  },
};

/** The name, for the screen, of the healing a Thalune gives its team. It is not one of the class effects. */
export const TEAM_HEALING_ID = "team-healing";

/**
 * STAND-IN, for Jason to confirm: the stat decision gives the share and no rounding. Health is kept in whole
 * numbers, so the healing is the share of the Health taken, rounded to the nearest whole number. A turn whose
 * share rounds to nothing heals nothing.
 */
export const STAND_IN_TEAM_HEALING_AMOUNT = (healthTaken: number, share: number): number =>
  Math.round(healthTaken * share);

const KEYS: Record<ClassEffectSetting["kind"], readonly string[]> = {
  moreDamageWhile: ["kind", "id", "condition", "moreDamageShare"],
  chanceOnHit: ["kind", "id", "chance", "effect", "landsOn"],
  atBattleStart: ["kind", "id", "effect", "percentOfHealth"],
};
const HITS: readonly SkillEffect["effect"][] = ["strike", "sweep", "flurry"];
const AT_ONCE: readonly SkillEffect["effect"][] = [...HITS, "heal", "cleanse"];

/**
 * Checks one class's own effect, and refuses anything outside the three kinds Jason allows
 * (creatures.md 3.4). Returns the setting when it is fine.
 */
export function checkClassEffect(classId: string, setting: unknown): ClassEffectSetting {
  const refuse = (why: string): never => {
    throw new Error(`The class effect of ${classId} is not allowed: ${why}`);
  };
  if (typeof setting !== "object" || setting === null) return refuse("it is not a setting.");
  const given = setting as Record<string, unknown>;
  const kind = given.kind as ClassEffectSetting["kind"];
  if (typeof kind !== "string" || !Object.hasOwn(KEYS, kind)) {
    return refuse(
      "it must be one of the three kinds: more damage while something is true of the creature, " +
        "a chance to add one effect when it hits, or starting each battle with one effect on itself.",
    );
  }
  const extra = Object.keys(given).filter((key) => !KEYS[kind].includes(key));
  if (extra.length > 0) return refuse(`it does more than its kind allows (${extra.join(", ")}).`);
  if (typeof given.id !== "string" || !/^[a-z0-9-]+$/.test(given.id)) {
    return refuse("it needs a name in lower case with dashes.");
  }
  const share = (value: unknown) => typeof value === "number" && value > 0 && value <= 1;

  if (kind === "moreDamageWhile") {
    const condition = given.condition as MoreDamageWhile["condition"] | null | undefined;
    if (typeof condition !== "object" || condition === null || condition.is !== "healthBelowShare") {
      return refuse("the only thing it may wait for is the creature's own Health being low.");
    }
    if (!share(condition.share)) return refuse("the Health share must be above 0 and no more than 1.");
    if (typeof given.moreDamageShare !== "number" || !Number.isFinite(given.moreDamageShare) || given.moreDamageShare <= 0) {
      return refuse("it must add damage.");
    }
    return setting as MoreDamageWhile;
  }

  const parsed = skillEffectSchema.safeParse(given.effect);
  if (!parsed.success) return refuse("its effect is not on the menu of skill effects.");
  const effect = parsed.data;
  if (HITS.includes(effect.effect)) return refuse("it may add an effect, never another hit.");

  if (kind === "atBattleStart") {
    if (AT_ONCE.includes(effect.effect) || effectSide(effect) !== "ally") {
      return refuse("a creature may only start a battle with a helpful effect that stays on it.");
    }
    return setting as AtBattleStart;
  }

  if (!share(given.chance)) return refuse("the chance must be above 0 and no more than 1.");
  if (given.landsOn === "anEnemyItHit") {
    if (effectSide(effect) !== "enemy") return refuse("only a harmful effect may land on an enemy.");
  } else if (given.landsOn === "mostHurtOnTeamWithSomethingToRemove") {
    if (effect.effect !== "cleanse") return refuse("only a Cleanse may go to the creature with something to remove.");
  } else {
    return refuse("it must say who the effect lands on.");
  }
  return setting as ChanceOnHit;
}

/** What the battle rules run for the class effects: one damage adjustment and the two questions. */
export interface ClassEffectRules {
  /** Kind 1. It goes in `BattleRules.damageAdjustments`. */
  damageAdjustment: DamageAdjustment;
  /** Kind 3. It goes in `BattleRules.atBattleStart`. */
  atBattleStart: BattleStartHook;
  /** Kind 2. It goes in `BattleRules.afterTurnThatHit`. */
  afterTurnThatHit: TurnThatHitHook;
}

/**
 * Turns the class effect settings into what the battle rules run. Every setting is checked first,
 * so a setting outside the three kinds is refused here and never reaches a battle.
 *
 * A creature has its class's effect when its `classId` is listed. A creature with no class, or a
 * class that is not listed (a Wanderyn), gets nothing and draws no random number.
 */
export function classEffectRules(settings: ClassEffectSettings): ClassEffectRules {
  for (const [classId, setting] of Object.entries(settings)) checkClassEffect(classId, setting);
  const settingOf = (creature: BattleCreature): ClassEffectSetting | undefined =>
    creature.classId !== undefined && Object.hasOwn(settings, creature.classId) ? settings[creature.classId] : undefined;

  return {
    damageAdjustment: ({ attacker }) => {
      const setting = settingOf(attacker);
      if (setting?.kind !== "moreDamageWhile") return 0;
      const isTrue = attacker.health < attacker.stats.health * setting.condition.share;
      return isTrue ? setting.moreDamageShare : 0;
    },

    atBattleStart: ({ creature, battle }, rules, random) => {
      const setting = settingOf(creature);
      if (setting?.kind !== "atBattleStart") return null;
      const effect = newEffectFrom(sizedFor(setting, creature), creature, creature, null, battle, rules, random);
      return effect && { effectId: setting.id, actions: [{ do: "addEffect", targetId: creature.id, effect }] };
    },

    afterTurnThatHit: ({ actor, battle, hits }, rules, random) => {
      const setting = settingOf(actor);
      if (setting?.kind !== "chanceOnHit") return null;
      // The same numbers are drawn whatever the chance is and however the roll falls, so the same
      // seed gives the same battle: one for the chance, and one more to pick the enemy.
      const roll = random();
      if (setting.landsOn === "mostHurtOnTeamWithSomethingToRemove") {
        const target = mostHurt(living(battle, actor.side).filter(hasSomethingToRemove));
        if (roll >= setting.chance || !target) return null;
        return { effectId: setting.id, actions: [{ do: "cleanse", targetId: target.id }] };
      }
      const standing = [...new Set(hits.map((hit) => hit.targetId))]
        .map((id) => fighterOf(battle, id))
        .filter((enemy) => !enemy.defeated);
      const pick = randomIndex(random, Math.max(1, standing.length));
      if (roll >= setting.chance || standing.length === 0) return null;
      const target = standing[pick];
      const effect = newEffectFrom(setting.effect, actor, target, null, battle, rules, random);
      return effect && { effectId: setting.id, actions: [{ do: "addEffect", targetId: target.id, effect }] };
    },
  };
}

/**
 * Thalune's healing (creatures.md 3.2). It goes in `BattleRules.afterTurnThatHit`, and it is not a
 * chance: after a turn in which a creature with a `teamHealingShare` took Health from an enemy with
 * its hits, the most hurt creature on its team, itself included, is healed by that share of the
 * Health taken. Only Health really taken counts: not what a shield absorbed, not damage beyond
 * what defeated the target, and never damage over time.
 */
export const teamHealing: TurnThatHitHook = ({ actor, battle, hits }) => {
  const share = actor.teamHealingShare ?? 0;
  const healthTaken = hits.reduce((total, hit) => total + hit.healthLost, 0);
  const amount = share > 0 ? STAND_IN_TEAM_HEALING_AMOUNT(healthTaken, share) : 0;
  const target = mostHurt(living(battle, actor.side));
  if (!(amount > 0) || !target || target.health >= target.stats.health) return null;
  return { effectId: TEAM_HEALING_ID, actions: [{ do: "heal", targetId: target.id, amount }] };
};

/** The effect as it is for this creature: a percent of its full Health becomes points. */
function sizedFor({ effect, percentOfHealth }: AtBattleStart, creature: Fighter): SkillEffect {
  if (!percentOfHealth || !("strength" in effect)) return effect;
  return { ...effect, strength: (effect.strength * creature.stats.health) / 100 };
}

const hasSomethingToRemove = (fighter: Fighter): boolean =>
  fighter.effects.some((effect) => HARMFUL_EFFECTS.includes(effect.kind));

/**
 * The most hurt of these creatures: the one with the smallest share of its Health left
 * (creatures.md 3.2). When two are equally hurt, the one listed first in the battle.
 */
function mostHurt(fighters: readonly Fighter[]): Fighter | undefined {
  let most: Fighter | undefined;
  for (const fighter of fighters) {
    if (!most || fighter.health / fighter.stats.health < most.health / most.stats.health) most = fighter;
  }
  return most;
}
