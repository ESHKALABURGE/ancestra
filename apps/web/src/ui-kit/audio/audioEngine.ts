// Core Web Audio engine, warm studio signal chain, and React state hook for Project Ancestra (#480).
// Pure client-side procedural synthesis bus: zero external dependencies, SSR/jsdom safe.

import { useSyncExternalStore } from "react";
import { isPageHidden, watchPageSight } from "./pageSight";
import type { AmbientSceneId, AudioBus, AudioStateSnapshot } from "./types";

export const AUDIO_STORAGE_KEY = "ancestra_audio_v1";
export const DEFAULT_MASTER_VOLUME = 0.72;
export const DEFAULT_AMBIENT_GAIN = 0.28;
export const WARMTH_LOWPASS_HZ = 7200;

export type NoiseColor = "pink" | "white";

export interface CreateAudioBusOptions {
  /** Override localStorage key (defaults to "ancestra_audio_v1"). */
  storageKey?: string;
  /** Attach one-shot window pointerdown/keydown unlock listeners when in a browser (defaults to true). */
  autoBindUnlock?: boolean;
}

interface PersistedAudioPrefs {
  muted: boolean;
  volume: number;
  ambientEnabled: boolean;
}

type AudioContextCtor = new () => AudioContext;

const DEFAULT_PREFS: PersistedAudioPrefs = {
  muted: false,
  volume: DEFAULT_MASTER_VOLUME,
  ambientEnabled: true,
};

const sceneSetters = new WeakMap<AudioBus, (scene: AmbientSceneId) => void>();
const noiseBufferCache = new WeakMap<AudioContext, Map<string, AudioBuffer>>();

/**
 * The gestures that may switch the sound on. On a touch screen a browser does not count the finger that comes down, only
 * the one that goes up again, so a phone needs the last two.
 */
export const UNLOCK_GESTURES = ["pointerdown", "keydown", "touchend", "click"] as const;

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_MASTER_VOLUME;
  return Math.min(1, Math.max(0, value));
}

function getAudioContextCtor(): AudioContextCtor | null {
  const candidates: unknown[] = [];

  if (typeof window !== "undefined") {
    const win = window as Window & {
      AudioContext?: AudioContextCtor;
      webkitAudioContext?: AudioContextCtor;
    };
    candidates.push(win.AudioContext, win.webkitAudioContext);
  }

  if (typeof globalThis !== "undefined") {
    const scope = globalThis as typeof globalThis & {
      AudioContext?: AudioContextCtor;
      webkitAudioContext?: AudioContextCtor;
    };
    candidates.push(scope.AudioContext, scope.webkitAudioContext);
  }

  for (const candidate of candidates) {
    if (typeof candidate === "function") {
      return candidate as AudioContextCtor;
    }
  }

  return null;
}

function getSafeLocalStorage(): Storage | null {
  try {
    if (typeof globalThis !== "undefined" && "localStorage" in globalThis && globalThis.localStorage) {
      return globalThis.localStorage;
    }
  } catch {
    // Private browsing or sandboxed iframe can throw SecurityError on access.
  }
  return null;
}

function readPersistedPrefs(storageKey: string): PersistedAudioPrefs {
  const storage = getSafeLocalStorage();
  if (!storage) return { ...DEFAULT_PREFS };

  try {
    const raw = storage.getItem(storageKey);
    if (!raw) return { ...DEFAULT_PREFS };

    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null) {
      return { ...DEFAULT_PREFS };
    }

    const record = parsed as Record<string, unknown>;
    const muted = typeof record.muted === "boolean" ? record.muted : DEFAULT_PREFS.muted;
    const volume =
      typeof record.volume === "number" && Number.isFinite(record.volume)
        ? clamp01(record.volume)
        : DEFAULT_PREFS.volume;
    const ambientEnabled =
      typeof record.ambientEnabled === "boolean" ? record.ambientEnabled : DEFAULT_PREFS.ambientEnabled;

    return { muted, volume, ambientEnabled };
  } catch {
    return { ...DEFAULT_PREFS };
  }
}

