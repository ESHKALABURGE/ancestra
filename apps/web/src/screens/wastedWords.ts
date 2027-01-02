// What a part of a skill that does nothing is called, before the move and after it. What is wasted is worked out by the
// server (packages/game-rules/src/battle/wasted.ts). Here are only the words.
import type { BattleEvent } from "../../../../packages/game-rules/src/battle/state.ts";
import type { WastedAim, WastedEffect } from "../../../../packages/game-rules/src/battle/wasted.ts";

type DidNothing = Extract<BattleEvent, { type: "effectDidNothing" }>;
export type { WastedAim };

const NAMES: Record<Exclude<DidNothing["effect"], "speed" | "empowerExpose">, string> = {
  strike: "Hit",
  sweep: "Hit",
  flurry: "Hit",
  heal: "Heal",
  shield: "Shield",
  recovery: "Regen",
  damageOverTime: "Burn",
  burn: "Burn",
  poison: "Poison",
  stun: "Stun",
  provoke: "Taunt",
  invisible: "Stealth",
  cleanse: "Cleanse",
  mana: "Mana",
};

/** What the effect is called on the stage. A change of Speed or damage is a good one on a friend and a bad one on an enemy. */
const nameOf = (effect: DidNothing["effect"], onFriend: boolean): string => {
  if (effect === "speed") return onFriend ? "Haste" : "Slow";
  if (effect === "empowerExpose") return onFriend ? "Empower" : "Expose";
  return NAMES[effect];
};

const WHY: Record<DidNothing["reason"], (effect: string) => string> = {
  strongerAlreadyThere: (effect) => `Has a stronger ${effect.toLowerCase()}`,
  cannotBeStunnedYet: () => "Just stunned",
  mustBeSeenFirst: () => "Just hidden",
  lastTargetable: () => "Last one in sight",
  nothingToRemove: () => "Nothing to cleanse",
  fullHealth: () => "Full Health",
  fullMana: () => "Full mana",
  targetDefeated: () => "Already defeated",
  noEnemyChosen: () => "No enemy chosen",
};

/** What rises off a creature when a part of a skill did nothing on it. Nothing for one that the same skill defeated. */
export const wastedPopup = ({ effect, reason }: Pick<DidNothing, "effect" | "reason">, onFriend: boolean): string | null =>
  reason === "targetDefeated" || reason === "noEnemyChosen" ? null : `${nameOf(effect, onFriend)} wasted`.toUpperCase();

/** What stands over a creature while a move is looked at. */
export interface WastedSign {
  what: string;
  why: string;
}

const list = (words: readonly string[]) => (words.length < 2 ? words.join("") : `${words.slice(0, -1).join(", ")} and ${words.at(-1)!}`);
const first = (text: string) => text.charAt(0).toUpperCase() + text.slice(1).toLowerCase();

/** For each creature, what of this move would do nothing on it. */
export function wastedSigns(wasted: readonly WastedAim[] | undefined, isFriend: (id: string) => boolean): Record<string, WastedSign> {
  const on = new Map<string, WastedEffect[]>();
  for (const { effects } of wasted ?? []) {
    for (const one of effects) {
      const known = on.get(one.onId) ?? [];
      // What a skill does for its user is the same for every aim.
      if (!known.some(({ effect }) => effect === one.effect)) on.set(one.onId, [...known, one]);
    }
  }
  return Object.fromEntries(
    [...on].map(([id, effects]) => {
      const names = effects.map(({ effect }) => nameOf(effect, isFriend(id)));
      const stronger = effects.filter(({ reason }) => reason === "strongerAlreadyThere").length;
      const why = [...new Set(effects.map(({ effect, reason }) => (reason === "strongerAlreadyThere" && stronger > 1 ? "Has stronger ones" : WHY[reason](nameOf(effect, isFriend(id))))))];
      return [id, { what: `${first(list(names))} wasted`, why: why.join(". ") }];
    }),
  );
}

/** True when the move would do nothing at all, whomever it is aimed at. */
export const doesNothing = ({ targets, wasted }: { targets: readonly string[] | null; wasted?: readonly WastedAim[] }): boolean =>
  (targets ?? [null]).length > 0 && (targets ?? [null]).every((target) => wasted?.some(({ aimedAt, whole }) => whole && aimedAt === target));
