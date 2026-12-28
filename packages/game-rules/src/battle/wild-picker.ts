// How a wild creature chooses its move and target (card #100).
// The rules are in docs/design/battle.md section 2 (D-62). Section numbers below point there.
//
// The server plays every wild creature. A player never has a move chosen for them (D-16), so this
// is never used for a player's creature. Wild creatures never run away (4.1), so the answer is
// always a move.
//
// The picker reads only what a player could see on the battle screen: which creatures are
// standing, the Health they have left, the effects on them, the upcoming turn order (1.5) and what
// has happened so far. Beyond that it reads only the skills of the wild creature it is choosing for.
// It never reads an enemy's skills, waits or stats.
//
// A new player's first day (2.5) asks nothing more of the picker. There is no special first-day
// rule and nothing is saved per player: a starting map is gentler only through its encounter
// table, which sets how many wild creatures come and the sharpness passed in here.
import type { SkillEffect } from "../../../contracts/src/index.ts";
import { randomIndex, type Random } from "../random";
import { EFFECT_GROUPS, type EffectGroup, type EffectName } from "../skills";
import { comboShare } from "./combos";
import { effectSide, legalMoves, legalTargets, skillInForce, type BattleSkill } from "./moves";
import {
  effectOn,
  fighterOf,
  living,
  PLAIN_ATTACK_ID,
  type Battle,
  type BattleEvent,
  type BattleRules,
  type Fighter,
  type Move,
} from "./state";
import { upcomingTurns } from "./turn-order";

/**
 * The launch styles (2.3). A style says what a wild creature's smart choice is. This is the list's
 * one home: encounter/wild-group.ts reads it from here for the styles an encounter table may name.
 * STAND-IN: the list moves to the shared shapes together with the encounter table.
 */
export const WILD_STYLES = ["hunter", "guardian", "disruptor", "erratic"] as const;
export type WildStyle = (typeof WILD_STYLES)[number];

/** How one wild creature behaves. Both come from its encounter table or boss entry (2.1, 2.3). */
export interface WildBehaviour {
  style: WildStyle;
  /** From 0 to 1: the chance that the creature makes its smart choice on a turn instead of a random one (2.1). */
  sharpness: number;
}

/**
 * Where section 2.3 gives a rule in words and no way to work it out, the way is a setting here.
 * Every one is a STAND-IN: the design does not give it.
 */
export interface WildPickerSettings {
  /**
   * STAND-IN. Guardian: an ally is "hurt" when its Health is below this share of its full Health.
   * 1 means any Health lost at all counts.
   */
  hurtBelowHealthShare: number;
  /**
   * STAND-IN. Guardian: when more than one of its ready skills would help the ally, the skill
   * with the effect listed first here is used. Any Survival effect (7.5) not listed comes last.
   */
  guardianReachesFor: readonly EffectName[];
  /**
   * STAND-IN. Disruptor: when more than one of its ready skills would slow or stop the enemy, the
   * skill with the effect listed first here is used. Any Tempo or Control effect (7.5) not listed comes last.
   */
  disruptorReachesFor: readonly EffectName[];
  /**
   * STAND-IN. How much an attack is worth when a creature compares its ready attacks: the highest wins. It is
   * given the skill's effects in force. An effect that does not hit an enemy is worth nothing, so for now a
   * burn or a poison is not counted.
   */
  attackPower: (effects: readonly SkillEffect[]) => number;
}

/** Starting settings. Every one is a STAND-IN, to be tuned after playing. */
export const STARTING_WILD_PICKER_SETTINGS: WildPickerSettings = {
  hurtBelowHealthShare: 1,
  // Heal first, because it gives Health back at once. Then Shield, then Recovery.
  guardianReachesFor: ["heal", "shield", "recovery"],
  // Stun first, because it costs the enemy a whole turn. Then Speed down.
  disruptorReachesFor: ["stun", "speed"],
  // The strengths of its hits (7.1) added up. A Flurry's strength is already its total: it shares it between
  // its hits (creatures.md 6.4).
  // It reads the skill only, never the enemy's stats, which a player could not see.
  attackPower: (effects) =>
    effects.reduce((total, effect) => {
      const hits = effect.effect === "strike" || effect.effect === "sweep" || effect.effect === "flurry";
      return hits ? total + effect.strength : total;
    }, 0),
};

