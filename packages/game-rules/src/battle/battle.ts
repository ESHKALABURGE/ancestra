// The core battle rules: two teams of one to three, turns in Speed order, a chosen move and
// target on each turn, damage, and how a battle ends.
//
// Built here: the three damage effects (Strike, Sweep, Flurry). The other effects on the menu,
// and sudden death, are card #99. The wild side's choices are card #100. Running away is card #199.
import type { CreatureSkill } from "../../../contracts/src/index.ts";
import type { Random } from "../random";
import { EFFECT_GROUPS, type EffectName } from "../skills";
import type { DamageFormula, Stats } from "./damage";
import {
  defeat,
  startTurnOrder,
  takeNextTurn,
  upcomingTurns,
  type TurnOrder,
  type TurnOrderSettings,
} from "./turn-order";

/** A team has from one to three creatures (docs/briefs/justin.md, "Finished looks like"). */
export const SMALLEST_TEAM = 1;
export const LARGEST_TEAM = 3;

/** A creature as it enters a battle. */
export interface BattleCreature {
  id: string;
  /** The team it fights for. A battle has exactly two. */
  side: string;
  stats: Stats;
  skills: readonly CreatureSkill[];
}

/** A creature during a battle. */
export interface Fighter extends BattleCreature {
  /** Health left. It starts at the creature's Health stat. */
  health: number;
  defeated: boolean;
}

export interface BattleRules {
  turnOrder: TurnOrderSettings;
  /** The damage formula. A stand-in until card #28 is decided. */
  damage: DamageFormula;
}

export interface Battle {
  fighters: readonly Fighter[];
  sides: readonly [string, string];
  turnOrder: TurnOrder;
  /** The creature that must move now. Nobody, once the battle is over. */
  actorId: string | null;
  /** How many moves have been played. */
  movesPlayed: number;
  /** The side that won. Nobody, while the battle is still going. */
  winner: string | null;
}

/** What the creature whose turn it is does: one of its skills, and a target if the skill needs one chosen. */
export interface Move {
  skillId: string;
  targetId?: string;
}

export type BattleEvent =
  | { type: "damage"; byId: string; targetId: string; amount: number; healthLeft: number; defeated: boolean }
  /** An effect on the skill that the battle rules cannot run yet. It did nothing. Card #99 builds these. */
  | { type: "notBuiltYet"; effect: EffectName }
  | { type: "ended"; winner: string };

export interface MoveResult {
  battle: Battle;
  events: BattleEvent[];
}

/** Starts a battle and works out who moves first. */
export function startBattle(creatures: readonly BattleCreature[], rules: BattleRules, random: Random): Battle {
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
  }
  const turnOrder = startTurnOrder(
    creatures.map((creature) => ({ id: creature.id, speed: creature.stats.speed })),
    random,
  );
  const first = takeNextTurn(turnOrder, rules.turnOrder);
  return {
    fighters: creatures.map((creature) => ({ ...creature, health: creature.stats.health, defeated: false })),
    sides: [sides[0], sides[1]],
    turnOrder: first.order,
    actorId: first.actorId,
    movesPlayed: 0,
    winner: null,
  };
}

/**
 * The targets the creature whose turn it is may choose for one of its skills.
 * Returns nothing when the skill does not take a chosen target: it hits a whole team, or the creature itself.
 */
export function legalTargets(battle: Battle, skillId: string): string[] | null {
  const actor = currentActor(battle);
  const skill = skillOf(actor, skillId);
  if (skill.target === "oneEnemy") return living(battle, otherSide(battle, actor.side)).map((fighter) => fighter.id);
  // "One ally" includes the creature itself, so a one-creature team can still use the skill.
  if (skill.target === "oneAlly") return living(battle, actor.side).map((fighter) => fighter.id);
  return null;
}

/**
 * Plays the move of the creature whose turn it is, then moves the battle on to the next turn,
 * or ends it if one side has nobody left.
 */
