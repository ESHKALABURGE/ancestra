import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { useConvexAuth, useMutation, useQuery } from "convex/react";
import { getFunctionName, type FunctionReference } from "convex/server";
import type { ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeAll, beforeEach, describe, expect, test, vi } from "vitest";
import { BattleScreen, type FightView } from "../../screens/BattleScreen";
import { Game, loadEveryPage } from "../../screens/Game";
import { PvpMatch } from "../../screens/PvpMatch";
import { MATCH_NOT_STARTED, NOW } from "../../screens/pvpTestKit";
import { SignInScreen } from "../../screens/SignInScreen";
import { WorldScreen } from "../../screens/WorldScreen";
import { onboardingCss } from "../../screens/onboardingStyles";
import {
  ALL_MUSIC_TRACKS,
  DEFAULT_MUSIC_VOLUME,
  MUSIC_PLAYLISTS,
  MUSIC_ZONE_LABELS,
  SoundToggleButton,
  ancestraAudio,
  ancestraMusic,
  createAudioBus,
  createMusicPlayer,
  getMusicState,
  isMusicZoneId,
  isMuted,
  isRegionMusicZoneId,
  nextMusicTrack,
  resolveMusicZoneForRegion,
  setMusicZone,
  stopMusic,
  subscribeAudio,
  subscribeMusicState,
  useMusicState,
  useZoneMusic,
  type HtmlAudioLike,
  type MusicZoneId,
  type RegionMusicZoneId,
} from "../index";

// ---------------------------------------------------------------------------
// Switchable React hook harness for deterministic mount/update/unmount tests
// ---------------------------------------------------------------------------

interface EffectSlot {
  deps?: readonly unknown[];
  cleanup?: (() => void) | void;
}

const hookHarness = vi.hoisted(() => ({
  active: false,
  effects: [] as EffectSlot[],
  effectCursor: 0,
  refs: [] as Array<{ current: unknown }>,
  refCursor: 0,
  states: [] as unknown[],
  stateCursor: 0,
  unsubscribes: [] as Array<() => void>,
  onStoreNotify: null as (() => void) | null,
}));

