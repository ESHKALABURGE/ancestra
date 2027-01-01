import type { FunctionReturnType } from "convex/server";
import type { api } from "../../../../convex/_generated/api";
import type { BodyPart, CreatureSkill, EncounterResult, SkillEffect } from "../../../../packages/contracts/src/index.ts";
import {
  PLAIN_ATTACK_ID,
  type BattleEvent,
  type DidNothingReason,
  type EffectKind,
  type RemovedReason,
} from "../../../../packages/game-rules/src/battle/state.ts";
import { creatureName } from "./creatureName";
import { skillPhrase, withDescription, type SkillWordsToSay } from "./effectPhrase";

// Everything the battle screen says about a fight, in a player's words. Nothing here works anything out: each
// function only puts what the server sent into a sentence. The effects are the menu in docs/design/battle.md
// section 7, and they are called here what they are called there.

/** A creature as the server sends it, as far as naming it goes. */
export interface NamedCreature {
  id: string;
  side: string;
  name?: string;
  className: string;
}

/** What each side is called, so the two sides are told apart in words and not only by where they sit. */
export const SIDE_WORDS: Record<string, string> = { player: "Your", wild: "Wild" };
/** What a creature is called when the server names one the screen was not sent. It should never be seen. */
export const UNKNOWN_CREATURE = "A creature";

/**
 * What every creature in a fight is called, by its id: its side, its name or class, and its place on its side, such
 * as "Your Emberoth 1", "Your Mossy (Emberoth) 1" or "Wild Thalune 2". The place is always there, so two creatures
 * of the same class, or with the same name, on one side are never called the same. The server sends each side in order, and that order is the place.
 * Of the wild side only a boss has a name, and there is one of it, so it is called by that name alone.
 */
export function creatureNames(creatures: readonly NamedCreature[]): Record<string, string> {
  const placed: Record<string, number> = {};
  const names: Record<string, string> = {};
  for (const creature of creatures) {
    const place = (placed[creature.side] = (placed[creature.side] ?? 0) + 1);
    names[creature.id] =
      creature.side === "wild" && creature.name ? creature.name : `${SIDE_WORDS[creature.side] ?? creature.side} ${creatureName(creature)} ${place}`;
  }
  return names;
}

/** A number with at most two decimal places, for showing only: 10.349 is shown as 10.35 and 110 stays 110. */
export const tidy = (amount: number) => Math.round(amount * 100) / 100;

const roundsWord = (rounds: number) => `${rounds} ${rounds === 1 ? "round" : "rounds"}`;

/** What each effect that can sit on a creature is called (battle.md 7.1). */
export const EFFECT_NAMES: Record<EffectKind, string> = {
  shield: "Shield",
  recovery: "Recovery",
  damageOverTime: "Damage over time",
  burn: "Burn",
  poison: "Poison",
  stun: "Stun",
  provoke: "Provoke",
  speedUp: "Speed up",
  speedDown: "Speed down",
  invisible: "Invisible",
  empower: "Empower",
  expose: "Expose",
};

type Fight = Exclude<NonNullable<FunctionReturnType<typeof api.battles.view>>, { status: "notStarted" }>;
type ChangeCause = NonNullable<Extract<Fight["creatures"][number]["skills"][number], { hidden?: false }>["changed"]>["causes"][number];

/** Why a number on a card is not the creature's normal one: "Empower +20%, from Warm Up". */
export function causeWords(cause: ChangeCause): string {
  const by = `${cause.percent < 0 ? "-" : "+"}${tidy(Math.abs(cause.percent))}%`;
  switch (cause.kind) {
    case "empower":
      return `${EFFECT_NAMES.empower} ${by}${cause.skill ? `, from ${cause.skill}` : ""}`;
    case "combo":
      return `${EFFECT_NAMES[cause.has]} ${by}${cause.skill ? `, from ${cause.skill}` : ""}`;
    case "classEffect":
      return `${builtInName(cause.effectId)} ${by}`;
    case "region":
      return `This region ${by}`;
  }
}

/** An effect with its size, such as "Shield 20" or "Speed down 20%". The server says what the size means. */
function effectWithSize(kind: EffectKind, size: number): string {
  switch (kind) {
    case "shield":
      return `Shield ${tidy(size)}`;
    case "recovery":
      return `Recovery ${tidy(size)} each round`;
    case "damageOverTime":
    case "burn":
    case "poison":
      return `${EFFECT_NAMES[kind]} ${tidy(size)} each round`;
    case "speedUp":
    case "speedDown":
    case "empower":
    case "expose":
      return `${EFFECT_NAMES[kind]} ${tidy(size)}%`;
    case "stun":
    case "provoke":
    case "invisible":
      return EFFECT_NAMES[kind];
    default: {
      // If the battle rules gain an effect, this line stops type checking until the effect has words.
      const missing: never = kind;
      return missing;
    }
  }
}

