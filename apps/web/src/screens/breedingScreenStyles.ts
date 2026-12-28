// Standalone Daylight Shrine Breeding Nest Incubator & Genetic Pairing styles (#117, #173, D-82, D-83).
import { useEffect, useLayoutEffect } from "react";
import {
  breakpoints,
  DEFAULT_CLASS_PARTS,
  isRootClassId,
  lookupSkillVisual,
  MIN_TAP_TARGET,
  type CreaturePartSlot,
  type CreatureSpritePart,
} from "../ui-kit";

const useIsomorphicLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;
const STYLE_ELEMENT_ID = "anc-breeding-screens-css";
const ink = "var(--anc-color-ink)";

/** Widest phone viewport for BreedingScreen: matches ui-kit PHONE_MAX_WIDTH (screens.md section 1, #173). */
export const BREEDING_PHONE_MAX_WIDTH = `${breakpoints.tablet - 0.02}px`;

const WANDERYN_DEFAULT_PARTS: readonly CreatureSpritePart[] = [
  { skillId: "breath-plume", classId: "zephyrn", part: "crown" },
  { skillId: "spark-glance", classId: "emberoth", part: "eyes" },
  { skillId: "pebble-knuckles", classId: "gravorn", part: "arms" },
  { skillId: "seed-husk", classId: "briaroth", part: "mantle" },
  { skillId: "dew-trail", classId: "thalune", part: "tail" },
];

export function resolveBreedingCreatureParts(
  classId: string,
  parts: readonly { part: CreaturePartSlot; skillId: string; ex: boolean }[],
): CreatureSpritePart[] {
  const key = classId.trim().toLowerCase();
  const rootFallback = isRootClassId(key) ? key : null;
  if (parts.length === 0) {
    if (rootFallback) return DEFAULT_CLASS_PARTS[rootFallback].map((p) => ({ ...p }));
    if (key === "wanderyn") return WANDERYN_DEFAULT_PARTS.map((p) => ({ ...p }));
    return [];
  }
  return parts.map((entry) => {
    const visual = lookupSkillVisual(entry.skillId);
    if (visual) {
      return { skillId: visual.skillId, classId: visual.classId, part: visual.part, ex: entry.ex };
    }
    if (rootFallback) {
      const def = DEFAULT_CLASS_PARTS[rootFallback].find((p) => p.part === entry.part);
      if (def) return { ...def, ex: entry.ex };
    }
    return { skillId: entry.skillId, classId: key || "wanderyn", part: entry.part, ex: entry.ex };
  });
}

