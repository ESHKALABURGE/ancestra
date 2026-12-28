import type { ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { kitCss } from "../styles";
import {
  AMBIENT_CROSSFADE_SECONDS,
  AUDIO_STORAGE_KEY,
  DEFAULT_AMBIENT_GAIN,
  DEFAULT_MASTER_VOLUME,
  SoundToggleButton,
  StatusBar,
  WARMTH_LOWPASS_HZ,
  ancestraAudio,
  createAudioBus,
  createNoiseBuffer,
  getActiveAmbientScene,
  playBattleOutcome,
  playCapturePulse,
  playCardDisabled,
  playCardHover,
  playCardSelect,
  playCountdownTick,
  playMysteryInspect,
  playTargetLock,
  playTurnStart,
  playUiClick,
  playWelcomeChime,
  resetCardFoleyDebounce,
  setActiveScene,
  startAmbientScene,
  stopAmbientScene,
  useAmbientScene,
  useAudioState,
  type AmbientSceneId,
  type AudioClassId,
  type AudioStateSnapshot,
  type UiClickVariant,
} from "../index";

// ---------------------------------------------------------------------------
// Switchable React hook harness (leaves real React 19 SSR untouched by default)
// ---------------------------------------------------------------------------

interface EffectSlot {
  deps?: readonly unknown[];
  cleanup?: (() => void) | void;
}

const hookHarness = vi.hoisted(() => ({
  active: false,
  effects: [] as EffectSlot[],
  effectCursor: 0,
  unsubscribes: [] as Array<() => void>,
  onStoreNotify: null as (() => void) | null,
}));

vi.mock("react", async (importOriginal) => {
  const actual = await importOriginal<typeof import("react")>();
  return {
    ...actual,
    useSyncExternalStore<T>(
      subscribe: (onStoreChange: () => void) => () => void,
      getSnapshot: () => T,
      getServerSnapshot?: () => T,
    ): T {
      if (!hookHarness.active) {
        return actual.useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
      }
      const unsub = subscribe(() => {
        hookHarness.onStoreNotify?.();
      });
      hookHarness.unsubscribes.push(unsub);
      return getSnapshot();
    },
    useEffect(effect: () => (() => void) | void, deps?: readonly unknown[]) {
      if (!hookHarness.active) {
        return actual.useEffect(effect, deps);
      }
      const idx = hookHarness.effectCursor++;
      const prev = hookHarness.effects[idx];
      const changed =
        !prev ||
        !deps ||
        !prev.deps ||
        deps.length !== prev.deps.length ||
        deps.some((d, i) => !Object.is(d, prev.deps![i]));
      if (changed) {
        prev?.cleanup?.();
        const cleanup = effect();
        hookHarness.effects[idx] = { deps, cleanup };
      }
    },
  };
});

function resetHookHarness(): void {
  for (const unsub of hookHarness.unsubscribes.splice(0)) unsub();
  for (const slot of hookHarness.effects.splice(0)) slot.cleanup?.();
  hookHarness.effectCursor = 0;
  hookHarness.onStoreNotify = null;
  hookHarness.active = false;
}

// ---------------------------------------------------------------------------
// High-fidelity Mock Web AudioContext & Storage
// ---------------------------------------------------------------------------

interface ParamCall {
  op: "set" | "linear" | "exp" | "target" | "cancel";
  value?: number;
  time: number;
  timeConstant?: number;
}

class MockAudioParam {
  value: number;
  calls: ParamCall[] = [];

  constructor(initial = 0) {
    this.value = initial;
  }

  setValueAtTime(value: number, time: number): this {
    this.value = value;
    this.calls.push({ op: "set", value, time });
    return this;
  }

  linearRampToValueAtTime(value: number, time: number): this {
    this.value = value;
    this.calls.push({ op: "linear", value, time });
    return this;
  }

  exponentialRampToValueAtTime(value: number, time: number): this {
    this.value = value;
    this.calls.push({ op: "exp", value, time });
    return this;
  }

  setTargetAtTime(value: number, time: number, timeConstant: number): this {
    this.value = value;
    this.calls.push({ op: "target", value, time, timeConstant });
    return this;
  }

  cancelScheduledValues(time: number): this {
    this.calls.push({ op: "cancel", time });
    return this;
  }
}

class MockAudioNode {
  readonly kind: string;
  readonly connections: unknown[] = [];
  disconnected = false;

  constructor(kind: string) {
    this.kind = kind;
  }

  connect(destination: unknown): unknown {
    this.connections.push(destination);
    return destination;
  }

  disconnect(): void {
    this.disconnected = true;
  }
}

class MockGainNode extends MockAudioNode {
  readonly gain = new MockAudioParam(1);
  constructor() {
    super("gain");
  }
}

class MockBiquadFilterNode extends MockAudioNode {
  type: BiquadFilterType = "lowpass";
  readonly frequency = new MockAudioParam(350);
  readonly Q = new MockAudioParam(1);
  constructor() {
    super("biquad");
  }
}

class MockDynamicsCompressorNode extends MockAudioNode {
  readonly threshold = new MockAudioParam(-24);
  readonly knee = new MockAudioParam(30);
  readonly ratio = new MockAudioParam(12);
  readonly attack = new MockAudioParam(0.003);
  readonly release = new MockAudioParam(0.25);
  constructor() {
    super("compressor");
  }
}

class MockOscillatorNode extends MockAudioNode {
  type: OscillatorType = "sine";
  readonly frequency = new MockAudioParam(440);
  readonly detune = new MockAudioParam(0);
  startedAt: number | null = null;
  stoppedAt: number | null = null;
  onended: (() => void) | null = null;

  constructor() {
    super("oscillator");
  }

  start(when = 0): void {
    this.startedAt = when;
  }

  stop(when = 0): void {
    this.stoppedAt = when;
  }

  triggerEnded(): void {
    this.onended?.();
  }
}

class MockAudioBuffer {
  readonly numberOfChannels: number;
  readonly length: number;
  readonly sampleRate: number;
  readonly duration: number;
  private readonly channels: Float32Array[];

  constructor(numberOfChannels: number, length: number, sampleRate: number) {
    this.numberOfChannels = numberOfChannels;
    this.length = length;
    this.sampleRate = sampleRate;
    this.duration = length / sampleRate;
    this.channels = Array.from({ length: numberOfChannels }, () => new Float32Array(length));
  }

  getChannelData(channel: number): Float32Array {
    return this.channels[channel];
  }
}

class MockAudioBufferSourceNode extends MockAudioNode {
  buffer: MockAudioBuffer | null = null;
  loop = false;
  startedAt: number | null = null;
  startOffset: number | null = null;
  startDuration: number | null = null;
  stoppedAt: number | null = null;
  onended: (() => void) | null = null;

  constructor() {
    super("bufferSource");
  }

  start(when = 0, offset?: number, duration?: number): void {
    this.startedAt = when;
    this.startOffset = offset ?? null;
    this.startDuration = duration ?? null;
  }

  stop(when = 0): void {
    this.stoppedAt = when;
  }

  triggerEnded(): void {
    this.onended?.();
  }
}

class MockAudioContext {
  static instances: MockAudioContext[] = [];
  static initialState: AudioContextState = "running";

  state: AudioContextState;
  currentTime = 1.0;
  sampleRate = 44100;
  readonly destination = new MockAudioNode("destination");
  readonly gains: MockGainNode[] = [];
  readonly filters: MockBiquadFilterNode[] = [];
  readonly compressors: MockDynamicsCompressorNode[] = [];
  readonly oscillators: MockOscillatorNode[] = [];
  readonly bufferSources: MockAudioBufferSourceNode[] = [];
  readonly buffers: MockAudioBuffer[] = [];
  readonly stateListeners = new Set<() => void>();
  resumeCount = 0;
  closeCount = 0;

  constructor() {
    this.state = MockAudioContext.initialState;
    MockAudioContext.instances.push(this);
  }

  createGain(): MockGainNode {
    const node = new MockGainNode();
    this.gains.push(node);
    return node;
  }

  createBiquadFilter(): MockBiquadFilterNode {
    const node = new MockBiquadFilterNode();
    this.filters.push(node);
    return node;
  }

  createDynamicsCompressor(): MockDynamicsCompressorNode {
    const node = new MockDynamicsCompressorNode();
    this.compressors.push(node);
    return node;
  }

  createOscillator(): MockOscillatorNode {
    const node = new MockOscillatorNode();
    this.oscillators.push(node);
    return node;
  }

  createBuffer(channels: number, length: number, sampleRate: number): MockAudioBuffer {
    const buf = new MockAudioBuffer(channels, length, sampleRate);
    this.buffers.push(buf);
    return buf;
  }

  createBufferSource(): MockAudioBufferSourceNode {
    const node = new MockAudioBufferSourceNode();
    this.bufferSources.push(node);
    return node;
  }

  addEventListener(type: string, listener: () => void): void {
    if (type === "statechange") this.stateListeners.add(listener);
  }

  removeEventListener(type: string, listener: () => void): void {
    if (type === "statechange") this.stateListeners.delete(listener);
  }

  resume(): Promise<void> {
    this.resumeCount += 1;
    if (this.state === "suspended") {
      this.state = "running";
      for (const listener of this.stateListeners) listener();
    }
    return Promise.resolve();
  }

  close(): Promise<void> {
    this.closeCount += 1;
    this.state = "closed";
    for (const listener of this.stateListeners) listener();
    return Promise.resolve();
  }
}

class MemoryStorage implements Storage {
  private readonly store = new Map<string, string>();
  get length(): number {
    return this.store.size;
  }
  clear(): void {
    this.store.clear();
  }
  getItem(key: string): string | null {
    return this.store.has(key) ? this.store.get(key)! : null;
  }
  key(index: number): string | null {
    return Array.from(this.store.keys())[index] ?? null;
  }
  removeItem(key: string): void {
    this.store.delete(key);
  }
  setItem(key: string, value: string): void {
    this.store.set(key, value);
  }
}

const ALL_CLASSES: readonly AudioClassId[] = [
  "emberoth",
  "gravorn",
  "thalune",
  "zephyrn",
  "noctharn",
  "briaroth",
  "wanderyn",
];

const ALL_SCENES: readonly Exclude<AmbientSceneId, "none">[] = [
  "wakeshore",
  "cinderback",
  "underglow",
  "pvp_colosseum",
];

const originalAudioContext = (globalThis as Record<string, unknown>).AudioContext;
const originalWebkitAudioContext = (globalThis as Record<string, unknown>).webkitAudioContext;
const originalLocalStorage = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
const originalWindow = Object.getOwnPropertyDescriptor(globalThis, "window");

function setGlobalAudioContext(ctor: unknown, webkitCtor?: unknown): void {
  const scope = globalThis as Record<string, unknown>;
  if (ctor === undefined) delete scope.AudioContext;
  else scope.AudioContext = ctor;

  if (webkitCtor === undefined) delete scope.webkitAudioContext;
  else scope.webkitAudioContext = webkitCtor;

  if (typeof scope.window === "object" && scope.window !== null) {
    const win = scope.window as Record<string, unknown>;
    if (ctor === undefined) delete win.AudioContext;
    else win.AudioContext = ctor;
    if (webkitCtor === undefined) delete win.webkitAudioContext;
    else win.webkitAudioContext = webkitCtor;
  }
}

function setGlobalLocalStorage(storage: unknown): void {
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    writable: true,
    value: storage,
  });
}

