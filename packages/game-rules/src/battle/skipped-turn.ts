// The two turns in which no skill is used: one that is skipped because its player did not choose a move in time,
// and Rest (`takeRest` at the end of this file).
//
// A skipped turn.
// The rule is docs/design/pvp.md section 1.1 (D-34): "If it runs out, that creature's turn is skipped. A
// skipped turn counts as a turn taken for the turn-order guardrail (docs/design/battle.md section 1.2)."
//
// This file knows nothing about time. Whoever holds the clock (the match server, convex/matchTimer.ts) decides
// that a turn has run out, and calls `skipTurn` to pass it.
//
// What a skipped turn is, exactly:
//   - It is the same kind of turn as one lost to Stun, with one difference: no effect is used up by it.
//   - The turn was counted when it began, like every turn (`moveOn` in turns.ts): the creature's bar is already
//     empty and the turn already counts in its cycle. So nothing more is needed for the guardrail, and the turn
//     order afterwards is exactly what it would be after a real move that changed nothing.
//   - Everything at the start of the turn (sudden death, damage over time, Recovery) already happened when the
//     turn began. It is not undone and does not happen twice. The mana for the turn was gained then too, and a
//     skipped turn gives nothing more: running out of time is never as good as choosing Rest.
//   - The end of the turn happens as for every turn (battle.md 7.3): the creature's effect timers count down.
//   - It is not a real turn. No move was played, so `movesPlayed` does not go up, nothing a creature does by
//     itself after a move is asked for, and a creature that cannot be stunned again "until it has taken a real
//     turn" (7.3) still cannot.
//   - Nothing random is drawn.
import { fighterOf, workingCopy, type Battle, type BattleEvent, type BattleRules, type MoveResult } from "./state";
import { endOfTurn, gainMana, moveOn } from "./turns";

/**
 * Passes the turn of the creature whose turn it is without a move, then moves the battle on to the next
 * creature that can choose a move, or ends it. The first event says whose turn was skipped. The events after
 * it tell everything that happened on the way, as `playMove` does.
 *
 * The battle passed in is not changed.
 */
export function skipTurn(battle: Battle, rules: BattleRules): MoveResult {
  if (battle.winner !== null || battle.actorId === null) throw new Error("The battle is over.");
  const working = workingCopy(battle);
  const events: BattleEvent[] = [{ type: "turnLost", creatureId: battle.actorId, reason: "timedOut" }];
  endOfTurn(working, battle.actorId, { realTurn: false }, rules, events);
  moveOn(working, rules, events);
  return { battle: working, events };
}

/**
 * Rest (docs/design/battle.md 7.2): the creature whose turn it is does nothing and gains extra mana, never past a
 * full bar. It is always allowed, and it is a real move that its player chose: `movesPlayed` goes up, and the
 * creature can be stunned again. Nothing random is drawn.
 *
 * `playMove` calls it for the move `{ skillId: REST_ID }`. The battle passed in is not changed.
 */
export function takeRest(battle: Battle, rules: BattleRules): MoveResult {
  if (battle.winner !== null || battle.actorId === null) throw new Error("The battle is over.");
  const working = workingCopy(battle);
  const actor = fighterOf(working, battle.actorId);
  const amount = gainMana(actor, rules.settings.mana.rest, rules);
  const events: BattleEvent[] = [{ type: "rested", creatureId: actor.id, amount, manaLeft: actor.mana }];
  endOfTurn(working, actor.id, { realTurn: true }, rules, events);
  working.movesPlayed += 1;
  moveOn(working, rules, events);
  return { battle: working, events };
}
