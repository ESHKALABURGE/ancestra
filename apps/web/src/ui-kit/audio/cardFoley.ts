// Procedural Web Audio API card foley & Daylight Shrine UI sound designer for Project Ancestra (#480).
// Pure synthesis (zero external audio files): warm timber acoustics, tactile parchment transients,
// and bespoke elemental signatures for all seven root classes plus EX crystalline shimmer.

import { ancestraAudio } from "./audioEngine";
import type { AudioClassId } from "./types";

export type UiClickVariant = "soft" | "confirm" | "back" | "tab";

const SILENCE = 0.0001;
const MIN_FREQ_HZ = 20;
const MAX_VOICE_STOP_S = 0.58;
const HOVER_DEBOUNCE_MS = 45;
const NOISE_BUFFER_DURATION_S = 0.5;

// Warm pentatonic scale climbing gently across hand slots 0..5: C5, D5, E5, G5, A5, C6.
const HOVER_PENTATONIC_HZ = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5] as const;

// Class-harmonized golden EX triad sparkles (three rising shimmer chimes + octave glisten).
const EX_SPARKLE_CHORDS: Record<AudioClassId, readonly [number, number, number, number]> = {
  emberoth: [1174.66, 1479.98, 1760.0, 2349.32], // D6, F#6, A6, D7
  noctharn: [1108.73, 1318.51, 1661.22, 2217.46], // C#6, E6, G#6, C#7
  thalune: [1318.51, 1661.22, 1975.53, 2637.02], // E6, G#6, B6, E7
  zephyrn: [1567.98, 1975.53, 2349.32, 3135.96], // G6, B6, D7, G7
  gravorn: [880.0, 1108.73, 1318.51, 1760.0], // A5, C#6, E6, A6
  briaroth: [1396.91, 1760.0, 2093.0, 2793.83], // F6, A6, C7, F7
  wanderyn: [1046.5, 1318.51, 1567.98, 2093.0], // C6, E6, G6, C7
};

// Cached white-noise buffers per AudioContext so rapid card sweeps allocate zero typed arrays.
const noiseBufferCache = new WeakMap<AudioContext, AudioBuffer>();
let lastHoverAtMs = -Infinity;
let noiseCursor = 0;

interface AudioTarget {
  ctx: AudioContext;
  out: GainNode;
  now: number;
}

interface ToneOptions {
  type: OscillatorType;
  freqStart: number;
  freqEnd?: number;
  freqRampDuration?: number;
  startOffset?: number;
  attack?: number;
  duration: number;
  peakGain: number;
  filterType?: BiquadFilterType;
  filterFreqStart?: number;
  filterFreqPeak?: number;
  filterFreqEnd?: number;
  filterPeakRatio?: number;
  filterQ?: number;
}

interface FmToneOptions {
  carrierFreq: number;
  modFreq: number;
  modDepthStart: number;
  modDepthEnd: number;
  startOffset?: number;
  attack?: number;
  duration: number;
  peakGain: number;
}

interface NoiseBurstOptions {
  startOffset?: number;
  attack?: number;
  duration: number;
  peakGain: number;
  filterType: BiquadFilterType;
  filterFreqStart: number;
  filterFreqPeak?: number;
  filterFreqEnd?: number;
  filterPeakRatio?: number;
  filterQ?: number;
}

function getMonotonicMs(): number {
  if (typeof performance !== "undefined" && typeof performance.now === "function") {
    return performance.now();
  }
  return Date.now();
}

function clampFreq(hz: number): number {
  return Math.max(MIN_FREQ_HZ, Number.isFinite(hz) ? hz : 440);
}

function clampGain(gain: number): number {
  return Math.max(SILENCE * 2, Math.min(0.6, Number.isFinite(gain) ? gain : 0.05));
}

function safeDisconnect(nodes: readonly (AudioNode | null | undefined)[]): void {
  for (const node of nodes) {
    if (!node) continue;
    try {
      node.disconnect();
    } catch {
      // Node already disconnected or context closed.
    }
  }
}

function acquireTarget(isHover: boolean): AudioTarget | null {
  try {
    const state = typeof ancestraAudio.getState === "function" ? ancestraAudio.getState() : null;
    if (state?.muted) return null;

    if (isHover && !ancestraAudio.canPlaySfx()) {
      return null;
    }

    const ctx = ancestraAudio.ensureContext();
    if (!ctx || ctx.state === "closed") return null;

    if (!isHover && !ancestraAudio.canPlaySfx()) {
      return null;
    }

    // Never queue hover foley onto a suspended AudioContext before browser gesture unlock.
    if (isHover && ctx.state === "suspended") {
      return null;
    }

    const out = ancestraAudio.getMasterNode();
    if (!out) return null;

    return { ctx, out, now: ctx.currentTime };
  } catch {
    return null;
  }
}