function restoreGlobals(): void {
  const scope = globalThis as Record<string, unknown>;
  if (originalAudioContext === undefined) delete scope.AudioContext;
  else scope.AudioContext = originalAudioContext;

  if (originalWebkitAudioContext === undefined) delete scope.webkitAudioContext;
  else scope.webkitAudioContext = originalWebkitAudioContext;

  if (originalLocalStorage) {
    Object.defineProperty(globalThis, "localStorage", originalLocalStorage);
  } else {
    delete scope.localStorage;
  }

  if (originalWindow) {
    Object.defineProperty(globalThis, "window", originalWindow);
  } else {
    delete scope.window;
  }
}

function closeAllMockContexts(): void {
  for (const instance of MockAudioContext.instances) {
    if (instance.state !== "closed") {
      void instance.close();
    }
  }
  MockAudioContext.instances = [];
  MockAudioContext.initialState = "running";
}

const html = (el: ReactElement) => renderToStaticMarkup(el);

beforeEach(() => {
  vi.useRealTimers();
  resetHookHarness();
  resetCardFoleyDebounce();
  stopAmbientScene();
  closeAllMockContexts();
  setGlobalAudioContext(undefined, undefined);
  setGlobalLocalStorage(new MemoryStorage());
  ancestraAudio.setMuted(false);
  ancestraAudio.setVolume(DEFAULT_MASTER_VOLUME);
  ancestraAudio.setAmbientEnabled(true);
});

