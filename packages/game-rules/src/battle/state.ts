// The shapes of a battle: the creatures in it, what is on them, a move, and what happened.
// The rules are in docs/design/battle.md. Section numbers below point there.
import type { CreatureSkill, SkillEffect } from "../../../contracts/src/index.ts";
import type { Random } from "../random";
import type { EffectName } from "../skills";
import type { DamageAdjustment, DamageFormula, Stats } from "./damage";
import type { NewEffect } from "./effects";
import type { BattleSettings } from "./settings";
import type { TurnOrder, TurnOrderSettings } from "./turn-order";

/** A team has from one to three creatures (docs/briefs/justin.md, "Finished looks like"). */
export const SMALLEST_TEAM = 1;
export const LARGEST_TEAM = 3;

/** The id of the plain attack every creature has (#24). It is not a gene, so no skill may use this id. */
export const PLAIN_ATTACK_ID = "plain-attack";

/** The id of Rest: the move that does nothing but gain mana (7.2). Like the plain attack, no skill may use this id. */
export const REST_ID = "rest";

/** A creature as it enters a battle. */
export interface BattleCreature {
  id: string;
  /** The team it fights for. A battle has exactly two. */
  side: string;
  stats: Stats;
  skills: readonly CreatureSkill[];
  /** The ids of its skills that are EX. An EX skill uses its `exEffects` in place of its `effects`. */
  exSkillIds?: readonly string[];
  /** Its class. The battle rules carry it and never read it. Later damage adjustments do (#268, #269, #198). */
  classId?: string;
  /** How many of its five parts match its class. Carried and never read, like `classId`. */
  matchingParts?: number;
  /**
   * The share, from 0 to 1, of the Health its hits take in a turn that goes back to its team as
   * healing (creatures.md 3.2, Thalune). Nothing or 0 for a creature that does not heal this way.
   * Whoever builds the creature fills it in. `class-effects.ts` reads it.
   */
  teamHealingShare?: number;
  /** The mana it gains at the start of each of its turns, when it is not the usual amount. Only a boss may have one (3.1). */
  manaGain?: number;
}

/**
 * What can sit on a creature for a while. Each is one "same effect" for the no-stacking rule (7.3):
 * Speed up and Speed down are two different effects, and so are Empower and Expose, and Burn and Poison.
 * "damageOverTime" is damage over time whose skill does not say which of those two it is. How it meets
 * them is in `sameEffectOn` (effects.ts).
 */
export type EffectKind =
  | "shield"
  | "recovery"
  | "damageOverTime"
  | DamageOverTimeLabel
  | "stun"
  | "provoke"
  | "speedUp"
  | "speedDown"
  | "invisible"
  | "empower"
  | "expose";

/** What a skill may say its damage over time is: burn or poison. */
export type DamageOverTimeLabel = NonNullable<Extract<SkillEffect, { effect: "damageOverTime" }>["kind"]>;

/** Every kind of damage over time: with no label, burn and poison. */
export const DAMAGE_OVER_TIME_KINDS: readonly EffectKind[] = ["damageOverTime", "burn", "poison"];

/** The effects that Cleanse removes (7.1). Every other effect helps the creature it is on, or its team. */
export const HARMFUL_EFFECTS: readonly EffectKind[] = [...DAMAGE_OVER_TIME_KINDS, "stun", "speedDown", "expose"];

/** An effect that is on a creature right now. */
export interface ActiveEffect {
  kind: EffectKind;
  /**
   * How strong it is. The bigger one is "the stronger one" for the no-stacking rule (7.3).
   * Shield: the damage it can still absorb. Recovery: the Health restored at the end of each round.
   * Damage over time, burn and poison: the damage at the end of each round. Speed up or down, Empower and Expose: a percent.
   * Stun, Provoke and Invisible: always 0.
   */
  size: number;
  /** How many rounds it lasts, counting the one it landed in. Nothing for Stun, which ends when the turn is lost. */
  turns: number | null;
  /** How many of those rounds are left. It goes down by one at the end of every round, and at 0 the effect is gone. */
  turnsLeft: number | null;
  /** The creature that put it there. */
  byId: string;
  /** The skill that put it there. Nothing when the rules themselves did (a class effect, say). */
  skillId: string | null;
}

