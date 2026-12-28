// Shared TypeScript contract for Project Ancestra's zero-dependency Web Audio Engine (#480).
// Pure client-side procedural synthesis: SSR/jsdom safe, persistent mute/volume, zero external MP3s.

export type AudioClassId =
  | "emberoth"
  | "gravorn"
  | "thalune"
  | "zephyrn"
  | "noctharn"
  | "briaroth"
  | "wanderyn";

export type AmbientSceneId = "none" | "wakeshore" | "cinderback" | "underglow" | "pvp_colosseum";

export interface AudioStateSnapshot {
  muted: boolean;
  volume: number; // 0..1
  ambientEnabled: boolean;
  activeScene: AmbientSceneId;
  unlocked: boolean;
}

export interface AudioBus {
  /** Lazily create/resume AudioContext on first user gesture; returns null safely in jsdom/SSR or when muted. */
  ensureContext(): AudioContext | null;
  /** Master output GainNode (routed through gentle warm limiter/filter) or null when unavailable. */
  getMasterNode(): GainNode | null;
  /** Soft ambient bed GainNode (attenuated separately from UI/card foley) or null when unavailable. */
  getAmbientNode(): GainNode | null;
  /** Whether SFX playback is currently permitted (not muted and AudioContext available). */
  canPlaySfx(): boolean;
  /** Whether ambient playback is currently permitted. */
  canPlayAmbient(): boolean;
  getState(): AudioStateSnapshot;
  setMuted(muted: boolean): void;
  toggleMuted(): boolean;
  setVolume(volume: number): void;
  setAmbientEnabled(enabled: boolean): void;
  subscribe(listener: (state: AudioStateSnapshot) => void): () => void;
}