afterEach(() => {
  stopAmbientScene();
  vi.useRealTimers();
  resetHookHarness();
  closeAllMockContexts();
  restoreGlobals();
  ancestraAudio.setMuted(false);
  ancestraAudio.setVolume(DEFAULT_MASTER_VOLUME);
  ancestraAudio.setAmbientEnabled(true);
});

// ===========================================================================
// 1. SSR / jsdom zero-AudioContext safety
// ===========================================================================

describe("SSR and zero-AudioContext safety", () => {
  test("every exported audio API is a crash-free no-op when AudioContext is absent", () => {
    setGlobalAudioContext(undefined, undefined);

    expect(ancestraAudio.canPlaySfx()).toBe(false);
    expect(ancestraAudio.canPlayAmbient()).toBe(false);
    expect(ancestraAudio.ensureContext()).toBeNull();
    expect(ancestraAudio.getMasterNode()).toBeNull();
    expect(ancestraAudio.getAmbientNode()).toBeNull();

    expect(() => {
      playWelcomeChime();
      for (let slot = 0; slot < 6; slot += 1) {
        resetCardFoleyDebounce();
        playCardHover(slot, ALL_CLASSES[slot], slot % 2 === 0);
      }
      for (const cls of ALL_CLASSES) {
        playCardSelect(cls, false);
        playCardSelect(cls, true);
      }
      playCardDisabled();
      playMysteryInspect();
      const variants: UiClickVariant[] = ["soft", "confirm", "back", "tab"];
      for (const variant of variants) playUiClick(variant);

      for (const scene of ALL_SCENES) {
        startAmbientScene(scene);
        expect(getActiveAmbientScene()).toBe(scene);
      }
      startAmbientScene("none");
      stopAmbientScene();
      expect(getActiveAmbientScene()).toBe("none");

      playTurnStart(true);
      playTurnStart(false);
      playTargetLock();
      for (const sec of [-1, 0, 1, 2, 3, 4, 5, 6, 30, Number.NaN]) {
        playCountdownTick(sec);
      }
      playBattleOutcome("victory");
      playBattleOutcome("defeat");
      playBattleOutcome("escaped");
      playCapturePulse();
      playCapturePulse(true);
      playCapturePulse(false);
    }).not.toThrow();
  });

  test("SoundToggleButton and StatusBar SSR-render cleanly with zero AudioContext", () => {
    const toggleHtml = html(<SoundToggleButton />);
    expect(toggleHtml).toContain("anc-sound-toggle");
    expect(toggleHtml).toContain('aria-pressed="true"');
    expect(toggleHtml).toContain("Sound On");
    expect(toggleHtml).not.toContain("\u2014");

    const statusHtml = html(<StatusBar energy={25} totalLevel={14} displayName="Jasper" />);
    expect(statusHtml).toContain("anc-status__sound");
    expect(statusHtml).toContain("anc-sound-toggle");
    expect(statusHtml).toContain('aria-pressed="true"');
  });
});

// ===========================================================================
// 2. Full Mocked AudioContext Signal Chain & Lifecycle
// ===========================================================================