function getNoiseBuffer(ctx: AudioContext): AudioBuffer | null {
  const existing = noiseBufferCache.get(ctx);
  if (existing) return existing;

  if (typeof ctx.createBuffer !== "function") return null;

  const sampleRate = Math.max(8000, ctx.sampleRate || 44100);
  const length = Math.max(256, Math.floor(sampleRate * NOISE_BUFFER_DURATION_S));
  const buffer = ctx.createBuffer(1, length, sampleRate);
  const channel = typeof buffer.getChannelData === "function" ? buffer.getChannelData(0) : null;

  if (channel) {
    // Deterministic Lehmer PRNG keeps noise texture consistent across environments with zero bias.
    let seed = 0x517cc1b7;
    for (let i = 0; i < channel.length; i += 1) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      channel[i] = (seed / 0xffffffff) * 2 - 1;
    }
  }

  noiseBufferCache.set(ctx, buffer);
  return buffer;
}

function nextNoiseOffset(buffer: AudioBuffer, clipDuration: number): number {
  const bufDur =
    typeof buffer.duration === "number" && buffer.duration > 0
      ? buffer.duration
      : NOISE_BUFFER_DURATION_S;
  const maxOffset = Math.max(0, bufDur - clipDuration - 0.02);
  if (maxOffset <= 0) return 0;
  // Golden-ratio stride produces non-repeating organic paper/ember textures.
  noiseCursor = (noiseCursor + 0.61803398875) % 1;
  return noiseCursor * maxOffset;
}

function configureFilter(
  ctx: AudioContext,
  type: BiquadFilterType,
  freqStart: number,
  startTime: number,
  endTime: number,
  options: { freqPeak?: number; freqEnd?: number; peakRatio?: number; q?: number },
): BiquadFilterNode {
  const filter = ctx.createBiquadFilter();
  filter.type = type;
  filter.Q.setValueAtTime(Math.max(0.2, options.q ?? 1.2), startTime);

  const fStart = clampFreq(freqStart);
  filter.frequency.setValueAtTime(fStart, startTime);

  const span = Math.max(0.004, endTime - startTime);
  if (options.freqPeak !== undefined) {
    const peakTime = startTime + span * Math.max(0.1, Math.min(0.85, options.peakRatio ?? 0.35));
    filter.frequency.exponentialRampToValueAtTime(clampFreq(options.freqPeak), peakTime);
    if (options.freqEnd !== undefined) {
      filter.frequency.exponentialRampToValueAtTime(clampFreq(options.freqEnd), endTime);
    }
  } else if (options.freqEnd !== undefined) {
    filter.frequency.exponentialRampToValueAtTime(clampFreq(options.freqEnd), endTime);
  }

  return filter;
}

function playTone(target: AudioTarget, opts: ToneOptions): void {
  const { ctx, out, now } = target;
  const startTime = now + Math.max(0, opts.startOffset ?? 0);
  const rawEnd = startTime + Math.max(0.012, opts.duration);
  const endTime = Math.min(now + MAX_VOICE_STOP_S - 0.015, rawEnd);
  if (endTime <= startTime + 0.004) return;

  const attack = Math.min(Math.max(0.0015, opts.attack ?? 0.004), (endTime - startTime) * 0.45);
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  const nodes: AudioNode[] = [osc, gain];

  osc.type = opts.type;
  const fStart = clampFreq(opts.freqStart);
  osc.frequency.setValueAtTime(fStart, startTime);
  if (opts.freqEnd !== undefined) {
    const rampEnd = Math.min(endTime, startTime + Math.max(0.006, opts.freqRampDuration ?? opts.duration));
    osc.frequency.exponentialRampToValueAtTime(clampFreq(opts.freqEnd), rampEnd);
  }

  gain.gain.setValueAtTime(SILENCE, startTime);
  gain.gain.exponentialRampToValueAtTime(clampGain(opts.peakGain), startTime + attack);
  gain.gain.exponentialRampToValueAtTime(SILENCE, endTime);

  if (opts.filterType && opts.filterFreqStart !== undefined) {
    const filter = configureFilter(ctx, opts.filterType, opts.filterFreqStart, startTime, endTime, {
      freqPeak: opts.filterFreqPeak,
      freqEnd: opts.filterFreqEnd,
      peakRatio: opts.filterPeakRatio,
      q: opts.filterQ,
    });
    nodes.push(filter);
    osc.connect(filter);
    filter.connect(gain);
  } else {
    osc.connect(gain);
  }

  gain.connect(out);
  osc.onended = () => safeDisconnect(nodes);
  osc.start(startTime);
  osc.stop(endTime + 0.012);
}