/** A creature during a battle. */
export interface Fighter extends BattleCreature {
  /** Health left. It starts at the creature's Health stat. */
  health: number;
  defeated: boolean;
  /** The mana it holds, from 0 to a full bar. Its skills are paid from it (7.2). */
  mana: number;
  /** What is on it right now. Never two of the same kind (7.3). */
  effects: readonly ActiveEffect[];
  /** True from the moment it is stunned until it has taken a real turn. It cannot be stunned again meanwhile (7.3). */
  cannotBeStunned: boolean;
  /** How many more rounds must end before it can be invisible again (7.3, Invisible rule 2). */
  roundsUntilItCanHide: number;
}

/**
 * One thing a built-in effect asks the battle rules to do. The rules do it the same way a skill
 * would, so every rule in 7.3 holds. The creature the effect belongs to is the one doing it.
 */
export type BuiltInAction =
  /** Put an effect on a creature. It lands through the same rules as an effect from a skill. */
  | { do: "addEffect"; targetId: string; effect: Pick<NewEffect, "kind" | "size" | "turns"> }
  /** Remove every harmful effect from a creature. */
  | { do: "cleanse"; targetId: string }
  /** Restore this much Health to a creature, never past full. */
  | { do: "heal"; targetId: string; amount: number };

/**
 * Something a creature does by itself, without a skill: its class's own effect, or the healing a
 * class gives its team. `effectId` names it for the screen.
 */
export interface BuiltInEffect {
  effectId: string;
  actions: readonly BuiltInAction[];
}

/** One creature as a battle starts, before anybody has taken a turn. A copy: changing it changes nothing. */
export interface BattleStart {
  creature: Fighter;
  /** The battle at that moment. `creature` is one of its `fighters`. */
  battle: Battle;
}

/**
 * A creature's own turn in which it hit at least one enemy, just after its move has played out
 * and before the turn ends. A copy: changing it changes nothing.
 */
export interface TurnThatHit {
  /** The creature whose turn it is. */
  actor: Fighter;
  /** The battle at that moment. `actor` is one of its `fighters`. */
  battle: Battle;
  /** The skill it used, or the id of the plain attack. */
  skillId: string;
  /** Every hit it landed this turn, in order. Damage over time is never among them. */
  hits: readonly Extract<BattleEvent, { type: "damage" }>[];
}

/**
 * Asked once for each creature as a battle starts. It answers with what that creature's built-in
 * effect does now, or with nothing. It may draw from the battle's random source.
 */
export type BattleStartHook = (start: BattleStart, rules: BattleRules, random: Random) => BuiltInEffect | null;

/**
 * Asked once at the end of a creature's own turn, and only if it hit an enemy in that turn. A
 * Sweep or a Flurry is still one turn, so it is asked once. It answers with what the creature's
 * built-in effect does now, or with nothing. It may draw from the battle's random source.
 */
export type TurnThatHitHook = (turn: TurnThatHit, rules: BattleRules, random: Random) => BuiltInEffect | null;

export interface BattleRules {
  turnOrder: TurnOrderSettings;
  /** The damage formula (creatures.md 6.2, #28). */
  damage: DamageFormula;
  /** Everything that makes a hit bigger or smaller, each as one small function. Later cards add to this list. */
  damageAdjustments: readonly DamageAdjustment[];
  settings: BattleSettings;
  /** What creatures do by themselves as a battle starts. With an empty list, nothing. */
  atBattleStart: readonly BattleStartHook[];
  /** What a creature does by itself after its own turn in which it hit an enemy. With an empty list, nothing. */
  afterTurnThatHit: readonly TurnThatHitHook[];
}

export interface Battle {
  fighters: readonly Fighter[];
  sides: readonly [string, string];
  turnOrder: TurnOrder;
  /** The creature that must move now. Nobody, once the battle is over. */
  actorId: string | null;
  /** How many moves have been played. A turn lost to Stun is not a move. */
  movesPlayed: number;
  /** How many turns have started in this battle, counting the current one and every lost turn. */
  turnsStarted: number;
  /** The round being played, from 1. A round is over when every living creature has had a turn in it (1.2). */
  round: number;
  /** The side that won. Nobody, while the battle is still going. */
  winner: string | null;
}