describe("Web Audio signal chain, noise buffers, and context lifecycle", () => {
  test("wires sfxGain and ambientGain through warmth lowpass -> DynamicsCompressor -> masterGain -> destination", () => {
    setGlobalAudioContext(MockAudioContext);
    const bus = createAudioBus({ storageKey: "test_chain_v1", autoBindUnlock: false });

    expect(bus.canPlaySfx()).toBe(true);
    expect(bus.canPlayAmbient()).toBe(true);

    const ctx = bus.ensureContext() as unknown as MockAudioContext;
    expect(ctx).toBeInstanceOf(MockAudioContext);

    const sfxGain = bus.getMasterNode() as unknown as MockGainNode;
    const ambientGain = bus.getAmbientNode() as unknown as MockGainNode;
    const masterGain = ctx.gains[2];
    const warmthFilter = ctx.filters[0];
    const compressor = ctx.compressors[0];

    expect(sfxGain).toBe(ctx.gains[0]);
    expect(ambientGain).toBe(ctx.gains[1]);
    expect(masterGain).toBeDefined();
    expect(warmthFilter).toBeDefined();
    expect(compressor).toBeDefined();

    // Verify exact warm studio signal chain wiring
    expect(sfxGain.connections).toContain(warmthFilter);
    expect(ambientGain.connections).toContain(warmthFilter);
    expect(warmthFilter.connections).toContain(compressor);
    expect(compressor.connections).toContain(masterGain);
    expect(masterGain.connections).toContain(ctx.destination);

    // Verify tuning parameters
    expect(warmthFilter.type).toBe("lowpass");
    expect(warmthFilter.frequency.value).toBe(WARMTH_LOWPASS_HZ);
    expect(compressor.threshold.value).toBe(-14);
    expect(compressor.ratio.value).toBe(4);
    expect(ambientGain.gain.value).toBeCloseTo(DEFAULT_AMBIENT_GAIN, 5);
    expect(masterGain.gain.value).toBeCloseTo(DEFAULT_MASTER_VOLUME, 5);
    expect(bus.getState().unlocked).toBe(true);
  });

  test("falls back to webkitAudioContext and unlocks on first window gesture", async () => {
    MockAudioContext.initialState = "suspended";
    const listeners = new Map<string, Set<() => void>>();
    const fakeWindow = {
      webkitAudioContext: MockAudioContext,
      addEventListener(type: string, fn: () => void) {
        if (!listeners.has(type)) listeners.set(type, new Set());
        listeners.get(type)!.add(fn);
      },
      removeEventListener(type: string, fn: () => void) {
        listeners.get(type)?.delete(fn);
      },
    };
    Object.defineProperty(globalThis, "window", { configurable: true, writable: true, value: fakeWindow });

    const bus = createAudioBus({ storageKey: "test_webkit_v1", autoBindUnlock: true });
    expect(bus.getState().unlocked).toBe(false);
    expect(listeners.get("pointerdown")?.size).toBe(1);
    expect(listeners.get("keydown")?.size).toBe(1);

    // Trigger first pointer gesture -> builds graph, resumes suspended context, marks unlocked, detaches listeners
    for (const fn of [...(listeners.get("pointerdown") ?? [])]) fn();
    await Promise.resolve();

    expect(MockAudioContext.instances).toHaveLength(1);
    expect(MockAudioContext.instances[0].resumeCount).toBe(1);
    expect(bus.getState().unlocked).toBe(true);
    expect(listeners.get("pointerdown")?.size).toBe(0);
    expect(listeners.get("keydown")?.size).toBe(0);
  });

  test("recovers cleanly if an AudioContext closes and does not return stale nodes", async () => {
    setGlobalAudioContext(MockAudioContext);
    const bus = createAudioBus({ storageKey: "test_close_recovery", autoBindUnlock: false });
    const ctx1 = bus.ensureContext() as unknown as MockAudioContext;
    const node1 = bus.getMasterNode();
    expect(node1).not.toBeNull();

    await ctx1.close();
    expect(ctx1.state).toBe("closed");

    // When AudioContext is gone after close, stale nodes are cleared and null is returned safely
    setGlobalAudioContext(undefined);
    expect(bus.getMasterNode()).toBeNull();
    expect(bus.getAmbientNode()).toBeNull();

    // When AudioContext is available again, a fresh graph is built seamlessly
    setGlobalAudioContext(MockAudioContext);
    const ctx2 = bus.ensureContext() as unknown as MockAudioContext;
    expect(ctx2).not.toBe(ctx1);
    expect(bus.getMasterNode()).not.toBe(node1);
  });

  test("createNoiseBuffer caches per context and generates bounded pink and white buffers", () => {
    const ctx = new MockAudioContext() as unknown as AudioContext;
    const pink1 = createNoiseBuffer(ctx, 0.2, "pink");
    const pink2 = createNoiseBuffer(ctx, 0.2, "pink");
    const white = createNoiseBuffer(ctx, 0.2, "white");

    expect(pink1).toBe(pink2);
    expect(pink1).not.toBe(white);
    const pinkSamples = pink1.getChannelData(0);
    const whiteSamples = white.getChannelData(0);
    expect(pinkSamples.length).toBe(Math.round(0.2 * 44100));
    expect(pinkSamples.every((s) => Number.isFinite(s) && s >= -1 && s <= 1)).toBe(true);
    expect(whiteSamples.some((s) => s !== 0)).toBe(true);
  });
});

// ===========================================================================
// 3. Persistent localStorage State & Error-Resilient Fallback
// ===========================================================================

describe("localStorage persistence and error-resilient fallback", () => {
  test("reads and persists muted, volume, and ambientEnabled under ancestra_audio_v1", () => {
    setGlobalAudioContext(MockAudioContext);
    const storage = new MemoryStorage();
    setGlobalLocalStorage(storage);

    storage.setItem(
      AUDIO_STORAGE_KEY,
      JSON.stringify({ muted: true, volume: 0.4, ambientEnabled: false }),
    );

    const bus = createAudioBus({ autoBindUnlock: false });
    expect(bus.getState()).toMatchObject({
      muted: true,
      volume: 0.4,
      ambientEnabled: false,
      activeScene: "none",
    });
    expect(bus.ensureContext()).toBeNull();

    const snapshots: AudioStateSnapshot[] = [];
    const unsubscribe = bus.subscribe((state) => snapshots.push(state));

    expect(bus.toggleMuted()).toBe(false);
    bus.setVolume(1.7); // clamps to 1
    bus.setVolume(Number.NaN); // ignored
    bus.setAmbientEnabled(true);
    setActiveScene("wakeshore", bus);

    unsubscribe();
    bus.setVolume(0.5); // no longer delivered after unsubscribe

    expect(snapshots).toHaveLength(5); // unmute + unlock + volume + ambient + scene
    expect(bus.getState()).toMatchObject({
      muted: false,
      volume: 0.5,
      ambientEnabled: true,
      activeScene: "wakeshore",
    });

    const persisted = JSON.parse(storage.getItem(AUDIO_STORAGE_KEY)!) as Record<string, unknown>;
    expect(persisted).toEqual({ muted: false, volume: 0.5, ambientEnabled: true });
  });

  test("falls back cleanly on corrupt JSON or throwing SecurityError / QuotaExceededError storage", () => {
    const storage = new MemoryStorage();
    storage.setItem(AUDIO_STORAGE_KEY, "{not valid json");
    setGlobalLocalStorage(storage);

    const recovered = createAudioBus({ autoBindUnlock: false });
    expect(recovered.getState()).toMatchObject({
      muted: false,
      volume: DEFAULT_MASTER_VOLUME,
      ambientEnabled: true,
    });

    // Throwing localStorage getter
    Object.defineProperty(globalThis, "localStorage", {
      configurable: true,
      get() {
        throw new Error("SecurityError: blocked");
      },
    });

    expect(() => {
      const safeBus = createAudioBus({ autoBindUnlock: false });
      safeBus.setMuted(true);
      safeBus.setVolume(0.25);
      safeBus.setAmbientEnabled(false);
      expect(safeBus.getState()).toMatchObject({ muted: true, volume: 0.25, ambientEnabled: false });
    }).not.toThrow();

    // Throwing setItem (QuotaExceededError)
    const failingStorage = {
      getItem: () => {
        throw new Error("read denied");
      },
      setItem: () => {
        throw new Error("QuotaExceededError");
      },
    };
    setGlobalLocalStorage(failingStorage);

    expect(() => {
      const safeBus2 = createAudioBus({ autoBindUnlock: false });
      safeBus2.toggleMuted();
      expect(safeBus2.getState().muted).toBe(true);
    }).not.toThrow();
  });
});

