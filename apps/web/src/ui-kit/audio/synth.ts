// The workbench the sounds of a fight and of the big moments are made on (#567): plain sums over numbers.
//
// A sound is made once, as a short row of samples, and played from there. That way the same sound can be made and
// measured without a browser, it always comes out the same for the same seed, and playing it costs a phone next to
// nothing. Nothing here knows about skills: skillSound.ts and momentSound.ts say what a sound is made of.

/** Samples in a second. The game's own warm filter takes away everything above 7 kHz, so more would not be heard. */
export const SYNTH_RATE = 24000;
const TAU = Math.PI * 2;

export type Clip = Float32Array<ArrayBuffer>;
export const clip = (seconds: number): Clip => new Float32Array(Math.max(1, Math.round(seconds * SYNTH_RATE)));

/** A number from any text, always the same one. */
export function seedOf(text: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) hash = Math.imul(hash ^ text.charCodeAt(i), 0x01000193);
  // Stirred once more, or ids that end the same would begin the same.
  hash = Math.imul(hash ^ (hash >>> 15), 0x85ebca6b);
  return (hash ^ (hash >>> 13)) >>> 0;
}

export interface Dice {
  (): number;
  /** Between two numbers. */
  in(from: number, to: number): number;
  of<T>(list: readonly T[]): T;
}
/** Chance that always falls the same way for the same seed. */
export function dice(seed: number): Dice {
  let state = seed >>> 0;
  const roll = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return Object.assign(roll, { in: (from: number, to: number) => from + (to - from) * roll(), of: <T>(list: readonly T[]) => list[Math.floor(roll() * list.length)]! });
}

/** When something starts, how long it is, how loud, how fast it comes (`rise`, seconds) and how quickly it dies (`fall`). */
interface Shape {
  at?: number;
  dur: number;
  gain: number;
  rise?: number;
  fall?: number;
}
/** Loudness over time: it swells, dies away, and always ends in silence so that nothing clicks. One row, used again for every part. */
let scratch = new Float32Array(SYNTH_RATE);
function envelope({ dur, rise = 0.004, fall = 5 }: Shape, length: number): Float32Array {
  if (scratch.length < length) scratch = new Float32Array(length);
  const up = Math.min(length, Math.ceil(rise * SYNTH_RATE));
  for (let i = 0; i < up; i += 1) scratch[i] = 0.5 - 0.5 * Math.cos((Math.PI * i) / (rise * SYNTH_RATE));
  const step = Math.exp(-fall / (dur * SYNTH_RATE));
  let level = 1;
  for (let i = up; i < length; i += 1) scratch[i] = level *= step;
  const whole = dur * SYNTH_RATE;
  for (let i = Math.max(0, Math.floor(whole * 0.82)); i < length; i += 1) {
    const left = Math.max(0, (whole - i) / (whole * 0.18));
    if (left < 1) scratch[i]! *= left * left * (3 - 2 * left);
  }
  return scratch;
}
const glide = (from: number, to: number, share: number) => from * (to / from) ** share;

/** The part of `into` a sound fills. */
function span(into: Clip, { at = 0, dur }: Shape): [number, number] {
  const from = Math.max(0, Math.round(at * SYNTH_RATE));
  return [from, Math.min(into.length, from + Math.round(dur * SYNTH_RATE))];
}

/** A circle in steps. Looking a sine up is many times quicker than working it out, and nobody hears the difference. */
const CIRCLE = 8192;
const SINE = Float32Array.from({ length: CIRCLE }, (_, i) => Math.sin((TAU * i) / CIRCLE));
const wave = (turns: number) => SINE[(turns * CIRCLE) & (CIRCLE - 1)]!;
/** How often something that moves slowly is worked out again: every so many samples. */
const STEP = 16;

/** How many overtones a tone has: a pure one, a round one, a reed. Few, so that nothing gets sharp. */
const OVERTONES = { sine: [1], round: [1, 0.3, 0.11], reed: [1, 0.42, 0.3, 0.16, 0.1] } as const;

