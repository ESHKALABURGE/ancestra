// The effects that sit on a creature for a while, and the rules for putting them there and
// taking them away. The rules are in docs/design/battle.md section 7.3. Section numbers below point there.
//
// Other code puts an effect on a creature with `applyEffect`. It never changes the battle it is given.
// The functions that take a `WorkingBattle` are for the other files in this folder: they change the
// private copy that one move is worked out on.
import type { SkillEffect } from "../../../contracts/src/index.ts";
import type { Random } from "../random";
import type { EffectName } from "../skills";
import { adjustedDamage, type DamageAdjustment, type HitToAdjust } from "./damage";
import { STRENGTH_MEANINGS } from "./settings";
import {
  DAMAGE_OVER_TIME_KINDS,
  effectOn,
  fighterOf,
  HARMFUL_EFFECTS,
  living,
  workingCopy,
  type ActiveEffect,
  type Battle,
  type BattleEvent,
  type BattleRules,
  type BuiltInEffect,
  type DamageOverTimeLabel,
  type DidNothingReason,
  type EffectKind,
  type Fighter,
  type MoveResult,
  type RemovedReason,
  type WorkingBattle,
  type WorkingFighter,
} from "./state";
import { changeSpeed, defeat } from "./turn-order";

/** An effect about to be put on a creature. */
export interface NewEffect {
  kind: EffectKind;
  /** How strong it is. What the number means for each kind is on `ActiveEffect.size`. Use 0 for Stun, Provoke and Invisible. */
  size: number;
  /** How many of the creature's own turns it lasts. Nothing for Stun. */
  turns: number | null;
  /** The creature that is putting it there. */
  byId: string;
  /** The skill that is putting it there. Nothing when the rules themselves do (a class effect, say). */
  skillId: string | null;
}

/** The name on the menu (7.1) of each effect that can sit on a creature. Burn and poison keep their own. */
const MENU_NAMES: Record<EffectKind, EffectName | DamageOverTimeLabel> = {
  shield: "shield",
  recovery: "recovery",
  damageOverTime: "damageOverTime",
  burn: "burn",
  poison: "poison",
  stun: "stun",
  provoke: "provoke",
  speedUp: "speed",
  speedDown: "speed",
  invisible: "invisible",
  empower: "empowerExpose",
  expose: "empowerExpose",
};

/**
 * Puts an effect on a creature, following every rule in 7.3: no stacking, Stun's no-repeat rule,
 * and the Invisible and Provoke rules. The battle passed in is not changed.
 *
 * This is the one way to put an effect on a creature from outside a move. Inside one, a skill and
 * a creature's built-in effect (`runBuiltIn`) both land theirs through the same rules.
 */
export function applyEffect(battle: Battle, targetId: string, effect: NewEffect, rules: BattleRules): MoveResult {
  const working = workingCopy(battle);
  const events: BattleEvent[] = [];
  landEffect(working, targetId, effect, rules, events);
  return { battle: working, events };
}

/**
 * Turns a lingering effect on a skill into the effect that would land on one target.
 * Returns nothing for the effects that happen at once: Strike, Sweep, Flurry, Heal and Cleanse.
 */
export function newEffectFrom(
  effect: SkillEffect,
  by: Fighter,
  target: Fighter,
  skillId: string | null,
  battle: Battle,
  rules: BattleRules,
  random: Random,
): NewEffect | null {
  const from = { byId: by.id, skillId };
  const { points, pointsEachTurn } = STRENGTH_MEANINGS;
  switch (effect.effect) {
    case "shield":
      return { kind: "shield", size: points(effect.strength), turns: effect.turns, ...from };
    case "recovery":
      return { kind: "recovery", size: pointsEachTurn(effect.strength, effect.turns), turns: effect.turns, ...from };
    case "damageOverTime": {
      // Worked out once, as it lands: the formula and every bonus, with no chance and no luck. The total is
      // shared equally between its turns (creatures.md 6.4).
      const { adjusted } = adjustedDamage({ attacker: by, target, battle, skillId: skillId ?? "", strength: effect.strength }, rules, random);
      return { kind: effect.kind ?? "damageOverTime", size: pointsEachTurn(adjusted, effect.turns), turns: effect.turns, ...from };
    }
    case "stun":
      return { kind: "stun", size: 0, turns: null, ...from };
    case "provoke":
      return { kind: "provoke", size: 0, turns: effect.turns, ...from };
    case "speed":
      return {
        kind: effect.direction === "up" ? "speedUp" : "speedDown",
        size: effect.strength,
        turns: effect.turns,
        ...from,
      };
    case "invisible":
      return { kind: "invisible", size: 0, turns: rules.settings.invisibleTurns, ...from };
    case "empowerExpose":
      return { kind: effect.kind, size: effect.strength, turns: effect.turns, ...from };
    default:
      return null;
  }
}

