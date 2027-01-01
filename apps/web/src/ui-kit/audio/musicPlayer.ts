// HTML5 <audio> soundtrack playlist engine and React hooks for Project Ancestra (#494).
// Supports looping Sign-In opening theme, 3-song rotating region playlists, full audioEngine mute/volume sync,
// browser autoplay gesture unlock, seamless World <-> Battle continuity, and SSR/jsdom safety.

import { useEffect, useSyncExternalStore } from "react";
import { ancestraAudio, UNLOCK_GESTURES } from "./audioEngine";
import {
  isRegionMusicZoneId,
  MUSIC_PLAYLISTS,
  type MusicTrack,
  type MusicZoneId,
  type RegionMusicZoneId,
} from "./musicTracks";
import { isPageHidden, watchPageSight } from "./pageSight";
import type { AudioBus, AudioStateSnapshot } from "./types";
import { picture } from "../pictures";

/** Balanced default music level relative to master volume so UI and battle SFX stay crisp on top. */
export const DEFAULT_MUSIC_VOLUME = 0.42;

/** Minimal browser HTMLAudioElement subset required by the soundtrack player (SSR/jsdom/mock safe). */
export interface HtmlAudioLike {
  src: string;
  loop: boolean;
  muted: boolean;
  volume: number;
  currentTime: number;
  preload?: string;
  paused?: boolean;
  play(): Promise<void> | void;
  pause(): void;
  addEventListener(type: string, listener: () => void): void;
  removeEventListener(type: string, listener: () => void): void;
}

export interface MusicStateSnapshot {
  /** Active soundtrack zone, or null when music is stopped. */
  readonly zone: MusicZoneId | null;
  /** Zero-based index of the active track inside MUSIC_PLAYLISTS[zone]. */
  readonly trackIndex: number;
  /** Active track descriptor, or null when music is stopped. */
  readonly track: MusicTrack | null;
  /** True while the HTML5 audio element is actively playing. */
  readonly playing: boolean;
  /** True when autoplay was blocked before the first user gesture and playback is queued to unlock. */
  readonly awaitingGesture: boolean;
  /** Mirrors the paired audioEngine bus mute state. */
  readonly muted: boolean;
  /** Effective output gain applied to the audio element (0..1). */
  readonly volume: number;
  /** Most recently entered gameplay region music zone, preserved across non-world tabs. */
  readonly lastRegionZone: RegionMusicZoneId | null;
}

export interface CreateMusicPlayerOptions {
  /** Shared audioEngine bus to follow for mute and master volume (defaults to ancestraAudio). */
  bus?: AudioBus;
  /** Custom audio element factory for deterministic tests (defaults to browser global Audio). */
  createAudio?: () => HtmlAudioLike | null;
  /** Music level multiplier relative to master volume (defaults to DEFAULT_MUSIC_VOLUME). */
  musicVolume?: number;
  /** Attach one-shot window pointerdown/keydown unlock listeners if autoplay is blocked (defaults to true). */
  autoBindUnlock?: boolean;
}

export interface MusicPlayer {
  setMusicZone(zone: MusicZoneId): void;
  stopMusic(): void;
  nextMusicTrack(): void;
  getMusicState(): MusicStateSnapshot;
  subscribeMusicState(listener: (state: MusicStateSnapshot) => void): () => void;
  /** Internal React hook helper: claims a zone on mount and reconciles cleanly on unmount. */
  claimZone(zone: MusicZoneId): () => void;
  /** Tear down subscriptions, listeners, and any active audio element (useful for test cleanup). */
  dispose(): void;
}

type AudioCtor = new () => HtmlAudioLike;

interface ZoneClaim {
  id: number;
  zone: MusicZoneId;
}

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_MUSIC_VOLUME;
  return Math.min(1, Math.max(0, value));
}

function safeCall(fn: () => void): void {
  try {
    fn();
  } catch {
    // Ignore non-fatal audio element errors in restricted browsers or minimal mocks.
  }
}

function createDefaultBrowserAudio(): HtmlAudioLike | null {
  const candidates: unknown[] = [];

  if (typeof window !== "undefined") {
    candidates.push((window as Window & { Audio?: AudioCtor }).Audio);
  }
  if (typeof globalThis !== "undefined") {
    candidates.push((globalThis as typeof globalThis & { Audio?: AudioCtor }).Audio);
  }

  for (const candidate of candidates) {
    if (typeof candidate === "function") {
      try {
        const audio = new (candidate as AudioCtor)();
        // Nothing is fetched before it plays: a browser asks for the song only when it may play it.
        audio.preload = "none";
        return audio;
      } catch {
        return null;
      }
    }
  }

  return null;
}

