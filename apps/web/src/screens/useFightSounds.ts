// What a fight sounds like, against wild creatures and against another player (#567). It listens to what the stage shows
// and plays along: the move as it winds up, each hit as it lands, whoever it strikes, a creature that falls, mana, Rest,
// and what a burn does. The sounds themselves are made in ui-kit/audio.
import { useEffect, useRef } from "react";
import {
  isCreatureClassId,
  isUndiscoveredSkillCard,
  playFall,
  playFightSound,
  playHurt,
  playMove,
  prepareMove,
  resolveAaaSkillVfx,
  soundEffects,
  vfxHitTimes,
  type AudioClassId,
  type Move,
  type ServerSkillMetadata,
  type SoundEffect,
  type SoundPart,
} from "../ui-kit";
import type { CastBeat } from "./BattleScreen";
import { resolveSkillVfxMeta } from "./battleScreenStyles";
import type { ManaGain, Playable, Ticks } from "./fightPlayback";

/** What the sound of a move needs of it. */
export type SoundingBeat = Pick<CastBeat, "key" | "skillId" | "artKey" | "partSlot" | "attackerId" | "targetIds" | "rootClassId" | "effectType" | "effectKind" | "rare" | "ultra" | "ex" | "popups"> & {
  /** Everything the skill does, when its card can be read. */
  effects?: readonly SoundEffect[];
};
interface Sounding extends Playable {
  classId: string;
  /** "player" and "wild", or "A" and "B". */
  side: string;
}
interface FightSounds {
  fightId: string | null;
  fx: SoundingBeat | null;
  /** The creatures as the stage shows them now. */
  shown: readonly Sounding[];
  gains: Readonly<Record<string, ManaGain>>;
  ticks: Ticks;
  events: readonly { type: string }[];
  /** The side of whoever watches. It stands on the left. */
  left: string;
}

const PLAIN_ATTACK = "plain-attack";
const classOf = (creature: Pick<Sounding, "classId"> | undefined): AudioClassId => {
  const key = creature?.classId.trim().toLowerCase() ?? "";
  return isCreatureClassId(key) ? key : "wanderyn";
};

/** The sound of a move that is on the stage. */
export function moveOfBeat(beat: Omit<SoundingBeat, "key" | "targetIds" | "popups" | "attackerId">, attacker: Pick<Sounding, "classId"> | undefined): Move {
  if (beat.skillId === PLAIN_ATTACK) return { plain: classOf(attacker) };
  return {
    seed: beat.skillId,
    classId: beat.rootClassId,
    part: beat.partSlot ?? null,
    effects: beat.effects?.length ? beat.effects : soundEffects([{ effect: beat.effectType, kind: beat.effectKind }]),
    rare: beat.rare,
    ...(beat.ultra ? { ultra: true } : {}),
    ex: beat.ex,
  };
}

/** The sound of a skill on a creature's card, the same one its move will have. Null for a card that cannot be read. */
export function moveOfCard(card: object, creatureClass: string): Move | null {
  if (isUndiscoveredSkillCard(card as { hidden?: boolean }) || !("skillId" in card) || !("effects" in card)) return null;
  const { skillId, part = null, ex = false, effects } = card as { skillId: string; part?: SoundPart | null; ex?: boolean; effects: Parameters<typeof soundEffects>[0] };
  const { rootClassId, rare, ultra } = resolveSkillVfxMeta(skillId, creatureClass, card as ServerSkillMetadata);
  return moveOfBeat({ skillId, partSlot: part, rootClassId, rare, ...(ultra ? { ultra: true } : {}), ex, effects: soundEffects(effects), effectType: "strike" }, undefined);
}

/** How often a move really hits one creature. */
const hitsOf = (popups: SoundingBeat["popups"]) => Math.max(1, ...Object.values(popups).map((list) => list.filter(({ tone }) => tone === "damage").length));

/** When the hits of a move land, on the same clock as the picture. */
export const hitTimesOf = (beat: Omit<SoundingBeat, "key" | "targetIds" | "attackerId">): number[] =>
  vfxHitTimes(resolveAaaSkillVfx({ skillId: beat.skillId, artKey: beat.artKey, rootClassId: beat.rootClassId, partSlot: beat.partSlot, rare: beat.rare, ultra: beat.ultra, effectType: beat.effectType, effectKind: beat.effectKind }), hitsOf(beat.popups));

