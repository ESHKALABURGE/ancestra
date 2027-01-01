// Plays the sounds of a fight and of the big moments (#567). What they are made of is in skillSound.ts and momentSound.ts.
import { momentSound, type MomentSound } from "./momentSound";
import { fallSound, fightSound, hurtSound, plainSound, skillSound, type FightSound, type SkillSound, type SkillSoundOf } from "./skillSound";
import { playSound, prepareSounds, type StopSound } from "./soundPlayer";
import { SYNTH_RATE } from "./synth";
import type { AudioClassId } from "./types";

/** A skill, or the plain attack of a creature of some class. */
export type Move = SkillSoundOf | { plain: AudioClassId };
export const moveKey = (move: Move): string => ("plain" in move ? `plain:${move.plain}` : `skill:${move.seed}:${move.classId}:${move.part}:${move.effects.join("+")}:${move.rare ? "rare" : ""}:${move.ultra ? "ultra" : ""}:${move.ex ? "ex" : ""}`);

/** The moves of the fights lately. Each is three short sounds. */
const KEPT = 40;
const kept = new Map<string, SkillSound>();
function soundOf(move: Move): SkillSound {
  const key = moveKey(move);
  const sound = kept.get(key) ?? ("plain" in move ? plainSound(move.plain) : skillSound(move));
  kept.delete(key);
  kept.set(key, sound);
  if (kept.size > KEPT) kept.delete(kept.keys().next().value!);
  return sound;
}
export const prepareMove = (move: Move): void => {
  if (!kept.has(moveKey(move))) prepareSounds(() => void soundOf(move));
};

export interface MoveTiming {
  /** When each hit lands, in milliseconds from now. */
  hits: readonly number[];
  /** Where the one who moves stands, and the ones it reaches: -1 left, 1 right. */
  from?: number;
  to?: number;
}
/** How long after a hit what it leaves behind begins, in seconds. */
const AFTER = 0.07;
/** Plays a move so that each hit is heard as it lands. Gives back how to stop what has not been heard yet. */
export function playMove(move: Move, { hits, from = 0, to = 0 }: MoveTiming): StopSound {
  if (hits.length === 0) return () => {};
  const key = moveKey(move);
  const [first] = hits;
  const lands = first! / 1000;
  const piece = (name: keyof SkillSound) => () => soundOf(move)[name];
  // The wind-up is as long as the body part needs. It has to end with the hit, also when there is less time than that.
  const windup = soundOf(move).windup.length / SYNTH_RATE - 0.05;
  const stops = [playSound(`${key}/windup`, piece("windup"), { at: Math.max(0, lands - windup), side: from * 0.4 })];
  hits.forEach((ms, n) => stops.push(playSound(`${key}/hit`, piece("hit"), { at: ms / 1000, side: to * 0.35, gain: n === 0 ? 1 : 0.84, pitch: 1 + 0.035 * (n % 3) })));
  stops.push(playSound(`${key}/tail`, piece("tail"), { at: hits.at(-1)! / 1000 + AFTER, side: to * 0.25 }));
  return () => stops.forEach((stop) => stop());
}

export const playHurt = (classId: AudioClassId, ms = 0, side = 0): StopSound => playSound(`hurt:${classId}`, () => hurtSound(classId), { at: ms / 1000, side: side * 0.35 });
export const playFall = (classId: AudioClassId, side = 0): StopSound => playSound(`fall:${classId}`, () => fallSound(classId), { side: side * 0.35 });
export const playFightSound = (name: FightSound, side = 0): StopSound => playSound(`fight:${name}`, () => fightSound(name), { side: side * 0.35 });
export const playMoment = (name: MomentSound, ms = 0, pitch = 1): StopSound => playSound(`moment:${name}`, () => momentSound(name), { at: ms / 1000, pitch });
