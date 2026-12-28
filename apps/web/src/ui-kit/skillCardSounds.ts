// What every skill card plays, set once for the whole game. Apart from the card, so that setting it does not load the card.
import type { CreatureClassId } from "./creatureRegistry";

export interface SkillCardAudioInfo {
  index: number;
  rootClassId: CreatureClassId;
  ex: boolean;
  disabled: boolean;
}

export interface SkillCardAudioHooks {
  onHover?: (info: SkillCardAudioInfo) => void;
  onPress?: (info: SkillCardAudioInfo) => void;
  onDisabledPress?: (info: SkillCardAudioInfo) => void;
}

let globalSkillCardAudioHooks: SkillCardAudioHooks | null = null;

/**
 * Registers global default audio hooks for every interactive SkillCard across PvE, PvP, and Team.
 * Returns a cleanup callback that unregisters only if this hook set is still active.
 */
export function registerSkillCardAudioHooks(hooks: SkillCardAudioHooks | null): () => void {
  globalSkillCardAudioHooks = hooks;
  return () => {
    if (globalSkillCardAudioHooks === hooks) {
      globalSkillCardAudioHooks = null;
    }
  };
}

/** Returns the currently registered global SkillCard audio hooks, if any. */
export function getSkillCardAudioHooks(): SkillCardAudioHooks | null {
  return globalSkillCardAudioHooks;
}
