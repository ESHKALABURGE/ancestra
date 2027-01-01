// PvE & PvP Ambient Soundscape & Match-Cue Composer for Project Ancestra (#480).
// Pure Web Audio API procedural synthesis aligned with the Daylight Shrine 16-bit RPG palette.
// Strictly ambient atmosphere beds and UI/turn/match-flow cues (what a skill sounds like is in skillSound.ts).
// Safe across SSR, jsdom, autoplay locks, mute toggles, and rapid React mount/unmount cycles.

import { useEffect } from "react";
import { ancestraAudio, setActiveScene } from "./audioEngine";
import { isPageHidden } from "./pageSight";
import type { AmbientSceneId, AudioStateSnapshot } from "./types";

export type BattleOutcomeResult = "victory" | "defeat" | "escaped";

type PlayableAmbientSceneId = Exclude<AmbientSceneId, "none">;

/** Smooth crossfade duration (seconds) when entering, leaving, or switching ambient beds. */
export const AMBIENT_CROSSFADE_SECONDS = 0.9;

const MUTE_FADE_SECONDS = 0.045;
const PINK_NOISE_DURATION_SECONDS = 4;
const SHORT_NOISE_DURATION_SECONDS = 0.35;

const pinkNoiseCache = new WeakMap<AudioContext, AudioBuffer>();
const shortNoiseCache = new WeakMap<AudioContext, AudioBuffer>();

interface StoppableSource {
  stop(when?: number): void;
}

interface AmbientBedHandle {
  readonly scene: PlayableAmbientSceneId;
  readonly ctx: AudioContext;
  readonly bedGain: GainNode;
  readonly nodes: AudioNode[];
  readonly stoppables: StoppableSource[];
  readonly timers: Set<ReturnType<typeof setTimeout>>;
  cleanupTimer: ReturnType<typeof setTimeout> | null;
  fadingOut: boolean;
  disposed: boolean;
  stopTimers(): void;
  dispose(): void;
}

interface SceneClaim {
  id: number;
  scene: PlayableAmbientSceneId;
}

let desiredScene: AmbientSceneId = "none";
let activeBed: AmbientBedHandle | null = null;
const fadingBeds = new Set<AmbientBedHandle>();
let subscribedToBus = false;
let syncingSceneSnapshot = false;
let nextClaimId = 1;
const sceneClaims: SceneClaim[] = [];

// ---------------------------------------------------------------------------
// Safe Web Audio primitives (never throw in jsdom, SSR, or strict mocks)
// ---------------------------------------------------------------------------

function safeCall(fn: () => void): void {
  try {
    fn();
  } catch {
    // Ignore non-fatal Web Audio errors (e.g. closed context or stubbed test nodes).
  }
}

function setParam(param: AudioParam | undefined, value: number, time: number): void {
  if (!param) return;
  safeCall(() => {
    if (typeof param.setValueAtTime === "function") {
      param.setValueAtTime(value, time);
    } else {
      param.value = value;
    }
  });
}

function cancelParam(param: AudioParam | undefined, time: number): void {
  if (!param) return;
  safeCall(() => {
    if (typeof param.cancelScheduledValues === "function") {
      param.cancelScheduledValues(time);
    }
  });
}

function rampLinear(param: AudioParam | undefined, target: number, endTime: number): void {
  if (!param) return;
  safeCall(() => {
    if (typeof param.linearRampToValueAtTime === "function") {
      param.linearRampToValueAtTime(target, endTime);
    } else {
      param.value = target;
    }
  });
}

function rampExponential(param: AudioParam | undefined, target: number, endTime: number): void {
  if (!param) return;
  const safeTarget = Math.max(0.0001, target);
  safeCall(() => {
    if (typeof param.exponentialRampToValueAtTime === "function") {
      param.exponentialRampToValueAtTime(safeTarget, endTime);
    } else if (typeof param.linearRampToValueAtTime === "function") {
      param.linearRampToValueAtTime(safeTarget, endTime);
    } else {
      param.value = safeTarget;
    }
  });
}

function disconnectNodes(nodes: AudioNode[]): void {
  for (const node of nodes) {
    safeCall(() => {
      node.disconnect();
    });
  }
}

function bindAutoDisconnect(primary: AudioScheduledSourceNode, nodes: AudioNode[]): void {
  safeCall(() => {
    primary.onended = () => {
      disconnectNodes(nodes);
    };
  });
}

