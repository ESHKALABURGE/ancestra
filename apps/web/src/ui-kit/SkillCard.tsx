// Collectible 16-bit Daylight Shrine skill card and mystery battle card (#39).
// Display-only UI kit component: renders server-provided skill state and relays player clicks.
import { useState } from "react";
import {
  CLASS_META,
  PART_SLOT_META,
  isCreatureClassId,
  type CreatureClassId,
  type CreaturePartSlot,
  type RootClassId,
} from "./creatureRegistry";
import { cx } from "./cx";
import { PixelIcon, type PixelIconName } from "./PixelIcon";
import { lookupSkillVisual, skillCardArtSrc } from "./skillLookup";

export type PartSlot = CreaturePartSlot;
export type SkillCardSize = "dock" | "inspector" | "compact";

export interface SkillCardProps {
  skillId?: string;
  name?: string;
  description?: string;
  rootClassId?: RootClassId | CreatureClassId;
  partSlot?: PartSlot;
  rare?: boolean;
  ex?: boolean;
  badgeText?: string;
  disabled?: boolean;
  /**
   * Selection state for pickable cards. Passing `true` or `false` makes an interactive card a toggle button
   * (`aria-pressed` always present); leaving it out keeps a plain action button.
   */
  selected?: boolean;
  interactive?: boolean;
  mystery?: boolean;
  size?: SkillCardSize;
  onClick?: () => void;
  ariaLabel?: string;
  className?: string;
}

export interface MysteryBattleCardProps {
  partSlot?: PartSlot;
  ex?: boolean;
  badgeText?: string;
  size?: SkillCardSize;
  ariaLabel?: string;
  className?: string;
}

function resolveBadgeTone(badgeText?: string): string | undefined {
  if (!badgeText) return undefined;
  const normalized = badgeText.trim().toLowerCase();
  if (normalized.startsWith("wait") || normalized.includes("turn") || normalized.includes("cool")) {
    return "anc-skill-card__badge--wait";
  }
  if (normalized === "ready") {
    return "anc-skill-card__badge--ready";
  }
  if (normalized === "plain" || normalized === "basic") {
    return "anc-skill-card__badge--plain";
  }
  return undefined;
}

function resolveClassId(
  rootClassId: RootClassId | CreatureClassId | undefined,
  visualClassId: RootClassId | undefined,
): CreatureClassId {
  if (rootClassId && isCreatureClassId(rootClassId)) return rootClassId;
  if (visualClassId) return visualClassId;
  return "wanderyn";
}

/**
 * Collectible 16-bit Daylight Shrine skill card.
 * Supports root-class jewel frames, Rare crest, EX golden gleam, illustrated art with pixel fallback,
 * tactile hover/select lift, and mystic plum-velvet `?` mode for undiscovered skills.
 */