export interface Tone extends Shape {
  hz: number;
  /** Where the pitch ends, and how early it is there: 1 is at the very end. */
  to?: number;
  by?: number;
  shape?: keyof typeof OVERTONES;
  /** Trembling: how often a second, and how far as a share of the pitch. */
  tremble?: readonly [number, number];
  /** Bell-like overtones that fade: how far apart, and how strong. */
  bell?: readonly [ratio: number, depth: number];
}
export function tone(into: Clip, one: Tone): void {
  const [from, end] = span(into, one);
  const { hz, to = hz, by = 1, shape = "sine", tremble, bell } = one;
  const partials = OVERTONES[shape];
  const loud = envelope(one, end - from);
  let phase = 0;
  let turn = hz / SYNTH_RATE;
  let count = 1;
  let depth = 0;
  for (let i = from; i < end; i += 1) {
    const n = i - from;
    if (n % STEP === 0) {
      const t = n / SYNTH_RATE;
      const share = Math.min(1, t / (one.dur * by));
      const pitch = (to === hz ? hz : glide(hz, to, share * (2 - share))) * (tremble ? 1 + tremble[1] * wave(tremble[0] * t) : 1);
      turn = pitch / SYNTH_RATE;
      count = Math.max(1, Math.min(partials.length, Math.floor(9000 / pitch)));
      if (bell) depth = (bell[1] * Math.exp((-6 * t) / one.dur)) / TAU;
    }
    phase += turn;
    let value = 0;
    if (bell) value = wave(phase + 4 + depth * wave(phase * bell[0]));
    else for (let k = 0; k < count; k += 1) value += partials[k]! * wave(phase * (k + 1));
    into[i]! += value * one.gain * loud[n]!;
  }
}

/** A filter that may move while it runs. */
function filter() {
  let low = 0;
  let band = 0;
  let g = 0;
  let k = 1;
  return {
    set(hz: number, q: number) {
      g = Math.tan((Math.PI * Math.min(hz, SYNTH_RATE * 0.45)) / SYNTH_RATE);
      k = 1 / q;
    },
    run(input: number, kind: "low" | "band" | "high"): number {
      const high = (input - (g + k) * band - low) / (1 + g * (g + k));
      const nextBand = band + g * high;
      const nextLow = low + g * nextBand;
      band = nextBand + g * high;
      low = nextLow + g * nextBand;
      return kind === "low" ? nextLow : kind === "band" ? nextBand * k : high;
    },
  };
}

export interface Air extends Shape {
  /** The colour of the air as it goes: two or three pitches it passes. */
  hz: readonly number[];
  q?: number;
  kind?: "low" | "band" | "high";
  /** Fluttering: how often a second, and how deep, 0 to 1. */
  flutter?: readonly [number, number];
}
/** Moving air: a swing, a flame, a wave, a breath. */
export function air(into: Clip, roll: Dice, one: Air): void {
  const [from, end] = span(into, one);
  const { hz, q = 1, kind = "band", flutter } = one;
  const sieve = filter();
  const last = hz.length - 1;
  // A narrow band lets less through, so it is made up for.
  const makeUp = one.gain * (kind === "band" ? Math.sqrt(q) * 1.6 : 1);
  const loud = envelope(one, end - from);
  for (let i = from; i < end; i += 1) {
    const n = i - from;
    if (n % STEP === 0 && (last > 0 || n === 0)) {
      const along = (n / SYNTH_RATE / one.dur) * last;
      const step = Math.max(0, Math.min(last - 1, Math.floor(along)));
      sieve.set(last === 0 ? hz[0]! : glide(hz[step]!, hz[step + 1]!, along - step), q);
    }
    let level = makeUp * loud[n]!;
    if (flutter) level *= 1 - flutter[1] * (0.5 + 0.5 * wave((flutter[0] * n) / SYNTH_RATE));
    into[i]! += sieve.run(roll() * 2 - 1, kind) * level;
  }
}

/** Partials of things that ring when they are struck: how high, how loud, and how many seconds they last. */
export const RINGS = {
  stone: [[1, 1, 0.16], [1.52, 0.62, 0.11], [2.31, 0.45, 0.07], [3.7, 0.3, 0.035], [5.1, 0.16, 0.02]],
  wood: [[1, 1, 0.1], [2.42, 0.5, 0.05], [4.1, 0.2, 0.025]],
  glass: [[1, 1, 0.42], [2.01, 0.28, 0.24], [2.76, 0.22, 0.17], [4.07, 0.09, 0.09]],
  bronze: [[1, 1, 0.75], [1.19, 0.4, 0.5], [2, 0.45, 0.4], [2.74, 0.26, 0.26], [3.76, 0.12, 0.14]],
} as const satisfies Record<string, readonly (readonly [number, number, number])[]>;