function isSoundToggleTarget(target: EventTarget | null | undefined): boolean {
  if (!target || typeof target !== "object") return false;
  const element = target as { closest?: (selector: string) => unknown };
  try {
    return typeof element.closest === "function" && Boolean(element.closest(".anc-sound-toggle"));
  } catch {
    return false;
  }
}

/**
 * Create a self-contained HTML5 soundtrack playlist player synced to an Ancestra AudioBus.
 * Safe in SSR, Node, jsdom, and browsers with strict autoplay policies.
 */
export function createMusicPlayer(options: CreateMusicPlayerOptions = {}): MusicPlayer {
  const bus = options.bus ?? ancestraAudio;
  const audioFactory = options.createAudio ?? createDefaultBrowserAudio;
  const musicVolume = clamp01(options.musicVolume ?? DEFAULT_MUSIC_VOLUME);
  const autoBindUnlock = options.autoBindUnlock ?? true;

  const computeEffectiveVolume = (masterVolume: number): number => clamp01(masterVolume * musicVolume);

  const initialBusState = bus.getState();
  let snapshot: MusicStateSnapshot = Object.freeze({
    zone: null,
    trackIndex: 0,
    track: null,
    playing: false,
    awaitingGesture: false,
    muted: initialBusState.muted,
    volume: computeEffectiveVolume(initialBusState.volume),
    lastRegionZone: null,
  });

  const listeners = new Set<(state: MusicStateSnapshot) => void>();
  const claims: ZoneClaim[] = [];
  let nextClaimId = 1;
  let reconcileToken = 0;
  let playAttemptId = 0;

  let audioEl: HtmlAudioLike | null = null;
  let loadedSrc: string | null = null;
  let unlockAttached = false;
  let disposed = false;
  /** Whether a song was ever heard since the page was opened. Before that, only a touch may start one. */
  let wasHeard = false;

  function notify(): void {
    const current = snapshot;
    for (const listener of [...listeners]) {
      listener(current);
    }
  }

  function updateSnapshot(patch: Partial<MusicStateSnapshot>): boolean {
    const nextZone = patch.zone !== undefined ? patch.zone : snapshot.zone;
    const nextTrackIndex = patch.trackIndex !== undefined ? patch.trackIndex : snapshot.trackIndex;
    const nextTrack = patch.track !== undefined ? patch.track : snapshot.track;
    const nextPlaying = patch.playing !== undefined ? patch.playing : snapshot.playing;
    const nextAwaitingGesture = patch.awaitingGesture !== undefined ? patch.awaitingGesture : snapshot.awaitingGesture;
    const nextMuted = patch.muted !== undefined ? patch.muted : snapshot.muted;
    const nextVolume = patch.volume !== undefined ? patch.volume : snapshot.volume;
    const nextLastRegionZone = patch.lastRegionZone !== undefined ? patch.lastRegionZone : snapshot.lastRegionZone;

    if (
      nextZone === snapshot.zone &&
      nextTrackIndex === snapshot.trackIndex &&
      nextTrack === snapshot.track &&
      nextPlaying === snapshot.playing &&
      nextAwaitingGesture === snapshot.awaitingGesture &&
      nextMuted === snapshot.muted &&
      nextVolume === snapshot.volume &&
      nextLastRegionZone === snapshot.lastRegionZone
    ) {
      return false;
    }

    snapshot = Object.freeze({
      zone: nextZone,
      trackIndex: nextTrackIndex,
      track: nextTrack,
      playing: nextPlaying,
      awaitingGesture: nextAwaitingGesture,
      muted: nextMuted,
      volume: nextVolume,
      lastRegionZone: nextLastRegionZone,
    });
    notify();
    return true;
  }

  const handleUnlockGesture = (event?: Event): void => {
    if (disposed) {
      detachUnlockListeners();
      return;
    }
    if (event && isSoundToggleTarget(event.target)) {
      // Let SoundToggleButton's own click handler mute or unmute cleanly without a brief pre-click blip.
      return;
    }
    detachUnlockListeners();
    const busState = bus.getState();
    if (busState.muted || !snapshot.zone || !snapshot.track) {
      updateSnapshot({ awaitingGesture: false });
      return;
    }
    attemptPlay();
  };

  function detachUnlockListeners(): void {
    if (!unlockAttached) return;
    unlockAttached = false;
    if (typeof window === "undefined" || typeof window.removeEventListener !== "function") {
      return;
    }
    safeCall(() => {
      for (const gesture of UNLOCK_GESTURES) window.removeEventListener(gesture, handleUnlockGesture, true);
    });
  }

  function attachUnlockListeners(): void {
    if (!autoBindUnlock || unlockAttached || disposed) return;
    if (typeof window === "undefined" || typeof window.addEventListener !== "function") {
      return;
    }
    unlockAttached = true;
    safeCall(() => {
      for (const gesture of UNLOCK_GESTURES) window.addEventListener(gesture, handleUnlockGesture, { capture: true, passive: true });
    });
  }

  const handleTrackEnded = (): void => {
    if (disposed || !snapshot.zone || bus.getState().muted) return;
    const playlist = MUSIC_PLAYLISTS[snapshot.zone];
    if (!playlist || playlist.length === 0) return;

    if (playlist.length === 1) {
      if (audioEl) {
        safeCall(() => {
          audioEl!.currentTime = 0;
        });
      }
      attemptPlay();
      return;
    }

    const nextIndex = (snapshot.trackIndex + 1) % playlist.length;
    loadTrackAt(snapshot.zone, nextIndex, true);
  };

  const handleTrackError = (): void => {
    if (disposed) return;
    updateSnapshot({ playing: false });
  };

  /** The play button on a locked phone can start the song as well. Out of sight it stays silent. */
  const handlePlay = (): void => {
    if (isPageHidden()) safeCall(() => audioEl?.pause());
  };

  function releaseAudioElement(): void {
    if (!audioEl) return;
    const current = audioEl;
    audioEl = null;
    loadedSrc = null;
    safeCall(() => {
      current.removeEventListener("ended", handleTrackEnded);
      current.removeEventListener("error", handleTrackError);
      current.removeEventListener("play", handlePlay);
      current.pause();
    });
    safeCall(() => {
      current.currentTime = 0;
    });
    safeCall(() => {
      current.src = "";
    });
  }

  function ensureAudioElement(): HtmlAudioLike | null {
    if (audioEl) return audioEl;
    const created = audioFactory();
    if (!created) return null;
    audioEl = created;
    safeCall(() => {
      created.addEventListener("ended", handleTrackEnded);
      created.addEventListener("error", handleTrackError);
      created.addEventListener("play", handlePlay);
    });
    return created;
  }

  function attemptPlay(): void {
    if (disposed || !snapshot.zone || !snapshot.track) return;
    const busState = bus.getState();
    const vol = computeEffectiveVolume(busState.volume);

    if (busState.muted) {
      updateSnapshot({ muted: true, playing: false, awaitingGesture: false, volume: vol });
      return;
    }

    if (isPageHidden()) {
      // The song comes when the page is back, or with the first touch if there was none yet.
      updateSnapshot({ muted: false, playing: false, awaitingGesture: !wasHeard, volume: vol });
      if (!wasHeard) attachUnlockListeners();
      return;
    }

    const el = ensureAudioElement();
    if (!el) {
      updateSnapshot({ muted: false, playing: false, awaitingGesture: false, volume: vol });
      return;
    }

    const playlist = MUSIC_PLAYLISTS[snapshot.zone];
    const shouldLoop = playlist.length <= 1;
    if (loadedSrc !== snapshot.track.src) {
      safeCall(() => {
        el.loop = shouldLoop;
        el.src = picture(snapshot.track!.src);
      });
      safeCall(() => {
        el.currentTime = 0;
      });
      loadedSrc = snapshot.track.src;
    } else {
      safeCall(() => {
        el.loop = shouldLoop;
      });
    }

    safeCall(() => {
      el.muted = false;
      el.volume = vol;
    });

    const attemptId = ++playAttemptId;

    try {
      const result = el.play();
      if (result && typeof result.then === "function") {
        void result.then(
          () => {
            if (disposed || attemptId !== playAttemptId || bus.getState().muted || !snapshot.zone) {
              if (audioEl && (bus.getState().muted || !snapshot.zone || disposed)) {
                safeCall(() => {
                  audioEl!.pause();
                });
              }
              return;
            }
            detachUnlockListeners();
            wasHeard = true;
            updateSnapshot({ muted: false, playing: true, awaitingGesture: false, volume: vol });
          },
          () => {
            if (disposed || attemptId !== playAttemptId || bus.getState().muted || !snapshot.zone) {
              return;
            }
            updateSnapshot({ muted: false, playing: false, awaitingGesture: true, volume: vol });
            attachUnlockListeners();
          },
        );
      } else {
        detachUnlockListeners();
        wasHeard = true;
        updateSnapshot({ muted: false, playing: true, awaitingGesture: false, volume: vol });
      }
    } catch {
      if (disposed || attemptId !== playAttemptId) return;
      updateSnapshot({ muted: false, playing: false, awaitingGesture: true, volume: vol });
      attachUnlockListeners();
    }
  }

  function loadTrackAt(zone: MusicZoneId, index: number, autoPlay: boolean): void {
    const playlist = MUSIC_PLAYLISTS[zone];
    if (!playlist || playlist.length === 0) return;

    const safeIndex = ((index % playlist.length) + playlist.length) % playlist.length;
    const track = playlist[safeIndex];
    const busState = bus.getState();
    const vol = computeEffectiveVolume(busState.volume);
    const shouldLoop = playlist.length <= 1;

    playAttemptId += 1;
    detachUnlockListeners();

    updateSnapshot({
      zone,
      trackIndex: safeIndex,
      track,
      playing: false,
      awaitingGesture: false,
      muted: busState.muted,
      volume: vol,
      lastRegionZone: isRegionMusicZoneId(zone) ? zone : snapshot.lastRegionZone,
    });

    const el = ensureAudioElement();
    if (!el) return;

    safeCall(() => {
      el.pause();
      el.loop = shouldLoop;
      el.src = picture(track.src);
      el.muted = busState.muted;
      el.volume = vol;
    });
    safeCall(() => {
      el.currentTime = 0;
    });
    loadedSrc = track.src;

    if (autoPlay && !busState.muted) {
      attemptPlay();
    }
  }

  function setMusicZone(zone: MusicZoneId): void {
    if (disposed) return;
    const playlist = MUSIC_PLAYLISTS[zone];
    if (!playlist || playlist.length === 0) return;

    reconcileToken += 1;

    if (snapshot.zone === zone && snapshot.track !== null) {
      // Already in this zone: keep the current song playing seamlessly without restarting!
      const busState = bus.getState();
      const vol = computeEffectiveVolume(busState.volume);
      if (busState.muted) {
        updateSnapshot({ muted: true, playing: false, awaitingGesture: false, volume: vol });
        return;
      }
      if (!snapshot.playing && !snapshot.awaitingGesture) {
        attemptPlay();
      } else if (audioEl) {
        safeCall(() => {
          audioEl!.muted = false;
          audioEl!.volume = vol;
        });
        updateSnapshot({ muted: false, volume: vol });
      }
      return;
    }

    loadTrackAt(zone, 0, true);
  }

  function stopMusic(): void {
    reconcileToken += 1;
    playAttemptId += 1;
    detachUnlockListeners();
    releaseAudioElement();

    const busState = bus.getState();
    updateSnapshot({
      zone: null,
      trackIndex: 0,
      track: null,
      playing: false,
      awaitingGesture: false,
      muted: busState.muted,
      volume: computeEffectiveVolume(busState.volume),
    });
  }

  function nextMusicTrack(): void {
    if (disposed || !snapshot.zone) return;
    const playlist = MUSIC_PLAYLISTS[snapshot.zone];
    if (!playlist || playlist.length === 0) return;

    const nextIndex = playlist.length === 1 ? 0 : (snapshot.trackIndex + 1) % playlist.length;
    loadTrackAt(snapshot.zone, nextIndex, true);
  }

  function getMusicState(): MusicStateSnapshot {
    return snapshot;
  }

  function subscribeMusicState(listener: (state: MusicStateSnapshot) => void): () => void {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }

  function claimZone(zone: MusicZoneId): () => void {
    const id = nextClaimId;
    nextClaimId += 1;
    reconcileToken += 1;
    claims.push({ id, zone });
    setMusicZone(zone);

    let released = false;
    return () => {
      if (released) return;
      released = true;

      const idx = claims.findIndex((entry) => entry.id === id);
      if (idx !== -1) {
        claims.splice(idx, 1);
      }

      // Defer reconciliation to a microtask so same-commit transitions (such as World <-> Battle
      // in the same region) keep the active song playing with zero restart or glitch.
      const token = ++reconcileToken;
      const reconcile = (): void => {
        if (disposed || token !== reconcileToken) return;
        const fallback = claims[claims.length - 1];
        if (fallback) {
          setMusicZone(fallback.zone);
        } else {
          stopMusic();
        }
      };

      if (typeof queueMicrotask === "function") {
        queueMicrotask(reconcile);
      } else {
        void Promise.resolve().then(reconcile);
      }
    };
  }

  const handleBusChange = (audioState: AudioStateSnapshot): void => {
    if (disposed) return;
    const vol = computeEffectiveVolume(audioState.volume);

    if (audioState.muted) {
      playAttemptId += 1;
      detachUnlockListeners();
      if (audioEl) {
        safeCall(() => {
          audioEl!.muted = true;
          audioEl!.pause();
        });
      }
      updateSnapshot({ muted: true, playing: false, awaitingGesture: false, volume: vol });
      return;
    }

    if (audioEl) {
      safeCall(() => {
        audioEl!.muted = false;
        audioEl!.volume = vol;
      });
    }
    updateSnapshot({ muted: false, volume: vol });

    if (snapshot.zone && snapshot.track && !snapshot.playing) {
      attemptPlay();
    }
  };

  let unsubscribeBus: (() => void) | null = null;
  safeCall(() => {
    if (typeof bus.subscribe === "function") {
      unsubscribeBus = bus.subscribe(handleBusChange);
    }
  });

  /** Out of sight the song stops where it is. Back in sight it goes on from there, if it was on. */
  const stopWatchingPage = watchPageSight((hidden) => {
    if (disposed) return;
    if (hidden) {
      // A song that was just asked for must not start now either.
      playAttemptId += 1;
      safeCall(() => audioEl?.pause());
      updateSnapshot({ playing: false });
    } else if (snapshot.zone && snapshot.track && !snapshot.playing && !snapshot.awaitingGesture) {
      attemptPlay();
    }
  });

  function dispose(): void {
    if (disposed) return;
    disposed = true;
    stopWatchingPage();
    claims.length = 0;
    unsubscribeBus?.();
    unsubscribeBus = null;
    stopMusic();
    listeners.clear();
  }

  return {
    setMusicZone,
    stopMusic,
    nextMusicTrack,
    getMusicState,
    subscribeMusicState,
    claimZone,
    dispose,
  };
}