function playFmTone(target: AudioTarget, opts: FmToneOptions): void {
  const { ctx, out, now } = target;
  const startTime = now + Math.max(0, opts.startOffset ?? 0);
  const endTime = Math.min(now + MAX_VOICE_STOP_S - 0.015, startTime + Math.max(0.02, opts.duration));
  if (endTime <= startTime + 0.004) return;

  const attack = Math.min(Math.max(0.002, opts.attack ?? 0.005), (endTime - startTime) * 0.35);
  const carrier = ctx.createOscillator();
  const modulator = ctx.createOscillator();
  const modGain = ctx.createGain();
  const outGain = ctx.createGain();
  const nodes: AudioNode[] = [carrier, modulator, modGain, outGain];

  carrier.type = "sine";
  carrier.frequency.setValueAtTime(clampFreq(opts.carrierFreq), startTime);

  modulator.type = "sine";
  modulator.frequency.setValueAtTime(clampFreq(opts.modFreq), startTime);

  modGain.gain.setValueAtTime(Math.max(SILENCE, opts.modDepthStart), startTime);
  modGain.gain.exponentialRampToValueAtTime(Math.max(SILENCE, opts.modDepthEnd), endTime);

  outGain.gain.setValueAtTime(SILENCE, startTime);
  outGain.gain.exponentialRampToValueAtTime(clampGain(opts.peakGain), startTime + attack);
  outGain.gain.exponentialRampToValueAtTime(SILENCE, endTime);

  modulator.connect(modGain);
  modGain.connect(carrier.frequency);
  carrier.connect(outGain);
  outGain.connect(out);

  const stopAt = endTime + 0.012;
  carrier.onended = () => safeDisconnect(nodes);
  modulator.onended = () => safeDisconnect([modulator, modGain]);

  modulator.start(startTime);
  carrier.start(startTime);
  modulator.stop(stopAt);
  carrier.stop(stopAt);
}

function playNoiseBurst(target: AudioTarget, opts: NoiseBurstOptions): void {
  const { ctx, out, now } = target;
  const buffer = getNoiseBuffer(ctx);
  if (!buffer) return;

  const startTime = now + Math.max(0, opts.startOffset ?? 0);
  const endTime = Math.min(now + MAX_VOICE_STOP_S - 0.015, startTime + Math.max(0.008, opts.duration));
  if (endTime <= startTime + 0.004) return;

  const clipDuration = endTime - startTime;
  const attack = Math.min(Math.max(0.0015, opts.attack ?? 0.0025), clipDuration * 0.45);
  const source = ctx.createBufferSource();
  const filter = configureFilter(ctx, opts.filterType, opts.filterFreqStart, startTime, endTime, {
    freqPeak: opts.filterFreqPeak,
    freqEnd: opts.filterFreqEnd,
    peakRatio: opts.filterPeakRatio,
    q: opts.filterQ,
  });
  const gain = ctx.createGain();
  const nodes: AudioNode[] = [source, filter, gain];

  source.buffer = buffer;
  gain.gain.setValueAtTime(SILENCE, startTime);
  gain.gain.exponentialRampToValueAtTime(clampGain(opts.peakGain), startTime + attack);
  gain.gain.exponentialRampToValueAtTime(SILENCE, endTime);

  source.connect(filter);
  filter.connect(gain);
  gain.connect(out);

  const offset = nextNoiseOffset(buffer, clipDuration + 0.012);
  source.onended = () => safeDisconnect(nodes);
  source.start(startTime, offset, clipDuration + 0.012);
  source.stop(endTime + 0.012);
}

function playShrineWoodClack(target: AudioTarget): void {
  // Tactile cedar shrine tile snap: warm body drop + crisp lacquer click + parchment bite.
  playTone(target, {
    type: "triangle",
    freqStart: 340,
    freqEnd: 162,
    freqRampDuration: 0.028,
    attack: 0.0018,
    duration: 0.036,
    peakGain: 0.135,
    filterType: "lowpass",
    filterFreqStart: 1850,
    filterFreqEnd: 780,
    filterQ: 1.1,
  });

  playTone(target, {
    type: "sine",
    freqStart: 960,
    freqEnd: 710,
    attack: 0.0015,
    duration: 0.015,
    peakGain: 0.042,
  });

  playNoiseBurst(target, {
    attack: 0.0015,
    duration: 0.016,
    peakGain: 0.075,
    filterType: "bandpass",
    filterFreqStart: 1950,
    filterFreqEnd: 1350,
    filterQ: 2.2,
  });
}

