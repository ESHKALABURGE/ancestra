// Which drawings a creature is put together from, on every screen that shows one, and the painting a fight stands in
// front of (#111, #117, #196, #207). The styles of a fight are in fightScreenStyles.ts.
import {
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
  type BodyPartSlot,
  type CreatureSpritePart,
  type RootClassId,
  type ServerPartLook,
  type ServerSkillMetadata,
} from "../ui-kit";

/** Multi-element slot recipe for Wanderyn when no explicit skill parts are provided (zero hardcoded practice skill IDs). */
const WANDERYN_DEFAULT_SLOTS: readonly { classId: RootClassId; part: BodyPartSlot }[] = [
  { classId: "zephyrn", part: "crown" },
  { classId: "gravorn", part: "arms" },
  { classId: "briaroth", part: "mantle" },
  { classId: "thalune", part: "tail" },
];

/** Default 4-part visual rig for a class when skills are omitted (e.g. capture cards or empty test fixtures). */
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
  | ({ hidden: true; part: BodyPartSlot; key?: string; partVisual?: Partial<ServerPartLook> | null } & Omit<
      Partial<ServerPartLook>,
      "part"
    >)
  | ({ hidden?: false; skillId: string; part: BodyPartSlot | null; ex?: boolean } & Omit<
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
  const lookBySlot = new Map<BodyPartSlot, ServerPartLook>();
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

/** Input shape for a creature's four genes on CollectionScreen & BreedingScreen (Season 1 server-aware). */
export interface CollectionVisualPart extends Partial<ServerSkillMetadata> {
  part: BodyPartSlot;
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

/** Resolves the elemental root class, rarity, and ultra status for a cast skill's Battle VFX (server metadata wins first, #207, #522). */
export function resolveSkillVfxMeta(
  skillId: string,
  casterClassId: string,
  serverSkill?: ServerSkillMetadata | null,
): { rootClassId: RootClassId; rare: boolean; ultra?: boolean } {
  const ultra =
    serverSkill?.classId?.trim().toLowerCase() === "ultra" ||
    serverSkill?.rootClassId?.trim().toLowerCase() === "ultra";
  const visual = resolveSkillCardVisual(
    {
      ...(serverSkill ?? {}),
      skillId: serverSkill?.skillId ?? skillId,
    },
    casterClassId,
  );
  const key = casterClassId.trim().toLowerCase();
  const rootClassId: RootClassId = visual.rootClassId ?? (isRootClassId(key) ? key : "gravorn");
  if (ultra) {
    return { rootClassId, rare: true, ultra: true };
  }
  return { rootClassId, rare: visual.rare };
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
