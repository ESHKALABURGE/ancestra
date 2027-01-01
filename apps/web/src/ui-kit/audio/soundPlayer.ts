// Plays what synth.ts makes, on the game's own bus: the sound button, the volume and the first touch count here too.
import { ancestraAudio } from "./audioEngine";
import { isPageHidden } from "./pageSight";
import { SYNTH_RATE, type Clip } from "./synth";
import type { AudioBus } from "./types";

/** How a sound is played: how many seconds from now, how loud, from which side (-1 left, 1 right), and how high. */
export interface PlayAs {
  at?: number;
  gain?: number;
  side?: number;
  pitch?: number;
}
/** Stops a sound that has not been heard yet, or lets it go quickly. */
export type StopSound = () => void;
const nothing: StopSound = () => {};

/** So many sounds may be heard at full strength. With more, each is a little softer, so that together they stay as loud. */
const FULL = 3;
/** And so many at all: whatever comes on top would only be mud. */
const MOST = 14;
/** How loud all of it is on the game's bus. Measured, so that a skill stays under the music of a fight. */
const DESK_LEVEL = 0.5;
/** How many made sounds are kept. A fight has up to thirty skills. */
const KEPT = 96;

const made = new Map<string, Clip>();
function clipFor(key: string, make: () => Clip): Clip {
  const kept = made.get(key);
  // Asked for again, so it goes to the end of the row. The first of the row is let go.
  if (kept) made.delete(key);
  const samples = kept ?? make();
  made.set(key, samples);
  if (made.size > KEPT) made.delete(made.keys().next().value!);
  return samples;
}

interface Desk {
  into: AudioNode;
  buffers: WeakMap<Clip, AudioBuffer>;
  /** When each sound that plays now ends. */
  ends: number[];
}
const desks = new WeakMap<BaseAudioContext, Desk>();
/** Everything made here goes through one desk that holds back what gets too loud, before the game's own bus. */
function deskFor(ctx: BaseAudioContext, out: AudioNode): Desk {
  const known = desks.get(ctx);
  if (known) return known;
  let into = out;
  if (typeof ctx.createDynamicsCompressor === "function") {
    const hold = ctx.createDynamicsCompressor();
    hold.threshold.value = -12;
    hold.knee.value = 6;
    hold.ratio.value = 14;
    hold.attack.value = 0.002;
    hold.release.value = 0.12;
    const level = ctx.createGain();
    level.gain.value = DESK_LEVEL;
    hold.connect(level);
    level.connect(out);
    into = hold;
  }
  const desk = { into, buffers: new WeakMap<Clip, AudioBuffer>(), ends: [] };
  desks.set(ctx, desk);
  return desk;
}

/** Plays one sound. `key` names it, so that it is made only once. Silent while muted, before the first touch, and in the background. */
export function playSound(key: string, make: () => Clip, { at = 0, gain = 1, side = 0, pitch = 1 }: PlayAs = {}, bus: AudioBus = ancestraAudio): StopSound {
  try {
    if (!bus.canPlaySfx() || isPageHidden()) return nothing;
    const ctx = bus.ensureContext();
    const out = bus.getMasterNode();
    // Asked for before the first touch, it must not wait and be heard with that touch.
    if (!ctx || !out || ctx.state !== "running") return nothing;
    const samples = clipFor(key, make);
    const desk = deskFor(ctx, out);
    let buffer = desk.buffers.get(samples);
    if (!buffer) {
      buffer = ctx.createBuffer(1, samples.length, SYNTH_RATE);
      buffer.getChannelData(0).set(samples);
      desk.buffers.set(samples, buffer);
    }
    const start = ctx.currentTime + Math.max(0, at);
    const end = start + buffer.duration / pitch;
    desk.ends = desk.ends.filter((time) => time > ctx.currentTime);
    // Only what is heard at the same moment counts, not what comes later in the same move.
    if (desk.ends.length >= MOST) return nothing;
    const together = desk.ends.filter((time) => time > start).length + 1;
    desk.ends.push(end);

    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = pitch;
    const level = ctx.createGain();
    level.gain.value = gain * Math.min(1, Math.sqrt(FULL / together));
    source.connect(level);
    let last: AudioNode = level;
    if (side !== 0 && typeof ctx.createStereoPanner === "function") {
      const pan = ctx.createStereoPanner();
      pan.pan.value = Math.max(-1, Math.min(1, side));
      level.connect(pan);
      last = pan;
    }
    last.connect(desk.into);
    source.onended = () => last.disconnect();
    source.start(start);
    return () => {
      try {
        const now = ctx.currentTime;
        level.gain.setTargetAtTime(0, now, 0.03);
        source.stop(Math.max(now, 0) + 0.16);
      } catch {
        // It has ended already.
      }
    };
  } catch {
    // A sound is never worth stopping the game for.
    return nothing;
  }
}

const waiting: (() => void)[] = [];
let working = false;
/** A phone makes a sound in a few milliseconds. One at a time, and only while nothing else is going on. */
function workOn() {
  const idle = typeof requestIdleCallback === "function" ? (work: () => void) => requestIdleCallback(work, { timeout: 1500 }) : (work: () => void) => setTimeout(work, 60);
  idle(() => {
    waiting.shift()?.();
    if (waiting.length > 0) workOn();
    else working = false;
  });
}
/** Makes sounds ahead of time, so that nothing has to be made in the middle of a move. */
export function prepareSounds(make: () => void, bus: AudioBus = ancestraAudio): void {
  if (!bus.canPlaySfx()) return;
  waiting.push(() => {
    try {
      make();
    } catch {
      // Then it is made when it is needed.
    }
  });
  if (working) return;
  working = true;
  workOn();
}