/** Milliseconds between two creatures that the same move strikes: as the picture has it. */
const NEXT_TARGET = 74;
/** So many creatures are heard being struck at once. */
const MOST_STRUCK = 3;

export function useFightSounds({ fightId, fx, shown, gains, ticks, events, left }: FightSounds): void {
  const now = useRef({ shown, events });
  now.current = { shown, events };
  const sideOf = (creature: Sounding | undefined) => (creature ? (creature.side === left ? -1 : 1) : 0);
  const side = useRef(sideOf);
  side.current = sideOf;

  // Made before they are needed: every skill that can be seen, and the plain attack of everybody.
  const skillsKey = shown.map((creature) => `${creature.id}:${creature.skills.map((card) => ("skillId" in card ? `${String(card.skillId)}${"ex" in card && card.ex ? "+" : ""}` : "?")).join(",")}`).join(";");
  useEffect(() => {
    for (const creature of now.current.shown) {
      prepareMove({ plain: classOf(creature) });
      for (const card of creature.skills) {
        const move = moveOfCard(card, creature.classId);
        if (move) prepareMove(move);
      }
    }
  }, [skillsKey]);

  const played = useRef(0);
  useEffect(() => {
    if (!fx || fx.key === played.current) return;
    played.current = fx.key;
    const { shown: creatures } = now.current;
    const find = (id: string) => creatures.find((creature) => creature.id === id);
    const attacker = find(fx.attackerId);
    const hits = hitTimesOf(fx);
    const struck = fx.targetIds.filter((id) => fx.popups[id]?.some(({ tone }) => tone === "damage"));
    const reached = find(struck[0] ?? fx.targetIds[0] ?? fx.attackerId);
    const stops = [playMove(moveOfBeat(fx, attacker), { hits, from: side.current(attacker), to: side.current(reached) })];
    struck.slice(0, MOST_STRUCK).forEach((id, place) => stops.push(playHurt(classOf(find(id)), hits[0]! + 20 + place * NEXT_TARGET, side.current(find(id)))));
    const began = performance.now();
    // A move that is skipped before it lands is not heard landing. One that has landed may ring out.
    return () => {
      if (performance.now() - began < hits.at(-1)!) stops.forEach((stop) => stop());
    };
  }, [fx]);

  // Who has fallen, told once for each creature.
  const fallen = useRef<{ fight: string | null; ids: ReadonlySet<string> }>({ fight: null, ids: new Set() });
  const fallenNow = shown.filter(({ defeated }) => defeated);
  const fallenKey = fallenNow.map(({ id }) => id).join(" ");
  useEffect(() => {
    const before = fallen.current;
    fallen.current = { fight: fightId, ids: new Set(fallenKey.split(" ").filter(Boolean)) };
    // A fight that is opened again shows who had fallen before: nobody falls now.
    if (before.fight !== fightId) return;
    const fresh = now.current.shown.filter(({ id }) => fallen.current.ids.has(id) && !before.ids.has(id));
    fresh.slice(0, 2).forEach((creature) => playFall(classOf(creature), side.current(creature)));
  }, [fightId, fallenKey]);

  const heardGain = useRef(gains);
  useEffect(() => {
    const before = heardGain.current;
    heardGain.current = gains;
    const fresh = Object.entries(gains).filter(([id, gain]) => before[id]?.key !== gain.key);
    if (fresh.length === 0) return;
    const { shown: creatures, events: all } = now.current;
    const [id] = fresh[0]!;
    const creature = creatures.find((one) => one.id === id);
    // Rest is a gain too. It is the one that leaves the bar as the event of it says.
    const rested = all.some((event) => event.type === "rested" && "creatureId" in event && event.creatureId === id && "manaLeft" in event && event.manaLeft === creature?.mana && "amount" in event && event.amount === gains[id]!.amount);
    playFightSound(rested ? "rest" : "mana", side.current(creature));
  }, [gains]);

  const heardTicks = useRef(ticks);
  useEffect(() => {
    const before = heardTicks.current;
    heardTicks.current = ticks;
    for (const [id, tick] of Object.entries(ticks)) {
      if (before[id]?.key === tick.key || tick.list.length === 0) continue;
      const kind = tick.list[0]!.kind;
      playFightSound(kind === "burn" ? "burnTick" : kind === "poison" ? "poisonTick" : "hurtTick", side.current(now.current.shown.find((one) => one.id === id)));
    }
  }, [ticks]);
}