/** Empower: the attacker deals more damage. The first damage adjustment. */
export const empowerAdjustment: DamageAdjustment = Object.assign(
  ({ attacker }: HitToAdjust) => STRENGTH_MEANINGS.shareFor(effectOn(attacker, "empower")?.size ?? 0),
  {
    cause: ({ attacker }: HitToAdjust) => {
      const { byId = attacker.id, skillId = null } = effectOn(attacker, "empower") ?? {};
      return { kind: "empower" as const, byId, skillId };
    },
  },
);

/** Expose: the target takes more damage. The second damage adjustment. */
export const exposeAdjustment: DamageAdjustment = ({ target }) =>
  STRENGTH_MEANINGS.shareFor(effectOn(target, "expose")?.size ?? 0);

/** The damage adjustments the skill effects themselves bring. Later cards add theirs after these. */
export const EFFECT_DAMAGE_ADJUSTMENTS: readonly DamageAdjustment[] = [empowerAdjustment, exposeAdjustment];

/** True when enemies may choose this creature as a target. */
export function canBeTargeted(fighter: Fighter): boolean {
  return !fighter.defeated && effectOn(fighter, "invisible") === undefined;
}

/**
 * The effect already on a creature that counts as the same as a new one of this kind, for the no-stacking
 * rule (7.3). That is one of the same kind. Damage over time with no label also counts as the same as a burn
 * or a poison, whichever of the two lands first, so a creature never carries more than two of them. If it
 * lands on a creature that has both, it meets the stronger one.
 */
function sameEffectOn(fighter: Fighter, kind: EffectKind): ActiveEffect | undefined {
  const same = effectOn(fighter, kind);
  if (same || !DAMAGE_OVER_TIME_KINDS.includes(kind)) return same;
  if (kind !== "damageOverTime") return effectOn(fighter, "damageOverTime");
  const [burn, poison] = [effectOn(fighter, "burn"), effectOn(fighter, "poison")];
  return burn && poison ? (poison.size > burn.size ? poison : burn) : (burn ?? poison);
}

/**
 * Puts an effect on a creature in a working battle. Returns true when it landed or refreshed the one already there,
 * and false when it did nothing, as when a stronger one is already there.
 */
export function landEffect(
  working: WorkingBattle,
  targetId: string,
  effect: NewEffect,
  rules: BattleRules,
  events: BattleEvent[],
): boolean {
  const target = fighterOf(working, targetId);
  if (!Number.isFinite(effect.size) || effect.size < 0) throw new Error("An effect needs a size of zero or more.");
  const turnsMakeSense =
    effect.kind === "stun" ? effect.turns === null : effect.turns !== null && Number.isInteger(effect.turns) && effect.turns >= 1;
  if (!turnsMakeSense) throw new Error("An effect lasts a whole number of turns, one or more. Only Stun has none.");
  const from = { byId: effect.byId, skillId: effect.skillId };
  const nothing = (reason: DidNothingReason) => {
    events.push({ type: "effectDidNothing", ...from, targetId, effect: MENU_NAMES[effect.kind], reason });
    return false;
  };
  if (target.defeated) return nothing("targetDefeated");
  // No stacking: a weaker one changes nothing, so a small poison can never keep a big one going (7.3, #361).
  const existing = sameEffectOn(target, effect.kind);
  if (existing && effect.size < existing.size) return nothing("strongerAlreadyThere");

  if (effect.kind === "stun") {
    // A stunned creature cannot be stunned again until it has taken a real turn.
    if (target.cannotBeStunned || effectOn(target, "stun")) return nothing("cannotBeStunnedYet");
    target.cannotBeStunned = true;
  }
  if (effect.kind === "invisible") {
    // Rule 2: it must be targetable for one full turn of its own before it can be invisible again.
    if (effectOn(target, "invisible") || target.turnsUntilItCanHide > 0) return nothing("mustBeSeenFirst");
    // Rule 1: the last targetable creature on a side cannot become invisible.
    const others = living(working, target.side).filter((ally) => ally.id !== target.id && canBeTargeted(ally));
    if (others.length === 0) return nothing("lastTargetable");
    // Rule 4: Invisible and Provoke cancel each other.
    if (effectOn(target, "provoke")) removeEffect(working, target, "provoke", "cancelled", from, rules, events);
  }
  if (effect.kind === "provoke" && effectOn(target, "invisible")) {
    removeEffect(working, target, "invisible", "cancelled", from, rules, events);
  }

  // The turn an effect lands in does not count towards its timer.
  const countsFromNextTurn = working.actorId === target.id;
  if (!existing) {
    target.effects.push({ ...effect, turnsLeft: effect.turns, countsFromNextTurn });
    events.push({ type: "effectApplied", ...from, targetId, effect: effect.kind, size: effect.size, turns: effect.turns });
  } else {
    // A stronger one takes its place, and one just as strong restarts the timer, for whichever of the two is longer.
    const stays = effect.size > existing.size || (effect.turns ?? 0) >= (existing.turns ?? 0) ? effect : existing;
    Object.assign(existing, { ...stays, turnsLeft: stays.turns, countsFromNextTurn });
    events.push({ type: "effectRefreshed", ...from, targetId, effect: stays.kind, size: stays.size, turns: stays.turns });
  }
  if (effect.kind === "speedUp" || effect.kind === "speedDown") refreshSpeed(working, target, rules);
  return true;
}

