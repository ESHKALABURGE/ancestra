import { useConvexAuth, useMutation, useQuery } from "convex/react";
import { getFunctionName, type FunctionReference, type FunctionReturnType } from "convex/server";
import { isValidElement, type ComponentProps, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeAll, beforeEach, describe, expect, test, vi } from "vitest";
import type { api } from "../../../../../convex/_generated/api";
import { FIGHT_OPENING_MS } from "../../../../../packages/game-rules/src/battle/opening.ts";
import { BattleScreen, type FightView } from "../../screens/BattleScreen";
import { FIGHT_PACE } from "../../screens/fightPlayback";
import { Arena, Hand, type ArenaProps } from "../../screens/FightStage";
import { CaptureStep } from "../../screens/CaptureStep";
import { ChallengeCall } from "../../screens/ChallengeCall";
import { LookSwitch } from "../../screens/LookSwitch";
import type { CaptureView } from "../../screens/captureWords";
import { Game, loadEveryPage } from "../../screens/Game";
import { PvpMatch } from "../../screens/PvpMatch";
import {
  LASH,
  MATCH_NOT_STARTED,
  NOW,
  PLAIN,
  SECOND,
  WAVE,
  asMove,
  challenges,
  draftGoing,
  matchGoing,
  matchOnTheirTurn,
  matchOver,
  offer,
} from "../../screens/pvpTestKit";
import { WorldScreen } from "../../screens/WorldScreen";
import { TOO_SOON } from "../../screens/useSettled";
import {
  SkillCard,
  SoundToggleButton,
  ancestraAudio,
  attachAudioGestureUnlock,
  createAudioBus,
  createDefaultSkillCardAudioHooks,
  getActiveAmbientScene,
  getSkillCardAudioHooks,
  registerSkillCardAudioHooks,
  resetCardFoleyDebounce,
  resolveBattleOutcomeAudio,
  resolvePvpOutcomeAudio,
  resolveWorldAmbientScene,
  stopAmbientScene,
  useGlobalAudioWiring,
} from "../index";

// ---------------------------------------------------------------------------
// Switchable deterministic React hook harness (leaves real React 19 SSR intact)
// ---------------------------------------------------------------------------

interface EffectRecord {
  deps?: readonly unknown[];
  cleanup?: (() => void) | void;
}

const hookRuntime = vi.hoisted(() => ({
  active: false,
  cursor: 0,
  slots: [] as unknown[],
  pendingEffects: [] as Array<{ idx: number; deps?: readonly unknown[]; effect: () => (() => void) | void }>,
  effects: new Map<number, EffectRecord>(),
  unsubscribes: [] as Array<() => void>,
}));

function depsChanged(prev: readonly unknown[] | undefined, next: readonly unknown[] | undefined): boolean {
  if (!prev || !next) return true;
  if (prev.length !== next.length) return true;
  for (let i = 0; i < prev.length; i += 1) {
    if (!Object.is(prev[i], next[i])) return true;
  }
  return false;
}

vi.mock("react", async (importOriginal) => {
  const actual = await importOriginal<typeof import("react")>();
  const registerEffect = (effect: () => (() => void) | void, deps?: readonly unknown[]) => {
    const idx = hookRuntime.cursor++;
    hookRuntime.pendingEffects.push({ idx, deps, effect });
  };
  return {
    ...actual,
    useState<T>(initial: T | (() => T)) {
      if (!hookRuntime.active) return actual.useState(initial);
      const idx = hookRuntime.cursor++;
      if (!(idx in hookRuntime.slots)) {
        hookRuntime.slots[idx] = typeof initial === "function" ? (initial as () => T)() : initial;
      }
      const setState = (next: T | ((prev: T) => T)) => {
        const prev = hookRuntime.slots[idx] as T;
        hookRuntime.slots[idx] = typeof next === "function" ? (next as (p: T) => T)(prev) : next;
      };
      return [hookRuntime.slots[idx] as T, setState] as const;
    },
    useRef<T>(initial: T) {
      if (!hookRuntime.active) return actual.useRef(initial);
      const idx = hookRuntime.cursor++;
      if (!(idx in hookRuntime.slots)) {
        hookRuntime.slots[idx] = { current: initial };
      }
      return hookRuntime.slots[idx] as { current: T };
    },
    useCallback<T extends (...args: never[]) => unknown>(fn: T, deps: readonly unknown[]) {
      if (!hookRuntime.active) return actual.useCallback(fn, deps);
      const idx = hookRuntime.cursor++;
      const prev = hookRuntime.slots[idx] as { fn: T; deps: readonly unknown[] } | undefined;
      if (!prev || depsChanged(prev.deps, deps)) {
        hookRuntime.slots[idx] = { fn, deps };
      }
      return (hookRuntime.slots[idx] as { fn: T }).fn;
    },
    useMemo<T>(factory: () => T, deps: readonly unknown[]) {
      if (!hookRuntime.active) return actual.useMemo(factory, deps);
      const idx = hookRuntime.cursor++;
      const prev = hookRuntime.slots[idx] as { value: T; deps: readonly unknown[] } | undefined;
      if (!prev || depsChanged(prev.deps, deps)) {
        hookRuntime.slots[idx] = { value: factory(), deps };
      }
      return (hookRuntime.slots[idx] as { value: T }).value;
    },
    useEffect(effect: () => (() => void) | void, deps?: readonly unknown[]) {
      if (!hookRuntime.active) return actual.useEffect(effect, deps);
      registerEffect(effect, deps);
    },
    useLayoutEffect(effect: () => (() => void) | void, deps?: readonly unknown[]) {
      if (!hookRuntime.active) return actual.useLayoutEffect(effect, deps);
      registerEffect(effect, deps);
    },
    useSyncExternalStore<T>(
      subscribe: (onStoreChange: () => void) => () => void,
      getSnapshot: () => T,
      getServerSnapshot?: () => T,
    ): T {
      if (!hookRuntime.active) return actual.useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
      const idx = hookRuntime.cursor++;
      if (!(idx in hookRuntime.slots)) {
        const unsub = subscribe(() => {});
        hookRuntime.unsubscribes.push(unsub);
        hookRuntime.slots[idx] = true;
      }
      return getSnapshot();
    },
  };
});

vi.mock("convex/react", () => ({
  useConvexAuth: vi.fn(),
  useQuery: vi.fn(),
  useMutation: vi.fn(),
}));

vi.mock("@convex-dev/auth/react", () => ({
  useAuthActions: () => ({ signOut: vi.fn() }),
}));

vi.mock("@convex-dev/auth/methods/username-password/react", () => ({
  useSignInWithUsernamePassword: () => ({ signIn: vi.fn(), pending: false }),
  useSignUpWithUsernamePassword: () => ({ signUp: vi.fn(), pending: false }),
}));

function flushPendingEffects(): void {
  const queued = hookRuntime.pendingEffects.splice(0);
  for (const item of queued) {
    const prev = hookRuntime.effects.get(item.idx);
    if (!prev || depsChanged(prev.deps, item.deps)) {
      prev?.cleanup?.();
      const cleanup = item.effect();
      hookRuntime.effects.set(item.idx, { deps: item.deps, cleanup });
    }
  }
}

function resetHookRuntime(): void {
  for (const record of hookRuntime.effects.values()) {
    record.cleanup?.();
  }
  hookRuntime.effects.clear();
  for (const unsub of hookRuntime.unsubscribes.splice(0)) {
    unsub();
  }
  hookRuntime.pendingEffects.splice(0);
  hookRuntime.slots = [];
  hookRuntime.cursor = 0;
  hookRuntime.active = false;
}

