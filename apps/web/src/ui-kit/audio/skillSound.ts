// A sound for every skill, made of what the skill is (#567): its class says what it is made of, the body part how it
// moves, and its effects what stays behind. Small differences come from its id, so each one is its own and always the
// same. No skill is named here: a new one sounds right the day it exists.
import { air, clip, creak, dice, finish, grains, peak, pluck, ring, room, seedOf, SYNTH_RATE, tone, type Clip, type Dice } from "./synth";
import type { AudioClassId } from "./types";

export type SoundPart = "crown" | "arms" | "mantle" | "tail";
export const SOUND_EFFECTS = [
  "strike",
  "sweep",
  "flurry",
  "burn",
  "poison",
  "damageOverTime",
  "stun",
  "speedDown",
  "expose",
  "provoke",
  "shield",
  "heal",
  "recovery",
  "speedUp",
  "empower",
  "cleanse",
  "invisible",
  "mana",
] as const;
export type SoundEffect = (typeof SOUND_EFFECTS)[number];

export interface SkillSoundOf {
  /** The skill's id, or a number made from it. */
  seed: string | number;
  classId: AudioClassId;
  part: SoundPart | null;
  effects: readonly SoundEffect[];
  rare?: boolean;
  ultra?: boolean;
  ex?: boolean;
}
/** The three pieces of a skill's sound. They are played apart, so that the hit lands with the picture and can be repeated. */
export interface SkillSound {
  /** The body part moves. This ends as the hit lands. */
  windup: Clip;
  /** The hit, once for each time it hits. */
  hit: Clip;
  /** What it leaves behind, after the last hit. */
  tail: Clip;
}

/** How loud things are, on the scale of `loudness`. Measured against the sounds the game had and its music. */
export const LEVELS = { windup: 0.05, hit: 0.115, rareHit: 0.12, soft: 0.085, tail: 0.075, small: 0.045, moment: 0.13, most: 0.42 } as const;

/** The notes of each class, low to high. All of them go together, because in a fight they follow each other. */
export const NOTES: Readonly<Record<AudioClassId, readonly number[]>> = {
  emberoth: [293.66, 329.63, 392, 440, 493.88, 587.33],
  gravorn: [98, 110, 123.47, 146.83, 164.81, 196],
  thalune: [440, 493.88, 587.33, 659.25, 783.99, 880],
  zephyrn: [587.33, 659.25, 783.99, 880, 987.77, 1174.66],
  noctharn: [110, 123.47, 130.81, 146.83, 164.81, 196],
  briaroth: [196, 220, 246.94, 293.66, 329.63, 392],
  wanderyn: [261.63, 293.66, 329.63, 392, 440, 523.25],
};

/** Celestial harmonic scale for the four classless ultra skills (D major ninth voicing, harmonizes with every class). */
export const ULTRA_NOTES: readonly number[] = [293.66, 369.99, 440, 554.37, 587.33, 739.99, 880];

/** What is different from one skill to the next of the same class and part. */
interface Own {
  roll: Dice;
  /** Two notes of its class. */
  first: number;
  second: number;
  /** Around 1 each: how long, how bright, how thick, and how far apart its small things come. */
  long: number;
  bright: number;
  thick: number;
  /** A rhythm: when the second and third small thing comes, in seconds. */
  beats: readonly [number, number];
  /** Its own little figure of notes: which one, and the note it goes to. */
  figure: number;
  third: number;
}
function ownOf(seed: number, notes: readonly number[]): Own {
  const roll = dice(seed);
  const at = Math.floor(roll() * notes.length);
  const step = 1 + Math.floor(roll() * (notes.length - 1));
  return {
    roll,
    first: notes[at]!,
    second: notes[(at + step) % notes.length]!,
    long: 2 ** roll.in(-0.6, 0.55),
    bright: 2 ** roll.in(-0.65, 0.6),
    thick: 2 ** roll.in(-1, 0.8),
    beats: [roll.in(0.03, 0.095), roll.in(0.1, 0.19)],
    figure: Math.floor(roll() * 6),
    third: notes[Math.floor(roll() * notes.length)]!,
  };
}

/* ---------- how a body part moves: everything before the hit, at `end` ---------- */

/** The air each class moves: how high, how narrow. */
const AIR: Readonly<Record<AudioClassId, { hz: number; q: number }>> = {
  emberoth: { hz: 620, q: 0.9 },
  gravorn: { hz: 300, q: 1.1 },
  thalune: { hz: 760, q: 1.1 },
  zephyrn: { hz: 1300, q: 3.4 },
  noctharn: { hz: 380, q: 1.8 },
  briaroth: { hz: 900, q: 0.8 },
  wanderyn: { hz: 700, q: 1.1 },
};
const WINDUPS: Readonly<Record<SoundPart, number>> = { arms: 0.24, tail: 0.36, crown: 0.42, mantle: 0.4 };

