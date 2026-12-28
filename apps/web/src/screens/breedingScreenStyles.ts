// Standalone Daylight Shrine Breeding Nest Incubator & Genetic Pairing styles (#117, D-82, D-83).
import { useEffect, useLayoutEffect } from "react";
import {
  breakpoints,
  DEFAULT_CLASS_PARTS,
  isRootClassId,
  lookupSkillVisual,
  type CreaturePartSlot,
  type CreatureSpritePart,
} from "../ui-kit";

const useIsomorphicLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;
const STYLE_ELEMENT_ID = "anc-breeding-screens-css";
const ink = "var(--anc-color-ink)";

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
}
.anc-brd-shell > * { min-width: 0; }
.anc-brd-shell > .anc-card + .anc-card { margin-top: 0; }
.anc-brd-shell > [role="status"]:empty { display: none; }
.anc-brd-shell > [role="status"]:not(:empty) {
  margin: 0;
  padding: var(--anc-space-sm) var(--anc-space-md);
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background: var(--anc-color-parchment-light);
  box-shadow: 0 3px 0 var(--anc-color-stone-shadow);
  font-weight: 700;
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

.anc-brd-pedestal {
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
@media (max-width: 600px) {
  .anc-brd-pedestal {
    grid-template-columns: minmax(0, 1fr);
    justify-items: center;
  }
}
.anc-brd-pedestal__slot {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-height: 204px;
  padding: var(--anc-space-xs);
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background: rgba(251, 243, 222, 0.72);
  box-shadow: inset 0 2px 0 rgba(255, 255, 255, 0.6);
}
.anc-brd-pedestal__slot--empty {
  border-style: dashed;
  border-color: var(--anc-color-stone-dark);
  background: rgba(207, 198, 180, 0.42);
}
.anc-brd-pedestal__rune {
  width: 34px;
  height: 34px;
  border: 2px dashed var(--anc-color-stone-dark);
  border-radius: 50%;
  opacity: 0.6;
}
.anc-brd-pedestal__crest {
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
.anc-brd-pedestal__crest--ready {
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
.anc-brd-picker-card {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  gap: var(--anc-space-sm);
  align-items: center;
  margin: 0;
  padding: var(--anc-space-sm);
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background: linear-gradient(180deg, var(--anc-color-parchment-light) 0%, var(--anc-color-parchment) 100%);
  box-shadow: inset 0 1px 0 var(--anc-color-white), 0 3px 0 var(--anc-color-stone-shadow);
}
.anc-brd-picker-card--picked {
  border-color: var(--anc-color-gold-border);
  background: linear-gradient(180deg, #FFFCE6 0%, #FCE7AD 100%);
  box-shadow: inset 0 0 0 2px var(--anc-color-sunlight), 0 3px 0 ${ink};
}
.anc-brd-picker-card--spent { opacity: 0.72; background: var(--anc-color-stone-light); }
.anc-brd-picker-card__body { display: flex; flex-wrap: wrap; align-items: center; gap: 5px; font-size: 0.85rem; line-height: 1.4; }
.anc-brd-pips { display: inline-flex; gap: 3px; }
.anc-brd-pip { width: 7px; height: 7px; border: 1px solid ${ink}; background: var(--anc-color-stone-light); }
.anc-brd-pip--lit { background: var(--anc-color-moss); }

@keyframes anc-brd-egg-wobble {
  0%, 100% { transform: rotate(0deg); }
  25% { transform: rotate(-3deg); }
  75% { transform: rotate(3deg); }
}
@keyframes anc-brd-egg-glow {
  0%, 100% { filter: drop-shadow(0 0 0 var(--anc-color-ex-gleam)); transform: translateY(0); }
  50% { filter: drop-shadow(0 0 4px var(--anc-color-ex-gleam)); transform: translateY(-2px); }
}
@media (prefers-reduced-motion: reduce) {
  .anc-brd-nest--incubating .anc-brd-nest__egg,
  .anc-brd-nest--hatched .anc-brd-nest__egg { animation: none; }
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
