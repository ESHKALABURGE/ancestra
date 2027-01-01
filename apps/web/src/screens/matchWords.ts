import type { BodyPart, CreatureSkill, SkillEffect } from "../../../../packages/contracts/src/index.ts";
import {
  PLAIN_ATTACK_ID,
  type BattleEvent,
  type DidNothingReason,
  type EffectKind,
  type RemovedReason,
} from "../../../../packages/game-rules/src/battle/state.ts";
import { creatureName } from "./creatureName";
import { skillPhrase, withDescription, type SkillWordsToSay } from "./effectPhrase";

// Everything the PvP screens say about the battle inside a live match, in a player's words. Nothing here works
// anything out: each function only puts what the server sent into a sentence. The effects are the menu in
// docs/design/battle.md section 7, and they are called here what they are called there.
//
// A match's battle is the same battle as a wild fight. Its two sides are the two players, so every name here is
// given the words for each side ("Your", "Bea's") instead of knowing them.

/** A creature as the server sends it, as far as naming it goes. */
export interface NamedCreature {
  id: string;
  side: string;
  name?: string;
  className: string;
}

/** What a creature is called when the server names one the screen was not sent. It should never be seen. */
export const UNKNOWN_CREATURE = "A creature";

/**
 * What every creature in a battle is called, by its id: whose it is, its name or class, and its place on its
 * side, such as "Your Emberoth 1" or "Bea's Mossy (Thalune) 2". The place is always there, so two creatures of the
 * same class, or with the same name, on one side are never called the same. The server sends each side in order, and that order is the place.
 * `sideWords` is what each side is called, such as { A: "Your", B: "Bea's" }.
 */
export function creatureNames(creatures: readonly NamedCreature[], sideWords: Record<string, string>): Record<string, string> {
  const placed: Record<string, number> = {};
  const names: Record<string, string> = {};
  for (const creature of creatures) {
    const place = (placed[creature.side] = (placed[creature.side] ?? 0) + 1);
    names[creature.id] = `${sideWords[creature.side] ?? creature.side} ${creatureName(creature)} ${place}`;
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

/**
 * A "?" card: a skill the player has not discovered (battle.md 5.2). The server sends which body part it is on
 * and a key to tell the cards apart, and nothing about the skill: no id, no name and nothing it does.
 */
export interface HiddenCard {
  hidden: true;
  key: string;
  part: BodyPart;
}

/** True for a "?" card. Anything else is a card the player may read. */
export function isHiddenCard(card: object): card is HiddenCard {
  return "hidden" in card && card.hidden === true;
}

/** What stands in for the name of a skill the player has not discovered, and for what it does. */
export const UNDISCOVERED = "?";

/** A "?" card as a line: its body part and a question mark, such as "Crown: ?". */
export const hiddenCardWords = (card: HiddenCard, partNames: Record<BodyPart, string>) => `${partNames[card.part]}: ${UNDISCOVERED}`;

/** One of a creature's skills in a match as the server sends it, as far as saying it goes. */
export interface SkillCardToSay extends SkillWordsToSay {
  name: string;
  part: BodyPart | null;
  ex: boolean;
  target: CreatureSkill["target"];
  effects: readonly SkillEffect[];
}

/**
 * One skill card of a creature in a match as a line, starting with its body part. A card the player may read
 * says what the skill is called and what it does: "Arms: Lash (EX). Strike, strength 30. Target: one enemy.",
 * then the skill's own words. A skill they have not discovered shows only its part: "Crown: ?". `partNames` are the body
 * parts in a player's words.
 */
export function skillCardWords(card: SkillCardToSay | HiddenCard, partNames: Record<BodyPart, string>): string {
  if (isHiddenCard(card)) return hiddenCardWords(card, partNames);
  const part = card.part === null ? "" : `${partNames[card.part]}: `;
  return withDescription(
    `${part}${card.name}${card.ex ? " (EX)" : ""}. ${skillPhrase(card.effects)}. Target: ${TARGET_WORDS[card.target]}.`,
    card,
  );
}

/** One body part of a creature in a draft as the server sends it, as far as saying it goes. */
export interface DraftPartToSay {
  part: BodyPart;
  skill: ({ name: string; effects: readonly SkillEffect[] } & SkillWordsToSay) | null;
  ex: boolean;
}

/**
 * One body part of a creature in a draft as a line: "Arms: Lash (EX). Strike, strength 30." A skill the player
 * has not discovered shows only its part: "Crown: ?".
 */
export function draftPartWords(part: DraftPartToSay | HiddenCard, partNames: Record<BodyPart, string>): string {
  if (isHiddenCard(part)) return hiddenCardWords(part, partNames);
  if (!part.skill) return `${partNames[part.part]}: Unknown skill. This skill is missing from the game right now.`;
  return withDescription(
    `${partNames[part.part]}: ${part.skill.name}${part.ex ? " (EX)" : ""}. ${skillPhrase(part.skill.effects)}.`,
    part.skill,
  );
}

/** What a battle's events are put into words with: what each creature, each skill and each side is called. */
export interface BattleNames {
  /** What a creature is called, by its id in the battle. */
  creature: (id: string) => string;
  /** What a skill is called, or null for a skill no creature lists (the plain attack is one: it is not a gene). */
  skill: (skillId: string) => string | null;
  /** Whose team a side is, such as "Your" or "Bea's". */
  side: (side: string) => string;
}

/**
 * The names for a match's battle, from what the server sent: every creature, and every skill it listed for one
 * that the player may read. A "?" card names nothing.
 */
export function battleNames(
  creatures: readonly (NamedCreature & { skills: readonly ({ skillId: string; name: string } | HiddenCard)[] })[],
  sideWords: Record<string, string>,
): BattleNames {
  const names = creatureNames(creatures, sideWords);
  const skills = new Map<string, string>();
  for (const creature of creatures) {
    for (const card of creature.skills) if (!isHiddenCard(card)) skills.set(card.skillId, card.name);
  }
  return {
    creature: (id) => names[id] ?? UNKNOWN_CREATURE,
    skill: (skillId) => skills.get(skillId) ?? null,
    side: (side) => sideWords[side] ?? side,
  };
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
        : ` Its shield absorbed ${tidy(absorbed)}, so it lost ${tidy(hit.healthLost ?? 0)} Health.`;
  return `${shield} ${hit.defeated ? `${target} is defeated.` : `It has ${tidy(hit.healthLeft)} Health left.`}`;
}

/** An effect that has just landed or been renewed, with how long it lasts: "Shield 20 for 3 rounds". */
const landed = (kind: EffectKind, size: number, turns: number | null) =>
  turns === null ? effectWithSize(kind, size) : `${effectWithSize(kind, size)} for ${roundsWord(turns)}`;

/**
 * One thing that happened in a match's battle, as a sentence a player can read. Every kind of event the battle
 * rules send has one. The server has already worked everything out: this only puts it into words.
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
      return event.reason === "timedOut"
        ? `Time ran out, so ${names.creature(event.creatureId)}'s turn was skipped.`
        : `${names.creature(event.creatureId)} is stunned and lost its turn.`;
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
      return `The battle is over. ${names.side(event.winner)} team won.`;
    default: {
      // If the battle rules gain a kind of event, this line stops type checking until it has a sentence.
      const missing: never = event;
      return missing;
    }
  }
}