// ===========================================================================
// 4. Elemental Card Foley & Shrine UI Sounds
// ===========================================================================

describe("elemental card foley and Daylight Shrine UI clicks", () => {
  test("playCardHover escalates pentatonic pitch across slots 0..5, debounces 45ms, and adds EX shimmer", () => {
    setGlobalAudioContext(MockAudioContext);
    const ctx = ancestraAudio.ensureContext() as unknown as MockAudioContext;

    const nowSpy = vi.spyOn(performance, "now");
    let fakeMs = 1000;
    nowSpy.mockImplementation(() => fakeMs);

    const expectedPentatonic = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];
    const observedPitches: number[] = [];

    for (let slot = 0; slot < 6; slot += 1) {
      const beforeCount = ctx.oscillators.length;
      playCardHover(slot, "wanderyn", false);
      const created = ctx.oscillators.slice(beforeCount);
      expect(created.length).toBeGreaterThanOrEqual(2);
      observedPitches.push(created[0].frequency.calls[0].value!);
      fakeMs += 50; // past 45ms debounce
    }
    expect(observedPitches).toEqual(expectedPentatonic);

    // Rapid hover within 45ms debounce window produces zero extra oscillators
    const beforeDebounced = ctx.oscillators.length;
    fakeMs -= 30; // only +20ms since last hover
    playCardHover(3, "emberoth", false);
    expect(ctx.oscillators.length).toBe(beforeDebounced);

    // Advance past 45ms and compare normal vs EX shimmer voice counts
    fakeMs += 60;
    const beforeNormal = ctx.oscillators.length;
    playCardHover(2, "thalune", false);
    const normalOscCount = ctx.oscillators.length - beforeNormal;

    fakeMs += 60;
    const beforeEx = ctx.oscillators.length;
    playCardHover(2, "thalune", true);
    const exOscs = ctx.oscillators.slice(beforeEx);
    expect(exOscs.length).toBe(normalOscCount + 2); // +1 octave crystal shimmer pair
    expect(exOscs.some((osc) => Math.abs((osc.frequency.calls[0]?.value ?? 0) - 659.25 * 2) < 1)).toBe(true);

    // Trigger onended disconnects cleanly
    exOscs[0].triggerEnded();
    expect(exOscs[0].disconnected).toBe(true);

    nowSpy.mockRestore();
  });

  test("playCardHover stays silent on a suspended AudioContext before user unlock", () => {
    MockAudioContext.initialState = "suspended";
    setGlobalAudioContext(MockAudioContext);

    // Force a suspended context without resuming
    const suspendedCtx = new MockAudioContext();
    suspendedCtx.resume = () => Promise.resolve();
    const Ctor = vi.fn(function () {
      return suspendedCtx;
    });
    setGlobalAudioContext(Ctor);

    playCardHover(0, "emberoth", false);
    expect(suspendedCtx.oscillators).toHaveLength(0);
    expect(suspendedCtx.bufferSources).toHaveLength(0);
  });

  test("playCardSelect synthesizes distinct elemental signatures for all 7 root classes plus EX golden sparkle", () => {
    setGlobalAudioContext(MockAudioContext);
    const ctx = ancestraAudio.ensureContext() as unknown as MockAudioContext;

    const classStats: Record<string, { oscs: number; noise: number; freqs: number[] }> = {};

    for (const cls of ALL_CLASSES) {
      const oscBefore = ctx.oscillators.length;
      const noiseBefore = ctx.bufferSources.length;
      playCardSelect(cls, false);
      const addedOscs = ctx.oscillators.slice(oscBefore);
      const addedNoise = ctx.bufferSources.slice(noiseBefore);

      expect(addedOscs.length, cls).toBeGreaterThanOrEqual(4);
      expect(addedNoise.length, cls).toBeGreaterThanOrEqual(1);

      classStats[cls] = {
        oscs: addedOscs.length,
        noise: addedNoise.length,
        freqs: addedOscs.map((o) => Math.round(o.frequency.calls[0]?.value ?? 0)),
      };

      // Verify EX layers golden triad shimmer (+8 sine voices + 1 highpass glisten)
      const exOscBefore = ctx.oscillators.length;
      const exNoiseBefore = ctx.bufferSources.length;
      playCardSelect(cls, true);
      expect(ctx.oscillators.length - exOscBefore, `${cls} EX oscs`).toBe(addedOscs.length + 8);
      expect(ctx.bufferSources.length - exNoiseBefore, `${cls} EX noise`).toBe(addedNoise.length + 1);
    }

    // Spot-check signature acoustic characteristics across classes
    expect(classStats.gravorn.freqs).toContain(110); // heavy stone sub-thud
    expect(classStats.emberoth.freqs).toContain(587); // D5 fiery swell
    expect(classStats.emberoth.noise).toBeGreaterThanOrEqual(5); // clack + ember crackles + air
    expect(classStats.thalune.freqs).toContain(659); // E5 -> B5 droplet bloop
    expect(classStats.zephyrn.freqs).toContain(784); // G5 -> D6 wind chime
    expect(classStats.briaroth.freqs).toContain(349); // F4+A4+C5 wooden harp chord
    expect(classStats.noctharn.freqs).toContain(554); // C#5 obsidian FM chime
    expect(classStats.wanderyn.freqs).toContain(523); // C5+G5 shrine fifth
  });

  test("playCardDisabled, playMysteryInspect, and all 4 playUiClick variants synthesize cleanly", () => {
    setGlobalAudioContext(MockAudioContext);
    const ctx = ancestraAudio.ensureContext() as unknown as MockAudioContext;

    const beforeDisabled = ctx.oscillators.length;
    playCardDisabled();
    const disabledOscs = ctx.oscillators.slice(beforeDisabled);
    expect(disabledOscs).toHaveLength(4); // double hollow cedar knock (2 knocks x 2 voices)
    expect(disabledOscs[0].frequency.calls[0].value).toBe(140);
    expect(disabledOscs[0].frequency.calls[1].value).toBe(105);

    const beforeMystery = ctx.oscillators.length;
    playMysteryInspect();
    const mysteryOscs = ctx.oscillators.slice(beforeMystery);
    expect(mysteryOscs).toHaveLength(6); // velvety D5 -> A5 + E6 glisten
    expect(mysteryOscs[0].frequency.calls[0].value).toBeCloseTo(587.33, 1);

    const variants: UiClickVariant[] = ["soft", "confirm", "back", "tab"];
    for (const variant of variants) {
      const before = ctx.oscillators.length;
      playUiClick(variant);
      expect(ctx.oscillators.length - before, variant).toBeGreaterThanOrEqual(2);
    }

    // Muted bus suppresses all foley
    ancestraAudio.setMuted(true);
    const mutedBefore = ctx.oscillators.length;
    playCardSelect("emberoth", true);
    playCardDisabled();
    playMysteryInspect();
    playUiClick("confirm");
    expect(ctx.oscillators.length).toBe(mutedBefore);
  });
});