/** One effect that is on a creature right now, such as "Shield 20, 2 rounds left", "Stunned" or "Speed down 20%, 1 round left". */
export function effectOnCreature(effect: { kind: EffectKind; size: number; turnsLeft: number | null }): string {
  if (effect.kind === "stun") return "Stunned";
  const words = effectWithSize(effect.kind, effect.size);
  return effect.turnsLeft === null ? words : `${words}, ${roundsWord(effect.turnsLeft)} left`;
}

/** Everything on a creature as one line. */
export function effectsOnCreature(effects: readonly { kind: EffectKind; size: number; turnsLeft: number | null }[]): string {
  return effects.length === 0 ? "Nothing on it." : `On it: ${effects.map(effectOnCreature).join("; ")}.`;
}

/** Who a skill is aimed at. */
export const TARGET_WORDS: Record<CreatureSkill["target"], string> = {
  oneEnemy: "one enemy",
  allEnemies: "all enemies",
  oneAlly: "one ally",
  allAllies: "all allies",
  self: "itself",
};

/** What each effect on the menu is called when a skill's effect did nothing (battle.md 7.1). */
const MENU_NAMES: Record<Extract<BattleEvent, { type: "effectDidNothing" }>["effect"], string> = {
  strike: "Strike",
  sweep: "Sweep",
  flurry: "Flurry",
  heal: "Heal",
  shield: "Shield",
  recovery: "Recovery",
  damageOverTime: "Damage over time",
  burn: "Burn",
  poison: "Poison",
  stun: "Stun",
  provoke: "Provoke",
  speed: "Speed up or down",
  invisible: "Invisible",
  cleanse: "Cleanse",
  empowerExpose: "Empower or expose",
  mana: "Mana",
};

/** Why an effect did nothing. `target` is the name of the creature it was meant for. */
const DID_NOTHING: Record<DidNothingReason, (target: string) => string> = {
  cannotBeStunnedYet: (target) => `${target} cannot be stunned again until it has taken a turn`,
  lastTargetable: (target) => `${target} is the last creature on its side that can be targeted`,
  mustBeSeenFirst: (target) => `${target} must be seen for a full turn of its own before it can hide again`,
  strongerAlreadyThere: (target) => `${target} already has a stronger one`,
  nothingToRemove: (target) => `${target} has nothing harmful on it`,
  fullHealth: (target) => `${target} is at full Health`,
  fullMana: (target) => `${target} already has full mana`,
  targetDefeated: (target) => `${target} was already defeated`,
  noEnemyChosen: () => "it needs an enemy, and no enemy was chosen",
};

/** Why an effect left a creature before its timer ran out. `effect` is its name and `target` the creature it was on. */
const REMOVED: Record<RemovedReason, (effect: string, target: string) => string> = {
  cleansed: (effect, target) => `${effect} was cleansed from ${target}.`,
  cancelled: (effect, target) => `${effect} on ${target} was cancelled. Invisible and Provoke cannot be on the same creature.`,
  usedUp: (effect, target) => `${effect} on ${target} is used up.`,
  lastTargetable: (effect, target) =>
    `${effect} on ${target} ended, because it is the last creature on its side that can be targeted.`,
};

/** What a fight's events are put into words with: what each creature and each skill is called. */
export interface BattleNames {
  /** What a creature is called, by its id in the battle. */
  creature: (id: string) => string;
  /** What a skill is called, or null for a skill no creature lists (the plain attack is one: it is not a gene). */
  skill: (skillId: string) => string | null;
}

/**
 * A skill card as the server sends it, as far as naming it goes: one the player may read, or a "?" card for a
 * skill they have not discovered, which has no id and no name (battle.md 5.2).
 */
export type NamedSkill = { hidden?: false; skillId: string; name: string } | { hidden: true };

/**
 * The names for a fight, from what the server sent: every creature, and every skill it listed for one that
 * the player may read. A "?" card names nothing.
 */
export function battleNames(creatures: readonly (NamedCreature & { skills: readonly NamedSkill[] })[]): BattleNames {
  const names = creatureNames(creatures);
  const skills = new Map(
    creatures.flatMap((creature) => creature.skills.flatMap((skill) => (skill.hidden ? [] : [[skill.skillId, skill.name] as const]))),
  );
  return { creature: (id) => names[id] ?? UNKNOWN_CREATURE, skill: (skillId) => skills.get(skillId) ?? null };
}