/** What the picker may be given beyond the battle itself. */
export interface WildPickerExtras {
  /**
   * Everything that has happened in the battle so far, oldest first: the events from every
   * `playMove`. Only the Guardian reads it, to find the enemy that last hit one of its allies (2.3).
   * Without it a Guardian with nobody to help makes the Hunter choice.
   */
  eventsSoFar?: readonly BattleEvent[];
  /** Left out, the starting settings are used. */
  settings?: WildPickerSettings;
}

/**
 * Chooses the move of the wild creature whose turn it is (2.2):
 *   1. Lists the skills it can use right now, and the legal targets of each.
 *   2. Rolls against sharpness.
 *   3. If the roll fails, picks one of those skills at random and one of its targets at random.
 *   4. If the roll passes, makes the smart choice for the creature's style (2.3).
 *
 * The move is always one `playMove` accepts. The battle passed in is not changed. Everything
 * random comes from `random`, so the same battle, settings and seed always give the same move.
 */
export function pickWildMove(
  battle: Battle,
  rules: BattleRules,
  wild: WildBehaviour,
  random: Random,
  extras: WildPickerExtras = {},
): Move {
  if (battle.winner !== null || battle.actorId === null) throw new Error("The battle is over.");
  if (!WILD_STYLES.includes(wild.style)) throw new Error(`There is no wild style called ${String(wild.style)}.`);
  if (!(wild.sharpness >= 0 && wild.sharpness <= 1)) throw new Error("Sharpness is a number from 0 to 1.");
  const actor = fighterOf(battle, battle.actorId);
  const seen: Seen = {
    battle,
    rules,
    actor,
    // Step 1. The plain attack is always among them, so there is always something to choose.
    options: legalMoves(battle, rules)
      .filter((move) => move.targets === null || move.targets.length > 0)
      .map((move) => ({ skill: skillInForce(actor, move.skillId, rules), targets: move.targets })),
    // Every skill that chooses one enemy may choose from the same enemies, the plain attack included.
    choosable: legalTargets(battle, PLAIN_ATTACK_ID) ?? [],
    eventsSoFar: extras.eventsSoFar ?? [],
    settings: extras.settings ?? STARTING_WILD_PICKER_SETTINGS,
  };

  // Step 2. One number is always drawn for the roll, whatever the style or the sharpness, so the
  // same seed spends its numbers the same way. At 0 the roll never passes; at 1 it always does (2.1).
  const rollPassed = random() < wild.sharpness;
  // Erratic has no smart choice: it is always random, whatever the sharpness (2.3).
  if (!rollPassed || wild.style === "erratic") return randomChoice(seen, random);
  // A smart choice that is not possible this turn falls back to the Hunter choice (2.3).
  const smart = wild.style === "guardian" ? guardianChoice(seen) : wild.style === "disruptor" ? disruptorChoice(seen) : null;
  return smart ?? hunterChoice(seen);
}

/** One skill the creature can use right now, as it runs in this battle (EX included), with its legal targets. */
interface Option {
  skill: BattleSkill;
  /** Nothing when the skill takes no chosen target. */
  targets: string[] | null;
}

/** What the creature choosing has in front of it. */
interface Seen {
  battle: Battle;
  rules: BattleRules;
  actor: Fighter;
  options: Option[];
  /** The enemies it may choose as a single target right now, after Provoke and Invisible (7.3). */
  choosable: string[];
  eventsSoFar: readonly BattleEvent[];
  settings: WildPickerSettings;
}

