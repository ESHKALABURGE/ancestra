// Shared Daylight Shrine 16-bit RPG styles & creature sprite-part resolvers for
// BattleScreen, CaptureStep, CollectionScreen, TeamScreen, and BreedingScreen (#111, #117, #196, #207).
import { useEffect, useLayoutEffect } from "react";
import {
  breakpoints,
  DEFAULT_CLASS_PARTS,
  isCreatureClassId,
  isRootClassId,
  lookupSkillVisual,
  type CreaturePartSlot,
  type CreatureSpritePart,
  type RootClassId,
} from "../ui-kit";

const useIsomorphicLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;

const STYLE_ELEMENT_ID = "anc-battle-screens-css";

/** Curated multi-element travel kit for Wanderyn when no explicit skill parts are provided. */
const WANDERYN_DEFAULT_PARTS: readonly CreatureSpritePart[] = [
  { skillId: "breath-plume", classId: "zephyrn", part: "crown" },
  { skillId: "spark-glance", classId: "emberoth", part: "eyes" },
  { skillId: "pebble-knuckles", classId: "gravorn", part: "arms" },
  { skillId: "seed-husk", classId: "briaroth", part: "mantle" },
  { skillId: "dew-trail", classId: "thalune", part: "tail" },
];

/** Default 5-part visual rig for a class when skills are omitted (e.g. capture cards or empty test fixtures). */
export function resolveDefaultClassParts(classId: string): CreatureSpritePart[] {
  const key = classId.trim().toLowerCase();
  if (isRootClassId(key)) {
    return DEFAULT_CLASS_PARTS[key].map((part) => ({ ...part }));
  }
  if (key === "wanderyn") {
    return WANDERYN_DEFAULT_PARTS.map((part) => ({ ...part }));
  }
  return [];
}

/** Input shape for a creature's skill list on BattleScreen. */
export type BattleVisualSkill =
  | { hidden: true; part: CreaturePartSlot }
  | { hidden?: false; skillId: string; part: CreaturePartSlot | null; ex?: boolean };

/**
 * Resolves layered 96x96 visual parts for a battle creature.
 * - Revealed skills resolve to their exact genetic root class PNG (so a Thalune with a Noctharn skill wears the Noctharn part).
 * - Undiscovered "?" wild slots fall back safely to the class default part (never leaking any hidden key).
 */
export function resolveBattleCreatureParts(
  classId: string,
  skills: readonly BattleVisualSkill[],
): CreatureSpritePart[] {
  const key = classId.trim().toLowerCase();
  const rootFallback: RootClassId | null = isRootClassId(key) ? key : null;

  if (skills.length === 0) {
    return resolveDefaultClassParts(classId);
  }

  const resolved: CreatureSpritePart[] = [];
  for (const card of skills) {
    if (card.hidden) {
      if (rootFallback) {
        const def = DEFAULT_CLASS_PARTS[rootFallback].find((entry) => entry.part === card.part);
        if (def) resolved.push({ ...def });
      }
      continue;
    }
    if (card.part === null) continue;
    const visual = lookupSkillVisual(card.skillId);
    if (visual) {
      resolved.push({
        skillId: visual.skillId,
        classId: visual.classId,
        part: visual.part,
        ex: Boolean(card.ex),
      });
    } else if (rootFallback) {
      const def = DEFAULT_CLASS_PARTS[rootFallback].find((entry) => entry.part === card.part);
      if (def) resolved.push({ ...def, ex: Boolean(card.ex) });
    } else {
      resolved.push({
        skillId: card.skillId,
        classId: key || "wanderyn",
        part: card.part,
        ex: Boolean(card.ex),
      });
    }
  }
  return resolved;
}

/** Input shape for a creature's five genes on CollectionScreen & BreedingScreen. */
export interface CollectionVisualPart {
  part: CreaturePartSlot;
  skillId: string;
  ex: boolean;
}

/** Resolves exact cross-class layered parts + EX gleam for an owned creature in Collection / Team / Breeding. */
export function resolveCollectionCreatureParts(
  classId: string,
  parts: readonly CollectionVisualPart[],
): CreatureSpritePart[] {
  const key = classId.trim().toLowerCase();
  const rootFallback: RootClassId | null = isRootClassId(key) ? key : null;

  return parts.map((gene) => {
    const visual = lookupSkillVisual(gene.skillId);
    if (visual) {
      return {
        skillId: visual.skillId,
        classId: visual.classId,
        part: gene.part,
        ex: gene.ex,
      };
    }
    if (rootFallback) {
      const def = DEFAULT_CLASS_PARTS[rootFallback].find((entry) => entry.part === gene.part);
      if (def) return { ...def, ex: gene.ex };
    }
    return {
      skillId: gene.skillId,
      classId: key || "wanderyn",
      part: gene.part,
      ex: gene.ex,
    };
  });
}

/** Resolves the elemental root class & rarity for a cast skill's Battle VFX (#207). */
export function resolveSkillVfxMeta(
  skillId: string,
  casterClassId: string,
): { rootClassId: RootClassId; rare: boolean } {
  const visual = lookupSkillVisual(skillId);
  if (visual) {
    return { rootClassId: visual.classId, rare: visual.rare };
  }
  const key = casterClassId.trim().toLowerCase();
  if (isRootClassId(key)) {
    return { rootClassId: key, rare: false };
  }
  return { rootClassId: "gravorn", rare: false };
}

/** CSS class modifier for an Ancestra creature class id (safe for unknown test classes). */
export function classColorKey(classId: string): string {
  const key = classId.trim().toLowerCase();
  return isCreatureClassId(key) ? key : "wanderyn";
}

const ink = "var(--anc-color-ink)";

/**
 * Unified Daylight Shrine 16-bit pixel-RPG stylesheet for Battle, Capture, Collection, Team & Breeding.
 * Injected once into document.head in browsers via `useBattleScreenStyles()` so SSR/test markup stays clean.
 */