function windupOf(classId: AudioClassId, part: SoundPart | null, own: Own): Clip {
  const { roll, long, bright, first } = own;
  const moves = part ?? "arms";
  const end = WINDUPS[moves] * roll.in(0.9, 1.12);
  const into = clip(end + 0.05);
  const { hz: middle, q } = AIR[classId];
  const hz = middle * bright;
  if (moves === "arms") {
    // A quick swing, fastest at the very end.
    const dur = end * roll.in(0.75, 1);
    air(into, roll, { at: end - dur, dur: dur + 0.04, gain: 0.5, rise: dur * 0.85, fall: 9, q, hz: [hz * 0.6, hz * 1.1, hz * 2.3] });
  } else if (moves === "tail") {
    // Longer: it goes back first, then comes round.
    air(into, roll, { at: 0, dur: end * 0.5, gain: 0.22, rise: end * 0.25, fall: 3, q, hz: [hz * 1.3, hz * 0.6] });
    air(into, roll, { at: end * 0.4, dur: end * 0.6 + 0.04, gain: 0.55, rise: end * 0.5, fall: 9, q: q * 1.3, hz: [hz * 0.5, hz * 0.8, hz * 2.9] });
  } else if (moves === "crown") {
    // It gathers above the head: a tone climbs with the air.
    air(into, roll, { at: 0, dur: end + 0.04, gain: 0.3, rise: end * 0.9, fall: 8, q: q * 1.4, hz: [hz * 0.7, hz * 1.8], flutter: [roll.in(9, 15), 0.45] });
    tone(into, { at: end * 0.1, dur: end * 0.92, gain: 0.16, rise: end * 0.7, fall: 4, hz: Math.max(150, first) * 0.75, to: Math.max(150, first) * 1.5, shape: "round" });
  } else {
    // Cloth and wings: soft beats that come closer.
    const beats = roll.of([2, 3]);
    for (let n = 0; n < beats; n += 1) {
      const at = (end / beats) * n * 0.92;
      air(into, roll, { at, dur: (end / beats) * 1.25, gain: 0.26 + 0.14 * n, rise: (end / beats) * 0.5, fall: 5, q: 0.8, kind: "low", hz: [hz * 0.9, hz * 1.7, hz * 0.7] });
    }
  }
  // What the class is made of moves along with it.
  const left = end * 0.85;
  if (classId === "emberoth") grains(into, roll, { at: end - left, dur: left, count: 5, gain: 0.34, hz: [1300, 3200], of: "crackle", lean: 0.7 });
  if (classId === "gravorn") grains(into, roll, { at: end - left, dur: left, count: 5, gain: 0.16, hz: [240, 620], of: "pebble", lean: 0.7 });
  if (classId === "thalune") grains(into, roll, { at: end - left, dur: left, count: 4, gain: 0.16, hz: [420, 1100], of: "drop", lean: 0.7 });
  if (classId === "zephyrn") tone(into, { at: end * 0.25, dur: end * 0.75, gain: 0.1, rise: end * 0.5, fall: 4, hz: first * 0.8, to: first * 1.12, tremble: [11, 0.012] });
  if (classId === "noctharn") tone(into, { at: 0, dur: end + 0.03, gain: 0.3, rise: end * 0.85, fall: 9, hz: first * 1.02, to: first * 0.94, shape: "reed", tremble: [6, 0.02] });
  if (classId === "briaroth") creak(into, roll, { at: end * 0.15, dur: end * 0.8, gain: 0.3, rate: [roll.in(24, 40), roll.in(60, 110)], hz: 260 * bright });
  if (classId === "wanderyn") ring(into, { at: end * 0.45, hz: first * 2, gain: 0.1, of: "wood" });
  return finish(into, LEVELS.windup * (0.9 + 0.2 * long), LEVELS.most);
}

/** Celestial windup for classless ultra casts: ethereal breath swell, crystal shimmer, and part-specific motion. */
function ultraWindupOf(part: SoundPart | null, own: Own): Clip {
  const { roll, first, second, bright } = own;
  const moves = part ?? "crown";
  const end = WINDUPS[moves] * roll.in(0.92, 1.06);
  const into = clip(end + 0.04);
  const airHz = 820 * bright;

  if (moves === "crown") {
    // Ascending celestial choir harmonics gathering overhead with starlight sparkle.
    air(into, roll, { at: 0, dur: end + 0.03, gain: 0.26, rise: end * 0.85, fall: 7, q: 1.5, hz: [airHz * 0.65, airHz * 2.1], flutter: [roll.in(8, 13), 0.35] });
    tone(into, { at: end * 0.06, dur: end * 0.94, gain: 0.22, rise: end * 0.72, fall: 4, hz: first * 0.75, to: first * 1.5, shape: "round", tremble: [6, 0.008] });
    tone(into, { at: end * 0.14, dur: end * 0.86, gain: 0.16, rise: end * 0.65, fall: 4, hz: first * 1.125, to: first * 2.25, shape: "sine" });
    ring(into, { at: end * 0.28, hz: second * 2, gain: 0.14, of: "glass", long: 0.5, rise: 0.015 });
  } else if (moves === "arms") {
    // Crisp prismatic astral draw: rapid upward crystalline edge and paired glass glint.
    const dur = end * roll.in(0.8, 0.98);
    air(into, roll, { at: end - dur, dur: dur + 0.03, gain: 0.42, rise: dur * 0.8, fall: 9, q: 2.0, hz: [airHz * 0.75, airHz * 1.5, airHz * 3.1] });
    ring(into, { at: end * 0.22, hz: first * 2, gain: 0.16, of: "glass", long: 0.42, rise: 0.005 });
    ring(into, { at: end * 0.55, hz: second * 2.5, gain: 0.18, of: "glass", long: 0.4, rise: 0.004 });
  } else if (moves === "mantle") {
    // Pearlescent wing unfurl: three warm rising silk swells and a soft bronze halo.
    for (let n = 0; n < 3; n += 1) {
      const at = (end / 3) * n * 0.88;
      air(into, roll, { at, dur: (end / 3) * 1.3, gain: 0.22 + 0.1 * n, rise: (end / 3) * 0.55, fall: 5, q: 0.9, kind: "low", hz: [airHz * 0.7, airHz * 1.6, airHz * 0.9] });
    }
    ring(into, { at: end * 0.16, hz: first, gain: 0.18, of: "bronze", long: 0.45, rise: 0.02 });
    tone(into, { at: end * 0.2, dur: end * 0.8, gain: 0.14, rise: end * 0.55, fall: 4, hz: second, shape: "round", tremble: [5.5, 0.007] });
  } else {
    // Cosmic galaxy vortex intake: orbital spiral air sweep and chiming harmonic swirl.
    air(into, roll, { at: 0, dur: end * 0.46, gain: 0.22, rise: end * 0.22, fall: 3, q: 1.6, hz: [airHz * 1.5, airHz * 0.65] });
    air(into, roll, { at: end * 0.36, dur: end * 0.64 + 0.03, gain: 0.44, rise: end * 0.52, fall: 8, q: 2.2, hz: [airHz * 0.6, airHz * 1.3, airHz * 2.9], flutter: [roll.in(11, 16), 0.4] });
    tone(into, { at: end * 0.12, dur: end * 0.86, gain: 0.16, rise: end * 0.6, fall: 4, hz: first, to: second * 1.5, bell: [2.0, 0.8] });
  }

  grains(into, roll, { at: end * 0.15, dur: end * 0.8, count: 6, gain: 0.16, hz: [1800, 4200], of: "spark", lean: 0.65 });
  return finish(room(into, 0.24, 0.09), LEVELS.windup * 1.12, LEVELS.most);
}