/** Singleton HTML5 soundtrack playlist player shared across Project Ancestra screens. */
export const ancestraMusic: MusicPlayer = createMusicPlayer();

/** Start or switch to a soundtrack zone ("signin", "wakeshore", "cinderback", "underglow", "battle", or "pvp"). */
export function setMusicZone(zone: MusicZoneId): void {
  ancestraMusic.setMusicZone(zone);
}

/** Stop active soundtrack playback cleanly and release listeners. */
export function stopMusic(): void {
  ancestraMusic.stopMusic();
}

/** Advance to the next track in the current zone's looping playlist. */
export function nextMusicTrack(): void {
  ancestraMusic.nextMusicTrack();
}

/** Return the current immutable soundtrack state snapshot. */
export function getMusicState(): MusicStateSnapshot {
  return ancestraMusic.getMusicState();
}

/** Subscribe to live soundtrack state snapshots. */
export function subscribeMusicState(listener: (state: MusicStateSnapshot) => void): () => void {
  return ancestraMusic.subscribeMusicState(listener);
}

/** React 19 concurrent-safe hook returning live soundtrack state snapshots. */
export function useMusicState(player: MusicPlayer = ancestraMusic): MusicStateSnapshot {
  return useSyncExternalStore(player.subscribeMusicState, player.getMusicState, player.getMusicState);
}

/**
 * React hook that claims a soundtrack zone while mounted and reconciles cleanly on unmount.
 * Passing null or undefined holds no claim (useful while world region data is still loading).
 */
export function useZoneMusic(
  zone: MusicZoneId | null | undefined,
  player: MusicPlayer = ancestraMusic,
): void {
  useEffect(() => {
    if (!zone) return;
    return player.claimZone(zone);
  }, [zone, player]);
}
