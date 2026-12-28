import type { BattleEvent } from "../../../../packages/game-rules/src/battle/state.ts";
import { PLAIN_ATTACK_ID } from "../../../../packages/game-rules/src/battle/state.ts";

// What happened in a fight, a turn at a time: who acted, with what, and whom it reached. It only sorts what the server
// sent, for the log to draw (FightLog.tsx).

/** What a creature did with its turn. "fell" is a turn that never came to a move: a burn or a poison beat the creature first. */
export type TurnKind = "skill" | "plain" | "rest" | "stunned" | "timedOut" | "fell";

/** One creature a move reached. `amount` is Health: below zero lost, above zero won back. Null when it was something else. */
export interface Reached {
  id: string;
  amount: number | null;
  defeated: boolean;
}

export interface LogTurn {
  /** Its place in the fight, from 0. */
  key: number;
  /** Which round it was in: a round is over once every creature still standing has had a turn (battle.md 1.2). */
  round: number;
  /** Null for what happened before anybody's first turn. */
  byId: string | null;
  /** Null while it still has to choose. */
  kind: TurnKind | null;
  skillId: string | null;
  ex: boolean;
  /** The mana Rest gave. */
  mana: number | null;
  /** The Health it lost as its turn began, to a burn or the like. */
  lostAtStart: number;
  reached: Reached[];
  events: BattleEvent[];
}

const newTurn = (key: number, byId: string | null, round: number): LogTurn => ({ key, round, byId, kind: null, skillId: null, ex: false, mana: null, lostAtStart: 0, reached: [], events: [] });

/** Whom a move reached because of its own skill. What a class does by itself is in the words only. */
function reach(turn: LogTurn, id: string, amount: number | null = null, defeated = false) {
  let one = turn.reached.find((each) => each.id === id);
  if (!one) turn.reached.push((one = { id, amount: null, defeated: false }));
  if (amount !== null) one.amount = (one.amount ?? 0) + amount;
  one.defeated ||= defeated;
}

/** Every turn of a fight, oldest first. `creatureIds` is everybody in it. */
export function turnsIn(events: readonly BattleEvent[], creatureIds: readonly string[]): LogTurn[] {
  const turns: LogTurn[] = [];
  let round = 1;
  const standing = new Set(creatureIds);
  const acted = new Set<string>();
  let turn = newTurn(0, null, round);

  const close = () => {
    if (turn.byId !== null) {
      if (turn.kind !== null) acted.add(turn.byId);
      else if (!standing.has(turn.byId)) turn.kind = "fell";
      if ([...standing].every((id) => acted.has(id))) {
        round += 1;
        acted.clear();
      }
    }
    if (turn.byId !== null || turn.events.length > 0) turns.push(turn);
  };
  /** The turn of this creature: the one that has begun without a move yet, or a new one. */
  const turnOf = (id: string) => {
    if (turn.byId === id && turn.kind === null) return;
    close();
    turn = newTurn(turns.length, id, round);
  };

  for (const event of events) {
    switch (event.type) {
      case "damageOverTime":
      case "suddenDeathDamage":
        turnOf(event.targetId);
        turn.lostAtStart += event.amount;
        break;
      case "recovery":
        turnOf(event.targetId);
        break;
      case "turnLost":
        turnOf(event.creatureId);
        turn.kind = event.reason === "timedOut" ? "timedOut" : "stunned";
        break;
      case "rested":
        turnOf(event.creatureId);
        turn.kind = "rest";
        turn.mana = event.amount;
        break;
      case "skillUsed":
        turnOf(event.byId);
        turn.kind = event.skillId === PLAIN_ATTACK_ID ? "plain" : "skill";
        turn.skillId = event.skillId;
        turn.ex = event.ex;
        if (event.targetId !== null) reach(turn, event.targetId);
        break;
      case "damage":
        reach(turn, event.targetId, -event.amount, event.defeated);
        break;
      case "heal":
        if (event.skillId !== null) reach(turn, event.targetId, event.amount);
        break;
      case "manaGained":
      case "effectApplied":
      case "effectRefreshed":
        if (event.skillId !== null) reach(turn, event.targetId);
        break;
      case "effectRemoved":
        if (event.reason === "cleansed") reach(turn, event.targetId);
        break;
      case "effectDidNothing":
        if (event.skillId !== null && event.targetId !== null) reach(turn, event.targetId);
        break;
      case "effectExpired":
      case "builtInEffect":
      case "ended":
        break;
      default: {
        // If the battle rules gain a kind of event, this line stops type checking until it has a place here.
        const missing: never = event;
        return missing;
      }
    }
    if ("defeated" in event && event.defeated) standing.delete(event.targetId);
    turn.events.push(event);
  }
  close();
  return turns;
}

/** Whom to draw at the end of the arrow: everybody else it reached, or the creature itself when it was only for itself. */
export const drawnTargets = <Target extends { id: string }>(byId: string, reached: readonly Target[]): readonly Target[] => {
  const others = reached.filter(({ id }) => id !== byId);
  return others.length > 0 ? others : reached;
};
