// What each creature on the stage does with its body, worked out from the move that is being played (docs/design/art-rig.md §4).
// It looks at the part and the kind of effect of a skill, never at its name, so a new skill needs nothing here.
import type { Act, BattleEffectType, MoveKind, Stance, Way } from "../ui-kit";
import type { BodyPartSlot } from "../ui-kit/creatureRegistry";
import type { Ticks } from "./fightPlayback";

/** What is needed to know of the move that is on the stage. Both kinds of fight have it. */
export interface PlayedMove {
  key: number;
  attackerId: string;
  targetIds: readonly string[];
  partSlot?: BodyPartSlot | null;
  effectType: BattleEffectType;
  effectKind?: string;
  shake: "none" | "light" | "medium" | "heavy";
  impactMs: number;
  popups: Readonly<Record<string, readonly { tone: string }[]>>;
}

export interface Mover {
  id: string;
  side: "player" | "wild";
  health: number;
  fullHealth: number;
  defeated: boolean;
  effects: readonly { kind: string }[];
}

const damageOn = (fx: PlayedMove, id: string): number => fx.popups[id]?.filter(({ tone }) => tone === "damage").length ?? 0;

const HELPS: Partial<Record<BattleEffectType, MoveKind>> = {
  heal: "mend",
  recovery: "mend",
  cleanse: "mend",
  mana: "mend",
  shield: "guard",
  speed: "rouse",
  empowerExpose: "rouse",
  invisible: "hide",
  provoke: "taunt",
};

/** What kind of move it is: a blow when it hurts somebody, otherwise good for its own side or bad for the other. */
export function moveKind(fx: PlayedMove, creatures: readonly Mover[]): MoveKind {
  const side = creatures.find(({ id }) => id === fx.attackerId)?.side;
  const foes = fx.targetIds.filter((id) => creatures.some((creature) => creature.id === id && creature.side !== side));
  const hurt = foes.filter((id) => damageOn(fx, id) > 0);
  if (hurt.length > 1 || (hurt.length === 1 && fx.effectType === "sweep")) return "sweep";
  if (hurt.length === 1) return fx.effectType === "flurry" || damageOn(fx, hurt[0]) > 1 ? "flurry" : "strike";
  const help = HELPS[fx.effectType];
  // Calling the foes to itself is good for its own side, even when they are the ones who feel it.
  if (help === "taunt" || (help && foes.length === 0)) return help;
  if (foes.length > 0) return "hex";
  // Nobody was reached, or nobody knows what it does: a blow that missed.
  return fx.targetIds.length === 0 ? "strike" : "mend";
}

/** How hard a blow pushes. The stage shakes along with it. */
const FORCE = { none: 0.8, light: 0.9, medium: 1.1, heavy: 1.3 };
/** The winners wait until the last blow is over, and jump one after the other. */
const CHEER = { after: 100, apart: 110 };

/** How a creature stands now. */
export function stanceOf({ defeated, health, fullHealth, effects }: Mover): Stance {
  if (defeated) return "down";
  if (effects.some(({ kind }) => kind === "stun")) return "stunned";
  return health <= fullHealth * 0.25 ? "weary" : "calm";
}

/** What a creature does, or what is done to it, right now. Its key is new each time, so that it is played once. */
export function actOf(
  creature: Mover,
  { fx, creatures, resting, ticks, slot, ways }: { fx: PlayedMove | null; creatures: readonly Mover[]; resting?: { key: number; id: string } | null; ticks?: Ticks; slot: number; ways?: Readonly<Record<string, Way>> },
): Act | null {
  const { id, side } = creature;
  if (fx) {
    const { key, impactMs: at } = fx;
    const toward = ways?.[id];
    if (fx.attackerId === id) return { key: `move-${key}`, name: "move", at, kind: moveKind(fx, creatures), part: fx.partSlot ?? null, ...(toward && { toward }) };
    if (fx.targetIds.includes(id)) {
      const hits = damageOn(fx, id);
      if (hits > 0) return { key: `hurt-${key}`, name: "hurt", at, hits, force: FORCE[fx.shake], ...(toward && { toward }) };
      const isFriend = creatures.find((one) => one.id === fx.attackerId)?.side === side;
      return { key: `felt-${key}`, name: isFriend ? "blessed" : "hexed", at };
    }
    return null;
  }
  if (resting?.id === id) return { key: `rest-${resting.key}`, name: "rest", at: 0 };
  const foes = creatures.filter((other) => other.side !== side);
  // Only whoever watches sees its own creatures jump. Nobody jumps for joy over them.
  if (side === "player" && !creature.defeated && foes.length > 0 && foes.every(({ defeated }) => defeated)) return { key: "won", name: "cheer", at: CHEER.after + slot * CHEER.apart };
  const tick = ticks?.[id];
  return tick ? { key: `tick-${tick.key}`, name: "flinch", at: 0 } : null;
}