/** The random choice (2.2, step 3): one of its skills at random, then one of that skill's legal targets at random. */
function randomChoice({ options }: Seen, random: Random): Move {
  const option = options[randomIndex(random, options.length)];
  if (option.targets === null) return { skillId: option.skill.id };
  return { skillId: option.skill.id, targetId: option.targets[randomIndex(random, option.targets.length)] };
}

/**
 * Hunter (2.3): attacks the enemy with the least Health left.
 * It is always possible, because the plain attack is always ready and always has a target.
 */
function hunterChoice(seen: Seen): Move {
  const enemies = seen.choosable.map((id) => fighterOf(seen.battle, id));
  return attackOn(seen, lowest(enemies, (enemy) => enemy.health).id)!;
}

/**
 * Guardian (2.3): if an ally is hurt and it has a skill that helps an ally, uses it on the ally who
 * needs it most. Otherwise attacks the enemy that last hit one of its allies.
 *
 * "A skill that helps an ally" is a ready skill aimed at its own side that has a Survival effect (7.5).
 * "An ally" is any creature standing on its side, itself included, as for a skill that targets one ally.
 * Returns nothing when neither half is possible.
 */
function guardianChoice(seen: Seen): Move | null {
  const { battle, actor, settings } = seen;
  const helps = (effect: SkillEffect) => EFFECT_GROUPS[effect.effect] === "survival";
  const helping = seen.options.filter(
    (option) => option.skill.target !== "oneEnemy" && option.skill.target !== "allEnemies" && option.skill.effects.some(helps),
  );
  const reaches = (option: Option, allyId: string) =>
    option.skill.target === "allAllies" ||
    (option.skill.target === "oneAlly" && (option.targets ?? []).includes(allyId)) ||
    (option.skill.target === "self" && allyId === actor.id);
  const canBeHelped = living(battle, actor.side).filter(
    (ally) =>
      ally.health < ally.stats.health * settings.hurtBelowHealthShare && helping.some((option) => reaches(option, ally.id)),
  );
  if (canBeHelped.length > 0) {
    // STAND-IN: the ally who "needs it most" is the one with the smallest share of its full Health left.
    const neediest = lowest(canBeHelped, (ally) => ally.health / ally.stats.health);
    const option = firstReachedFor(
      helping.filter((candidate) => reaches(candidate, neediest.id)),
      helps,
      settings.guardianReachesFor,
    );
    return moveWith(option, neediest.id);
  }

  const lastHitterId = lastEnemyToHit(seen);
  if (lastHitterId === null || !seen.choosable.includes(lastHitterId)) return null;
  return attackOn(seen, lastHitterId);
}

/**
 * The enemy that most recently hit a creature on the chooser's side, if the events given show one.
 * A hit is a Strike, a Sweep or one hit of a Flurry. Damage over time is not a hit.
 */
function lastEnemyToHit({ battle, actor, eventsSoFar }: Seen): string | null {
  const sideOf = (id: string) => battle.fighters.find((fighter) => fighter.id === id)?.side;
  for (let index = eventsSoFar.length - 1; index >= 0; index -= 1) {
    const event = eventsSoFar[index];
    if (event.type !== "damage" || sideOf(event.targetId) !== actor.side) continue;
    const hitterSide = sideOf(event.byId);
    if (hitterSide !== undefined && hitterSide !== actor.side) return event.byId;
  }
  return null;
}

/** The groups a Disruptor looks for (7.5). */
const DISRUPTING_GROUPS: readonly EffectGroup[] = ["tempo", "control"];

/**
 * Disruptor (2.3): goes after the enemy whose turn is coming soonest, using a skill that slows it
 * or knocks its bar back if it has one. Without such a skill it attacks that enemy.
 *
 * "A skill that slows it or knocks its bar back" is a ready skill with a Tempo or Control effect (7.5)
 * that lands on an enemy: Speed down or Stun. No version 1 effect moves a bar directly (7.3).
 */