// ===========================================================================
// 5. Ambient Soundscapes & useAmbientScene Lifecycle
// ===========================================================================

describe("ambient soundscapes and useAmbientScene hook", () => {
  test("starts, crossfades, schedules organic accents, and cleanly disposes all 4 scenes", () => {
    vi.useFakeTimers();
    setGlobalAudioContext(MockAudioContext);
    const ctx = ancestraAudio.ensureContext() as unknown as MockAudioContext;

    for (const scene of ALL_SCENES) {
      const gainsBefore = ctx.gains.length;
      const oscBefore = ctx.oscillators.length;
      const bufBefore = ctx.bufferSources.length;

      startAmbientScene(scene);
      expect(getActiveAmbientScene()).toBe(scene);
      expect(ancestraAudio.getState().activeScene).toBe(scene);

      // Bed gain ramps linearly 0 -> 1 over AMBIENT_CROSSFADE_SECONDS
      const bedGain = ctx.gains[gainsBefore];
      expect(bedGain.connections).toContain(ancestraAudio.getAmbientNode());
      expect(
        bedGain.gain.calls.some(
          (c) => c.op === "linear" && c.value === 1 && Math.abs(c.time - (ctx.currentTime + AMBIENT_CROSSFADE_SECONDS)) < 0.001,
        ),
      ).toBe(true);

      // Every scene builds continuous voices (looped pink noise and/or drones/LFOs)
      expect(ctx.oscillators.length - oscBefore + (ctx.bufferSources.length - bufBefore), scene).toBeGreaterThanOrEqual(
        3,
      );

      // Advance fake timers enough to trigger scene accents (chimes/embers/droplets/drums)
      const voicesBeforeTimers = ctx.oscillators.length + ctx.bufferSources.length;
      vi.advanceTimersByTime(5500);
      expect(ctx.oscillators.length + ctx.bufferSources.length, `${scene} timed accents`).toBeGreaterThan(
        voicesBeforeTimers,
      );
    }

    // Stop ambient and advance past crossfade teardown -> all looped sources stop & disconnect cleanly
    stopAmbientScene();
    expect(getActiveAmbientScene()).toBe("none");
    expect(ancestraAudio.getState().activeScene).toBe("none");

    vi.advanceTimersByTime(1200);
    const loopedSources = ctx.bufferSources.filter((s) => s.loop);
    expect(loopedSources.length).toBeGreaterThanOrEqual(4);
    for (const src of loopedSources) {
      expect(src.stoppedAt).not.toBeNull();
      expect(src.disconnected).toBe(true);
    }

    // Advancing further spawns ZERO extra accent timers (no leaked setTimeout loops)
    const countAfterStop = ctx.oscillators.length + ctx.bufferSources.length;
    vi.advanceTimersByTime(12000);
    expect(ctx.oscillators.length + ctx.bufferSources.length).toBe(countAfterStop);
  });

  test("ambient beds pause on mute or ambientEnabled=false and resume cleanly when re-enabled", () => {
    vi.useFakeTimers();
    setGlobalAudioContext(MockAudioContext);
    const ctx = ancestraAudio.ensureContext() as unknown as MockAudioContext;

    startAmbientScene("cinderback");
    const initialLoopedCount = ctx.bufferSources.filter((s) => s.loop).length;
    expect(initialLoopedCount).toBe(1);

    // Muting fades out active bed
    ancestraAudio.setMuted(true);
    vi.advanceTimersByTime(200);
    expect(ctx.bufferSources.filter((s) => s.loop)[0].disconnected).toBe(true);

    // Unmuting restores the desired scene automatically
    ancestraAudio.setMuted(false);
    expect(ctx.bufferSources.filter((s) => s.loop).length).toBeGreaterThan(initialLoopedCount);

    // Disabling ambient pauses bed without muting SFX
    ancestraAudio.setAmbientEnabled(false);
    vi.advanceTimersByTime(200);
    expect(ancestraAudio.canPlaySfx()).toBe(true);
    expect(ancestraAudio.canPlayAmbient()).toBe(false);

    // Re-enabling ambient restarts bed
    const beforeReenable = ctx.bufferSources.filter((s) => s.loop).length;
    ancestraAudio.setAmbientEnabled(true);
    expect(ctx.bufferSources.filter((s) => s.loop).length).toBeGreaterThan(beforeReenable);
  });

  test("useAmbientScene manages mount, nested screen claims, and unmount cleanup", () => {
    vi.useFakeTimers();
    setGlobalAudioContext(MockAudioContext);
    ancestraAudio.ensureContext();
    hookHarness.active = true;

    // Outer world screen mounts wakeshore
    hookHarness.effectCursor = 0;
    useAmbientScene("wakeshore");
    expect(getActiveAmbientScene()).toBe("wakeshore");

    // Nested PvP overlay mounts pvp_colosseum on top
    useAmbientScene("pvp_colosseum");
    expect(getActiveAmbientScene()).toBe("pvp_colosseum");

    // Dismissing PvP overlay restores wakeshore seamlessly
    hookHarness.effects[1].cleanup?.();
    hookHarness.effects.pop();
    expect(getActiveAmbientScene()).toBe("wakeshore");

    // Unmounting world screen stops ambient cleanly
    hookHarness.effects[0].cleanup?.();
    hookHarness.effects.pop();
    expect(getActiveAmbientScene()).toBe("none");

    // "none" is a clean no-op
    hookHarness.effectCursor = 0;
    useAmbientScene("none");
    expect(getActiveAmbientScene()).toBe("none");
  });
});