function writePersistedPrefs(storageKey: string, prefs: PersistedAudioPrefs): void {
  const storage = getSafeLocalStorage();
  if (!storage) return;

  try {
    storage.setItem(storageKey, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota or private-mode restrictions.
  }
}

function setParamSmooth(
  param: AudioParam | undefined,
  target: number,
  now: number,
  timeConstant: number,
): void {
  if (!param) return;
  try {
    if (typeof param.cancelScheduledValues === "function") {
      param.cancelScheduledValues(now);
    }
    if (typeof param.setTargetAtTime === "function") {
      param.setTargetAtTime(target, now, timeConstant);
      return;
    }
  } catch {
    // Fall through to direct assignment in minimal mocks.
  }
  param.value = target;
}

function safeResumeContext(ctx: AudioContext, onRunning: () => void): void {
  if (ctx.state === "running") {
    onRunning();
    return;
  }
  // An iPhone calls it "interrupted" after a call, or when the page comes back.
  if (ctx.state === "closed" || typeof ctx.resume !== "function") {
    return;
  }

  try {
    const result = ctx.resume();
    if (result && typeof result.then === "function") {
      void result
        .then(() => {
          if (ctx.state === "running") {
            onRunning();
          }
        })
        .catch(() => {
          // Autoplay policy can still reject outside a user gesture; a later gesture retries cleanly.
        });
    }
  } catch {
    // Ignore synchronous resume errors in restricted runtimes.
  }
}

/**
 * Create (or fetch from per-context cache) a seamless pink or white noise AudioBuffer.
 * Shared by Card Foley and Ambient scene generators to avoid repeated buffer allocation.
 */
export function createNoiseBuffer(
  ctx: AudioContext,
  durationSec = 1.5,
  color: NoiseColor = "pink",
): AudioBuffer {
  const sampleRate = Number.isFinite(ctx.sampleRate) && ctx.sampleRate > 0 ? ctx.sampleRate : 44100;
  const safeDuration = Number.isFinite(durationSec) && durationSec > 0 ? Math.min(durationSec, 30) : 1;
  const frameCount = Math.max(1, Math.round(safeDuration * sampleRate));
  const cacheKey = `${color}:${frameCount}`;

  let perCtxCache = noiseBufferCache.get(ctx);
  if (!perCtxCache) {
    perCtxCache = new Map<string, AudioBuffer>();
    noiseBufferCache.set(ctx, perCtxCache);
  }

  const cached = perCtxCache.get(cacheKey);
  if (cached) return cached;

  const buffer = ctx.createBuffer(1, frameCount, sampleRate);
  const channel = buffer.getChannelData(0);

  if (color === "white") {
    for (let i = 0; i < frameCount; i += 1) {
      channel[i] = (Math.random() * 2 - 1) * 0.85;
    }
  } else {
    // Paul Kellet refined 7-stage pink noise filter for warm parchment and breeze textures.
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
      return Math.max(-1, Math.min(1, sample));
    };

    for (let i = 0; i < frameCount; i += 1) {
      channel[i] = nextPink();
    }

    // Blend a short continuous tail across the start so looped ambient beds never click at the seam.
    const fadeFrames = Math.min(Math.floor(frameCount * 0.04), Math.round(sampleRate * 0.02));
    if (fadeFrames >= 16 && frameCount > fadeFrames * 2) {
      for (let i = 0; i < fadeFrames; i += 1) {
        const t = i / fadeFrames;
        const tailSample = nextPink();
        channel[i] = channel[i] * t + tailSample * (1 - t);
      }
    }
  }

  perCtxCache.set(cacheKey, buffer);
  return buffer;
}

/**
 * Create a self-contained Web Audio mixer bus with warm lowpass filtering, soft glue limiting,
 * attenuated ambient routing, persistent user preferences, and gesture auto-unlock.
 */
