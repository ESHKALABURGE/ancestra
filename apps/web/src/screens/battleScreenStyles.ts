// Shared Daylight Shrine 16-bit RPG styles & creature sprite-part resolvers for
// BattleScreen, CaptureStep, CollectionScreen, TeamScreen, and BreedingScreen (#111, #117, #196, #207).
import { useEffect, useLayoutEffect } from "react";
import {
  breakpoints,
  DEFAULT_CLASS_PARTS,
  getDefaultPartForSlot,
  isCreatureClassId,
  isRootClassId,
  isSafeArtUrl,
  isUndiscoveredSkillCard,
  lookupSkillVisual,
  resolveHiddenPartVisual,
  resolveSidedPartArtUrls,
  resolveSkillCardVisual,
  type CreaturePartSlot,
  type CreatureSpritePart,
  type RootClassId,
  type ServerPartLook,
  type ServerSkillMetadata,
} from "../ui-kit";

const useIsomorphicLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;

const STYLE_ELEMENT_ID = "anc-battle-screens-css";

/** Widest phone viewport: matches ui-kit PHONE_MAX_WIDTH just below the tablet breakpoint (screens.md section 1, #172). */
export const BATTLE_PHONE_MAX_WIDTH = `${breakpoints.tablet - 0.02}px`;

/** Portrait phone breakpoint covering 375px-430px iPhones up to 540px for single-column collection cards (#172). */
export const BATTLE_COMPACT_PHONE_MAX_WIDTH = "540px";

/** Multi-element slot recipe for Wanderyn when no explicit skill parts are provided (zero hardcoded practice skill IDs). */
const WANDERYN_DEFAULT_SLOTS: readonly { classId: RootClassId; part: CreaturePartSlot }[] = [
  { classId: "zephyrn", part: "crown" },
  { classId: "emberoth", part: "eyes" },
  { classId: "gravorn", part: "arms" },
  { classId: "briaroth", part: "mantle" },
  { classId: "thalune", part: "tail" },
];

/** Default 5-part visual rig for a class when skills are omitted (e.g. capture cards or empty test fixtures). */
export function resolveDefaultClassParts(classId: string): CreatureSpritePart[] {
  const key = classId.trim().toLowerCase();
  if (isRootClassId(key)) {
    return DEFAULT_CLASS_PARTS[key].map((part) => ({ ...part }));
  }
  if (key === "wanderyn") {
    return WANDERYN_DEFAULT_SLOTS.flatMap(({ classId: slotClass, part }) => {
      const def = getDefaultPartForSlot(slotClass, part);
      return def ? [def] : [];
    });
  }
  return [];
}

/** Input shape for a creature's skill list on BattleScreen (accepts optional Season 1 server visual fields on both revealed and undiscovered "?" slots). */
export type BattleVisualSkill =
  | ({ hidden: true; part: CreaturePartSlot; key?: string; partVisual?: Partial<ServerPartLook> | null } & Omit<
      Partial<ServerPartLook>,
      "part"
    >)
  | ({ hidden?: false; skillId: string; part: CreaturePartSlot | null; ex?: boolean } & Omit<
      Partial<ServerSkillMetadata>,
      "skillId" | "part" | "hidden"
    >);

/**
 * Resolves layered 96x96 visual parts for a battle creature (Season 1 Seed server-first contract, battle.md §5.2).
 * - Server-supplied `partArtUrl`/`rarePartArtUrl`, `artAssetKey`, and `classId` always win first.
 * - Undiscovered "?" wild slots STILL draw their server-supplied body-part look on the creature sprite
 *   (so players can visually spot rare parts in the wild before discovering the skill card), while using an
 *   opaque non-leaking layer key and falling back to the class default slot part only when no server look is sent.
 */
