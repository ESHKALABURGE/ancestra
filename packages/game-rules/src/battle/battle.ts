// The core battle rules: two teams of one to three, turns in Speed order, a chosen move and
// target on each turn, damage, the skill effects, and how a battle ends.
// The rules are in docs/design/battle.md. Section numbers below point there.
//
// Built here and in the files beside this one: all fourteen skill effects on the menu (7.1) with
// their rules (7.3), EX versions, mana, Rest and the plain attack (7.2), lucky hits, damage
// adjustments (7.8), class strengths and weaknesses (#268), sudden death (7.4), and each class's own
// effect with Thalune's healing (#269, 7.9).
//   state.ts     the shapes: a creature in a battle, a move, an event
//   settings.ts  every number that might change
//   damage.ts    how a hit becomes damage
//   effects.ts   the effects that sit on a creature, and `applyEffect`
//   combos.ts    a skill that is stronger when something is already true
//   moves.ts     which moves are legal: mana, the plain attack, Provoke and Invisible
//   turns.ts     the start and the end of a turn, the end of a round, and sudden death
//   class-circle.ts  which class is strong against which
//   class-effects.ts  each class's own effect and Thalune's healing, as settings
//   region-modifier.ts  a region's modifier, added to a wild fight's rules by `rulesForWildFight`
//   wild-picker.ts  how a wild creature chooses its move: it weighs what each one would do
//   wild-mind.ts    what it notices at each sharpness, and what each of the four styles cares about
//   skipped-turn.ts  a turn with no skill: Rest, and one whose player ran out of time in a live match
//
// Running away is not a battle rule: the map ends the fight (convex/fights.ts), and running-away.ts here only
// says whether a player can pay for it.
import type { SkillEffect } from "../../../contracts/src/index.ts";
import type { Random } from "../random";
import { classCircleAdjustment, STARTING_CLASS_CIRCLE_SETTINGS } from "./class-circle";
import { classEffectRules, STARTING_CLASS_EFFECTS, teamHealing } from "./class-effects";
import { comboShare } from "./combos";
import { hitDamage, DAMAGE_FORMULA } from "./damage";
import { cleanse, EFFECT_DAMAGE_ADJUSTMENTS, harm, landEffect, newEffectFrom, restore } from "./effects";
import { costOf, isEx, legalMoves, skillInForce, effectSide, type BattleSkill } from "./moves";
import { takeRest } from "./skipped-turn";
import { STRENGTH_MEANINGS, STARTING_BATTLE_SETTINGS } from "./settings";
import {
  fighterOf,
  LARGEST_TEAM,
  living,
  otherSide,
  PLAIN_ATTACK_ID,
  REST_ID,
  sideThatIsOut,
  SMALLEST_TEAM,
  workingCopy,
  type Battle,
  type BattleCreature,
  type BattleEvent,
  type BattleRules,
  type Move,
  type MoveResult,
  type WorkingBattle,
  type WorkingFighter,
} from "./state";
import { afterMove, endOfTurn, gainMana, moveOn, startOfBattle } from "./turns";
import { startTurnOrder, STARTING_TURN_ORDER_SETTINGS, upcomingTurnsInRounds, type UpcomingTurn } from "./turn-order";

// Everything another file needs from the battle rules can be imported from this one.
export * from "./state";
export * from "./settings";
export * from "./damage";
export { costOf, legalMoves, legalTargets, plainAttack, rarityOf, type BattleSkill, type Rarity } from "./moves";
export {
  applyEffect,
  EFFECT_DAMAGE_ADJUSTMENTS,
  empowerAdjustment,
  exposeAdjustment,
  newEffectFrom,
  type NewEffect,
} from "./effects";
export { suddenDeathShare } from "./turns";
export * from "./class-effects";
export { normalEffects, realNumbers, type NumberCause, type RealNumbers } from "./real-numbers";

/** Each class's own effect (#269), turned from its settings into what the battle rules run. */
const CLASS_EFFECTS = classEffectRules(STARTING_CLASS_EFFECTS);

/**
 * The rules a battle starts from: the starting settings, the damage formula, and the
 * damage adjustments built so far. A later card adds its own adjustment to the end of the list.
 */