function disruptorChoice(seen: Seen): Move | null {
  const { battle, rules, settings } = seen;
  // Every living creature takes a turn in each cycle and no more than two (1.2), so two cycles
  // of the order the screen shows (1.5) always include every enemy.
  const turnsToLookAt = 4 * battle.fighters.filter((fighter) => !fighter.defeated).length;
  const soonestId = upcomingTurns(battle.turnOrder, rules.turnOrder, turnsToLookAt).find((id) => seen.choosable.includes(id));
  if (soonestId === undefined) return null;
  const soonest = fighterOf(battle, soonestId);
  // A Stun does nothing to a creature that is stunned, or that has not taken a real turn since its
  // last Stun (7.3). Both sides saw that Stun land, so this is nothing a player could not know.
  const cannotBeStunned = soonest.cannotBeStunned || effectOn(soonest, "stun") !== undefined;
  const disrupts = (effect: SkillEffect) =>
    DISRUPTING_GROUPS.includes(EFFECT_GROUPS[effect.effect]) &&
    effectSide(effect) === "enemy" &&
    !(effect.effect === "stun" && cannotBeStunned);
  const disrupting = seen.options.filter((option) => reachesEnemy(option, soonestId) && option.skill.effects.some(disrupts));
  if (disrupting.length === 0) return attackOn(seen, soonestId);
  return moveWith(firstReachedFor(disrupting, disrupts, settings.disruptorReachesFor), soonestId);
}

/** True when the skill would land on this enemy: it hits every enemy, or it may choose this one. */
function reachesEnemy(option: Option, enemyId: string): boolean {
  return option.skill.target === "allEnemies" || (option.skill.target === "oneEnemy" && (option.targets ?? []).includes(enemyId));
}

/**
 * The creature's strongest ready attack that would land on this enemy. When two are worth the
 * same, the one listed first on the creature is used, and the plain attack comes last.
 * Returns nothing when no attack can reach the enemy.
 */
function attackOn(seen: Seen, enemyId: string): Move | null {
  const attacks = seen.options
    .filter((option) => reachesEnemy(option, enemyId))
    .map(({ skill, targets }) => {
      // A combo that would work on this enemy counts. Both creatures' effects are on the screen for everyone.
      const onEnemy = { actorId: seen.actor.id, skill, landsOnId: enemyId, chosenId: enemyId };
      const share = Math.max(...skill.effects.map((effect) => (EFFECT_GROUPS[effect.effect] === "damage" ? comboShare(seen.battle, { ...onEnemy, effect }) : 0)));
      return { option: { skill, targets }, power: seen.settings.attackPower(skill.effects) * (1 + share) };
    })
    .filter((attack) => attack.power > 0);
  if (attacks.length === 0) return null;
  return moveWith(lowest(attacks, (attack) => -attack.power).option, enemyId);
}

/**
 * Of the skills that fit, the one with the effect that comes first in the list.
 * When two tie, the one listed first on the creature.
 */
function firstReachedFor(
  options: readonly Option[],
  fits: (effect: SkillEffect) => boolean,
  order: readonly EffectName[],
): Option {
  const place = (option: Option) =>
    Math.min(
      ...option.skill.effects.filter(fits).map((effect) => {
        const index = order.indexOf(effect.effect);
        return index === -1 ? order.length : index;
      }),
    );
  return lowest(options, place);
}

/** The move that uses this skill on this creature. A skill that takes no chosen target is used as it is. */
function moveWith(option: Option, targetId: string): Move {
  return option.targets === null ? { skillId: option.skill.id } : { skillId: option.skill.id, targetId };
}

/** The item with the lowest score. When two tie, the one that comes first, so the answer never depends on luck. */
function lowest<T>(items: readonly T[], score: (item: T) => number): T {
  return items.reduce((best, item) => (score(item) < score(best) ? item : best));
}