/** Mythic hit synthesis for classless ultra skills: golden bell resonance, cosmic chord, and part-distinct signature. */
function ultraHit(into: Clip, part: SoundPart | null, own: Own, blow: boolean, hurts: boolean): void {
  const { roll, first, second, third, long, bright, thick, beats, figure: which } = own;
  const moves = part ?? "crown";
  const strike = blow || hurts;

  // Part-specific celestial sonic signature so crown, arms, mantle, and tail each own a distinct acoustic register.
  if (moves === "crown") {
    // Descending imperial starburst: radiant high crystal cascade, open cathedral halo, bright starlight shimmer.
    tone(into, { dur: 0.56, gain: 0.28, rise: 0.014, fall: 3.4, hz: 293.66, shape: "round" });
    tone(into, { at: 0.015, dur: 0.54 * long, gain: 0.24, rise: 0.02, fall: 3.0, hz: 587.33, shape: "round", tremble: [5.8, 0.007] });
    const chord = [first * 2, second * 2, third * 2].sort((a, b) => a - b);
    chord.forEach((hz, n) => {
      ring(into, { at: 0.01 + n * 0.055, hz, gain: 0.34 - n * 0.03, of: "glass", long: 0.92, rise: 0.003 });
      tone(into, { at: 0.01 + n * 0.055, dur: 0.44, gain: 0.16, rise: 0.014, fall: 3.4, hz: hz * 0.5, shape: "sine" });
    });
    ring(into, { at: 0.02, hz: first, gain: 0.26, of: "bronze", long: 0.85 * long, rise: 0.005 });
    air(into, roll, { at: 0.008, dur: 0.42, gain: 0.28, rise: 0.025, fall: 4.0, q: 1.2, hz: [1400 * bright, 3400 * bright, 1800] });
    grains(into, roll, { at: 0.03, dur: 0.58, count: Math.round(14 * thick), gain: 0.26, hz: [2400, 4800], of: "spark", lean: 1.05 });
  } else if (moves === "arms") {
    // Twin prismatic astral cleave: two rapid razor-crisp crystal slashes, punchy impact, and glass shards.
    for (const [at, mul] of [[0, 1], [0.088, 1.28]] as const) {
      air(into, roll, { at, dur: 0.068, gain: 0.72, rise: 0.001, fall: 5.8, q: 1.4, hz: [3100 * bright * mul, 920 * bright] });
      ring(into, { at: at + 0.005, hz: first * 2 * mul, gain: 0.32, of: "glass", long: 0.5, rise: 0.0018 });
      tone(into, { at, dur: 0.13, gain: 0.52, rise: 0.002, fall: 6.4, hz: 260 * mul, to: 88, by: 0.52, shape: "round" });
    }
    ring(into, { at: 0.02, hz: second, gain: 0.22, of: "bronze", long: 0.65 * long, rise: 0.002 });
    grains(into, roll, { at: 0.025, dur: 0.36, count: Math.round(12 * thick), gain: 0.3, hz: [2200, 4900], of: "spark", lean: 1.6 });
  } else if (moves === "mantle") {
    // Pearlescent starlight wings and ward: deep warm cathedral bronze sanctuary chord and billowing silk swell.
    tone(into, { dur: 0.72, gain: 0.38, rise: 0.032, fall: 2.8, hz: 146.83, shape: "round" });
    tone(into, { at: 0.02, dur: 0.68, gain: 0.28, rise: 0.04, fall: 2.8, hz: 220, shape: "round", tremble: [4.6, 0.007] });
    ring(into, { at: 0.012, hz: 293.66, gain: 0.44, of: "bronze", long: 1.12, rise: 0.016 });
    ring(into, { at: 0.085, hz: 440, gain: 0.36, of: "bronze", long: 1.04, rise: 0.018 });
    ring(into, { at: 0.16, hz: 554.37, gain: 0.28, of: "glass", long: 0.96, rise: 0.014 });
    air(into, roll, { at: 0.015, dur: 0.58, gain: 0.38, rise: 0.1, fall: 3.0, q: 0.8, kind: "low", hz: [520 * bright, 1280 * bright, 420], flutter: [roll.in(8, 12), 0.45] });
  } else {
    // Cosmic galaxy vortex: deep sub-cosmic gravity drop, swirling narrow-Q orbital wind, and orbiting FM bell spiral.
    tone(into, { dur: 0.68, gain: strike ? 0.56 : 0.42, rise: strike ? 0.005 : 0.022, fall: 3.2, hz: 123.47, to: 65.41, by: 0.75, shape: "round" });
    air(into, roll, { at: 0, dur: 0.64, gain: 0.58, rise: 0.02, fall: 3.0, q: 3.4, hz: [1850 * bright, 520 * bright, 1600 * bright], flutter: [roll.in(15, 22), 0.62] });
    tone(into, { at: 0.012, dur: 0.58, gain: 0.42, rise: 0.008, fall: 3.1, hz: first * 1.1, to: second * 0.55, bell: [2.76, 2.3] });
    tone(into, { at: 0.12, dur: 0.52, gain: 0.32, rise: 0.016, fall: 3.0, hz: second * 0.75, to: third * 1.25, bell: [1.62, 1.7] });
    grains(into, roll, { at: 0.04, dur: 0.54, count: Math.round(10 * thick), gain: 0.2, hz: [1100, 3200], of: "spark", lean: 1.2 });
  }

  // Deterministic per-skill melodic motif in crystalline overtones so distinct seeds never sound identical.
  const [soon, late] = beats;
  const motif = (at: number, hz: number, loud = 1) => ring(into, { at, hz: hz < 500 ? hz * 2 : hz, gain: 0.15 * loud, of: "glass", long: 0.6, rise: 0.004 });
  if (which === 0) motif(late + 0.04, third);
  if (which === 1) (motif(0.02, third, 0.9), motif(soon + 0.04, third * 1.5, 0.85));
  if (which === 2) [0, 1, 2].forEach((n) => motif(late * 0.65 * (n + 1), first * 1.5, 0.95 - n * 0.25));
  if (which === 3) [first, second, third].sort((a, b) => a - b).forEach((hz, n) => motif(soon * (n + 0.5), hz * 1.5, 0.85));
  if (which === 4) [first, second, third].sort((a, b) => b - a).forEach((hz, n) => motif(soon * (n + 0.5), hz * 1.5, 0.85));
  if (which === 5) (motif(0.02, second, 1.05), motif(late + 0.05, third * 1.25, 0.9));
}

/* ---------- what a class is made of: the hit ---------- */

/** `blow` is true for a skill that hurts. One that helps comes softly, out of the same stuff. `big` is 1, or more for a rare one. */
type Matter = (into: Clip, own: Own, blow: boolean, big: number) => void;