function playClassSignature(target: AudioTarget, rootClassId: AudioClassId): void {
  switch (rootClassId) {
    case "emberoth": {
      // Warm ember crackle pops + bright fiery fifth swell (D5 -> A5).
      playNoiseBurst(target, {
        startOffset: 0.008,
        attack: 0.0015,
        duration: 0.013,
        peakGain: 0.058,
        filterType: "bandpass",
        filterFreqStart: 2550,
        filterQ: 4.2,
      });
      playNoiseBurst(target, {
        startOffset: 0.044,
        attack: 0.0015,
        duration: 0.012,
        peakGain: 0.048,
        filterType: "bandpass",
        filterFreqStart: 3750,
        filterQ: 4.5,
      });
      playNoiseBurst(target, {
        startOffset: 0.086,
        attack: 0.0015,
        duration: 0.014,
        peakGain: 0.038,
        filterType: "bandpass",
        filterFreqStart: 3050,
        filterQ: 3.8,
      });
      playNoiseBurst(target, {
        startOffset: 0.012,
        attack: 0.018,
        duration: 0.135,
        peakGain: 0.042,
        filterType: "bandpass",
        filterFreqStart: 720,
        filterFreqEnd: 1450,
        filterQ: 1.7,
      });

      // D5 (587.33Hz) warm filtered saw + triangle swell into A5 (880Hz).
      playTone(target, {
        type: "sawtooth",
        freqStart: 587.33,
        startOffset: 0.012,
        attack: 0.016,
        duration: 0.135,
        peakGain: 0.068,
        filterType: "lowpass",
        filterFreqStart: 950,
        filterFreqPeak: 3100,
        filterFreqEnd: 1300,
        filterPeakRatio: 0.4,
        filterQ: 2.3,
      });
      playTone(target, {
        type: "triangle",
        freqStart: 587.33,
        startOffset: 0.012,
        attack: 0.014,
        duration: 0.14,
        peakGain: 0.072,
      });
      playTone(target, {
        type: "sawtooth",
        freqStart: 880.0,
        startOffset: 0.068,
        attack: 0.018,
        duration: 0.185,
        peakGain: 0.064,
        filterType: "lowpass",
        filterFreqStart: 1200,
        filterFreqPeak: 3800,
        filterFreqEnd: 1550,
        filterPeakRatio: 0.35,
        filterQ: 2.1,
      });
      playTone(target, {
        type: "triangle",
        freqStart: 880.0,
        startOffset: 0.068,
        attack: 0.015,
        duration: 0.19,
        peakGain: 0.076,
      });
      return;
    }

    case "noctharn": {
      // Dark obsidian inharmonic FM chime (C#5 / G#5) + silky low-pass sub-whisper.
      playFmTone(target, {
        carrierFreq: 554.37, // C#5
        modFreq: 554.37 * 2.756,
        modDepthStart: 225,
        modDepthEnd: 9,
        startOffset: 0.01,
        attack: 0.005,
        duration: 0.255,
        peakGain: 0.11,
      });
      playFmTone(target, {
        carrierFreq: 830.61, // G#5
        modFreq: 830.61 * 1.414,
        modDepthStart: 135,
        modDepthEnd: 6,
        startOffset: 0.048,
        attack: 0.008,
        duration: 0.23,
        peakGain: 0.076,
      });
      playTone(target, {
        type: "sine",
        freqStart: 138.59, // C#3 silky sub weight
        freqEnd: 123.47,
        startOffset: 0.006,
        attack: 0.02,
        duration: 0.245,
        peakGain: 0.088,
      });
      playNoiseBurst(target, {
        startOffset: 0.01,
        attack: 0.03,
        duration: 0.235,
        peakGain: 0.052,
        filterType: "lowpass",
        filterFreqStart: 540,
        filterFreqEnd: 220,
        filterQ: 1.3,
      });
      return;
    }

    case "thalune": {
      // Glassy water-droplet upward pitch-bend sine bloop (E5 -> B5) + airy aqua shimmer.
      playTone(target, {
        type: "sine",
        freqStart: 659.25, // E5
        freqEnd: 987.77, // B5
        freqRampDuration: 0.072,
        startOffset: 0.01,
        attack: 0.005,
        duration: 0.17,
        peakGain: 0.135,
      });
      playTone(target, {
        type: "sine",
        freqStart: 987.77, // B5 -> E6 droplet ripple echo
        freqEnd: 1318.51,
        freqRampDuration: 0.058,
        startOffset: 0.068,
        attack: 0.006,
        duration: 0.165,
        peakGain: 0.078,
      });
      playTone(target, {
        type: "sine",
        freqStart: 987.77 * 1.004,
        startOffset: 0.052,
        attack: 0.018,
        duration: 0.185,
        peakGain: 0.036,
      });
      playNoiseBurst(target, {
        startOffset: 0.014,
        attack: 0.022,
        duration: 0.195,
        peakGain: 0.046,
        filterType: "bandpass",
        filterFreqStart: 2800,
        filterFreqEnd: 5200,
        filterQ: 3.1,
      });
      return;
    }

    case "zephyrn": {
      // Quick breezy bandpass whoosh + crisp two-note pentatonic wind-chime flutter (G5 -> D6).
      playNoiseBurst(target, {
        startOffset: 0.004,
        attack: 0.024,
        duration: 0.18,
        peakGain: 0.088,
        filterType: "bandpass",
        filterFreqStart: 680,
        filterFreqPeak: 3350,
        filterFreqEnd: 1750,
        filterPeakRatio: 0.42,
        filterQ: 2.5,
      });
      playTone(target, {
        type: "sine",
        freqStart: 783.99, // G5
        startOffset: 0.024,
        attack: 0.004,
        duration: 0.155,
        peakGain: 0.1,
      });
      playTone(target, {
        type: "sine",
        freqStart: 783.99 * 2.98,
        startOffset: 0.024,
        attack: 0.003,
        duration: 0.075,
        peakGain: 0.022,
      });
      playTone(target, {
        type: "sine",
        freqStart: 1174.66, // D6
        startOffset: 0.082,
        attack: 0.004,
        duration: 0.15,
        peakGain: 0.092,
      });
      playTone(target, {
        type: "sine",
        freqStart: 1174.66 * 2.003,
        startOffset: 0.082,
        attack: 0.006,
        duration: 0.125,
        peakGain: 0.026,
      });
      return;
    }

    case "gravorn": {
      // Weighty carved-stone resonant thud (110Hz -> 68Hz) + solid granite click.
      playTone(target, {
        type: "sine",
        freqStart: 110,
        freqEnd: 68,
        freqRampDuration: 0.135,
        startOffset: 0.004,
        attack: 0.005,
        duration: 0.23,
        peakGain: 0.205,
      });
      playTone(target, {
        type: "triangle",
        freqStart: 165,
        freqEnd: 102,
        freqRampDuration: 0.11,
        startOffset: 0.004,
        attack: 0.004,
        duration: 0.155,
        peakGain: 0.095,
        filterType: "lowpass",
        filterFreqStart: 460,
        filterFreqEnd: 210,
        filterQ: 1.5,
      });
      playNoiseBurst(target, {
        startOffset: 0.002,
        attack: 0.0015,
        duration: 0.022,
        peakGain: 0.09,
        filterType: "bandpass",
        filterFreqStart: 2650,
        filterFreqEnd: 1950,
        filterQ: 4.8,
      });
      playTone(target, {
        type: "sine",
        freqStart: 1720,
        freqEnd: 1320,
        startOffset: 0.002,
        attack: 0.0015,
        duration: 0.024,
        peakGain: 0.052,
      });
      playNoiseBurst(target, {
        startOffset: 0.012,
        attack: 0.004,
        duration: 0.06,
        peakGain: 0.048,
        filterType: "bandpass",
        filterFreqStart: 780,
        filterFreqEnd: 460,
        filterQ: 1.8,
      });
      return;
    }

    case "briaroth": {
      // Organic plucked wooden-harp / kalimba chord (F4 + A4 + C5) + soft leaf rustle.
      const chord: readonly number[] = [349.23, 440.0, 523.25];
      chord.forEach((freq, idx) => {
        const offset = 0.01 + idx * 0.03;
        playTone(target, {
          type: "triangle",
          freqStart: freq,
          startOffset: offset,
          attack: 0.003,
          duration: 0.195,
          peakGain: 0.092,
          filterType: "lowpass",
          filterFreqStart: 3000,
          filterFreqEnd: 780,
          filterQ: 1.2,
        });
        playTone(target, {
          type: "sine",
          freqStart: freq * 2,
          startOffset: offset,
          attack: 0.002,
          duration: 0.085,
          peakGain: 0.028,
        });
      });

      playNoiseBurst(target, {
        startOffset: 0.016,
        attack: 0.02,
        duration: 0.165,
        peakGain: 0.048,
        filterType: "bandpass",
        filterFreqStart: 1900,
        filterFreqEnd: 2850,
        filterQ: 1.8,
      });
      return;
    }

    case "wanderyn":
    default: {
      // Balanced warm shrine woodblock + sunlit harmonic fifth (C5 + G5).
      playTone(target, {
        type: "sine",
        freqStart: 740,
        freqEnd: 710,
        startOffset: 0.006,
        attack: 0.002,
        duration: 0.058,
        peakGain: 0.098,
      });
      playTone(target, {
        type: "sine",
        freqStart: 1168,
        startOffset: 0.006,
        attack: 0.0018,
        duration: 0.026,
        peakGain: 0.038,
      });
      playTone(target, {
        type: "triangle",
        freqStart: 523.25, // C5
        startOffset: 0.022,
        attack: 0.01,
        duration: 0.185,
        peakGain: 0.09,
        filterType: "lowpass",
        filterFreqStart: 2500,
        filterFreqEnd: 1200,
      });
      playTone(target, {
        type: "sine",
        freqStart: 783.99, // G5
        startOffset: 0.052,
        attack: 0.01,
        duration: 0.165,
        peakGain: 0.082,
      });
    }
  }
}

