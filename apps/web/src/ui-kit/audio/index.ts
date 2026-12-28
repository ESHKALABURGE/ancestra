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
  isMuted,
  subscribeAudio,
  setActiveScene,
  createNoiseBuffer,
  type NoiseColor,
  type CreateAudioBusOptions,
} from "./audioEngine";

export {
  MUSIC_PLAYLISTS,
  MUSIC_ZONE_LABELS,
  ALL_MUSIC_TRACKS,
  isMusicZoneId,
  isRegionMusicZoneId,
  resolveMusicZoneForRegion,
  type MusicZoneId,
  type RegionMusicZoneId,
  type MusicTrack,
  type RegionMusicInput,
} from "./musicTracks";

export {
  DEFAULT_MUSIC_VOLUME,
  ancestraMusic,
  createMusicPlayer,
  setMusicZone,
  stopMusic,
  nextMusicTrack,
  getMusicState,
  subscribeMusicState,
  useMusicState,
  useZoneMusic,
  type HtmlAudioLike,
  type MusicStateSnapshot,
  type MusicPlayer,
  type CreateMusicPlayerOptions,
} from "./musicPlayer";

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

export { playFall, playFightSound, playHurt, playMoment, playMove, prepareMove, type Move, type MoveTiming } from "./fightSounds";
export { soundEffects, type FightSound, type SkillSoundOf, type SoundEffect, type SoundPart } from "./skillSound";
export type { MomentSound } from "./momentSound";