const MATTER: Readonly<Record<AudioClassId, Matter>> = {
  /** Fire: it catches with a puff, and crackles. */
  emberoth(into, { roll, first, second, long, bright, thick, beats }, blow, big) {
    air(into, roll, { dur: 0.3 * long * big, gain: blow ? 0.75 : 0.42, rise: blow ? 0.006 : 0.06, fall: 5, q: 0.8, kind: "low", hz: [1500 * bright, 480 * bright, 200] });
    air(into, roll, { at: 0.01, dur: 0.38 * long * big, gain: 0.26, rise: 0.05, fall: 4, q: 1.2, hz: [500 * bright, 1500 * bright, 650], flutter: [roll.in(18, 34), 0.5] });
    if (blow) tone(into, { dur: 0.17 * big, gain: 0.55, rise: 0.003, fall: 6, hz: 210, to: 82, by: 0.6, shape: "round" });
    tone(into, { at: 0.012, dur: 0.3 * long * big, gain: blow ? 0.13 : 0.24, rise: 0.03, fall: 5, hz: first, shape: "reed" });
    tone(into, { at: beats[0], dur: 0.3 * long * big, gain: blow ? 0.1 : 0.2, rise: 0.03, fall: 5, hz: second, shape: "round" });
    grains(into, roll, { dur: 0.42 * long * big, count: Math.round(13 * thick * big), gain: 0.95, hz: [1100 * bright, 4200], of: "crackle" });
  },
  /** Stone: heavy, short, and small stones roll after it. */
  gravorn(into, { roll, first, second, long, bright, thick, beats }, blow, big) {
    tone(into, { dur: 0.26 * long * big, gain: blow ? 0.8 : 0.45, rise: blow ? 0.003 : 0.02, fall: 5.5, hz: first * 1.25, to: first * 0.62, by: 0.7, shape: "round" });
    ring(into, { hz: 228 * bright * (first / 130), gain: blow ? 0.55 : 0.3, of: "stone", long: long * big, rise: blow ? 0.0012 : 0.012 });
    ring(into, { at: beats[0] * 0.5, hz: 330 * bright * (second / 130), gain: blow ? 0.3 : 0.26, of: "stone", long: 0.8 * long * big });
    air(into, roll, { dur: 0.1 * big, gain: blow ? 0.5 : 0.18, rise: 0.002, fall: 6, q: 0.8, hz: [1500 * bright, 420] });
    air(into, roll, { at: 0.02, dur: 0.34 * long * big, gain: 0.2, rise: 0.03, fall: 5, q: 0.8, kind: "low", hz: [520, 180] });
    grains(into, roll, { at: 0.05, dur: 0.4 * long * big, count: Math.round(7 * thick * big), gain: 0.24, hz: [380, 1250 * bright], of: "pebble", lean: 1.3 });
  },
  /** Water: it falls open, and drops come back. */
  thalune(into, { roll, first, second, long, bright, thick, beats }, blow, big) {
    air(into, roll, { dur: 0.34 * long * big, gain: blow ? 0.6 : 0.3, rise: blow ? 0.008 : 0.07, fall: 5, q: 0.7, hz: [1900 * bright, 900 * bright, 420] });
    if (blow) tone(into, { dur: 0.16 * big, gain: 0.5, rise: 0.004, fall: 5, hz: 320 * bright, to: 130, by: 0.7, shape: "round" });
    tone(into, { at: 0.02, dur: 0.17 * long, gain: 0.34, rise: 0.006, fall: 5, hz: first * 0.72, to: first * 1.1, by: 0.5 });
    tone(into, { at: beats[1], dur: 0.2 * long, gain: 0.24, rise: 0.006, fall: 5, hz: second * 0.78, to: second * 1.12, by: 0.45 });
    grains(into, roll, { at: 0.03, dur: 0.42 * long * big, count: Math.round(10 * thick * big), gain: 0.2, hz: [620 * bright, 1900 * bright], of: "drop", lean: 1.4 });
  },
  /** Wind: it whistles past, thin and quick. */
  zephyrn(into, { roll, first, second, long, bright, thick, beats }, blow, big) {
    air(into, roll, { dur: 0.3 * long * big, gain: blow ? 0.6 : 0.34, rise: blow ? 0.012 : 0.09, fall: 5, q: 2.2, hz: [2500 * bright, 1500 * bright, 800] });
    air(into, roll, { at: 0.02, dur: 0.42 * long * big, gain: 0.3, rise: 0.05, fall: 4, q: 11, hz: [first * 1.6, first * 2.1, first * 1.3], flutter: [roll.in(8, 16) * thick, 0.4] });
    if (blow) air(into, roll, { dur: 0.045, gain: 0.55, rise: 0.0015, fall: 5, q: 0.8, hz: [2300 * bright, 900] });
    if (blow) tone(into, { dur: 0.1, gain: 0.32, rise: 0.003, fall: 6, hz: 260, to: 140, shape: "round" });
    ring(into, { at: beats[0], hz: first, gain: 0.13, of: "glass", long: 0.42 * long * big, rise: 0.004 });
    ring(into, { at: beats[1], hz: second, gain: 0.11, of: "glass", long: 0.42 * long * big, rise: 0.004 });
  },
  /** Night: a low hum that beats against itself, and something breathes. */
  noctharn(into, { roll, first, second, long, bright, thick, beats }, blow, big) {
    const hum = roll.in(1.4, 2.8);
    tone(into, { dur: 0.46 * long * big, gain: 0.44, rise: blow ? 0.008 : 0.09, fall: 4, hz: first * 2, to: first * 1.88, bell: [hum, 2.2 * thick] });
    tone(into, { dur: 0.5 * long * big, gain: 0.4, rise: blow ? 0.01 : 0.09, fall: 4, hz: first * 1.018, shape: "reed" });
    tone(into, { dur: 0.5 * long * big, gain: 0.4, rise: blow ? 0.01 : 0.09, fall: 4, hz: first * 0.985, shape: "reed" });
    tone(into, { at: beats[1], dur: 0.36 * long * big, gain: 0.17, rise: 0.03, fall: 4, hz: second * 2, to: second * 1.78, bell: [1.414, 1.4] });
    air(into, roll, { at: 0.01, dur: 0.42 * long * big, gain: blow ? 0.4 : 0.24, rise: blow ? 0.006 : 0.1, fall: 5, q: 1.1, hz: [900 * bright, 420, 260] });
    if (blow) tone(into, { dur: 0.2 * big, gain: 0.5, rise: 0.003, fall: 6, hz: 165, to: 74, by: 0.6, shape: "round" });
  },
  /** Plants: a branch springs, wood gives, leaves come down. */
  briaroth(into, { roll, first, second, long, bright, thick, beats }, blow, big) {
    pluck(into, roll, { dur: 0.42 * long * big, hz: first, gain: blow ? 0.5 : 0.42, dull: 0.45 / bright });
    pluck(into, roll, { at: beats[0], dur: 0.42 * long * big, hz: second, gain: 0.34, dull: 0.45 / bright });
    if (blow) ring(into, { hz: 300 * bright, gain: 0.5, of: "wood", long: 1.1 * big });
    if (blow) tone(into, { dur: 0.13 * big, gain: 0.4, rise: 0.003, fall: 6, hz: 190, to: 96, shape: "round" });
    creak(into, roll, { at: 0.03, dur: 0.26 * long * big, gain: 0.26, rate: [roll.in(70, 120), roll.in(24, 44)], hz: 300 * bright });
    grains(into, roll, { at: 0.02, dur: 0.42 * long * big, count: Math.round(11 * thick * big), gain: 0.46, hz: [1700 * bright, 4200], of: "leaf", lean: 1.2 });
  },
  /** Wanderyn: a little of everybody. Wood, a warm fifth, and one small thing of each class. */
  wanderyn(into, { roll, first, second, long, bright, beats }, blow, big) {
    ring(into, { hz: first * 1.5, gain: 0.5, of: "wood", long: 1.4 * long });
    if (blow) tone(into, { dur: 0.15, gain: 0.55, rise: 0.003, fall: 6, hz: 200, to: 92, by: 0.7, shape: "round" });
    tone(into, { at: 0.01, dur: 0.34 * long * big, gain: 0.24, rise: 0.012, fall: 5, hz: first, shape: "round" });
    tone(into, { at: beats[0], dur: 0.36 * long * big, gain: 0.2, rise: 0.012, fall: 5, hz: Math.max(first, second) * 1.5, shape: "round" });
    air(into, roll, { dur: 0.14, gain: blow ? 0.4 : 0.2, rise: 0.004, fall: 6, q: 0.8, hz: [1300 * bright, 450] });
    grains(into, roll, { at: 0.04, dur: 0.2, count: 2, gain: 0.3, hz: [1500, 3000], of: "crackle" });
    grains(into, roll, { at: 0.08, dur: 0.2, count: 2, gain: 0.12, hz: [600, 1300], of: "drop" });
    grains(into, roll, { at: 0.06, dur: 0.24, count: 3, gain: 0.16, hz: [1900, 3600], of: "leaf" });
  },
};

