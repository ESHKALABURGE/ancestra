// The sounds of the big moments, on the same workbench as the skills (synth.ts). All in D, like the bells the game had.
import { LEVELS } from "./skillSound";
import { air, clip, creak, dice, finish, grains, pluck, ring, room, seedOf, tone, type Clip, type Dice } from "./synth";

export const MOMENT_SOUNDS = ["discovery", "level", "tensionLong", "tensionShort", "crack", "crackMore", "hatch", "ex", "boss", "opens", "match", "champion"] as const;
export type MomentSound = (typeof MOMENT_SOUNDS)[number];

const D = 293.66;
/** The steps of D major above D4: 0 is D, 2 is F sharp, 4 is A, 7 is the next D. */
const STEPS = [0, 2, 4, 5, 7, 9, 11];
const note = (step: number) => D * 2 ** ((STEPS[((step % 7) + 7) % 7]! + 12 * Math.floor(step / 7)) / 12);

/** A horn: it swells and is warm. */
const horn = (into: Clip, at: number, dur: number, step: number, gain: number, rise = 0.05) => {
  tone(into, { at, dur, gain, rise, fall: 2.4, hz: note(step), shape: "reed" });
  tone(into, { at: at + 0.01, dur, gain: gain * 0.5, rise: rise * 1.4, fall: 2.4, hz: note(step) * 1.004, shape: "round" });
};
const drum = (into: Clip, roll: Dice, at: number, gain: number, hz = 150) => {
  tone(into, { at, dur: 0.4, gain, rise: 0.004, fall: 6, hz, to: hz * 0.5, by: 0.5, shape: "round" });
  air(into, roll, { at, dur: 0.09, gain: gain * 0.45, rise: 0.002, fall: 5, q: 0.8, hz: [900, 300] });
};
const bell = (into: Clip, at: number, step: number, gain: number, long = 1) => ring(into, { at, hz: note(step), gain, of: "bronze", long, rise: 0.003 });
const light = (into: Clip, roll: Dice, at: number, dur: number, gain: number) => grains(into, roll, { at, dur, count: Math.round(dur * 13), gain, hz: [note(14), note(23)], of: "spark", lean: 1 });

/** A heart that beats, and light that gathers: nothing is decided yet. It leaves off where the answer comes. */
function tension(seconds: number, beats: readonly number[], roll: Dice): Clip {
  const into = clip(seconds);
  for (const [n, at] of beats.entries()) {
    drum(into, roll, at, 0.5 + 0.1 * n, 110);
    drum(into, roll, at + 0.13, 0.32 + 0.08 * n, 96);
  }
  air(into, roll, { dur: seconds, gain: 0.14, rise: seconds * 0.92, fall: 9, q: 2.4, hz: [note(0), note(11)], flutter: [9, 0.35] });
  tone(into, { dur: seconds, gain: 0.12, rise: seconds * 0.9, fall: 9, hz: note(0), to: note(4), shape: "round", tremble: [7, 0.008] });
  grains(into, roll, { at: seconds * 0.3, dur: seconds * 0.65, count: Math.round(seconds * 8), gain: 0.07, hz: [note(11), note(18)], of: "spark", lean: 0.6 });
  return finish(into, LEVELS.tail, LEVELS.most);
}

function shell(roll: Dice, more: boolean): Clip {
  const into = clip(more ? 0.5 : 0.32);
  for (const at of more ? [0, 0.05, 0.13, 0.2] : [0, 0.07]) {
    ring(into, { at, hz: roll.in(520, 900), gain: 0.4, of: "wood", long: 0.5 });
    grains(into, roll, { at, dur: 0.06, count: 5, gain: 0.8, hz: [1300, 3600], of: "crackle" });
  }
  if (more) creak(into, roll, { at: 0.02, dur: 0.24, gain: 0.3, rate: [120, 50], hz: 640 });
  return finish(room(into, 0.2, 0.2), more ? LEVELS.soft : LEVELS.tail, LEVELS.most);
}