// ===========================================================================
// 6. PvE / PvP Match-Flow Cues
// ===========================================================================

describe("PvE and PvP match cues", () => {
  test("playTurnStart plays distinct heroic rising fifth (your turn) vs muted low wood pulse (opponent turn)", () => {
    setGlobalAudioContext(MockAudioContext);
    const ctx = ancestraAudio.ensureContext() as unknown as MockAudioContext;

    const beforeYours = ctx.oscillators.length;
    playTurnStart(true);
    const yoursOscs = ctx.oscillators.slice(beforeYours);
    const yoursFreqs = yoursOscs.map((o) => Math.round(o.frequency.calls[0]?.value ?? 0));
    expect(yoursFreqs).toContain(523); // C5
    expect(yoursFreqs).toContain(784); // G5

    const beforeOpponent = ctx.oscillators.length;
    playTurnStart(false);
    const oppOscs = ctx.oscillators.slice(beforeOpponent);
    expect(oppOscs).toHaveLength(2);
    expect(oppOscs[0].frequency.calls[0].value).toBe(196);
    expect(oppOscs[0].frequency.calls[1].value).toBe(166);
  });

  test("playTargetLock plays precision snap and lock confirmation chime", () => {
    setGlobalAudioContext(MockAudioContext);
    const ctx = ancestraAudio.ensureContext() as unknown as MockAudioContext;

    const before = ctx.oscillators.length;
    playTargetLock();
    const oscs = ctx.oscillators.slice(before);
    expect(oscs).toHaveLength(3);
    expect(Math.round(oscs[0].frequency.calls[0].value!)).toBe(659); // E5 snap
    expect(Math.round(oscs[1].frequency.calls[0].value!)).toBe(988); // B5 lock
    expect(Math.round(oscs[2].frequency.calls[0].value!)).toBe(1319); // E6 halo
  });

  test("playCountdownTick plays ascending woodblock ticks for 5..1s and ignores >5s or <=0s", () => {
    setGlobalAudioContext(MockAudioContext);
    const ctx = ancestraAudio.ensureContext() as unknown as MockAudioContext;

    // Out-of-window values are silent
    const beforeIgnored = ctx.oscillators.length;
    playCountdownTick(30);
    playCountdownTick(6);
    playCountdownTick(0);
    playCountdownTick(-2);
    playCountdownTick(Number.NaN);
    expect(ctx.oscillators.length).toBe(beforeIgnored);

    // 5 -> 4 -> 3 -> 2 -> 1 climbs smoothly in pitch
    const tickPitches: number[] = [];
    for (const sec of [5, 4, 3, 2, 1]) {
      const before = ctx.oscillators.length;
      playCountdownTick(sec);
      const created = ctx.oscillators.slice(before);
      expect(created).toHaveLength(2);
      tickPitches.push(created[0].frequency.calls[1].value!); // settled body pitch
    }
    expect(tickPitches).toEqual([620, 660, 740, 830, 932]);
  });

  test("playBattleOutcome plays victory fanfare, gentle minor defeat cadence, and escaped double-whoosh", () => {
    setGlobalAudioContext(MockAudioContext);
    const ctx = ancestraAudio.ensureContext() as unknown as MockAudioContext;

    const beforeVictory = ctx.oscillators.length;
    playBattleOutcome("victory");
    const victoryFreqs = ctx.oscillators.slice(beforeVictory).map((o) => Math.round(o.frequency.calls[0]?.value ?? 0));
    expect(victoryFreqs).toContain(523);
    expect(victoryFreqs).toContain(659);
    expect(victoryFreqs).toContain(784);
    expect(victoryFreqs).toContain(1047);

    const beforeDefeat = ctx.oscillators.length;
    playBattleOutcome("defeat");
    const defeatFreqs = ctx.oscillators.slice(beforeDefeat).map((o) => Math.round(o.frequency.calls[0]?.value ?? 0));
    expect(defeatFreqs).toContain(330); // E4
    expect(defeatFreqs).toContain(262); // C4
    expect(defeatFreqs).toContain(220); // A3

    const beforeEscapedOsc = ctx.oscillators.length;
    const beforeEscapedBuf = ctx.bufferSources.length;
    playBattleOutcome("escaped");
    expect(ctx.oscillators.length - beforeEscapedOsc).toBe(2); // double breezy glide
    expect(ctx.bufferSources.length - beforeEscapedBuf).toBe(2); // double bandpass air whoosh
  });

  test("playCapturePulse plays shrine ritual pulse, capture success harp, and gentle release chime", () => {
    setGlobalAudioContext(MockAudioContext);
    const ctx = ancestraAudio.ensureContext() as unknown as MockAudioContext;

    const beforePulse = ctx.oscillators.length;
    playCapturePulse();
    const pulseFreqs = ctx.oscillators.slice(beforePulse).map((o) => Math.round(o.frequency.calls[0]?.value ?? 0));
    expect(pulseFreqs).toContain(587); // D5
    expect(pulseFreqs).toContain(880); // A5
    expect(pulseFreqs).toContain(740); // F#5

    const beforeSuccess = ctx.oscillators.length;
    playCapturePulse(true);
    const successFreqs = ctx.oscillators.slice(beforeSuccess).map((o) => Math.round(o.frequency.calls[0]?.value ?? 0));
    expect(successFreqs).toContain(1047); // C6
    expect(successFreqs).toContain(1319); // E6

    const beforeFailOsc = ctx.oscillators.length;
    const beforeFailBuf = ctx.bufferSources.length;
    playCapturePulse(false);
    expect(ctx.oscillators.length - beforeFailOsc).toBeGreaterThanOrEqual(5);
    expect(ctx.bufferSources.length - beforeFailBuf).toBe(1); // airy release sigh
  });
});