function playExGoldenSparkle(target: AudioTarget, rootClassId: AudioClassId): void {
  const chord = EX_SPARKLE_CHORDS[rootClassId] ?? EX_SPARKLE_CHORDS.wanderyn;
  // 120ms golden shimmer triad arpeggio plus crystalline octave glisten.
  const offsets = [0.012, 0.052, 0.092, 0.128] as const;
  const gains = [0.048, 0.054, 0.06, 0.034] as const;

  chord.forEach((freq, idx) => {
    const startOffset = offsets[idx];
    const peakGain = gains[idx];
    playTone(target, {
      type: "sine",
      freqStart: freq,
      startOffset,
      attack: 0.004,
      duration: 0.175,
      peakGain,
    });
    playTone(target, {
      type: "sine",
      freqStart: freq * 1.0035,
      startOffset: startOffset + 0.004,
      attack: 0.008,
      duration: 0.16,
      peakGain: peakGain * 0.48,
    });
  });

  playNoiseBurst(target, {
    startOffset: 0.02,
    attack: 0.016,
    duration: 0.1,
    peakGain: 0.016,
    filterType: "highpass",
    filterFreqStart: 4800,
    filterQ: 0.9,
  });
}

function resolveClassId(rootClassId?: AudioClassId): AudioClassId {
  if (rootClassId && rootClassId in EX_SPARKLE_CHORDS) {
    return rootClassId;
  }
  return "wanderyn";
}