/** One note, as a class would play it. */
const NOTE: Readonly<Record<AudioClassId, (into: Clip, roll: Dice, at: number, hz: number, gain: number) => void>> = {
  emberoth: (into, _roll, at, hz, gain) => tone(into, { at, dur: 0.24, gain: gain * 0.8, rise: 0.012, fall: 4, hz, shape: "reed" }),
  gravorn: (into, _roll, at, hz, gain) => ring(into, { at, hz: hz * 2.5, gain: gain * 1.3, of: "stone", long: 1.5 }),
  thalune: (into, _roll, at, hz, gain) => tone(into, { at, dur: 0.17, gain: gain * 1.2, rise: 0.005, fall: 5, hz: hz * 0.75, to: hz * 1.15, by: 0.5 }),
  zephyrn: (into, _roll, at, hz, gain) => ring(into, { at, hz, gain: gain * 0.7, of: "glass", long: 0.5, rise: 0.004 }),
  noctharn: (into, _roll, at, hz, gain) => tone(into, { at, dur: 0.34, gain: gain * 1.1, rise: 0.01, fall: 4, hz: hz * 2, bell: [2.76, 1.5] }),
  briaroth: (into, roll, at, hz, gain) => pluck(into, roll, { at, dur: 0.36, hz, gain: gain * 1.6, dull: 0.4 }),
  wanderyn: (into, _roll, at, hz, gain) => ring(into, { at, hz: hz * 2, gain, of: "wood", long: 1.6 }),
};

/** The little figure of a skill: a note that comes later, two that fall over each other, an echo, a run up or down. */
function figure(into: Clip, classId: AudioClassId, { roll, figure: which, first, second, third, beats }: Own, blow: boolean) {
  const gain = blow ? 0.24 : 0.3;
  const play = (at: number, hz: number, loud = 1) => NOTE[classId](into, roll, at, hz, gain * loud);
  const [soon, late] = beats;
  if (which === 0) play(late + 0.05, third);
  if (which === 1) (play(0, third, 0.8), play(soon * 0.6, third * 1.5, 0.8));
  if (which === 2) [0, 1, 2].forEach((n) => play(late * 0.7 * (n + 1), first * 2, 0.9 - n * 0.27));
  if (which === 3) [first, second, third].sort((a, b) => a - b).forEach((hz, n) => play(soon * (n + 0.4), hz * 1.5, 0.8));
  if (which === 4) [first, second, third].sort((a, b) => b - a).forEach((hz, n) => play(soon * (n + 0.4), hz * 1.5, 0.8));
  if (which === 5) (play(0.004, second * 0.5, 1.1), play(late, second * 0.75, 0.9));
}

/** What the body part adds to the hit itself. */
function touch(into: Clip, part: SoundPart | null, { roll, first, bright, long }: Own, blow: boolean) {
  if (part === "arms" && blow) air(into, roll, { dur: 0.05, gain: 0.5, rise: 0.001, fall: 5, q: 0.7, hz: [1700 * bright, 600] });
  if (part === "tail") {
    // The tip of a whip.
    if (blow) air(into, roll, { dur: 0.022, gain: 0.85, rise: 0.0006, fall: 5, q: 0.7, hz: [3300 * bright, 2200] });
    air(into, roll, { at: 0.02, dur: 0.16 * long, gain: 0.2, rise: 0.01, fall: 5, q: 1.4, hz: [2000 * bright, 700] });
  }
  if (part === "crown") air(into, roll, { at: 0.005, dur: 0.34 * long, gain: 0.24, rise: 0.02, fall: 4, q: 0.8, hz: [700, 2000 * bright, 1100] });
  if (part === "mantle") air(into, roll, { at: 0.01, dur: 0.36 * long, gain: 0.34, rise: 0.05, fall: 4, q: 0.8, kind: "low", hz: [900 * bright, 1500 * bright, 500], flutter: [roll.in(10, 16), 0.6] });
}

/* ---------- what stays behind: one small thing for each effect ---------- */

type Trace = (into: Clip, at: number, own: Own, high: readonly number[]) => void;

/** Notes of the class around the middle of the ear, for chimes. */
const chimes = (notes: readonly number[]) => notes.map((hz) => (hz < 260 ? hz * 4 : hz < 420 ? hz * 2 : hz));

