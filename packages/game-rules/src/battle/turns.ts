// What happens at the start and at the end of a creature's turn, what happens at the end of a round, and how the battle
// moves on from one turn to the next. The rules are in docs/design/battle.md sections 1.2, 7.3 and 7.4.
//
// The start of a turn: the creature gains its mana (7.2), also when it is about to lose the turn. If it is stunned it
// loses this turn and the Stun is over. Otherwise it chooses its move.
// After a real move that hit an enemy, and before the turn ends, the creature's built-in effects
// are asked what they do (`afterMove`). They are asked at no other time, apart from the start of a battle.
//
// A round is over when every living creature has had a turn in it. Everything that ticks or runs out does so at that one
// moment, for everybody together, in this order:
//   1. Damage over time. A burn and a poison each hurt, in the order they landed.
//   2. Recovery. A creature defeated by step 1 is not healed.
//   3. Sudden death, in every round after the last quiet one (7.4).
//   4. Every timer goes down by one, and what reaches 0 is gone.
import type { Random } from "../random";
import { countDownEffects, harm, restore, runBuiltIn } from "./effects";
import type { BattleSettings } from "./settings";
import {
  DAMAGE_OVER_TIME_KINDS,
  effectOn,
  fighterOf,
  otherSide,
  living,
  sideThatIsOut,
  workingCopy,
  type Battle,
  type BattleEvent,
  type BattleRules,
  type Fighter,
  type TurnThatHit,
  type WorkingBattle,
  type WorkingFighter,
} from "./state";
import { takeNextTurn } from "./turn-order";

/** The share of its full Health every creature loses to sudden death at the end of a round (7.4). Zero until it starts. */
export function suddenDeathShare(round: number, settings: BattleSettings["suddenDeath"]): number {
  const roundsIn = round - settings.startsAfterRound;
  if (roundsIn < 1) return 0;
  return settings.firstDamageShare + settings.growthShare * (roundsIn - 1);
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
 * A turn that passes by itself (a stunned creature) is taken here, and so is the end of a round.
 */
export function moveOn(working: WorkingBattle, rules: BattleRules, events: BattleEvent[]): void {
  for (;;) {
    const lost = sideThatIsOut(working);
    if (lost !== undefined) {
      end(working, otherSide(working, lost), events);
      return;
    }
    // The turn that closed the cycle has been played out, so the round ends here (1.2).
    if (working.turnOrder.cyclesFinished >= working.round) {
      const winner = endOfRound(working, rules, events);
      if (winner !== undefined) {
        end(working, winner, events);
        return;
      }
      continue;
    }
    // The turn is counted here, so a lost turn still counts as a turn taken (1.2).
    const next = takeNextTurn(working.turnOrder, rules.turnOrder);
    working.turnOrder = next.order;
    working.actorId = next.actorId;
    working.turnsStarted += 1;
    if (startOfTurn(working, next.actorId, rules, events)) return;
    endOfTurn(working, next.actorId, { realTurn: false });
  }
}

function end(working: WorkingBattle, winner: string, events: BattleEvent[]): void {
  working.actorId = null;
  working.winner = winner;
  events.push({ type: "ended", winner });
}

/**
 * Runs the end of a round for everybody still standing, and starts the next one. Returns the winner when the last
 * creatures of both sides fell in it together: the side that had the larger share of its Health left just before. With
 * equal shares it is the side of the creature that comes first in the tie-break order, drawn as the battle started.
 */
function endOfRound(working: WorkingBattle, rules: BattleRules, events: BattleEvent[]): string | undefined {
  const before = new Map(working.sides.map((side) => [side, healthShare(working, side)]));
  const standing = () => working.fighters.filter((fighter) => !fighter.defeated);
  events.push({ type: "roundEnded", round: working.round });

  for (const fighter of standing()) {
    for (const { kind, size, byId, skillId } of fighter.effects.filter((effect) => DAMAGE_OVER_TIME_KINDS.includes(effect.kind))) {
      if (fighter.defeated) break;
      harm(working, fighter, size, { shieldsAbsorb: true }, rules, events, (result) => ({
        type: "damageOverTime",
        ...((kind === "burn" || kind === "poison") && { kind }),
        byId,
        skillId,
        targetId: fighter.id,
        amount: size,
        ...result,
      }));
    }
  }

  for (const fighter of standing()) {
    const recovery = effectOn(fighter, "recovery");
    if (!recovery) continue;
    const amount = restore(fighter, recovery.size);
    events.push({
      type: "recovery",
      byId: recovery.byId,
      skillId: recovery.skillId,
      targetId: fighter.id,
      amount,
      healthLeft: fighter.health,
    });
  }

  const share = suddenDeathShare(working.round, rules.settings.suddenDeath);
  // Once a side has nobody left the battle is over, and nobody else is hurt.
  if (share > 0 && sideThatIsOut(working) === undefined) {
    for (const fighter of standing()) {
      const amount = Math.max(1, Math.round(fighter.stats.health * share));
      // Sudden death exists to end a fight that Heal, Shield and Recovery would keep going, so no shield absorbs it.
      harm(working, fighter, amount, { shieldsAbsorb: false }, rules, events, (result) => ({
        type: "suddenDeathDamage",
        targetId: fighter.id,
        amount,
        healthLeft: result.healthLeft,
        defeated: result.defeated,
      }));
    }
  }

  const [one, two] = working.sides;
  if (living(working, one).length === 0 && living(working, two).length === 0) {
    const [shareOne, shareTwo] = [before.get(one)!, before.get(two)!];
    if (shareOne !== shareTwo) return shareOne > shareTwo ? one : two;
    return fighterOf(working, working.turnOrder.tieBreakOrder[0]).side;
  }
  for (const fighter of standing()) countDownEffects(working, fighter, rules, events);
  working.round += 1;
  return undefined;
}

/** How much of the full Health of everybody on a side is left. */
function healthShare(battle: Battle, side: string): number {
  const fighters = battle.fighters.filter((fighter) => fighter.side === side);
  const sum = (of: (fighter: Fighter) => number) => fighters.reduce((total, fighter) => total + of(fighter), 0);
  return sum((fighter) => fighter.health) / sum((fighter) => fighter.stats.health);
}

/** Runs the start of a creature's turn. Returns true when the creature can now choose a move. */
function startOfTurn(working: WorkingBattle, actorId: string, rules: BattleRules, events: BattleEvent[]): boolean {
  const actor = fighterOf(working, actorId);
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
export function endOfTurn(working: WorkingBattle, actorId: string, { realTurn }: { realTurn: boolean }): void {
  // A creature that has taken a real turn can be stunned again (7.3).
  if (realTurn) fighterOf(working, actorId).cannotBeStunned = false;
}