/**
 * Reset the hover rate-limiter timestamp (useful for isolated unit tests).
 */
export function resetCardFoleyDebounce(): void {
  lastHoverAtMs = -Infinity;
}

/**
 * Tactile parchment brush + pentatonic warm marimba ping when hovering cards in hand.
 * Rate-limited (~45ms) so rapid mouse sweeps glide musically without buzzing.
 */
export function playCardHover(cardIndex = 0, rootClassId?: AudioClassId, ex = false): void {
  const nowMs = getMonotonicMs();
  if (nowMs - lastHoverAtMs < HOVER_DEBOUNCE_MS) {
    return;
  }

  const target = acquireTarget(true);
  if (!target) return;

  lastHoverAtMs = nowMs;

  const safeIndex = Number.isFinite(cardIndex)
    ? Math.max(0, Math.min(HOVER_PENTATONIC_HZ.length - 1, Math.trunc(cardIndex)))
    : 0;
  const baseHz = HOVER_PENTATONIC_HZ[safeIndex];
  const resolvedClass = resolveClassId(rootClassId);

  // 1. Crisp ~22ms papery parchment ffft-tick sweeping 2450..3500Hz across hand position.
  const paperCenter = 2450 + safeIndex * 185 + (resolvedClass === "zephyrn" ? 220 : 0);
  playNoiseBurst(target, {
    attack: 0.0018,
    duration: 0.022,
    peakGain: 0.066,
    filterType: "bandpass",
    filterFreqStart: paperCenter,
    filterFreqEnd: paperCenter + 260,
    filterQ: 2.4,
  });

  // 2. Delicate warm rosewood/marimba harmonic ping (fundamental + short hollow 4th harmonic).
  const isLiquid = resolvedClass === "thalune";
  const isWarmFire = resolvedClass === "emberoth";
  const isShadow = resolvedClass === "noctharn";

  playTone(target, {
    type: isWarmFire ? "triangle" : "sine",
    freqStart: isLiquid ? baseHz * 0.965 : baseHz,
    freqEnd: isLiquid ? baseHz : undefined,
    freqRampDuration: isLiquid ? 0.028 : undefined,
    attack: 0.0022,
    duration: 0.095,
    peakGain: 0.092,
    filterType: isShadow ? "lowpass" : undefined,
    filterFreqStart: isShadow ? 1750 : undefined,
  });

  // Hollow marimba overtone bar resonance (~4x fundamental, ultra-short woody decay).
  playTone(target, {
    type: "sine",
    freqStart: baseHz * 3.98,
    attack: 0.0015,
    duration: 0.02,
    peakGain: 0.02,
  });

  // Whisper-subtle elemental accent on hover.
  if (resolvedClass === "gravorn") {
    playTone(target, {
      type: "sine",
      freqStart: baseHz * 0.5,
      attack: 0.003,
      duration: 0.065,
      peakGain: 0.022,
    });
  } else if (resolvedClass === "briaroth") {
    playTone(target, {
      type: "triangle",
      freqStart: baseHz * 1.5,
      attack: 0.003,
      duration: 0.055,
      peakGain: 0.018,
      filterType: "lowpass",
      filterFreqStart: 2200,
    });
  }

  // 3. EX legendary cursor sparkle: whisper-soft +1 octave crystal overtone (~0.04 total gain).
  if (ex) {
    playTone(target, {
      type: "sine",
      freqStart: baseHz * 2,
      startOffset: 0.004,
      attack: 0.008,
      duration: 0.165,
      peakGain: 0.025,
    });
    playTone(target, {
      type: "sine",
      freqStart: baseHz * 2 * 1.003,
      startOffset: 0.008,
      attack: 0.01,
      duration: 0.155,
      peakGain: 0.015,
    });
  }
}