export function createAudioBus(options: CreateAudioBusOptions = {}): AudioBus {
  const storageKey = options.storageKey ?? AUDIO_STORAGE_KEY;
  const autoBindUnlock = options.autoBindUnlock ?? true;

  const initialPrefs = readPersistedPrefs(storageKey);

  let snapshot: AudioStateSnapshot = Object.freeze({
    muted: initialPrefs.muted,
    volume: initialPrefs.volume,
    ambientEnabled: initialPrefs.ambientEnabled,
    activeScene: "none",
    unlocked: false,
  });

  const listeners = new Set<(state: AudioStateSnapshot) => void>();
  const onUnlockCleanups: Array<() => void> = [];

  let ctx: AudioContext | null = null;
  let sfxGain: GainNode | null = null;
  let ambientGain: GainNode | null = null;
  let masterGain: GainNode | null = null;

  function notify(): void {
    const current = snapshot;
    for (const listener of [...listeners]) {
      listener(current);
    }
  }

  function updateSnapshot(patch: Partial<AudioStateSnapshot>): boolean {
    const nextMuted = patch.muted ?? snapshot.muted;
    const nextVolume = patch.volume ?? snapshot.volume;
    const nextAmbient = patch.ambientEnabled ?? snapshot.ambientEnabled;
    const nextScene = patch.activeScene ?? snapshot.activeScene;
    const nextUnlocked = patch.unlocked ?? snapshot.unlocked;

    if (
      nextMuted === snapshot.muted &&
      nextVolume === snapshot.volume &&
      nextAmbient === snapshot.ambientEnabled &&
      nextScene === snapshot.activeScene &&
      nextUnlocked === snapshot.unlocked
    ) {
      return false;
    }

    snapshot = Object.freeze({
      muted: nextMuted,
      volume: nextVolume,
      ambientEnabled: nextAmbient,
      activeScene: nextScene,
      unlocked: nextUnlocked,
    });
    notify();
    return true;
  }

  function persistCurrentPrefs(): void {
    writePersistedPrefs(storageKey, {
      muted: snapshot.muted,
      volume: snapshot.volume,
      ambientEnabled: snapshot.ambientEnabled,
    });
  }

  function markUnlocked(): void {
    if (snapshot.unlocked) return;
    updateSnapshot({ unlocked: true });
    while (onUnlockCleanups.length > 0) {
      const cleanup = onUnlockCleanups.pop();
      cleanup?.();
    }
  }

  function buildGraph(): AudioContext | null {
    if (ctx && ctx.state !== "closed") {
      return ctx;
    }
    if (ctx && ctx.state === "closed") {
      ctx = null;
      sfxGain = null;
      ambientGain = null;
      masterGain = null;
    }

    const Ctor = getAudioContextCtor();
    if (!Ctor) return null;

    let created: AudioContext;
    try {
      created = new Ctor();
    } catch {
      return null;
    }

    try {
      const nextSfxGain = created.createGain();
      const nextAmbientGain = created.createGain();
      const nextMasterGain = created.createGain();

      nextSfxGain.gain.value = 1;
      nextAmbientGain.gain.value = snapshot.ambientEnabled ? DEFAULT_AMBIENT_GAIN : 0;
      nextMasterGain.gain.value = snapshot.muted ? 0 : snapshot.volume;

      let warmthFilter: BiquadFilterNode | null = null;
      if (typeof created.createBiquadFilter === "function") {
        warmthFilter = created.createBiquadFilter();
        warmthFilter.type = "lowpass";
        warmthFilter.frequency.value = WARMTH_LOWPASS_HZ;
        warmthFilter.Q.value = 0.707;
      }

      let glueCompressor: DynamicsCompressorNode | null = null;
      if (typeof created.createDynamicsCompressor === "function") {
        glueCompressor = created.createDynamicsCompressor();
        glueCompressor.threshold.value = -14;
        glueCompressor.knee.value = 18;
        glueCompressor.ratio.value = 4;
        glueCompressor.attack.value = 0.004;
        glueCompressor.release.value = 0.14;
      }

      // Signal chain:
      // sfxGain     \
      //              -> warmthFilter (7200Hz LP) -> DynamicsCompressorNode -> masterGain -> destination
      // ambientGain /
      const warmBusEntry: AudioNode = warmthFilter ?? glueCompressor ?? nextMasterGain;
      nextSfxGain.connect(warmBusEntry);
      nextAmbientGain.connect(warmBusEntry);

      if (warmthFilter) {
        warmthFilter.connect(glueCompressor ?? nextMasterGain);
      }
      if (glueCompressor) {
        glueCompressor.connect(nextMasterGain);
      }
      nextMasterGain.connect(created.destination);

      ctx = created;
      sfxGain = nextSfxGain;
      ambientGain = nextAmbientGain;
      masterGain = nextMasterGain;

      if (typeof created.addEventListener === "function") {
        created.addEventListener("statechange", () => {
          if (ctx !== created) return;
          if (created.state === "running") {
            // It is back after a while of silence, in which nothing could start. So everyone is told again.
            if (snapshot.unlocked) notify();
            markUnlocked();
          } else if (created.state !== "closed" && snapshot.unlocked && !isPageHidden()) {
            // A phone call takes the sound away. An iPhone gives it back with the next touch.
            wakeOnTouch();
          }
        });
      }

      if (created.state === "running") {
        markUnlocked();
      }

      return created;
    } catch {
      ctx = null;
      sfxGain = null;
      ambientGain = null;
      masterGain = null;
      return null;
    }
  }

  let stopWaiting: (() => void) | null = null;
  /** Wakes the sound with the next touch, for a phone that does not let it come back by itself. */
  function wakeOnTouch(): void {
    if (stopWaiting || typeof window === "undefined" || typeof window.addEventListener !== "function") return;
    const onTouch = (): void => {
      if (ctx?.state === "running") return stopWaiting?.();
      if (!snapshot.muted && !isPageHidden()) ensureContext();
    };
    for (const gesture of UNLOCK_GESTURES) window.addEventListener(gesture, onTouch, { capture: true, passive: true });
    stopWaiting = () => {
      stopWaiting = null;
      for (const gesture of UNLOCK_GESTURES) window.removeEventListener(gesture, onTouch, true);
    };
  }

  /** Out of sight the whole desk stands still. Back in sight it goes on, if the player had sound before. */
  function onPageSight(hidden: boolean): void {
    if (ctx && ctx.state !== "closed") {
      try {
        if (hidden) {
          void ctx.suspend?.().catch(() => {});
        } else if (snapshot.unlocked && !snapshot.muted) {
          // Asked for even when it says "running": falling asleep may still be on its way.
          void ctx.resume().catch(() => {});
          wakeOnTouch();
        }
      } catch {
        // Then the next touch wakes it.
      }
    }
    // Before the first touch there is nothing to bring back.
    if (hidden || snapshot.unlocked) notify();
  }

  function ensureContext(): AudioContext | null {
    if (snapshot.muted || isPageHidden()) return null;
    const activeCtx = buildGraph();
    if (!activeCtx) return null;

    safeResumeContext(activeCtx, markUnlocked);
    return activeCtx;
  }

  function getMasterNode(): GainNode | null {
    if (snapshot.muted || isPageHidden()) return null;
    if (!ctx || ctx.state === "closed" || !sfxGain) {
      ensureContext();
    }
    return sfxGain;
  }

  function getAmbientNode(): GainNode | null {
    if (snapshot.muted || isPageHidden()) return null;
    if (!ctx || ctx.state === "closed" || !ambientGain) {
      ensureContext();
    }
    return ambientGain;
  }

  function canPlaySfx(): boolean {
    return !snapshot.muted && !isPageHidden() && getAudioContextCtor() !== null;
  }

  function canPlayAmbient(): boolean {
    return !snapshot.muted && !isPageHidden() && snapshot.ambientEnabled && getAudioContextCtor() !== null;
  }

  function getState(): AudioStateSnapshot {
    return snapshot;
  }

  function setMuted(muted: boolean): void {
    const nextMuted = Boolean(muted);
    const changed = updateSnapshot({ muted: nextMuted });
    if (!changed) return;

    persistCurrentPrefs();

    if (ctx && ctx.state !== "closed" && masterGain) {
      const now = Number.isFinite(ctx.currentTime) ? ctx.currentTime : 0;
      setParamSmooth(masterGain.gain, nextMuted ? 0 : snapshot.volume, now, 0.008);
      if (!nextMuted && !isPageHidden()) {
        safeResumeContext(ctx, markUnlocked);
      }
    } else if (!nextMuted) {
      ensureContext();
    }
  }

  function toggleMuted(): boolean {
    const nextMuted = !snapshot.muted;
    setMuted(nextMuted);
    return nextMuted;
  }

  function setVolume(volume: number): void {
    if (!Number.isFinite(volume)) return;
    const nextVolume = clamp01(volume);
    const changed = updateSnapshot({ volume: nextVolume });
    if (!changed) return;

    persistCurrentPrefs();

    if (ctx && ctx.state !== "closed" && masterGain) {
      const now = Number.isFinite(ctx.currentTime) ? ctx.currentTime : 0;
      setParamSmooth(masterGain.gain, snapshot.muted ? 0 : nextVolume, now, 0.012);
    }
  }

  function setAmbientEnabled(enabled: boolean): void {
    const nextEnabled = Boolean(enabled);
    const changed = updateSnapshot({ ambientEnabled: nextEnabled });
    if (!changed) return;

    persistCurrentPrefs();

    if (ctx && ctx.state !== "closed" && ambientGain) {
      const now = Number.isFinite(ctx.currentTime) ? ctx.currentTime : 0;
      setParamSmooth(ambientGain.gain, nextEnabled ? DEFAULT_AMBIENT_GAIN : 0, now, 0.06);
    }
  }

  function subscribe(listener: (state: AudioStateSnapshot) => void): () => void {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }

  if (autoBindUnlock && typeof window !== "undefined" && typeof window.addEventListener === "function") {
    const detach = (): void => {
      if (typeof window === "undefined" || typeof window.removeEventListener !== "function") {
        return;
      }
      try {
        for (const gesture of UNLOCK_GESTURES) window.removeEventListener(gesture, handleFirstGesture, true);
      } catch {
        // Ignore cleanup failures in non-standard targets.
      }
    };

    const handleFirstGesture = (): void => {
      if (snapshot.unlocked) {
        detach();
        return;
      }
      if (getAudioContextCtor() === null) {
        detach();
        return;
      }
      if (snapshot.muted) {
        // Stay dormant while muted; unmuting unlocks inside that click gesture.
        return;
      }
      const activeCtx = ensureContext();
      if (activeCtx && activeCtx.state === "running") {
        markUnlocked();
      }
    };

    onUnlockCleanups.push(detach);

    try {
      for (const gesture of UNLOCK_GESTURES) window.addEventListener(gesture, handleFirstGesture, { capture: true, passive: true });
    } catch {
      // Ignore restricted event target environments.
    }
  }

  watchPageSight(onPageSight);

  const bus: AudioBus = {
    ensureContext,
    getMasterNode,
    getAmbientNode,
    canPlaySfx,
    canPlayAmbient,
    getState,
    setMuted,
    toggleMuted,
    setVolume,
    setAmbientEnabled,
    subscribe,
  };

  sceneSetters.set(bus, (scene: AmbientSceneId) => {
    updateSnapshot({ activeScene: scene });
  });

  return bus;
}

/** Singleton audio bus shared across Ancestra screens, foley, battle SFX, and ambient beds. */
export const ancestraAudio: AudioBus = createAudioBus();

/** Update the active ambient scene identifier tracked in the bus state snapshot. */
export function setActiveScene(scene: AmbientSceneId, bus: AudioBus = ancestraAudio): void {
  sceneSetters.get(bus)?.(scene);
}

/** Subscribe a React component to live audio state snapshots (SSR and React 19 concurrent safe). */
export function useAudioState(bus: AudioBus = ancestraAudio): AudioStateSnapshot {
  return useSyncExternalStore(bus.subscribe, bus.getState, bus.getState);
}

/** Return whether the shared audio bus is currently muted. */
export function isMuted(bus: AudioBus = ancestraAudio): boolean {
  return bus.getState().muted;
}

/** Subscribe to live audio state snapshots on the shared audio bus. */
export function subscribeAudio(
  listener: (state: AudioStateSnapshot) => void,
  bus: AudioBus = ancestraAudio,
): () => void {
  return bus.subscribe(listener);
}