export const STARTING_BATTLE_RULES: BattleRules = {
  turnOrder: STARTING_TURN_ORDER_SETTINGS,
  damage: DAMAGE_FORMULA,
  damageAdjustments: [
    ...EFFECT_DAMAGE_ADJUSTMENTS,
    classCircleAdjustment(STARTING_CLASS_CIRCLE_SETTINGS),
    CLASS_EFFECTS.damageAdjustment,
  ],
  settings: STARTING_BATTLE_SETTINGS,
  atBattleStart: [CLASS_EFFECTS.atBattleStart],
  afterTurnThatHit: [teamHealing, CLASS_EFFECTS.afterTurnThatHit],
};

/**
 * Starts a battle and works out who moves first. Every creature holds the same mana, and the only things on any
 * creature are what the rules in `atBattleStart` put there. Use `startBattleWithEvents` to also be
 * told what those were.
 */
export function startBattle(creatures: readonly BattleCreature[], rules: BattleRules, random: Random): Battle {
  return startBattleWithEvents(creatures, rules, random).battle;
}

/** Starts a battle, and tells everything a player could see happen before the first move. */
export function startBattleWithEvents(
  creatures: readonly BattleCreature[],
  rules: BattleRules,
  random: Random,
): MoveResult {
  const sides = [...new Set(creatures.map((creature) => creature.side))];
  if (sides.length !== 2) throw new Error("A battle needs exactly two sides.");
  for (const side of sides) {
    const size = creatures.filter((creature) => creature.side === side).length;
    if (size < SMALLEST_TEAM || size > LARGEST_TEAM) {
      throw new Error(`A team has from ${SMALLEST_TEAM} to ${LARGEST_TEAM} creatures.`);
    }
  }
  for (const creature of creatures) {
    if (creature.skills.length === 0) throw new Error(`Creature ${creature.id} has no skills.`);
    if (!(creature.stats.health > 0)) throw new Error(`Creature ${creature.id} needs Health above zero.`);
    if (!(creature.stats.luck >= 0 && creature.stats.luck <= 1)) {
      throw new Error(`Creature ${creature.id} needs a Luck from 0 to 1.`);
    }
    const healingShare = creature.teamHealingShare ?? 0;
    if (!(healingShare >= 0 && healingShare <= 1)) {
      throw new Error(`Creature ${creature.id} needs a team healing share from 0 to 1.`);
    }
    const skillIds = creature.skills.map((skill) => skill.id);
    if (skillIds.includes(PLAIN_ATTACK_ID)) {
      throw new Error(`Creature ${creature.id} has a skill with the id of the plain attack.`);
    }
    if (skillIds.includes(REST_ID)) throw new Error(`Creature ${creature.id} has a skill with the id of Rest.`);
    if (creature.manaGain !== undefined && !(Number.isInteger(creature.manaGain) && creature.manaGain >= 0)) {
      throw new Error(`Creature ${creature.id} needs a mana gain that is a whole number of 0 or more.`);
    }
    for (const exId of creature.exSkillIds ?? []) {
      if (!skillIds.includes(exId)) throw new Error(`Creature ${creature.id} does not have the EX skill ${exId}.`);
    }
  }
  const working: WorkingBattle = {
    fighters: creatures.map((creature) => ({
      ...creature,
      health: creature.stats.health,
      defeated: false,
      mana: rules.settings.mana.start,
      effects: [],
      cannotBeStunned: false,
      roundsUntilItCanHide: 0,
    })),
    sides: [sides[0], sides[1]],
    turnOrder: startTurnOrder(
      creatures.map((creature) => ({ id: creature.id, speed: creature.stats.speed })),
      random,
    ),
    actorId: null,
    movesPlayed: 0,
    turnsStarted: 0,
    round: 1,
    winner: null,
  };
  // What creatures do by themselves as the battle starts comes first, so it is there on the first turn.
  const events: BattleEvent[] = [];
  startOfBattle(working, rules, random, events);
  // The first turn then starts like any other. Sudden death is far off, so with the starting
  // settings nothing more happens here that a player could see.
  moveOn(working, rules, events);
  return { battle: working, events };
}

/**
 * Plays the move of the creature whose turn it is, then moves the battle on to the next creature
 * that can choose a move, or ends it. The events tell everything that happened on the way,
 * including the start of the turns that follow and any turn that passed by itself.
 *
 * The move is one that `legalMoves` lists, or Rest (`REST_ID`), and any other is refused. The battle passed in is not changed.
 */