vi.mock("react", async (importOriginal) => {
  const actual = await importOriginal<typeof import("react")>();
  return {
    ...actual,
    useState<S>(initial: S | (() => S)) {
      if (!hookHarness.active) {
        return actual.useState(initial);
      }
      const idx = hookHarness.stateCursor++;
      if (!(idx in hookHarness.states)) {
        hookHarness.states[idx] = typeof initial === "function" ? (initial as () => S)() : initial;
      }
      const setState = (next: S | ((prev: S) => S)) => {
        hookHarness.states[idx] =
          typeof next === "function" ? (next as (prev: S) => S)(hookHarness.states[idx] as S) : next;
      };
      return [hookHarness.states[idx] as S, setState] as const;
    },
    useRef<T>(initial: T) {
      if (!hookHarness.active) {
        return actual.useRef(initial);
      }
      const idx = hookHarness.refCursor++;
      if (!(idx in hookHarness.refs)) {
        hookHarness.refs[idx] = { current: initial };
      }
      return hookHarness.refs[idx] as { current: T };
    },
    useCallback<T extends (...args: never[]) => unknown>(fn: T) {
      if (!hookHarness.active) {
        return actual.useCallback(fn, []);
      }
      return fn;
    },
    useMemo<T>(factory: () => T, deps: readonly unknown[]) {
      if (!hookHarness.active) {
        return actual.useMemo(factory, deps);
      }
      return factory();
    },
    useLayoutEffect(effect: () => (() => void) | void, deps?: readonly unknown[]) {
      if (!hookHarness.active) {
        return actual.useLayoutEffect(effect, deps);
      }
      return undefined;
    },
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

vi.mock("convex/react", () => ({
  useConvexAuth: vi.fn(),
  useQuery: vi.fn(),
  useMutation: vi.fn(() => Object.assign(vi.fn(() => Promise.resolve()), { withOptimisticUpdate: () => vi.fn(() => Promise.resolve()) })),
}));

vi.mock("@convex-dev/auth/methods/username-password/react", () => ({
  useSignInWithUsernamePassword: vi.fn(() => ({ signIn: vi.fn(), pending: false })),
  useSignUpWithUsernamePassword: vi.fn(() => ({ signUp: vi.fn(), pending: false })),
}));

function resetHookHarness(): void {
  for (const unsub of hookHarness.unsubscribes.splice(0)) unsub();
  for (const slot of hookHarness.effects.splice(0)) slot.cleanup?.();
  hookHarness.effectCursor = 0;
  hookHarness.refs.length = 0;
  hookHarness.refCursor = 0;
  hookHarness.states.length = 0;
  hookHarness.stateCursor = 0;
  hookHarness.onStoreNotify = null;
  hookHarness.active = false;
}

function beginHarnessPass(): void {
  hookHarness.effectCursor = 0;
  hookHarness.refCursor = 0;
  hookHarness.stateCursor = 0;
}

function flushMicrotasks(): Promise<void> {
  return new Promise((resolve) => queueMicrotask(() => queueMicrotask(resolve)));
}

// ---------------------------------------------------------------------------
// High-fidelity Mock HTMLAudioElement & Mock Window Event Target
// ---------------------------------------------------------------------------

class MockHtmlAudio implements HtmlAudioLike {
  static instances: MockHtmlAudio[] = [];
  static nextPlayRejection: Error | null = null;

  src = "";
  loop = false;
  muted = false;
  volume = 1;
  currentTime = 0;
  preload = "auto";
  paused = true;

  playCount = 0;
  pauseCount = 0;
  playHistory: string[] = [];
  private listeners = new Map<string, Set<() => void>>();

  constructor() {
    MockHtmlAudio.instances.push(this);
  }

  play(): Promise<void> {
    this.playCount += 1;
    this.playHistory.push(this.src);
    if (MockHtmlAudio.nextPlayRejection) {
      const err = MockHtmlAudio.nextPlayRejection;
      MockHtmlAudio.nextPlayRejection = null;
      this.paused = true;
      return Promise.reject(err);
    }
    this.paused = false;
    return Promise.resolve();
  }

  pause(): void {
    this.pauseCount += 1;
    this.paused = true;
  }

  addEventListener(type: string, listener: () => void): void {
    let bucket = this.listeners.get(type);
    if (!bucket) {
      bucket = new Set();
      this.listeners.set(type, bucket);
    }
    bucket.add(listener);
  }

  removeEventListener(type: string, listener: () => void): void {
    this.listeners.get(type)?.delete(listener);
  }

  emit(type: string): void {
    for (const listener of [...(this.listeners.get(type) ?? [])]) {
      listener();
    }
  }

  listenerCount(type: string): number {
    return this.listeners.get(type)?.size ?? 0;
  }
}

class MockWindowTarget {
  history = { state: null, pushState() {}, replaceState() {} };
  readonly listeners = new Map<string, Set<(event?: Event) => void>>();
  Audio?: typeof MockHtmlAudio;

  addEventListener(type: string, listener: (event?: Event) => void): void {
    let bucket = this.listeners.get(type);
    if (!bucket) {
      bucket = new Set();
      this.listeners.set(type, bucket);
    }
    bucket.add(listener);
  }

  removeEventListener(type: string, listener: (event?: Event) => void): void {
    this.listeners.get(type)?.delete(listener);
  }

  dispatch(type: string, event?: Partial<Event>): void {
    for (const listener of [...(this.listeners.get(type) ?? [])]) {
      listener(event as Event);
    }
  }

  count(type: string): number {
    return this.listeners.get(type)?.size ?? 0;
  }
}

const origWindowDescriptor = Object.getOwnPropertyDescriptor(globalThis, "window");
const origDocumentDescriptor = Object.getOwnPropertyDescriptor(globalThis, "document");
const origAudioDescriptor = Object.getOwnPropertyDescriptor(globalThis, "Audio");

function setGlobalDocument(doc: { visibilityState: string; addEventListener: () => void; removeEventListener: () => void } | undefined): void {
  if (doc === undefined) {
    Reflect.deleteProperty(globalThis, "document");
  } else {
    Object.defineProperty(globalThis, "document", {
      value: doc,
      configurable: true,
      writable: true,
    });
  }
}

function setGlobalWindow(win: MockWindowTarget | undefined): void {
  if (win === undefined) {
    Reflect.deleteProperty(globalThis, "window");
  } else {
    Object.defineProperty(globalThis, "window", {
      value: win,
      configurable: true,
      writable: true,
    });
  }
}

function setGlobalAudio(ctor: typeof MockHtmlAudio | undefined): void {
  if (ctor === undefined) {
    Reflect.deleteProperty(globalThis, "Audio");
  } else {
    Object.defineProperty(globalThis, "Audio", {
      value: ctor,
      configurable: true,
      writable: true,
    });
  }
}

function restoreGlobals(): void {
  if (origWindowDescriptor) {
    Object.defineProperty(globalThis, "window", origWindowDescriptor);
  } else {
    Reflect.deleteProperty(globalThis, "window");
  }
  if (origDocumentDescriptor) {
    Object.defineProperty(globalThis, "document", origDocumentDescriptor);
  } else {
    Reflect.deleteProperty(globalThis, "document");
  }
  if (origAudioDescriptor) {
    Object.defineProperty(globalThis, "Audio", origAudioDescriptor);
  } else {
    Reflect.deleteProperty(globalThis, "Audio");
  }
}

const HERE_DIR = path.dirname(fileURLToPath(import.meta.url));
const MUSIC_ASSETS_DIR = path.resolve(HERE_DIR, "../../../public/assets/audio/music");
const MAX_ASSET_BYTES = 5 * 1024 * 1024;

function isValidMp3Header(buf: Buffer): boolean {
  if (buf.length < 4) return false;
  // ID3v2 header ("ID3")
  if (buf[0] === 0x49 && buf[1] === 0x44 && buf[2] === 0x33) return true;
  // Raw MPEG frame sync (11 set bits: 0xFF followed by 0xE0..0xFF)
  if (buf[0] === 0xff && (buf[1] & 0xe0) === 0xe0) return true;
  return false;
}

// Each page of the game is fetched when it is needed. Here they are all there from the start.
beforeAll(loadEveryPage);

beforeEach(() => {
  MockHtmlAudio.instances = [];
  MockHtmlAudio.nextPlayRejection = null;
  stopMusic();
  ancestraAudio.setMuted(false);
  vi.mocked(useQuery).mockReset();
  vi.mocked(useConvexAuth).mockReset();
  vi.mocked(useConvexAuth).mockReturnValue({ isLoading: false, isAuthenticated: true, isRefreshing: false });
  const send = Object.assign(vi.fn(() => Promise.resolve()), {
    withOptimisticUpdate: () => vi.fn(() => Promise.resolve()),
  });
  vi.mocked(useMutation).mockReturnValue(send as unknown as ReturnType<typeof useMutation>);
});

afterEach(async () => {
  resetHookHarness();
  stopMusic();
  await flushMicrotasks();
  ancestraAudio.setMuted(false);
  restoreGlobals();
});

// ===========================================================================
// 1. Mastered MP3 Assets on Disk & Playlist Catalog Integrity
// ===========================================================================

describe("Soundtrack MP3 assets and MUSIC_PLAYLISTS catalog (#494)", () => {
  test("all 12 mastered MP3 assets exist on disk, are valid non-empty MP3s, and each is <= 5 MB", () => {
    expect(ALL_MUSIC_TRACKS).toHaveLength(12);
    expect(existsSync(MUSIC_ASSETS_DIR)).toBe(true);

    const diskMp3s = readdirSync(MUSIC_ASSETS_DIR)
      .filter((name) => name.endsWith(".mp3"))
      .sort();
    const expectedFilenames = ALL_MUSIC_TRACKS.map((t) => t.filename).sort();
    expect(diskMp3s).toEqual(expectedFilenames);

    let totalBytes = 0;
    for (const track of ALL_MUSIC_TRACKS) {
      const fullPath = path.join(MUSIC_ASSETS_DIR, track.filename);
      expect(existsSync(fullPath), `${track.filename} must exist`).toBe(true);
      const stat = statSync(fullPath);
      expect(stat.size, `${track.filename} must be non-empty`).toBeGreaterThan(10_000);
      expect(stat.size, `${track.filename} must be <= 5 MB`).toBeLessThanOrEqual(MAX_ASSET_BYTES);
      totalBytes += stat.size;

      const header = readFileSync(fullPath).subarray(0, 16);
      expect(isValidMp3Header(header), `${track.filename} must have a valid MP3/ID3 header`).toBe(true);
    }

    // Whole 12-track soundtrack stays lightweight (< 6 MB total)
    expect(totalBytes).toBeLessThan(6 * 1024 * 1024);
  });

  test("MUSIC_PLAYLISTS defines 1 Sign-In theme, 3 tracks per region, and upbeat battle & pvp playlists with zero em dashes", () => {
    expect(MUSIC_PLAYLISTS.signin).toHaveLength(1);
    expect(MUSIC_PLAYLISTS.signin[0]).toMatchObject({
      id: "signin-sunrise-overture",
      title: "Sunrise Overture",
      zone: "signin",
      filename: "signin-sunrise-overture.mp3",
      src: "/assets/audio/music/signin-sunrise-overture.mp3",
    });

    expect(MUSIC_PLAYLISTS.battle).toHaveLength(2);
    expect(MUSIC_PLAYLISTS.battle.map((t) => [t.filename, t.title])).toEqual([
      ["battle-wild-clash.mp3", "Blades of Awakening"],
      ["battle-boss-duel.mp3", "Throne of the Ancients"],
    ]);

    expect(MUSIC_PLAYLISTS.pvp).toHaveLength(2);
    expect(MUSIC_PLAYLISTS.pvp.map((t) => [t.filename, t.title])).toEqual([
      ["battle-boss-duel.mp3", "Throne of the Ancients"],
      ["battle-wild-clash.mp3", "Blades of Awakening"],
    ]);

    const regions: readonly RegionMusicZoneId[] = ["wakeshore", "cinderback", "underglow"];
    const allZones: readonly MusicZoneId[] = ["signin", ...regions, "battle", "pvp"];
    const uniqueAssetIds = new Set<string>();
    const uniqueAssetSrcs = new Set<string>();

    for (const track of ALL_MUSIC_TRACKS) {
      expect(uniqueAssetIds.has(track.id)).toBe(false);
      expect(uniqueAssetSrcs.has(track.src)).toBe(false);
      uniqueAssetIds.add(track.id);
      uniqueAssetSrcs.add(track.src);
    }

    for (const zone of allZones) {
      expect(isMusicZoneId(zone)).toBe(true);
      expect(isRegionMusicZoneId(zone)).toBe(regions.includes(zone as RegionMusicZoneId));
      expect(MUSIC_ZONE_LABELS[zone]).toBeTruthy();
      expect(MUSIC_ZONE_LABELS[zone]).not.toContain("\u2014");

      const tracks = MUSIC_PLAYLISTS[zone];
      if (regions.includes(zone as RegionMusicZoneId)) {
        expect(tracks, `${zone} must have 3 rotating tracks`).toHaveLength(3);
      }

      const zoneTitles = new Set<string>();
      for (const track of tracks) {
        expect(track.zone).toBe(zone);
        expect(track.src).toBe(`/assets/audio/music/${track.filename}`);
        expect(track.title).not.toContain("\u2014");
        expect(zoneTitles.has(track.title)).toBe(false);
        zoneTitles.add(track.title);
      }
    }

    expect(isMusicZoneId("unknown")).toBe(false);
    expect(isRegionMusicZoneId("battle")).toBe(false);
    expect(isRegionMusicZoneId("pvp")).toBe(false);
    expect(isRegionMusicZoneId("signin")).toBe(false);
  });

  test("resolveMusicZoneForRegion cleanly maps Region 1, 2, 3 keys, labels, indices, and cells", () => {
    // 1-based numeric indices
    expect(resolveMusicZoneForRegion(1)).toBe("wakeshore");
    expect(resolveMusicZoneForRegion(2)).toBe("cinderback");
    expect(resolveMusicZoneForRegion(3)).toBe("underglow");

    // Region 1 aliases
    expect(resolveMusicZoneForRegion("region-1")).toBe("wakeshore");
    expect(resolveMusicZoneForRegion("wakeshore")).toBe("wakeshore");
    expect(resolveMusicZoneForRegion("Awakening Coast")).toBe("wakeshore");
    expect(resolveMusicZoneForRegion({ regionCell: { x: 1, y: 1 } })).toBe("wakeshore");

    // Region 2 aliases
    expect(resolveMusicZoneForRegion("region-2")).toBe("cinderback");
    expect(resolveMusicZoneForRegion("cinderback")).toBe("cinderback");
    expect(resolveMusicZoneForRegion("Volcano Slopes")).toBe("cinderback");
    expect(resolveMusicZoneForRegion({ regionLabel: "Made-up Region", regionCell: { x: 0, y: 1 } })).toBe("cinderback");

    // Region 3 aliases
    expect(resolveMusicZoneForRegion("locked-region")).toBe("underglow");
    expect(resolveMusicZoneForRegion("underglow")).toBe("underglow");
    expect(resolveMusicZoneForRegion("Inside the Volcano")).toBe("underglow");
    expect(resolveMusicZoneForRegion("region-3")).toBe("underglow");
    expect(resolveMusicZoneForRegion({ regionLabel: "Made-up Region", regionCell: { x: 0, y: 0 } })).toBe("underglow");

    // Graceful fallback
    expect(resolveMusicZoneForRegion(undefined)).toBe("wakeshore");
    expect(resolveMusicZoneForRegion(null)).toBe("wakeshore");
    expect(resolveMusicZoneForRegion("unknown-zone")).toBe("wakeshore");
  });
});

// ===========================================================================
// 2. Auto-Rotation, Single-Track Loop, Mute Sync & Autoplay Unlock
// ===========================================================================

describe("HTML5 soundtrack playlist engine (musicPlayer.ts)", () => {
  test("rotates 3-song region playlists seamlessly (0 -> 1 -> 2 -> 0) on ended events and loops 1-track signin", async () => {
    const bus = createAudioBus({ storageKey: "test_music_rotate", autoBindUnlock: false });
    const player = createMusicPlayer({
      bus,
      createAudio: () => new MockHtmlAudio(),
      autoBindUnlock: false,
    });

    // Region 1 (3 tracks): loop must be false so ended fires and advances 0 -> 1 -> 2 -> 0
    player.setMusicZone("wakeshore");
    await flushMicrotasks();

    const audio = MockHtmlAudio.instances[0];
    expect(audio).toBeDefined();
    expect(audio.loop).toBe(false);
    expect(audio.src).toBe("/assets/audio/music/r1-waterwheel-grove.mp3");
    expect(player.getMusicState()).toMatchObject({
      zone: "wakeshore",
      trackIndex: 0,
      playing: true,
      muted: false,
      lastRegionZone: "wakeshore",
    });

    // Track 0 ends -> Track 1
    audio.emit("ended");
    await flushMicrotasks();
    expect(audio.src).toBe("/assets/audio/music/r1-waterwheel-meadow.mp3");
    expect(player.getMusicState().trackIndex).toBe(1);
    expect(player.getMusicState().track?.title).toBe("Waterwheel Meadow");
    expect(player.getMusicState().playing).toBe(true);

    // Track 1 ends -> Track 2
    audio.emit("ended");
    await flushMicrotasks();
    expect(audio.src).toBe("/assets/audio/music/r1-prelude-of-ancestra.mp3");
    expect(player.getMusicState().trackIndex).toBe(2);
    expect(player.getMusicState().track?.title).toBe("Prelude of Ancestra");

    // Track 2 ends -> wraps seamlessly back to Track 0
    audio.emit("ended");
    await flushMicrotasks();
    expect(audio.src).toBe("/assets/audio/music/r1-waterwheel-grove.mp3");
    expect(player.getMusicState().trackIndex).toBe(0);

    // Manual nextMusicTrack advances cleanly
    player.nextMusicTrack();
    await flushMicrotasks();
    expect(player.getMusicState().trackIndex).toBe(1);

    // Calling setMusicZone with the SAME zone does NOT restart or reset the active track!
    const playCountBefore = audio.playCount;
    audio.currentTime = 42;
    player.setMusicZone("wakeshore");
    await flushMicrotasks();
    expect(audio.playCount).toBe(playCountBefore);
    expect(audio.currentTime).toBe(42);
    expect(player.getMusicState().trackIndex).toBe(1);

    // Switching to Sign-In loops single opening theme cleanly
    player.setMusicZone("signin");
    await flushMicrotasks();
    expect(audio.loop).toBe(true);
    expect(audio.src).toBe("/assets/audio/music/signin-sunrise-overture.mp3");
    expect(player.getMusicState()).toMatchObject({
      zone: "signin",
      trackIndex: 0,
      playing: true,
      lastRegionZone: "wakeshore",
    });

    // If ended fires on 1-track playlist anyway, it replays index 0 cleanly
    const signinPlaysBefore = audio.playCount;
    audio.emit("ended");
    await flushMicrotasks();
    expect(player.getMusicState().trackIndex).toBe(0);
    expect(audio.playCount).toBe(signinPlaysBefore + 1);

    // Switching to "battle" rotates Blades of Awakening -> Throne of the Ancients -> Blades of Awakening
    // while keeping lastRegionZone intact ("wakeshore")!
    player.setMusicZone("battle");
    await flushMicrotasks();
    expect(audio.loop).toBe(false);
    expect(audio.src).toBe("/assets/audio/music/battle-wild-clash.mp3");
    expect(player.getMusicState()).toMatchObject({
      zone: "battle",
      trackIndex: 0,
      playing: true,
      lastRegionZone: "wakeshore",
    });

    audio.emit("ended");
    await flushMicrotasks();
    expect(audio.src).toBe("/assets/audio/music/battle-boss-duel.mp3");
    expect(player.getMusicState().trackIndex).toBe(1);

    audio.emit("ended");
    await flushMicrotasks();
    expect(audio.src).toBe("/assets/audio/music/battle-wild-clash.mp3");
    expect(player.getMusicState().trackIndex).toBe(0);

    // Switching to "pvp" leads with Throne of the Ancients -> Blades of Awakening
    player.setMusicZone("pvp");
    await flushMicrotasks();
    expect(audio.src).toBe("/assets/audio/music/battle-boss-duel.mp3");
    expect(player.getMusicState()).toMatchObject({
      zone: "pvp",
      trackIndex: 0,
      playing: true,
      lastRegionZone: "wakeshore",
    });

    player.dispose();
  });

  test("syncs 100% with audioEngine mute/volume state and SoundToggleButton clicks", async () => {
    const bus = createAudioBus({ storageKey: "test_music_mute", autoBindUnlock: false });
    const observedAudioStates: boolean[] = [];
    const unsubAudio = subscribeAudio((s) => observedAudioStates.push(s.muted), bus);

    const player = createMusicPlayer({
      bus,
      createAudio: () => new MockHtmlAudio(),
      autoBindUnlock: false,
    });

    const musicStates: Array<{ muted: boolean; playing: boolean }> = [];
    const unsubMusic = player.subscribeMusicState((s) => {
      musicStates.push({ muted: s.muted, playing: s.playing });
    });

    player.setMusicZone("cinderback");
    await flushMicrotasks();
    const audio = MockHtmlAudio.instances[0];
    expect(audio.paused).toBe(false);
    expect(audio.muted).toBe(false);
    expect(isMuted(bus)).toBe(false);
    expect(audio.volume).toBeCloseTo(bus.getState().volume * DEFAULT_MUSIC_VOLUME, 5);

    // Advance to track 1 so we verify unmute resumes the exact same track
    player.nextMusicTrack();
    await flushMicrotasks();
    expect(player.getMusicState().trackIndex).toBe(1);

    // Click SoundToggleButton -> mutes audioEngine AND immediately pauses/mutes music
    hookHarness.active = true;
    const toggleEl = SoundToggleButton({ bus }) as ReactElement<{ onClick: () => void }>;
    toggleEl.props.onClick();
    expect(isMuted(bus)).toBe(true);
    expect(audio.muted).toBe(true);
    expect(audio.paused).toBe(true);
    expect(player.getMusicState()).toMatchObject({
      zone: "cinderback",
      trackIndex: 1,
      muted: true,
      playing: false,
    });

    // Click SoundToggleButton again -> unmutes and resumes the exact same track cleanly
    const unmuteEl = SoundToggleButton({ bus }) as ReactElement<{ onClick: () => void }>;
    unmuteEl.props.onClick();
    await flushMicrotasks();
    expect(isMuted(bus)).toBe(false);
    expect(audio.muted).toBe(false);
    expect(audio.paused).toBe(false);
    expect(player.getMusicState()).toMatchObject({
      zone: "cinderback",
      trackIndex: 1,
      muted: false,
      playing: true,
    });

    // Master volume change updates HTMLAudioElement volume proportionally
    bus.setVolume(0.5);
    expect(audio.volume).toBeCloseTo(0.5 * DEFAULT_MUSIC_VOLUME, 5);
    expect(observedAudioStates).toEqual([true, false, false]);
    expect(musicStates.some((s) => s.muted && !s.playing)).toBe(true);

    unsubAudio();
    unsubMusic();
    player.dispose();
  });

  test("handles browser autoplay rejection gracefully and unlocks on first pointerdown/keydown gesture", async () => {
    const mockWin = new MockWindowTarget();
    mockWin.Audio = MockHtmlAudio;
    setGlobalWindow(mockWin);

    const bus = createAudioBus({ storageKey: "test_music_autoplay", autoBindUnlock: false });
    const player = createMusicPlayer({ bus, autoBindUnlock: true });

    // Simulate browser NotAllowedError on initial play before user interaction
    MockHtmlAudio.nextPlayRejection = new Error("NotAllowedError: play() blocked before gesture");
    player.setMusicZone("signin");
    await flushMicrotasks();

    expect(player.getMusicState()).toMatchObject({
      zone: "signin",
      playing: false,
      awaitingGesture: true,
      muted: false,
    });
    expect(mockWin.count("pointerdown")).toBe(1);
    expect(mockWin.count("keydown")).toBe(1);

    // Pressing pointerdown on SoundToggleButton itself does NOT fire a premature pre-click chirp
    mockWin.dispatch("pointerdown", {
      target: { closest: (sel: string) => (sel === ".anc-sound-toggle" ? {} : null) } as unknown as EventTarget,
    });
    await flushMicrotasks();
    expect(player.getMusicState().awaitingGesture).toBe(true);
    expect(player.getMusicState().playing).toBe(false);

    // Tapping anywhere else unlocks playback cleanly and detaches one-shot listeners
    mockWin.dispatch("pointerdown", {
      target: { closest: () => null } as unknown as EventTarget,
    });
    await flushMicrotasks();
    expect(player.getMusicState()).toMatchObject({
      zone: "signin",
      playing: true,
      awaitingGesture: false,
    });
    expect(mockWin.count("pointerdown")).toBe(0);
    expect(mockWin.count("keydown")).toBe(0);

    player.dispose();
  });

  test("is 100% SSR/jsdom/Node safe when window and Audio constructor are absent", async () => {
    setGlobalWindow(undefined);
    setGlobalAudio(undefined);

    expect(() => setMusicZone("signin")).not.toThrow();
    expect(getMusicState()).toMatchObject({
      zone: "signin",
      trackIndex: 0,
      playing: false,
      awaitingGesture: false,
    });
    expect(getMusicState().track?.title).toBe("Sunrise Overture");

    expect(() => setMusicZone("underglow")).not.toThrow();
    expect(getMusicState().zone).toBe("underglow");
    expect(getMusicState().track?.title).toBe("Waltz of Forgotten Stars");

    expect(() => nextMusicTrack()).not.toThrow();
    expect(getMusicState().trackIndex).toBe(1);
    expect(getMusicState().track?.title).toBe("Lantern Moths");

    const unsub = subscribeMusicState(() => {});
    expect(() => stopMusic()).not.toThrow();
    expect(getMusicState().zone).toBeNull();
    expect(getMusicState().track).toBeNull();
    unsub();

    // useMusicState and useZoneMusic work inside React SSR renderToStaticMarkup
    function Probe() {
      useZoneMusic("wakeshore");
      const s = useMusicState();
      return <span data-zone={s.zone ?? "none"} />;
    }
    const markup = renderToStaticMarkup(<Probe />);
    expect(markup).toContain('data-zone="none"');
  });
});

// ===========================================================================
// 3. Live Screen Wiring (SignInScreen, WorldScreen, BattleScreen, Game)
// ===========================================================================

describe("Live screen soundtrack wiring (#494)", () => {
  const makeHere = (regionLabel: string, cell: { x: number; y: number }) => ({
    position: { region: cell, map: { x: 1, y: 1 }, tile: { x: 5, y: 5 } },
    fight: null,
    contest: null,
    canMove: true,
    needsTeam: null,
    stepEnergy: 1,
    regionLabel,
    entrance: { x: 7, y: 7 },
    sideEntrances: [],
    boss: null,
    bossOffer: null,
    tiles: Array.from({ length: 15 }, () => ".".repeat(15)),
  });

  const sampleBattleView: FightView = {
    status: "notStarted",
    encounterId: "enc-494" as FightView["encounterId"],
    kind: "wild",
    canStart: true,
    runAway: { offered: true, energy: 2 },
  };

  test("SignInScreen renders subtle Sunrise Overture indicator pill without duplicating SoundToggleButton and claims signin zone", async () => {
    const html = renderToStaticMarkup(<SignInScreen />);
    expect(html).toContain('data-music-indicator="signin"');
    expect(html).toContain('data-music-track="Sunrise Overture"');
    expect(html).toContain("Sunrise Overture");
    // Exactly one SoundToggleButton on SignInScreen (no duplication)
    expect(html.match(/<button[^>]*class="[^"]*\banc-sound-toggle\b/g)).toHaveLength(1);
    // Zero em dashes in rendered Sign-In UI (excluding CSS comments/markup already checked)
    expect(html).not.toContain("\u2014");
    expect(onboardingCss).toContain(".anc-ob-music-pill");
    expect(onboardingCss).toContain("anc-ob-music-note-bob");

    // Mounted SignInScreen activates "signin" zone and starts Sunrise Overture
    const mockWin = new MockWindowTarget();
    mockWin.Audio = MockHtmlAudio;
    setGlobalWindow(mockWin);

    hookHarness.active = true;
    beginHarnessPass();
    SignInScreen();
    await flushMicrotasks();

    expect(getMusicState()).toMatchObject({
      zone: "signin",
      trackIndex: 0,
      playing: true,
    });
    expect(getMusicState().track?.src).toBe("/assets/audio/music/signin-sunrise-overture.mp3");
  });

  test("WorldScreen switches cleanly across Regions 1, 2, 3, BattleScreen plays dramatic battle/boss themes, and leaving battle returns to region music", async () => {
    const mockWin = new MockWindowTarget();
    mockWin.Audio = MockHtmlAudio;
    setGlobalWindow(mockWin);

    // Mount WorldScreen's MapCard in Region 1 (Wakeshore)
    let activeHere = makeHere("Wakeshore", { x: 1, y: 1 });
    vi.mocked(useQuery).mockImplementation(((question: FunctionReference<"query">, args?: unknown) => {
      if (args === "skip") return undefined;
      const name = getFunctionName(question);
      if (name === "walk:here") return activeHere;
      if (name === "battles:view") return null;
      if (name === "capture:waiting") return null;
      return undefined;
    }) as typeof useQuery);

    hookHarness.active = true;
    beginHarnessPass();
    const worldTree = WorldScreen() as ReactElement<{ onBossFight: () => void }>;
    // Invoke inner MapCard so its hooks run in harness
    beginHarnessPass();
    const MapCardType = worldTree.type as (props: Record<string, unknown>) => ReactElement;
    MapCardType(worldTree.props);
    await flushMicrotasks();

    expect(getMusicState().zone).toBe("wakeshore");
    expect(getMusicState().track?.filename).toBe("r1-waterwheel-grove.mp3");

    // Advance to Region 2 (Cinderback)
    activeHere = makeHere("Cinderback", { x: 0, y: 1 });
    beginHarnessPass();
    MapCardType(worldTree.props);
    await flushMicrotasks();
    expect(getMusicState().zone).toBe("cinderback");
    expect(getMusicState().track?.filename).toBe("r2-cataclysm-ash-throne.mp3");

    // Advance to Region 3 (Underglow)
    activeHere = makeHere("Underglow", { x: 0, y: 0 });
    beginHarnessPass();
    MapCardType(worldTree.props);
    await flushMicrotasks();
    expect(getMusicState().zone).toBe("underglow");
    expect(getMusicState().track?.filename).toBe("r3-forgotten-stars-waltz.mp3");

    // Enter wild PvE BattleScreen: MapCard unmounts, BattleScreen mounts in the same React commit
    // -> switches cleanly from calm exploration music into upbeat heroic battle theme ("Blades of Awakening")!
    const mapCleanups = hookHarness.effects.splice(0);
    for (const slot of mapCleanups) slot.cleanup?.();

    beginHarnessPass();
    BattleScreen({ view: sampleBattleView, onLeave: () => {} });
    await flushMicrotasks();

    expect(getMusicState()).toMatchObject({
      zone: "battle",
      trackIndex: 0,
      playing: true,
      lastRegionZone: "underglow",
    });
    expect(getMusicState().track?.filename).toBe("battle-wild-clash.mp3");
    expect(getMusicState().track?.title).toBe("Blades of Awakening");

    // Re-rendering the same wild battle does NOT restart the battle track
    const audio = MockHtmlAudio.instances[0];
    audio.currentTime = 24;
    const playCountBeforeRerender = audio.playCount;
    beginHarnessPass();
    BattleScreen({ view: sampleBattleView, onLeave: () => {} });
    await flushMicrotasks();
    expect(audio.currentTime).toBe(24);
    expect(audio.playCount).toBe(playCountBeforeRerender);

    // Entering a Boss fight switches into the dramatic boss/colosseum theme ("Throne of the Ancients")!
    const bossBattleView: FightView = {
      ...sampleBattleView,
      kind: "boss",
    };
    beginHarnessPass();
    BattleScreen({ view: bossBattleView, onLeave: () => {} });
    await flushMicrotasks();
    expect(getMusicState().zone).toBe("pvp");
    expect(getMusicState().track?.filename).toBe("battle-boss-duel.mp3");
    expect(getMusicState().track?.title).toBe("Throne of the Ancients");

    // Leaving battle returns smoothly to the region's 3-song exploration rotation (Underglow)!
    const battleCleanups = hookHarness.effects.splice(0);
    for (const slot of battleCleanups) slot.cleanup?.();

    beginHarnessPass();
    MapCardType(worldTree.props);
    await flushMicrotasks();
    expect(getMusicState().zone).toBe("underglow");
    expect(getMusicState().track?.filename).toBe("r3-forgotten-stars-waltz.mp3");
  });

  test("PvpMatch plays dramatic Throne of the Ancients Colosseum duel theme and restores cleanly on unmount", async () => {
    const mockWin = new MockWindowTarget();
    mockWin.Audio = MockHtmlAudio;
    setGlobalWindow(mockWin);

    // Simulate Game holding Wakeshore beneath PvpMatch
    const releaseBase = ancestraMusic.claimZone("wakeshore");
    await flushMicrotasks();
    expect(getMusicState().zone).toBe("wakeshore");

    // Mount PvpMatch -> switches immediately to "pvp" (Throne of the Ancients)
    hookHarness.active = true;
    beginHarnessPass();
    PvpMatch({ view: MATCH_NOT_STARTED, now: NOW });
    await flushMicrotasks();

    expect(getMusicState()).toMatchObject({
      zone: "pvp",
      trackIndex: 0,
      playing: true,
      lastRegionZone: "wakeshore",
    });
    expect(getMusicState().track?.filename).toBe("battle-boss-duel.mp3");
    expect(getMusicState().track?.title).toBe("Throne of the Ancients");

    // Unmount PvpMatch -> smoothly restores underlying Wakeshore region music!
    resetHookHarness();
    await flushMicrotasks();
    expect(getMusicState().zone).toBe("wakeshore");
    expect(getMusicState().track?.filename).toBe("r1-waterwheel-grove.mp3");

    releaseBase();
    await flushMicrotasks();
  });

  test("Game maintains last active region soundtrack across non-world tabs and cleans up on sign-out", async () => {
    const mockWin = new MockWindowTarget();
    mockWin.Audio = MockHtmlAudio;
    setGlobalWindow(mockWin);
    setGlobalDocument({
      visibilityState: "visible",
      addEventListener: () => {},
      removeEventListener: () => {},
    });

    let authenticated = true;
    let hereAnswer: ReturnType<typeof makeHere> | undefined = makeHere("Cinderback", { x: 0, y: 1 });
    vi.mocked(useConvexAuth).mockImplementation(() => ({
      isLoading: false,
      isAuthenticated: authenticated,
      isRefreshing: false,
    }));
    vi.mocked(useQuery).mockImplementation(((question: FunctionReference<"query">, args?: unknown) => {
      if (args === "skip") return undefined;
      const name = getFunctionName(question);
      if (name === "players:me") {
        return authenticated ? { displayName: "Jasper", day: "2026-12-28", energy: 100 } : undefined;
      }
      if (name === "walk:here") return hereAnswer;
      return undefined;
    }) as typeof useQuery);

    // Signed in on Tasks (non-world tab): maintains player's active region soundtrack (Cinderback)
    hookHarness.active = true;
    beginHarnessPass();
    Game({ initialScreen: "tasks" });
    await flushMicrotasks();
    expect(getMusicState().zone).toBe("cinderback");
    expect(getMusicState().playing).toBe(true);

    // Even if walk:here transiently reloads while switching tabs, Game keeps Cinderback alive
    hereAnswer = undefined;
    beginHarnessPass();
    Game({ initialScreen: "team" });
    await flushMicrotasks();
    expect(getMusicState().zone).toBe("cinderback");

    // On sign-out, Game releases its region claim cleanly so music stops (or yields to SignInScreen)
    authenticated = false;
    beginHarnessPass();
    Game({ initialScreen: "tasks" });
    await flushMicrotasks();
    expect(getMusicState().zone).toBeNull();
    expect(getMusicState().playing).toBe(false);
  });
});