export function resolveBattleCreatureParts(
  classId: string,
  skills: readonly BattleVisualSkill[],
  creaturePartLooks?: readonly ServerPartLook[],
): CreatureSpritePart[] {
  const key = classId.trim().toLowerCase();
  const rootFallback: RootClassId | null = isRootClassId(key) ? key : null;
  const lookBySlot = new Map<CreaturePartSlot, ServerPartLook>();
  if (creaturePartLooks) {
    for (const look of creaturePartLooks) {
      lookBySlot.set(look.part, look);
    }
  }

  if (skills.length === 0) {
    if (lookBySlot.size > 0) {
      const fromLooks: CreatureSpritePart[] = [];
      for (const look of lookBySlot.values()) {
        const partSpec = resolveHiddenPartVisual(look, classId, look);
        if (partSpec) fromLooks.push(partSpec);
      }
      if (fromLooks.length > 0) return fromLooks;
    }
    return resolveDefaultClassParts(classId);
  }

  const resolved: CreatureSpritePart[] = [];
  for (const card of skills) {
    if (card.part === null) continue;
    const slotLook = lookBySlot.get(card.part);
    if (card.hidden || isUndiscoveredSkillCard(card)) {
      const hiddenSpec = resolveHiddenPartVisual(
        {
          ...(card as Partial<ServerPartLook> & { partVisual?: Partial<ServerPartLook> | null }),
          part: card.part,
        },
        classId,
        slotLook,
      );
      if (hiddenSpec) resolved.push(hiddenSpec);
      continue;
    }
    const nested = card.partVisual ?? undefined;
    const serverPartUrl = isSafeArtUrl(slotLook?.rarePartArtUrl)
      ? slotLook.rarePartArtUrl.trim()
      : isSafeArtUrl(slotLook?.partArtUrl)
        ? slotLook.partArtUrl.trim()
        : isSafeArtUrl(nested?.rarePartArtUrl)
          ? nested.rarePartArtUrl.trim()
          : isSafeArtUrl(nested?.partArtUrl)
            ? nested.partArtUrl.trim()
            : isSafeArtUrl(card.rarePartArtUrl)
              ? card.rarePartArtUrl.trim()
              : isSafeArtUrl(card.partArtUrl)
                ? card.partArtUrl.trim()
                : undefined;
    const explicitAssetKey =
      slotLook?.artAssetKey?.trim() ||
      slotLook?.assetKey?.trim() ||
      nested?.artAssetKey?.trim() ||
      nested?.assetKey?.trim() ||
      card.artAssetKey?.trim() ||
      card.assetKey?.trim() ||
      undefined;
    const explicitServerClass = (
      slotLook?.classId ??
      slotLook?.rootClassId ??
      nested?.classId ??
      nested?.rootClassId ??
      card.classId ??
      card.rootClassId ??
      ""
    )
      .trim()
      .toLowerCase();
    const sided = resolveSidedPartArtUrls(card.part, slotLook, nested, card);
    const hasServerVisual = Boolean(
      serverPartUrl ||
        explicitAssetKey ||
        sided.left ||
        sided.right ||
        (explicitServerClass && isCreatureClassId(explicitServerClass)),
    );
    const practiceVisual = lookupSkillVisual(card.skillId);

    if (hasServerVisual || practiceVisual) {
      const visual = resolveSkillCardVisual(
        {
          ...card,
          ...(nested ?? {}),
          ...(slotLook ?? {}),
          skillId: card.skillId,
          part: card.part,
        },
        rootFallback,
      );
      resolved.push({
        skillId: card.skillId,
        classId: visual.rootClassId ?? visual.classId ?? (key || "wanderyn"),
        part: visual.part ?? card.part,
        ex: Boolean(card.ex),
        ...(card.hasBackLayer || nested?.hasBackLayer || slotLook?.hasBackLayer ? { hasBackLayer: true } : {}),
        ...(explicitAssetKey ? { artAssetKey: explicitAssetKey } : {}),
        ...(serverPartUrl ? { artUrl: serverPartUrl } : {}),
        ...(visual.partBackArtUrl ? { backArtUrl: visual.partBackArtUrl } : {}),
        ...(sided.left ? { artUrlLeft: sided.left } : {}),
        ...(sided.right ? { artUrlRight: sided.right } : {}),
      });
    } else if (rootFallback) {
      const def = getDefaultPartForSlot(rootFallback, card.part);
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

/** Input shape for a creature's five genes on CollectionScreen & BreedingScreen (Season 1 server-aware). */
export interface CollectionVisualPart extends Partial<ServerSkillMetadata> {
  part: CreaturePartSlot;
  skillId: string;
  ex: boolean;
  skill?: (Partial<ServerSkillMetadata> & { name?: string }) | null;
}

/** Resolves exact cross-class layered parts + EX gleam for an owned creature in Collection / Team / Breeding. */
export function resolveCollectionCreatureParts(
  classId: string,
  parts: readonly CollectionVisualPart[],
): CreatureSpritePart[] {
  const key = classId.trim().toLowerCase();
  const rootFallback: RootClassId | null = isRootClassId(key) ? key : null;

  return parts.map((gene) => {
    const merged: ServerSkillMetadata = {
      ...gene,
      ...(gene.skill ?? {}),
      skillId: gene.skillId,
      part: gene.part,
    };
    const serverPartUrl = isSafeArtUrl(merged.rarePartArtUrl)
      ? merged.rarePartArtUrl.trim()
      : isSafeArtUrl(merged.partArtUrl)
        ? merged.partArtUrl.trim()
        : undefined;
    const explicitAssetKey = merged.artAssetKey?.trim() || merged.assetKey?.trim() || undefined;
    const explicitServerClass = (merged.classId ?? merged.rootClassId ?? "").trim().toLowerCase();
    const sided = resolveSidedPartArtUrls(gene.part, merged);
    const hasServerVisual = Boolean(
      serverPartUrl ||
        explicitAssetKey ||
        sided.left ||
        sided.right ||
        (explicitServerClass && isCreatureClassId(explicitServerClass)),
    );
    const practiceVisual = lookupSkillVisual(gene.skillId);

    if (hasServerVisual || practiceVisual) {
      const visual = resolveSkillCardVisual(merged, rootFallback);
      return {
        skillId: gene.skillId,
        classId: visual.rootClassId ?? visual.classId ?? (key || "wanderyn"),
        part: gene.part,
        ex: gene.ex,
        ...(merged.hasBackLayer ? { hasBackLayer: true } : {}),
        ...(explicitAssetKey ? { artAssetKey: explicitAssetKey } : {}),
        ...(serverPartUrl ? { artUrl: serverPartUrl } : {}),
        ...(visual.partBackArtUrl ? { backArtUrl: visual.partBackArtUrl } : {}),
        ...(sided.left ? { artUrlLeft: sided.left } : {}),
        ...(sided.right ? { artUrlRight: sided.right } : {}),
      };
    }
    if (rootFallback) {
      const def = getDefaultPartForSlot(rootFallback, gene.part);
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

/** Resolves the elemental root class & rarity for a cast skill's Battle VFX (server metadata wins first, #207, #522). */
export function resolveSkillVfxMeta(
  skillId: string,
  casterClassId: string,
  serverSkill?: ServerSkillMetadata | null,
): { rootClassId: RootClassId; rare: boolean } {
  const visual = resolveSkillCardVisual(
    {
      ...(serverSkill ?? {}),
      skillId: serverSkill?.skillId ?? skillId,
    },
    casterClassId,
  );
  if (visual.rootClassId) {
    return { rootClassId: visual.rootClassId, rare: visual.rare };
  }
  const key = casterClassId.trim().toLowerCase();
  if (isRootClassId(key)) {
    return { rootClassId: key, rare: visual.rare };
  }
  return { rootClassId: "gravorn", rare: visual.rare };
}

/** CSS class modifier for an Ancestra creature class id (safe for unknown test classes). */
export function classColorKey(classId: string): string {
  const key = classId.trim().toLowerCase();
  return isCreatureClassId(key) ? key : "wanderyn";
}

/** Region-matched 16-bit painted battle backdrop descriptor. */
export interface BattleBackdrop {
  id: "wakeshore" | "cinderback" | "underglow";
  src: string;
  label: string;
}

const BATTLE_BACKDROPS: Readonly<Record<BattleBackdrop["id"], BattleBackdrop>> = {
  wakeshore: { id: "wakeshore", src: "/assets/battle/bg-wakeshore.png", label: "Wakeshore" },
  cinderback: { id: "cinderback", src: "/assets/battle/bg-cinderback.png", label: "Cinderback" },
  underglow: { id: "underglow", src: "/assets/battle/bg-underglow.png", label: "Underglow" },
};

/**
 * Maps the current battle region name or region grid cell to its painted 16-bit battle arena backdrop.
 * Checks regionName first (supporting both canonical names and lore/region aliases), then falls back to regionCell,
 * defaulting cleanly to Wakeshore when no region context is present.
 */
export function resolveBattleBackdrop(
  regionName?: string | null,
  regionCell?: { x: number; y: number } | null,
): BattleBackdrop {
  const normalized = (regionName ?? "").trim().toLowerCase();
  if (normalized) {
    if (
      normalized.includes("underglow") ||
      normalized.includes("inside the volcano") ||
      normalized.includes("region 3") ||
      normalized.includes("region-3") ||
      normalized.includes("locked-region") ||
      normalized.includes("locked region")
    ) {
      return BATTLE_BACKDROPS.underglow;
    }
    if (
      normalized.includes("cinderback") ||
      normalized.includes("volcano slopes") ||
      normalized.includes("region 2") ||
      normalized.includes("region-2")
    ) {
      return BATTLE_BACKDROPS.cinderback;
    }
    if (
      normalized.includes("wakeshore") ||
      normalized.includes("awakening coast") ||
      normalized.includes("region 1") ||
      normalized.includes("region-1")
    ) {
      return BATTLE_BACKDROPS.wakeshore;
    }
  }

  if (regionCell) {
    if (regionCell.x === 0 && regionCell.y === 0) {
      return BATTLE_BACKDROPS.underglow;
    }
    if (regionCell.x === 0 && regionCell.y === 1) {
      return BATTLE_BACKDROPS.cinderback;
    }
    if (regionCell.x === 1 && regionCell.y === 1) {
      return BATTLE_BACKDROPS.wakeshore;
    }
  }

  return BATTLE_BACKDROPS.wakeshore;
}

const ink = "var(--anc-color-ink)";

/**
 * Unified Daylight Shrine 16-bit pixel-RPG stylesheet for Battle, Capture, Collection, Team & Breeding.
 * Injected once into document.head in browsers via `useBattleScreenStyles()` so SSR/test markup stays clean.
 */
export const battleScreenCss = `
/* ==========================================================================
   Shared Shrine Status Line & Zero-Scroll Viewport Battle Wrappers
   ========================================================================== */
.anc-frame:has(.anc-b-shell--viewport) {
  height: 100vh;
  height: 100dvh;
  max-height: 100dvh;
  min-height: 0;
  overflow: hidden;
}

.anc-frame__main:has(> .anc-b-shell--viewport) {
  padding: 0;
  max-width: none;
  width: 100%;
  min-height: 0;
  overflow: hidden;
  display: flex;
  flex-direction: column;
}

.anc-frame--sidebar-collapsed .anc-frame__main:has(> .anc-b-shell--viewport) {
  padding-top: 0;
}

@media (min-width: 1024px) {
  .anc-frame--sidebar-collapsed .anc-b-topbar {
    padding-left: 168px;
  }
}

.anc-frame__main:has(> .anc-b-shell--ended) {
  padding: var(--anc-space-sm) var(--anc-space-md);
  max-width: none;
  width: 100%;
}

.anc-b-shell,
.anc-col-shell,
.anc-team-shell,
.anc-brd-shell {
  display: grid;
  gap: var(--anc-space-md);
  color: ${ink};
}

/* Active Battle & Pre-Battle Full-Screen Zero-Scroll Container */
.anc-b-shell--viewport {
  position: relative;
  width: 100%;
  height: calc(100vh - 56px);
  height: calc(100dvh - 56px);
  max-height: calc(100dvh - 56px);
  overflow: hidden;
  display: grid;
  grid-template-rows: auto minmax(0, 1fr) auto;
  gap: 0;
  min-height: 0;
}

@media (max-width: 1023px) {
  .anc-frame:has(.anc-frame__nav) .anc-b-shell--viewport {
    height: calc(100vh - 116px);
    height: calc(100dvh - 116px);
    max-height: calc(100dvh - 116px);
  }
}

.anc-frame:has(.anc-b-shell--viewport) .anc-frame__main:has(> .anc-b-shell--viewport) > .anc-b-shell--viewport {
  flex: 1 1 auto;
  height: 100%;
  max-height: 100%;
  min-height: 0;
}

/* Ended Battle / Capture Container (clean internal scroll so Capture cards never clip) */
.anc-b-shell--ended {
  position: relative;
  display: grid;
  gap: var(--anc-space-sm);
  max-width: 1180px;
  width: 100%;
  margin: 0 auto;
  overflow-y: auto;
  max-height: calc(100dvh - 64px);
  padding-bottom: var(--anc-space-md);
}

@media (max-width: 1023px) {
  .anc-frame:has(.anc-frame__nav) .anc-b-shell--ended {
    max-height: calc(100dvh - 124px);
  }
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

.anc-b-shell--viewport > p[role="status"]:not(:empty) {
  position: absolute;
  top: 52px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 36;
  max-width: min(560px, calc(100% - 24px));
  pointer-events: none;
}

/* ==========================================================================
   1. PRE-BATTLE ENCOUNTER SHRINE PLAQUE (status === "notStarted")
   ========================================================================== */
.anc-b-shell--not-started {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: var(--anc-space-md);
  background-color: #201929;
  background-size: cover;
  background-position: center bottom;
  background-repeat: no-repeat;
  image-rendering: pixelated;
  image-rendering: crisp-edges;
}

.anc-b-encounter {
  max-width: 680px;
  margin: 0 auto;
  width: 100%;
  max-height: 100%;
  overflow-y: auto;
  border-width: 3px;
  background: rgba(251, 243, 222, 0.96);
  box-shadow:
    inset 0 0 0 2px var(--anc-color-sunlight),
    inset 0 4px 0 rgba(255, 255, 255, 0.7),
    0 12px 28px rgba(18, 13, 28, 0.55),
    0 6px 0 ${ink};
}

.anc-b-encounter--boss {
  border-color: var(--anc-color-ember);
  background:
    radial-gradient(circle at 82% 14%, rgba(242, 179, 61, 0.24) 0%, transparent 45%),
    linear-gradient(180deg, rgba(255, 243, 228, 0.97) 0%, rgba(244, 232, 200, 0.97) 65%, rgba(232, 199, 148, 0.97) 100%);
  box-shadow:
    inset 0 0 0 2px var(--anc-color-ember),
    inset 0 0 0 4px var(--anc-color-sunlight),
    0 12px 28px rgba(18, 13, 28, 0.58),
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
  background: linear-gradient(180deg, rgba(253, 232, 176, 0.92) 0%, rgba(231, 206, 147, 0.9) 100%);
  box-shadow: inset 0 2px 0 rgba(255, 255, 255, 0.55), 0 3px 0 var(--anc-color-stone-shadow);
}

.anc-b-encounter--boss .anc-b-encounter__stage {
  background: linear-gradient(180deg, #9F3C2C 0%, #6D2620 100%);
  color: var(--anc-color-parchment-light);
}

.anc-b-encounter__crest {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 60px;
  height: 60px;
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
  font-size: 1.02rem;
  line-height: 1.42;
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
  font-size: 0.9rem;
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
   2. ZERO-SCROLL DYNAMIC 3V3 PAINTED ARENA + COLLECTIBLE CARD DOCK LAYOUT
   ========================================================================== */
.anc-b-layout {
  position: relative;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  min-width: 0;
  min-height: 0;
}

.anc-b-layout--viewport {
  grid-row: 1 / -1;
  height: 100%;
  grid-template-columns: minmax(0, 1fr) auto;
  grid-template-rows: auto minmax(0, 1fr);
  grid-template-areas:
    "topbar log"
    "stage stage";
  gap: 0;
  overflow: hidden;
}

.anc-b-layout--ended {
  grid-template-rows: auto auto;
  grid-template-areas:
    "topbar"
    "stage";
  gap: var(--anc-space-sm);
}

.anc-b-layout > * { min-width: 0; }

.anc-b-area-topbar { grid-area: topbar; }
.anc-b-area-stage { grid-area: stage; }

/* ---- Result Banner Card (Ended Battles & Capture) ---- */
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
  font-size: 1.02rem;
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

/* ---- Slim Top Turn-Order Timeline Ribbon ---- */
.anc-b-topbar {
  position: relative;
  z-index: 6;
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  padding: 5px 8px 5px 10px;
  background: linear-gradient(180deg, var(--anc-color-timber-light) 0%, var(--anc-color-timber) 26%, var(--anc-color-timber-dark) 100%);
  border-bottom: 2px solid ${ink};
  box-shadow: inset 0 1px 0 rgba(255, 225, 125, 0.26), inset 0 -2px 0 var(--anc-color-sunlight-deep);
}

.anc-b-layout--ended .anc-b-topbar:empty {
  display: none;
}

.anc-b-layout--ended .anc-b-topbar {
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
}

.anc-b-topbar__modifier {
  flex: none;
}

.anc-b-timeline {
  display: flex;
  align-items: center;
  gap: 8px;
  flex: 1 1 auto;
  min-width: 0;
}

.anc-b-timeline__label {
  flex: none;
  font-family: var(--anc-font-pixel);
  font-size: 0.6rem;
  font-weight: 700;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: var(--anc-color-gold-bright);
  text-shadow: 0 2px 0 ${ink};
  white-space: nowrap;
}

@media (max-width: 679px) {
  .anc-b-topbar {
    padding: 4px 6px 4px 6px;
  }
  .anc-b-timeline__label {
    font-size: 0.52rem;
  }
}

.anc-b-timeline ol {
  display: flex;
  align-items: center;
  gap: 6px;
  flex: 1 1 auto;
  min-width: 0;
  max-width: 100%;
  margin: 0;
  padding: 1px 2px;
  list-style: none;
  overflow-x: auto;
  scrollbar-color: var(--anc-color-sunlight) var(--anc-color-timber-dark);
  scrollbar-width: thin;
}

.anc-b-timeline ol > li {
  flex: none;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 2px 8px 2px 4px;
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background: linear-gradient(180deg, var(--anc-color-parchment-light) 0%, var(--anc-color-parchment) 100%);
  color: ${ink};
  font-size: 0.74rem;
  font-weight: 800;
  white-space: nowrap;
  box-shadow: inset 0 1px 0 var(--anc-color-white), 0 2px 0 ${ink};
}

.anc-b-timeline ol > li:first-child {
  background: linear-gradient(180deg, var(--anc-color-gold-bright) 0%, var(--anc-color-sunlight) 100%);
  border-color: ${ink};
  box-shadow: inset 0 1px 0 var(--anc-color-white), 0 0 0 1.5px var(--anc-color-gold-bright), 0 2px 0 ${ink};
}

.anc-b-timeline ol > li .anc-badge {
  padding: 1px 4px;
  font-size: 0.58rem;
}

.anc-b-timeline__avatar {
  width: 24px;
  height: 24px;
}

.anc-b-timeline__avatar .anc-creature-avatar__sprite {
  transform: scale(0.26);
}

/* ---- Unified Seamless Full-Bleed Painted Biome Battle Stage ---- */
.anc-b-stage {
  position: relative;
  display: flex;
  flex-direction: column;
  width: 100%;
  height: 100%;
  min-width: 0;
  min-height: 0;
  background-color: #211B2B;
  background-size: cover;
  background-position: center bottom;
  background-repeat: no-repeat;
  image-rendering: pixelated;
  image-rendering: crisp-edges;
  overflow: hidden;
}

.anc-b-stage--ended {
  min-height: 260px;
  border: 3px solid ${ink};
  border-radius: var(--anc-radius-sm);
  box-shadow: 0 4px 0 ${ink};
}

.anc-b-stage--wakeshore {
  box-shadow: inset 0 2px 0 rgba(255, 248, 224, 0.28);
}

.anc-b-stage--cinderback {
  box-shadow: inset 0 0 28px rgba(217, 84, 62, 0.22);
}

.anc-b-stage--underglow {
  box-shadow: inset 0 0 32px rgba(242, 134, 48, 0.28);
}

.anc-b-stage--boss {
  box-shadow:
    inset 0 0 0 2px rgba(242, 179, 61, 0.42),
    inset 0 0 36px rgba(181, 64, 47, 0.28);
}

/* Upper-to-Mid Transparent 3v3 Battlefield Layer Inside the Seamless Painted Stage */
.anc-b-arena {
  position: relative;
  display: flex;
  flex-direction: column;
  flex: 1 1 0;
  min-width: 0;
  min-height: 0;
  padding: 12px 8px 8px;
  background: transparent;
  overflow: hidden;
}

.anc-b-stage--ended .anc-b-arena {
  flex: 1 1 auto;
  overflow: visible;
}

@media (min-width: 680px) {
  .anc-b-arena {
    padding: 16px 18px 8px;
  }
}

@media (min-width: ${breakpoints.laptop}px) {
  .anc-b-arena {
    padding: 16px 18px 8px;
  }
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
  min-height: 180px;
}

/* Opposing Left (Player) vs Right (Wild) 3v3 Formations Grounded on Painted Floor */
.anc-b-arena__field {
  position: relative;
  z-index: 2;
  flex: 1 1 0;
  min-height: 0;
  width: 100%;
  max-width: 1280px;
  margin: 0 auto;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 6px;
  align-items: stretch;
}

@media (min-width: 680px) {
  .anc-b-arena__field {
    gap: 20px;
  }
}

@media (min-width: ${breakpoints.laptop}px) {
  .anc-b-arena__field {
    gap: clamp(24px, 3.6vw, 64px);
  }
}

.anc-b-formation {
  position: relative;
  min-width: 0;
  min-height: 0;
  height: 100%;
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
  gap: 4px;
}

.anc-b-formation__label {
  align-self: flex-start;
  margin: 0 0 auto;
  padding: 2px 8px;
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background: rgba(251, 243, 222, 0.92);
  font-family: var(--anc-font-pixel);
  font-size: 0.56rem;
  font-weight: 700;
  letter-spacing: 0.03em;
  color: ${ink};
  box-shadow: 0 2px 0 rgba(30, 23, 46, 0.42);
}

.anc-b-formation--player .anc-b-formation__label {
  border-left: 5px solid var(--anc-color-moss);
}

.anc-b-formation--wild .anc-b-formation__label {
  align-self: flex-end;
  border-right: 5px solid var(--anc-color-ember);
}

.anc-b-layout--ended .anc-b-formation--wild .anc-b-formation__label {
  margin-right: 96px;
}

.anc-b-formation__slots {
  min-width: 0;
  min-height: 0;
  display: flex;
  flex-direction: column;
  justify-content: space-evenly;
  gap: 4px;
  align-items: center;
  flex: 1 1 auto;
}

/* Mobile staggered depth nudges while preserving clean left-vs-right faceoff at 390px (0px horizontal overflow) */
@media (max-width: 679px) {
  .anc-b-formation--player .anc-b-figure--slot-0 { align-self: flex-end; }
  .anc-b-formation--player .anc-b-figure--slot-1 { align-self: flex-start; }
  .anc-b-formation--player .anc-b-figure--slot-2 { align-self: flex-end; }

  .anc-b-formation--wild .anc-b-figure--slot-0 { align-self: flex-start; }
  .anc-b-formation--wild .anc-b-figure--slot-1 { align-self: flex-end; }
  .anc-b-formation--wild .anc-b-figure--slot-2 { align-self: flex-start; }
}

/* Tablet & Desktop grounded 2.5D courtyard-floor perspective formation (all fighters planted on lower ~58% floor) */
@media (min-width: 680px) {
  .anc-b-formation__label {
    position: absolute;
    top: 0;
    left: 0;
    margin: 0;
    z-index: 6;
  }

  .anc-b-formation--wild .anc-b-formation__label {
    left: auto;
    right: 0;
  }

  .anc-b-layout--ended .anc-b-formation--wild .anc-b-formation__label {
    margin-right: 0;
    right: 98px;
  }

  .anc-b-formation__slots {
    flex: 0 1 auto;
    width: 100%;
  }

  .anc-b-formation__slots--n1 {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    align-items: end;
    justify-items: center;
    padding-bottom: 8px;
  }
  .anc-b-formation__slots--n1 .anc-b-figure--slot-0 {
    transform: translateY(-10px);
    z-index: 3;
  }

  .anc-b-formation__slots--n2 > .anc-b-figure,
  .anc-b-formation__slots--n3 > .anc-b-figure {
    grid-row: 1;
  }

  .anc-b-formation__slots--n2 {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 8px;
    align-items: end;
    justify-items: center;
    padding-bottom: 6px;
  }
  .anc-b-formation--player .anc-b-formation__slots--n2 .anc-b-figure--slot-0 {
    grid-column: 2;
    transform: translateY(-4px);
    z-index: 3;
  }
  .anc-b-formation--player .anc-b-formation__slots--n2 .anc-b-figure--slot-1 {
    grid-column: 1;
    transform: translateY(-14px);
    z-index: 2;
  }
  .anc-b-formation--wild .anc-b-formation__slots--n2 .anc-b-figure--slot-0 {
    grid-column: 1;
    transform: translateY(-4px);
    z-index: 3;
  }
  .anc-b-formation--wild .anc-b-formation__slots--n2 .anc-b-figure--slot-1 {
    grid-column: 2;
    transform: translateY(-14px);
    z-index: 2;
  }

  .anc-b-formation__slots--n3 {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 2px;
    align-items: end;
    justify-items: center;
    padding-bottom: 6px;
  }
  /* Player 3v3 perspective wedge grounded squarely on the temple courtyard stones above the floating card dock */
  .anc-b-formation--player .anc-b-formation__slots--n3 .anc-b-figure--slot-1 {
    grid-column: 1;
    transform: translateY(-20px);
    z-index: 2;
  }
  .anc-b-formation--player .anc-b-formation__slots--n3 .anc-b-figure--slot-2 {
    grid-column: 2;
    transform: translateY(-4px);
    z-index: 4;
  }
  .anc-b-formation--player .anc-b-formation__slots--n3 .anc-b-figure--slot-0 {
    grid-column: 3;
    transform: translateY(-12px);
    z-index: 3;
  }

  /* Wild 3v3 mirror perspective wedge grounded squarely on the temple courtyard stones above the floating card dock */
  .anc-b-formation--wild .anc-b-formation__slots--n3 .anc-b-figure--slot-0 {
    grid-column: 1;
    transform: translateY(-12px);
    z-index: 3;
  }
  .anc-b-formation--wild .anc-b-formation__slots--n3 .anc-b-figure--slot-2 {
    grid-column: 2;
    transform: translateY(-4px);
    z-index: 4;
  }
  .anc-b-formation--wild .anc-b-formation__slots--n3 .anc-b-figure--slot-1 {
    grid-column: 3;
    transform: translateY(-20px);
    z-index: 2;
  }
}

/* ---- Individual 16-Bit Arena Combatant Figure & Slim Sleek Floating Nameplate ---- */
.anc-b-figure {
  --anc-class-scale: 1;
  --anc-boss-scale: 1;
  position: relative;
  min-width: 0;
  width: min(100%, 168px);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0;
  transition: opacity 120ms steps(2), transform 100ms steps(2);
}

/* Lore-accurate relative creature class scales anchored at the feet */
.anc-b-figure--gravorn { --anc-class-scale: 1.24; }
.anc-b-figure--briaroth { --anc-class-scale: 1.18; }
.anc-b-figure--emberoth { --anc-class-scale: 1.15; }
.anc-b-figure--noctharn { --anc-class-scale: 0.98; }
.anc-b-figure--thalune { --anc-class-scale: 0.92; }
.anc-b-figure--zephyrn { --anc-class-scale: 0.85; }
.anc-b-figure--wanderyn { --anc-class-scale: 0.82; }
.anc-b-figure--boss { --anc-boss-scale: 1.12; }

.anc-b-figure:hover,
.anc-b-figure:focus-within {
  z-index: 10 !important;
}

@media (min-width: 680px) {
  .anc-b-figure {
    width: 100%;
    max-width: 204px;
  }
}

@media (min-width: 1024px) {
  .anc-b-figure {
    max-width: 224px;
  }
}

.anc-b-arena--targeting .anc-b-figure:not(.anc-b-figure--targetable) {
  opacity: 0.72;
}

.anc-b-figure__plate {
  position: relative;
  z-index: 4;
  width: min(100%, 158px);
  min-width: 0;
  padding: 2px 5px;
  margin-bottom: -5px;
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background: rgba(251, 243, 222, 0.91);
  backdrop-filter: blur(2px);
  box-shadow: inset 0 1px 0 var(--anc-color-white), 0 2px 0 rgba(20, 15, 32, 0.5);
  display: grid;
  gap: 1px;
  cursor: pointer;
}

@media (min-width: 1024px) {
  .anc-b-figure__plate {
    width: min(100%, 172px);
    max-width: 184px;
    padding: 2px 6px;
    margin-bottom: -6px;
  }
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
  box-shadow: 0 0 0 2px rgba(59, 110, 168, 0.65), 0 2px 0 ${ink};
}

.anc-b-figure--defeated .anc-b-figure__plate {
  background: rgba(207, 198, 180, 0.86);
  opacity: 0.78;
}

.anc-b-figure__head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 2px 4px;
  margin: 0;
  font-family: var(--anc-font-heading);
  font-size: 0.66rem;
  line-height: 1.1;
}

@media (min-width: ${breakpoints.tablet}px) {
  .anc-b-figure__head {
    font-size: 0.71rem;
  }
}

.anc-b-figure__head .anc-badge {
  padding: 0 3px;
  font-size: 0.54rem;
}

.anc-b-figure__head .anc-class-badge--sm {
  padding: 0 3px;
  font-size: 0.5rem;
}

.anc-b-figure__hp {
  gap: 1px;
}

.anc-b-figure__hp .anc-stat__head {
  font-size: 0.58rem;
  line-height: 1.05;
  gap: 4px;
}

.anc-b-figure__hp .anc-stat__track {
  height: 6px;
}

.anc-b-boss-icon {
  color: var(--anc-color-ember);
}

/* Interactive Bigger 16-Bit Sprite & Ground Pedestal */
.anc-b-figure__hit {
  position: relative;
  display: inline-flex;
  flex-direction: column;
  align-items: center;
  justify-content: flex-end;
  padding: 2px 4px 0;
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
    transform: translateY(-4px);
  }
  .anc-b-figure__hit:hover:not(:disabled) .anc-b-figure__ring {
    border-color: var(--anc-color-sunlight);
    background: radial-gradient(ellipse, rgba(255, 225, 125, 0.58) 0%, rgba(30, 23, 46, 0.22) 62%, transparent 78%);
  }
}

.anc-b-figure__hit:active:not(:disabled) {
  transform: translateY(1px);
}

/* Dynamic Viewport-Responsive Lore-Scaled 3v3 Ancestral Character Scaling */
.anc-b-figure__sprite-wrap {
  --anc-fighter-size: clamp(76px, 21vw, 108px);
  --anc-scaled-fighter-size: calc(var(--anc-fighter-size) * var(--anc-class-scale, 1) * var(--anc-boss-scale, 1));
  position: relative;
  z-index: 2;
  display: flex;
  align-items: flex-end;
  justify-content: center;
  width: var(--anc-scaled-fighter-size);
  height: var(--anc-scaled-fighter-size);
  flex: none;
  transform-origin: center bottom;
  filter: drop-shadow(0 5px 4px rgba(18, 12, 28, 0.42));
}

@media (min-width: 680px) {
  .anc-b-figure__sprite-wrap {
    --anc-fighter-size: clamp(108px, 16vh, 148px);
  }
}

@media (min-width: 1024px) {
  .anc-b-figure__sprite-wrap {
    --anc-fighter-size: clamp(128px, 19vh, 184px);
  }
}

.anc-b-figure__sprite {
  display: block;
  flex: none;
  transform-origin: center bottom;
  image-rendering: pixelated;
  image-rendering: crisp-edges;
  transform: scale(calc(0.92 * var(--anc-class-scale, 1) * var(--anc-boss-scale, 1)));
}

@media (min-width: 680px) {
  .anc-b-figure__sprite {
    transform: scale(calc(1.24 * var(--anc-class-scale, 1) * var(--anc-boss-scale, 1)));
  }
}

@media (min-width: 1024px) {
  .anc-b-figure__sprite {
    transform: scale(calc(1.48 * var(--anc-class-scale, 1) * var(--anc-boss-scale, 1)));
  }
}

@supports (transform: scale(tan(atan2(128px, 96px)))) {
  .anc-b-figure__sprite {
    transform: scale(tan(atan2(var(--anc-scaled-fighter-size), 96px)));
  }
}

.anc-b-figure--defeated .anc-b-figure__sprite-wrap {
  filter: grayscale(0.95) contrast(0.88) opacity(0.55);
  transform: translateY(5px);
}

.anc-b-figure__ring {
  position: relative;
  z-index: 1;
  width: 76%;
  min-width: 64px;
  max-width: 136px;
  height: clamp(12px, 2vh, 22px);
  margin-top: -14%;
  border-radius: 50%;
  background: radial-gradient(ellipse, rgba(16, 12, 26, 0.5) 0%, rgba(16, 12, 26, 0.18) 60%, transparent 78%);
  border: 2px solid rgba(255, 243, 206, 0.28);
  pointer-events: none;
  transition: border-color 80ms steps(2), box-shadow 80ms steps(2);
}

.anc-b-figure--acting .anc-b-figure__ring {
  background: radial-gradient(ellipse, rgba(255, 225, 125, 0.84) 0%, rgba(242, 179, 61, 0.45) 56%, transparent 78%);
  border-color: var(--anc-color-gold-bright);
  box-shadow:
    0 0 0 3px rgba(242, 179, 61, 0.52),
    0 0 14px rgba(255, 225, 125, 0.78);
  animation: anc-b-aura-pulse 1.2s steps(3) infinite;
}

.anc-b-figure--inspected .anc-b-figure__ring {
  border-color: var(--anc-color-sky);
  box-shadow: 0 0 0 3px rgba(59, 110, 168, 0.55);
}

.anc-b-figure--targetable .anc-b-figure__ring {
  background: radial-gradient(ellipse, rgba(242, 179, 61, 0.82) 0%, rgba(181, 64, 47, 0.52) 58%, transparent 80%);
  border-color: var(--anc-color-ember);
  box-shadow:
    0 0 0 3px var(--anc-color-gold-bright),
    0 0 16px rgba(181, 64, 47, 0.68);
  animation: anc-b-target-pulse 0.85s steps(3) infinite;
}

.anc-b-figure--target-ally .anc-b-figure__ring {
  background: radial-gradient(ellipse, rgba(255, 225, 125, 0.82) 0%, rgba(63, 122, 51, 0.52) 58%, transparent 80%);
  border-color: var(--anc-color-moss);
  box-shadow:
    0 0 0 3px var(--anc-color-gold-bright),
    0 0 16px rgba(63, 122, 51, 0.6);
}

/* Golden Turn Pointer Above Active Attacker */
.anc-b-figure__turn-caret {
  position: absolute;
  top: 0;
  left: 50%;
  z-index: 5;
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
  inset: 2px 4px 6px;
  z-index: 6;
  border: 2px dashed var(--anc-color-ember);
  border-radius: var(--anc-radius-sm);
  box-shadow: inset 0 0 0 2px rgba(255, 225, 125, 0.78);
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
  gap: 3px;
  margin-top: 2px;
  padding: 2px 5px;
  border: 1px solid rgba(30, 23, 46, 0.55);
  border-radius: 999px;
  background: rgba(251, 243, 222, 0.9);
}

.anc-b-figure__pip {
  width: 6px;
  height: 6px;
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

/* Floating Arena Cue Pill (anchored cleanly at lower-center stone courtyard directly above the floating card dock) */
.anc-b-arena__cue {
  position: absolute;
  left: 50%;
  bottom: 4px;
  transform: translateX(-50%);
  z-index: 6;
  max-width: min(520px, calc(100% - 24px));
  pointer-events: none;
}

@media (max-width: 679px) {
  .anc-b-arena__cue {
    bottom: 2px;
    max-width: calc(100% - 16px);
  }
}

.anc-b-arena__cue-pill {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 2px 10px;
  border: 1.5px solid rgba(242, 179, 61, 0.5);
  border-radius: var(--anc-radius-sm);
  background: rgba(26, 18, 12, 0.72);
  backdrop-filter: blur(5px);
  color: var(--anc-color-parchment-light);
  font-size: 0.68rem;
  font-weight: 800;
  box-shadow: 0 2px 8px rgba(10, 7, 16, 0.42);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 100%;
}

.anc-b-arena__cue-pill--target {
  background: linear-gradient(180deg, #FFF7D6 0%, var(--anc-color-gold-bright) 100%);
  border-color: var(--anc-color-ember);
  color: ${ink};
  box-shadow: 0 2px 0 ${ink};
}

/* ---- Compact Status Effect Chips ---- */
.anc-b-effects {
  margin: 0;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 2px;
  font-size: 0.58rem;
  font-weight: 700;
}

.anc-b-effect-chip {
  display: inline-flex;
  align-items: center;
  padding: 0 3px;
  border: 1px solid ${ink};
  border-radius: 3px;
  background: var(--anc-color-parchment-light);
  font-size: 0.56rem;
  font-weight: 800;
  line-height: 1.15;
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
   2B. FLOATING ENEMY & ALLY SKILL INSPECTOR OVERLAY (COLLECTIBLE CARDS)
   ========================================================================== */
.anc-b-inspector-backdrop {
  position: absolute;
  inset: 0;
  z-index: 24;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 10px;
  background: rgba(18, 13, 28, 0.56);
  backdrop-filter: blur(2px);
}

.anc-b-inspector {
  width: min(100%, 1040px);
  max-height: 100%;
  display: flex;
  flex-direction: column;
  border: 3px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background: linear-gradient(180deg, rgba(254, 249, 236, 0.98) 0%, rgba(244, 232, 200, 0.98) 100%);
  box-shadow:
    inset 0 2px 0 var(--anc-color-white),
    0 12px 30px rgba(14, 10, 24, 0.62),
    0 4px 0 ${ink};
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
  box-shadow:
    inset 0 0 0 2px var(--anc-color-sunlight),
    0 12px 30px rgba(14, 10, 24, 0.65),
    0 4px 0 ${ink};
}

.anc-b-inspector__header {
  flex: none;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--anc-space-sm);
  padding: 8px 12px;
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
  flex: 1 1 200px;
}

.anc-b-inspector__meta {
  min-width: 0;
  display: grid;
  gap: 3px;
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
  font-size: 0.96rem;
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
  font-size: 0.74rem;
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
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
  padding: 12px;
  align-items: stretch;
}

@media (min-width: 640px) {
  .anc-b-inspector__grid {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}

@media (min-width: ${breakpoints.laptop}px) {
  .anc-b-inspector__grid {
    grid-template-columns: repeat(5, minmax(0, 1fr));
  }
}

.anc-b-inspector__slot {
  min-width: 0;
  display: flex;
}

.anc-b-inspector__card {
  width: 100%;
  max-width: none;
  flex: 1 0 auto;
  height: auto;
  min-height: 0;
}

/* ==========================================================================
   3. TRANSLUCENT GROUNDED OVERLAY COMMAND DOCK (CARDS FLOATING OVER TERRAIN)
   ========================================================================== */
.anc-b-deck {
  position: relative;
  flex: 0 0 auto;
  z-index: 12;
  padding: 4px 14px 10px;
  border: 0;
  background: linear-gradient(to top, rgba(16, 12, 8, 0.54) 0%, rgba(16, 12, 8, 0.26) 68%, transparent 100%);
  overflow: visible;
}

@media (max-width: 679px) {
  .anc-b-deck {
    padding: 4px 10px 8px;
  }
}

.anc-b-dock {
  position: relative;
  max-width: 1140px;
  margin: 0 auto;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  grid-template-areas:
    "actor"
    "hand"
    "runaway";
  gap: 5px;
  align-items: center;
}

@media (min-width: 680px) {
  .anc-b-dock {
    grid-template-columns: minmax(0, 1fr) auto;
    grid-template-areas:
      "actor runaway"
      "hand hand";
    gap: 6px 12px;
  }
}

/* Semi-transparent dark-timber glass turn-header pill spanning Row 1 behind actor & runaway */
.anc-b-dock__bar-bg {
  grid-column: 1 / -1;
  grid-row: 1;
  align-self: stretch;
  justify-self: stretch;
  z-index: 1;
  border: 1.5px solid rgba(242, 179, 61, 0.48);
  border-radius: var(--anc-radius-sm);
  background: rgba(26, 18, 12, 0.78);
  backdrop-filter: blur(6px);
  box-shadow:
    inset 0 1px 0 rgba(255, 225, 125, 0.22),
    0 4px 14px rgba(10, 7, 16, 0.48);
  pointer-events: none;
}

.anc-b-dock__actor {
  grid-area: actor;
  position: relative;
  z-index: 2;
  min-width: 0;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 5px 8px;
  padding: 4px 8px 4px 10px;
}

.anc-b-dock__avatar {
  width: 28px;
  height: 28px;
}

.anc-b-dock__avatar .anc-creature-avatar__sprite {
  transform: scale(0.3);
}

.anc-b-dock__heading {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 2px 8px;
  min-width: 0;
}

.anc-b-dock__title {
  margin: 0;
  font-family: var(--anc-font-heading);
  font-size: 0.9rem;
  font-weight: 800;
  line-height: 1.15;
  color: var(--anc-color-gold-bright);
  text-shadow: 0 2px 0 rgba(14, 10, 20, 0.9);
}

.anc-b-dock__subtitle {
  margin: 0;
  font-size: 0.76rem;
  font-weight: 700;
  color: rgba(251, 243, 222, 0.88);
}

.anc-b-dock__pills {
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 5px;
}

.anc-b-dock__pills .anc-badge {
  padding: 1px 6px;
  font-size: 0.6rem;
}

.anc-b-dock__hp-pill {
  display: inline-flex;
  align-items: center;
  padding: 1px 6px;
  border: 1.5px solid rgba(242, 179, 61, 0.55);
  border-radius: var(--anc-radius-sm);
  background: rgba(16, 12, 22, 0.66);
  color: var(--anc-color-parchment-light);
  font-family: var(--anc-font-numeric);
  font-size: 0.7rem;
  font-weight: 800;
}

/* Horizontal Collectible Skill Card Hand Floating Directly Over Painted Terrain */
.anc-b-card-hand {
  grid-area: hand;
  position: relative;
  z-index: 3;
  width: 100%;
  max-width: 1120px;
  margin: 0 auto;
  display: flex;
  align-items: flex-end;
  gap: 6px;
  overflow-x: auto;
  overflow-y: visible;
  padding: 8px 2px 2px;
  margin-top: -6px;
  scroll-snap-type: x proximity;
  scrollbar-width: thin;
  scrollbar-color: var(--anc-color-sunlight-deep) transparent;
}

.anc-b-card-slot {
  flex: 0 0 clamp(108px, 31vw, 134px);
  min-width: 0;
  scroll-snap-align: start;
  display: flex;
}

.anc-b-dock-skill-card {
  width: 100%;
  max-width: none;
  flex: 1 1 auto;
  height: auto !important;
  filter: drop-shadow(0 8px 14px rgba(10, 7, 16, 0.6));
}

@media (min-width: 680px) {
  .anc-b-card-hand {
    display: flex;
    justify-content: center;
    align-items: flex-end;
    gap: clamp(6px, 0.8vw, 12px);
    overflow: visible;
    padding: 4px 0 0;
    margin-top: 0;
  }

  .anc-b-card-slot {
    flex: 0 1 clamp(104px, min(14.8vw, 19.5dvh), 164px);
    width: clamp(104px, min(14.8vw, 19.5dvh), 164px);
    min-width: 0;
  }

  .anc-b-dock-skill-card {
    height: auto !important;
  }
}

@media (min-width: ${breakpoints.laptop}px) {
  .anc-b-card-hand {
    gap: clamp(8px, 0.8vw, 12px);
  }
}

/* ---- Translucent Dark-Timber Glass Target Picker Panel ---- */
.anc-b-target-panel {
  max-width: 1120px;
  margin: 0 auto;
  display: grid;
  gap: 8px;
  padding: 8px 12px;
  border: 2px solid var(--anc-color-sunlight);
  border-radius: var(--anc-radius-sm);
  background: rgba(26, 18, 12, 0.86);
  backdrop-filter: blur(6px);
  color: var(--anc-color-parchment-light);
  box-shadow: inset 0 1px 0 rgba(255, 225, 125, 0.25), 0 8px 22px rgba(10, 7, 16, 0.56);
}

.anc-b-dock__head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.anc-b-target-grid {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin: 0;
}

.anc-b-target-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 3px 4px;
  border: 1.5px solid rgba(242, 179, 61, 0.55);
  border-radius: var(--anc-radius-sm);
  background: rgba(16, 12, 22, 0.65);
  box-shadow: 0 2px 6px rgba(10, 7, 16, 0.45);
}

.anc-b-runaway {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  margin: 0;
  font-size: 0.78rem;
  color: var(--anc-color-ink-soft);
}

.anc-b-dock .anc-b-runaway {
  grid-area: runaway;
  position: relative;
  z-index: 2;
  justify-content: flex-end;
  padding: 4px 10px 4px 6px;
  font-size: 0.7rem;
  color: rgba(251, 243, 222, 0.86);
}

@media (max-width: 679px) {
  .anc-b-dock .anc-b-runaway {
    justify-content: flex-start;
    padding: 3px 8px;
    border-radius: var(--anc-radius-sm);
    background: rgba(26, 18, 12, 0.72);
    border: 1px solid rgba(242, 179, 61, 0.35);
  }
}

.anc-b-target-panel .anc-b-runaway {
  padding-top: 6px;
  border-top: 1px solid rgba(242, 179, 61, 0.3);
  color: rgba(251, 243, 222, 0.86);
}

.anc-b-encounter .anc-b-runaway {
  padding-top: var(--anc-space-sm);
  border-top: 2px solid var(--anc-color-parchment-deep);
  font-size: 0.86rem;
}

/* ==========================================================================
   4. TOP-RIGHT BATTLE LOG SLOT & FLOATING POPOVER DRAWER (ZERO OVERLAP / ZERO SCROLL)
   ========================================================================== */
.anc-b-log-anchor {
  position: absolute;
  top: 8px;
  right: 10px;
  z-index: 28;
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  pointer-events: none;
}

/* Dedicated non-overlapping flex-shrink: 0 right slot in the top timber bar during active battle */
.anc-b-layout--viewport .anc-b-log-anchor {
  position: relative;
  top: auto;
  right: auto;
  grid-area: log;
  flex-shrink: 0;
  display: flex;
  flex-direction: row;
  align-items: center;
  justify-content: flex-end;
  padding: 5px 10px 5px 8px;
  background: linear-gradient(180deg, var(--anc-color-timber-light) 0%, var(--anc-color-timber) 26%, var(--anc-color-timber-dark) 100%);
  border-bottom: 2px solid ${ink};
  border-left: 2px solid rgba(255, 225, 125, 0.24);
  box-shadow: inset 0 1px 0 rgba(255, 225, 125, 0.26), inset 0 -2px 0 var(--anc-color-sunlight-deep);
  pointer-events: auto;
}

@media (max-width: 679px) {
  .anc-b-layout--viewport .anc-b-log-anchor {
    padding: 4px 6px 4px 6px;
  }
}

.anc-b-log-trigger {
  pointer-events: auto;
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  min-height: 28px;
  padding: 3px 9px;
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background: linear-gradient(180deg, var(--anc-color-parchment-light) 0%, var(--anc-color-parchment) 100%);
  color: ${ink};
  font-family: var(--anc-font-pixel);
  font-size: 0.6rem;
  font-weight: 700;
  letter-spacing: 0.03em;
  white-space: nowrap;
  box-shadow: inset 0 1px 0 var(--anc-color-white), 0 2px 0 ${ink};
  cursor: pointer;
  transition: transform 60ms steps(1), background-color 60ms steps(1);
}

.anc-b-log-anchor--open .anc-b-log-trigger {
  background: linear-gradient(180deg, var(--anc-color-gold-bright) 0%, var(--anc-color-sunlight) 100%);
}

.anc-b-log-trigger:focus-visible {
  outline: 3px solid var(--anc-color-gold-bright);
  outline-offset: 2px;
}

.anc-b-log-popover {
  position: absolute;
  top: calc(100% + 6px);
  right: 0;
  width: min(380px, calc(100vw - 24px));
  border: 3px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background: linear-gradient(180deg, var(--anc-color-parchment-light) 0%, var(--anc-color-parchment) 100%);
  box-shadow:
    inset 0 2px 0 var(--anc-color-white),
    0 12px 26px rgba(14, 10, 24, 0.56),
    0 4px 0 ${ink};
  overflow: hidden;
  opacity: 0;
  visibility: hidden;
  pointer-events: none;
  transform: translateY(-6px);
  transition: opacity 100ms ease, transform 100ms steps(3), visibility 100ms;
}

.anc-b-log-popover--open {
  opacity: 1;
  visibility: visible;
  pointer-events: auto;
  transform: translateY(0);
}

.anc-b-log-popover__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 6px 10px;
  background: linear-gradient(180deg, var(--anc-color-timber-light) 0%, var(--anc-color-timber-dark) 100%);
  border-bottom: 2px solid ${ink};
  color: var(--anc-color-gold-bright);
}

.anc-b-log-popover__title {
  margin: 0;
  font-family: var(--anc-font-heading);
  font-size: 0.88rem;
  font-weight: 800;
  color: var(--anc-color-gold-bright);
  text-shadow: 0 2px 0 ${ink};
}

.anc-b-log-popover__close {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 26px;
  height: 26px;
  padding: 0;
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background: var(--anc-color-parchment-light);
  color: ${ink};
  cursor: pointer;
}

.anc-b-log-scroll {
  max-height: min(52vh, 340px);
  overflow-y: auto;
  padding: var(--anc-space-sm);
  background: var(--anc-color-parchment-light);
}

.anc-b-log-scroll > p {
  margin: 0;
  color: var(--anc-color-ink-soft);
  font-style: italic;
  font-size: 0.84rem;
}

.anc-b-log-scroll > ol {
  margin: 0;
  padding-left: 1.4rem;
  display: grid;
  gap: 4px;
}

.anc-b-log-scroll > ol > li {
  padding: 4px 7px;
  border-radius: var(--anc-radius-sm);
  font-size: 0.82rem;
  line-height: 1.35;
}

.anc-b-log-scroll > ol > li:nth-child(odd) {
  background: rgba(234, 211, 160, 0.35);
}

.anc-b-log-scroll > ol > li:last-child {
  background: rgba(242, 179, 61, 0.28);
  font-weight: 700;
}

/* ---- Short-Viewport Laptop Protection (1280x720, MacBook & Compact Browsers, #560) ---- */
@media (max-height: 820px) {
  .anc-b-topbar {
    padding: 3px 8px;
  }
  .anc-b-layout--viewport .anc-b-log-anchor {
    padding: 3px 8px;
  }
  .anc-b-arena {
    padding: 12px 16px 4px;
  }
  .anc-b-figure__sprite-wrap {
    --anc-fighter-size: clamp(86px, 14.5dvh, 122px);
  }
  .anc-b-formation--player .anc-b-formation__slots--n3 .anc-b-figure--slot-1,
  .anc-b-formation--wild .anc-b-formation__slots--n3 .anc-b-figure--slot-1 {
    transform: translateY(-10px);
  }
  .anc-b-formation--player .anc-b-formation__slots--n3 .anc-b-figure--slot-0,
  .anc-b-formation--wild .anc-b-formation__slots--n3 .anc-b-figure--slot-0 {
    transform: translateY(-6px);
  }
  .anc-b-formation--player .anc-b-formation__slots--n3 .anc-b-figure--slot-2,
  .anc-b-formation--wild .anc-b-formation__slots--n3 .anc-b-figure--slot-2 {
    transform: translateY(0px);
  }
  .anc-b-deck {
    padding: 4px 12px 8px;
  }
  .anc-b-dock-skill-card {
    height: auto !important;
  }
}

@media (max-height: 700px) {
  .anc-b-figure__sprite-wrap {
    --anc-fighter-size: clamp(74px, 13dvh, 104px);
  }
  .anc-b-dock-skill-card {
    height: auto !important;
    padding: 4px;
  }
  .anc-b-dock-skill-card .anc-skill-card__inner {
    gap: 3px;
  }
  .anc-b-dock-skill-card .anc-skill-card__metrics {
    padding: 3px;
    gap: 2px;
  }
}

@media (max-width: 679px) and (max-height: 820px) {
  .anc-b-figure__sprite-wrap {
    --anc-fighter-size: clamp(64px, 18vw, 90px);
  }
  .anc-b-formation--player .anc-b-formation__slots--n3 .anc-b-figure,
  .anc-b-formation--wild .anc-b-formation__slots--n3 .anc-b-figure {
    transform: none;
  }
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

/* ---- Spacious Bestiary Showcase Roster (full-width cards so 5 SkillCards shine side-by-side) ---- */
.anc-col-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--anc-space-md);
}

.anc-col-grid > .anc-card + .anc-card {
  margin-top: 0;
}

.anc-col-card {
  display: flex;
  flex-direction: column;
  gap: var(--anc-space-md);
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
  grid-template-columns: auto minmax(0, 1fr);
  gap: var(--anc-space-md);
  align-items: center;
}

@media (max-width: 600px) {
  .anc-col-card__hero {
    grid-template-columns: minmax(0, 1fr);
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
  background:
    radial-gradient(circle at 50% 42%, rgba(255, 252, 236, 0.9) 0%, rgba(244, 232, 200, 0.5) 60%, transparent 100%),
    linear-gradient(180deg, var(--anc-color-parchment-light) 0%, var(--anc-color-parchment-deep) 100%);
  box-shadow: inset 0 2px 0 rgba(255, 255, 255, 0.72), 0 4px 0 ${ink};
  overflow: visible;
}

.anc-col-card__stage--emberoth { background-color: var(--anc-color-class-emberoth-soft); border-color: var(--anc-color-class-emberoth); }
.anc-col-card__stage--gravorn { background-color: var(--anc-color-class-gravorn-soft); border-color: var(--anc-color-class-gravorn); }
.anc-col-card__stage--thalune { background-color: var(--anc-color-class-thalune-soft); border-color: var(--anc-color-class-thalune); }
.anc-col-card__stage--zephyrn { background-color: var(--anc-color-class-zephyrn-soft); border-color: var(--anc-color-class-zephyrn); }
.anc-col-card__stage--noctharn { background-color: var(--anc-color-class-noctharn-soft); border-color: var(--anc-color-class-noctharn); }
.anc-col-card__stage--briaroth { background-color: var(--anc-color-class-briaroth-soft); border-color: var(--anc-color-class-briaroth); }
.anc-col-card__stage--wanderyn { background-color: var(--anc-color-class-wanderyn-soft); border-color: var(--anc-color-class-wanderyn); }

.anc-col-card__sprite {
  position: relative;
  z-index: 2;
  display: block;
  filter: drop-shadow(0 4px 4px rgba(20, 15, 32, 0.28));
}

.anc-col-card__pedestal-ring {
  position: absolute;
  bottom: 14px;
  left: 50%;
  transform: translateX(-50%);
  width: 118px;
  height: 18px;
  border-radius: 50%;
  background: radial-gradient(ellipse, rgba(30, 23, 46, 0.3) 0%, rgba(30, 23, 46, 0.1) 62%, transparent 78%);
  border: 1.5px solid rgba(30, 23, 46, 0.18);
  z-index: 1;
  pointer-events: none;
}

.anc-col-card__meta {
  display: grid;
  gap: 8px;
  min-width: 0;
  width: 100%;
}

.anc-col-card__badges {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 10px;
}

.anc-col-card__class-pill {
  order: -1;
}

.anc-col-card__purity-row {
  margin: 0;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  font-size: 0.86rem;
  font-weight: 700;
}

.anc-col-purity-meter {
  display: flex;
  align-items: center;
  gap: 10px;
  max-width: 340px;
}

.anc-col-purity-track {
  flex: 1 1 auto;
  height: 9px;
  border: 2px solid ${ink};
  border-radius: 3px;
  background: var(--anc-color-stone-light);
  overflow: hidden;
  box-shadow: inset 0 1px 2px rgba(30, 23, 46, 0.18);
}

.anc-col-purity-track__fill {
  height: 100%;
  background: linear-gradient(90deg, var(--anc-color-sunlight-deep) 0%, var(--anc-color-gold-bright) 100%);
}

.anc-col-purity-pips {
  display: inline-flex;
  gap: 4px;
  flex: none;
}

.anc-col-purity-pip {
  width: 10px;
  height: 8px;
  border: 1.5px solid ${ink};
  border-radius: 2px;
  background: var(--anc-color-stone-light);
}

.anc-col-purity-pip--lit {
  background: linear-gradient(180deg, var(--anc-color-gold-bright) 0%, var(--anc-color-sunlight) 100%);
}

/* Official Canon Class Story Plaque (#488, #501) */
.anc-col-lore {
  display: grid;
  gap: 5px;
  margin: 0;
  padding: 8px 11px;
  border: 1.5px solid rgba(122, 86, 44, 0.48);
  border-left: 4px solid var(--anc-color-sunlight-deep);
  border-radius: var(--anc-radius-sm);
  background: linear-gradient(180deg, #FFFDF6 0%, var(--anc-color-parchment-light) 64%, var(--anc-color-parchment) 100%);
  box-shadow: inset 0 1px 0 var(--anc-color-white), 0 2px 0 rgba(30, 23, 46, 0.14);
  min-width: 0;
}

.anc-col-lore--emberoth { border-left-color: var(--anc-color-class-emberoth); }
.anc-col-lore--gravorn { border-left-color: var(--anc-color-class-gravorn); }
.anc-col-lore--thalune { border-left-color: var(--anc-color-class-thalune); }
.anc-col-lore--zephyrn { border-left-color: var(--anc-color-class-zephyrn); }
.anc-col-lore--noctharn { border-left-color: var(--anc-color-class-noctharn); }
.anc-col-lore--briaroth { border-left-color: var(--anc-color-class-briaroth); }
.anc-col-lore--wanderyn { border-left-color: var(--anc-color-class-wanderyn); }

.anc-col-lore__kicker {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-family: var(--anc-font-pixel);
  font-size: 0.56rem;
  font-weight: 700;
  letter-spacing: 0.05em;
  text-transform: uppercase;
  color: var(--anc-color-timber-dark);
}

.anc-col-lore__text {
  margin: 0;
  color: ${ink};
  font-family: var(--anc-font-body);
  font-size: 0.88rem;
  font-weight: 600;
  line-height: 1.44;
  word-break: break-word;
}

.anc-col-card__locked {
  margin: 0;
  padding: 5px 10px;
  border: 2px solid var(--anc-color-ember);
  border-radius: var(--anc-radius-sm);
  background: #FCE5DD;
  font-size: 0.82rem;
  font-weight: 800;
  color: #6B1E14;
}

/* ---- 5 Compact Visual RPG Stat Badge Chips (HP / ATK / DEF / SPD / LCK) ---- */
.anc-col-stats-box {
  display: grid;
  gap: 6px;
}

.anc-col-stat-chips {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 6px;
}

@media (max-width: 520px) {
  .anc-col-stat-chips {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}

.anc-col-stat-chip {
  display: grid;
  gap: 3px;
  padding: 5px 7px;
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background: linear-gradient(180deg, var(--anc-color-white) 0%, var(--anc-color-parchment-light) 100%);
  box-shadow: inset 0 1px 0 var(--anc-color-white), 0 2px 0 var(--anc-color-stone-shadow);
}

.anc-col-stat-chip__label {
  font-family: var(--anc-font-pixel);
  font-size: 0.56rem;
  font-weight: 700;
  letter-spacing: 0.04em;
  color: var(--anc-color-ink-soft);
}

.anc-col-stat-chip__val {
  font-family: var(--anc-font-numeric);
  font-size: 0.94rem;
  font-weight: 800;
  line-height: 1.1;
  color: ${ink};
}

.anc-col-stat-bar {
  display: block;
  height: 5px;
  border: 1px solid ${ink};
  border-radius: 2px;
  background: var(--anc-color-parchment-deep);
  overflow: hidden;
}

.anc-col-stat-bar__fill {
  display: block;
  height: 100%;
}

.anc-col-stat-bar--hp .anc-col-stat-bar__fill { background: var(--anc-color-moss); }
.anc-col-stat-bar--atk .anc-col-stat-bar__fill { background: var(--anc-color-ember); }
.anc-col-stat-bar--def .anc-col-stat-bar__fill { background: var(--anc-color-stone-shadow); }
.anc-col-stat-bar--spd .anc-col-stat-bar__fill { background: var(--anc-color-class-zephyrn); }
.anc-col-stat-bar--luck .anc-col-stat-bar__fill { background: var(--anc-color-sunlight-deep); }

.anc-col-healer {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin: 0;
  padding: 4px 10px;
  border: 2px solid var(--anc-color-moss);
  border-radius: var(--anc-radius-sm);
  background: #E2F2DB;
  font-size: 0.82rem;
  font-weight: 800;
  color: #21451B;
  justify-self: start;
}

/* ---- 5 Collectible Full-Text SkillCards + Origin Plaques + EX Progress Bars (#501) ---- */
.anc-col-parts {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 12px;
  align-items: start;
}

@media (min-width: 540px) {
  .anc-col-parts {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 10px;
  }
}

@media (min-width: 780px) {
  .anc-col-parts {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}

@media (min-width: ${breakpoints.laptop}px) {
  .anc-col-parts {
    grid-template-columns: repeat(5, minmax(0, 1fr));
  }
}

.anc-col-part {
  min-width: 0;
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: 6px;
  height: auto;
}

.anc-col-part__card {
  width: 100%;
  max-width: none;
  flex: 1 0 auto;
  height: auto !important;
  max-height: none !important;
  min-height: 0;
}

.anc-col-part__card .anc-skill-card__inner {
  height: auto;
  flex: 1 0 auto;
}

.anc-col-part__card .anc-skill-card__art {
  flex: 0 0 auto;
  aspect-ratio: 4 / 3;
  width: 100%;
  height: auto;
  min-height: 0;
}

.anc-col-part__card .anc-skill-card__body {
  flex: 0 0 auto;
  justify-content: flex-start;
  min-height: 0;
  padding: 6px 8px;
}

.anc-col-part__card .anc-skill-card__desc {
  display: block;
  -webkit-line-clamp: unset;
  line-clamp: unset;
  overflow: visible;
  font-size: 0.78rem;
  line-height: 1.38;
}

.anc-col-part__card .anc-skill-card__origin {
  flex: 0 0 auto;
}

.anc-col-part__ex-bar {
  flex: 0 0 auto;
  padding: 4px 6px;
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background: var(--anc-color-parchment-light);
}

.anc-col-part__ex-bar .anc-stat__head {
  font-size: 0.68rem;
}

.anc-col-part__ex-bar .anc-stat__track {
  height: 8px;
}

.anc-col-card__footer {
  margin: 12px 0 0;
  padding-top: var(--anc-space-sm);
  border-top: 2px solid var(--anc-color-parchment-deep);
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--anc-space-xs);
  font-size: 0.84rem;
}

.anc-col-name-form {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  font-size: 0.82rem;
  font-weight: 700;
}

.anc-col-name-form__label {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.anc-col-name-form__input {
  padding: 4px 8px;
  border: 2px solid ${ink};
  border-radius: var(--anc-radius-sm);
  background: var(--anc-color-white);
  color: ${ink};
  font: inherit;
  min-width: 140px;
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
   8. PHONE RESPONSIVE LAYOUT FOR BATTLE, CAPTURE & COLLECTION (#172, D-48)
   Covers 375px-430px iPhones up to the tablet breakpoint with >= 44px tap
   targets, zero horizontal overflow, grounded one-row 3v3 courtyard arena,
   strict 4:3 swipeable skill cards, and safe #169 mobile dock clearance.
   ========================================================================== */
@media (max-width: ${BATTLE_PHONE_MAX_WIDTH}) {
  /* ---- Shared Shells, Overflow Guards & >= 44px Touch Targets ---- */
  .anc-b-shell,
  .anc-col-shell,
  .anc-team-shell {
    width: 100%;
    max-width: 100%;
    min-width: 0;
    gap: var(--anc-space-sm);
    box-sizing: border-box;
  }
  .anc-b-shell *,
  .anc-b-shell *::before,
  .anc-b-shell *::after,
  .anc-col-shell *,
  .anc-col-shell *::before,
  .anc-col-shell *::after,
  .anc-team-shell *,
  .anc-team-shell *::before,
  .anc-team-shell *::after {
    box-sizing: border-box;
  }
  .anc-b-shell .anc-button,
  .anc-col-shell .anc-button,
  .anc-team-shell .anc-button {
    min-height: var(--anc-tap);
    min-width: var(--anc-tap);
    touch-action: manipulation;
    -webkit-tap-highlight-color: transparent;
  }
  .anc-b-shell > p[role="status"]:not(:empty),
  .anc-col-shell > p[role="status"]:not(:empty) {
    padding: var(--anc-space-xs) var(--anc-space-sm);
    font-size: 0.84rem;
    overflow-wrap: anywhere;
  }
  .anc-b-shell--viewport > p[role="status"]:not(:empty) {
    top: 54px;
    max-width: calc(100% - 16px);
    font-size: 0.8rem;
  }
  .anc-frame:has(.anc-b-shell--viewport) .anc-frame__main:has(> .anc-b-shell--viewport) {
    padding: 0;
    overflow: hidden;
    max-width: 100%;
  }
  .anc-frame:has(.anc-b-shell--viewport) .anc-b-shell--viewport {
    height: 100%;
    max-height: 100%;
    min-height: 0;
    width: 100%;
    max-width: 100%;
    overflow: hidden;
  }

  /* ---- Screen 1A: Pre-Battle Encounter Shrine Plaque ---- */
  .anc-b-shell--not-started {
    padding: var(--anc-space-sm) var(--anc-space-sm) calc(var(--anc-space-md) + var(--anc-tap) / 2 + env(safe-area-inset-bottom, 0px));
    overflow-x: hidden;
  }
  .anc-frame--focus .anc-b-shell--not-started {
    padding-bottom: calc(var(--anc-space-md) + env(safe-area-inset-bottom, 0px));
  }
  .anc-b-encounter {
    padding: var(--anc-space-sm);
    min-width: 0;
    max-width: 100%;
    -webkit-overflow-scrolling: touch;
    overscroll-behavior: contain;
  }
  .anc-b-encounter__stage {
    padding: var(--anc-space-sm);
    gap: var(--anc-space-sm);
    margin-bottom: var(--anc-space-sm);
    align-items: flex-start;
  }
  .anc-b-encounter__crest {
    width: 48px;
    height: 48px;
  }
  .anc-b-encounter__lead {
    font-size: 0.94rem;
    overflow-wrap: anywhere;
  }
  .anc-b-entry-seal {
    padding: var(--anc-space-xs) var(--anc-space-sm);
    margin-bottom: var(--anc-space-sm);
    font-size: 0.84rem;
    overflow-wrap: anywhere;
  }
  .anc-b-encounter__actions {
    flex-direction: column;
    align-items: stretch;
    gap: var(--anc-space-sm);
  }
  .anc-b-encounter__fight .anc-button {
    width: 100%;
    min-height: var(--anc-tap);
    min-width: var(--anc-tap);
    touch-action: manipulation;
    -webkit-tap-highlight-color: transparent;
  }
  .anc-b-encounter .anc-b-runaway {
    flex-direction: column;
    align-items: stretch;
    gap: var(--anc-space-xs);
    font-size: 0.84rem;
    overflow-wrap: anywhere;
  }
  .anc-b-encounter .anc-b-runaway .anc-button {
    width: 100%;
    min-height: var(--anc-tap);
    min-width: var(--anc-tap);
    touch-action: manipulation;
    -webkit-tap-highlight-color: transparent;
  }
  .anc-b-encounter__modifier {
    margin-top: var(--anc-space-sm);
  }
  .anc-b-encounter__modifier .anc-region-banner {
    padding: var(--anc-space-xs) var(--anc-space-sm);
    gap: var(--anc-space-sm);
  }

  /* ---- Screen 1B: Compact Turn-Order Ribbon, Region Modifier & Log Drawer ---- */
  .anc-b-topbar {
    flex-direction: column;
    align-items: stretch;
    justify-content: center;
    gap: 3px;
    padding: 4px 6px;
    min-height: var(--anc-tap);
    overflow: hidden;
  }
  .anc-b-topbar__modifier {
    width: 100%;
    min-width: 0;
  }
  .anc-b-topbar__modifier .anc-region-banner--compact {
    padding: 2px 6px;
    gap: 5px;
    box-shadow: none;
  }
  .anc-b-topbar__modifier .anc-region-banner__emblem {
    width: 20px;
    height: 20px;
  }
  .anc-b-topbar__modifier .anc-region-banner__body {
    display: flex;
    align-items: center;
    gap: 5px;
    min-width: 0;
  }
  .anc-b-topbar__modifier .anc-region-banner__top {
    flex: none;
    flex-wrap: nowrap;
  }
  .anc-b-topbar__modifier .anc-region-banner__tag {
    display: none;
  }
  .anc-b-topbar__modifier .anc-region-banner__delta {
    padding: 0 4px;
    font-size: 0.56rem;
  }
  .anc-b-topbar__modifier .anc-region-banner__headline {
    margin: 0;
    font-size: 0.7rem;
    line-height: 1.15;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    min-width: 0;
  }
  .anc-b-timeline {
    gap: 5px;
    min-width: 0;
    overflow: hidden;
  }
  .anc-b-timeline__label {
    font-size: 0.5rem;
  }
  .anc-b-timeline ol {
    gap: 4px;
    -webkit-overflow-scrolling: touch;
    overscroll-behavior-x: contain;
    scroll-snap-type: x proximity;
  }
  .anc-b-timeline ol > li {
    padding: 2px 6px 2px 3px;
    gap: 4px;
    font-size: 0.68rem;
    scroll-snap-align: start;
  }
  .anc-b-timeline__avatar {
    width: 22px;
    height: 22px;
  }
  .anc-b-timeline__avatar .anc-creature-avatar__sprite {
    transform: scale(0.23);
  }
  .anc-b-layout--viewport .anc-b-log-anchor {
    padding: 3px 6px;
    align-items: center;
  }
  .anc-b-log-trigger {
    min-height: var(--anc-tap);
    min-width: var(--anc-tap);
    padding: 4px 8px;
    font-size: 0.58rem;
    touch-action: manipulation;
    -webkit-tap-highlight-color: transparent;
  }
  .anc-b-log-popover {
    right: 4px;
    width: min(360px, calc(100vw - 12px));
    max-width: calc(100vw - 12px);
    z-index: 34;
  }
  .anc-b-log-popover__head {
    padding: 4px 6px 4px 10px;
  }
  .anc-b-log-popover__close {
    width: var(--anc-tap);
    height: var(--anc-tap);
    min-width: var(--anc-tap);
    min-height: var(--anc-tap);
    touch-action: manipulation;
    -webkit-tap-highlight-color: transparent;
  }
  .anc-b-log-scroll {
    max-height: min(46dvh, 260px);
    -webkit-overflow-scrolling: touch;
    overscroll-behavior: contain;
  }

  /* ---- Screen 1C: Grounded One-Row Courtyard 3v3 Arena & Layered Sprites ---- */
  .anc-b-arena {
    padding: 6px 4px 20px;
    overflow-x: hidden;
  }
  .anc-b-arena__field {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 6px;
    max-width: 100%;
  }
  .anc-b-formation {
    height: 100%;
    justify-content: flex-end;
    gap: 2px;
  }
  .anc-b-formation__label {
    position: absolute;
    top: 0;
    left: 0;
    margin: 0;
    padding: 1px 6px;
    font-size: 0.5rem;
    z-index: 6;
  }
  .anc-b-formation--wild .anc-b-formation__label {
    left: auto;
    right: 0;
  }
  .anc-b-layout--ended .anc-b-formation--wild .anc-b-formation__label {
    margin-right: 0;
    right: 86px;
  }
  .anc-b-formation__slots {
    flex: 0 1 auto;
    width: 100%;
    min-width: 0;
  }
  .anc-b-formation__slots--n1 {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    align-items: end;
    justify-items: center;
    padding-bottom: 4px;
  }
  .anc-b-formation__slots--n2 {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 4px;
    align-items: end;
    justify-items: center;
    padding-bottom: 4px;
  }
  .anc-b-formation__slots--n3 {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 2px;
    align-items: end;
    justify-items: center;
    padding-bottom: 4px;
  }
  .anc-b-formation__slots--n2 > .anc-b-figure,
  .anc-b-formation__slots--n3 > .anc-b-figure {
    grid-row: 1;
  }
  .anc-b-formation__slots .anc-b-figure {
    width: 100%;
    max-width: 100%;
    align-self: end;
    justify-self: center;
  }
  .anc-b-formation__slots--n1 .anc-b-figure--slot-0 {
    transform: translateY(-4px);
    z-index: 3;
  }
  .anc-b-formation--player .anc-b-formation__slots--n2 .anc-b-figure--slot-0 {
    grid-column: 2;
    transform: translateY(-2px);
    z-index: 3;
  }
  .anc-b-formation--player .anc-b-formation__slots--n2 .anc-b-figure--slot-1 {
    grid-column: 1;
    transform: translateY(-16px);
    z-index: 2;
  }
  .anc-b-formation--wild .anc-b-formation__slots--n2 .anc-b-figure--slot-0 {
    grid-column: 1;
    transform: translateY(-2px);
    z-index: 3;
  }
  .anc-b-formation--wild .anc-b-formation__slots--n2 .anc-b-figure--slot-1 {
    grid-column: 2;
    transform: translateY(-16px);
    z-index: 2;
  }
  .anc-b-formation--player .anc-b-formation__slots--n3 .anc-b-figure--slot-1 {
    grid-column: 1;
    transform: translateY(-26px);
    z-index: 2;
  }
  .anc-b-formation--player .anc-b-formation__slots--n3 .anc-b-figure--slot-2 {
    grid-column: 2;
    transform: translateY(0px);
    z-index: 4;
  }
  .anc-b-formation--player .anc-b-formation__slots--n3 .anc-b-figure--slot-0 {
    grid-column: 3;
    transform: translateY(-13px);
    z-index: 3;
  }
  .anc-b-formation--wild .anc-b-formation__slots--n3 .anc-b-figure--slot-0 {
    grid-column: 1;
    transform: translateY(-13px);
    z-index: 3;
  }
  .anc-b-formation--wild .anc-b-formation__slots--n3 .anc-b-figure--slot-2 {
    grid-column: 2;
    transform: translateY(0px);
    z-index: 4;
  }
  .anc-b-formation--wild .anc-b-formation__slots--n3 .anc-b-figure--slot-1 {
    grid-column: 3;
    transform: translateY(-26px);
    z-index: 2;
  }

  .anc-b-formation__slots--n1 .anc-b-figure__sprite-wrap {
    --anc-fighter-size: clamp(86px, min(26vw, 17dvh), 120px);
  }
  .anc-b-formation__slots--n2 .anc-b-figure__sprite-wrap {
    --anc-fighter-size: clamp(64px, min(18.5vw, 13.5dvh), 92px);
  }
  .anc-b-formation__slots--n3 .anc-b-figure__sprite-wrap {
    --anc-fighter-size: clamp(46px, min(14vw, 10.5dvh), 68px);
  }
  .anc-b-figure__sprite {
    image-rendering: auto;
  }
  .anc-b-formation__slots--n1 .anc-b-figure__sprite {
    transform: scale(calc(0.96 * var(--anc-class-scale, 1) * var(--anc-boss-scale, 1)));
  }
  .anc-b-formation__slots--n2 .anc-b-figure__sprite {
    transform: scale(calc(0.76 * var(--anc-class-scale, 1) * var(--anc-boss-scale, 1)));
  }
  .anc-b-formation__slots--n3 .anc-b-figure__sprite {
    transform: scale(calc(0.56 * var(--anc-class-scale, 1) * var(--anc-boss-scale, 1)));
  }
  @supports (transform: scale(tan(atan2(128px, 96px)))) {
    .anc-b-formation__slots .anc-b-figure__sprite {
      transform: scale(tan(atan2(var(--anc-scaled-fighter-size), 96px)));
    }
  }
  .anc-b-figure__hit {
    min-width: var(--anc-tap);
    min-height: var(--anc-tap);
    padding: 1px 2px 0;
    touch-action: manipulation;
    -webkit-tap-highlight-color: transparent;
  }
  .anc-b-figure__plate {
    width: min(100%, 148px);
    max-width: 100%;
    padding: 2px 4px;
    margin-bottom: -3px;
    touch-action: manipulation;
    -webkit-tap-highlight-color: transparent;
  }
  .anc-b-figure__head {
    font-size: 0.6rem;
    line-height: 1.08;
    flex-wrap: nowrap;
    overflow: hidden;
  }
  .anc-b-figure__head strong {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .anc-b-figure__hp .anc-stat__head {
    font-size: 0.52rem;
    gap: 2px;
  }
  .anc-b-figure__hp .anc-stat__track {
    height: 5px;
  }
  .anc-b-formation__slots--n3 .anc-b-figure__plate {
    width: 100%;
    padding: 2px 3px;
    margin-bottom: -2px;
  }
  .anc-b-formation__slots--n3 .anc-b-figure__head {
    font-size: 0.54rem;
  }
  .anc-b-formation__slots--n3 .anc-b-figure__head .anc-class-badge--sm {
    display: none;
  }
  .anc-b-formation__slots--n3 .anc-b-figure__hp .anc-stat__head {
    justify-content: center;
    font-size: 0.5rem;
  }
  .anc-b-formation__slots--n3 .anc-b-figure__hp .anc-stat__head > span:first-child {
    display: none;
  }
  .anc-b-effects {
    gap: 2px;
    font-size: 0.52rem;
  }
  .anc-b-effect-chip {
    font-size: 0.5rem;
    padding: 0 2px;
    max-width: 100%;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .anc-b-figure__ring {
    min-width: 40px;
    height: 9px;
  }
  .anc-b-figure__pips {
    margin-top: 1px;
    padding: 1px 3px;
    gap: 2px;
  }
  .anc-b-figure__pip {
    width: 5px;
    height: 5px;
  }
  .anc-b-arena__cue {
    bottom: 2px;
    max-width: calc(100% - 8px);
  }
  .anc-b-arena__cue-pill {
    padding: 1px 7px;
    font-size: 0.6rem;
  }

  /* ---- Screen 1D: Floating Fighter Skill Inspector Overlay ---- */
  .anc-b-inspector-backdrop {
    padding: 6px 6px calc(var(--anc-space-sm) + var(--anc-tap) / 2 + env(safe-area-inset-bottom, 0px));
  }
  .anc-frame--focus .anc-b-inspector-backdrop {
    padding-bottom: calc(var(--anc-space-sm) + env(safe-area-inset-bottom, 0px));
  }
  .anc-b-inspector__header {
    padding: 6px 8px;
    gap: 6px;
  }
  .anc-b-inspector__identity {
    flex: 1 1 160px;
    gap: 6px;
  }
  .anc-b-inspector__name {
    font-size: 0.86rem;
  }
  .anc-b-inspector__actions {
    width: 100%;
    justify-content: flex-end;
    gap: 6px;
  }
  .anc-b-inspector__close,
  .anc-b-inspector__back {
    min-height: var(--anc-tap);
    min-width: var(--anc-tap);
    touch-action: manipulation;
    -webkit-tap-highlight-color: transparent;
  }
  .anc-b-inspector__grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 6px;
    padding: 8px;
    -webkit-overflow-scrolling: touch;
    overscroll-behavior: contain;
  }
  .anc-b-inspector__card {
    height: auto !important;
    padding: 4px;
  }
  .anc-b-inspector__card .anc-skill-card__art {
    flex: 0 0 auto;
    aspect-ratio: 4 / 3;
    width: 100%;
    height: auto;
    min-height: 0;
  }

  /* ---- Screen 1E: Swipeable 4:3 Skill-Card Dock, Target Picker & Run Away ---- */
  .anc-b-deck {
    padding: 4px 8px calc(var(--anc-space-sm) + var(--anc-tap) / 2 + env(safe-area-inset-bottom, 0px));
  }
  .anc-frame--focus .anc-b-deck {
    padding-bottom: calc(var(--anc-space-sm) + env(safe-area-inset-bottom, 0px));
  }
  .anc-b-dock {
    grid-template-columns: minmax(0, 1fr);
    grid-template-areas:
      "actor"
      "hand"
      "runaway";
    gap: 5px;
  }
  .anc-b-dock__actor {
    padding: 4px 8px;
    gap: 4px 6px;
  }
  .anc-b-dock__avatar {
    width: 24px;
    height: 24px;
  }
  .anc-b-dock__avatar .anc-creature-avatar__sprite {
    transform: scale(0.25);
  }
  .anc-b-dock__title {
    font-size: 0.8rem;
  }
  .anc-b-dock__subtitle {
    font-size: 0.7rem;
  }
  .anc-b-dock__hp-pill {
    font-size: 0.66rem;
    padding: 1px 5px;
  }
  .anc-b-card-hand {
    display: flex;
    flex-wrap: nowrap;
    justify-content: flex-start;
    align-items: flex-end;
    gap: 6px;
    overflow-x: auto;
    overflow-y: visible;
    padding: 6px 2px 4px;
    margin-top: -2px;
    scroll-snap-type: x proximity;
    scroll-padding-inline: 2px;
    -webkit-overflow-scrolling: touch;
    overscroll-behavior-x: contain;
    touch-action: manipulation;
  }
  .anc-b-card-slot {
    flex: 0 0 clamp(116px, 31.5vw, 138px);
    width: auto;
    min-width: 116px;
    scroll-snap-align: start;
  }
  .anc-b-dock-skill-card {
    min-width: var(--anc-tap);
    min-height: var(--anc-tap);
    height: auto !important;
    padding: 4px;
    touch-action: manipulation;
    -webkit-tap-highlight-color: transparent;
  }
  .anc-b-dock-skill-card .anc-skill-card__inner {
    gap: 3px;
    height: auto;
  }
  .anc-b-dock-skill-card .anc-skill-card__name {
    font-size: 0.68rem;
  }
  .anc-b-dock-skill-card .anc-skill-card__art {
    flex: 0 0 auto;
    aspect-ratio: 4 / 3;
    width: 100%;
    height: auto;
    min-height: 0;
  }
  .anc-b-dock-skill-card .anc-skill-card__metrics {
    padding: 3px;
    gap: 2px;
    flex-shrink: 0;
  }
  .anc-b-dock-skill-card .anc-skill-card__metric-val {
    font-size: 0.72rem;
  }
  .anc-b-dock .anc-b-runaway {
    justify-content: flex-start;
    align-items: center;
    gap: 6px;
    padding: 4px 8px;
    border-radius: var(--anc-radius-sm);
    background: rgba(26, 18, 12, 0.76);
    border: 1px solid rgba(242, 179, 61, 0.4);
    font-size: 0.74rem;
    overflow-wrap: anywhere;
  }
  .anc-b-dock .anc-b-runaway .anc-button,
  .anc-b-target-panel .anc-b-runaway .anc-button {
    min-height: var(--anc-tap);
    min-width: var(--anc-tap);
    padding: 4px 12px;
    font-size: 0.78rem;
    touch-action: manipulation;
    -webkit-tap-highlight-color: transparent;
  }
  .anc-b-target-panel {
    padding: 6px 8px;
    gap: 6px;
  }
  .anc-b-target-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 6px;
  }
  .anc-b-target-chip {
    width: 100%;
    min-width: 0;
    padding: 3px 4px;
    gap: 4px;
  }
  .anc-b-target-chip .anc-button {
    flex: 1 1 auto;
    min-width: 0;
    min-height: var(--anc-tap);
    padding: 4px 8px;
    font-size: 0.78rem;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    touch-action: manipulation;
    -webkit-tap-highlight-color: transparent;
  }
  .anc-b-target-grid > .anc-button {
    width: 100%;
    min-height: var(--anc-tap);
    min-width: var(--anc-tap);
    padding: 4px 10px;
    font-size: 0.8rem;
    touch-action: manipulation;
    -webkit-tap-highlight-color: transparent;
  }
  .anc-b-target-grid > .anc-button:last-child:nth-child(odd) {
    grid-column: 1 / -1;
  }

  /* ---- Screen 2: Ended Battle & Post-Victory Capture Shrine (CaptureStep) ---- */
  .anc-frame .anc-frame__main:has(.anc-b-shell--ended),
  .anc-frame--full-bleed .anc-frame__main:has(.anc-b-shell--ended) {
    padding: var(--anc-space-xs) var(--anc-space-sm) calc(var(--anc-space-lg) + var(--anc-tap) / 2 + env(safe-area-inset-bottom, 0px));
    overflow-x: clip;
  }
  .anc-frame--focus .anc-frame__main:has(.anc-b-shell--ended) {
    padding-bottom: calc(var(--anc-space-lg) + env(safe-area-inset-bottom, 0px));
  }
  .anc-b-shell--ended {
    max-height: none;
    overflow-y: visible;
    overflow-x: clip;
    padding-bottom: calc(var(--anc-space-md) + var(--anc-tap) / 2 + env(safe-area-inset-bottom, 0px));
  }
  .anc-frame--focus .anc-b-shell--ended {
    padding-bottom: calc(var(--anc-space-md) + env(safe-area-inset-bottom, 0px));
  }
  .anc-b-result {
    padding: var(--anc-space-sm);
    min-width: 0;
    max-width: 100%;
  }
  .anc-b-result__headline {
    padding: var(--anc-space-xs) var(--anc-space-sm);
    margin-bottom: var(--anc-space-sm);
    font-size: 0.94rem;
    flex-wrap: wrap;
    overflow-wrap: anywhere;
  }
  .anc-b-ex-award {
    padding: var(--anc-space-xs) var(--anc-space-sm);
    font-size: 0.84rem;
    overflow-wrap: anywhere;
  }
  .anc-b-stage--ended {
    min-height: 200px;
  }
  .anc-b-layout--ended .anc-b-topbar {
    padding-right: 92px;
  }
  .anc-b-layout--ended .anc-b-log-anchor {
    top: 4px;
    right: 4px;
  }
  .anc-cap-shrine {
    gap: var(--anc-space-sm);
    min-width: 0;
    max-width: 100%;
  }
  .anc-cap-intro {
    padding: var(--anc-space-xs) var(--anc-space-sm);
    gap: 5px;
    min-width: 0;
  }
  .anc-cap-intro p {
    font-size: 0.86rem;
    line-height: 1.42;
    overflow-wrap: anywhere;
  }
  .anc-cap-energy-pill {
    font-size: 0.84rem;
    max-width: 100%;
  }
  .anc-cap-rolling {
    padding: var(--anc-space-xs) var(--anc-space-sm);
    font-size: 0.74rem;
  }
  .anc-cap-grid {
    grid-template-columns: minmax(0, 1fr);
    gap: var(--anc-space-sm);
  }
  .anc-cap-card {
    padding: var(--anc-space-sm);
    gap: var(--anc-space-sm);
    min-width: 0;
    max-width: 100%;
  }
  .anc-cap-card__head {
    flex-direction: column;
    align-items: center;
    text-align: center;
    gap: var(--anc-space-xs);
  }
  .anc-cap-card__head .anc-creature-avatar--md {
    width: 84px;
    height: 84px;
  }
  .anc-cap-card__head .anc-creature-avatar--md .anc-creature-avatar__sprite {
    transform: scale(0.84);
    image-rendering: auto;
  }
  .anc-cap-card__title {
    justify-content: center;
    font-size: 0.98rem;
    overflow-wrap: anywhere;
  }
  .anc-cap-card__note {
    font-size: 0.86rem;
    line-height: 1.42;
    text-align: center;
    overflow-wrap: anywhere;
  }
  .anc-cap-choices {
    gap: var(--anc-space-xs);
  }
  .anc-cap-choice {
    display: flex;
    flex-direction: column;
    align-items: stretch;
    gap: var(--anc-space-xs);
    padding: var(--anc-space-xs) var(--anc-space-sm);
    min-width: 0;
  }
  .anc-cap-pips {
    align-self: flex-start;
    margin-right: 0;
  }
  .anc-cap-choice [role="alert"] {
    font-size: 0.84rem;
    line-height: 1.35;
    overflow-wrap: anywhere;
  }
  .anc-cap-choice .anc-button {
    width: 100%;
    min-height: var(--anc-tap);
    min-width: var(--anc-tap);
    padding: var(--anc-space-xs) var(--anc-space-sm);
    font-size: 0.88rem;
    white-space: normal;
    text-align: center;
    touch-action: manipulation;
    -webkit-tap-highlight-color: transparent;
  }
  .anc-cap-cannot-pay {
    font-size: 0.8rem;
    line-height: 1.35;
    overflow-wrap: anywhere;
  }
  .anc-cap-footer {
    display: flex;
    flex-direction: column;
    align-items: stretch;
    gap: var(--anc-space-xs);
    padding-top: var(--anc-space-xs);
  }
  .anc-cap-footer [role="alert"] {
    font-size: 0.86rem;
    line-height: 1.38;
    overflow-wrap: anywhere;
  }
  .anc-cap-footer .anc-button {
    width: 100%;
    min-height: var(--anc-tap);
    min-width: var(--anc-tap);
    white-space: normal;
    touch-action: manipulation;
    -webkit-tap-highlight-color: transparent;
  }

  /* ---- Screen 3: Team Tabs, Active 3-Slot Pedestal & Creature Bestiary ---- */
  .anc-team-shell {
    overflow-x: clip;
  }
  .anc-col-shell {
    overflow-x: clip;
    padding-bottom: calc(var(--anc-space-lg) + var(--anc-tap) / 2 + env(safe-area-inset-bottom, 0px));
  }
  .anc-frame--focus .anc-col-shell {
    padding-bottom: calc(var(--anc-space-lg) + env(safe-area-inset-bottom, 0px));
  }
  .anc-team-shell > *,
  .anc-col-shell > *,
  .anc-col-grid > * {
    min-width: 0;
    max-width: 100%;
  }
  .anc-col-shell .anc-card {
    padding: var(--anc-space-sm);
    min-width: 0;
    max-width: 100%;
  }
  .anc-col-shell .anc-card__title {
    font-size: 1.04rem;
    margin-bottom: var(--anc-space-sm);
    overflow-wrap: anywhere;
  }
  .anc-team-tabs {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    width: 100%;
    gap: var(--anc-space-xs);
    padding: var(--anc-space-xs);
  }
  .anc-team-tabs__item {
    display: flex;
    align-items: center;
    gap: 4px;
    min-width: 0;
  }
  .anc-team-tabs__item .anc-button {
    flex: 1 1 auto;
    width: 100%;
    min-height: var(--anc-tap);
    min-width: var(--anc-tap);
    padding: var(--anc-space-xs) var(--anc-space-sm);
    font-size: 0.84rem;
    touch-action: manipulation;
    -webkit-tap-highlight-color: transparent;
  }
  .anc-col-pedestal__slots {
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 6px;
  }
  .anc-col-pedestal__slot {
    min-height: 112px;
    padding: 6px 4px;
    gap: 4px;
    min-width: 0;
  }
  .anc-col-pedestal__slot .anc-creature-sprite {
    transform: scale(0.76);
    margin: -10px 0;
    image-rendering: auto;
  }
  .anc-col-pedestal__rune {
    width: 34px;
    height: 34px;
  }
  .anc-col-pedestal__name {
    font-size: 0.72rem;
    line-height: 1.2;
    gap: 3px;
    overflow-wrap: anywhere;
  }
  .anc-col-pedestal__name .anc-badge {
    padding: 1px 4px;
    font-size: 0.56rem;
  }
  .anc-col-grid {
    gap: var(--anc-space-sm);
  }
  .anc-col-card {
    gap: var(--anc-space-sm);
  }
  .anc-col-card__hero {
    grid-template-columns: minmax(0, 1fr);
    justify-items: center;
    gap: var(--anc-space-sm);
  }
  .anc-col-card__stage {
    width: 164px;
    height: 164px;
  }
  .anc-col-card__sprite {
    transform: scale(0.8);
    transform-origin: center;
    image-rendering: auto;
  }
  .anc-col-card__pedestal-ring {
    width: 96px;
    height: 14px;
    bottom: 10px;
  }
  .anc-col-card__meta {
    width: 100%;
    min-width: 0;
    gap: 6px;
  }
  .anc-col-card__badges {
    gap: 5px 8px;
  }
  .anc-col-card__purity-row {
    font-size: 0.82rem;
    overflow-wrap: anywhere;
  }
  .anc-col-purity-meter {
    max-width: 100%;
    width: 100%;
  }
  .anc-col-lore {
    padding: 7px 9px;
  }
  .anc-col-lore__text {
    font-size: 0.84rem;
    line-height: 1.42;
    overflow-wrap: anywhere;
  }
  .anc-col-card__locked {
    font-size: 0.82rem;
    overflow-wrap: anywhere;
  }
  .anc-col-stat-chip {
    padding: 4px 6px;
    min-width: 0;
  }
  .anc-col-stat-chip__val {
    font-size: 0.88rem;
  }
  .anc-col-healer {
    max-width: 100%;
    font-size: 0.8rem;
    overflow-wrap: anywhere;
  }
  .anc-col-parts {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: var(--anc-space-sm);
    align-items: start;
  }
  .anc-col-part {
    min-width: 0;
    max-width: 100%;
    height: auto;
  }
  .anc-col-part__card {
    width: 100%;
    max-width: 100%;
    height: auto !important;
    max-height: none !important;
    min-height: 0;
  }
  .anc-col-part__card .anc-skill-card__art {
    flex: 0 0 auto;
    aspect-ratio: 4 / 3;
    width: 100%;
    height: auto;
    min-height: 0;
  }
  .anc-col-part__card .anc-skill-card__desc {
    display: block;
    -webkit-line-clamp: unset;
    line-clamp: unset;
    overflow: visible;
    overflow-wrap: anywhere;
  }
  .anc-col-part__card .anc-skill-card__origin {
    flex: 0 0 auto;
  }
  .anc-col-part__card .anc-skill-card__origin-text {
    overflow-wrap: anywhere;
  }
  .anc-col-part__ex-bar {
    min-width: 0;
    max-width: 100%;
  }
  .anc-col-card__footer {
    flex-direction: column;
    align-items: stretch;
    gap: var(--anc-space-xs);
    margin: var(--anc-space-sm) 0 0;
    overflow-wrap: anywhere;
  }
  .anc-col-card__footer .anc-badge {
    align-self: flex-start;
  }
  .anc-col-card__footer .anc-button {
    width: 100%;
    min-height: var(--anc-tap);
    min-width: var(--anc-tap);
    touch-action: manipulation;
    -webkit-tap-highlight-color: transparent;
  }
  .anc-col-name-form {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: var(--anc-space-xs);
    align-items: stretch;
    width: 100%;
    min-width: 0;
  }
  .anc-col-name-form__label {
    grid-column: 1 / -1;
    display: grid;
    gap: 4px;
    width: 100%;
    min-width: 0;
  }
  .anc-col-name-form__input {
    width: 100%;
    min-width: 0;
    min-height: var(--anc-tap);
    padding: var(--anc-space-xs) var(--anc-space-sm);
    font-size: 1rem;
    touch-action: manipulation;
  }
  .anc-col-name-form .anc-button {
    width: 100%;
    min-height: var(--anc-tap);
    min-width: var(--anc-tap);
    touch-action: manipulation;
    -webkit-tap-highlight-color: transparent;
  }
  .anc-col-name-form .anc-button:only-of-type {
    grid-column: 1 / -1;
  }
}

@media (max-width: ${BATTLE_COMPACT_PHONE_MAX_WIDTH}) {
  .anc-col-stat-chips {
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 5px;
  }
  .anc-col-parts {
    grid-template-columns: minmax(0, 1fr);
    gap: var(--anc-space-sm);
  }
}

@media (max-width: ${BATTLE_PHONE_MAX_WIDTH}) and (max-height: 620px) {
  .anc-b-arena {
    overflow-y: auto;
    -webkit-overflow-scrolling: touch;
    overscroll-behavior: contain;
  }
  .anc-b-card-slot {
    flex: 0 0 104px;
    min-width: 104px;
  }
}

@media (max-width: 359.98px) {
  .anc-col-pedestal__slots {
    grid-template-columns: minmax(0, 1fr);
  }
  .anc-col-pedestal__slot .anc-creature-sprite {
    transform: scale(0.84);
    margin: -6px 0;
  }
  .anc-b-inspector__grid {
    grid-template-columns: minmax(0, 1fr);
  }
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