export function playMove(battle: Battle, move: Move, rules: BattleRules, random: Random): MoveResult {
  if (battle.winner !== null || battle.actorId === null) throw new Error("The battle is over.");
  if (move.skillId === REST_ID) {
    if (move.targetId !== undefined) throw new Error("Rest does not take a chosen target.");
    return takeRest(battle, rules);
  }
  const actor = fighterOf(battle, battle.actorId);
  const skill = skillInForce(actor, move.skillId, rules);
  const legal = legalMoves(battle, rules).find((candidate) => candidate.skillId === skill.id);
  if (legal === undefined) throw new Error(`Creature ${actor.id} does not have enough mana for the skill ${skill.id}.`);
  if (legal.targets === null && move.targetId !== undefined) {
    throw new Error(`The skill ${skill.id} does not take a chosen target.`);
  }
  if (legal.targets !== null && (move.targetId === undefined || !legal.targets.includes(move.targetId))) {
    throw new Error(`The skill ${skill.id} needs a legal target.`);
  }
  const working = workingCopy(battle);
  const events = carryOut(battle, working, move, rules, random);
  endOfTurn(working, actor.id, { realTurn: true });
  working.movesPlayed += 1;
  moveOn(working, rules, events);
  return { battle: working, events };
}

/**
 * What one of the skills of the creature whose turn it is would do, and nothing after that: its turn has not ended
 * and nobody else's has started. The wild creatures weigh their moves with it (`wild-picker.ts`), so what they expect
 * comes from the same functions as what really happens. It does not check that the move is legal.
 */
export function tryMove(battle: Battle, move: Move, rules: BattleRules, random: Random): MoveResult {
  const working = workingCopy(battle);
  return { battle: working, events: carryOut(battle, working, move, rules, random) };
}

/** Pays for a skill and runs everything it does, on `working`. `before` is the same battle as it was before the skill. */
function carryOut(before: Battle, working: WorkingBattle, move: Move, rules: BattleRules, random: Random): BattleEvent[] {
  const actor = fighterOf(working, working.actorId!);
  const skill = skillInForce(actor, move.skillId, rules);
  // The skill is paid for before it does anything, so a skill that gives its user mana fills the room it made.
  const own = actor.skills.find((candidate) => candidate.id === skill.id);
  if (own) actor.mana -= costOf(own, rules.settings);

  const chosenId = move.targetId ?? null;
  const events: BattleEvent[] = [
    { type: "skillUsed", byId: actor.id, skillId: skill.id, ex: isEx(actor, skill.id), targetId: chosenId },
  ];
  for (const effect of skill.effects) {
    // Once a side has nobody left, the rest of the skill does not run.
    if (sideThatIsOut(working) !== undefined) break;
    const targetIds = targetsOfEffect(working, actor, skill, effect, chosenId);
    if (targetIds === null) {
      events.push({
        type: "effectDidNothing",
        byId: actor.id,
        skillId: skill.id,
        targetId: null,
        effect: nameOf(effect),
        reason: "noEnemyChosen",
      });
      continue;
    }
    for (const targetId of targetIds) {
      // A combo is judged on the battle as it was before this skill, for each creature the effect lands on.
      const share = comboShare(before, { actorId: actor.id, skill, effect, landsOnId: targetId, chosenId });
      runEffect(working, actor, skill, effect, share, targetId, rules, random, events);
    }
  }
  // The creature's built-in effects are asked once, and only if this move hit an enemy (#269).
  afterMove(working, actor.id, skill.id, [...events], rules, random, events);
  return events;
}

/**
 * The creature moving now, followed by the turns after it if nothing else changes.
 * This is what the battle screen shows as the upcoming order (battle.md 1.5).
 * A stunned creature still appears: its lost turn is a turn.
 */
export function turnQueue(battle: Battle, rules: BattleRules, count: number): string[] {
  if (battle.actorId === null || count <= 0) return [];
  return turnQueueInRounds(battle, rules, count).map((turn) => turn.id);
}

/** The same turns, each with the round it is in, so the screen can show where the next round starts. */
export function turnQueueInRounds(battle: Battle, rules: BattleRules, count: number): UpcomingTurn[] {
  if (battle.actorId === null || count <= 0) return [];
  return [
    { id: battle.actorId, round: battle.round },
    ...upcomingTurnsInRounds(battle.turnOrder, rules.turnOrder, count - 1),
  ];
}

