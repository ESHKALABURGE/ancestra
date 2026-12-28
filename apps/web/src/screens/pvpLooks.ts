// How PvP draws what the server sends: the parts of a creature and the class of a skill. Pictures only, no game rules.
import {
  CREATURE_PART_SLOTS,
  extractCreaturePartLooks,
  getDefaultPartForSlot,
  isRootClassId,
  isSafeArtUrl,
  isUndiscoveredSkillCard,
  resolveHiddenPartVisual,
  resolveSidedPartArtUrls,
  resolveSkillCardVisual,
  type CreaturePartSlot,
  type CreatureSpritePart,
  type RootClassId,
  type ServerPartLook,
  type ServerSkillMetadata,
} from "../ui-kit";
import { isHiddenCard, type HiddenCard } from "./matchWords";

/** Resolves a skill's root elemental class (server metadata first, falling back to practice lookup or creature class). */
export function resolveSkillElement(
  skillId: string,
  fallbackClassId?: string | null,
  serverSkill?: ServerSkillMetadata | null,
): RootClassId {
  const visual = resolveSkillCardVisual(
    {
      ...(serverSkill ?? {}),
      skillId: serverSkill?.skillId ?? skillId,
    },
    fallbackClassId,
  );
  if (visual.rootClassId) return visual.rootClassId;
  if (fallbackClassId && isRootClassId(fallbackClassId)) return fallbackClassId;
  return "emberoth";
}

function defaultPartFor(classId: string | null | undefined, slot: CreaturePartSlot): CreatureSpritePart {
  const root: RootClassId = classId && isRootClassId(classId) ? classId : "emberoth";
  return getDefaultPartForSlot(root, slot) ?? { part: slot, skillId: `${root}-${slot}`, classId: root };
}

/** Builds layered CreatureSprite parts from a draft creature (server visual looks win on both revealed and undiscovered "?" slots per battle.md §5.2 & D-75). */
export function partsForDraftCreature(creature: {
  classId: string | null;
  parts: readonly (
    | (HiddenCard & Partial<ServerPartLook> & { partVisual?: Partial<ServerPartLook> | null })
    | ({ part: CreaturePartSlot; skillId: string; ex: boolean } & Partial<ServerSkillMetadata>)
  )[];
  partLooks?: readonly ServerPartLook[];
  visualParts?: readonly ServerPartLook[];
}): CreatureSpritePart[] {
  const fallbackRoot: RootClassId = creature.classId && isRootClassId(creature.classId) ? creature.classId : "emberoth";
  const lookBySlot = new Map<CreaturePartSlot, ServerPartLook>();
  for (const look of extractCreaturePartLooks(creature) ?? []) {
    lookBySlot.set(look.part, look);
  }
  return creature.parts.map((entry): CreatureSpritePart => {
    const slotLook = lookBySlot.get(entry.part);
    if (isHiddenCard(entry) || isUndiscoveredSkillCard(entry)) {
      return (
        resolveHiddenPartVisual(
          {
            ...(entry as Partial<ServerPartLook> & { partVisual?: Partial<ServerPartLook> | null }),
            part: entry.part,
          },
          creature.classId ?? fallbackRoot,
          slotLook,
        ) ?? defaultPartFor(creature.classId, entry.part)
      );
    }
    const visual = resolveSkillCardVisual(
      {
        ...entry,
        ...(entry.partVisual ?? {}),
        ...(slotLook ?? {}),
        skillId: entry.skillId,
        part: entry.part,
      },
      fallbackRoot,
    );
    const serverPartUrl = isSafeArtUrl(slotLook?.rarePartArtUrl)
      ? slotLook.rarePartArtUrl.trim()
      : isSafeArtUrl(slotLook?.partArtUrl)
        ? slotLook.partArtUrl.trim()
        : isSafeArtUrl(entry.partVisual?.rarePartArtUrl)
          ? entry.partVisual.rarePartArtUrl.trim()
          : isSafeArtUrl(entry.partVisual?.partArtUrl)
            ? entry.partVisual.partArtUrl.trim()
            : isSafeArtUrl(entry.rarePartArtUrl)
              ? entry.rarePartArtUrl.trim()
              : isSafeArtUrl(entry.partArtUrl)
                ? entry.partArtUrl.trim()
                : undefined;
    const explicitAssetKey =
      slotLook?.artAssetKey?.trim() ||
      slotLook?.assetKey?.trim() ||
      entry.partVisual?.artAssetKey?.trim() ||
      entry.partVisual?.assetKey?.trim() ||
      entry.artAssetKey?.trim() ||
      entry.assetKey?.trim() ||
      undefined;
    const sided = resolveSidedPartArtUrls(entry.part, slotLook, entry.partVisual, entry);
    return {
      part: entry.part,
      skillId: entry.skillId,
      classId: visual.rootClassId ?? fallbackRoot,
      ex: entry.ex,
      ...(entry.hasBackLayer || entry.partVisual?.hasBackLayer || slotLook?.hasBackLayer ? { hasBackLayer: true } : {}),
      ...(explicitAssetKey ? { artAssetKey: explicitAssetKey } : {}),
      ...(serverPartUrl ? { artUrl: serverPartUrl } : {}),
      ...(visual.partBackArtUrl ? { backArtUrl: visual.partBackArtUrl } : {}),
      ...(sided.left ? { artUrlLeft: sided.left } : {}),
      ...(sided.right ? { artUrlRight: sided.right } : {}),
    };
  });
}