export interface Ring {
  at?: number;
  hz: number;
  gain: number;
  of: keyof typeof RINGS;
  /** How long it rings, against how long that thing usually does. */
  long?: number;
  /** How softly it is struck, in seconds. */
  rise?: number;
}
export function ring(into: Clip, { at = 0, hz, gain, of, long = 1, rise = 0.0015 }: Ring): void {
  const from = Math.max(0, Math.round(at * SYNTH_RATE));
  for (const [ratio, part, seconds] of RINGS[of]) {
    if (hz * ratio > 8000) continue;
    // Struck once and left alone: each sample follows from the two before it.
    const length = Math.min(into.length - from, Math.round(seconds * long * 5 * SYNTH_RATE));
    const fade = Math.exp(-1 / (seconds * long * SYNTH_RATE));
    const turn = (TAU * hz * ratio) / SYNTH_RATE;
    const again = 2 * fade * Math.cos(turn);
    let before = 0;
    let now = fade * Math.sin(turn);
    const soft = rise * SYNTH_RATE;
    // It also ends softly where there is no more room for it.
    const last = Math.min(length * 0.3, SYNTH_RATE * 0.25);
    for (let i = 1; i < length; i += 1) {
      const swell = i < soft ? i / soft : Math.min(1, (length - i) / last);
      into[from + i]! += now * gain * part * swell;
      const next = again * now - fade * fade * before;
      before = now;
      now = next;
    }
  }
}

export interface Grains {
  at?: number;
  dur: number;
  count: number;
  gain: number;
  /** The pitches they lie between. */
  hz: readonly [number, number];
  of: "crackle" | "drop" | "pebble" | "leaf" | "spark";
  /** Above 1 most come early, under 1 most come late. */
  lean?: number;
}
/** Many small things: embers, drops, pebbles, leaves, sparks of light. */
export function grains(into: Clip, roll: Dice, { at = 0, dur, count, gain, hz: [low, high], of, lean = 1.7 }: Grains): void {
  for (let n = 0; n < count; n += 1) {
    const start = at + dur * roll() ** lean;
    const hz = glide(low, high, roll());
    const loud = gain * (0.35 + 0.65 * roll()) * (1 - 0.45 * ((start - at) / dur));
    if (of === "crackle") air(into, roll, { at: start, dur: 0.008 + 0.014 * roll(), gain: loud * 1.5, rise: 0.0008, fall: 4, hz: [hz], q: 3 });
    if (of === "leaf") air(into, roll, { at: start, dur: 0.03 + 0.05 * roll(), gain: loud, rise: 0.01, fall: 3, hz: [hz, hz * 1.25], q: 1.3 });
    if (of === "drop") tone(into, { at: start, dur: 0.045 + 0.05 * roll(), gain: loud, rise: 0.003, fall: 5, hz, to: hz * (1.35 + 0.5 * roll()), by: 0.7 });
    if (of === "pebble") ring(into, { at: start, hz, gain: loud, of: "stone", long: 0.25 });
    if (of === "spark") tone(into, { at: start, dur: 0.12 + 0.12 * roll(), gain: loud, rise: 0.004, fall: 5, hz });
  }
}

/** A plucked string, or a branch that springs back. `dull` from 0 to 1 is how soon it loses its brightness. */
export function pluck(into: Clip, roll: Dice, { at = 0, dur, hz, gain, dull = 0.5 }: { at?: number; dur: number; hz: number; gain: number; dull?: number }): void {
  const [from, end] = span(into, { at, dur, gain });
  const size = Math.max(2, Math.round(SYNTH_RATE / hz));
  const string = new Float32Array(size);
  const loud = envelope({ dur, gain, rise: 0.002, fall: 2.5 }, end - from);
  let soft = 0;
  for (let i = 0; i < size; i += 1) string[i] = soft += (roll() * 2 - 1 - soft) * (1 - dull * 0.75);
  let before = 0;
  for (let i = from; i < end; i += 1) {
    const place = (i - from) % size;
    const now = string[place]!;
    string[place] = 0.996 * (now * (1 - dull * 0.5) + before * dull * 0.5);
    before = now;
    into[i]! += now * gain * 2 * loud[i - from]!;
  }
}