function mountComponent<P>(renderFn: (props: P) => unknown, initialProps: P) {
  resetHookRuntime();
  hookRuntime.active = true;
  let currentProps = initialProps;

  const render = (nextProps?: P) => {
    if (nextProps !== undefined) currentProps = nextProps;
    hookRuntime.cursor = 0;
    const tree = renderFn(currentProps);
    flushPendingEffects();
    return tree;
  };

  const unmount = () => {
    resetHookRuntime();
  };

  return { render, unmount };
}

function collectElements(node: unknown, out: ReactElement[] = []): ReactElement[] {
  if (Array.isArray(node)) {
    for (const child of node) collectElements(child, out);
  } else if (isValidElement(node)) {
    out.push(node);
    const props = node.props as { children?: unknown };
    collectElements(props.children, out);
  }
  return out;
}

function findElement(tree: unknown, predicate: (el: ReactElement) => boolean): ReactElement | undefined {
  return collectElements(tree).find(predicate);
}

// ---------------------------------------------------------------------------
// Mock Web AudioContext & Fake Window Target
// ---------------------------------------------------------------------------

class MockAudioParam {
  value: number;
  calls: Array<{ op: string; value?: number; time: number }> = [];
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
  setTargetAtTime(value: number, time: number): this {
    this.value = value;
    this.calls.push({ op: "target", value, time });
    return this;
  }
  cancelScheduledValues(time: number): this {
    this.calls.push({ op: "cancel", time });
    return this;
  }
}

class MockNode {
  disconnected = false;
  connect(dest: unknown): unknown {
    return dest;
  }
  disconnect(): void {
    this.disconnected = true;
  }
}

class MockGainNode extends MockNode {
  readonly gain = new MockAudioParam(1);
}

class MockBiquadFilterNode extends MockNode {
  type: BiquadFilterType = "lowpass";
  readonly frequency = new MockAudioParam(350);
  readonly Q = new MockAudioParam(1);
}

class MockCompressorNode extends MockNode {
  readonly threshold = new MockAudioParam(-24);
  readonly knee = new MockAudioParam(30);
  readonly ratio = new MockAudioParam(12);
  readonly attack = new MockAudioParam(0.003);
  readonly release = new MockAudioParam(0.25);
}

class MockOscillatorNode extends MockNode {
  type: OscillatorType = "sine";
  readonly frequency = new MockAudioParam(440);
  readonly detune = new MockAudioParam(0);
  startedAt: number | null = null;
  stoppedAt: number | null = null;
  onended: (() => void) | null = null;
  start(when = 0): void {
    this.startedAt = when;
  }
  stop(when = 0): void {
    this.stoppedAt = when;
  }
}

class MockBuffer {
  readonly duration: number;
  private readonly data: Float32Array;
  constructor(length: number, sampleRate: number) {
    this.duration = length / sampleRate;
    this.data = new Float32Array(length);
  }
  getChannelData(): Float32Array {
    return this.data;
  }
}

class MockBufferSourceNode extends MockNode {
  buffer: MockBuffer | null = null;
  readonly playbackRate = new MockAudioParam(1);
  loop = false;
  startedAt: number | null = null;
  stoppedAt: number | null = null;
  onended: (() => void) | null = null;
  start(when = 0): void {
    this.startedAt = when;
  }
  stop(when = 0): void {
    this.stoppedAt = when;
  }
}

class MockAudioContext {
  static instances: MockAudioContext[] = [];
  static initialState: AudioContextState = "running";

  state: AudioContextState;
  currentTime = 1;
  sampleRate = 44100;
  readonly destination = new MockNode();
  readonly oscillators: MockOscillatorNode[] = [];
  readonly bufferSources: MockBufferSourceNode[] = [];
  readonly gains: MockGainNode[] = [];
  private readonly listeners = new Map<string, Set<() => void>>();

  constructor() {
    this.state = MockAudioContext.initialState;
    MockAudioContext.instances.push(this);
  }

  createGain(): MockGainNode {
    const g = new MockGainNode();
    this.gains.push(g);
    return g;
  }
  createBiquadFilter(): MockBiquadFilterNode {
    return new MockBiquadFilterNode();
  }
  createDynamicsCompressor(): MockCompressorNode {
    return new MockCompressorNode();
  }
  createOscillator(): MockOscillatorNode {
    const osc = new MockOscillatorNode();
    this.oscillators.push(osc);
    return osc;
  }
  createBuffer(_channels: number, length: number, sampleRate: number): MockBuffer {
    return new MockBuffer(length, sampleRate);
  }
  createBufferSource(): MockBufferSourceNode {
    const src = new MockBufferSourceNode();
    this.bufferSources.push(src);
    return src;
  }
  addEventListener(type: string, listener: () => void): void {
    let set = this.listeners.get(type);
    if (!set) {
      set = new Set();
      this.listeners.set(type, set);
    }
    set.add(listener);
  }
  resume(): Promise<void> {
    this.state = "running";
    for (const fn of this.listeners.get("statechange") ?? []) fn();
    return Promise.resolve();
  }
  close(): Promise<void> {
    this.state = "closed";
    return Promise.resolve();
  }
}

function createFakeWindow() {
  const listeners = new Map<string, Set<(...args: unknown[]) => void>>();
  return {
    history: { state: null, pushState() {}, replaceState() {} },
    addEventListener(type: string, listener: (...args: unknown[]) => void) {
      let set = listeners.get(type);
      if (!set) {
        set = new Set();
        listeners.set(type, set);
      }
      set.add(listener);
    },
    removeEventListener(type: string, listener: (...args: unknown[]) => void) {
      listeners.get(type)?.delete(listener);
    },
    dispatch(type: string, event: unknown = {}) {
      for (const listener of [...(listeners.get(type) ?? [])]) {
        listener(event);
      }
    },
    count(type: string): number {
      return listeners.get(type)?.size ?? 0;
    },
  };
}

function createFakeDocument() {
  const listeners = new Map<string, Set<(...args: unknown[]) => void>>();
  return {
    visibilityState: "visible",
    head: { appendChild: vi.fn(), querySelector: vi.fn(() => null) },
    getElementById: vi.fn(() => null),
    createElement: vi.fn(() => ({ id: "", textContent: "", setAttribute: vi.fn() })),
    addEventListener(type: string, listener: (...args: unknown[]) => void) {
      let set = listeners.get(type);
      if (!set) {
        set = new Set();
        listeners.set(type, set);
      }
      set.add(listener);
    },
    removeEventListener(type: string, listener: (...args: unknown[]) => void) {
      listeners.get(type)?.delete(listener);
    },
  };
}

function mountWorldScreen() {
  return mountComponent(() => {
    const outer = WorldScreen();
    if (isValidElement(outer) && typeof outer.type === "function") {
      return (outer.type as (props: unknown) => unknown)(outer.props);
    }
    return outer;
  }, undefined);
}

// ---------------------------------------------------------------------------
// Global environment management & sample fixtures
// ---------------------------------------------------------------------------

const originalWindow = (globalThis as { window?: unknown }).window;
const originalDocument = (globalThis as { document?: unknown }).document;
const originalAudioContext = (globalThis as { AudioContext?: unknown }).AudioContext;
const originalWebkitAudioContext = (globalThis as { webkitAudioContext?: unknown }).webkitAudioContext;