/** Builds layered CreatureSprite parts from a live match creature's skills (renders server body-part looks even on undiscovered "?" slots per battle.md §5.2). */
export function partsForMatchCreature(creature: {
  classId: string;
  skills: readonly (
    | (HiddenCard & Partial<ServerPartLook> & { partVisual?: Partial<ServerPartLook> | null })
    | ({ part: CreaturePartSlot | null; skillId: string; ex: boolean } & Partial<ServerSkillMetadata>)
  )[];
  partLooks?: readonly ServerPartLook[];
  visualParts?: readonly ServerPartLook[];
}): CreatureSpritePart[] {
  const fallbackRoot: RootClassId = isRootClassId(creature.classId) ? creature.classId : "emberoth";
  const lookBySlot = new Map<CreaturePartSlot, ServerPartLook>();
  for (const look of extractCreaturePartLooks(creature) ?? []) {
    lookBySlot.set(look.part, look);
  }
  const bySlot = new Map<CreaturePartSlot, CreatureSpritePart>();
  for (const card of creature.skills) {
    if (card.part === null) continue;
    const slotLook = lookBySlot.get(card.part);
    if (isHiddenCard(card) || isUndiscoveredSkillCard(card)) {
      if (!bySlot.has(card.part)) {
        const hiddenSpec =
          resolveHiddenPartVisual(
            {
              ...(card as Partial<ServerPartLook> & { partVisual?: Partial<ServerPartLook> | null }),
              part: card.part,
            },
            creature.classId,
            slotLook,
          ) ?? defaultPartFor(creature.classId, card.part);
        bySlot.set(card.part, hiddenSpec);
      }
      continue;
    }
    const visual = resolveSkillCardVisual(
      {
        ...card,
        ...(card.partVisual ?? {}),
        ...(slotLook ?? {}),
        skillId: card.skillId,
        part: card.part,
      },
      fallbackRoot,
    );
    const serverPartUrl = isSafeArtUrl(slotLook?.rarePartArtUrl)
      ? slotLook.rarePartArtUrl.trim()
      : isSafeArtUrl(slotLook?.partArtUrl)
        ? slotLook.partArtUrl.trim()
        : isSafeArtUrl(card.partVisual?.rarePartArtUrl)
          ? card.partVisual.rarePartArtUrl.trim()
          : isSafeArtUrl(card.partVisual?.partArtUrl)
            ? card.partVisual.partArtUrl.trim()
            : isSafeArtUrl(card.rarePartArtUrl)
              ? card.rarePartArtUrl.trim()
              : isSafeArtUrl(card.partArtUrl)
                ? card.partArtUrl.trim()
                : undefined;
    const explicitAssetKey =
      slotLook?.artAssetKey?.trim() ||
      slotLook?.assetKey?.trim() ||
      card.partVisual?.artAssetKey?.trim() ||
      card.partVisual?.assetKey?.trim() ||
      card.artAssetKey?.trim() ||
      card.assetKey?.trim() ||
      undefined;
    const sided = resolveSidedPartArtUrls(card.part, slotLook, card.partVisual, card);
    bySlot.set(card.part, {
      part: card.part,
      skillId: card.skillId,
      classId: visual.rootClassId ?? fallbackRoot,
      ex: card.ex,
      ...(card.hasBackLayer || card.partVisual?.hasBackLayer || slotLook?.hasBackLayer ? { hasBackLayer: true } : {}),
      ...(explicitAssetKey ? { artAssetKey: explicitAssetKey } : {}),
      ...(serverPartUrl ? { artUrl: serverPartUrl } : {}),
      ...(visual.partBackArtUrl ? { backArtUrl: visual.partBackArtUrl } : {}),
      ...(sided.left ? { artUrlLeft: sided.left } : {}),
      ...(sided.right ? { artUrlRight: sided.right } : {}),
    });
  }
  return CREATURE_PART_SLOTS.map((slot) => {
    const existing = bySlot.get(slot);
    if (existing) return existing;
    const slotLook = lookBySlot.get(slot);
    if (slotLook) {
      const lookSpec = resolveHiddenPartVisual(slotLook, creature.classId, slotLook);
      if (lookSpec) return lookSpec;
    }
    return defaultPartFor(creature.classId, slot);
  });
}

/** Display-only percentage (0..100) for a countdown clock progress strip. Never makes game decisions. */
export function countdownPercent(until: number | null, totalSeconds: number, now: number): number {
  if (until === null || totalSeconds <= 0) return 0;
  const remaining = Math.max(0, until - now);
  return Math.min(100, Math.max(0, (remaining / (totalSeconds * 1000)) * 100));
}