export function SkillCard({
  skillId,
  name,
  description,
  rootClassId,
  partSlot,
  rare,
  ex = false,
  badgeText,
  disabled = false,
  selected,
  interactive,
  mystery = false,
  size = "dock",
  onClick,
  ariaLabel,
  className,
}: SkillCardProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const [loadedSrc, setLoadedSrc] = useState<string | null>(null);

  const visual = !mystery && skillId ? lookupSkillVisual(skillId) : undefined;
  const resolvedPartSlot = partSlot ?? visual?.part;
  const partMeta = resolvedPartSlot ? PART_SLOT_META[resolvedPartSlot] : undefined;
  const isEx = Boolean(ex);

  if (mystery) {
    const mysteryHeader = partMeta ? partMeta.label : "Unknown";
    const mysteryLabel =
      ariaLabel ??
      (partMeta ? `Undiscovered ${partMeta.label} skill${isEx ? " (EX)" : ""}` : `Undiscovered skill${isEx ? " (EX)" : ""}`);
    const mysteryCaption = badgeText ?? "Undiscovered";

    return (
      <article
        className={cx(
          "anc-skill-card",
          "anc-skill-card--mystery",
          `anc-skill-card--${size}`,
          isEx && "anc-skill-card--ex",
          className,
        )}
        aria-label={mysteryLabel}
        data-skill-card="true"
        data-class-id="mystery"
        data-part-slot={resolvedPartSlot}
        data-size={size}
        data-ex={isEx ? "true" : undefined}
        data-mystery="true"
      >
        <span className="anc-skill-card__shimmer-clip" aria-hidden="true">
          <span className="anc-skill-card__mystery-shimmer" />
        </span>

        <span className="anc-skill-card__inner">
          <span className="anc-skill-card__header">
            <span className="anc-skill-card__title-group">
              <PixelIcon
                name={partMeta ? partMeta.icon : "mystery"}
                scale={1}
                className="anc-skill-card__mystery-slot-icon"
              />
              <span className="anc-skill-card__name">{mysteryHeader}</span>
            </span>
            {isEx && <span className="anc-skill-card__ex-pill">EX</span>}
          </span>

          <span className="anc-skill-card__art">
            <span className="anc-skill-card__art-backdrop" aria-hidden="true" />
            <span className="anc-skill-card__mystery-seal" aria-hidden="true">
              <span className="anc-skill-card__mystery-q">?</span>
            </span>
          </span>

          <span className="anc-skill-card__body" title={mysteryCaption}>
            <span className="anc-skill-card__desc">{mysteryCaption}</span>
          </span>
        </span>
      </article>
    );
  }

  const resolvedClassId = resolveClassId(rootClassId, visual?.classId);
  const classMeta = CLASS_META[resolvedClassId];
  const isRare = rare ?? visual?.rare ?? false;
  const isPlain = skillId === "plain-attack";
  const displayName = name?.trim() || visual?.name || (isPlain ? "Plain Attack" : "Skill");
  const artSrc = skillId ? skillCardArtSrc(skillId, rootClassId) : null;
  const showArt = Boolean(artSrc) && failedSrc !== artSrc;
  const artLoaded = Boolean(artSrc) && loadedSrc === artSrc && showArt;
  const emblemIcon: PixelIconName = isPlain ? "pvp" : classMeta.icon;
  const badgeTone = resolveBadgeTone(badgeText);
  const isInteractive = interactive !== undefined ? interactive : Boolean(onClick);
  const isSelected = selected === true;
  const fallbackDesc = isPlain
    ? "Basic strike"
    : partMeta
      ? `${classMeta.name} ${partMeta.label}`
      : `${classMeta.name} ${classMeta.element}`;
  const summaryText = description?.trim() || fallbackDesc;

  const classes = cx(
    "anc-skill-card",
    `anc-skill-card--${resolvedClassId}`,
    `anc-skill-card--${size}`,
    isRare && "anc-skill-card--rare",
    isEx && "anc-skill-card--ex",
    isPlain && "anc-skill-card--plain",
    isInteractive && "anc-skill-card--interactive",
    isSelected && "anc-skill-card--selected",
    disabled && "anc-skill-card--disabled",
    className,
  );

  const cardInner = (
    <>
      {isRare && (
        <>
          <span className="anc-skill-card__rare-crest" title="Rare skill" aria-hidden="true">
            <PixelIcon name="sparkle" scale={1} className="anc-skill-card__rare-icon" />
          </span>
          <span className="anc-sr-only">Rare</span>
        </>
      )}

      {isEx && (
        <span className="anc-skill-card__shimmer-clip" aria-hidden="true">
          <span className="anc-skill-card__ex-shimmer" />
        </span>
      )}

      <span className="anc-skill-card__inner">
        <span className="anc-skill-card__header">
          <span className="anc-skill-card__title-group">
            <span className="anc-skill-card__pip" aria-hidden="true" />
            <span className="anc-skill-card__name" title={displayName}>
              {displayName}
            </span>
          </span>
          {partMeta && (
            <span className="anc-skill-card__slot" title={partMeta.label}>
              <PixelIcon name={partMeta.icon} scale={1} className="anc-skill-card__slot-icon" />
              <span className="anc-skill-card__slot-label">{partMeta.label}</span>
            </span>
          )}
        </span>

        <span className="anc-skill-card__art">
          <span className="anc-skill-card__art-backdrop" aria-hidden="true" />
          <span
            className={cx("anc-skill-card__art-emblem", artLoaded && "anc-skill-card__art-emblem--hidden")}
            aria-hidden="true"
          >
            <PixelIcon
              name={emblemIcon}
              scale={size === "compact" ? 2 : 3}
              className="anc-skill-card__art-emblem-icon"
            />
          </span>
          {showArt && artSrc && (
            <img
              className={cx("anc-skill-card__art-img", artLoaded && "anc-skill-card__art-img--loaded")}
              src={artSrc}
              alt=""
              loading="lazy"
              draggable={false}
              onLoad={() => setLoadedSrc(artSrc)}
              onError={() => setFailedSrc(artSrc)}
            />
          )}
          {isEx && <span className="anc-skill-card__ex-pill">EX</span>}
          {badgeText && <span className={cx("anc-skill-card__badge", badgeTone)}>{badgeText}</span>}
        </span>

        <span className="anc-skill-card__body" title={description || summaryText}>
          <span className="anc-skill-card__desc">{summaryText}</span>
        </span>
      </span>
    </>
  );

  const dataAttrs = {
    "data-skill-card": "true",
    "data-skill-id": skillId,
    "data-class-id": resolvedClassId,
    "data-part-slot": resolvedPartSlot,
    "data-size": size,
    "data-rare": isRare ? "true" : undefined,
    "data-ex": isEx ? "true" : undefined,
    "data-selected": isSelected ? "true" : undefined,
    "data-disabled": disabled ? "true" : undefined,
  } as const;

  if (isInteractive) {
    return (
      <button
        type="button"
        className={classes}
        disabled={disabled}
        aria-pressed={selected}
        aria-label={ariaLabel}
        onClick={disabled ? undefined : onClick}
        {...dataAttrs}
      >
        {cardInner}
      </button>
    );
  }

  return (
    <article className={classes} aria-label={ariaLabel} aria-disabled={disabled ? "true" : undefined} {...dataAttrs}>
      {cardInner}
    </article>
  );
}

/**
 * Collectible mystic plum-velvet `?` battle card for undiscovered enemy skills.
 * Matches the exact silhouette of `SkillCard` so discovered and hidden skills align cleanly.
 */
export function MysteryBattleCard({
  partSlot,
  ex = false,
  badgeText,
  size = "inspector",
  ariaLabel,
  className,
}: MysteryBattleCardProps) {
  return (
    <SkillCard
      mystery
      partSlot={partSlot}
      ex={ex}
      badgeText={badgeText}
      size={size}
      ariaLabel={ariaLabel}
      className={className}
    />
  );
}