export function playMove(battle: Battle, move: Move, rules: BattleRules, random: Random): MoveResult {
  const actor = currentActor(battle);
  const skill = skillOf(actor, move.skillId);
  const choices = legalTargets(battle, move.skillId);
  if (choices === null && move.targetId !== undefined) {
    throw new Error(`The skill ${skill.id} does not take a chosen target.`);
  }
  if (choices !== null && (move.targetId === undefined || !choices.includes(move.targetId))) {
    throw new Error(`The skill ${skill.id} needs a legal target.`);
  }

  const targetIds =
    choices !== null
      ? [move.targetId as string]
      : skill.target === "self"
        ? [actor.id]
        : living(battle, skill.target === "allEnemies" ? otherSide(battle, actor.side) : actor.side).map(
            (fighter) => fighter.id,
          );

  let fighters = battle.fighters.map((fighter) => ({ ...fighter }));
  let turnOrder = battle.turnOrder;
  const events: BattleEvent[] = [];
  const sideIsOut = (side: string) => fighters.every((fighter) => fighter.side !== side || fighter.defeated);
  const someoneIsOut = () => battle.sides.some(sideIsOut);

  for (const effect of skill.effects) {
    if (someoneIsOut()) break;
    if (EFFECT_GROUPS[effect.effect] !== "damage" || !("strength" in effect)) {
      events.push({ type: "notBuiltYet", effect: effect.effect });
      continue;
    }
    // Strike and Sweep hit each target once. Flurry hits it several times in a row.
    const hits = effect.effect === "flurry" ? effect.hits : 1;
    for (const targetId of targetIds) {
      const target = fighters.find((fighter) => fighter.id === targetId)!;
      for (let hit = 0; hit < hits && !target.defeated; hit += 1) {
        const amount = rules.damage({ attacker: actor.stats, defender: target.stats, strength: effect.strength }, random);
        if (!Number.isFinite(amount) || amount < 0) throw new Error("The damage formula gave an amount that makes no sense.");
        target.health = Math.max(0, target.health - amount);
        if (target.health === 0) {
          target.defeated = true;
          // A defeated creature leaves the turn order at once (battle.md 1.1, step 7).
          turnOrder = defeat(turnOrder, target.id);
        }
        events.push({
          type: "damage",
          byId: actor.id,
          targetId: target.id,
          amount,
          healthLeft: target.health,
          defeated: target.defeated,
        });
      }
    }
  }

  const movesPlayed = battle.movesPlayed + 1;
  const lost = battle.sides.find(sideIsOut);
  if (lost !== undefined) {
    const winner = otherSide(battle, lost);
    events.push({ type: "ended", winner });
    return { battle: { ...battle, fighters, turnOrder, actorId: null, movesPlayed, winner }, events };
  }
  const next = takeNextTurn(turnOrder, rules.turnOrder);
  return {
    battle: { ...battle, fighters, turnOrder: next.order, actorId: next.actorId, movesPlayed, winner: null },
    events,
  };
}

/**
 * The creature moving now, followed by the turns after it if nothing else changes.
 * This is what the battle screen shows as the upcoming order (battle.md 1.5).
 */
export function turnQueue(battle: Battle, rules: BattleRules, count: number): string[] {
  if (battle.actorId === null || count <= 0) return [];
  return [battle.actorId, ...upcomingTurns(battle.turnOrder, rules.turnOrder, count - 1)];
}

function currentActor(battle: Battle): Fighter {
  if (battle.winner !== null || battle.actorId === null) throw new Error("The battle is over.");
  return battle.fighters.find((fighter) => fighter.id === battle.actorId)!;
}

function skillOf(fighter: Fighter, skillId: string): CreatureSkill {
  const skill = fighter.skills.find((candidate) => candidate.id === skillId);
  if (!skill) throw new Error(`Creature ${fighter.id} does not have the skill ${skillId}.`);
  return skill;
}

function living(battle: Battle, side: string): Fighter[] {
  return battle.fighters.filter((fighter) => fighter.side === side && !fighter.defeated);
}

function otherSide(battle: Battle, side: string): string {
  return battle.sides[0] === side ? battle.sides[1] : battle.sides[0];
}