/** What stands in for the name of a skill the player has not discovered, and for what it does (battle.md 5.2). */
export const UNDISCOVERED = "?";

/** One of a creature's skill cards as the server sends it: one the player may read, or a "?" card. */
export type SkillCardToSay =
  | ({ hidden?: false; name: string; part: BodyPart | null; ex: boolean; target: CreatureSkill["target"]; effects: readonly SkillEffect[] } & SkillWordsToSay)
  | { hidden: true; part: BodyPart };

/**
 * One skill card of a creature as a line, starting with its body part. A card the player may read says what the
 * skill is called and what it does: "Arms: Lash (EX). Strike, strength 30. Target: one enemy.", then the skill's
 * own words. A skill they have not discovered shows only its part: "Crown: ?". `partNames` are the body parts in
 * a player's words.
 */
export function skillCardWords(card: SkillCardToSay, partNames: Record<BodyPart, string>): string {
  const part = card.part === null ? "" : `${partNames[card.part]}: `;
  if (card.hidden) return `${part}${UNDISCOVERED}`;
  return withDescription(
    `${part}${card.name}${card.ex ? " (EX)" : ""}. ${skillPhrase(card.effects)}. Target: ${TARGET_WORDS[card.target]}.`,
    card,
  );
}

/** A class's own effect is sent as a name in lower case with dashes, such as "venom-touch". This reads "Venom Touch". */
const builtInName = (effectId: string) =>
  effectId
    .split("-")
    .filter((word) => word !== "")
    .map((word) => word[0].toUpperCase() + word.slice(1))
    .join(" ");

/** What follows "took N damage": what a shield absorbed, then what is left or that the creature is defeated. */
function afterDamage(target: string, hit: { amount: number; absorbed?: number; healthLost?: number; healthLeft: number; defeated: boolean }) {
  const absorbed = hit.absorbed ?? 0;
  const shield =
    absorbed <= 0
      ? ""
      : absorbed >= hit.amount
        ? " Its shield absorbed all of it."
        : ` Its shield absorbed ${tidy(absorbed)}, so it lost ${tidy(hit.healthLost ?? hit.amount - absorbed)} Health.`;
  return `${shield} ${hit.defeated ? `${target} is defeated.` : `It has ${tidy(hit.healthLeft)} Health left.`}`;
}

/** An effect that has just landed or been renewed, with how long it lasts: "Shield 20 for 3 rounds". */
const landed = (kind: EffectKind, size: number, turns: number | null) =>
  turns === null ? effectWithSize(kind, size) : `${effectWithSize(kind, size)} for ${roundsWord(turns)}`;

/**
 * One thing that happened in a fight, as a sentence a player can read. Every kind of event the battle rules
 * send has one. The server has already worked everything out: this only puts it into words.
 */
export function eventSentence(event: BattleEvent, names: BattleNames): string {
  switch (event.type) {
    case "skillUsed": {
      const skill = names.skill(event.skillId) ?? "a skill";
      const used = event.skillId === PLAIN_ATTACK_ID ? "its plain attack" : `${skill}${event.ex ? " (EX)" : ""}`;
      const on = event.targetId === null ? "" : ` on ${names.creature(event.targetId)}`;
      return `${names.creature(event.byId)} used ${used}${on}.`;
    }
    case "damage": {
      const target = names.creature(event.targetId);
      return `${event.lucky ? "Lucky hit! " : ""}${target} was hit for ${tidy(event.amount)} damage.${afterDamage(target, event)}`;
    }
    case "heal": {
      const target = names.creature(event.targetId);
      return `${target} was healed for ${tidy(event.amount)} Health. It has ${tidy(event.healthLeft)} Health now.`;
    }
    case "manaGained":
      return `${names.creature(event.targetId)} gained ${event.amount} mana. It has ${event.manaLeft} mana now.`;
    case "rested":
      return event.amount === 0
        ? `${names.creature(event.creatureId)} rested. Its mana was already full.`
        : `${names.creature(event.creatureId)} rested and gained ${event.amount} mana. It has ${event.manaLeft} mana now.`;
    case "effectApplied": {
      const target = names.creature(event.targetId);
      if (event.effect === "stun") return `${target} is stunned and will lose its next turn.`;
      return `${target} now has ${landed(event.effect, event.size, event.turns)}.`;
    }
    case "effectRefreshed": {
      const target = names.creature(event.targetId);
      return `${target} already had ${EFFECT_NAMES[event.effect]}. The stronger one stays: ${landed(event.effect, event.size, event.turns)}.`;
    }
    case "effectExpired":
      return `${EFFECT_NAMES[event.effect]} on ${names.creature(event.targetId)} wore off.`;
    case "effectRemoved":
      return REMOVED[event.reason](EFFECT_NAMES[event.effect], names.creature(event.targetId));
    case "effectDidNothing": {
      const target = event.targetId === null ? "the target" : names.creature(event.targetId);
      return `${MENU_NAMES[event.effect]} did nothing: ${DID_NOTHING[event.reason](target)}.`;
    }
    case "builtInEffect":
      return `${names.creature(event.byId)}'s own effect went off: ${builtInName(event.effectId)}.`;
    case "turnLost":
      return `${names.creature(event.creatureId)} is stunned and lost its turn.`;
    case "roundEnded":
      return `Round ${event.round} ends.`;
    case "suddenDeathDamage": {
      const target = names.creature(event.targetId);
      return `Sudden death: ${target} took ${tidy(event.amount)} damage.${afterDamage(target, event)}`;
    }
    case "damageOverTime": {
      const target = names.creature(event.targetId);
      const damage = event.kind ? `${event.kind} damage` : "damage over time";
      return `${target} took ${tidy(event.amount)} ${damage}.${afterDamage(target, event)}`;
    }
    case "recovery": {
      const target = names.creature(event.targetId);
      return `${target} recovered ${tidy(event.amount)} Health. It has ${tidy(event.healthLeft)} Health now.`;
    }
    case "ended":
      return event.winner === "player" ? "The fight is over. Your team won." : "The fight is over. The wild creatures won.";
    default: {
      // If the battle rules gain a kind of event, this line stops type checking until it has a sentence.
      const missing: never = event;
      return missing;
    }
  }
}