/** Takes an effect off a creature before its timer has run out. */
export function removeEffect(
  working: WorkingBattle,
  fighter: WorkingFighter,
  kind: EffectKind,
  reason: RemovedReason,
  from: { byId: string; skillId: string | null } | null,
  rules: BattleRules,
  events: BattleEvent[],
): void {
  if (!effectOn(fighter, kind)) return;
  fighter.effects = fighter.effects.filter((effect) => effect.kind !== kind);
  events.push({
    type: "effectRemoved",
    targetId: fighter.id,
    effect: kind,
    reason,
    byId: from?.byId ?? null,
    skillId: from?.skillId ?? null,
  });
  if (kind === "invisible") {
    // Removed in the middle of its own turn, that turn is not a full turn of being targetable.
    const thisTurn = working.actorId === fighter.id ? 1 : 0;
    fighter.turnsUntilItCanHide = rules.settings.seenTurnsBeforeHidingAgain + thisTurn;
  }
  if (kind === "speedUp" || kind === "speedDown") refreshSpeed(working, fighter, rules);
}

/** Cleanse: removes every harmful effect from a creature. Returns how many it removed. */
export function cleanse(
  working: WorkingBattle,
  targetId: string,
  from: { byId: string; skillId: string | null },
  rules: BattleRules,
  events: BattleEvent[],
): number {
  const target = fighterOf(working, targetId);
  const harmful = target.effects.filter((effect) => HARMFUL_EFFECTS.includes(effect.kind));
  for (const effect of harmful) removeEffect(working, target, effect.kind, "cleansed", from, rules, events);
  return harmful.length;
}

/**
 * Runs a creature's built-in effect: says that it went off, then does each thing it asks for
 * through the same rules a skill goes through. This is the one way a built-in effect changes a battle.
 */
export function runBuiltIn(
  working: WorkingBattle,
  byId: string,
  builtIn: BuiltInEffect,
  rules: BattleRules,
  events: BattleEvent[],
): void {
  const from = { byId, skillId: null };
  events.push({ type: "builtInEffect", byId, effectId: builtIn.effectId });
  for (const action of builtIn.actions) {
    const { targetId } = action;
    if (action.do === "addEffect") {
      const { kind, size, turns } = action.effect;
      landEffect(working, targetId, { kind, size, turns, ...from }, rules, events);
      continue;
    }
    const target = fighterOf(working, targetId);
    const nothing = (reason: DidNothingReason) =>
      events.push({ type: "effectDidNothing", ...from, targetId, effect: action.do, reason });
    if (target.defeated) nothing("targetDefeated");
    else if (action.do === "cleanse") {
      if (cleanse(working, targetId, from, rules, events) === 0) nothing("nothingToRemove");
    } else {
      if (!Number.isFinite(action.amount) || action.amount < 0) throw new Error("A heal needs an amount of zero or more.");
      const amount = restore(target, action.amount);
      if (amount === 0) nothing("fullHealth");
      else events.push({ type: "heal", ...from, targetId, amount, healthLeft: target.health });
    }
  }
}

