// What happens at the start and at the end of a creature's turn, and how the battle moves on from
// one turn to the next. The rules are in docs/design/battle.md sections 7.3 and 7.4.
//
// The start of a turn, in order:
//   1. Sudden death damage, once the battle has gone on long enough (7.4).
//   2. Damage over time. A burn and a poison each hurt it, in the order they landed.
//   3. Recovery. A creature defeated by step 1 or 2 is out before this, so it is not healed.
//   4. It gains its mana for the turn (7.2). A creature about to lose the turn to Stun gains it too.
//   5. If the creature is stunned it loses this turn, and the Stun is over.
//   6. Otherwise it chooses its move.
// After a real move that hit an enemy, and before the turn ends, the creature's built-in effects
// are asked what they do (`afterMove`). They are asked at no other time, apart from the start of a battle.
// The end of every turn, including a lost one: the creature's effect timers count down. They count at the end, so that an effect that lasts two turns is there for two whole turns.
import type { Random } from "../random";
import { countDownEffects, harm, restore, runBuiltIn } from "./effects";
import type { BattleSettings } from "./settings";
import {
  DAMAGE_OVER_TIME_KINDS,
  effectOn,
  fighterOf,
  otherSide,
  sideThatIsOut,
  workingCopy,
  type BattleEvent,
  type BattleRules,
  type TurnThatHit,
  type WorkingBattle,
  type WorkingFighter,
} from "./state";
import { takeNextTurn } from "./turn-order";

/**
 * The share of its full Health a creature loses to sudden death at the start of a turn (7.4).
 * `turnsStarted` counts every turn in the battle so far, this one included. Zero until sudden death starts.
 */
export function suddenDeathShare(turnsStarted: number, settings: BattleSettings["suddenDeath"]): number {
  const turnsIn = turnsStarted - settings.startsAfterTurns;
  if (turnsIn < 1) return 0;
  return settings.firstDamageShare + settings.growthShare * (turnsIn - 1);
}

/**
 * The start of a battle, before anybody's first turn: each creature in turn is asked what it does
 * by itself (`BattleRules.atBattleStart`). Each question is given its own copy of the battle.
 */
export function startOfBattle(working: WorkingBattle, rules: BattleRules, random: Random, events: BattleEvent[]): void {
  for (const { id } of working.fighters) {
    for (const hook of rules.atBattleStart) {
      const battle = workingCopy(working);
      const builtIn = hook({ creature: fighterOf(battle, id), battle }, rules, random);
      if (builtIn) runBuiltIn(working, id, builtIn, rules, events);
    }
  }
}

/**
 * The end of a creature's own move, before its turn ends: if the move hit an enemy, the creature
 * is asked once what it does by itself (`BattleRules.afterTurnThatHit`). Nothing is asked when the
 * move hit nobody, or when it ended the battle.
 */
export function afterMove(
  working: WorkingBattle,
  actorId: string,
  skillId: string,
  moveEvents: readonly BattleEvent[],
  rules: BattleRules,
  random: Random,
  events: BattleEvent[],
): void {
  const hits = moveEvents.filter((event): event is TurnThatHit["hits"][number] => event.type === "damage");
  if (hits.length === 0) return;
  for (const hook of rules.afterTurnThatHit) {
    if (sideThatIsOut(working) !== undefined || fighterOf(working, actorId).defeated) return;
    const battle = workingCopy(working);
    const builtIn = hook({ actor: fighterOf(battle, actorId), battle, skillId, hits }, rules, random);
    if (builtIn) runBuiltIn(working, actorId, builtIn, rules, events);
  }
}

/**
 * Moves the battle on to the next creature that can choose a move, or ends it.
 * A turn that passes by itself (a stunned creature, or one defeated as its turn starts) is taken
 * here, and the battle moves on again.
 */
export function moveOn(working: WorkingBattle, rules: BattleRules, events: BattleEvent[]): void {
  for (;;) {
    const lost = sideThatIsOut(working);
    if (lost !== undefined) {
      working.actorId = null;
      working.winner = otherSide(working, lost);
      events.push({ type: "ended", winner: working.winner });
      return;
    }
    // The turn is counted here, so a lost turn still counts as a turn taken (1.2).
    const next = takeNextTurn(working.turnOrder, rules.turnOrder);
    working.turnOrder = next.order;
    working.actorId = next.actorId;
    working.turnsStarted += 1;
    if (startOfTurn(working, next.actorId, rules, events)) return;
    endOfTurn(working, next.actorId, { realTurn: false }, rules, events);
  }
}

/** Runs the start of a creature's turn. Returns true when the creature can now choose a move. */
function startOfTurn(working: WorkingBattle, actorId: string, rules: BattleRules, events: BattleEvent[]): boolean {
  const actor = fighterOf(working, actorId);

  const share = suddenDeathShare(working.turnsStarted, rules.settings.suddenDeath);
  if (share > 0) {
    const amount = Math.max(1, Math.round(actor.stats.health * share));
    // Sudden death exists to end a fight that Heal, Shield and Recovery would keep going, so no shield absorbs it.
    harm(working, actor, amount, { shieldsAbsorb: false }, rules, events, (result) => ({
      type: "suddenDeathDamage",
      targetId: actorId,
      amount,
      healthLeft: result.healthLeft,
      defeated: result.defeated,
    }));
    if (actor.defeated) return false;
  }

  for (const { kind, size, byId, skillId } of actor.effects.filter((effect) => DAMAGE_OVER_TIME_KINDS.includes(effect.kind))) {
    harm(working, actor, size, { shieldsAbsorb: true }, rules, events, (result) => ({
      type: "damageOverTime",
      ...((kind === "burn" || kind === "poison") && { kind }),
      byId,
      skillId,
      targetId: actorId,
      amount: size,
      ...result,
    }));
    if (actor.defeated) return false;
  }

  const recovery = effectOn(actor, "recovery");
  if (recovery) {
    const amount = restore(actor, recovery.size);
    events.push({
      type: "recovery",
      byId: recovery.byId,
      skillId: recovery.skillId,
      targetId: actorId,
      amount,
      healthLeft: actor.health,
    });
  }

  gainMana(actor, actor.manaGain ?? rules.settings.mana.eachTurn, rules);

  if (effectOn(actor, "stun")) {
    actor.effects = actor.effects.filter((effect) => effect.kind !== "stun");
    events.push({ type: "turnLost", creatureId: actorId, reason: "stun" });
    events.push({ type: "effectExpired", targetId: actorId, effect: "stun" });
    return false;
  }
  return true;
}

/** Gives a creature mana, never past a full bar. Returns how much it really gained. */
export function gainMana(fighter: WorkingFighter, amount: number, rules: BattleRules): number {
  const gained = Math.max(0, Math.min(amount, rules.settings.mana.full - fighter.mana));
  fighter.mana += gained;
  return gained;
}

/** Runs the end of a creature's turn. It was a real turn unless it passed by itself. */
export function endOfTurn(
  working: WorkingBattle,
  actorId: string,
  { realTurn }: { realTurn: boolean },
  rules: BattleRules,
  events: BattleEvent[],
): void {
  const actor = fighterOf(working, actorId);
  if (actor.defeated) return;
  countDownEffects(working, actor, rules, events);
  // A creature that has taken a real turn can be stunned again (7.3).
  if (realTurn) actor.cannotBeStunned = false;
}