/** What the creature whose turn it is does: one of its skills, and a target if the skill needs one chosen. Or Rest, by its id. */
export interface Move {
  skillId: string;
  targetId?: string;
}

/** One move the creature whose turn it is may play. */
export interface LegalMove {
  skillId: string;
  /** The targets it may choose. Nothing when the skill takes no chosen target: it hits a whole team, or the creature itself. */
  targets: string[] | null;
}

/** Why an effect on a skill did nothing. */
export type DidNothingReason =
  /** Stun: the target is already stunned, or has not taken a real turn since its last stun. */
  | "cannotBeStunnedYet"
  /** Invisible: the target is the last creature on its side that can be targeted. */
  | "lastTargetable"
  /** Invisible: the target is already invisible, or has not been targetable for a full turn of its own since it last was. */
  | "mustBeSeenFirst"
  /** The target already has a stronger one of the same effect, which stays exactly as it was (7.3). */
  | "strongerAlreadyThere"
  /** Cleanse: the target has no harmful effect. */
  | "nothingToRemove"
  /** Heal: the target is at full Health. */
  | "fullHealth"
  /** Mana: the target's bar is already full. */
  | "fullMana"
  /** The target was defeated earlier in the same move. */
  | "targetDefeated"
  /** A harmful effect on a skill aimed at allies or at the creature itself: no enemy was chosen. */
  | "noEnemyChosen";

/** Why an effect left a creature before its timer ran out. */
export type RemovedReason =
  /** A Cleanse removed it. */
  | "cleansed"
  /** Invisible and Provoke cancel each other (7.3, Invisible rule 4). */
  | "cancelled"
  /** A shield that has absorbed all it can. */
  | "usedUp"
  /** Invisible, on a creature that has become the last one on its side that can be targeted (7.3, Invisible rule 1). */
  | "lastTargetable";

/**
 * Everything a player can see happen. The battle screen and the "?" cards are built from these.
 * `byId` is the creature that did it, `targetId` the creature it happened to, `skillId` the skill.
 */
