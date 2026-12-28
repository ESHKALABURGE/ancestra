// Screen-level procedural Web Audio wiring helpers for Project Ancestra (#527).
// Connects the #484 procedural Web Audio engine cleanly to Game, WorldScreen, BattleScreen, CaptureStep, and PvpMatch.
// Zero external dependencies; completely SSR/jsdom safe when AudioContext or window is absent.

import { useEffect } from "react";
import { registerSkillCardAudioHooks, type SkillCardAudioHooks } from "../SkillCard";
import { ancestraAudio } from "./audioEngine";
import type { BattleOutcomeResult } from "./battleAudio";
import { playCardDisabled, playCardHover, playCardSelect } from "./cardFoley";
import type { AmbientSceneId, AudioBus } from "./types";

/**
 * Builds the global SkillCard audio hook set backed by #484 elemental card foley:
 * - Hovering an enabled card plays the pentatonic parchment brush + marimba ping.
 * - Pressing an enabled card plays the shrine wood clack + root-class elemental signature (+ EX shimmer).
 * - Pressing a disabled/cooldown card plays the muted double cedar knock.
 */
export function createDefaultSkillCardAudioHooks(): SkillCardAudioHooks {
  return {
    onHover: (info) => {
      if (info.disabled) return;
      playCardHover(info.index, info.rootClassId, info.ex);
    },
    onPress: (info) => {
      playCardSelect(info.rootClassId, info.ex);
    },
    onDisabledPress: () => {
      playCardDisabled();
    },
  };
}

/**
 * Attaches capture-phase passive pointerdown and keydown listeners on window to unlock the audio bus
 * cleanly on the first user gesture, detaching automatically once unlocked, when AudioContext is
 * unavailable, or when the returned cleanup callback runs on unmount.
 */
export function attachAudioGestureUnlock(bus: AudioBus = ancestraAudio): () => void {
  if (typeof window === "undefined" || typeof window.addEventListener !== "function") {
    return () => {};
  }
  if (bus.getState().unlocked) {
    return () => {};
  }

  let active = true;
  let unsubscribeBus: (() => void) | null = null;

  const cleanup = (): void => {
    if (!active) return;
    active = false;
    unsubscribeBus?.();
    unsubscribeBus = null;
    try {
      window.removeEventListener("pointerdown", onGesture, true);
      window.removeEventListener("keydown", onGesture, true);
    } catch {
      // Ignore cleanup failures in non-standard window targets.
    }
  };

  const onGesture = (): void => {
    const state = bus.getState();
    if (state.unlocked) {
      cleanup();
      return;
    }
    if (state.muted) {
      // Stay dormant while muted; unmuting unlocks inside that toggle click gesture.
      return;
    }
    const ctx = bus.ensureContext();
    if (!ctx || ctx.state === "running") {
      cleanup();
    }
  };

  try {
    unsubscribeBus = bus.subscribe((state) => {
      if (state.unlocked) {
        cleanup();
      }
    });
    window.addEventListener("pointerdown", onGesture, { capture: true, passive: true });
    window.addEventListener("keydown", onGesture, { capture: true, passive: true });
  } catch {
    cleanup();
    return () => {};
  }

  return cleanup;
}

/**
 * Mounts global SkillCard foley hooks and first-gesture audio unlock once for the live game tree,
 * tearing both down cleanly on unmount.
 */
export function useGlobalAudioWiring(bus: AudioBus = ancestraAudio): void {
  useEffect(() => {
    const unregisterSkillCards = registerSkillCardAudioHooks(createDefaultSkillCardAudioHooks());
    const detachUnlock = attachAudioGestureUnlock(bus);
    return () => {
      unregisterSkillCards();
      detachUnlock();
    };
  }, [bus]);
}

/** Maps a WorldScreen BiomeId to its matching procedural ambient soundscape. */
export function resolveWorldAmbientScene(
  biome: "region-1" | "region-2" | "locked-region" | null | undefined,
): AmbientSceneId {
  switch (biome) {
    case "region-1":
      return "wakeshore";
    case "region-2":
      return "cinderback";
    case "locked-region":
      return "underglow";
    default:
      return "none";
  }
}

/** Maps a PvE battle encounter result to its procedural outcome stinger, if any. */
export function resolveBattleOutcomeAudio(
  result: "win" | "loss" | "fled" | null | undefined,
): BattleOutcomeResult | null {
  switch (result) {
    case "win":
      return "victory";
    case "loss":
      return "defeat";
    case "fled":
      return "escaped";
    default:
      return null;
  }
}

/** Maps a PvP match result winner flag to its procedural outcome stinger, if any. */
export function resolvePvpOutcomeAudio(youWon: boolean | null | undefined): BattleOutcomeResult | null {
  if (youWon === true) return "victory";
  if (youWon === false) return "defeat";
  return null;
}
