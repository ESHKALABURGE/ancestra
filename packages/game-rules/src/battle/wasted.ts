// What a move would waste if it were played now: a weaker slow on a creature that has a stronger one, a heal at full
// Health, a stun on a creature that cannot be stunned yet.
//
// Nothing is judged here in a way of its own. The move is tried with the function that a real move goes through
// (`tryMove`), and what it says "did nothing" is the answer. So the warning before a move and what happens after it
// cannot disagree. It changes no rule and refuses no move.
import type { Random } from "../random";
import { tryMove } from "./battle";
import type { Battle, BattleEvent, BattleRules, LegalMove } from "./state";

type DidNothing = Extract<BattleEvent, { type: "effectDidNothing" }>;

/** One part of a skill that would do nothing, and the creature it would do nothing on. */
export interface WastedEffect {
  onId: string;
  effect: DidNothing["effect"];
  reason: DidNothing["reason"];
}

/** What a move would waste with one aim. */
export interface WastedAim {
  /** The creature it is aimed at, or null when the move takes no chosen target. */
  aimedAt: string | null;
  /** True when nothing else of the skill would do anything either. */
  whole: boolean;
  effects: WastedEffect[];
}

/** Nothing that only has a chance to happen is counted on, and no hit is lucky. */
const NO_LUCK: Random = () => 0.999999;

/** Every aim of a move of the creature whose turn it is that would waste something. Empty when none would. */
export function wastedBy(battle: Battle, { skillId, targets }: LegalMove, rules: BattleRules): WastedAim[] {
  return (targets ?? [null]).flatMap((aimedAt) => {
    const move = aimedAt === null ? { skillId } : { skillId, targetId: aimedAt };
    // What a class does by itself after a hit has no skill, and is not a part of this one.
    const did = tryMove(battle, move, rules, NO_LUCK).events.filter((event) => event.type !== "skillUsed" && "skillId" in event && event.skillId === skillId);
    const effects = did.flatMap((event): WastedEffect[] =>
      // A creature that the hit defeats needs no slow any more: that is a win and not a waste.
      event.type === "effectDidNothing" && event.targetId !== null && event.reason !== "targetDefeated"
        ? [{ onId: event.targetId, effect: event.effect, reason: event.reason }]
        : [],
    );
    return effects.length === 0 ? [] : [{ aimedAt, whole: did.every((event) => event.type === "effectDidNothing"), effects }];
  });
}