export type BattleEvent =
  /** A creature used a skill. `targetId` is the chosen target, or nothing when the skill takes none. */
  | { type: "skillUsed"; byId: string; skillId: string; ex: boolean; targetId: string | null }
  /**
   * One hit. `amount` is the whole hit after adjustments and luck. `absorbed` is the part a shield took,
   * and `healthLost` is what the target's Health really went down by.
   */
  | {
      type: "damage";
      byId: string;
      skillId: string;
      targetId: string;
      amount: number;
      lucky: boolean;
      absorbed: number;
      healthLost: number;
      healthLeft: number;
      defeated: boolean;
    }
  /** A Heal. `amount` is the Health really restored. `skillId` is nothing when a built-in effect did it. */
  | { type: "heal"; byId: string; skillId: string | null; targetId: string; amount: number; healthLeft: number }
  /** A skill gave a creature mana. `amount` is what it really gained, and `manaLeft` what it now holds. */
  | { type: "manaGained"; byId: string; skillId: string; targetId: string; amount: number; manaLeft: number }
  /** A creature rested (7.2). `amount` is the mana it really gained by it: 0 when its bar was full. */
  | { type: "rested"; creatureId: string; amount: number; manaLeft: number }
  /** A new effect landed on a creature. */
  | {
      type: "effectApplied";
      byId: string;
      skillId: string | null;
      targetId: string;
      effect: EffectKind;
      size: number;
      turns: number | null;
    }
  /** An effect landed on a creature that already had it. The stronger one stayed, and its timer restarted (7.3). */
  | {
      type: "effectRefreshed";
      byId: string;
      skillId: string | null;
      targetId: string;
      effect: EffectKind;
      size: number;
      turns: number | null;
    }
  /** An effect's timer ran out. */
  | { type: "effectExpired"; targetId: string; effect: EffectKind }
  /** An effect left a creature before its timer ran out. `byId` and `skillId` are set when a skill did it. */
  | {
      type: "effectRemoved";
      targetId: string;
      effect: EffectKind;
      reason: RemovedReason;
      byId: string | null;
      skillId: string | null;
    }
  /** An effect on a skill did nothing. `effect` is its name on the menu (7.1), or burn or poison when the skill says which. */
  | {
      type: "effectDidNothing";
      byId: string;
      skillId: string | null;
      targetId: string | null;
      effect: EffectName | DamageOverTimeLabel;
      reason: DidNothingReason;
    }
  /**
   * A creature's built-in effect went off: its class's own effect, or the healing a class gives its
   * team. The events that follow it, with the same `byId` and no `skillId`, say what it did.
   */
  | { type: "builtInEffect"; byId: string; effectId: string }
  /**
   * A creature's turn passed without a move. "stun": it lost the turn to Stun. "timedOut": its player did not
   * choose a move in time, in a live match (docs/design/pvp.md 1.1, `skipTurn` in skipped-turn.ts).
   */
  | { type: "turnLost"; creatureId: string; reason: "stun" | "timedOut" }
  /**
   * A round is over: everybody still standing has had a turn in it. What happens at the end of it comes after this
   * event: damage over time, Recovery, sudden death, and the effects that run out.
   */
  | { type: "roundEnded"; round: number }
  /** Sudden death damage at the end of a round (7.4). No shield absorbs it. */
  | { type: "suddenDeathDamage"; targetId: string; amount: number; healthLeft: number; defeated: boolean }
  /**
   * Damage over time at the end of a round. `byId` is the creature that put it there. `kind` says
   * whether it is burn or poison, and is left out when its skill does not.
   */
  | {
      type: "damageOverTime";
      kind?: DamageOverTimeLabel;
      byId: string;
      skillId: string | null;
      targetId: string;
      amount: number;
      absorbed: number;
      healthLost: number;
      healthLeft: number;
      defeated: boolean;
    }
  /** Recovery at the end of a round. `amount` is the Health really restored. */
  | { type: "recovery"; byId: string; skillId: string | null; targetId: string; amount: number; healthLeft: number }
  | { type: "ended"; winner: string };

/** A battle after something happened, and everything that happened, in order. */
export interface MoveResult {
  battle: Battle;
  events: BattleEvent[];
}

/**
 * A private copy of a battle that the rules may change while one move is worked out.
 * Nothing outside `packages/game-rules/src/battle/` should hold one: the functions other
 * code calls take a `Battle`, never change it, and hand back a new one.
 */
export interface WorkingFighter extends Fighter {
  effects: ActiveEffect[];
}
export interface WorkingBattle extends Battle {
  fighters: WorkingFighter[];
}

/** A copy of a battle that can be changed without changing the battle it came from. */
export function workingCopy(battle: Battle): WorkingBattle {
  return {
    ...battle,
    fighters: battle.fighters.map((fighter) => ({
      ...fighter,
      effects: fighter.effects.map((effect) => ({ ...effect })),
    })),
  };
}

export function fighterOf<B extends Battle>(battle: B, id: string): B["fighters"][number] {
  const fighter = battle.fighters.find((candidate) => candidate.id === id);
  if (!fighter) throw new Error(`No creature with id ${id} is in this battle.`);
  return fighter;
}

/** The creatures on one side that are still standing. */
export function living<B extends Battle>(battle: B, side: string): B["fighters"][number][] {
  return battle.fighters.filter((fighter) => fighter.side === side && !fighter.defeated);
}

export function otherSide(battle: Battle, side: string): string {
  return battle.sides[0] === side ? battle.sides[1] : battle.sides[0];
}

/** The effect of one kind on a creature, if it has it. */
export function effectOn(fighter: Fighter, kind: EffectKind): ActiveEffect | undefined {
  return fighter.effects.find((effect) => effect.kind === kind);
}

/** The side that has nobody left standing, if there is one. */
export function sideThatIsOut(battle: Battle): string | undefined {
  return battle.sides.find((side) => living(battle, side).length === 0);
}