export const battleScreenCss = `
/* ==========================================================================
   Shared Shrine Status Line & Screen Wrappers
   ========================================================================== */
.anc-b-shell,
.anc-col-shell,
.anc-team-shell,
.anc-brd-shell {
  display: grid;
  gap: var(--anc-space-md);
  color: ${ink};
}

.anc-b-shell > p[role="status"]:empty,
.anc-col-shell > p[role="status"]:empty,
.anc-brd-shell > p[role="status"]:empty {
  display: none;
  margin: 0;
}

.anc-b-shell > p[role="status"]:not(:empty),
.anc-col-shell > p[role="status"]:not(:empty),
.anc-brd-shell > p[role="status"]:not(:empty) {
  margin: 0;
  padding: var(--anc-space-sm) var(--anc-space-md);
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background: linear-gradient(180deg, var(--anc-color-gold-bright) 0%, var(--anc-color-parchment-light) 100%);
  box-shadow: inset 4px 0 0 var(--anc-color-sunlight-deep), 0 3px 0 ${ink};
  font-weight: 800;
}

/* ==========================================================================
   1. PRE-BATTLE ENCOUNTER SHRINE PLAQUE (status === "notStarted")
   ========================================================================== */
.anc-b-encounter {
  max-width: 720px;
  margin: 0 auto;
  width: 100%;
  overflow: hidden;
  border-width: 3px;
  box-shadow:
    inset 0 0 0 2px var(--anc-color-sunlight),
    inset 0 4px 0 rgba(255, 255, 255, 0.7),
    0 6px 0 ${ink};
}

.anc-b-encounter--boss {
  border-color: var(--anc-color-ember);
  background:
    radial-gradient(circle at 82% 14%, rgba(242, 179, 61, 0.24) 0%, transparent 45%),
    linear-gradient(180deg, #FFF3E4 0%, var(--anc-color-parchment) 65%, #E8C794 100%);
  box-shadow:
    inset 0 0 0 2px var(--anc-color-ember),
    inset 0 0 0 4px var(--anc-color-sunlight),
    0 6px 0 ${ink};
}

.anc-b-encounter__stage {
  display: flex;
  align-items: center;
  gap: var(--anc-space-md);
  padding: var(--anc-space-md);
  margin-bottom: var(--anc-space-md);
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background:
    repeating-linear-gradient(90deg, rgba(255, 225, 125, 0.14) 0 18px, transparent 18px 36px),
    linear-gradient(180deg, #FDE8B0 0%, #E7CE93 52%, #CFC19E 52%, #B6A684 100%);
  box-shadow: inset 0 2px 0 rgba(255, 255, 255, 0.55), 0 3px 0 var(--anc-color-stone-shadow);
}

.anc-b-encounter--boss .anc-b-encounter__stage {
  background:
    repeating-linear-gradient(90deg, rgba(181, 64, 47, 0.14) 0 18px, transparent 18px 36px),
    linear-gradient(180deg, #F7C79B 0%, #D98E63 52%, #856B62 52%, #5D4A48 100%);
  color: var(--anc-color-parchment-light);
}

.anc-b-encounter__crest {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 64px;
  height: 64px;
  flex: none;
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background: linear-gradient(180deg, var(--anc-color-gold-bright) 0%, var(--anc-color-sunlight) 100%);
  color: ${ink};
  box-shadow: inset 0 2px 0 var(--anc-color-white), 0 3px 0 ${ink};
}

.anc-b-encounter--boss .anc-b-encounter__crest {
  background: linear-gradient(180deg, #D9543E 0%, var(--anc-color-ember) 100%);
  color: var(--anc-color-gold-bright);
}

.anc-b-encounter__lead {
  margin: 0;
  font-size: 1.05rem;
  line-height: 1.45;
  text-shadow: 0 1px 0 rgba(255, 255, 255, 0.45);
}

.anc-b-encounter--boss .anc-b-encounter__lead {
  color: var(--anc-color-parchment-light);
  text-shadow: 0 2px 0 ${ink};
}

.anc-b-entry-seal {
  display: flex;
  align-items: flex-start;
  gap: var(--anc-space-sm);
  margin: 0 0 var(--anc-space-md);
  padding: var(--anc-space-sm) var(--anc-space-md);
  border: 2px solid var(--anc-color-ember);
  border-radius: var(--anc-radius-sm);
  background: linear-gradient(180deg, #FCE5DD 0%, #F7D4C6 100%);
  box-shadow: inset 4px 0 0 var(--anc-color-ember), 0 2px 0 var(--anc-color-stone-shadow);
  font-weight: 700;
  font-size: 0.92rem;
}

.anc-b-entry-seal__icon {
  color: var(--anc-color-ember);
  margin-top: 3px;
}

.anc-b-encounter__actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--anc-space-md);
  padding-top: var(--anc-space-xs);
}

.anc-b-encounter__fight {
  margin: 0;
}

.anc-b-encounter__modifier {
  margin-top: var(--anc-space-md);
}

/* ==========================================================================
   2. LIVE 16-BIT SUMMONERS WAR 3V3 FACEOFF ARENA LAYOUT
   ========================================================================== */
.anc-b-layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  grid-template-areas:
    "timeline"
    "arena"
    "inspector"
    "deck"
    "log";
  gap: var(--anc-space-sm);
}
.anc-b-layout > * { min-width: 0; }

.anc-b-layout > .anc-card + .anc-card {
  margin-top: 0;
}

.anc-b-area-timeline { grid-area: timeline; }
.anc-b-area-arena { grid-area: arena; }
.anc-b-area-inspector { grid-area: inspector; }
.anc-b-area-deck { grid-area: deck; }
.anc-b-area-log { grid-area: log; }

/* ---- Result Banner Card ---- */
.anc-b-result {
  border-width: 3px;
  box-shadow: 0 5px 0 ${ink};
}

.anc-b-result--win {
  background:
    radial-gradient(circle at 90% 10%, rgba(255, 225, 125, 0.45) 0%, transparent 45%),
    linear-gradient(180deg, var(--anc-color-white) 0%, var(--anc-color-parchment-light) 35%, var(--anc-color-parchment) 100%);
  border-color: var(--anc-color-gold-border);
  box-shadow: inset 0 0 0 2px var(--anc-color-sunlight), 0 5px 0 var(--anc-color-gold-border);
}

.anc-b-result--loss {
  border-color: var(--anc-color-ember);
  box-shadow: inset 0 0 0 2px rgba(181, 64, 47, 0.3), 0 5px 0 ${ink};
}

.anc-b-result__headline {
  display: flex;
  align-items: center;
  gap: var(--anc-space-sm);
  margin: 0 0 var(--anc-space-md);
  padding: var(--anc-space-sm) var(--anc-space-md);
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background: var(--anc-color-parchment-light);
  box-shadow: inset 0 2px 0 var(--anc-color-white), 0 2px 0 var(--anc-color-stone-shadow);
  font-size: 1.05rem;
}

.anc-b-result--win .anc-b-result__headline {
  background: linear-gradient(180deg, #FFF7D6 0%, #FDE8A6 100%);
  border-color: var(--anc-color-gold-border);
}

.anc-b-result__icon {
  color: var(--anc-color-sunlight-deep);
}

.anc-b-ex-awards {
  display: grid;
  gap: var(--anc-space-xs);
  margin-bottom: var(--anc-space-md);
}

.anc-b-ex-award {
  display: flex;
  align-items: center;
  gap: var(--anc-space-sm);
  margin: 0;
  padding: var(--anc-space-xs) var(--anc-space-md);
  border: 2px solid var(--anc-color-gold-border);
  border-radius: var(--anc-radius-sm);
  background: linear-gradient(90deg, #FFF4C2 0%, var(--anc-color-parchment-light) 100%);
  box-shadow: inset 4px 0 0 var(--anc-color-ex-gleam);
  font-size: 0.9rem;
  font-weight: 700;
}

.anc-b-ex-award__icon {
  color: var(--anc-color-sunlight-deep);
}

/* ---- Horizontal Turn-Order Timeline Ribbon ---- */
.anc-card.anc-b-timeline {
  min-width: 0;
  padding: var(--anc-space-sm) var(--anc-space-md);
  background: linear-gradient(180deg, var(--anc-color-timber-light) 0%, var(--anc-color-timber) 24%, var(--anc-color-timber-dark) 100%);
  border: 2px solid ${ink};
  box-shadow: inset 0 2px 0 rgba(255, 225, 125, 0.24), 0 4px 0 ${ink};
}

.anc-card.anc-b-timeline .anc-card__title {
  margin-bottom: var(--anc-space-sm);
  padding-bottom: 4px;
  border-bottom-color: rgba(242, 179, 61, 0.45);
  color: var(--anc-color-gold-bright);
  font-size: 0.92rem;
  text-shadow: 0 2px 0 ${ink};
}

.anc-b-timeline ol {
  display: flex;
  align-items: stretch;
  gap: var(--anc-space-sm);
  min-width: 0;
  max-width: 100%;
  margin: 0;
  padding: 2px 2px 6px;
  list-style: none;
  overflow-x: auto;
  scrollbar-color: var(--anc-color-sunlight) var(--anc-color-timber-dark);
  scrollbar-width: thin;
}

.anc-b-timeline ol > li {
  flex: none;
  display: inline-flex;
  align-items: center;
  gap: var(--anc-space-xs);
  padding: 4px 10px 4px 6px;
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background: linear-gradient(180deg, var(--anc-color-parchment-light) 0%, var(--anc-color-parchment) 100%);
  color: ${ink};
  font-size: 0.8rem;
  font-weight: 800;
  white-space: nowrap;
  box-shadow: inset 0 1px 0 var(--anc-color-white), 0 2px 0 ${ink};
}

.anc-b-timeline ol > li:first-child {
  background: linear-gradient(180deg, var(--anc-color-gold-bright) 0%, var(--anc-color-sunlight) 100%);
  border-color: ${ink};
  box-shadow: inset 0 2px 0 var(--anc-color-white), 0 0 0 2px var(--anc-color-gold-bright), 0 3px 0 ${ink};
}

.anc-b-timeline__avatar {
  width: 32px;
  height: 32px;
}

.anc-b-timeline__avatar .anc-creature-avatar__sprite {
  transform: scale(0.34);
}

/* ---- Panoramic 16-Bit Daylight Shrine 3v3 Faceoff Arena Stage ---- */
.anc-b-arena {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: var(--anc-space-sm);
  padding: var(--anc-space-sm) var(--anc-space-sm) var(--anc-space-sm);
  border: 3px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background:
    linear-gradient(180deg, #FEF0C9 0%, #F7DFA5 26%, #E5CA90 36%, #CBB88E 36%, #CBB88E 39%, transparent 39%),
    repeating-linear-gradient(90deg, rgba(107, 98, 83, 0.14) 0 2px, transparent 2px 48px),
    repeating-linear-gradient(180deg, rgba(107, 98, 83, 0.13) 0 2px, transparent 2px 30px),
    linear-gradient(180deg, #E6D8B8 39%, #D5C49D 72%, #BDA982 100%);
  box-shadow:
    inset 0 2px 0 rgba(255, 255, 255, 0.72),
    inset 0 -5px 0 rgba(75, 48, 29, 0.34),
    0 5px 0 ${ink};
  overflow: hidden;
}

@media (min-width: ${breakpoints.tablet}px) {
  .anc-b-arena {
    padding: var(--anc-space-md) var(--anc-space-md) var(--anc-space-sm);
  }
}

.anc-b-arena--boss {
  border-color: var(--anc-color-ember);
  background:
    linear-gradient(180deg, #F8C99A 0%, #DF8B5F 26%, #B45F47 36%, #6F514D 36%, #6F514D 39%, transparent 39%),
    repeating-linear-gradient(90deg, rgba(30, 23, 46, 0.17) 0 2px, transparent 2px 48px),
    repeating-linear-gradient(180deg, rgba(30, 23, 46, 0.15) 0 2px, transparent 2px 30px),
    linear-gradient(180deg, #C9B199 39%, #AB917A 72%, #8C7362 100%);
  box-shadow:
    inset 0 0 0 2px rgba(242, 179, 61, 0.4),
    inset 0 -5px 0 rgba(30, 23, 46, 0.42),
    0 5px 0 ${ink};
}

.anc-b-arena__scenery {
  position: absolute;
  inset: 0;
  pointer-events: none;
  z-index: 0;
  overflow: hidden;
}

.anc-b-arena__sun {
  position: absolute;
  top: -32px;
  left: 50%;
  width: 240px;
  height: 110px;
  transform: translateX(-50%);
  border-radius: 50%;
  background: radial-gradient(ellipse, rgba(255, 248, 209, 0.9) 0%, rgba(255, 225, 125, 0.35) 55%, transparent 75%);
}

.anc-b-arena--boss .anc-b-arena__sun {
  background: radial-gradient(ellipse, rgba(255, 210, 118, 0.78) 0%, rgba(217, 84, 62, 0.35) 55%, transparent 75%);
}

.anc-b-arena__pillars {
  position: absolute;
  top: 26%;
  left: 0;
  right: 0;
  height: 12%;
  opacity: 0.42;
  background-image:
    repeating-linear-gradient(
      90deg,
      rgba(107, 98, 83, 0.55) 0 12px,
      transparent 12px 26px,
      rgba(107, 98, 83, 0.35) 26px 42px,
      transparent 42px 84px
    );
  border-bottom: 2px solid rgba(75, 48, 29, 0.25);
}

.anc-b-arena__crest {
  position: absolute;
  top: 58%;
  left: 50%;
  width: 140px;
  height: 54px;
  transform: translate(-50%, -50%);
  border-radius: 50%;
  border: 2px dashed rgba(107, 98, 83, 0.38);
  background: radial-gradient(ellipse, rgba(255, 240, 186, 0.38) 0%, rgba(189, 169, 130, 0.14) 65%, transparent 75%);
}

.anc-b-arena--boss .anc-b-arena__crest {
  border-color: rgba(181, 64, 47, 0.42);
  background: radial-gradient(ellipse, rgba(242, 179, 61, 0.26) 0%, rgba(181, 64, 47, 0.12) 65%, transparent 75%);
}

.anc-b-arena__vfx {
  position: absolute;
  inset: 0;
  z-index: 16;
  pointer-events: none;
  display: flex;
  align-items: center;
  justify-content: center;
}

.anc-b-arena__vfx .anc-vfx {
  height: 100%;
  min-height: 200px;
}

/* Opposing Left (Player) vs Right (Wild) Staggered Formations */
.anc-b-arena__field {
  position: relative;
  z-index: 2;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
  align-items: start;
  min-height: 270px;
}

@media (min-width: 680px) {
  .anc-b-arena__field {
    gap: 20px;
    padding: 4px 6px 8px;
    min-height: 310px;
  }
}

@media (min-width: ${breakpoints.laptop}px) {
  .anc-b-arena__field {
    gap: 48px;
    padding: 8px 16px 12px;
    min-height: 332px;
  }
}

.anc-b-formation {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.anc-b-formation__label {
  align-self: flex-start;
  margin: 0;
  padding: 2px 8px;
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background: rgba(251, 243, 222, 0.92);
  font-family: var(--anc-font-pixel);
  font-size: 0.62rem;
  font-weight: 700;
  letter-spacing: 0.03em;
  color: ${ink};
  box-shadow: 0 2px 0 rgba(30, 23, 46, 0.28);
}

.anc-b-formation--player .anc-b-formation__label {
  border-left: 5px solid var(--anc-color-moss);
}

.anc-b-formation--wild .anc-b-formation__label {
  align-self: flex-end;
  border-right: 5px solid var(--anc-color-ember);
}

.anc-b-formation__slots {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 10px;
  align-items: center;
}

/* Mobile staggered depth nudges while preserving clean left-vs-right faceoff at 390px */
@media (max-width: 679px) {
  .anc-b-formation--player .anc-b-figure--slot-0 { align-self: flex-end; }
  .anc-b-formation--player .anc-b-figure--slot-1 { align-self: flex-start; }
  .anc-b-formation--player .anc-b-figure--slot-2 { align-self: flex-end; }

  .anc-b-formation--wild .anc-b-figure--slot-0 { align-self: flex-start; }
  .anc-b-formation--wild .anc-b-figure--slot-1 { align-self: flex-end; }
  .anc-b-formation--wild .anc-b-figure--slot-2 { align-self: flex-start; }
}

/* Tablet & Desktop staggered Summoners War 3-slot RPG triangle formation */
@media (min-width: 680px) {
  .anc-b-formation__slots--n1 {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    min-height: 260px;
    align-content: center;
    justify-items: center;
  }

  .anc-b-formation__slots--n2 {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 14px;
    min-height: 260px;
    align-content: center;
  }
  .anc-b-formation--player .anc-b-formation__slots--n2 .anc-b-figure--slot-0 { justify-self: end; }
  .anc-b-formation--player .anc-b-formation__slots--n2 .anc-b-figure--slot-1 { justify-self: start; }
  .anc-b-formation--wild .anc-b-formation__slots--n2 .anc-b-figure--slot-0 { justify-self: start; }
  .anc-b-formation--wild .anc-b-formation__slots--n2 .anc-b-figure--slot-1 { justify-self: end; }

  .anc-b-formation__slots--n3 {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    grid-template-rows: auto auto;
    gap: 10px 6px;
    align-items: center;
  }
  .anc-b-formation--player .anc-b-formation__slots--n3 .anc-b-figure--slot-0 {
    grid-column: 2;
    grid-row: 1 / span 2;
    justify-self: end;
  }
  .anc-b-formation--player .anc-b-formation__slots--n3 .anc-b-figure--slot-1 {
    grid-column: 1;
    grid-row: 1;
    justify-self: start;
  }
  .anc-b-formation--player .anc-b-formation__slots--n3 .anc-b-figure--slot-2 {
    grid-column: 1;
    grid-row: 2;
    justify-self: start;
  }

  .anc-b-formation--wild .anc-b-formation__slots--n3 .anc-b-figure--slot-0 {
    grid-column: 1;
    grid-row: 1 / span 2;
    justify-self: start;
  }
  .anc-b-formation--wild .anc-b-formation__slots--n3 .anc-b-figure--slot-1 {
    grid-column: 2;
    grid-row: 1;
    justify-self: end;
  }
  .anc-b-formation--wild .anc-b-formation__slots--n3 .anc-b-figure--slot-2 {
    grid-column: 2;
    grid-row: 2;
    justify-self: end;
  }
}

/* ---- Individual 16-Bit Arena Combatant Figure & Floating Nameplate ---- */
.anc-b-figure {
  position: relative;
  min-width: 0;
  width: min(100%, 186px);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  transition: opacity 120ms steps(2), transform 100ms steps(2);
}

.anc-b-arena--targeting .anc-b-figure:not(.anc-b-figure--targetable) {
  opacity: 0.78;
}

.anc-b-figure__plate {
  width: 100%;
  min-width: 0;
  padding: 4px 6px;
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background: rgba(251, 243, 222, 0.94);
  box-shadow: inset 0 1px 0 var(--anc-color-white), 0 2px 0 rgba(30, 23, 46, 0.34);
  display: grid;
  gap: 3px;
  cursor: pointer;
}

.anc-b-figure--acting .anc-b-figure__plate {
  border-color: var(--anc-color-gold-border);
  background: linear-gradient(180deg, #FFFCE8 0%, #FCE8B2 100%);
  box-shadow: inset 0 0 0 1px var(--anc-color-sunlight), 0 0 0 2px var(--anc-color-gold-bright), 0 2px 0 ${ink};
}

.anc-b-figure--boss .anc-b-figure__plate {
  border-color: var(--anc-color-ember);
  background: linear-gradient(180deg, #FFF2E6 0%, #F7D7BE 100%);
}

.anc-b-figure--targetable .anc-b-figure__plate {
  border-color: var(--anc-color-ember);
  box-shadow: 0 0 0 2px var(--anc-color-gold-bright), 0 2px 0 ${ink};
}

.anc-b-figure--target-ally .anc-b-figure__plate {
  border-color: var(--anc-color-moss);
  box-shadow: 0 0 0 2px var(--anc-color-gold-bright), 0 2px 0 ${ink};
}

.anc-b-figure--inspected .anc-b-figure__plate {
  border-color: var(--anc-color-sky);
  box-shadow: 0 0 0 2px rgba(59, 110, 168, 0.5), 0 2px 0 ${ink};
}

.anc-b-figure--defeated .anc-b-figure__plate {
  background: rgba(207, 198, 180, 0.86);
  opacity: 0.8;
}

.anc-b-figure__head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 3px;
  margin: 0;
  font-family: var(--anc-font-heading);
  font-size: 0.74rem;
  line-height: 1.2;
}

@media (min-width: ${breakpoints.tablet}px) {
  .anc-b-figure__head {
    font-size: 0.8rem;
  }
}

.anc-b-figure__head .anc-badge {
  padding: 1px 4px;
  font-size: 0.62rem;
}

.anc-b-figure__head .anc-class-badge--sm {
  padding: 1px 4px;
  font-size: 0.58rem;
}

.anc-b-figure__hp {
  gap: 2px;
}

.anc-b-figure__hp .anc-stat__head {
  font-size: 0.68rem;
  gap: 4px;
}

.anc-b-figure__hp .anc-stat__track {
  height: 10px;
}

.anc-b-boss-icon {
  color: var(--anc-color-ember);
}

/* Interactive Clickable Sprite & Ground Pedestal */
.anc-b-figure__hit {
  position: relative;
  display: inline-flex;
  flex-direction: column;
  align-items: center;
  justify-content: flex-end;
  min-width: 96px;
  min-height: 104px;
  padding: 4px 6px 2px;
  border: 0;
  border-radius: var(--anc-radius-sm);
  background: transparent;
  cursor: pointer;
  color: ${ink};
  transition: transform 80ms steps(2), filter 80ms steps(2);
}

.anc-b-figure__hit:focus-visible {
  outline: 3px solid var(--anc-color-gold-bright);
  outline-offset: 2px;
  box-shadow: 0 0 0 5px ${ink};
}

@media (hover: hover) {
  .anc-b-figure__hit:hover:not(:disabled) {
    transform: translateY(-3px);
  }
  .anc-b-figure__hit:hover:not(:disabled) .anc-b-figure__ring {
    border-color: var(--anc-color-sunlight);
    background: radial-gradient(ellipse, rgba(255, 225, 125, 0.55) 0%, rgba(30, 23, 46, 0.2) 62%, transparent 78%);
  }
}

.anc-b-figure__hit:active:not(:disabled) {
  transform: translateY(1px);
}

.anc-b-figure__sprite-wrap {
  position: relative;
  z-index: 2;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 96px;
  height: 96px;
}

.anc-b-figure__sprite {
  display: block;
}

.anc-b-figure--defeated .anc-b-figure__sprite {
  filter: grayscale(0.95) contrast(0.88) opacity(0.55);
  transform: translateY(5px);
}

.anc-b-figure__ring {
  position: relative;
  z-index: 1;
  width: 80px;
  height: 18px;
  margin-top: -13px;
  border-radius: 50%;
  background: radial-gradient(ellipse, rgba(30, 23, 46, 0.34) 0%, rgba(30, 23, 46, 0.14) 58%, transparent 76%);
  border: 2px solid rgba(30, 23, 46, 0.22);
  pointer-events: none;
  transition: border-color 80ms steps(2), box-shadow 80ms steps(2);
}

.anc-b-figure--acting .anc-b-figure__ring {
  background: radial-gradient(ellipse, rgba(255, 225, 125, 0.78) 0%, rgba(242, 179, 61, 0.42) 56%, transparent 78%);
  border-color: var(--anc-color-gold-bright);
  box-shadow:
    0 0 0 3px rgba(242, 179, 61, 0.46),
    0 0 12px rgba(255, 225, 125, 0.72);
  animation: anc-b-aura-pulse 1.2s steps(3) infinite;
}

.anc-b-figure--inspected .anc-b-figure__ring {
  border-color: var(--anc-color-sky);
  box-shadow: 0 0 0 3px rgba(59, 110, 168, 0.46);
}

.anc-b-figure--targetable .anc-b-figure__ring {
  background: radial-gradient(ellipse, rgba(242, 179, 61, 0.75) 0%, rgba(181, 64, 47, 0.48) 58%, transparent 80%);
  border-color: var(--anc-color-ember);
  box-shadow:
    0 0 0 3px var(--anc-color-gold-bright),
    0 0 14px rgba(181, 64, 47, 0.62);
  animation: anc-b-target-pulse 0.85s steps(3) infinite;
}

.anc-b-figure--target-ally .anc-b-figure__ring {
  background: radial-gradient(ellipse, rgba(255, 225, 125, 0.75) 0%, rgba(63, 122, 51, 0.48) 58%, transparent 80%);
  border-color: var(--anc-color-moss);
  box-shadow:
    0 0 0 3px var(--anc-color-gold-bright),
    0 0 14px rgba(63, 122, 51, 0.55);
}

/* Golden Turn Pointer Above Active Attacker */
.anc-b-figure__turn-caret {
  position: absolute;
  top: -2px;
  left: 50%;
  z-index: 4;
  width: 0;
  height: 0;
  transform: translateX(-50%);
  border-left: 7px solid transparent;
  border-right: 7px solid transparent;
  border-top: 9px solid var(--anc-color-sunlight);
  filter: drop-shadow(0 2px 0 ${ink});
  animation: anc-b-caret-bob 0.85s steps(2) infinite;
  pointer-events: none;
}

/* Target Mode Reticle Overlay */
.anc-b-figure__reticle {
  position: absolute;
  inset: 2px 4px 8px;
  z-index: 5;
  border: 2px dashed var(--anc-color-ember);
  border-radius: var(--anc-radius-sm);
  box-shadow: inset 0 0 0 2px rgba(255, 225, 125, 0.72);
  pointer-events: none;
  display: flex;
  align-items: flex-start;
  justify-content: center;
  animation: anc-b-target-pulse 0.85s steps(3) infinite;
}

.anc-b-figure--target-ally .anc-b-figure__reticle {
  border-color: var(--anc-color-moss);
}

.anc-b-figure__reticle-tag {
  margin-top: -9px;
  padding: 1px 6px;
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background: linear-gradient(180deg, #E35D44 0%, var(--anc-color-ember) 100%);
  color: var(--anc-color-white);
  font-family: var(--anc-font-pixel);
  font-size: 0.56rem;
  font-weight: 700;
  letter-spacing: 0.04em;
  box-shadow: 0 2px 0 ${ink};
}

.anc-b-figure--target-ally .anc-b-figure__reticle-tag {
  background: linear-gradient(180deg, #5AA247 0%, var(--anc-color-moss) 100%);
}

/* 5-Pip Enemy Skill Discovery Gems Below Pedestal */
.anc-b-figure__pips {
  position: relative;
  z-index: 3;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  margin-top: 3px;
  padding: 2px 6px;
  border: 1px solid rgba(30, 23, 46, 0.45);
  border-radius: 999px;
  background: rgba(251, 243, 222, 0.86);
}

.anc-b-figure__pip {
  width: 7px;
  height: 7px;
  border: 1px solid ${ink};
  border-radius: 1px;
  background: var(--anc-color-parchment-deep);
}

.anc-b-figure__pip--mystery {
  background: var(--anc-color-mystery-bg);
  border-color: var(--anc-color-sunlight);
}

.anc-b-figure__pip--known { background: var(--anc-color-sunlight); }
.anc-b-figure__pip--emberoth { background: var(--anc-color-class-emberoth); }
.anc-b-figure__pip--gravorn { background: var(--anc-color-class-gravorn); }
.anc-b-figure__pip--thalune { background: var(--anc-color-class-thalune); }
.anc-b-figure__pip--zephyrn { background: var(--anc-color-class-zephyrn); }
.anc-b-figure__pip--noctharn { background: var(--anc-color-class-noctharn); }
.anc-b-figure__pip--briaroth { background: var(--anc-color-class-briaroth); }
.anc-b-figure__pip--ex {
  box-shadow: 0 0 0 1px var(--anc-color-ex-gleam);
}

/* Arena Bottom Interactive Cue Strip */
.anc-b-arena__cue {
  position: relative;
  z-index: 3;
  display: flex;
  justify-content: center;
  padding-top: 2px;
}

.anc-b-arena__cue-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 3px 10px;
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background: rgba(251, 243, 222, 0.92);
  color: var(--anc-color-ink-soft);
  font-size: 0.76rem;
  font-weight: 800;
  box-shadow: 0 2px 0 rgba(30, 23, 46, 0.28);
  text-align: center;
}

.anc-b-arena__cue-pill--target {
  background: linear-gradient(180deg, #FFF7D6 0%, var(--anc-color-gold-bright) 100%);
  border-color: var(--anc-color-ember);
  color: ${ink};
  box-shadow: 0 2px 0 ${ink};
}

/* ---- Active Status Effect Chips ---- */
.anc-b-effects {
  margin: 0;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 3px;
  font-size: 0.68rem;
  font-weight: 700;
}

.anc-b-effect-chip {
  display: inline-flex;
  align-items: center;
  padding: 1px 5px;
  border: 1.5px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background: var(--anc-color-parchment-light);
  font-size: 0.66rem;
  font-weight: 800;
  line-height: 1.2;
}

.anc-b-effect-chip--buff {
  background: #DFF3DF;
  border-color: var(--anc-color-moss);
  color: #21451B;
}

.anc-b-effect-chip--debuff {
  background: #FCE2DD;
  border-color: var(--anc-color-ember);
  color: #6B1E14;
}

.anc-b-effect-chip--trick {
  background: #ECE2FA;
  border-color: var(--anc-color-plum);
  color: #362259;
}

/* ==========================================================================
   2B. INTERACTIVE ENEMY & ALLY SKILL INSPECTOR DRAWER
   ========================================================================== */
.anc-b-inspector {
  border: 3px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background: linear-gradient(180deg, var(--anc-color-parchment-light) 0%, var(--anc-color-parchment) 100%);
  box-shadow: inset 0 2px 0 var(--anc-color-white), 0 4px 0 ${ink};
  overflow: hidden;
  animation: anc-b-drawer-in 120ms steps(3) 1;
}

.anc-b-inspector--wild {
  border-color: var(--anc-color-ember);
}

.anc-b-inspector--player {
  border-color: var(--anc-color-moss);
}

.anc-b-inspector--boss {
  box-shadow: inset 0 0 0 2px var(--anc-color-sunlight), 0 4px 0 ${ink};
}

.anc-b-inspector__header {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--anc-space-sm);
  padding: var(--anc-space-sm) var(--anc-space-md);
  background: linear-gradient(180deg, var(--anc-color-timber-light) 0%, var(--anc-color-timber) 26%, var(--anc-color-timber-dark) 100%);
  color: var(--anc-color-parchment-light);
  border-bottom: 2px solid ${ink};
  box-shadow: inset 0 -2px 0 var(--anc-color-sunlight);
}

.anc-b-inspector--wild .anc-b-inspector__header {
  background: linear-gradient(180deg, #8B3B2E 0%, #642620 40%, #441A18 100%);
}

.anc-b-inspector--player .anc-b-inspector__header {
  background: linear-gradient(180deg, #3D6B36 0%, #2C5128 40%, #1E391D 100%);
}

.anc-b-inspector__identity {
  display: flex;
  align-items: center;
  gap: var(--anc-space-sm);
  min-width: 0;
  flex: 1 1 220px;
}

.anc-b-inspector__meta {
  min-width: 0;
  display: grid;
  gap: 4px;
}

.anc-b-inspector__title-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}

.anc-b-inspector__name {
  margin: 0;
  font-family: var(--anc-font-heading);
  font-size: 1rem;
  font-weight: 800;
  color: var(--anc-color-gold-bright);
  text-shadow: 0 2px 0 ${ink};
}

.anc-b-inspector__stats {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}

.anc-b-inspector__hp-pill {
  display: inline-flex;
  align-items: center;
  padding: 1px 7px;
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background: var(--anc-color-parchment-light);
  color: ${ink};
  font-family: var(--anc-font-numeric);
  font-size: 0.76rem;
  font-weight: 800;
}

.anc-b-inspector__effects {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 4px;
}

.anc-b-inspector__actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--anc-space-xs);
}

.anc-b-inspector__empty {
  margin: 0;
  padding: var(--anc-space-md);
  color: var(--anc-color-ink-soft);
  font-weight: 700;
}

.anc-b-inspector__grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--anc-space-sm);
  padding: var(--anc-space-md);
}

@media (min-width: 640px) {
  .anc-b-inspector__grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (min-width: ${breakpoints.laptop}px) {
  .anc-b-inspector__grid {
    grid-template-columns: repeat(5, minmax(0, 1fr));
  }
}

.anc-b-inspector__mystery {
  width: 100%;
  min-width: 0;
  box-sizing: border-box;
}

.anc-b-inspect-card {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: var(--anc-space-sm);
  border: 2px solid ${ink};
  border-top-width: 5px;
  border-radius: var(--anc-radius-sm);
  background: linear-gradient(180deg, var(--anc-color-white) 0%, var(--anc-color-parchment-light) 100%);
  box-shadow: inset 0 1px 0 var(--anc-color-white), 0 3px 0 var(--anc-color-stone-shadow);
}

.anc-b-inspect-card--emberoth { border-top-color: var(--anc-color-class-emberoth); }
.anc-b-inspect-card--gravorn { border-top-color: var(--anc-color-class-gravorn); }
.anc-b-inspect-card--thalune { border-top-color: var(--anc-color-class-thalune); }
.anc-b-inspect-card--zephyrn { border-top-color: var(--anc-color-class-zephyrn); }
.anc-b-inspect-card--noctharn { border-top-color: var(--anc-color-class-noctharn); }
.anc-b-inspect-card--briaroth { border-top-color: var(--anc-color-class-briaroth); }

.anc-b-inspect-card--ex {
  border-color: var(--anc-color-gold-border);
  background: linear-gradient(180deg, #FFFCE3 0%, #FDEBB5 100%);
  box-shadow: inset 0 0 0 1px var(--anc-color-ex-gleam), 0 3px 0 var(--anc-color-gold-border);
}

.anc-b-inspect-card__top {
  display: flex;
  align-items: flex-start;
  gap: 6px;
}

.anc-b-inspect-card__heading {
  min-width: 0;
  flex: 1 1 auto;
  display: grid;
  gap: 1px;
}

.anc-b-inspect-card__slot {
  font-family: var(--anc-font-pixel);
  font-size: 0.62rem;
  color: var(--anc-color-ink-soft);
  text-transform: uppercase;
}

.anc-b-inspect-card__name {
  font-family: var(--anc-font-heading);
  font-size: 0.88rem;
  line-height: 1.25;
}

.anc-b-inspect-card__desc {
  margin: 0;
  font-size: 0.8rem;
  line-height: 1.35;
  color: var(--anc-color-ink-soft);
}

.anc-b-inspect-card__wait {
  margin: 0;
  font-size: 0.76rem;
  font-weight: 800;
  color: var(--anc-color-ember);
}

/* ==========================================================================
   3. SUMMONERS WAR BOTTOM COMMAND DOCK & TARGET PICKER
   ========================================================================== */
.anc-b-deck {
  border-width: 3px;
  box-shadow: inset 0 0 0 2px var(--anc-color-sunlight), 0 5px 0 ${ink};
}

.anc-b-dock {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--anc-space-md);
  margin-bottom: var(--anc-space-md);
}

@media (min-width: ${breakpoints.laptop}px) {
  .anc-b-dock {
    grid-template-columns: 204px minmax(0, 1fr);
    align-items: start;
  }
}

.anc-b-dock__actor {
  display: flex;
  align-items: center;
  gap: var(--anc-space-sm);
  padding: var(--anc-space-sm);
  border: 2px solid var(--anc-color-gold-border);
  border-radius: var(--anc-radius-sm);
  background: linear-gradient(180deg, #FFFCE6 0%, #FCE9B4 100%);
  box-shadow: inset 0 2px 0 var(--anc-color-white), 0 3px 0 var(--anc-color-stone-shadow);
}

@media (min-width: ${breakpoints.laptop}px) {
  .anc-b-dock__actor {
    flex-direction: column;
    text-align: center;
    padding: var(--anc-space-md) var(--anc-space-sm);
  }
}

.anc-b-dock__actor-info {
  min-width: 0;
  display: grid;
  gap: 6px;
}

.anc-b-dock__actor-pills {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 5px;
}

@media (min-width: ${breakpoints.laptop}px) {
  .anc-b-dock__actor-pills {
    justify-content: center;
  }
}

.anc-b-dock__hp-pill {
  display: inline-flex;
  align-items: center;
  padding: 2px 7px;
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background: var(--anc-color-parchment-light);
  font-family: var(--anc-font-numeric);
  font-size: 0.76rem;
  font-weight: 800;
}

.anc-b-dock__head {
  display: flex;
  align-items: center;
  gap: var(--anc-space-sm);
  margin-bottom: var(--anc-space-sm);
}

.anc-b-deck__intro {
  margin: 0;
  font-family: var(--anc-font-heading);
  font-weight: 800;
  font-size: 0.98rem;
}

.anc-b-move-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--anc-space-sm);
}

@media (min-width: 640px) {
  .anc-b-move-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (min-width: ${breakpoints.laptop}px) {
  .anc-b-move-grid {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}

.anc-b-move-card {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: var(--anc-space-sm);
  border: 2px solid ${ink};
  border-top-width: 5px;
  border-radius: var(--anc-radius-sm);
  background: linear-gradient(180deg, var(--anc-color-white) 0%, var(--anc-color-parchment-light) 100%);
  box-shadow: inset 0 1px 0 var(--anc-color-white), 0 3px 0 var(--anc-color-stone-shadow);
  transition: transform 60ms steps(1), box-shadow 60ms steps(1);
}

@media (hover: hover) {
  .anc-b-move-card:not(.anc-b-move-card--waiting):hover {
    transform: translateY(-2px);
    box-shadow: inset 0 1px 0 var(--anc-color-white), 0 5px 0 var(--anc-color-stone-shadow);
  }
}

.anc-b-move-card--emberoth { border-top-color: var(--anc-color-class-emberoth); }
.anc-b-move-card--gravorn { border-top-color: var(--anc-color-class-gravorn); }
.anc-b-move-card--thalune { border-top-color: var(--anc-color-class-thalune); }
.anc-b-move-card--zephyrn { border-top-color: var(--anc-color-class-zephyrn); }
.anc-b-move-card--noctharn { border-top-color: var(--anc-color-class-noctharn); }
.anc-b-move-card--briaroth { border-top-color: var(--anc-color-class-briaroth); }
.anc-b-move-card--plain {
  border-top-color: var(--anc-color-stone-dark);
  background: linear-gradient(180deg, var(--anc-color-stone-light) 0%, var(--anc-color-parchment) 100%);
}
.anc-b-move-card--ex {
  background: linear-gradient(180deg, #FFFCE3 0%, #FDEBB5 100%);
  box-shadow: inset 0 0 0 1px var(--anc-color-ex-gleam), 0 3px 0 var(--anc-color-gold-border);
}
.anc-b-move-card--waiting {
  opacity: 0.76;
  background: var(--anc-color-stone-light);
}

.anc-b-move-card__top {
  display: flex;
  align-items: center;
  gap: var(--anc-space-xs);
  flex-wrap: wrap;
}

.anc-b-move-card__icons {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  padding: 4px 5px;
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background: var(--anc-color-parchment);
  color: ${ink};
  flex: none;
}

.anc-b-move-card__icons--emberoth { background: var(--anc-color-class-emberoth-soft); color: var(--anc-color-class-emberoth); }
.anc-b-move-card__icons--gravorn { background: var(--anc-color-class-gravorn-soft); color: var(--anc-color-class-gravorn); }
.anc-b-move-card__icons--thalune { background: var(--anc-color-class-thalune-soft); color: var(--anc-color-class-thalune); }
.anc-b-move-card__icons--zephyrn { background: var(--anc-color-class-zephyrn-soft); color: var(--anc-color-class-zephyrn); }
.anc-b-move-card__icons--noctharn { background: var(--anc-color-class-noctharn-soft); color: var(--anc-color-class-noctharn); }
.anc-b-move-card__icons--briaroth { background: var(--anc-color-class-briaroth-soft); color: var(--anc-color-class-briaroth); }

.anc-b-move-card__btn {
  flex: 1 1 auto;
  min-width: 0;
  padding-inline: var(--anc-space-sm);
}

.anc-b-move-card__desc {
  margin: 0;
  font-size: 0.82rem;
  color: var(--anc-color-ink-soft);
  line-height: 1.35;
}

.anc-b-move-card__wait {
  display: inline-block;
  margin-top: 2px;
  color: var(--anc-color-ember);
  font-weight: 800;
}

/* ---- Target Picker Panel ---- */
.anc-b-target-panel {
  padding: var(--anc-space-md);
  margin-bottom: var(--anc-space-md);
  border: 2px solid var(--anc-color-ember);
  border-radius: var(--anc-radius-sm);
  background: linear-gradient(180deg, #FFF9E2 0%, var(--anc-color-parchment) 100%);
  box-shadow: inset 0 0 0 2px var(--anc-color-sunlight), 0 3px 0 ${ink};
}

.anc-b-target-grid {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--anc-space-sm);
  margin: 0;
}

.anc-b-target-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px;
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background: var(--anc-color-parchment-light);
  box-shadow: 0 2px 0 var(--anc-color-stone-shadow);
}

.anc-b-runaway {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--anc-space-sm);
  margin: 0;
  padding-top: var(--anc-space-sm);
  border-top: 2px solid var(--anc-color-parchment-deep);
  font-size: 0.86rem;
  color: var(--anc-color-ink-soft);
}

/* ==========================================================================
   4. COMPACT COLLAPSIBLE BATTLE CHRONICLE ("What happened")
   ========================================================================== */
.anc-b-log {
  position: relative;
}

.anc-b-log .anc-card__title {
  padding-right: 148px;
}

.anc-b-log__toggle {
  position: absolute;
  top: 8px;
  right: 10px;
}

@media (max-width: 420px) {
  .anc-b-log .anc-card__title {
    padding-right: 0;
  }
  .anc-b-log__toggle {
    position: static;
    margin-top: var(--anc-space-xs);
    display: flex;
    justify-content: flex-end;
  }
}

.anc-b-log-scroll {
  max-height: 92px;
  overflow-y: auto;
  padding: var(--anc-space-sm);
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background: var(--anc-color-parchment-light);
  box-shadow: inset 0 2px 4px rgba(30, 23, 46, 0.14);
  transition: max-height 140ms steps(3);
}

.anc-b-log--expanded .anc-b-log-scroll {
  max-height: 280px;
}

.anc-b-log-scroll > p {
  margin: 0;
  color: var(--anc-color-ink-soft);
  font-style: italic;
}

.anc-b-log-scroll > ol {
  margin: 0;
  padding-left: 1.5rem;
  display: grid;
  gap: 4px;
}

.anc-b-log-scroll > ol > li {
  padding: 4px 8px;
  border-radius: var(--anc-radius-sm);
  font-size: 0.85rem;
  line-height: 1.38;
}

.anc-b-log-scroll > ol > li:nth-child(odd) {
  background: rgba(234, 211, 160, 0.35);
}

.anc-b-log-scroll > ol > li:last-child {
  background: rgba(242, 179, 61, 0.25);
  font-weight: 700;
}

/* ==========================================================================
   5. CAPTURE SHRINE (CaptureStep)
   ========================================================================== */
.anc-cap-shrine {
  display: grid;
  gap: var(--anc-space-md);
}

.anc-cap-intro {
  padding: var(--anc-space-sm) var(--anc-space-md);
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background: var(--anc-color-parchment-light);
  box-shadow: inset 4px 0 0 var(--anc-color-sunlight);
  display: grid;
  gap: 6px;
}

.anc-cap-intro p {
  margin: 0;
  font-size: 0.9rem;
}

.anc-cap-energy-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  width: fit-content;
  margin: 0;
  padding: 4px 12px;
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background: linear-gradient(180deg, var(--anc-color-gold-bright) 0%, var(--anc-color-sunlight) 100%);
  color: ${ink};
  font-family: var(--anc-font-numeric);
  font-weight: 800;
  font-size: 0.9rem;
  box-shadow: inset 0 1px 0 var(--anc-color-white), 0 2px 0 ${ink};
}

.anc-cap-rolling {
  display: flex;
  align-items: center;
  gap: var(--anc-space-sm);
  margin: 0;
  padding: var(--anc-space-sm) var(--anc-space-md);
  border: 2px solid var(--anc-color-gold-border);
  border-radius: var(--anc-radius-sm);
  background: #FFF6CC;
  font-family: var(--anc-font-pixel);
  font-size: 0.8rem;
  animation: anc-cap-pulse 0.8s steps(2) infinite;
}

.anc-cap-grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: var(--anc-space-md);
}

@media (min-width: ${breakpoints.tablet}px) {
  .anc-cap-grid {
    grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
  }
}

.anc-cap-card {
  display: grid;
  align-content: start;
  gap: var(--anc-space-sm);
  padding: var(--anc-space-md);
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background: linear-gradient(180deg, var(--anc-color-parchment-light) 0%, var(--anc-color-parchment) 100%);
  box-shadow: inset 0 2px 0 var(--anc-color-white), 0 4px 0 var(--anc-color-stone-shadow);
}

.anc-cap-card--caught {
  border-color: var(--anc-color-moss);
  background: linear-gradient(180deg, #F3FCEB 0%, #E1F3D5 100%);
  box-shadow: inset 0 0 0 2px rgba(63, 122, 51, 0.3), 0 4px 0 var(--anc-color-moss);
}

.anc-cap-card--escaped,
.anc-cap-card--left {
  background: linear-gradient(180deg, var(--anc-color-stone-light) 0%, var(--anc-color-stone) 100%);
}

.anc-cap-card__head {
  display: flex;
  align-items: center;
  gap: var(--anc-space-sm);
}

.anc-cap-card__title {
  margin: 0;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  font-family: var(--anc-font-heading);
  font-size: 1rem;
}

.anc-cap-card__note {
  margin: 0;
  font-size: 0.9rem;
}

.anc-cap-choices {
  display: grid;
  grid-template-columns: 1fr;
  gap: var(--anc-space-xs);
}

.anc-cap-choice {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  align-items: center;
  gap: var(--anc-space-xs);
  margin: 0;
  padding: 6px 8px;
  border: 2px solid ${ink};
  border-left-width: 6px;
  border-radius: var(--anc-radius-sm);
  background: var(--anc-color-white);
}
.anc-cap-choice .anc-button {
  width: 100%;
  min-width: 0;
  padding-inline: 8px;
}

.anc-cap-choice--hint-slim { border-left-color: var(--anc-color-stone-dark); }
.anc-cap-choice--hint-fair { border-left-color: var(--anc-color-sky); }
.anc-cap-choice--hint-good { border-left-color: var(--anc-color-moss); }
.anc-cap-choice--hint-strong {
  border-left-color: var(--anc-color-sunlight-deep);
  background: #FFFBE8;
}

.anc-cap-pips {
  display: inline-flex;
  gap: 3px;
  margin-right: 2px;
}

.anc-cap-pip {
  width: 7px;
  height: 7px;
  border: 1px solid ${ink};
  background: var(--anc-color-stone-light);
}

.anc-cap-pip--lit {
  background: var(--anc-color-sunlight);
}

.anc-cap-cannot-pay {
  font-size: 0.8rem;
  font-weight: 700;
  color: var(--anc-color-ember);
}

.anc-cap-footer {
  margin: 0;
  padding-top: var(--anc-space-xs);
}

/* ==========================================================================
   6. TEAM TAB BAR & ILLUSTRATED CREATURE BESTIARY (TeamScreen + CollectionScreen)
   ========================================================================== */
.anc-team-tabs {
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--anc-space-sm);
  margin: 0;
  padding: var(--anc-space-xs) var(--anc-space-sm);
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background: linear-gradient(180deg, var(--anc-color-timber-light) 0%, var(--anc-color-timber) 28%, var(--anc-color-timber-dark) 100%);
  box-shadow: inset 0 2px 0 rgba(255, 225, 125, 0.25), 0 3px 0 ${ink};
  width: fit-content;
}

.anc-team-tabs__item {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  color: var(--anc-color-gold-bright);
}

/* ---- Active 3-Slot Party Pedestal ---- */
.anc-col-pedestal {
  border-width: 3px;
  background:
    radial-gradient(ellipse at 50% 0%, rgba(255, 232, 150, 0.52) 0%, transparent 58%),
    linear-gradient(180deg, var(--anc-color-parchment-light) 0%, var(--anc-color-parchment) 100%);
}

.anc-col-pedestal__empty-msg {
  margin: 0 0 var(--anc-space-sm);
  font-weight: 700;
  color: var(--anc-color-ink-soft);
}

.anc-col-pedestal__slots {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: var(--anc-space-sm);
}

@media (max-width: 600px) {
  .anc-col-pedestal__slots {
    grid-template-columns: 1fr;
  }
}

.anc-col-pedestal__slot {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-height: 132px;
  padding: var(--anc-space-sm);
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background: linear-gradient(180deg, var(--anc-color-white) 0%, var(--anc-color-parchment-light) 65%, var(--anc-color-parchment-deep) 100%);
  box-shadow: inset 0 2px 0 var(--anc-color-white), 0 3px 0 var(--anc-color-gold-border);
  text-align: center;
}

.anc-col-pedestal__slot--empty {
  border-style: dashed;
  border-color: var(--anc-color-stone-dark);
  background: rgba(207, 198, 180, 0.42);
  box-shadow: inset 0 2px 6px rgba(30, 23, 46, 0.12);
}

.anc-col-pedestal__rune {
  width: 44px;
  height: 44px;
  border: 2px dashed var(--anc-color-stone-dark);
  border-radius: 50%;
  opacity: 0.55;
}

.anc-col-pedestal__name {
  margin: 0;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 5px;
  font-family: var(--anc-font-heading);
  font-size: 0.92rem;
  font-weight: 800;
}

/* ---- Responsive Bestiary Grid ---- */
.anc-col-grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: var(--anc-space-md);
}

@media (min-width: ${breakpoints.tablet}px) {
  .anc-col-grid {
    grid-template-columns: repeat(auto-fill, minmax(340px, 1fr));
    align-items: start;
  }
}

.anc-col-grid > .anc-card + .anc-card {
  margin-top: 0;
}

.anc-col-card {
  display: flex;
  flex-direction: column;
  gap: var(--anc-space-sm);
  border-top-width: 5px;
}

.anc-col-card--emberoth { border-top-color: var(--anc-color-class-emberoth); }
.anc-col-card--gravorn { border-top-color: var(--anc-color-class-gravorn); }
.anc-col-card--thalune { border-top-color: var(--anc-color-class-thalune); }
.anc-col-card--zephyrn { border-top-color: var(--anc-color-class-zephyrn); }
.anc-col-card--noctharn { border-top-color: var(--anc-color-class-noctharn); }
.anc-col-card--briaroth { border-top-color: var(--anc-color-class-briaroth); }
.anc-col-card--wanderyn { border-top-color: var(--anc-color-class-wanderyn); }

.anc-col-card__hero {
  display: grid;
  grid-template-columns: auto 1fr;
  gap: var(--anc-space-md);
  align-items: center;
}

@media (max-width: 440px) {
  .anc-col-card__hero {
    grid-template-columns: 1fr;
    justify-items: center;
  }
}

.anc-col-card__stage {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  width: 204px;
  height: 204px;
  padding: 4px;
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background: linear-gradient(180deg, var(--anc-color-parchment-light) 0%, var(--anc-color-parchment-deep) 100%);
  box-shadow: inset 0 2px 0 rgba(255, 255, 255, 0.7), 0 3px 0 ${ink};
  overflow: visible;
}

.anc-col-card__stage--emberoth { background: var(--anc-color-class-emberoth-soft); border-color: var(--anc-color-class-emberoth); }
.anc-col-card__stage--gravorn { background: var(--anc-color-class-gravorn-soft); border-color: var(--anc-color-class-gravorn); }
.anc-col-card__stage--thalune { background: var(--anc-color-class-thalune-soft); border-color: var(--anc-color-class-thalune); }
.anc-col-card__stage--zephyrn { background: var(--anc-color-class-zephyrn-soft); border-color: var(--anc-color-class-zephyrn); }
.anc-col-card__stage--noctharn { background: var(--anc-color-class-noctharn-soft); border-color: var(--anc-color-class-noctharn); }
.anc-col-card__stage--briaroth { background: var(--anc-color-class-briaroth-soft); border-color: var(--anc-color-class-briaroth); }
.anc-col-card__stage--wanderyn { background: var(--anc-color-class-wanderyn-soft); border-color: var(--anc-color-class-wanderyn); }

.anc-col-card__sprite {
  display: block;
}

.anc-col-card__meta {
  display: grid;
  gap: 8px;
  min-width: 0;
}

.anc-col-card__purity-row {
  margin: 0;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  font-size: 0.88rem;
  font-weight: 700;
}

.anc-col-purity-pips {
  display: inline-flex;
  gap: 4px;
}

.anc-col-purity-pip {
  width: 12px;
  height: 8px;
  border: 2px solid ${ink};
  border-radius: 2px;
  background: var(--anc-color-stone-light);
}

.anc-col-purity-pip--lit {
  background: linear-gradient(180deg, var(--anc-color-gold-bright) 0%, var(--anc-color-sunlight) 100%);
}

/* ---- 5-Stat Visual Gauge + Plaque ---- */
.anc-col-stats-box {
  display: grid;
  gap: 6px;
  padding: var(--anc-space-sm);
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background: linear-gradient(180deg, var(--anc-color-stone-light) 0%, var(--anc-color-parchment-light) 100%);
  box-shadow: inset 0 1px 0 var(--anc-color-white);
}

.anc-col-stat-bars {
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  gap: 6px;
}

.anc-col-stat-bar {
  height: 8px;
  border: 2px solid ${ink};
  border-radius: 2px;
  background: var(--anc-color-parchment-deep);
  overflow: hidden;
}

.anc-col-stat-bar__fill {
  height: 100%;
}

.anc-col-stat-bar--hp .anc-col-stat-bar__fill { background: var(--anc-color-moss); }
.anc-col-stat-bar--atk .anc-col-stat-bar__fill { background: var(--anc-color-ember); }
.anc-col-stat-bar--def .anc-col-stat-bar__fill { background: var(--anc-color-stone-shadow); }
.anc-col-stat-bar--spd .anc-col-stat-bar__fill { background: var(--anc-color-class-zephyrn); }
.anc-col-stat-bar--luck .anc-col-stat-bar__fill { background: var(--anc-color-sunlight-deep); }

.anc-col-stats-text {
  margin: 0;
  font-family: var(--anc-font-numeric);
  font-size: 0.82rem;
  font-weight: 700;
  line-height: 1.45;
  color: ${ink};
}

.anc-col-healer {
  display: flex;
  align-items: center;
  gap: 6px;
  margin: 0;
  padding: 5px 10px;
  border: 2px solid var(--anc-color-moss);
  border-radius: var(--anc-radius-sm);
  background: #E2F2DB;
  font-size: 0.84rem;
  font-weight: 800;
  color: #21451B;
}

/* ---- 5 Crisp Part-Skill Strips ---- */
.anc-col-parts {
  display: grid;
  gap: 6px;
}

.anc-col-part {
  display: grid;
  gap: 4px;
  padding: 7px 10px;
  border: 2px solid ${ink};
  border-left-width: 5px;
  border-radius: var(--anc-radius-sm);
  background: var(--anc-color-parchment-light);
}

.anc-col-part--emberoth { border-left-color: var(--anc-color-class-emberoth); }
.anc-col-part--gravorn { border-left-color: var(--anc-color-class-gravorn); }
.anc-col-part--thalune { border-left-color: var(--anc-color-class-thalune); }
.anc-col-part--zephyrn { border-left-color: var(--anc-color-class-zephyrn); }
.anc-col-part--noctharn { border-left-color: var(--anc-color-class-noctharn); }
.anc-col-part--briaroth { border-left-color: var(--anc-color-class-briaroth); }

.anc-col-part--ex {
  border-top-color: var(--anc-color-gold-border);
  border-right-color: var(--anc-color-gold-border);
  border-bottom-color: var(--anc-color-gold-border);
  background: linear-gradient(90deg, #FFF7D1 0%, var(--anc-color-parchment-light) 100%);
  box-shadow: inset 0 0 0 1px var(--anc-color-ex-gleam);
}

.anc-col-part__text {
  margin: 0;
  font-size: 0.84rem;
  line-height: 1.38;
}

.anc-col-part__icon {
  display: inline-block;
  vertical-align: -2px;
  margin-right: 5px;
  color: var(--anc-color-timber);
}

.anc-col-card__footer {
  margin: auto 0 0;
  padding-top: var(--anc-space-sm);
  border-top: 2px solid var(--anc-color-parchment-deep);
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--anc-space-xs);
  font-size: 0.84rem;
}

/* ==========================================================================
   7. BREEDING NEST INCUBATOR & GENETIC PAIRING SHRINE (#117)
   ========================================================================== */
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
  grid-template-columns: 1fr;
  gap: var(--anc-space-sm);
}

@media (min-width: ${breakpoints.tablet}px) {
  .anc-brd-nest-grid {
    grid-template-columns: repeat(auto-fit, minmax(195px, 1fr));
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

.anc-brd-nest--hatched {
  border-color: var(--anc-color-gold-border);
  background: linear-gradient(180deg, #FFFCE6 0%, #FDE49B 100%);
  box-shadow: inset 0 0 0 2px var(--anc-color-ex-gleam), 0 4px 0 var(--anc-color-gold-border);
}

.anc-brd-nest__egg {
  display: block;
  image-rendering: pixelated;
}

.anc-brd-nest--incubating .anc-brd-nest__egg {
  animation: anc-brd-egg-wobble 2.2s steps(4) infinite;
}

.anc-brd-nest--hatched .anc-brd-nest__egg {
  animation: anc-brd-egg-glow 1.1s steps(2) infinite;
}

.anc-brd-nest__text {
  margin: 0;
  font-size: 0.84rem;
  line-height: 1.4;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
}

/* ---- Side-by-Side Parent Pairing Pedestal ---- */
.anc-brd-pedestal {
  display: grid;
  grid-template-columns: 1fr auto 1fr;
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

@media (max-width: 560px) {
  .anc-brd-pedestal {
    grid-template-columns: 1fr;
    justify-items: center;
  }
}

.anc-brd-pedestal__slot {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-height: 158px;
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

.anc-brd-pedestal__sprite {
  transform: scale(0.76);
  transform-origin: center;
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

.anc-brd-pair__summary {
  margin: 0 0 var(--anc-space-sm);
  font-family: var(--anc-font-heading);
  font-weight: 800;
  font-size: 1rem;
}

.anc-brd-pair__cost {
  margin: 0 0 var(--anc-space-sm);
  padding: var(--anc-space-xs) var(--anc-space-md);
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background: var(--anc-color-parchment-light);
  font-size: 0.9rem;
  font-weight: 700;
}

.anc-brd-pair__runes {
  display: flex;
  flex-wrap: wrap;
  gap: var(--anc-space-sm);
  margin-bottom: var(--anc-space-sm);
}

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

.anc-brd-rune--high {
  background: linear-gradient(180deg, #F5EBFF 0%, #E2D1FB 100%);
  border-color: var(--anc-color-plum);
}

.anc-brd-rune--medium {
  background: linear-gradient(180deg, #FFF7D6 0%, #FBE29D 100%);
  border-color: var(--anc-color-gold-border);
}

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

.anc-brd-pair__action {
  margin: 0;
}

/* ---- Visual Parent Selector Grid ---- */
.anc-brd-picker-note {
  margin: 0 0 var(--anc-space-sm);
  font-weight: 700;
  color: var(--anc-color-ink-soft);
}

.anc-brd-picker-grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: var(--anc-space-sm);
}

@media (min-width: ${breakpoints.tablet}px) {
  .anc-brd-picker-grid {
    grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
  }
}

.anc-brd-picker-card {
  display: grid;
  grid-template-columns: auto 1fr;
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

.anc-brd-picker-card--spent {
  opacity: 0.72;
  background: var(--anc-color-stone-light);
}

.anc-brd-picker-card__body {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 5px;
  font-size: 0.85rem;
  line-height: 1.4;
}

.anc-brd-pips {
  display: inline-flex;
  gap: 3px;
}

.anc-brd-pip {
  width: 7px;
  height: 7px;
  border: 1px solid ${ink};
  background: var(--anc-color-stone-light);
}

.anc-brd-pip--lit {
  background: var(--anc-color-moss);
}

/* ==========================================================================
   Keyframes & Reduced Motion
   ========================================================================== */
@keyframes anc-b-aura-pulse {
  0%, 100% { transform: scale(1); filter: brightness(1); }
  50% { transform: scale(1.06); filter: brightness(1.12); }
}

@keyframes anc-b-caret-bob {
  0%, 100% { transform: translate(-50%, 0); }
  50% { transform: translate(-50%, -3px); }
}

@keyframes anc-b-target-pulse {
  0%, 100% { filter: brightness(1); }
  50% { filter: brightness(1.14); }
}

@keyframes anc-b-drawer-in {
  0% { opacity: 0.35; transform: translateY(-4px); }
  100% { opacity: 1; transform: translateY(0); }
}

@keyframes anc-cap-pulse {
  0%, 100% { filter: brightness(1); }
  50% { filter: brightness(1.06); }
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

@media (prefers-reduced-motion: reduce) {
  .anc-b-figure--acting .anc-b-figure__ring,
  .anc-b-figure__turn-caret,
  .anc-b-figure--targetable .anc-b-figure__ring,
  .anc-b-figure__reticle,
  .anc-b-inspector,
  .anc-cap-rolling,
  .anc-brd-nest--incubating .anc-brd-nest__egg,
  .anc-brd-nest--hatched .anc-brd-nest__egg {
    animation: none;
  }
}
`;

/** Injects the Daylight Shrine battle/collection/breeding stylesheet once in the browser. */
export function useBattleScreenStyles(): void {
  useIsomorphicLayoutEffect(() => {
    if (typeof document === "undefined") return;
    if (document.getElementById(STYLE_ELEMENT_ID)) return;
    const style = document.createElement("style");
    style.id = STYLE_ELEMENT_ID;
    style.setAttribute("data-anc-battle-screens", "");
    style.textContent = battleScreenCss;
    document.head.appendChild(style);
  }, []);
}