export const breedingScreenCss = `
.anc-brd-shell {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--anc-space-md);
  width: 100%;
  max-width: 100%;
  box-sizing: border-box;
}
.anc-brd-shell *,
.anc-brd-shell *::before,
.anc-brd-shell *::after {
  box-sizing: border-box;
}
.anc-brd-shell > * { min-width: 0; max-width: 100%; }
.anc-brd-shell > .anc-card + .anc-card { margin-top: 0; }
.anc-brd-shell .anc-button {
  touch-action: manipulation;
  -webkit-tap-highlight-color: transparent;
}
.anc-brd-shell > [role="status"]:empty { display: none; }
.anc-brd-shell > [role="status"]:not(:empty) {
  margin: 0;
  padding: var(--anc-space-sm) var(--anc-space-md);
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background: var(--anc-color-parchment-light);
  box-shadow: 0 3px 0 var(--anc-color-stone-shadow);
  font-weight: 700;
  overflow-wrap: anywhere;
}

.anc-brd-nests-head {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin: 0 0 var(--anc-space-md);
  padding: 4px 10px;
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background: var(--anc-color-parchment-light);
  font-family: var(--anc-font-pixel);
  font-size: 0.76rem;
  box-shadow: 0 2px 0 var(--anc-color-stone-shadow);
}

.anc-brd-nest-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--anc-space-sm);
}
@media (min-width: ${breakpoints.tablet}px) {
  .anc-brd-nest-grid {
    grid-template-columns: repeat(auto-fit, minmax(170px, 1fr));
  }
}
@media (min-width: 932px) {
  .anc-brd-nest-grid {
    grid-template-columns: repeat(5, minmax(0, 1fr));
  }
}

.anc-brd-nest {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  gap: 8px;
  padding: var(--anc-space-sm);
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background: linear-gradient(180deg, var(--anc-color-parchment-light) 0%, var(--anc-color-parchment-deep) 100%);
  box-shadow: inset 0 2px 0 rgba(255, 255, 255, 0.6), 0 3px 0 var(--anc-color-stone-shadow);
}
.anc-brd-nest--empty {
  background: linear-gradient(180deg, var(--anc-color-stone-light) 0%, var(--anc-color-stone) 100%);
  border-style: dashed;
  border-color: var(--anc-color-stone-dark);
}
.anc-brd-nest--incubating {
  border-color: var(--anc-color-timber);
  background: linear-gradient(180deg, #FFF7DF 0%, #F2DCB0 100%);
}
.anc-brd-nest--paused {
  border-style: dashed;
  border-color: var(--anc-color-stone-dark);
  background: linear-gradient(180deg, var(--anc-color-stone-light) 0%, #DFD5BE 100%);
}
.anc-brd-nest--hatched {
  border-color: var(--anc-color-gold-border);
  background: linear-gradient(180deg, #FFFCE6 0%, #FDE49B 100%);
  box-shadow: inset 0 0 0 2px var(--anc-color-ex-gleam), 0 4px 0 var(--anc-color-gold-border);
}
.anc-brd-nest__egg { display: block; image-rendering: pixelated; }
.anc-brd-nest--incubating .anc-brd-nest__egg { animation: anc-brd-egg-wobble 2.2s steps(4) infinite; }
.anc-brd-nest--hatched .anc-brd-nest__egg { animation: anc-brd-egg-glow 1.1s steps(2) infinite; }
.anc-brd-nest__text {
  margin: 0;
  font-size: 0.84rem;
  line-height: 1.4;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
}

.anc-brd-shell .anc-brd-pedestal {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
  align-items: center;
  gap: var(--anc-space-sm);
  padding: var(--anc-space-md);
  margin-bottom: var(--anc-space-md);
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background:
    radial-gradient(circle at 50% 45%, rgba(255, 225, 125, 0.42) 0%, transparent 55%),
    linear-gradient(180deg, #FBF2DA 0%, #E7D2A3 62%, #CFC09B 62%, #BBA984 100%);
  box-shadow: inset 0 2px 0 rgba(255, 255, 255, 0.65), 0 3px 0 var(--anc-color-stone-shadow);
}
.anc-brd-shell .anc-brd-pedestal__slot {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  width: 100%;
  min-width: 0;
  min-height: 204px;
  padding: var(--anc-space-xs);
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background: rgba(251, 243, 222, 0.72);
  box-shadow: inset 0 2px 0 rgba(255, 255, 255, 0.6);
}
.anc-brd-shell .anc-brd-pedestal__slot--empty {
  border-style: dashed;
  border-color: var(--anc-color-stone-dark);
  background: rgba(207, 198, 180, 0.42);
}
.anc-brd-shell .anc-brd-pedestal__slot--ex {
  border-color: var(--anc-color-gold-border);
  background:
    radial-gradient(circle at 50% 48%, rgba(255, 216, 77, 0.36) 0%, rgba(255, 252, 230, 0.88) 70%);
  box-shadow:
    inset 0 0 0 2px var(--anc-color-ex-gleam),
    0 0 12px rgba(255, 216, 77, 0.45);
}
.anc-brd-pedestal__ex-gem {
  position: absolute;
  top: 6px;
  right: 6px;
  z-index: 3;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 3px;
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background: linear-gradient(180deg, var(--anc-color-gold-bright) 0%, var(--anc-color-ex-gleam) 100%);
  color: ${ink};
  box-shadow: 0 2px 0 ${ink};
  pointer-events: none;
  animation: anc-brd-ex-pulse 1.4s steps(2) infinite;
}
.anc-brd-shell .anc-brd-pedestal__sprite {
  transform: scale(0.92);
  transform-origin: center;
}
.anc-brd-pedestal__rune {
  width: 34px;
  height: 34px;
  border: 2px dashed var(--anc-color-stone-dark);
  border-radius: 50%;
  opacity: 0.6;
}
.anc-brd-shell .anc-brd-pedestal__crest {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 52px;
  height: 52px;
  border: 2px solid ${ink};
  border-radius: 50%;
  background: linear-gradient(180deg, var(--anc-color-stone-light) 0%, var(--anc-color-stone) 100%);
  color: var(--anc-color-ink-soft);
  box-shadow: 0 3px 0 ${ink};
}
.anc-brd-shell .anc-brd-pedestal__crest--ready {
  background: linear-gradient(180deg, var(--anc-color-gold-bright) 0%, var(--anc-color-sunlight) 100%);
  color: ${ink};
  border-color: var(--anc-color-gold-border);
  box-shadow: 0 0 0 3px rgba(255, 225, 125, 0.65), 0 3px 0 ${ink};
}
.anc-brd-pair__summary { margin: 0 0 var(--anc-space-sm); font-family: var(--anc-font-heading); font-weight: 800; font-size: 1rem; }
.anc-brd-pair__cost {
  margin: 0 0 var(--anc-space-sm);
  padding: var(--anc-space-xs) var(--anc-space-md);
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background: var(--anc-color-parchment-light);
  font-size: 0.9rem;
  font-weight: 700;
}
.anc-brd-pair__runes { display: flex; flex-wrap: wrap; gap: var(--anc-space-sm); margin-bottom: var(--anc-space-sm); }
.anc-brd-rune {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin: 0;
  padding: 5px 10px;
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background: var(--anc-color-parchment-light);
  font-size: 0.88rem;
  font-weight: 800;
  box-shadow: 0 2px 0 var(--anc-color-stone-shadow);
}
.anc-brd-rune--low { background: linear-gradient(180deg, #F0FAE8 0%, #D9F0CE 100%); border-color: var(--anc-color-moss); }
.anc-brd-rune--high { background: linear-gradient(180deg, #F5EBFF 0%, #E2D1FB 100%); border-color: var(--anc-color-plum); }
.anc-brd-rune--medium { background: linear-gradient(180deg, #FFF7D6 0%, #FBE29D 100%); border-color: var(--anc-color-gold-border); }
.anc-brd-pair__reason {
  margin: 0 0 var(--anc-space-sm);
  padding: var(--anc-space-xs) var(--anc-space-md);
  border: 2px solid var(--anc-color-ember);
  border-radius: var(--anc-radius-sm);
  background: #FCE5DD;
  color: #6B1E14;
  font-weight: 800;
  font-size: 0.9rem;
}
.anc-brd-pair__action { margin: 0; }
.anc-brd-picker-note { margin: 0 0 var(--anc-space-sm); font-weight: 700; color: var(--anc-color-ink-soft); }
.anc-brd-picker-grid { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--anc-space-sm); }
@media (min-width: ${breakpoints.tablet}px) {
  .anc-brd-picker-grid { grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); }
}
.anc-brd-shell .anc-brd-picker-card {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  gap: var(--anc-space-sm);
  align-items: start;
  margin: 0;
  padding: var(--anc-space-sm);
  min-width: 0;
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background: linear-gradient(180deg, var(--anc-color-parchment-light) 0%, var(--anc-color-parchment) 100%);
  box-shadow: inset 0 1px 0 var(--anc-color-white), 0 3px 0 var(--anc-color-stone-shadow);
}
.anc-brd-shell .anc-brd-picker-card--ex {
  border-color: var(--anc-color-gold-border);
  box-shadow: inset 0 0 0 1px var(--anc-color-ex-gleam), 0 3px 0 var(--anc-color-gold-border);
}
.anc-brd-shell .anc-brd-picker-card--picked {
  border-color: var(--anc-color-gold-border);
  background: linear-gradient(180deg, #FFFCE6 0%, #FCE7AD 100%);
  box-shadow: inset 0 0 0 2px var(--anc-color-sunlight), 0 3px 0 ${ink};
}
.anc-brd-shell .anc-brd-picker-card--spent { opacity: 0.72; background: var(--anc-color-stone-light); }
.anc-brd-shell .anc-brd-picker-card__body {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 5px;
  margin: 0;
  min-width: 0;
  font-size: 0.85rem;
  line-height: 1.4;
  overflow-wrap: anywhere;
}
.anc-brd-pips { display: inline-flex; gap: 3px; }
.anc-brd-pip { width: 7px; height: 7px; border: 1px solid ${ink}; background: var(--anc-color-stone-light); }
.anc-brd-pip--lit { background: var(--anc-color-moss); }

/* ==========================================================================
   Mobile (Phone) Breeding Layout (#173, screens.md section 3-4)
   Stacks Parent A + Parent B shrine cards cleanly at 375px, compacts egg
   hatch timer rows, guarantees >= 44px tap targets, prevents horizontal
   overflow, and clears #169's fixed bottom mobile dock.
   ========================================================================== */
@media (max-width: ${BREEDING_PHONE_MAX_WIDTH}) {
  .anc-brd-shell {
    gap: var(--anc-space-sm);
    padding-bottom: calc(var(--anc-space-xl) + var(--anc-tap, ${MIN_TAP_TARGET}px) + env(safe-area-inset-bottom, 0px));
    overflow-x: clip;
  }
  .anc-brd-shell > .anc-card {
    padding: var(--anc-space-sm) var(--anc-space-sm) var(--anc-space-md);
  }
  .anc-brd-shell > .anc-card .anc-card__title {
    font-size: 1.05rem;
    margin-bottom: var(--anc-space-sm);
  }
  .anc-brd-shell .anc-button,
  .anc-brd-shell .anc-button--small {
    min-height: var(--anc-tap, ${MIN_TAP_TARGET}px);
    min-width: var(--anc-tap, ${MIN_TAP_TARGET}px);
    touch-action: manipulation;
    -webkit-tap-highlight-color: transparent;
  }

  /* Breeding Nest Incubator: compact horizontal egg hatch timer rows */
  .anc-brd-shell .anc-brd-nests-head {
    margin-bottom: var(--anc-space-sm);
  }
  .anc-brd-shell .anc-brd-nest-grid {
    grid-template-columns: minmax(0, 1fr);
    gap: var(--anc-space-xs);
  }
  .anc-brd-shell .anc-brd-nest {
    display: grid;
    grid-template-columns: 64px minmax(0, 1fr);
    align-items: center;
    text-align: left;
    gap: var(--anc-space-sm);
    padding: var(--anc-space-sm);
    min-width: 0;
  }
  .anc-brd-shell .anc-brd-nest__egg {
    width: 64px;
    height: 64px;
    flex: none;
  }
  .anc-brd-shell .anc-brd-nest__text {
    align-items: stretch;
    text-align: left;
    width: 100%;
    min-width: 0;
    gap: var(--anc-space-xs);
    font-size: 0.86rem;
    line-height: 1.45;
    overflow-wrap: anywhere;
  }
  .anc-brd-shell .anc-brd-nest__text .anc-button {
    width: 100%;
  }

  /* Parent Pairing Shrine: full-width stacked Parent A + Parent B cards */
  .anc-brd-shell .anc-brd-pedestal {
    grid-template-columns: minmax(0, 1fr);
    justify-items: stretch;
    gap: var(--anc-space-xs);
    padding: var(--anc-space-sm);
    margin-bottom: var(--anc-space-sm);
    background:
      radial-gradient(circle at 50% 50%, rgba(255, 225, 125, 0.45) 0%, transparent 62%),
      linear-gradient(180deg, #FBF2DA 0%, #E7D2A3 50%, #CFC09B 100%);
  }
  .anc-brd-shell .anc-brd-pedestal__slot {
    width: 100%;
    max-width: 100%;
    min-width: 0;
    min-height: 148px;
    padding: var(--anc-space-xs) var(--anc-space-sm);
  }
  .anc-brd-shell .anc-brd-pedestal__slot--empty {
    min-height: 84px;
  }
  .anc-brd-shell .anc-brd-pedestal__sprite {
    transform: scale(0.8);
    transform-origin: center;
    margin: -18px 0;
  }
  .anc-brd-shell .anc-brd-pedestal__crest {
    justify-self: center;
    width: 44px;
    height: 44px;
  }
  .anc-brd-shell .anc-brd-pair__summary {
    font-size: 0.96rem;
    line-height: 1.4;
    overflow-wrap: anywhere;
  }
  .anc-brd-shell .anc-brd-pair__cost,
  .anc-brd-shell .anc-brd-pair__reason {
    padding: var(--anc-space-xs) var(--anc-space-sm);
    font-size: 0.86rem;
    line-height: 1.45;
    overflow-wrap: anywhere;
  }
  .anc-brd-shell .anc-brd-pair__runes {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--anc-space-xs);
  }
  .anc-brd-shell .anc-brd-rune {
    width: 100%;
    justify-content: flex-start;
    flex-wrap: wrap;
    min-width: 0;
    padding: 6px 10px;
    font-size: 0.86rem;
    overflow-wrap: anywhere;
  }
  .anc-brd-shell .anc-brd-pair__action .anc-button {
    width: 100%;
  }

  /* Parent Selector Roster: full-width single column with thumb-wide action bars */
  .anc-brd-shell .anc-brd-picker-grid {
    grid-template-columns: minmax(0, 1fr);
    gap: var(--anc-space-sm);
  }
  .anc-brd-shell .anc-brd-picker-card {
    grid-template-columns: auto minmax(0, 1fr);
    align-items: start;
    gap: var(--anc-space-sm);
    padding: var(--anc-space-sm);
    min-width: 0;
  }
  .anc-brd-shell .anc-brd-picker-card__body {
    margin: 0;
    min-width: 0;
    gap: 6px;
    font-size: 0.86rem;
    line-height: 1.45;
    overflow-wrap: anywhere;
  }
  .anc-brd-shell .anc-brd-picker-card .anc-badge {
    max-width: 100%;
    white-space: normal;
    text-align: left;
  }
  .anc-brd-shell .anc-brd-picker-card__body .anc-button {
    flex: 1 0 100%;
    width: 100%;
    margin-top: var(--anc-space-xs);
  }
}

@media (max-width: 359.98px) {
  .anc-brd-shell .anc-brd-nest {
    grid-template-columns: 48px minmax(0, 1fr);
  }
  .anc-brd-shell .anc-brd-nest__egg {
    width: 48px;
    height: 48px;
  }
  .anc-brd-shell .anc-brd-pedestal__sprite {
    transform: scale(0.72);
    margin: -24px 0;
  }
}

@keyframes anc-brd-egg-wobble {
  0%, 100% { transform: rotate(0deg); }
  25% { transform: rotate(-3deg); }
  75% { transform: rotate(3deg); }
}
@keyframes anc-brd-egg-glow {
  0%, 100% { filter: drop-shadow(0 0 0 var(--anc-color-ex-gleam)); transform: translateY(0); }
  50% { filter: drop-shadow(0 0 4px var(--anc-color-ex-gleam)); transform: translateY(-2px); }
}
@keyframes anc-brd-ex-pulse {
  0%, 100% { filter: brightness(1); }
  50% { filter: brightness(1.2); }
}
@media (prefers-reduced-motion: reduce) {
  .anc-brd-nest--incubating .anc-brd-nest__egg,
  .anc-brd-nest--hatched .anc-brd-nest__egg,
  .anc-brd-pedestal__ex-gem { animation: none; }
}
`;

export function useBreedingScreenStyles(): void {
  useIsomorphicLayoutEffect(() => {
    if (typeof document === "undefined" || !document.head) return;
    if (document.getElementById(STYLE_ELEMENT_ID)) return;
    const style = document.createElement("style");
    style.id = STYLE_ELEMENT_ID;
    style.setAttribute("data-anc-breeding-screens", "");
    style.textContent = breedingScreenCss;
    document.head.appendChild(style);
  }, []);
}