function setAudioContext(ctor: typeof MockAudioContext | undefined): void {
  const scope = globalThis as unknown as {
    AudioContext?: unknown;
    webkitAudioContext?: unknown;
    window?: Record<string, unknown>;
  };
  if (ctor) {
    scope.AudioContext = ctor;
    if (scope.window) scope.window.AudioContext = ctor;
  } else {
    delete scope.AudioContext;
    delete scope.webkitAudioContext;
    if (scope.window) {
      delete scope.window.AudioContext;
      delete scope.window.webkitAudioContext;
    }
  }
}

type Here = NonNullable<FunctionReturnType<typeof api.walk.here>>;
type Battle = Exclude<FightView, { status: "notStarted" }>;

function makeHere(regionLabel: string, regionCell: { x: number; y: number }, blockedNorth = false): Here {
  const rows = Array.from({ length: 15 }, (_, y) =>
    Array.from({ length: 15 }, (_, x) => (blockedNorth && x === 7 && y === 6 ? "#" : ".")).join(""),
  );
  return {
    position: { region: regionCell, map: { x: 1, y: 1 }, tile: { x: 7, y: 7 } },
    fight: null,
    contest: null,
    canMove: true,
    needsTeam: null,
    stepEnergy: 1,
    regionLabel,
    entrance: { x: 7, y: 14 },
    sideEntrances: [],
    boss: null,
    bossOffer: null,
    tiles: rows,
  };
}

const SAMPLE_ME: NonNullable<FunctionReturnType<typeof api.players.me>> = {
  displayName: "Jasper",
  day: "2026-12-28",
  energy: 120,
  energyEndsToday: 0,
  resetsAt: Date.parse("2026-12-28T19:00:00Z"),
  totalLevel: 14,
};

const ENCOUNTER_ID = "enc-audio-1" as FightView["encounterId"];

const SAMPLE_BATTLE_NOT_STARTED: FightView = {
  status: "notStarted",
  encounterId: ENCOUNTER_ID,
  kind: "wild",
  canStart: true,
  runAway: { offered: true, energy: 2 },
};

function makeBattleGoing(overrides: Partial<Battle> = {}): Battle {
  return {
    status: "going",
    encounterId: ENCOUNTER_ID,
    kind: "wild",
    creatures: [
      {
        id: "p1",
        side: "player",
        classId: "emberoth",
        className: "Emberoth",
        health: 100,
        fullHealth: 100,
        mana: 5,
        fullMana: 10,
        defeated: false,
        effects: [],
        skills: [
          {
            skillId: "ember-claws",
            name: "Ember Claws",
            part: "arms",
            ex: true,
            target: "oneEnemy",
            effects: [{ effect: "strike", strength: 30 }],
            cost: 2,
          },
        ],
      },
      {
        id: "w1",
        side: "wild",
        classId: "thalune",
        className: "Thalune",
        health: 90,
        fullHealth: 100,
        mana: 5,
        fullMana: 10,
        defeated: false,
        effects: [],
        skills: [{ hidden: true, key: "hidden:w1:crown", part: "crown" }],
      },
    ],
    turn: {
      creatureId: "p1",
      rest: { gives: 2 },
      moves: [
        {
          skillId: "ember-claws",
          name: "Ember Claws",
          part: "arms",
          cost: 2,
          ex: true,
          target: "oneEnemy",
          effects: [{ effect: "strike", strength: 30 }],
          targets: ["w1"],
        },
        {
          skillId: "plain-attack",
          name: "Plain attack",
          part: null,
          cost: 0,
          ex: false,
          target: "oneEnemy",
          effects: [{ effect: "strike", strength: 20 }],
          targets: ["w1"],
        },
      ],
    },
    upcomingTurns: ["p1", "w1"],
    upcomingRounds: [1, 1],
    round: 1,
    suddenDeath: { startsAfterRound: 10, share: 0 },
    tieBreakOrder: ["p1", "w1"],
    eventsFrom: 0,
    events: [],
    eventCount: 0,
    result: null,
    endedBy: null,
    exAwards: [],
    runAway: { offered: true, energy: 2 },
    ...overrides,
  };
}

function makeCaptureView(caught?: boolean): CaptureView {
  return {
    encounterId: ENCOUNTER_ID,
    leftBehind: false,
    leftByYou: false,
    boostPrices: [15, 30, 55],
    creatures: [
      {
        id: "w1",
        classId: "thalune",
        className: "Thalune",
        attempt:
          caught === undefined
            ? null
            : {
                boosts: 0,
                energySpent: 0,
                caught,
                creatureId: caught ? ("c-new" as NonNullable<CaptureView["creatures"][number]["attempt"]>["creatureId"]) : null,
              },
        choices:
          caught === undefined
            ? [{ boosts: 0, hint: "Fair", energy: 15, canPay: true }]
            : null,
        price: caught === undefined ? { energy: 15, newSkills: 3, unknownSkills: 2, rareSkills: 0 } : null,
      },
    ],
  };
}

let mockDraft: FunctionReturnType<typeof api.draft.mine> = null;
let mockChallenges: FunctionReturnType<typeof api.challenges.mine> = null;
let mockWalkHere: Here | undefined;
let mockCaptureView: CaptureView | null | undefined;
let mockMoveFn: ReturnType<typeof vi.fn>;
let mockMutationFn: ReturnType<typeof vi.fn>;

// Each page of the game is fetched when it is needed. Here they are all there from the start.
beforeAll(loadEveryPage);

beforeEach(() => {
  mockChallenges = null;
  mockDraft = null;
  resetHookRuntime();
  stopAmbientScene();
  registerSkillCardAudioHooks(null);
  resetCardFoleyDebounce();
  MockAudioContext.instances = [];
  MockAudioContext.initialState = "running";
  ancestraAudio.setMuted(false);
  ancestraAudio.setAmbientEnabled(true);

  mockWalkHere = makeHere("Wakeshore", { x: 1, y: 1 });
  mockCaptureView = makeCaptureView();
  mockMoveFn = vi.fn().mockResolvedValue(undefined);
  // The answer to a try to catch a creature. Nothing else here reads one.
  mockMutationFn = vi.fn().mockResolvedValue({ caught: true });

  vi.mocked(useConvexAuth).mockReturnValue({
    isLoading: false,
    isAuthenticated: true,
    isRefreshing: false,
  });

  vi.mocked(useQuery).mockImplementation(((question: FunctionReference<"query">, args?: unknown) => {
    if (args === "skip") return undefined;
    const name = getFunctionName(question);
    if (name === "players:me") return SAMPLE_ME;
    if (name === "walk:here") return mockWalkHere;
    if (name === "battles:view") return null;
    if (name === "capture:waiting") return null;
    if (name === "capture:view") return mockCaptureView;
    if (name === "challenges:mine") return mockChallenges;
    if (name === "draft:mine") return mockDraft;
    if (name === "matches:view") return null;
    if (name === "fights:endedWithoutYou") return [];
    if (name === "tasks:list") return undefined;
    return undefined;
  }) as typeof useQuery);

  const mutationStub = Object.assign(mockMutationFn, {
    withOptimisticUpdate: () => mockMoveFn,
  });
  vi.mocked(useMutation).mockReturnValue(mutationStub as unknown as ReturnType<typeof useMutation>);
});

