// Public entrypoint for Project Ancestra's zero-dependency Procedural Web Audio Engine (#480).
// Pure client-side Web Audio API synthesis: warm studio bus, elemental card foley, biome/PvP soundscapes, and match cues.

export type { AudioClassId, AmbientSceneId, AudioStateSnapshot, AudioBus } from "./types";

export {
  AUDIO_STORAGE_KEY,
  DEFAULT_MASTER_VOLUME,
  DEFAULT_AMBIENT_GAIN,
  WARMTH_LOWPASS_HZ,
  ancestraAudio,
  createAudioBus,
  useAudioState,
  setActiveScene,
  createNoiseBuffer,
  type NoiseColor,
  type CreateAudioBusOptions,
} from "./audioEngine";

export {
  SoundToggleButton,
  playWelcomeChime,
  type SoundToggleButtonProps,
} from "./SoundToggleButton";

export {
  playCardHover,
  playCardSelect,
  playCardDisabled,
  playMysteryInspect,
  playUiClick,
  resetCardFoleyDebounce,
  type UiClickVariant,
} from "./cardFoley";

export {
  AMBIENT_CROSSFADE_SECONDS,
  startAmbientScene,
  stopAmbientScene,
  getActiveAmbientScene,
  useAmbientScene,
  playTurnStart,
  playTargetLock,
  playCountdownTick,
  playBattleOutcome,
  playCapturePulse,
  type BattleOutcomeResult,
} from "./battleAudio";

export {
  createDefaultSkillCardAudioHooks,
  attachAudioGestureUnlock,
  useGlobalAudioWiring,
  resolveWorldAmbientScene,
  resolveBattleOutcomeAudio,
  resolvePvpOutcomeAudio,
} from "./screenWiring";