/** Wood under strain: it sticks and slips, faster or slower as it bends. */
export function creak(into: Clip, roll: Dice, { at = 0, dur, gain, rate: [slow, fast], hz }: { at?: number; dur: number; gain: number; rate: readonly [number, number]; hz: number }): void {
  const [from, end] = span(into, { at, dur, gain });
  const bodies = [1, 2.3, 3.9].map((ratio) => {
    const one = filter();
    one.set(hz * ratio, 9);
    return one;
  });
  const loud = envelope({ dur, gain, rise: dur * 0.3, fall: 1.2 }, end - from);
  let next = 0;
  let kick = 0;
  for (let i = from; i < end; i += 1) {
    const t = (i - from) / SYNTH_RATE;
    if (t >= next) {
      kick = 0.6 + 0.4 * roll();
      next = t + (1 / glide(slow, fast, t / dur)) * roll.in(0.8, 1.2);
    }
    let value = 0;
    bodies.forEach((body, n) => (value += body.run(kick, "band") / (1 + n * 0.8)));
    kick *= 0.82;
    into[i]! += value * gain * 7 * loud[i - from]!;
  }
}

/** The place a sound is in: a few soft echoes behind it. Gives the clip back longer. */
export function room(dry: Clip, wet: number, seconds: number): Clip {
  const out = clip(dry.length / SYNTH_RATE + seconds);
  out.set(dry);
  const echo = new Float32Array(out.length);
  for (const delay of [0.0297, 0.0371, 0.0411, 0.0437]) {
    const size = Math.round(delay * SYNTH_RATE);
    const line = new Float32Array(size);
    const back = 10 ** ((-3 * delay) / seconds);
    let soft = 0;
    for (let i = 0; i < out.length; i += 1) {
      const heard = line[i % size]!;
      soft += (heard - soft) * 0.42;
      line[i % size] = (i < dry.length ? dry[i]! : 0) + soft * back;
      echo[i]! += heard;
    }
  }
  for (const delay of [0.005, 0.0017]) {
    const size = Math.round(delay * SYNTH_RATE);
    const line = new Float32Array(size);
    for (let i = 0; i < echo.length; i += 1) {
      const heard = line[i % size]!;
      const value = echo[i]! + heard * -0.7;
      line[i % size] = value;
      echo[i] = heard + value * 0.7;
    }
  }
  const fade = Math.round(seconds * 0.5 * SYNTH_RATE);
  for (let i = 0; i < out.length; i += 1) out[i]! += echo[i]! * wet * 0.4 * Math.min(1, (out.length - i) / fade);
  return out;
}

/** How loud a clip is at its loudest tenth of a second, as an ear hears it: low rumble counts less, clear pitches more. */
export function loudness(samples: Clip): number {
  const window = Math.round(SYNTH_RATE * 0.1);
  let low = 0;
  let mid = 0;
  let sum = 0;
  let most = 0;
  const power = new Float32Array(samples.length);
  for (let i = 0; i < samples.length; i += 1) {
    low += (samples[i]! - low) * 0.031; // under 120 Hz
    const clear = samples[i]! - low;
    mid += (clear - mid) * 0.325; // under 1500 Hz
    const heard = clear + 0.58 * (clear - mid);
    power[i] = heard * heard;
    sum += power[i]! - (i >= window ? power[i - window]! : 0);
    most = Math.max(most, sum);
  }
  return Math.sqrt(most / window);
}
export const peak = (samples: Clip): number => samples.reduce((most, value) => Math.max(most, Math.abs(value)), 0);

/**
 * The last touch every sound gets: no rumble a speaker cannot give, nothing sharp on top, and brought to one loudness.
 * `level` is that loudness and `most` the highest any sample may be. What sticks out is rounded off, never cut.
 */
export function finish(samples: Clip, level: number, most: number): Clip {
  let low = 0;
  let soft = 0;
  let softer = 0;
  for (let i = 0; i < samples.length; i += 1) {
    low += (samples[i]! - low) * 0.0118; // 45 Hz
    soft += (samples[i]! - low - soft) * 0.76;
    softer += (soft - softer) * 0.76;
    samples[i] = softer;
  }
  const loud = loudness(samples);
  if (loud > 0) {
    // Rounding makes it a little softer, so it is done twice.
    for (let pass = 0; pass < 2; pass += 1) {
      const gain = level / loudness(samples);
      for (let i = 0; i < samples.length; i += 1) samples[i] = most * Math.tanh((samples[i]! * gain) / most);
    }
  }
  const ramp = Math.min(samples.length, Math.round(SYNTH_RATE * 0.004));
  for (let i = 0; i < ramp; i += 1) samples[samples.length - 1 - i]! *= i / ramp;
  return samples;
}