const TRACES: Readonly<Partial<Record<SoundEffect, Trace>>> = {
  burn(into, at, { roll, long }) {
    air(into, roll, { at, dur: 0.55 * long, gain: 0.2, rise: 0.05, fall: 3, q: 0.8, hz: [2300, 1700], flutter: [roll.in(22, 40), 0.7] });
    grains(into, roll, { at, dur: 0.6 * long, count: 14, gain: 0.55, hz: [1400, 4000], of: "crackle", lean: 1.1 });
  },
  poison(into, at, { roll, long }) {
    // It boils: a few thick bubbles.
    for (let n = 0; n < 5; n += 1) {
      const hz = roll.in(170, 420);
      tone(into, { at: at + n * roll.in(0.07, 0.12) * long, dur: 0.1, gain: 0.42 - n * 0.04, rise: 0.012, fall: 4, hz, to: hz * 1.9, by: 0.9, shape: "round" });
    }
    air(into, roll, { at, dur: 0.5 * long, gain: 0.07, rise: 0.12, fall: 3, q: 1, hz: [2600, 1500] });
  },
  damageOverTime(into, at, { roll }, high) {
    for (let n = 0; n < 3; n += 1) {
      ring(into, { at: at + n * 0.1, hz: high[2]! * [1, 0.84, 0.75][n]!, gain: 0.3 - n * 0.05, of: "wood", long: 0.8 });
      grains(into, roll, { at: at + n * 0.1, dur: 0.05, count: 2, gain: 0.3, hz: [1500, 2800], of: "crackle" });
    }
  },
  stun(into, at, { roll, long }, high) {
    ring(into, { at, hz: high[0]! * 0.75, gain: 0.26, of: "bronze", long: 0.4 });
    tone(into, { at: at + 0.03, dur: 0.55 * long, gain: 0.28, rise: 0.03, fall: 3, hz: high[3]! * 0.75, to: high[1]! * 0.6, tremble: [roll.in(8, 11), 0.045], shape: "round" });
  },
  speedDown(into, at, { roll, long }, high) {
    tone(into, { at, dur: 0.5 * long, gain: 0.3, rise: 0.02, fall: 3, hz: high[3]! * 0.7, to: high[0]! * 0.36, tremble: [5, 0.015], shape: "round" });
    air(into, roll, { at, dur: 0.45 * long, gain: 0.16, rise: 0.05, fall: 3, q: 1.6, hz: [1300, 340] });
  },
  expose(into, at, { roll }, high) {
    ring(into, { at, hz: high[4]!, gain: 0.26, of: "glass", long: 0.45 });
    ring(into, { at: at + 0.035, hz: high[4]! * 1.06, gain: 0.2, of: "glass", long: 0.4 });
    grains(into, roll, { at: at + 0.02, dur: 0.12, count: 5, gain: 0.35, hz: [1200, 3000], of: "crackle" });
  },
  provoke(into, at, { roll, long }) {
    // Two beats on a drum, and a horn far away.
    for (const [late, loud] of [[0, 0.5], [0.13, 0.7]] as const) {
      tone(into, { at: at + late, dur: 0.2, gain: loud, rise: 0.004, fall: 6, hz: 170, to: 88, by: 0.5, shape: "round" });
      air(into, roll, { at: at + late, dur: 0.05, gain: loud * 0.4, rise: 0.002, fall: 5, q: 0.8, hz: [900, 400] });
    }
    tone(into, { at: at + 0.13, dur: 0.42 * long, gain: 0.2, rise: 0.06, fall: 2.5, hz: 220, to: 233, by: 0.3, shape: "reed" });
  },
  shield(into, at, { roll, long }, high) {
    ring(into, { at, hz: high[0]!, gain: 0.32, of: "bronze", long: 0.6 * long, rise: 0.008 });
    ring(into, { at: at + 0.06, hz: high[2]!, gain: 0.2, of: "bronze", long: 0.55 * long, rise: 0.01 });
    air(into, roll, { at, dur: 0.45 * long, gain: 0.2, rise: 0.12, fall: 4, q: 0.8, kind: "low", hz: [400, 1100, 500] });
  },
  heal(into, at, { long }, high) {
    [0, 2, 4].forEach((note, n) => tone(into, { at: at + n * 0.085, dur: 0.5 * long, gain: 0.26, rise: 0.022, fall: 4, hz: high[note]!, shape: "round" }));
  },
  recovery(into, at, { long, roll }, high) {
    [1, 3].forEach((note, n) => tone(into, { at: at + n * 0.17, dur: 0.46 * long, gain: 0.26, rise: 0.07, fall: 3, hz: high[note]!, shape: "round", tremble: [5, 0.006] }));
    grains(into, roll, { at, dur: 0.4, count: 4, gain: 0.1, hz: [1800, 3200], of: "leaf", lean: 1 });
  },
  speedUp(into, at, { roll, long }, high) {
    air(into, roll, { at, dur: 0.32 * long, gain: 0.28, rise: 0.16, fall: 5, q: 1.8, hz: [600, 2600] });
    [0, 2, 3, 5].forEach((note, n) => tone(into, { at: at + n * 0.045, dur: 0.2, gain: 0.2, rise: 0.004, fall: 5, hz: high[note]!, shape: "round" }));
  },
  empower(into, at, { roll, long }, high) {
    tone(into, { at, dur: 0.55 * long, gain: 0.2, rise: 0.1, fall: 3, hz: high[0]! * 0.5, shape: "reed" });
    tone(into, { at: at + 0.09, dur: 0.5 * long, gain: 0.2, rise: 0.09, fall: 3, hz: high[0]! * 0.75, shape: "reed" });
    air(into, roll, { at, dur: 0.4 * long, gain: 0.12, rise: 0.25, fall: 4, q: 1, hz: [500, 1700] });
  },
  cleanse(into, at, { roll, long }, high) {
    air(into, roll, { at, dur: 0.5 * long, gain: 0.17, rise: 0.12, fall: 3, q: 1, hz: [1500, 3600] });
    grains(into, roll, { at, dur: 0.36, count: 7, gain: 0.17, hz: [high[2]!, high[5]! * 1.5], of: "spark", lean: 1 });
  },
  invisible(into, at, { roll, long }, high) {
    // A breath drawn in, and it is gone.
    air(into, roll, { at, dur: 0.5 * long, gain: 0.32, rise: 0.36 * long, fall: 14, q: 1.4, hz: [1800, 480], flutter: [21, 0.4] });
    tone(into, { at, dur: 0.5 * long, gain: 0.2, rise: 0.1, fall: 3, hz: high[2]!, to: high[0]! * 0.62, tremble: [6.5, 0.02] });
  },
  mana(into, at, { long }, high) {
    ring(into, { at, hz: high[1]!, gain: 0.26, of: "glass", long: 0.6 * long, rise: 0.003 });
    ring(into, { at: at + 0.09, hz: high[4]!, gain: 0.28, of: "glass", long: 0.75 * long, rise: 0.003 });
  },
};