/**
 * Tactile shrine wooden clack plus bespoke 0.18s-0.30s elemental signature per root class.
 * Layers a 120ms golden triad shimmer arpeggio when selecting an EX card.
 */
export function playCardSelect(rootClassId?: AudioClassId, ex = false): void {
  const target = acquireTarget(false);
  if (!target) return;

  const resolvedClass = resolveClassId(rootClassId);
  playShrineWoodClack(target);
  playClassSignature(target, resolvedClass);

  if (ex) {
    playExGoldenSparkle(target, resolvedClass);
  }
}

/**
 * Soft muted double wood-knock (140Hz -> 105Hz) for cooldown or locked card feedback.
 */
export function playCardDisabled(): void {
  const target = acquireTarget(false);
  if (!target) return;

  // First gentle hollow cedar knock.
  playTone(target, {
    type: "sine",
    freqStart: 140,
    freqEnd: 105,
    freqRampDuration: 0.048,
    attack: 0.0025,
    duration: 0.058,
    peakGain: 0.14,
  });
  playTone(target, {
    type: "triangle",
    freqStart: 210,
    freqEnd: 148,
    freqRampDuration: 0.036,
    attack: 0.002,
    duration: 0.044,
    peakGain: 0.052,
    filterType: "lowpass",
    filterFreqStart: 440,
    filterQ: 1.1,
  });
  playNoiseBurst(target, {
    attack: 0.0015,
    duration: 0.012,
    peakGain: 0.024,
    filterType: "bandpass",
    filterFreqStart: 520,
    filterQ: 1.6,
  });

  // Second softer rebound knock (~72ms later).
  playTone(target, {
    type: "sine",
    freqStart: 128,
    freqEnd: 96,
    freqRampDuration: 0.054,
    startOffset: 0.072,
    attack: 0.0025,
    duration: 0.064,
    peakGain: 0.105,
  });
  playTone(target, {
    type: "triangle",
    freqStart: 192,
    freqEnd: 136,
    freqRampDuration: 0.042,
    startOffset: 0.072,
    attack: 0.002,
    duration: 0.048,
    peakGain: 0.038,
    filterType: "lowpass",
    filterFreqStart: 380,
    filterQ: 1.1,
  });
  playNoiseBurst(target, {
    startOffset: 0.072,
    attack: 0.0015,
    duration: 0.012,
    peakGain: 0.018,
    filterType: "bandpass",
    filterFreqStart: 460,
    filterQ: 1.6,
  });
}

/**
 * Velvety mystic two-tone shimmer chime when tapping an enemy fighter or inspecting "?" cards.
 */