/** One moment's sound. Always the same one. */
export function momentSound(name: MomentSound): Clip {
  const roll = dice(seedOf(name));
  if (name === "tensionLong") return tension(1.5, [0.02, 0.52, 1.0], roll);
  if (name === "tensionShort") return tension(0.7, [0.02, 0.36], roll);
  if (name === "crack") return shell(roll, false);
  if (name === "crackMore") return shell(roll, true);

  const into = clip({ discovery: 0.7, level: 1, hatch: 2, ex: 1.7, boss: 2.9, opens: 2.6, match: 1.8, champion: 3.4 }[name]);
  if (name === "discovery") {
    // A page turns, and something shines on it.
    air(into, roll, { dur: 0.16, gain: 0.3, rise: 0.05, fall: 4, q: 0.9, hz: [900, 2300] });
    ring(into, { at: 0.08, hz: note(9), gain: 0.24, of: "glass", long: 0.6, rise: 0.003 });
    ring(into, { at: 0.17, hz: note(13), gain: 0.24, of: "glass", long: 0.8, rise: 0.003 });
    return finish(room(into, 0.3, 0.35), LEVELS.tail * 0.85, LEVELS.most);
  }
  if (name === "level") {
    [0, 2, 4, 7].forEach((step, n) => {
      pluck(into, roll, { at: n * 0.085, dur: 0.6, hz: note(step), gain: 0.34, dull: 0.35 });
      if (n === 3) bell(into, n * 0.085, step, 0.24, 0.8);
    });
    horn(into, 0.24, 0.7, 0, 0.1, 0.08);
    light(into, roll, 0.28, 0.5, 0.05);
    return finish(room(into, 0.3, 0.4), LEVELS.soft, LEVELS.most);
  }
  if (name === "hatch") {
    // Out of the shell comes light: a harp runs up into a wide, warm chord.
    air(into, roll, { dur: 0.7, gain: 0.26, rise: 0.12, fall: 4, q: 0.8, hz: [500, 2400, 1300] });
    [0, 2, 4, 7, 9, 11, 14].forEach((step, n) => pluck(into, roll, { at: 0.02 + n * 0.06, dur: 0.9, hz: note(step), gain: 0.27, dull: 0.4 }));
    for (const step of [-7, 0, 4, 9]) horn(into, 0.24, 1.6, step, 0.085, 0.22);
    bell(into, 0.42, 14, 0.13, 1);
    light(into, roll, 0.3, 1.3, 0.06);
  }
  if (name === "ex") {
    // Everything is drawn in, and turns to gold.
    air(into, roll, { dur: 0.36, gain: 0.4, rise: 0.32, fall: 12, q: 1.6, hz: [420, 3000] });
    drum(into, roll, 0.34, 0.5, 140);
    [7, 9, 11, 14, 16].forEach((step, n) => ring(into, { at: 0.34 + n * 0.05, hz: note(step), gain: 0.17, of: "glass", long: 1.5, rise: 0.003 }));
    bell(into, 0.34, 0, 0.3, 1);
    bell(into, 0.36, 4, 0.2, 0.9);
    light(into, roll, 0.45, 1, 0.08);
  }
  if (name === "boss") {
    // Three heavy steps, and horns over them.
    drum(into, roll, 0, 0.8, 118);
    drum(into, roll, 0.32, 0.8, 118);
    drum(into, roll, 0.64, 1, 118);
    grains(into, roll, { at: 0.02, dur: 0.9, count: 10, gain: 0.2, hz: [260, 800], of: "pebble" });
    for (const [at, dur, chord, loud] of [[0, 0.4, [-7, -3], 0.16], [0.32, 0.4, [-5, -1], 0.17], [0.64, 1.9, [-7, 0, 4, 9], 0.17]] as const) for (const step of chord) horn(into, at, dur, step, loud, 0.04);
    [7, 9, 11, 14].forEach((step, n) => horn(into, 0.92 + n * 0.15, n === 3 ? 1.3 : 0.32, step, 0.13, 0.02));
    bell(into, 0.64, -7, 0.35, 1.8);
    bell(into, 1.37, 14, 0.12, 1.2);
    light(into, roll, 1.37, 1.2, 0.05);
  }
  if (name === "opens") {
    // A stone door gives way, air comes through, and far behind it lies something bright.
    air(into, roll, { dur: 0.95, gain: 0.55, rise: 0.25, fall: 4, q: 0.9, kind: "low", hz: [140, 380, 200], flutter: [17, 0.5] });
    creak(into, roll, { at: 0.05, dur: 0.7, gain: 0.35, rate: [16, 34], hz: 190 });
    grains(into, roll, { dur: 0.9, count: 12, gain: 0.26, hz: [220, 900], of: "pebble", lean: 1 });
    drum(into, roll, 0.82, 0.8, 120);
    air(into, roll, { at: 0.7, dur: 1.3, gain: 0.2, rise: 0.4, fall: 3, q: 1.2, hz: [500, 1500, 800] });
    [[-7, 0.82], [0, 0.86], [4, 0.95], [8, 1.06], [11, 1.2]].forEach(([step, at]) => horn(into, at!, 1.6, step!, 0.12, 0.18));
    bell(into, 1.2, 14, 0.14, 1.2);
    light(into, roll, 1, 1.3, 0.05);
  }
  if (name === "match") {
    drum(into, roll, 0, 0.6);
    drum(into, roll, 0.14, 0.5);
    drum(into, roll, 0.28, 0.9, 130);
    [4, 7].forEach((step, n) => horn(into, n * 0.14, 0.18, step, 0.17, 0.015));
    for (const step of [0, 4, 9, 11]) horn(into, 0.28, 1.35, step, 0.12, 0.025);
    bell(into, 0.28, 7, 0.2, 1);
    light(into, roll, 0.4, 0.9, 0.05);
  }
  if (name === "champion") {
    for (const [at, loud] of [[0, 0.7], [0.18, 0.45], [0.27, 0.45], [0.36, 0.8], [0.9, 0.8], [1.35, 1]] as const) drum(into, roll, at, loud, 128);
    ([[4, 0, 0.17], [4, 0.18, 0.08], [4, 0.27, 0.08], [7, 0.36, 0.5], [6, 0.72, 0.17], [7, 0.9, 0.22], [9, 1.12, 0.22], [11, 1.35, 1.9]] as const).forEach(([step, at, dur]) => horn(into, at, dur + 0.12, step, 0.19, 0.015));
    for (const [at, dur, chord] of [[0.36, 0.5, [-3, 0]], [0.9, 0.42, [-4, 1]], [1.35, 1.9, [-7, 0, 2, 4, 7]]] as const) for (const step of chord) horn(into, at, dur, step, 0.09, 0.04);
    bell(into, 1.35, 7, 0.24, 1.6);
    bell(into, 1.5, 14, 0.12, 1.3);
    light(into, roll, 1.4, 1.6, 0.06);
  }
  return finish(room(into, 0.34, 0.6), LEVELS.moment, LEVELS.most);
}