function randomBetween(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

function pickRandom<T>(items: readonly T[]): T {
  return items[Math.floor(Math.random() * items.length)] ?? items[0];
}

// ---------------------------------------------------------------------------
// Procedural seamless noise buffers (cached per AudioContext via WeakMap)
// ---------------------------------------------------------------------------

function getPinkNoiseBuffer(ctx: AudioContext): AudioBuffer | null {
  const cached = pinkNoiseCache.get(ctx);
  if (cached) return cached;

  try {
    const sampleRate = ctx.sampleRate || 44100;
    const frameCount = Math.max(1, Math.floor(sampleRate * PINK_NOISE_DURATION_SECONDS));
    const crossfadeFrames = Math.min(Math.floor(sampleRate * 0.25), Math.floor(frameCount / 4));
    const buffer = ctx.createBuffer(1, frameCount, sampleRate);
    if (typeof buffer.getChannelData !== "function") {
      pinkNoiseCache.set(ctx, buffer);
      return buffer;
    }

    const data = buffer.getChannelData(0);
    // Paul Kellet 7-pole pink noise filter for warm -3 dB/octave rolloff.
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    let b3 = 0;
    let b4 = 0;
    let b5 = 0;
    let b6 = 0;

    const nextPink = (): number => {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.969 * b2 + white * 0.153852;
      b3 = 0.8665 * b3 + white * 0.3104856;
      b4 = 0.55 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.016898;
      const sample = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11;
      b6 = white * 0.115926;
      return Math.max(-0.95, Math.min(0.95, sample));
    };

    // Settle filter state before capturing loop samples.
    for (let i = 0; i < 128; i += 1) {
      nextPink();
    }
    for (let i = 0; i < frameCount; i += 1) {
      data[i] = nextPink();
    }
    // Equal-power wrap-around tail blend for a completely click-free loop seam.
    for (let i = 0; i < crossfadeFrames; i += 1) {
      const tailSample = nextPink();
      const progress = i / crossfadeFrames;
      const headWeight = Math.sin(progress * Math.PI * 0.5);
      const tailWeight = Math.cos(progress * Math.PI * 0.5);
      data[i] = data[i] * headWeight + tailSample * tailWeight;
    }

    pinkNoiseCache.set(ctx, buffer);
    return buffer;
  } catch {
    return null;
  }
}

function getShortNoiseBuffer(ctx: AudioContext): AudioBuffer | null {
  const cached = shortNoiseCache.get(ctx);
  if (cached) return cached;

  try {
    const sampleRate = ctx.sampleRate || 44100;
    const frameCount = Math.max(1, Math.floor(sampleRate * SHORT_NOISE_DURATION_SECONDS));
    const buffer = ctx.createBuffer(1, frameCount, sampleRate);
    if (typeof buffer.getChannelData === "function") {
      const data = buffer.getChannelData(0);
      let prev = 0;
      for (let i = 0; i < frameCount; i += 1) {
        // Gentle one-pole softened noise so short transients stay woody and warm.
        const white = Math.random() * 2 - 1;
        prev = prev * 0.42 + white * 0.58;
        data[i] = prev;
      }
    }
    shortNoiseCache.set(ctx, buffer);
    return buffer;
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// Ambient bed lifecycle & crossfade management
// ---------------------------------------------------------------------------

function createAmbientBedHandle(
  ctx: AudioContext,
  scene: PlayableAmbientSceneId,
  destination: AudioNode,
): AmbientBedHandle {
  const bedGain = ctx.createGain();
  const now = ctx.currentTime;
  setParam(bedGain.gain, 0, now);
  bedGain.connect(destination);

  const nodes: AudioNode[] = [bedGain];
  const stoppables: StoppableSource[] = [];
  const timers = new Set<ReturnType<typeof setTimeout>>();

  const handle: AmbientBedHandle = {
    scene,
    ctx,
    bedGain,
    nodes,
    stoppables,
    timers,
    cleanupTimer: null,
    fadingOut: false,
    disposed: false,
    stopTimers() {
      for (const timer of timers) {
        globalThis.clearTimeout(timer);
      }
      timers.clear();
    },
    dispose() {
      if (handle.disposed) return;
      handle.disposed = true;
      handle.fadingOut = true;
      handle.stopTimers();
      if (handle.cleanupTimer !== null) {
        globalThis.clearTimeout(handle.cleanupTimer);
        handle.cleanupTimer = null;
      }
      for (const source of stoppables) {
        safeCall(() => {
          source.stop();
        });
      }
      disconnectNodes(nodes);
      fadingBeds.delete(handle);
      if (activeBed === handle) {
        activeBed = null;
      }
    },
  };

  return handle;
}

function isContextInactive(ctx: AudioContext): boolean {
  // An iPhone also has "interrupted".
  return ctx.state !== "running";
}

function scheduleBedTimeout(bed: AmbientBedHandle, delayMs: number, callback: () => void): void {
  if (bed.disposed || bed.fadingOut) return;
  const timer = globalThis.setTimeout(() => {
    bed.timers.delete(timer);
    if (bed.disposed || bed.fadingOut) return;
    if (!ancestraAudio.canPlayAmbient() || isContextInactive(bed.ctx)) return;
    safeCall(callback);
  }, Math.max(0, Math.round(delayMs)));
  bed.timers.add(timer);
}

function createLoopedPinkSource(
  ctx: AudioContext,
  bed: AmbientBedHandle,
  offsetSeconds = 0,
): AudioBufferSourceNode | null {
  const buffer = getPinkNoiseBuffer(ctx);
  if (!buffer) return null;
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  bed.nodes.push(source);
  bed.stoppables.push(source);
  const startOffset = buffer.duration > 0 ? offsetSeconds % buffer.duration : 0;
  source.start(ctx.currentTime, startOffset);
  return source;
}

function createLfo(
  ctx: AudioContext,
  bed: AmbientBedHandle,
  frequencyHz: number,
  depth: number,
  target: AudioParam,
): void {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = "sine";
  setParam(osc.frequency, frequencyHz, ctx.currentTime);
  setParam(gain.gain, depth, ctx.currentTime);
  osc.connect(gain);
  gain.connect(target);
  bed.nodes.push(osc, gain);
  bed.stoppables.push(osc);
  osc.start(ctx.currentTime);
}

// ---------------------------------------------------------------------------
// Scene 1: Wakeshore - coastal ocean surf swells (~0.11 Hz) + distant wind chimes
// ---------------------------------------------------------------------------

const WAKESHORE_CHIME_NOTES = [587.33, 659.25, 739.99, 880.0, 987.77, 1174.66] as const;

function triggerWindChime(ctx: AudioContext, destination: AudioNode, delayOffset = 0): void {
  const start = ctx.currentTime + delayOffset;
  const freq = pickRandom(WAKESHORE_CHIME_NOTES);
  const decay = randomBetween(1.8, 2.5);
  const peak = randomBetween(0.055, 0.085);

  const filter = ctx.createBiquadFilter();
  filter.type = "lowpass";
  setParam(filter.frequency, 2400, start);
  filter.connect(destination);

  const bodyOsc = ctx.createOscillator();
  const bodyGain = ctx.createGain();
  bodyOsc.type = "sine";
  setParam(bodyOsc.frequency, freq, start);
  setParam(bodyGain.gain, 0.0001, start);
  rampLinear(bodyGain.gain, peak, start + 0.028);
  rampExponential(bodyGain.gain, 0.0001, start + decay);
  bodyOsc.connect(bodyGain);
  bodyGain.connect(filter);

  const overtoneOsc = ctx.createOscillator();
  const overtoneGain = ctx.createGain();
  overtoneOsc.type = "sine";
  // Tubular temple-chime partial ratio (~2.756x) kept whisper-soft.
  setParam(overtoneOsc.frequency, freq * 2.756, start);
  setParam(overtoneGain.gain, 0.0001, start);
  rampLinear(overtoneGain.gain, peak * 0.12, start + 0.02);
  rampExponential(overtoneGain.gain, 0.0001, start + decay * 0.45);
  overtoneOsc.connect(overtoneGain);
  overtoneGain.connect(filter);

  const localNodes: AudioNode[] = [bodyOsc, bodyGain, overtoneOsc, overtoneGain, filter];
  bindAutoDisconnect(bodyOsc, localNodes);

  bodyOsc.start(start);
  overtoneOsc.start(start);
  bodyOsc.stop(start + decay + 0.05);
  overtoneOsc.stop(start + decay * 0.48 + 0.04);
}

function buildWakeshoreBed(ctx: AudioContext, bed: AmbientBedHandle): void {
  const now = ctx.currentTime;

  // Primary ocean surf swell modulated by an ~0.11 Hz wave-tide LFO (~9.1 s period).
  const surfSource = createLoopedPinkSource(ctx, bed, 0);
  if (surfSource) {
    const surfFilter = ctx.createBiquadFilter();
    surfFilter.type = "lowpass";
    setParam(surfFilter.frequency, 360, now);
    setParam(surfFilter.Q, 0.7, now);

    const surfGain = ctx.createGain();
    setParam(surfGain.gain, 0.34, now);

    surfSource.connect(surfFilter);
    surfFilter.connect(surfGain);
    surfGain.connect(bed.bedGain);
    bed.nodes.push(surfFilter, surfGain);

    const tideLfo = ctx.createOscillator();
    const tideFilterDepth = ctx.createGain();
    const tideAmpDepth = ctx.createGain();
    tideLfo.type = "sine";
    setParam(tideLfo.frequency, 0.11, now);
    setParam(tideFilterDepth.gain, 210, now);
    setParam(tideAmpDepth.gain, 0.145, now);

    tideLfo.connect(tideFilterDepth);
    tideFilterDepth.connect(surfFilter.frequency);
    tideLfo.connect(tideAmpDepth);
    tideAmpDepth.connect(surfGain.gain);
    bed.nodes.push(tideLfo, tideFilterDepth, tideAmpDepth);
    bed.stoppables.push(tideLfo);
    tideLfo.start(now);
  }

  // Secondary decorrelated shoreline foam with an irrational LFO ratio so waves never repeat identically.
  const foamSource = createLoopedPinkSource(ctx, bed, 1.73);
  if (foamSource) {
    const foamFilter = ctx.createBiquadFilter();
    foamFilter.type = "bandpass";
    setParam(foamFilter.frequency, 680, now);
    setParam(foamFilter.Q, 0.9, now);

    const foamGain = ctx.createGain();
    setParam(foamGain.gain, 0.075, now);

    foamSource.connect(foamFilter);
    foamFilter.connect(foamGain);
    foamGain.connect(bed.bedGain);
    bed.nodes.push(foamFilter, foamGain);

    createLfo(ctx, bed, 0.073, 0.032, foamGain.gain);
  }

  // Sparse sunlit wind-chime harmonics drifting across the bay.
  const scheduleNextChime = (initial = false): void => {
    const delayMs = initial ? randomBetween(2000, 4600) : randomBetween(4800, 10200);
    scheduleBedTimeout(bed, delayMs, () => {
      triggerWindChime(ctx, bed.bedGain, 0);
      if (Math.random() < 0.35) {
        triggerWindChime(ctx, bed.bedGain, randomBetween(0.2, 0.34));
      }
      scheduleNextChime(false);
    });
  };
  scheduleNextChime(true);
}

// ---------------------------------------------------------------------------
// Scene 2: Cinderback - warm deep volcanic earth hum (55-90 Hz) + glowing ember crackles
// ---------------------------------------------------------------------------

function triggerEmberCrackle(ctx: AudioContext, destination: AudioNode, delayOffset = 0): void {
  const noiseBuffer = getShortNoiseBuffer(ctx);
  if (!noiseBuffer) return;

  const start = ctx.currentTime + delayOffset;
  const duration = randomBetween(0.016, 0.032);
  const peak = randomBetween(0.065, 0.135);

  const source = ctx.createBufferSource();
  source.buffer = noiseBuffer;

  const band = ctx.createBiquadFilter();
  band.type = "bandpass";
  setParam(band.frequency, randomBetween(1000, 2450), start);
  setParam(band.Q, 3.4, start);

  const warmthCeiling = ctx.createBiquadFilter();
  warmthCeiling.type = "lowpass";
  setParam(warmthCeiling.frequency, 3000, start);

  const gain = ctx.createGain();
  setParam(gain.gain, 0.0001, start);
  rampLinear(gain.gain, peak, start + 0.0025);
  rampExponential(gain.gain, 0.0001, start + duration);

  source.connect(band);
  band.connect(warmthCeiling);
  warmthCeiling.connect(gain);
  gain.connect(destination);

  const localNodes: AudioNode[] = [source, band, warmthCeiling, gain];
  bindAutoDisconnect(source, localNodes);

  const maxOffset = Math.max(0, noiseBuffer.duration - duration - 0.02);
  const offset = maxOffset > 0 ? Math.random() * maxOffset : 0;
  source.start(start, offset, duration + 0.01);
}

function buildCinderbackBed(ctx: AudioContext, bed: AmbientBedHandle): void {
  const now = ctx.currentTime;

  // Deep volcanic earth drone centered between 55 Hz (A1) and 82.4 Hz (E2).
  const humFilter = ctx.createBiquadFilter();
  humFilter.type = "lowpass";
  setParam(humFilter.frequency, 118, now);
  setParam(humFilter.Q, 1.15, now);

  const humGain = ctx.createGain();
  setParam(humGain.gain, 0.85, now);
  humFilter.connect(humGain);
  humGain.connect(bed.bedGain);

  const subOsc = ctx.createOscillator();
  const subGain = ctx.createGain();
  subOsc.type = "sine";
  setParam(subOsc.frequency, 55.0, now);
  setParam(subGain.gain, 0.32, now);
  subOsc.connect(subGain);
  subGain.connect(humFilter);

  const fifthOsc = ctx.createOscillator();
  const fifthGain = ctx.createGain();
  fifthOsc.type = "triangle";
  setParam(fifthOsc.frequency, 82.41, now);
  setParam(fifthGain.gain, 0.17, now);
  fifthOsc.connect(fifthGain);
  fifthGain.connect(humFilter);

  bed.nodes.push(humFilter, humGain, subOsc, subGain, fifthOsc, fifthGain);
  bed.stoppables.push(subOsc, fifthOsc);
  subOsc.start(now);
  fifthOsc.start(now);

  // Slow geological breath so the earth hum feels warm and alive.
  createLfo(ctx, bed, 0.08, 30, humFilter.frequency);
  createLfo(ctx, bed, 0.062, 0.12, humGain.gain);

  // Distant warm thermal vent air floor.
  const ventSource = createLoopedPinkSource(ctx, bed, 0.91);
  if (ventSource) {
    const ventFilter = ctx.createBiquadFilter();
    ventFilter.type = "lowpass";
    setParam(ventFilter.frequency, 165, now);
    setParam(ventFilter.Q, 1.25, now);

    const ventGain = ctx.createGain();
    setParam(ventGain.gain, 0.21, now);

    ventSource.connect(ventFilter);
    ventFilter.connect(ventGain);
    ventGain.connect(bed.bedGain);
    bed.nodes.push(ventFilter, ventGain);

    createLfo(ctx, bed, 0.057, 0.052, ventGain.gain);
  }

  // Sparse glowing ember micro-crackle pops.
  const scheduleNextEmber = (initial = false): void => {
    const delayMs = initial ? randomBetween(700, 1900) : randomBetween(900, 3500);
    scheduleBedTimeout(bed, delayMs, () => {
      triggerEmberCrackle(ctx, bed.bedGain, 0);
      if (Math.random() < 0.3) {
        triggerEmberCrackle(ctx, bed.bedGain, randomBetween(0.085, 0.165));
      }
      scheduleNextEmber(false);
    });
  };
  scheduleNextEmber(true);
}

// ---------------------------------------------------------------------------
// Scene 3: Underglow - ethereal crystal fifths pad + cavern water-droplet pings
// ---------------------------------------------------------------------------

const UNDERGLOW_DROPLET_NOTES = [587.33, 698.46, 880.0, 1046.5, 1174.66] as const;

function triggerWaterDroplet(ctx: AudioContext, destination: AudioNode): void {
  const baseTime = ctx.currentTime;
  const targetFreq = pickRandom(UNDERGLOW_DROPLET_NOTES);
  const basePeak = randomBetween(0.075, 0.115);

  // Primary droplet + two receding crystalline cavern reflections.
  const echoes = [
    { delay: 0, gainScale: 1.0, cutoff: 2600 },
    { delay: 0.21, gainScale: 0.36, cutoff: 1850 },
    { delay: 0.44, gainScale: 0.15, cutoff: 1350 },
  ] as const;

  for (const echo of echoes) {
    const start = baseTime + echo.delay;
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = "sine";
    // Upward pitch chirp models the resonant air bubble collapse of a real water droplet.
    setParam(osc.frequency, targetFreq * 0.72, start);
    rampExponential(osc.frequency, targetFreq * 1.08, start + 0.048);

    filter.type = "lowpass";
    setParam(filter.frequency, echo.cutoff, start);

    const peak = basePeak * echo.gainScale;
    setParam(gain.gain, 0.0001, start);
    rampLinear(gain.gain, peak, start + 0.004);
    rampExponential(gain.gain, 0.0001, start + 0.18);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(destination);

    const localNodes: AudioNode[] = [osc, filter, gain];
    bindAutoDisconnect(osc, localNodes);

    osc.start(start);
    osc.stop(start + 0.2);
  }
}

function buildUnderglowBed(ctx: AudioContext, bed: AmbientBedHandle): void {
  const now = ctx.currentTime;

  const padFilter = ctx.createBiquadFilter();
  padFilter.type = "lowpass";
  setParam(padFilter.frequency, 680, now);
  setParam(padFilter.Q, 0.9, now);

  const padGain = ctx.createGain();
  setParam(padGain.gain, 0.25, now);
  padFilter.connect(padGain);
  padGain.connect(bed.bedGain);
  bed.nodes.push(padFilter, padGain);

  // Soft detuned fifths (D3 / A3) with airy upper crystal octaves.
  const voices: Array<{ freq: number; detune: number; type: OscillatorType; gain: number }> = [
    { freq: 146.83, detune: -3.5, type: "sine", gain: 0.34 },
    { freq: 146.83, detune: 3.5, type: "sine", gain: 0.34 },
    { freq: 220.0, detune: -3.2, type: "sine", gain: 0.26 },
    { freq: 220.0, detune: 3.2, type: "triangle", gain: 0.14 },
    { freq: 293.66, detune: 2.0, type: "sine", gain: 0.14 },
    { freq: 440.0, detune: -2.0, type: "sine", gain: 0.08 },
  ];

  for (const voice of voices) {
    const osc = ctx.createOscillator();
    const voiceGain = ctx.createGain();
    osc.type = voice.type;
    setParam(osc.frequency, voice.freq, now);
    setParam(osc.detune, voice.detune, now);
    setParam(voiceGain.gain, voice.gain, now);
    osc.connect(voiceGain);
    voiceGain.connect(padFilter);
    bed.nodes.push(osc, voiceGain);
    bed.stoppables.push(osc);
    osc.start(now);
  }

  createLfo(ctx, bed, 0.09, 170, padFilter.frequency);
  createLfo(ctx, bed, 0.068, 0.048, padGain.gain);

  // Subtle cavern air resonance floor.
  const cavernSource = createLoopedPinkSource(ctx, bed, 2.35);
  if (cavernSource) {
    const airFilter = ctx.createBiquadFilter();
    airFilter.type = "bandpass";
    setParam(airFilter.frequency, 280, now);
    setParam(airFilter.Q, 1.1, now);

    const airGain = ctx.createGain();
    setParam(airGain.gain, 0.068, now);

    cavernSource.connect(airFilter);
    airFilter.connect(airGain);
    airGain.connect(bed.bedGain);
    bed.nodes.push(airFilter, airGain);
  }

  // Delicate cavern water-droplet pings.
  const scheduleNextDroplet = (initial = false): void => {
    const delayMs = initial ? randomBetween(1200, 2600) : randomBetween(2400, 6400);
    scheduleBedTimeout(bed, delayMs, () => {
      triggerWaterDroplet(ctx, bed.bedGain);
      scheduleNextDroplet(false);
    });
  };
  scheduleNextDroplet(true);
}

// ---------------------------------------------------------------------------
// Scene 4: PvP Colosseum - dignified low shrine-drum pulse + warm stadium air shimmer
// ---------------------------------------------------------------------------

function triggerShrineDrumHit(ctx: AudioContext, destination: AudioNode, accent: boolean): void {
  const start = ctx.currentTime;
  const startFreq = accent ? 90 : 114;
  const endFreq = accent ? 52 : 74;
  const decay = accent ? 0.28 : 0.19;
  const peak = accent ? 0.31 : 0.185;

  const filter = ctx.createBiquadFilter();
  filter.type = "lowpass";
  setParam(filter.frequency, accent ? 220 : 250, start);
  filter.connect(destination);

  const membraneOsc = ctx.createOscillator();
  const membraneGain = ctx.createGain();
  membraneOsc.type = "sine";
  setParam(membraneOsc.frequency, startFreq, start);
  rampExponential(membraneOsc.frequency, endFreq, start + (accent ? 0.12 : 0.09));
  setParam(membraneGain.gain, 0.0001, start);
  rampLinear(membraneGain.gain, peak, start + 0.008);
  rampExponential(membraneGain.gain, 0.0001, start + decay);

  const warmthOsc = ctx.createOscillator();
  const warmthGain = ctx.createGain();
  warmthOsc.type = "triangle";
  setParam(warmthOsc.frequency, startFreq * 1.5, start);
  rampExponential(warmthOsc.frequency, endFreq * 1.5, start + 0.08);
  setParam(warmthGain.gain, 0.0001, start);
  rampLinear(warmthGain.gain, peak * 0.22, start + 0.006);
  rampExponential(warmthGain.gain, 0.0001, start + decay * 0.55);

  membraneOsc.connect(membraneGain);
  membraneGain.connect(filter);
  warmthOsc.connect(warmthGain);
  warmthGain.connect(filter);

  const localNodes: AudioNode[] = [membraneOsc, membraneGain, warmthOsc, warmthGain, filter];
  bindAutoDisconnect(membraneOsc, localNodes);

  membraneOsc.start(start);
  warmthOsc.start(start);
  membraneOsc.stop(start + decay + 0.04);
  warmthOsc.stop(start + decay * 0.6 + 0.03);

  // Subtle muted wood rim breath on the lighter answer pulse.
  if (!accent) {
    const rimOsc = ctx.createOscillator();
    const rimGain = ctx.createGain();
    rimOsc.type = "triangle";
    setParam(rimOsc.frequency, 390, start);
    setParam(rimGain.gain, 0.0001, start);
    rampLinear(rimGain.gain, 0.036, start + 0.003);
    rampExponential(rimGain.gain, 0.0001, start + 0.028);
    rimOsc.connect(rimGain);
    rimGain.connect(destination);
    bindAutoDisconnect(rimOsc, [rimOsc, rimGain]);
    rimOsc.start(start);
    rimOsc.stop(start + 0.035);
  }
}

function buildPvpColosseumBed(ctx: AudioContext, bed: AmbientBedHandle): void {
  const now = ctx.currentTime;

  // Warm open-air stadium shimmer.
  const airSource = createLoopedPinkSource(ctx, bed, 0.45);
  if (airSource) {
    const airBand = ctx.createBiquadFilter();
    airBand.type = "bandpass";
    setParam(airBand.frequency, 420, now);
    setParam(airBand.Q, 0.7, now);

    const airCeiling = ctx.createBiquadFilter();
    airCeiling.type = "lowpass";
    setParam(airCeiling.frequency, 1100, now);

    const airGain = ctx.createGain();
    setParam(airGain.gain, 0.135, now);

    airSource.connect(airBand);
    airBand.connect(airCeiling);
    airCeiling.connect(airGain);
    airGain.connect(bed.bedGain);
    bed.nodes.push(airBand, airCeiling, airGain);

    createLfo(ctx, bed, 0.13, 0.036, airGain.gain);
  }

  // Dignified open-fifth tension anchor (D2 + A2) for calm strategic focus.
  const droneFilter = ctx.createBiquadFilter();
  droneFilter.type = "lowpass";
  setParam(droneFilter.frequency, 240, now);
  droneFilter.connect(bed.bedGain);

  const rootOsc = ctx.createOscillator();
  const rootGain = ctx.createGain();
  rootOsc.type = "sine";
  setParam(rootOsc.frequency, 73.42, now);
  setParam(rootGain.gain, 0.155, now);
  rootOsc.connect(rootGain);
  rootGain.connect(droneFilter);

  const fifthOsc = ctx.createOscillator();
  const fifthGain = ctx.createGain();
  fifthOsc.type = "sine";
  setParam(fifthOsc.frequency, 110.0, now);
  setParam(fifthGain.gain, 0.085, now);
  fifthOsc.connect(fifthGain);
  fifthGain.connect(droneFilter);

  bed.nodes.push(droneFilter, rootOsc, rootGain, fifthOsc, fifthGain);
  bed.stoppables.push(rootOsc, fifthOsc);
  rootOsc.start(now);
  fifthOsc.start(now);

  // Poised 4-beat shrine-drum cadence at ~72 BPM (beat 0 deep pulse, beat 2 soft answer).
  const beatMs = 833;
  let step = 0;
  let nextExpectedAt = Date.now() + 260;

  const schedulePulseStep = (delayMs: number): void => {
    scheduleBedTimeout(bed, delayMs, () => {
      if (step === 0) {
        triggerShrineDrumHit(ctx, bed.bedGain, true);
      } else if (step === 2) {
        triggerShrineDrumHit(ctx, bed.bedGain, false);
      }
      step = (step + 1) % 4;
      nextExpectedAt += beatMs;
      const driftAdjustedDelay = Math.max(120, nextExpectedAt - Date.now());
      schedulePulseStep(driftAdjustedDelay);
    });
  };
  schedulePulseStep(260);
}

// ---------------------------------------------------------------------------
// Ambient controller (crossfade, mute/unlock reactivity, clean teardown)
// ---------------------------------------------------------------------------

function syncActiveSceneSnapshot(scene: AmbientSceneId): void {
  syncingSceneSnapshot = true;
  safeCall(() => {
    if (typeof setActiveScene === "function") {
      setActiveScene(scene);
    }
  });
  syncingSceneSnapshot = false;
}

function fadeOutBed(bed: AmbientBedHandle, fadeSeconds: number): void {
  if (bed.disposed) return;

  bed.stopTimers();
  if (bed.cleanupTimer !== null) {
    globalThis.clearTimeout(bed.cleanupTimer);
    bed.cleanupTimer = null;
  }

  bed.fadingOut = true;
  if (activeBed === bed) {
    activeBed = null;
  }
  fadingBeds.add(bed);

  if (fadeSeconds > 0 && !isContextInactive(bed.ctx)) {
    const now = bed.ctx.currentTime;
    const currentGain =
      typeof bed.bedGain.gain.value === "number" && Number.isFinite(bed.bedGain.gain.value)
        ? bed.bedGain.gain.value
        : 1;
    cancelParam(bed.bedGain.gain, now);
    setParam(bed.bedGain.gain, currentGain, now);
    rampLinear(bed.bedGain.gain, 0, now + fadeSeconds);

    bed.cleanupTimer = globalThis.setTimeout(() => {
      bed.cleanupTimer = null;
      bed.dispose();
    }, Math.ceil((fadeSeconds + 0.06) * 1000));
  } else {
    bed.dispose();
  }
}

function stopAllBeds(fadeSeconds: number): void {
  if (activeBed) {
    fadeOutBed(activeBed, fadeSeconds);
  }
  if (fadeSeconds <= MUTE_FADE_SECONDS) {
    // Accelerate any lingering crossfade-outs when muting or disabling ambient.
    for (const bed of Array.from(fadingBeds)) {
      fadeOutBed(bed, fadeSeconds);
    }
  }
}

function startBedForScene(scene: PlayableAmbientSceneId): void {
  if (!ancestraAudio.canPlayAmbient()) return;

  const ctx = ancestraAudio.ensureContext();
  if (!ctx || isContextInactive(ctx)) return;

  const destination = ancestraAudio.getAmbientNode() ?? ancestraAudio.getMasterNode();
  if (!destination) return;

  if (activeBed && activeBed.scene === scene && !activeBed.fadingOut && !activeBed.disposed) {
    return;
  }

  if (activeBed) {
    fadeOutBed(activeBed, AMBIENT_CROSSFADE_SECONDS);
  }

  try {
    const bed = createAmbientBedHandle(ctx, scene, destination);
    switch (scene) {
      case "wakeshore":
        buildWakeshoreBed(ctx, bed);
        break;
      case "cinderback":
        buildCinderbackBed(ctx, bed);
        break;
      case "underglow":
        buildUnderglowBed(ctx, bed);
        break;
      case "pvp_colosseum":
        buildPvpColosseumBed(ctx, bed);
        break;
    }

    const now = ctx.currentTime;
    cancelParam(bed.bedGain.gain, now);
    setParam(bed.bedGain.gain, 0, now);
    rampLinear(bed.bedGain.gain, 1, now + AMBIENT_CROSSFADE_SECONDS);
    activeBed = bed;
  } catch {
    // Fail silently if a test or restricted environment rejects Web Audio graph creation.
  }
}

function handleAudioStateChange(state: AudioStateSnapshot): void {
  if (syncingSceneSnapshot) return;

  // In the background nothing fades, for the clock of the sound stands still. It starts anew when the page is back.
  if (isPageHidden()) {
    stopAllBeds(0);
    return;
  }
  if (state.muted || !state.ambientEnabled) {
    stopAllBeds(MUTE_FADE_SECONDS);
    return;
  }

  if (desiredScene !== "none" && ancestraAudio.canPlayAmbient()) {
    if (!activeBed || activeBed.scene !== desiredScene || activeBed.fadingOut) {
      startBedForScene(desiredScene);
    }
  }
}

function ensureBusSubscription(): void {
  if (subscribedToBus) return;
  subscribedToBus = true;
  safeCall(() => {
    if (typeof ancestraAudio.subscribe === "function") {
      ancestraAudio.subscribe(handleAudioStateChange);
    }
  });
}

/**
 * Start or smoothly crossfade (0.9s) into a procedural biome or Colosseum ambient bed.
 * Passing `"none"` fades out and cleans up the active ambient scene.
 */
export function startAmbientScene(scene: AmbientSceneId): void {
  ensureBusSubscription();
  desiredScene = scene;
  syncActiveSceneSnapshot(scene);

  if (scene === "none") {
    stopAllBeds(AMBIENT_CROSSFADE_SECONDS);
    return;
  }

  if (!ancestraAudio.canPlayAmbient()) {
    if (activeBed) {
      fadeOutBed(activeBed, MUTE_FADE_SECONDS);
    }
    return;
  }

  startBedForScene(scene);
}

/** Smoothly fade out (0.9s) the active ambient scene and release all audio nodes and timers. */
export function stopAmbientScene(): void {
  desiredScene = "none";
  syncActiveSceneSnapshot("none");
  stopAllBeds(AMBIENT_CROSSFADE_SECONDS);
}

/** Current requested ambient scene id (`"none"` when stopped). */
export function getActiveAmbientScene(): AmbientSceneId {
  return desiredScene;
}

/**
 * React hook that starts/crossfades an ambient scene on mount and cleans up cleanly on unmount.
 * Nested screens or overlays safely restore the underlying screen's scene when dismissed.
 */
export function useAmbientScene(scene: AmbientSceneId): void {
  useEffect(() => {
    if (scene === "none") {
      return;
    }

    const claimId = nextClaimId;
    nextClaimId += 1;
    sceneClaims.push({ id: claimId, scene });
    startAmbientScene(scene);

    return () => {
      const index = sceneClaims.findIndex((entry) => entry.id === claimId);
      if (index !== -1) {
        sceneClaims.splice(index, 1);
      }

      const fallback = sceneClaims[sceneClaims.length - 1];
      if (fallback) {
        startAmbientScene(fallback.scene);
      } else {
        stopAmbientScene();
      }
    };
  }, [scene]);
}

// ---------------------------------------------------------------------------
// Match-Flow SFX Helpers & Cues (strictly UI/turn/match feel, zero hit animations)
// ---------------------------------------------------------------------------

function getSfxTarget(): { ctx: AudioContext; destination: GainNode } | null {
  try {
    if (!ancestraAudio.canPlaySfx()) return null;
    const ctx = ancestraAudio.ensureContext();
    const destination = ancestraAudio.getMasterNode();
    if (!ctx || !destination) return null;
    return { ctx, destination };
  } catch {
    return null;
  }
}

interface ShrineToneOptions {
  freq: number;
  start: number;
  duration: number;
  gain: number;
  attack?: number;
  brassMix?: number;
  shimmerMix?: number;
  cutoffStart?: number;
  cutoffEnd?: number;
}

function playShrineTone(ctx: AudioContext, destination: AudioNode, opts: ShrineToneOptions): void {
  const attack = opts.attack ?? 0.012;
  const brassMix = opts.brassMix ?? 0.42;
  const shimmerMix = opts.shimmerMix ?? 0.16;
  const cutoffStart = opts.cutoffStart ?? 2100;
  const cutoffEnd = opts.cutoffEnd ?? 950;
  const end = opts.start + opts.duration;

  const filter = ctx.createBiquadFilter();
  filter.type = "lowpass";
  setParam(filter.frequency, cutoffStart, opts.start);
  rampExponential(filter.frequency, cutoffEnd, end);
  filter.connect(destination);

  const envGain = ctx.createGain();
  setParam(envGain.gain, 0.0001, opts.start);
  rampLinear(envGain.gain, opts.gain, opts.start + attack);
  rampExponential(envGain.gain, 0.0001, end);
  envGain.connect(filter);

  const sineOsc = ctx.createOscillator();
  const sineGain = ctx.createGain();
  sineOsc.type = "sine";
  setParam(sineOsc.frequency, opts.freq, opts.start);
  setParam(sineGain.gain, 1.0, opts.start);
  sineOsc.connect(sineGain);
  sineGain.connect(envGain);

  const localNodes: AudioNode[] = [filter, envGain, sineOsc, sineGain];

  if (brassMix > 0) {
    const brassOsc = ctx.createOscillator();
    const brassGain = ctx.createGain();
    brassOsc.type = "triangle";
    setParam(brassOsc.frequency, opts.freq, opts.start);
    setParam(brassGain.gain, brassMix, opts.start);
    brassOsc.connect(brassGain);
    brassGain.connect(envGain);
    localNodes.push(brassOsc, brassGain);
    brassOsc.start(opts.start);
    brassOsc.stop(end + 0.04);
  }

  if (shimmerMix > 0) {
    const overtoneOsc = ctx.createOscillator();
    const overtoneGain = ctx.createGain();
    overtoneOsc.type = "sine";
    setParam(overtoneOsc.frequency, opts.freq * 2, opts.start);
    setParam(overtoneGain.gain, shimmerMix, opts.start);
    overtoneOsc.connect(overtoneGain);
    overtoneGain.connect(envGain);
    localNodes.push(overtoneOsc, overtoneGain);
    overtoneOsc.start(opts.start);
    overtoneOsc.stop(end + 0.04);
  }

  bindAutoDisconnect(sineOsc, localNodes);
  sineOsc.start(opts.start);
  sineOsc.stop(end + 0.04);
}

/**
 * Play turn-start feedback cue.
 * - `isYourTurn = true`: warm heroic rising two-note sunlit shrine brass/bell fifth (C5 -> G5).
 * - `isYourTurn = false`: softer muted low wood pulse for opponent/wild turns.
 */
export function playTurnStart(isYourTurn: boolean): void {
  const target = getSfxTarget();
  if (!target) return;
  const { ctx, destination } = target;

  safeCall(() => {
    const now = ctx.currentTime;

    if (isYourTurn) {
      playShrineTone(ctx, destination, {
        freq: 523.25, // C5
        start: now,
        duration: 0.24,
        gain: 0.145,
        attack: 0.01,
        brassMix: 0.45,
        shimmerMix: 0.14,
        cutoffStart: 1950,
        cutoffEnd: 1050,
      });
      playShrineTone(ctx, destination, {
        freq: 783.99, // G5
        start: now + 0.095,
        duration: 0.44,
        gain: 0.165,
        attack: 0.012,
        brassMix: 0.42,
        shimmerMix: 0.2,
        cutoffStart: 2350,
        cutoffEnd: 1100,
      });
      return;
    }

    // Opponent or wild turn: calm muted low wood pulse.
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    setParam(filter.frequency, 520, now);
    filter.connect(destination);

    const woodOsc = ctx.createOscillator();
    const woodGain = ctx.createGain();
    woodOsc.type = "triangle";
    setParam(woodOsc.frequency, 196.0, now);
    rampExponential(woodOsc.frequency, 166.0, now + 0.12);
    setParam(woodGain.gain, 0.0001, now);
    rampLinear(woodGain.gain, 0.135, now + 0.008);
    rampExponential(woodGain.gain, 0.0001, now + 0.16);
    woodOsc.connect(woodGain);
    woodGain.connect(filter);

    const knockOsc = ctx.createOscillator();
    const knockGain = ctx.createGain();
    knockOsc.type = "sine";
    setParam(knockOsc.frequency, 420, now);
    setParam(knockGain.gain, 0.0001, now);
    rampLinear(knockGain.gain, 0.042, now + 0.003);
    rampExponential(knockGain.gain, 0.0001, now + 0.032);
    knockOsc.connect(knockGain);
    knockGain.connect(filter);

    bindAutoDisconnect(woodOsc, [woodOsc, woodGain, knockOsc, knockGain, filter]);
    woodOsc.start(now);
    knockOsc.start(now);
    woodOsc.stop(now + 0.19);
    knockOsc.stop(now + 0.045);
  });
}

/** Crisp precision reticle chime when locking onto a battle target. */
export function playTargetLock(): void {
  const target = getSfxTarget();
  if (!target) return;
  const { ctx, destination } = target;

  safeCall(() => {
    const now = ctx.currentTime;

    const ceiling = ctx.createBiquadFilter();
    ceiling.type = "lowpass";
    setParam(ceiling.frequency, 3600, now);
    ceiling.connect(destination);

    // Tactile precision snap (E5).
    const snapOsc = ctx.createOscillator();
    const snapGain = ctx.createGain();
    snapOsc.type = "triangle";
    setParam(snapOsc.frequency, 659.25, now);
    setParam(snapGain.gain, 0.0001, now);
    rampLinear(snapGain.gain, 0.11, now + 0.0025);
    rampExponential(snapGain.gain, 0.0001, now + 0.055);
    snapOsc.connect(snapGain);
    snapGain.connect(ceiling);

    // Luminous lock confirmation chime (B5 + whisper E6 overtone).
    const lockStart = now + 0.042;
    const lockOsc = ctx.createOscillator();
    const lockGain = ctx.createGain();
    lockOsc.type = "sine";
    setParam(lockOsc.frequency, 987.77, lockStart);
    setParam(lockGain.gain, 0.0001, lockStart);
    rampLinear(lockGain.gain, 0.135, lockStart + 0.004);
    rampExponential(lockGain.gain, 0.0001, lockStart + 0.175);
    lockOsc.connect(lockGain);
    lockGain.connect(ceiling);

    const haloOsc = ctx.createOscillator();
    const haloGain = ctx.createGain();
    haloOsc.type = "sine";
    setParam(haloOsc.frequency, 1318.51, lockStart);
    setParam(haloGain.gain, 0.0001, lockStart);
    rampLinear(haloGain.gain, 0.022, lockStart + 0.004);
    rampExponential(haloGain.gain, 0.0001, lockStart + 0.12);
    haloOsc.connect(haloGain);
    haloGain.connect(ceiling);

    const localNodes: AudioNode[] = [
      snapOsc,
      snapGain,
      lockOsc,
      lockGain,
      haloOsc,
      haloGain,
      ceiling,
    ];
    bindAutoDisconnect(lockOsc, localNodes);

    snapOsc.start(now);
    snapOsc.stop(now + 0.07);
    lockOsc.start(lockStart);
    lockOsc.stop(lockStart + 0.2);
    haloOsc.start(lockStart);
    haloOsc.stop(lockStart + 0.14);
  });
}

/**
 * Subtle rhythmic woodblock tick when a PvP turn timer hits <= 5 seconds,
 * with a gentle ascending pitch lift during the final 3 seconds.
 */
export function playCountdownTick(secondsLeft: number): void {
  if (!Number.isFinite(secondsLeft)) return;
  const remaining = Math.ceil(secondsLeft);
  if (remaining <= 0 || remaining > 5) return;

  const target = getSfxTarget();
  if (!target) return;
  const { ctx, destination } = target;

  // Calm pitch at 5s-4s, gentle upward urgency lift across 3s -> 2s -> 1s.
  const pitchBySecond: Record<number, number> = {
    5: 620,
    4: 660,
    3: 740,
    2: 830,
    1: 932,
  };
  const gainBySecond: Record<number, number> = {
    5: 0.115,
    4: 0.125,
    3: 0.14,
    2: 0.155,
    1: 0.17,
  };

  const baseFreq = pitchBySecond[remaining] ?? 660;
  const peak = gainBySecond[remaining] ?? 0.125;

  safeCall(() => {
    const now = ctx.currentTime;

    const bodyOsc = ctx.createOscillator();
    const bodyGain = ctx.createGain();
    bodyOsc.type = "sine";
    setParam(bodyOsc.frequency, baseFreq * 1.08, now);
    rampExponential(bodyOsc.frequency, baseFreq, now + 0.015);
    setParam(bodyGain.gain, 0.0001, now);
    rampLinear(bodyGain.gain, peak, now + 0.0025);
    rampExponential(bodyGain.gain, 0.0001, now + 0.085);
    bodyOsc.connect(bodyGain);
    bodyGain.connect(destination);

    // Characteristic hollow temple-woodblock overtone (~2.42x).
    const cavityOsc = ctx.createOscillator();
    const cavityGain = ctx.createGain();
    cavityOsc.type = "sine";
    setParam(cavityOsc.frequency, baseFreq * 2.42, now);
    setParam(cavityGain.gain, 0.0001, now);
    rampLinear(cavityGain.gain, peak * 0.22, now + 0.002);
    rampExponential(cavityGain.gain, 0.0001, now + 0.028);
    cavityOsc.connect(cavityGain);
    cavityGain.connect(destination);

    const localNodes: AudioNode[] = [bodyOsc, bodyGain, cavityOsc, cavityGain];

    const noiseBuffer = getShortNoiseBuffer(ctx);
    if (noiseBuffer) {
      const mallet = ctx.createBufferSource();
      mallet.buffer = noiseBuffer;
      const malletBand = ctx.createBiquadFilter();
      malletBand.type = "bandpass";
      setParam(malletBand.frequency, 1800, now);
      setParam(malletBand.Q, 2.2, now);
      const malletGain = ctx.createGain();
      setParam(malletGain.gain, 0.0001, now);
      rampLinear(malletGain.gain, 0.028, now + 0.0015);
      rampExponential(malletGain.gain, 0.0001, now + 0.012);
      mallet.connect(malletBand);
      malletBand.connect(malletGain);
      malletGain.connect(destination);
      localNodes.push(mallet, malletBand, malletGain);
      mallet.start(now, 0, 0.018);
    }

    bindAutoDisconnect(bodyOsc, localNodes);
    bodyOsc.start(now);
    cavityOsc.start(now);
    bodyOsc.stop(now + 0.1);
    cavityOsc.stop(now + 0.04);
  });
}

function playAirWhoosh(
  ctx: AudioContext,
  destination: AudioNode,
  start: number,
  duration: number,
  freqStart: number,
  freqPeak: number,
  freqEnd: number,
  glideFrom: number,
  glideTo: number,
  peakGain: number,
): void {
  const noiseBuffer = getShortNoiseBuffer(ctx);
  const localNodes: AudioNode[] = [];
  let primarySource: AudioScheduledSourceNode | null = null;

  if (noiseBuffer) {
    const source = ctx.createBufferSource();
    source.buffer = noiseBuffer;
    const band = ctx.createBiquadFilter();
    band.type = "bandpass";
    setParam(band.frequency, freqStart, start);
    rampExponential(band.frequency, freqPeak, start + duration * 0.48);
    rampExponential(band.frequency, freqEnd, start + duration);
    setParam(band.Q, 1.6, start);

    const gain = ctx.createGain();
    setParam(gain.gain, 0.0001, start);
    rampLinear(gain.gain, peakGain, start + duration * 0.32);
    rampExponential(gain.gain, 0.0001, start + duration);

    source.connect(band);
    band.connect(gain);
    gain.connect(destination);
    localNodes.push(source, band, gain);
    primarySource = source;
    source.start(start, 0, Math.min(noiseBuffer.duration, duration + 0.02));
  }

  // Light breezy flute-sine glide layered inside the whoosh.
  const airOsc = ctx.createOscillator();
  const airGain = ctx.createGain();
  airOsc.type = "sine";
  setParam(airOsc.frequency, glideFrom, start);
  rampExponential(airOsc.frequency, glideTo, start + duration * 0.85);
  setParam(airGain.gain, 0.0001, start);
  rampLinear(airGain.gain, peakGain * 0.28, start + duration * 0.25);
  rampExponential(airGain.gain, 0.0001, start + duration);
  airOsc.connect(airGain);
  airGain.connect(destination);
  localNodes.push(airOsc, airGain);

  bindAutoDisconnect(primarySource ?? airOsc, localNodes);
  airOsc.start(start);
  airOsc.stop(start + duration + 0.03);
}

/**
 * Play battle outcome fanfare / resolution cue:
 * - `"victory"`: uplifting 4-note sunlit shrine fanfare arpeggio (C5-E5-G5-C6).
 * - `"defeat"`: gentle reflective warm minor cadence (non-jarring).
 * - `"escaped"`: swift airy double-whoosh getaway cue.
 */
export function playBattleOutcome(result: BattleOutcomeResult): void {
  const target = getSfxTarget();
  if (!target) return;
  const { ctx, destination } = target;

  safeCall(() => {
    const now = ctx.currentTime;

    if (result === "victory") {
      // Sunlit shrine arpeggio: C5 -> E5 -> G5 -> C6
      const arpeggio = [
        { freq: 523.25, delay: 0.0, duration: 0.34, gain: 0.145 },
        { freq: 659.25, delay: 0.115, duration: 0.34, gain: 0.15 },
        { freq: 783.99, delay: 0.23, duration: 0.38, gain: 0.16 },
        { freq: 1046.5, delay: 0.355, duration: 0.92, gain: 0.185 },
      ] as const;

      for (const note of arpeggio) {
        playShrineTone(ctx, destination, {
          freq: note.freq,
          start: now + note.delay,
          duration: note.duration,
          gain: note.gain,
          attack: 0.012,
          brassMix: 0.44,
          shimmerMix: note.freq >= 1000 ? 0.18 : 0.14,
          cutoffStart: 2450,
          cutoffEnd: 1150,
        });
      }

      // Warm sunlit triad bloom beneath the crowning C6.
      const padStart = now + 0.355;
      for (const padFreq of [261.63, 392.0, 659.25]) {
        playShrineTone(ctx, destination, {
          freq: padFreq,
          start: padStart,
          duration: 0.95,
          gain: 0.052,
          attack: 0.04,
          brassMix: 0.25,
          shimmerMix: 0,
          cutoffStart: 1400,
          cutoffEnd: 750,
        });
      }
      return;
    }

    if (result === "defeat") {
      // Gentle reflective warm A-minor cadence: E4 -> C4 -> A3.
      const cadence = [
        { freq: 329.63, delay: 0.0, duration: 0.46, gain: 0.125 },
        { freq: 261.63, delay: 0.21, duration: 0.48, gain: 0.12 },
        { freq: 220.0, delay: 0.43, duration: 0.88, gain: 0.135 },
      ] as const;

      for (const note of cadence) {
        playShrineTone(ctx, destination, {
          freq: note.freq,
          start: now + note.delay,
          duration: note.duration,
          gain: note.gain,
          attack: 0.028,
          brassMix: 0.32,
          shimmerMix: 0,
          cutoffStart: 980,
          cutoffEnd: 520,
        });
      }

      // Soft warm fifth cushion (E3) under the resting A3.
      playShrineTone(ctx, destination, {
        freq: 164.81,
        start: now + 0.43,
        duration: 0.92,
        gain: 0.065,
        attack: 0.05,
        brassMix: 0.2,
        shimmerMix: 0,
        cutoffStart: 620,
        cutoffEnd: 380,
      });
      return;
    }

    // Escaped: swift airy double-whoosh getaway cue.
    playAirWhoosh(ctx, destination, now, 0.21, 320, 1450, 580, 440, 740, 0.13);
    playAirWhoosh(ctx, destination, now + 0.135, 0.25, 520, 2150, 860, 587.33, 1046.5, 0.145);
  });
}

/**
 * Play warm mystical Capture Shrine cue:
 * - `success === undefined`: mystical resonance bloom on entering the Capture Shrine or pulsing a roll.
 * - `success === true`: joyous shimmering pentatonic shrine capture chime.
 * - `success === false`: gentle airy downward release chime when a wild creature slips away.
 */
export function playCapturePulse(success?: boolean): void {
  const target = getSfxTarget();
  if (!target) return;
  const { ctx, destination } = target;

  safeCall(() => {
    const now = ctx.currentTime;

    if (success === true) {
      // Sparkling ascending shrine capture harp bloom.
      const sparkle = [
        { freq: 523.25, delay: 0.0, duration: 0.38, gain: 0.125 },
        { freq: 783.99, delay: 0.07, duration: 0.42, gain: 0.13 },
        { freq: 987.77, delay: 0.14, duration: 0.46, gain: 0.135 },
        { freq: 1046.5, delay: 0.215, duration: 0.65, gain: 0.15 },
        { freq: 1318.51, delay: 0.295, duration: 0.85, gain: 0.145 },
      ] as const;

      for (const note of sparkle) {
        playShrineTone(ctx, destination, {
          freq: note.freq,
          start: now + note.delay,
          duration: note.duration,
          gain: note.gain,
          attack: 0.01,
          brassMix: 0.18,
          shimmerMix: 0.22,
          cutoffStart: 2900,
          cutoffEnd: 1350,
        });
      }

      // Warm resonant shrine chord foundation (C4 + G4).
      for (const baseFreq of [261.63, 392.0]) {
        playShrineTone(ctx, destination, {
          freq: baseFreq,
          start: now + 0.12,
          duration: 0.92,
          gain: 0.058,
          attack: 0.045,
          brassMix: 0.2,
          shimmerMix: 0,
          cutoffStart: 1300,
          cutoffEnd: 680,
        });
      }
      return;
    }

    if (success === false) {
      // Graceful downward chime + soft airy release sigh.
      playShrineTone(ctx, destination, {
        freq: 783.99,
        start: now,
        duration: 0.26,
        gain: 0.105,
        attack: 0.015,
        brassMix: 0.16,
        shimmerMix: 0.08,
        cutoffStart: 1800,
        cutoffEnd: 900,
      });
      playShrineTone(ctx, destination, {
        freq: 587.33,
        start: now + 0.14,
        duration: 0.42,
        gain: 0.1,
        attack: 0.02,
        brassMix: 0.16,
        shimmerMix: 0.05,
        cutoffStart: 1400,
        cutoffEnd: 650,
      });
      playAirWhoosh(ctx, destination, now + 0.08, 0.2, 920, 640, 360, 520, 360, 0.055);
      return;
    }

    // Entering Capture Shrine / mystical ritual pulse: warm open fifth + luminous halo.
    playShrineTone(ctx, destination, {
      freq: 587.33, // D5
      start: now,
      duration: 0.62,
      gain: 0.12,
      attack: 0.032,
      brassMix: 0.18,
      shimmerMix: 0.18,
      cutoffStart: 2400,
      cutoffEnd: 1100,
    });
    playShrineTone(ctx, destination, {
      freq: 880.0, // A5
      start: now + 0.06,
      duration: 0.68,
      gain: 0.115,
      attack: 0.035,
      brassMix: 0.14,
      shimmerMix: 0.2,
      cutoffStart: 2600,
      cutoffEnd: 1200,
    });
    playShrineTone(ctx, destination, {
      freq: 739.99, // F#5 subtle sunlit halo
      start: now + 0.125,
      duration: 0.56,
      gain: 0.072,
      attack: 0.04,
      brassMix: 0.1,
      shimmerMix: 0.14,
      cutoffStart: 2200,
      cutoffEnd: 1000,
    });
  });
}