export function playMysteryInspect(): void {
  const target = acquireTarget(false);
  if (!target) return;

  // Tone 1: velvety D5 (587.33Hz) with gentle chorus bloom.
  playTone(target, {
    type: "sine",
    freqStart: 587.33,
    attack: 0.015,
    duration: 0.255,
    peakGain: 0.088,
  });
  playTone(target, {
    type: "sine",
    freqStart: 589.2,
    startOffset: 0.006,
    attack: 0.02,
    duration: 0.24,
    peakGain: 0.04,
  });
  playTone(target, {
    type: "sine",
    freqStart: 880.0,
    startOffset: 0.012,
    attack: 0.018,
    duration: 0.19,
    peakGain: 0.02,
  });

  // Tone 2: inquisitive rising A5 (880Hz) + delicate crystalline E6 shimmer.
  playTone(target, {
    type: "sine",
    freqStart: 880.0,
    startOffset: 0.088,
    attack: 0.016,
    duration: 0.3,
    peakGain: 0.086,
  });
  playTone(target, {
    type: "sine",
    freqStart: 882.8,
    startOffset: 0.094,
    attack: 0.02,
    duration: 0.285,
    peakGain: 0.038,
  });
  playTone(target, {
    type: "sine",
    freqStart: 1318.51, // E6 mystic 9th glisten
    startOffset: 0.104,
    attack: 0.02,
    duration: 0.25,
    peakGain: 0.024,
  });

  // Whisper-soft airy veil shimmer.
  playNoiseBurst(target, {
    startOffset: 0.012,
    attack: 0.035,
    duration: 0.22,
    peakGain: 0.018,
    filterType: "bandpass",
    filterFreqStart: 3100,
    filterFreqEnd: 4450,
    filterQ: 3.2,
  });
}

/**
 * Tactile warm Daylight Shrine UI button sounds across four interaction variants.
 */
export function playUiClick(variant: UiClickVariant = "soft"): void {
  const target = acquireTarget(false);
  if (!target) return;

  switch (variant) {
    case "confirm": {
      // Crisp wooden latch + sunlit rising two-note glow (G5 -> C6).
      playTone(target, {
        type: "triangle",
        freqStart: 350,
        freqEnd: 185,
        freqRampDuration: 0.022,
        attack: 0.0018,
        duration: 0.03,
        peakGain: 0.105,
        filterType: "lowpass",
        filterFreqStart: 1900,
      });
      playNoiseBurst(target, {
        attack: 0.0015,
        duration: 0.012,
        peakGain: 0.044,
        filterType: "bandpass",
        filterFreqStart: 1850,
        filterQ: 2.2,
      });
      playTone(target, {
        type: "triangle",
        freqStart: 783.99, // G5
        startOffset: 0.014,
        attack: 0.004,
        duration: 0.075,
        peakGain: 0.072,
        filterType: "lowpass",
        filterFreqStart: 3200,
      });
      playTone(target, {
        type: "sine",
        freqStart: 1046.5, // C6
        startOffset: 0.052,
        attack: 0.005,
        duration: 0.118,
        peakGain: 0.084,
      });
      return;
    }

    case "back": {
      // Gentle downward timber step (E5 -> C5) + soft parchment release brush.
      playTone(target, {
        type: "triangle",
        freqStart: 659.25, // E5
        startOffset: 0,
        attack: 0.003,
        duration: 0.048,
        peakGain: 0.072,
        filterType: "lowpass",
        filterFreqStart: 1550,
      });
      playTone(target, {
        type: "triangle",
        freqStart: 523.25, // C5
        startOffset: 0.036,
        attack: 0.004,
        duration: 0.082,
        peakGain: 0.078,
        filterType: "lowpass",
        filterFreqStart: 1450,
      });
      playNoiseBurst(target, {
        startOffset: 0.004,
        attack: 0.002,
        duration: 0.018,
        peakGain: 0.026,
        filterType: "bandpass",
        filterFreqStart: 2100,
        filterFreqEnd: 1400,
        filterQ: 1.9,
      });
      return;
    }

    case "tab": {
      // Crisp bamboo woodblock tick + parchment page-flip brush.
      playTone(target, {
        type: "sine",
        freqStart: 680,
        freqEnd: 635,
        attack: 0.0018,
        duration: 0.042,
        peakGain: 0.092,
      });
      playTone(target, {
        type: "sine",
        freqStart: 1085,
        attack: 0.0015,
        duration: 0.022,
        peakGain: 0.036,
      });
      playNoiseBurst(target, {
        attack: 0.0018,
        duration: 0.018,
        peakGain: 0.046,
        filterType: "bandpass",
        filterFreqStart: 2900,
        filterFreqEnd: 3300,
        filterQ: 2.3,
      });
      return;
    }

    case "soft":
    default: {
      // Delicate warm wooden bead tap.
      playTone(target, {
        type: "sine",
        freqStart: 520,
        freqEnd: 340,
        freqRampDuration: 0.024,
        attack: 0.0018,
        duration: 0.034,
        peakGain: 0.092,
      });
      playTone(target, {
        type: "triangle",
        freqStart: 780,
        freqEnd: 560,
        attack: 0.0015,
        duration: 0.022,
        peakGain: 0.032,
        filterType: "lowpass",
        filterFreqStart: 1800,
      });
      playNoiseBurst(target, {
        attack: 0.0015,
        duration: 0.01,
        peakGain: 0.03,
        filterType: "bandpass",
        filterFreqStart: 1650,
        filterQ: 2.0,
      });
    }
  }
}