/** How a fight ended, in plain words. The server says how it ended and why; this only words it. */
export function resultWords(result: EncounterResult | null, endedBy: "played" | "reset" | null): string {
  if (result === "win") return "You won.";
  if (result === "fled") return "You ran away. You stay where you are.";
  if (result === "loss") {
    return endedBy === "reset"
      ? "This fight was still going at your daily reset, so it ended as a loss. You woke up at an entrance of this map."
      : "You lost, and woke up at an entrance of this map.";
  }
  return "The fight is over.";
}

/** What the server says about running away: whether the player can pay for it now, and what it costs. */
export interface RunAwayToSay {
  offered: boolean;
  energy: number;
}

/** What running away costs, or why it is not offered. The numbers are the server's: nothing is worked out here. */
export const runAwayWords = ({ offered, energy }: RunAwayToSay): string =>
  offered
    ? `Running away costs ${tidy(energy)} energy.`
    : `You cannot run away: it costs ${tidy(energy)} energy, and you do not have enough. You can still fight on.`;

/** What entering a boss fight costs, as the server reports it. */
export interface EntryCostToSay {
  energy: number;
  canPay: boolean;
  /** When the player's next day starts, if they have had today's fight with this boss. */
  opensAgainAt?: string;
  /** Why it is not open to this player yet, with the total level it needs. */
  lockedReason?: string;
}

/**
 * What a boss fight costs to enter, said before the player presses Fight (docs/design/battle.md section 3.3).
 * The cost, and whether the player can pay it or must wait, are the server's: nothing is worked out here.
 */
export function entryCostWords({ energy, canPay, opensAgainAt, lockedReason }: EntryCostToSay): string {
  if (lockedReason !== undefined) return lockedReason;
  if (opensAgainAt !== undefined) {
    return `You fought this boss today. You can again from ${opensAgainAt}.`;
  }
  const cost = `It costs ${tidy(energy)} energy`;
  return canPay ? `${cost}, win or lose.` : `${cost}. You do not have that much yet.`;
}

/** What marks the boss among the wild creatures of a boss fight. */
export const BOSS_WORD = "Boss";

/** What one gene earned toward EX from a win, as the server reports it. */
export interface ExAwardToSay {
  creatureId: string;
  skillId: string;
  points: number;
  exPoints: number;
  exPointsNeeded: number;
  becameEx: boolean;
}

/**
 * One line of the result for a gene that earned EX points. `partName` is the body part in a player's words.
 * The numbers are the server's: nothing is worked out here.
 */
export function exAwardSentence(award: ExAwardToSay, partName: string, names: BattleNames): string {
  const skill = names.skill(award.skillId);
  const gene = `${names.creature(award.creatureId)}'s ${partName} skill${skill ? `, ${skill},` : ""}`;
  const points = `${tidy(award.points)} EX ${award.points === 1 ? "point" : "points"}`;
  if (award.becameEx) return `${gene} earned ${points} and is now EX.`;
  return `${gene} earned ${points}. It has ${tidy(award.exPoints)} of ${tidy(award.exPointsNeeded)}.`;
}