/** The effects that hurt somebody. A skill with none of these comes softly. */
const HURTS: ReadonlySet<SoundEffect> = new Set(["strike", "sweep", "flurry", "burn", "poison", "damageOverTime", "stun", "expose", "speedDown"]);
const BLOWS: ReadonlySet<SoundEffect> = new Set(["strike", "sweep", "flurry"]);

/** EX: a few high notes of the class, one after the other, like light on gold. */
function shimmer({ roll }: Own, high: readonly number[], rare: boolean): Clip {
  const into = clip(0.95);
  [0, 2, 4, 5].forEach((note, n) => {
    const hz = high[note]! * (high[note]! < 700 ? 4 : high[note]! < 1400 ? 2 : 1);
    ring(into, { at: n * 0.055, hz, gain: 0.13, of: "glass", long: 0.6, rise: 0.003 });
    tone(into, { at: n * 0.055, dur: 0.24, gain: 0.05, rise: 0.02, fall: 4, hz: hz * 1.006 });
  });
  grains(into, roll, { at: 0.12, dur: 0.4, count: 6, gain: 0.06, hz: [2300, 4300], of: "spark", lean: 1 });
  return finish(room(into, 0.3, 0.35), LEVELS.small * (rare ? 2 : 1.35), LEVELS.most);
}

/** Everything a skill sounds like. The same skill always gives the same three pieces. */
export function skillSound({ seed, classId, part, effects, rare = false, ultra = false, ex = false }: SkillSoundOf): SkillSound {
  const number = typeof seed === "number" ? seed : seedOf(seed);
  const notes = ultra ? ULTRA_NOTES : NOTES[classId];
  const own = ownOf(number, notes);
  const high = chimes(notes);
  const isRare = rare || ultra;
  const big = isRare ? 1.35 : 1;
  const hurts = effects.length === 0 || effects.some((effect) => HURTS.has(effect));
  const blow = effects.length === 0 || effects.some((effect) => BLOWS.has(effect));
  const windup = ultra ? ultraWindupOf(part, own) : windupOf(classId, part, own);

  let hit = clip(ultra ? 0.94 : 0.75 * big);
  if (ultra) {
    ultraHit(hit, part, own, blow, hurts);
    if (effects.includes("sweep")) air(hit, own.roll, { at: 0.02, dur: 0.4, gain: 0.28, rise: 0.05, fall: 3.8, q: 0.85, hz: [1700, 900, 460] });
    if (effects.includes("flurry")) for (let i = 0; i < hit.length; i += 1) hit[i]! *= Math.exp((-4.5 * i) / hit.length);
    hit = room(hit, 0.48, 0.56);
    finish(hit, LEVELS.rareHit, LEVELS.most);
  } else {
    MATTER[classId](hit, own, blow || hurts, big);
    touch(hit, part, own, blow);
    figure(hit, classId, own, blow || hurts);
    // A blow on everybody is wider, one of many is short.
    if (effects.includes("sweep")) air(hit, own.roll, { at: 0.02, dur: 0.36, gain: 0.3, rise: 0.05, fall: 4, q: 0.8, hz: [1300, 700, 350] });
    if (effects.includes("flurry")) for (let i = 0; i < hit.length; i += 1) hit[i]! *= Math.exp((-7 * i) / hit.length);
    if (rare) {
      // Grander: its class once more, lower and slower, a chord of its notes, and a wide place around it.
      const deep = NOTES[classId][0]!;
      tone(hit, { dur: 0.55, gain: 0.22, rise: 0.01, fall: 4, hz: deep > 200 ? deep / 2 : deep, to: (deep > 200 ? deep / 2 : deep) * 0.7, shape: "round" });
      MATTER[classId](hit, { ...own, bright: own.bright * 0.7, long: own.long * 1.5, first: own.third }, false, big);
      [0, 2, 4].forEach((note, n) => NOTE[classId](hit, own.roll, 0.06 + n * 0.07, NOTES[classId][note]!, 0.26));
      hit = room(hit, 0.42, 0.55);
    } else hit = room(hit, 0.16, 0.2);
    finish(hit, rare ? LEVELS.rareHit : blow || hurts ? LEVELS.hit : LEVELS.soft, LEVELS.most);
  }

  const traces = effects.filter((effect) => TRACES[effect]).slice(0, 3);
  let tail = clip(traces.length > 0 ? 1.05 + 0.12 * Math.max(0, traces.length - 1) : ultra ? 0.78 : 0.02);
  traces.forEach((effect, n) => TRACES[effect]!(tail, n * 0.12, own, high));
  if (ultra) {
    // Lingering celestial starlight resonance so ultra casts fade with unmistakable grandeur.
    ring(tail, { at: 0.04, hz: high[4]! * 2, gain: 0.14, of: "glass", long: 0.72, rise: 0.012 });
    grains(tail, own.roll, { at: 0.08, dur: 0.52, count: 6, gain: 0.11, hz: [2100, 4400], of: "spark", lean: 1.1 });
    tail = room(tail, 0.44, 0.46);
    finish(tail, traces.length > 0 ? (blow ? LEVELS.tail : LEVELS.tail * 1.2) : LEVELS.small * 1.15, LEVELS.most);
  } else if (traces.length > 0) {
    tail = room(tail, rare ? 0.4 : 0.22, rare ? 0.5 : 0.28);
    // Under a blow it stays behind it. In a skill that only helps it is what is heard.
    finish(tail, blow ? LEVELS.tail : LEVELS.tail * 1.2, LEVELS.most);
  }
  if (ex) {
    const light = shimmer(own, high, isRare);
    // Behind a rare or ultra skill it waits until the great sound is going away, or nobody would hear it.
    const late = Math.round(SYNTH_RATE * (isRare ? 0.3 : traces.length > 0 ? 0.12 : 0.03));
    if (tail.length < light.length + late) {
      const longer = clip((light.length + late) / SYNTH_RATE);
      longer.set(tail);
      tail = longer;
    }
    light.forEach((value, i) => (tail[i + late]! += value));
    if (ultra && peak(tail) > LEVELS.most) {
      for (let i = 0; i < tail.length; i += 1) tail[i] = LEVELS.most * Math.tanh(tail[i]! / LEVELS.most);
    }
  }
  return { windup, hit, tail };
}

/* ---------- the rest of a fight ---------- */