afterEach(() => {
  vi.useRealTimers();
  resetHookRuntime();
  stopAmbientScene();
  for (const instance of MockAudioContext.instances) {
    void instance.close();
  }
  MockAudioContext.instances = [];
  registerSkillCardAudioHooks(null);
  ancestraAudio.setMuted(false);
  ancestraAudio.setAmbientEnabled(true);
  setAudioContext(undefined);

  if (originalWindow === undefined) {
    delete (globalThis as { window?: unknown }).window;
  } else {
    (globalThis as { window?: unknown }).window = originalWindow;
  }
  if (originalDocument === undefined) {
    delete (globalThis as { document?: unknown }).document;
  } else {
    (globalThis as { document?: unknown }).document = originalDocument;
  }
  if (originalAudioContext !== undefined) {
    (globalThis as { AudioContext?: unknown }).AudioContext = originalAudioContext;
  }
  if (originalWebkitAudioContext !== undefined) {
    (globalThis as { webkitAudioContext?: unknown }).webkitAudioContext = originalWebkitAudioContext;
  }
});

// ===========================================================================
// 1. SSR & jsdom Safety (Zero AudioContext / Zero Window)
// ===========================================================================

describe("SSR and jsdom safety with AudioContext absent (#527)", () => {
  test("all audio-wired screens render cleanly via SSR with zero AudioContext and single SoundToggleButton", () => {
    setAudioContext(undefined);
    delete (globalThis as { window?: unknown }).window;

    // Signed-out Game renders SignInScreen with exactly ONE SoundToggleButton
    vi.mocked(useConvexAuth).mockReturnValue({ isLoading: false, isAuthenticated: false, isRefreshing: false });
    const signInHtml = renderToStaticMarkup(<Game />);
    expect(signInHtml.match(/anc-sound-toggle(?=["\s])/g)).toHaveLength(1);
    expect(signInHtml).not.toContain("\u2014");

    // Signed-in Game renders AppShell/StatusBar with exactly ONE SoundToggleButton (no duplicate!)
    vi.mocked(useConvexAuth).mockReturnValue({ isLoading: false, isAuthenticated: true, isRefreshing: false });
    const signedInHtml = renderToStaticMarkup(<Game />);
    expect(signedInHtml.match(/anc-sound-toggle(?=["\s])/g)).toHaveLength(1);

    // WorldScreen, BattleScreen (all states), CaptureStep, and PvpMatch (all states) render with zero errors
    expect(() => renderToStaticMarkup(<WorldScreen />)).not.toThrow();
    expect(() => renderToStaticMarkup(<BattleScreen view={SAMPLE_BATTLE_NOT_STARTED} onLeave={() => {}} />)).not.toThrow();
    expect(() => renderToStaticMarkup(<BattleScreen view={makeBattleGoing()} onLeave={() => {}} />)).not.toThrow();
    expect(() =>
      renderToStaticMarkup(
        <BattleScreen view={makeBattleGoing({ status: "over", turn: null, result: "win" })} onLeave={() => {}} />,
      ),
    ).not.toThrow();
    expect(() => renderToStaticMarkup(<PvpMatch view={MATCH_NOT_STARTED} now={NOW} />)).not.toThrow();
    expect(() => renderToStaticMarkup(<PvpMatch view={matchGoing()} now={NOW} />)).not.toThrow();
    expect(() => renderToStaticMarkup(<PvpMatch view={matchOver({ youWon: true })} now={NOW} />)).not.toThrow();
  });

  test("mounting, interacting, and unmounting screens in a jsdom-like window without AudioContext never throws", () => {
    const fakeWin = createFakeWindow();
    (globalThis as { window?: unknown }).window = fakeWin;
    (globalThis as { document?: unknown }).document = createFakeDocument();
    setAudioContext(undefined);

    // Global Game mount + gesture + unmount without AudioContext
    const game = mountComponent(() => Game(), undefined);
    expect(() => game.render()).not.toThrow();
    expect(getSkillCardAudioHooks()).not.toBeNull();
    expect(() => fakeWin.dispatch("pointerdown")).not.toThrow();
    expect(() => game.unmount()).not.toThrow();
    expect(getSkillCardAudioHooks()).toBeNull();

    // WorldScreen mount + move + unmount without AudioContext
    const world = mountWorldScreen();
    expect(() => world.render()).not.toThrow();
    expect(() => fakeWin.dispatch("keydown", { key: "ArrowUp", preventDefault: vi.fn() })).not.toThrow();
    expect(() => world.unmount()).not.toThrow();
    expect(getActiveAmbientScene()).toBe("none");

    // BattleScreen & PvpMatch mount + outcome + unmount without AudioContext
    const battle = mountComponent(
      (view: FightView) => BattleScreen({ view, onLeave: () => {} }),
      makeBattleGoing(),
    );
    expect(() => battle.render()).not.toThrow();
    expect(() => battle.render(makeBattleGoing({ status: "over", turn: null, result: "loss" }))).not.toThrow();
    expect(() => battle.unmount()).not.toThrow();

    const pvp = mountComponent(
      (props: { view: Parameters<typeof PvpMatch>[0]["view"]; now: number }) => PvpMatch(props),
      { view: matchGoing(), now: NOW + 9 * SECOND },
    );
    expect(() => pvp.render()).not.toThrow();
    expect(() => pvp.render({ view: matchOver({ youWon: false }), now: NOW + 15 * SECOND })).not.toThrow();
    expect(() => pvp.unmount()).not.toThrow();
  });
});

// ===========================================================================
// 2. Global SkillCard Hook Registration, First-Gesture Unlock & Unmount Cleanup
// ===========================================================================

describe("global SkillCard audio hook registration and gesture unlock (#527)", () => {
  test("Game mounts registerSkillCardAudioHooks once, plays hover/press/disabled foley, and cleans up on unmount", () => {
    const fakeWin = createFakeWindow();
    (globalThis as { window?: unknown }).window = fakeWin;
    (globalThis as { document?: unknown }).document = createFakeDocument();
    setAudioContext(MockAudioContext);
    const ctx = ancestraAudio.ensureContext() as unknown as MockAudioContext;

    expect(getSkillCardAudioHooks()).toBeNull();
    const game = mountComponent(() => Game(), undefined);
    game.render();

    const registered = getSkillCardAudioHooks();
    expect(registered).not.toBeNull();

    // Hover enabled card -> plays pentatonic hover ping
    const beforeHover = ctx.oscillators.length;
    registered?.onHover?.({ index: 2, rootClassId: "emberoth", ex: true, disabled: false });
    expect(ctx.oscillators.length).toBeGreaterThan(beforeHover);

    // Hover disabled card -> suppressed (disabled cards do not lift or chime on hover)
    resetCardFoleyDebounce();
    const beforeDisabledHover = ctx.oscillators.length;
    registered?.onHover?.({ index: 1, rootClassId: "emberoth", ex: false, disabled: true });
    expect(ctx.oscillators.length).toBe(beforeDisabledHover);

    // Press enabled card -> plays wood clack + elemental signature + EX sparkle
    const beforePress = ctx.oscillators.length;
    registered?.onPress?.({ index: 0, rootClassId: "thalune", ex: true, disabled: false });
    expect(ctx.oscillators.length).toBeGreaterThan(beforePress + 4);

    // Press disabled card -> plays muted double cedar knock
    const beforeDisabledPress = ctx.oscillators.length;
    registered?.onDisabledPress?.({ index: 0, rootClassId: "thalune", ex: false, disabled: true });
    expect(ctx.oscillators.length).toBeGreaterThan(beforeDisabledPress);

    // Also verify live SkillCard integrates with the registered global hooks end-to-end
    resetCardFoleyDebounce();
    const cardEl = SkillCard({
      skillId: "ember-claws",
      name: "Ember Claws",
      rootClassId: "emberoth",
      ex: true,
      hoverIndex: 1,
      interactive: true,
      onClick: vi.fn(),
    }) as ReactElement<{
      onPointerEnter?: (e: { currentTarget: unknown }) => void;
      onClick?: (e: { currentTarget: unknown }) => void;
    }>;
    const beforeCardClick = ctx.oscillators.length;
    cardEl.props.onClick?.({ currentTarget: {} });
    expect(ctx.oscillators.length).toBeGreaterThan(beforeCardClick);

    // Unmount Game cleanly unregisters global SkillCard hooks
    game.unmount();
    expect(getSkillCardAudioHooks()).toBeNull();
  });

  test("attachAudioGestureUnlock unlocks on pointerdown or keydown, respects muted state, and cleans up", () => {
    const fakeWin = createFakeWindow();
    (globalThis as { window?: unknown }).window = fakeWin;
    setAudioContext(MockAudioContext);

    // 1. Unlocks on first pointerdown and detaches both listeners
    const bus1 = createAudioBus({ storageKey: "test_unlock_ptr", autoBindUnlock: false });
    const detach1 = attachAudioGestureUnlock(bus1);
    expect(fakeWin.count("pointerdown")).toBe(1);
    expect(fakeWin.count("keydown")).toBe(1);

    fakeWin.dispatch("pointerdown");
    expect(bus1.getState().unlocked).toBe(true);
    expect(fakeWin.count("pointerdown")).toBe(0);
    expect(fakeWin.count("keydown")).toBe(0);
    detach1(); // Idempotent cleanup

    // 2. Unlocks on first keydown when started muted, staying dormant until unmuted
    const bus2 = createAudioBus({ storageKey: "test_unlock_key", autoBindUnlock: false });
    bus2.setMuted(true);
    const instancesBeforeMuted = MockAudioContext.instances.length;
    const detach2 = attachAudioGestureUnlock(bus2);

    fakeWin.dispatch("keydown");
    expect(MockAudioContext.instances.length).toBe(instancesBeforeMuted);
    expect(bus2.getState().unlocked).toBe(false);
    expect(fakeWin.count("keydown")).toBe(1);

    // Unmuting unlocks the bus -> bus subscription automatically detaches gesture listeners
    bus2.setMuted(false);
    expect(bus2.getState().unlocked).toBe(true);
    expect(fakeWin.count("pointerdown")).toBe(0);
    expect(fakeWin.count("keydown")).toBe(0);
    detach2();

    // 3. Explicit cleanup removes listeners on unmount before any gesture occurs
    const bus3 = createAudioBus({ storageKey: "test_unlock_unmount", autoBindUnlock: false });
    const hookMount = mountComponent(() => useGlobalAudioWiring(bus3), undefined);
    hookMount.render();
    expect(fakeWin.count("pointerdown")).toBe(1);
    expect(fakeWin.count("keydown")).toBe(1);
    expect(getSkillCardAudioHooks()).not.toBeNull();

    hookMount.unmount();
    expect(fakeWin.count("pointerdown")).toBe(0);
    expect(fakeWin.count("keydown")).toBe(0);
    expect(getSkillCardAudioHooks()).toBeNull();
  });

  test("mute toggle via SoundToggleButton silences wired screen SFX and ambient beds, then resumes on unmute", () => {
    vi.useFakeTimers();
    const fakeWin = createFakeWindow();
    (globalThis as { window?: unknown }).window = fakeWin;
    (globalThis as { document?: unknown }).document = createFakeDocument();
    setAudioContext(MockAudioContext);
    const ctx = ancestraAudio.ensureContext() as unknown as MockAudioContext;

    const world = mountWorldScreen();
    world.render();
    expect(getActiveAmbientScene()).toBe("wakeshore");
    expect(ctx.bufferSources.some((s) => s.loop)).toBe(true);

    // Render SoundToggleButton wired to ancestraAudio and click to mute
    const toggleBtn = SoundToggleButton({ bus: ancestraAudio }) as ReactElement<{
      "aria-pressed": boolean;
      onClick: () => void;
    }>;
    expect(toggleBtn.props["aria-pressed"]).toBe(true);

    toggleBtn.props.onClick();
    expect(ancestraAudio.getState().muted).toBe(true);
    vi.advanceTimersByTime(150);

    // While muted, card hooks and footsteps synthesize zero new voices
    const hooks = createDefaultSkillCardAudioHooks();
    const oscBeforeMuted = ctx.oscillators.length;
    hooks.onPress?.({ index: 0, rootClassId: "emberoth", ex: true, disabled: false });
    hooks.onDisabledPress?.({ index: 1, rootClassId: "gravorn", ex: false, disabled: true });
    expect(ctx.oscillators.length).toBe(oscBeforeMuted);

    // Click SoundToggleButton again -> unmutes, plays welcome chime, and restores wakeshore ambient bed
    const unmuteBtn = SoundToggleButton({ bus: ancestraAudio }) as ReactElement<{
      "aria-pressed": boolean;
      onClick: () => void;
    }>;
    expect(unmuteBtn.props["aria-pressed"]).toBe(false);
    const loopedBeforeUnmute = ctx.bufferSources.filter((s) => s.loop).length;
    unmuteBtn.props.onClick();
    expect(ancestraAudio.getState().muted).toBe(false);
    expect(ctx.oscillators.length).toBeGreaterThan(oscBeforeMuted);
    expect(ctx.bufferSources.filter((s) => s.loop).length).toBeGreaterThan(loopedBeforeUnmute);

    world.unmount();
  });
});

// ===========================================================================
// 3. WorldScreen Biome Crossfade, Footsteps & Unmount Teardown
// ===========================================================================

describe("WorldScreen procedural audio wiring (#527)", () => {
  test("resolveWorldAmbientScene maps all 3 launch biomes cleanly", () => {
    expect(resolveWorldAmbientScene("region-1")).toBe("wakeshore");
    expect(resolveWorldAmbientScene("region-2")).toBe("cinderback");
    expect(resolveWorldAmbientScene("locked-region")).toBe("underglow");
    expect(resolveWorldAmbientScene(null)).toBe("none");
    expect(resolveWorldAmbientScene(undefined)).toBe("none");
  });

  test("crossfades wakeshore -> cinderback -> underglow on region switch, plays footsteps/knocks, and stops on unmount", () => {
    vi.useFakeTimers();
    const fakeWin = createFakeWindow();
    (globalThis as { window?: unknown }).window = fakeWin;
    (globalThis as { document?: unknown }).document = createFakeDocument();
    setAudioContext(MockAudioContext);
    const ctx = ancestraAudio.ensureContext() as unknown as MockAudioContext;

    // While loading (`walk:here` undefined), ambient stays stopped
    mockWalkHere = undefined;
    const world = mountWorldScreen();
    world.render();
    expect(getActiveAmbientScene()).toBe("none");

    // Enter Wakeshore (with a rock wall "#" directly north of player at tile 7,6)
    mockWalkHere = makeHere("Wakeshore", { x: 1, y: 1 }, true);
    world.render();
    expect(getActiveAmbientScene()).toBe("wakeshore");

    // Step east onto walkable tile -> crisp wooden footstep tap (520Hz -> 340Hz soft click)
    const beforeStep = ctx.oscillators.length;
    fakeWin.dispatch("keydown", { key: "ArrowRight", preventDefault: vi.fn() });
    const stepOscs = ctx.oscillators.slice(beforeStep);
    expect(stepOscs.length).toBeGreaterThanOrEqual(2);
    expect(stepOscs[0].frequency.calls[0]?.value).toBe(520);
    expect(mockMoveFn).toHaveBeenCalledWith({ direction: "right" });

    // Step north into blocked "#" rock -> muted double wood knock (140Hz -> 105Hz)
    const beforeBump = ctx.oscillators.length;
    fakeWin.dispatch("keydown", { key: "ArrowUp", preventDefault: vi.fn() });
    const bumpOscs = ctx.oscillators.slice(beforeBump);
    expect(bumpOscs.length).toBeGreaterThanOrEqual(2);
    expect(bumpOscs[0].frequency.calls[0]?.value).toBe(140);

    // Toggle Map overlay with M -> tab click, Escape -> back click
    const beforeOverlay = ctx.oscillators.length;
    fakeWin.dispatch("keydown", { key: "m", preventDefault: vi.fn() });
    expect(ctx.oscillators.length).toBeGreaterThan(beforeOverlay);
    world.render();
    const beforeClose = ctx.oscillators.length;
    fakeWin.dispatch("keydown", { key: "Escape", preventDefault: vi.fn() });
    expect(ctx.oscillators.length).toBeGreaterThan(beforeClose);

    // Switch region to Cinderback -> smoothly crossfades ambient bed
    mockWalkHere = makeHere("Cinderback", { x: 0, y: 1 });
    world.render();
    expect(getActiveAmbientScene()).toBe("cinderback");

    // Switch region to Underglow -> smoothly crossfades ambient bed
    mockWalkHere = makeHere("Underglow", { x: 0, y: 0 });
    world.render();
    expect(getActiveAmbientScene()).toBe("underglow");

    // Unmount WorldScreen -> stops ambient bed cleanly and disconnects all looped sources
    world.unmount();
    expect(getActiveAmbientScene()).toBe("none");
    vi.advanceTimersByTime(1200);
    const loopedSources = ctx.bufferSources.filter((s) => s.loop);
    expect(loopedSources.length).toBeGreaterThanOrEqual(3);
    expect(loopedSources.every((s) => s.disconnected)).toBe(true);
  });
});

// ===========================================================================
// 4. BattleScreen & CaptureStep Audio Wiring
// ===========================================================================

describe("BattleScreen and CaptureStep procedural audio wiring (#527)", () => {
  test("resolveBattleOutcomeAudio maps all PvE results cleanly", () => {
    expect(resolveBattleOutcomeAudio("win")).toBe("victory");
    expect(resolveBattleOutcomeAudio("loss")).toBe("defeat");
    expect(resolveBattleOutcomeAudio("fled")).toBe("escaped");
    expect(resolveBattleOutcomeAudio(null)).toBeNull();
    expect(resolveBattleOutcomeAudio(undefined)).toBeNull();
  });

  test("choosing a look clicks, and presses that button at once", () => {
    const fake = createFakeWindow();
    (globalThis as { window?: unknown }).window = fake;
    setAudioContext(MockAudioContext);
    const ctx = ancestraAudio.ensureContext() as unknown as MockAudioContext;
    const look = mountComponent(() => LookSwitch(), undefined);
    const button = (name: string) => findElement(look.render(), (el) => el.type === "button" && (el.props as { children?: unknown }).children === name)!.props as { onClick: () => void; "aria-pressed": boolean };
    for (const [on, off] of [["Dark", "Cream"], ["Cream", "Dark"]] as const) {
      const before = ctx.oscillators.length;
      button(on).onClick();
      expect(ctx.oscillators.length).toBeGreaterThan(before);
      expect(button(on)["aria-pressed"]).toBe(true);
      expect(button(off)["aria-pressed"]).toBe(false);
    }
    look.unmount();
  });

  test("a challenge is heard once for each offer, not on PvP, and not again from page to page or while it counts down", async () => {
    vi.useFakeTimers({ now: NOW });
    (globalThis as { window?: unknown }).window = createFakeWindow();
    setAudioContext(MockAudioContext);
    const ctx = ancestraAudio.ensureContext() as unknown as MockAudioContext;
    const onView = vi.fn();
    const call = mountComponent<{ screen: string }>(({ screen }) => ChallengeCall({ quiet: screen === "pvp", onView }), { screen: "tasks" });
    /** Shows a page, and says whether the call stands there and whether it was heard. */
    const show = async (screen: string) => {
      const before = ctx.oscillators.length;
      const alert = call.render({ screen }) as ReactElement<{ onGo: () => void; onDismiss: () => void }> | null;
      // The sound is a piece of code of its own, fetched when a call comes.
      await vi.dynamicImportSettled();
      return { alert, heard: ctx.oscillators.length > before };
    };

    expect(await show("tasks")).toEqual({ alert: null, heard: false });
    mockChallenges = challenges({ incoming: offer() });
    expect(await show("pvp")).toEqual({ alert: null, heard: false });
    expect((await show("tasks")).heard).toBe(true);
    vi.advanceTimersByTime(3 * SECOND);
    expect((await show("tasks")).heard).toBe(false);
    const onHome = await show("home");
    expect(onHome.heard).toBe(false);

    onHome.alert!.props.onGo();
    expect(onView).toHaveBeenCalledOnce();
    onHome.alert!.props.onDismiss();
    expect(await show("home")).toEqual({ alert: null, heard: false });

    mockChallenges = challenges({ incoming: offer({ wager: 5, answerBy: NOW + 60 * SECOND }) });
    const again = await show("home");
    expect(again.alert).not.toBeNull();
    expect(again.heard).toBe(true);

    // Accepted: the pick that is theirs is heard once, also when they made the call small.
    mockChallenges = challenges({ outgoing: offer({ state: "accepted", yourTurn: false, answerBy: null, acceptedAt: NOW }) });
    mockDraft = draftGoing();
    const pick = await show("home");
    expect(pick.heard).toBe(true);
    pick.alert!.props.onDismiss();
    const small = await show("home");
    expect(small.alert).not.toBeNull();
    expect(small.heard).toBe(false);
    call.unmount();
  });

  test("wires biome ambient, turn-start cue, mystery inspect, target lock, wild cast foley, and deduplicated victory stinger", () => {
    vi.useFakeTimers();
    const fakeWin = createFakeWindow();
    (globalThis as { window?: unknown }).window = fakeWin;
    setAudioContext(MockAudioContext);
    const ctx = ancestraAudio.ensureContext() as unknown as MockAudioContext;

    mockWalkHere = makeHere("Cinderback", { x: 0, y: 1 });

    const battle = mountComponent<{ view: FightView; startWith?: { creatureId: string; skillId: string } | null }>(
      (props) => BattleScreen({ view: props.view, onLeave: () => {}, startWith: props.startWith }),
      { view: SAMPLE_BATTLE_NOT_STARTED },
    );

    // 1. Encounter notStarted starts Cinderback ambient bed without firing turn-start yet
    battle.render();
    expect(getActiveAmbientScene()).toBe("cinderback");
    const oscAfterNotStarted = ctx.oscillators.length;

    // 2. The fight opens with who goes first, and nothing says yet that it is their turn
    const goingView = makeBattleGoing();
    battle.render({ view: goingView });
    expect(ctx.oscillators.length).toBe(oscAfterNotStarted);
    // Once it has opened, the heroic your-turn start fifth (C5 -> G5) fires once
    vi.advanceTimersByTime(FIGHT_OPENING_MS);
    const goingTree = battle.render({ view: goingView });
    const turnStartFreqs = ctx.oscillators
      .slice(oscAfterNotStarted)
      .map((o) => Math.round(o.frequency.calls[0]?.value ?? 0));
    expect(turnStartFreqs).toContain(523);
    expect(turnStartFreqs).toContain(784);

    // Re-rendering the exact same turn does NOT duplicate turn-start audio
    const oscBeforeRerender = ctx.oscillators.length;
    battle.render({ view: goingView });
    expect(ctx.oscillators.length).toBe(oscBeforeRerender);

    // 3. Tapping wild enemy figure fires velvety mystery inspect chime (D5 -> A5)
    const arenaOf = (tree: unknown) => findElement(tree, (el) => el.type === Arena)!.props as ArenaProps;
    expect(arenaOf(goingTree).creatures.map(({ id }) => id)).toContain("w1");
    const oscBeforeInspect = ctx.oscillators.length;
    arenaOf(goingTree).onFighter("w1");
    const inspectFreqs = ctx.oscillators
      .slice(oscBeforeInspect)
      .map((o) => Math.round(o.frequency.calls[0]?.value ?? 0));
    expect(inspectFreqs).toContain(587);
    expect(inspectFreqs).toContain(880);

    // 4. Selecting targeted SkillCard and locking onto target fires precision reticle chime (E5 -> B5)
    const hand = findElement(goingTree, (el) => el.type === Hand)!.props as ComponentProps<typeof Hand>;
    const claws = hand.choices.find(({ skill }) => skill.skillId === "ember-claws")?.move;
    expect(claws).toBeDefined();
    hand.onPress(claws!);
    const targetTree = battle.render({ view: goingView });
    const [target] = arenaOf(targetTree).aiming!.targets;
    expect(target).toBeDefined();
    const oscBeforeLock = ctx.oscillators.length;
    arenaOf(targetTree).onFighter(target);
    const lockFreqs = ctx.oscillators
      .slice(oscBeforeLock)
      .map((o) => Math.round(o.frequency.calls[0]?.value ?? 0));
    expect(lockFreqs).toContain(659);
    expect(lockFreqs).toContain(988);

    // 5. A wild creature's move is heard, wind-up and hit, in the render that puts it on the stage
    const afterWildTurn = makeBattleGoing({
      turn: null, // so that no turn cue is among what is heard
      eventCount: 1,
      events: [{ type: "skillUsed", byId: "w1", skillId: "dew-drops", targetId: "p1", ex: false }],
    });
    const soundsBeforeWildFx = ctx.bufferSources.length;
    battle.render({ view: afterWildTurn }); // First it is announced, without a sound
    expect(ctx.bufferSources.length).toBe(soundsBeforeWildFx);
    vi.advanceTimersByTime(FIGHT_PACE.announce);
    const castTree = battle.render({ view: afterWildTurn }); // The move is on the stage, with its sounds
    const cast = ctx.bufferSources.slice(soundsBeforeWildFx).map(({ startedAt }) => startedAt!);
    expect(cast.length).toBeGreaterThanOrEqual(2);
    expect(Math.min(...cast)).toBeLessThan(Math.max(...cast));

    // 6. Victory plays sunlit C5-E5-G5-C6 fanfare ONCE
    const oscBeforeWin = ctx.oscillators.length;
    const wonView = makeBattleGoing({ status: "over", turn: null, result: "win", eventCount: 1, events: afterWildTurn.events });
    battle.render({ view: wonView });
    // The last move is still being seen, so nothing says yet how it ended.
    expect(ctx.oscillators.length).toBe(oscBeforeWin);
    arenaOf(castTree).onFxDone();
    battle.render({ view: wonView });
    const winFreqs = ctx.oscillators
      .slice(oscBeforeWin)
      .map((o) => Math.round(o.frequency.calls[0]?.value ?? 0));
    expect(winFreqs).toContain(523);
    expect(winFreqs).toContain(659);
    expect(winFreqs).toContain(784);
    expect(winFreqs).toContain(1047);

    const oscAfterWin = ctx.oscillators.length;
    battle.render({ view: wonView });
    expect(ctx.oscillators.length).toBe(oscAfterWin);

    // 7. Unmount cleans up biome ambient scene
    battle.unmount();
    expect(getActiveAmbientScene()).toBe("none");
  });

  test("CaptureStep plays shrine ritual pulse on roll and capture harp when caught arrives", () => {
    setAudioContext(MockAudioContext);
    const ctx = ancestraAudio.ensureContext() as unknown as MockAudioContext;

    mockCaptureView = makeCaptureView();
    const send = vi.fn((fn: () => Promise<unknown>) => void fn());
    const cap = mountComponent(
      () =>
        CaptureStep({
          encounterId: ENCOUNTER_ID,
          nameOf: () => "Wild Thalune 1",
          sending: false,
          send,
          onLeave: () => {},
        }),
      undefined,
    );

    const openTree = cap.render();
    const tryBtn = findElement(
      openTree,
      (el) =>
        typeof (el.props as { spokenName?: string }).spokenName === "string" &&
        (el.props as { spokenName: string }).spokenName.includes("Try to capture"),
    );
    expect(tryBtn).toBeDefined();

    // Saying yes to a try triggers mystical ritual bloom (D5 -> A5 -> F#5)
    const beforePulse = ctx.oscillators.length;
    (tryBtn!.props as { onConfirm: () => void }).onConfirm();
    const pulseFreqs = ctx.oscillators
      .slice(beforePulse)
      .map((o) => Math.round(o.frequency.calls[0]?.value ?? 0));
    expect(pulseFreqs).toContain(587);
    expect(pulseFreqs).toContain(880);

    // Server resolves caught: true -> sparkling C6 / E6 capture harp bloom
    mockCaptureView = makeCaptureView(true);
    const beforeCaught = ctx.oscillators.length;
    cap.render();
    const caughtFreqs = ctx.oscillators
      .slice(beforeCaught)
      .map((o) => Math.round(o.frequency.calls[0]?.value ?? 0));
    expect(caughtFreqs).toContain(1047);
    expect(caughtFreqs).toContain(1319);

    cap.unmount();

    // Also verify caught: false triggers the graceful release chime + airy sigh
    mockCaptureView = makeCaptureView();
    const capMiss = mountComponent(
      () =>
        CaptureStep({
          encounterId: ENCOUNTER_ID,
          nameOf: () => "Wild Thalune 1",
          sending: false,
          send,
          onLeave: () => {},
        }),
      undefined,
    );
    capMiss.render();
    mockCaptureView = makeCaptureView(false);
    const beforeMissOsc = ctx.oscillators.length;
    const beforeMissBuf = ctx.bufferSources.length;
    capMiss.render();
    expect(ctx.oscillators.length).toBeGreaterThan(beforeMissOsc);
    expect(ctx.bufferSources.length).toBeGreaterThan(beforeMissBuf);
    capMiss.unmount();
  });

  test("BattleScreen plays defeat cadence on loss and double-whoosh on fled", () => {
    const fakeWin = createFakeWindow();
    (globalThis as { window?: unknown }).window = fakeWin;
    (globalThis as { document?: unknown }).document = createFakeDocument();
    setAudioContext(MockAudioContext);
    const ctx = ancestraAudio.ensureContext() as unknown as MockAudioContext;

    const battle = mountComponent(
      (view: FightView) => BattleScreen({ view, onLeave: () => {} }),
      makeBattleGoing({ status: "over", turn: null, result: "loss" }),
    );
    const beforeDefeat = ctx.oscillators.length;
    battle.render();
    const defeatFreqs = ctx.oscillators
      .slice(beforeDefeat)
      .map((o) => Math.round(o.frequency.calls[0]?.value ?? 0));
    expect(defeatFreqs).toContain(330);
    expect(defeatFreqs).toContain(262);
    expect(defeatFreqs).toContain(220);

    const beforeEscapedBuf = ctx.bufferSources.length;
    battle.render(
      makeBattleGoing({
        encounterId: "enc-audio-2" as FightView["encounterId"],
        status: "over",
        turn: null,
        result: "fled",
      }),
    );
    expect(ctx.bufferSources.length - beforeEscapedBuf).toBeGreaterThanOrEqual(2);
    battle.unmount();
  });
});

// ===========================================================================
// 5. PvpMatch Colosseum Ambient, Turn/Countdown Cues & Match Outcomes
// ===========================================================================

describe("PvpMatch procedural audio wiring (#527)", () => {
  test("resolvePvpOutcomeAudio maps winner flags cleanly", () => {
    expect(resolvePvpOutcomeAudio(true)).toBe("victory");
    expect(resolvePvpOutcomeAudio(false)).toBe("defeat");
    expect(resolvePvpOutcomeAudio(null)).toBeNull();
    expect(resolvePvpOutcomeAudio(undefined)).toBeNull();
  });

  test("wires pvp_colosseum ambient, your/opponent turn cues, 5..1s countdown ticks, opponent inspect, and defeat/victory stingers", () => {
    vi.useFakeTimers();
    const fakeWin = createFakeWindow();
    (globalThis as { window?: unknown }).window = fakeWin;
    setAudioContext(MockAudioContext);
    const ctx = ancestraAudio.ensureContext() as unknown as MockAudioContext;

    const baseGoing = matchGoing({
      turn: {
        creatureId: "a1",
        side: "A",
        yours: true,
        beganAt: NOW - 20 * SECOND,
        endsAt: NOW + 10 * SECOND,
        rest: { gives: 2 },
        moves: [asMove(LASH, ["b1"]), asMove(WAVE, null), PLAIN],
      },
    });

    const pvp = mountComponent(
      (props: { view: Parameters<typeof PvpMatch>[0]["view"]; now: number }) =>
        PvpMatch({ view: props.view, now: props.now, onLeave: () => {} }),
      { view: baseGoing, now: NOW },
    );

    // 1. Mount into your turn: starts pvp_colosseum ambient + heroic rising fifth (C5 -> G5); 10s left -> no tick
    const beforeMount = ctx.oscillators.length;
    const matchTree = pvp.render();
    expect(getActiveAmbientScene()).toBe("pvp_colosseum");
    const mountFreqs = ctx.oscillators
      .slice(beforeMount)
      .map((o) => Math.round(o.frequency.calls[0]?.value ?? 0));
    expect(mountFreqs).toContain(523);
    expect(mountFreqs).toContain(784);

    // 2. Clock enters final 3 seconds -> plays 3s woodblock tick (740Hz) once; same second does not duplicate
    const before3s = ctx.oscillators.length;
    pvp.render({ view: baseGoing, now: NOW + 7 * SECOND });
    const tick3s = ctx.oscillators.slice(before3s);
    expect(tick3s.some((o) => o.frequency.calls.some((c) => c.value === 740))).toBe(true);

    const beforeDup3s = ctx.oscillators.length;
    pvp.render({ view: baseGoing, now: NOW + 7 * SECOND + 200 });
    expect(ctx.oscillators.length).toBe(beforeDup3s);

    // 3. Clock hits 1 second -> plays urgent 1s woodblock tick (932Hz)
    const before1s = ctx.oscillators.length;
    pvp.render({ view: baseGoing, now: NOW + 9 * SECOND });
    const tick1s = ctx.oscillators.slice(before1s);
    expect(tick1s.some((o) => o.frequency.calls.some((c) => c.value === 932))).toBe(true);

    // 4. Switching to opponent's turn plays muted low wood pulse (196Hz -> 166Hz) and does NOT countdown-tick
    const theirTurn = matchOnTheirTurn({
      turn: {
        creatureId: "b1",
        side: "B",
        yours: false,
        beganAt: NOW,
        endsAt: NOW + 3 * SECOND,
        rest: { gives: 2 },
        moves: null,
      },
    });
    const beforeOppTurn = ctx.oscillators.length;
    pvp.render({ view: theirTurn, now: NOW });
    const oppTurnOscs = ctx.oscillators.slice(beforeOppTurn);
    expect(oppTurnOscs.some((o) => o.frequency.calls[0]?.value === 196)).toBe(true);
    expect(oppTurnOscs.some((o) => o.frequency.calls.some((c) => c.value === 740))).toBe(false);

    // 5. Inspecting opponent fighter fires velvety mystery inspect chime
    const arena = findElement(matchTree, (el) => el.type === Arena)!.props as ArenaProps;
    expect(arena.creatures.find(({ id }) => id === "b1")?.side).toBe("wild");
    // Not in the same moment as the turn before: that press would be the second half of a double tap.
    vi.advanceTimersByTime(TOO_SOON);
    const beforeOppInspect = ctx.oscillators.length;
    arena.onFighter("b1");
    const oppInspectFreqs = ctx.oscillators
      .slice(beforeOppInspect)
      .map((o) => Math.round(o.frequency.calls[0]?.value ?? 0));
    expect(oppInspectFreqs).toContain(587);
    expect(oppInspectFreqs).toContain(880);

    // 5b. Opponent skillUsed event plays opponent elemental cast foley
    const beforeOppCast = ctx.oscillators.length;
    pvp.render({
      view: matchOnTheirTurn({
        eventCount: 1,
        events: [{ type: "skillUsed", byId: "b1", skillId: "eclipse-scythes", targetId: "a1", ex: true }],
      }),
      now: NOW + 2 * SECOND,
    });
    expect(ctx.oscillators.length).toBeGreaterThan(beforeOppCast);

    // 6. Match over (loss) fades out pvp_colosseum ambient and plays gentle minor defeat cadence (E4 -> C4 -> A3)
    const beforeDefeat = ctx.oscillators.length;
    const lastBlow = pvp.render({ view: matchOver({ youWon: false }), now: NOW + 15 * SECOND });
    // The last move is still being seen, so nothing says yet how it ended.
    expect(ctx.oscillators.length).toBe(beforeDefeat);
    (findElement(lastBlow, (el) => el.type === Arena)!.props as ArenaProps).onFxDone();
    pvp.render({ view: matchOver({ youWon: false }), now: NOW + 15 * SECOND });
    expect(getActiveAmbientScene()).toBe("none");
    const defeatFreqs = ctx.oscillators
      .slice(beforeDefeat)
      .map((o) => Math.round(o.frequency.calls[0]?.value ?? 0));
    expect(defeatFreqs).toContain(330);
    expect(defeatFreqs).toContain(262);
    expect(defeatFreqs).toContain(220);

    // 7. Victory in a new match plays sunlit C5-E5-G5-C6 fanfare
    const beforeWin = ctx.oscillators.length;
    pvp.render({
      view: matchOver(
        { youWon: true },
        { matchId: "match-2" as NonNullable<Parameters<typeof matchOver>[1]>["matchId"] },
      ),
      now: NOW + 20 * SECOND,
    });
    const winFreqs = ctx.oscillators
      .slice(beforeWin)
      .map((o) => Math.round(o.frequency.calls[0]?.value ?? 0));
    expect(winFreqs).toContain(523);
    expect(winFreqs).toContain(659);
    expect(winFreqs).toContain(784);
    expect(winFreqs).toContain(1047);

    pvp.unmount();
  });
});