// ===========================================================================
// 7. SoundToggleButton Interaction, Accessibility, Zero Em Dashes & CSS Polish
// ===========================================================================

describe("SoundToggleButton UI, aria-pressed, welcome chime, and Daylight Shrine CSS", () => {
  test("toggles mute state, updates aria-pressed and labels, plays welcome chime only on unmute, and has zero em dashes", () => {
    setGlobalAudioContext(MockAudioContext);
    const bus = createAudioBus({ storageKey: "test_toggle_btn", autoBindUnlock: false });
    const onToggle = vi.fn();
    let notifications = 0;

    hookHarness.active = true;
    hookHarness.onStoreNotify = () => {
      notifications += 1;
    };

    // Initial state: Sound On (aria-pressed="true")
    let el = SoundToggleButton({ bus, onToggle }) as ReactElement<{
      className: string;
      "aria-pressed": boolean;
      "aria-label": string;
      title: string;
      onClick: () => void;
    }>;
    expect(el.props["aria-pressed"]).toBe(true);
    expect(el.props.className).toContain("anc-sound-toggle--on");
    expect(el.props["aria-label"]).not.toContain("\u2014");
    expect(el.props.title).not.toContain("\u2014");

    // Click #1 -> Muted (does NOT play welcome chime)
    el.props.onClick();
    expect(bus.getState().muted).toBe(true);
    expect(onToggle).toHaveBeenLastCalledWith(true);
    expect(notifications).toBeGreaterThanOrEqual(1);
    expect(MockAudioContext.instances).toHaveLength(0);

    // Re-render in muted state (both harness and real SSR HTML)
    el = SoundToggleButton({ bus, onToggle }) as typeof el;
    expect(el.props["aria-pressed"]).toBe(false);
    expect(el.props.className).toContain("anc-sound-toggle--muted");

    hookHarness.active = false;
    const mutedHtml = html(<SoundToggleButton bus={bus} />);
    expect(mutedHtml).toContain('aria-pressed="false"');
    expect(mutedHtml).toContain("Muted");
    expect(mutedHtml).not.toContain("\u2014");

    // Click #2 -> Sound On (plays welcome chime E5 -> B5!)
    hookHarness.active = true;
    el = SoundToggleButton({ bus, onToggle }) as typeof el;
    el.props.onClick();
    expect(bus.getState().muted).toBe(false);
    expect(onToggle).toHaveBeenLastCalledWith(false);

    const ctx = MockAudioContext.instances[0];
    expect(ctx).toBeDefined();
    expect(ctx.oscillators.length).toBe(4); // 2 notes (E5, B5) x (triangle body + octave sparkle)
    expect(Math.round(ctx.oscillators[0].frequency.calls[0].value!)).toBe(659);
    expect(Math.round(ctx.oscillators[2].frequency.calls[0].value!)).toBe(988);

    // Trigger chime onended cleanup
    for (const osc of ctx.oscillators) osc.triggerEnded();
    expect(ctx.oscillators.every((osc) => osc.disconnected)).toBe(true);

    hookHarness.active = false;
    const onHtml = html(<SoundToggleButton bus={bus} compact />);
    expect(onHtml).toContain('aria-pressed="true"');
    expect(onHtml).toContain("anc-sound-toggle--compact");
    expect(onHtml).toContain("Sound On");
    expect(onHtml).not.toContain("\u2014");
  });

  test("useAudioState returns live state snapshots cleanly", () => {
    const bus = createAudioBus({ storageKey: "test_use_audio_state", autoBindUnlock: false });
    hookHarness.active = true;
    const snap1 = useAudioState(bus);
    expect(snap1.muted).toBe(false);
    bus.setMuted(true);
    const snap2 = useAudioState(bus);
    expect(snap2.muted).toBe(true);
  });

  test("kitCss includes Daylight Shrine .anc-sound-toggle polish, mobile StatusBar compaction, and reduced motion", () => {
    expect(kitCss).toContain(".anc-sound-toggle");
    expect(kitCss).toContain(".anc-sound-toggle--on");
    expect(kitCss).toContain(".anc-sound-toggle--muted");
    expect(kitCss).toContain(".anc-sound-toggle--compact");
    expect(kitCss).toContain(".anc-status__sound");
    expect(kitCss).toContain(".anc-status__sound .anc-sound-toggle__label");
    expect(kitCss).toMatch(/prefers-reduced-motion: reduce[\s\S]*\.anc-sound-toggle/);
  });
});