const BODY: Readonly<Record<AudioClassId, (into: Clip, roll: Dice) => void>> = {
  emberoth: (into, roll) => grains(into, roll, { dur: 0.14, count: 5, gain: 0.35, hz: [1400, 3000], of: "crackle" }),
  gravorn: (into) => ring(into, { hz: 290, gain: 0.5, of: "stone" }),
  thalune: (into, roll) => grains(into, roll, { dur: 0.12, count: 4, gain: 0.3, hz: [420, 1000], of: "drop" }),
  zephyrn: (into, roll) => air(into, roll, { dur: 0.16, gain: 0.34, rise: 0.02, q: 2.4, hz: [1900, 900] }),
  noctharn: (into) => tone(into, { dur: 0.22, gain: 0.36, rise: 0.01, hz: 220, to: 196, bell: [1.414, 1.6] }),
  briaroth: (into, roll) => grains(into, roll, { dur: 0.14, count: 6, gain: 0.36, hz: [1700, 3600], of: "leaf" }),
  wanderyn: (into) => ring(into, { hz: 392, gain: 0.4, of: "wood" }),
};

/** A creature takes a blow: a soft body, and a little of what it is made of. */
export function hurtSound(classId: AudioClassId): Clip {
  const roll = dice(seedOf(`hurt ${classId}`));
  const into = clip(0.3);
  tone(into, { dur: 0.13, gain: 0.7, rise: 0.003, fall: 6, hz: 240, to: 110, by: 0.7, shape: "round" });
  air(into, roll, { dur: 0.07, gain: 0.4, rise: 0.002, fall: 6, q: 0.8, kind: "low", hz: [1100, 400] });
  BODY[classId](into, roll);
  return finish(into, LEVELS.hit * 0.62, LEVELS.most);
}

/** A creature falls: it sinks, touches the ground, and its breath goes. */
export function fallSound(classId: AudioClassId): Clip {
  const roll = dice(seedOf(`fall ${classId}`));
  const into = clip(0.9);
  const low = chimes(NOTES[classId])[1]! * 0.5;
  tone(into, { dur: 0.6, gain: 0.3, rise: 0.03, fall: 2.5, hz: low, to: low * 0.5, by: 0.9, shape: "round", tremble: [5, 0.012] });
  tone(into, { at: 0.24, dur: 0.24, gain: 0.7, rise: 0.004, fall: 6, hz: 190, to: 74, by: 0.6, shape: "round" });
  air(into, roll, { at: 0.24, dur: 0.4, gain: 0.3, rise: 0.012, fall: 5, q: 0.8, kind: "low", hz: [900, 260] });
  const body = clip(0.4);
  BODY[classId](body, roll);
  body.forEach((value, i) => (into[Math.min(into.length - 1, i + 5800)]! += value * 0.7));
  return finish(room(into, 0.25, 0.35), LEVELS.hit * 0.8, LEVELS.most);
}

/** The plain attack: no class of its own, only the creature that swings. */
export const plainSound = (classId: AudioClassId): SkillSound => {
  const own = ownOf(seedOf(`plain ${classId}`), NOTES[classId]);
  const windup = windupOf("wanderyn", "arms", own);
  const hit = clip(0.36);
  if (classId === "wanderyn") MATTER.wanderyn(hit, own, true, 0.8);
  else {
    tone(hit, { dur: 0.15, gain: 0.7, rise: 0.003, fall: 6, hz: 220, to: 96, by: 0.6, shape: "round" });
    ring(hit, { hz: 340, gain: 0.35, of: "wood" });
    air(hit, own.roll, { dur: 0.08, gain: 0.5, rise: 0.0015, fall: 5, q: 0.7, hz: [1600, 500] });
    BODY[classId](hit, own.roll);
  }
  return { windup, hit: finish(room(hit, 0.12, 0.16), LEVELS.hit * 0.85, LEVELS.most), tail: clip(0.02) };
};

export const FIGHT_SOUNDS = ["rest", "mana", "burnTick", "poisonTick", "hurtTick"] as const;
export type FightSound = (typeof FIGHT_SOUNDS)[number];
/** Small things that happen between the moves. */
export function fightSound(name: FightSound): Clip {
  const roll = dice(seedOf(name));
  const own = ownOf(seedOf(name), NOTES.wanderyn);
  const high = chimes(NOTES.wanderyn);
  if (name === "rest") {
    // One slow breath in and out, and two warm notes.
    const into = clip(1);
    air(into, roll, { dur: 0.44, gain: 0.3, rise: 0.34, fall: 8, q: 0.9, hz: [420, 900] });
    air(into, roll, { at: 0.4, dur: 0.55, gain: 0.26, rise: 0.1, fall: 4, q: 0.9, hz: [800, 300] });
    tone(into, { at: 0.12, dur: 0.6, gain: 0.15, rise: 0.12, fall: 3, hz: 293.66, shape: "round" });
    tone(into, { at: 0.36, dur: 0.6, gain: 0.15, rise: 0.12, fall: 3, hz: 440, shape: "round" });
    return finish(room(into, 0.3, 0.35), LEVELS.tail * 0.8, LEVELS.most);
  }
  const into = clip(0.55);
  if (name === "mana") {
    ring(into, { hz: 1174.66, gain: 0.3, of: "glass", long: 0.42, rise: 0.004 });
    ring(into, { at: 0.055, hz: 1567.98, gain: 0.26, of: "glass", long: 0.42, rise: 0.004 });
    return finish(into, LEVELS.small * 0.7, LEVELS.most);
  }
  TRACES[({ burnTick: "burn", poisonTick: "poison", hurtTick: "damageOverTime" } as const)[name]]!(into, 0, own, high);
  tone(into, { dur: 0.12, gain: 0.4, rise: 0.004, fall: 6, hz: 210, to: 110, shape: "round" });
  return finish(into, LEVELS.tail, LEVELS.most);
}

/* ---------- from what the server says of a skill ---------- */

/** The names a fight and a skill file have for the effects, as this file has them. */
export function soundEffects(effects: readonly { effect: string; kind?: string; direction?: string }[]): SoundEffect[] {
  const known: ReadonlySet<string> = new Set(SOUND_EFFECTS);
  const names = effects.map(({ effect, kind, direction }) =>
    effect === "speed" ? (direction === "down" || kind === "speedDown" ? "speedDown" : "speedUp") : effect === "empowerExpose" ? (kind === "expose" ? "expose" : "empower") : effect === "damageOverTime" || effect === "dot" ? (kind === "burn" || kind === "poison" ? kind : "damageOverTime") : effect,
  );
  return [...new Set(names)].filter((name): name is SoundEffect => known.has(name));
}