/**
 * The creatures one effect of a skill lands on. A skill has one target, and its effects follow it.
 * When a skill aimed at enemies carries an effect meant for an ally (a Strike with a Heal, say),
 * that effect lands on the creature using the skill. When a skill aimed at allies carries an
 * effect meant for an enemy, no enemy was chosen, and this returns nothing.
 *
 * Invisible on the whole team hides everyone but the creature using the skill (7.3, Invisible rule 5).
 * Mana for the whole team goes to everyone but the creature using it too: it moves its own mana to its teammates.
 */
function targetsOfEffect(
  working: WorkingBattle,
  actor: WorkingFighter,
  skill: BattleSkill,
  effect: SkillEffect,
  chosenId: string | null,
): string[] | null {
  const aimedAtEnemies = skill.target === "oneEnemy" || skill.target === "allEnemies";
  if (effectSide(effect) === "ally" && aimedAtEnemies) return [actor.id];
  if (effectSide(effect) === "enemy" && !aimedAtEnemies) return null;
  if (skill.target === "self") return [actor.id];
  if (chosenId !== null) return [chosenId];
  const side = skill.target === "allEnemies" ? otherSide(working, actor.side) : actor.side;
  const everyone = living(working, side).map((fighter) => fighter.id);
  if (effect.effect !== "invisible" && effect.effect !== "mana") return everyone;
  const friends = everyone.filter((id) => id !== actor.id);
  // On its own it is the last creature that can be targeted, so the rules say that it cannot hide.
  // On its own it gets its mana skill's mana itself, which is always less than the skill cost.
  return friends.length > 0 ? friends : everyone;
}

/** An effect's name on the menu (7.1), or burn or poison when the skill says which. */
const nameOf = (effect: SkillEffect) => (effect.effect === "damageOverTime" && effect.kind) || effect.effect;

/** Runs one effect of a skill on one target. `comboShare` is how much stronger the skill's combo makes it. */
function runEffect(
  working: WorkingBattle,
  actor: WorkingFighter,
  skill: BattleSkill,
  effect: SkillEffect,
  comboShare: number,
  targetId: string,
  rules: BattleRules,
  random: Random,
  events: BattleEvent[],
): void {
  const target = fighterOf(working, targetId);
  const from = { byId: actor.id, skillId: skill.id };
  const nothing = (reason: "targetDefeated" | "fullHealth" | "fullMana" | "nothingToRemove") =>
    events.push({ type: "effectDidNothing", ...from, targetId, effect: nameOf(effect), reason });
  if (target.defeated) {
    nothing("targetDefeated");
    return;
  }
  switch (effect.effect) {
    case "strike":
    case "sweep":
    case "flurry": {
      // Strike and Sweep hit each target once. Flurry hits it several times in a row, and shares its strength
      // equally between the hits (creatures.md 6.4).
      const hits = effect.effect === "flurry" ? effect.hits : 1;
      const strength = effect.strength / hits;
      for (let hit = 0; hit < hits && !target.defeated; hit += 1) {
        const { amount, lucky } = hitDamage(
          { attacker: actor, target, battle: working, skillId: skill.id, strength, comboShare },
          rules,
          random,
        );
        harm(working, target, amount, { shieldsAbsorb: true }, rules, events, (result) => ({
          type: "damage",
          ...from,
          targetId,
          amount,
          lucky,
          ...result,
        }));
      }
      return;
    }
    case "heal": {
      const amount = restore(target, STRENGTH_MEANINGS.points(effect.strength * (1 + comboShare)));
      if (amount === 0) nothing("fullHealth");
      else events.push({ type: "heal", ...from, targetId, amount, healthLeft: target.health });
      return;
    }
    case "mana": {
      const amount = gainMana(target, effect.strength, rules);
      if (amount === 0) nothing("fullMana");
      else events.push({ type: "manaGained", ...from, targetId, amount, manaLeft: target.mana });
      return;
    }
    case "cleanse": {
      if (cleanse(working, targetId, from, rules, events) === 0) nothing("nothingToRemove");
      return;
    }
    default: {
      // The only lingering effects a combo covers are Shield and Recovery, whose strength is points of Health.
      const stronger = comboShare > 0 && "strength" in effect ? { ...effect, strength: effect.strength * (1 + comboShare) } : effect;
      const lingering = newEffectFrom(stronger, actor, target, skill.id, working, rules, random);
      if (lingering) landEffect(working, targetId, lingering, rules, events);
    }
  }
}