/**
 * The end of one of a creature's own turns, real or lost: every timer on it counts down, and an
 * effect whose timer runs out leaves. An effect that landed during this turn does not count it.
 */
export function countDownEffects(
  working: WorkingBattle,
  fighter: WorkingFighter,
  rules: BattleRules,
  events: BattleEvent[],
): void {
  if (fighter.turnsUntilItCanHide > 0) fighter.turnsUntilItCanHide -= 1;
  for (const effect of [...fighter.effects]) {
    if (effect.turnsLeft === null) continue;
    if (effect.countsFromNextTurn) {
      effect.countsFromNextTurn = false;
      continue;
    }
    effect.turnsLeft -= 1;
    if (effect.turnsLeft > 0) continue;
    fighter.effects = fighter.effects.filter((other) => other !== effect);
    events.push({ type: "effectExpired", targetId: fighter.id, effect: effect.kind });
    if (effect.kind === "invisible") fighter.turnsUntilItCanHide = rules.settings.seenTurnsBeforeHidingAgain;
    if (effect.kind === "speedUp" || effect.kind === "speedDown") refreshSpeed(working, fighter, rules);
  }
}

/** What one amount of damage did to a creature. */
export interface Harm {
  /** The part a shield took. */
  absorbed: number;
  /** What the creature's Health really went down by. */
  healthLost: number;
  healthLeft: number;
  defeated: boolean;
}

/**
 * Deals damage to a creature: a shield absorbs what it can, the rest comes off its Health, and a
 * creature at zero Health is defeated and leaves the turn order at once (1.1, step 7).
 * `describe` makes the event for the damage, so it is listed before anything the damage caused.
 */
export function harm(
  working: WorkingBattle,
  target: WorkingFighter,
  amount: number,
  options: { shieldsAbsorb: boolean },
  rules: BattleRules,
  events: BattleEvent[],
  describe: (harm: Harm) => BattleEvent,
): Harm {
  const shield = options.shieldsAbsorb ? effectOn(target, "shield") : undefined;
  const absorbed = shield ? Math.min(shield.size, amount) : 0;
  const healthLost = Math.min(target.health, amount - absorbed);
  target.health -= healthLost;
  target.defeated = target.health === 0;
  const result: Harm = { absorbed, healthLost, healthLeft: target.health, defeated: target.defeated };
  events.push(describe(result));

  if (shield) {
    shield.size -= absorbed;
    if (shield.size === 0 && !target.defeated) removeEffect(working, target, "shield", "usedUp", null, rules, events);
  }
  if (target.defeated) {
    target.effects = [];
    working.turnOrder = defeat(working.turnOrder, target.id);
    keepOneTargetable(working, target.side, rules, events);
  }
  return result;
}

/** Restores Health, never past full. Returns the Health really restored. */
export function restore(target: WorkingFighter, amount: number): number {
  const restored = Math.max(0, Math.min(amount, target.stats.health - target.health));
  target.health += restored;
  return restored;
}

/**
 * Invisible rule 1: a side must always have at least one creature that can be targeted.
 * If the only creatures left standing on a side are invisible, they all become visible.
 */
function keepOneTargetable(working: WorkingBattle, side: string, rules: BattleRules, events: BattleEvent[]): void {
  const standing = living(working, side);
  if (standing.some(canBeTargeted)) return;
  for (const fighter of standing) removeEffect(working, fighter, "invisible", "lastTargetable", null, rules, events);
}

/** Sets a creature's Speed from its normal Speed and the Speed effects on it. The lowest allowed Speed is held in `changeSpeed`. */
function refreshSpeed(working: WorkingBattle, fighter: Fighter, rules: BattleRules): void {
  const { shareFor } = STRENGTH_MEANINGS;
  const share = shareFor(effectOn(fighter, "speedUp")?.size ?? 0) - shareFor(effectOn(fighter, "speedDown")?.size ?? 0);
  working.turnOrder = changeSpeed(working.turnOrder, fighter.id, fighter.stats.speed * (1 + share), rules.turnOrder);
}
