// Collectible 16-bit Daylight Shrine skill card and mystery battle card (#39, #467).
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
import { PixelIcon } from "./PixelIcon";
import { ClassEmblemIcon, SkillMetricIcon, type SkillMetricKind } from "./SkillCardIcons";
import { lookupSkillVisual, skillCardArtSrc } from "./skillLookup";

export type PartSlot = CreaturePartSlot;
export type SkillCardSize = "dock" | "inspector" | "compact";

export interface SkillCardMetric {
  kind: SkillMetricKind;
  value: string;
  sub?: string;
  label?: string;
}

export interface SkillCardProps {
  skillId?: string;
  name?: string;
  description?: string;
  metrics?: readonly SkillCardMetric[];
  targetLabel?: string;
  rootClassId?: RootClassId | CreatureClassId;
  partSlot?: PartSlot;
  rare?: boolean;
  ex?: boolean;
  badgeText?: string;
  disabled?: boolean;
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
 * Supports full root-class elemental card skins, top-right class emblem medallions, scannable
 * icon + number metric trays, Rare crest, EX golden double-border shimmer, illustrated art with
 * crisp pixel fallback, tactile hover/select lift, and mystic plum-velvet `?` mode.
 */
export function SkillCard({
  skillId,
  name,
  description,
  metrics,
  targetLabel,
  rootClassId,
  partSlot,
  rare,
  ex = false,
  badgeText,
  disabled = false,
  selected = false,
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
  const badgeTone = resolveBadgeTone(badgeText);
  const isInteractive = interactive !== undefined ? interactive : Boolean(onClick);
  const hasMetrics = Boolean(metrics && metrics.length > 0);
  const fallbackDesc = isPlain
    ? "Basic strike"
    : partMeta
      ? `${classMeta.name} ${partMeta.label}`
      : `${classMeta.name} ${classMeta.element}`;
  const summaryText = description?.trim() || fallbackDesc;
  const emblemTooltip = partMeta ? `${classMeta.name} · ${partMeta.label}` : classMeta.name;

  const classes = cx(
    "anc-skill-card",
    `anc-skill-card--${resolvedClassId}`,
    `anc-skill-card--${size}`,
    isRare && "anc-skill-card--rare",
    isEx && "anc-skill-card--ex",
    isPlain && "anc-skill-card--plain",
    hasMetrics && "anc-skill-card--has-metrics",
    isInteractive && "anc-skill-card--interactive",
    selected && "anc-skill-card--selected",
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
            <span className="anc-skill-card__name" title={displayName}>
              {displayName}
            </span>
          </span>
          <span className="anc-skill-card__crest-group">
            {partMeta && (
              <span className="anc-skill-card__slot" title={partMeta.label}>
                <PixelIcon name={partMeta.icon} scale={1} className="anc-skill-card__slot-icon" />
                <span className="anc-skill-card__slot-label">{partMeta.label}</span>
              </span>
            )}
            <span
              className="anc-skill-card__emblem"
              title={emblemTooltip}
              data-class-emblem-badge={resolvedClassId}
            >
              <ClassEmblemIcon
                classId={resolvedClassId}
                size={size === "compact" ? 12 : 14}
                className="anc-skill-card__emblem-svg"
              />
            </span>
          </span>
        </span>

        <span className="anc-skill-card__art">
          <span className="anc-skill-card__art-backdrop" aria-hidden="true" />
          <span
            className={cx("anc-skill-card__art-emblem", artLoaded && "anc-skill-card__art-emblem--hidden")}
            aria-hidden="true"
          >
            {isPlain ? (
              <PixelIcon
                name="pvp"
                scale={size === "compact" ? 2 : 3}
                className="anc-skill-card__art-emblem-icon"
              />
            ) : (
              <ClassEmblemIcon
                classId={resolvedClassId}
                size={size === "compact" ? 24 : 28}
                className="anc-skill-card__art-emblem-icon"
              />
            )}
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

        {hasMetrics && metrics ? (
          <span className="anc-skill-card__metrics" data-skill-metrics="true" title={description || undefined}>
            <span className="anc-skill-card__metric-row">
              {metrics.map((metric, idx) => (
                <span
                  key={`${metric.kind}-${metric.value}-${idx}`}
                  className={cx("anc-skill-card__metric", `anc-skill-card__metric--${metric.kind}`)}
                  data-metric-kind={metric.kind}
                  title={metric.label ?? `${metric.value}${metric.sub ? ` ${metric.sub}` : ""}`}
                >
                  <SkillMetricIcon
                    kind={metric.kind}
                    size={size === "compact" ? 12 : 14}
                    className="anc-skill-card__metric-icon"
                  />
                  <span className="anc-skill-card__metric-val">{metric.value}</span>
                  {metric.sub && <span className="anc-skill-card__metric-sub">{metric.sub}</span>}
                </span>
              ))}
            </span>
            {targetLabel && (
              <span className="anc-skill-card__target" data-skill-target="true" title={`Target: ${targetLabel}`}>
                <SkillMetricIcon kind="target" size={11} className="anc-skill-card__target-icon" />
                <span className="anc-skill-card__target-label">{targetLabel}</span>
              </span>
            )}
            {description && <span className="anc-sr-only">{description}</span>}
          </span>
        ) : (
          <span className="anc-skill-card__body" title={description || summaryText}>
            <span className="anc-skill-card__desc">{summaryText}</span>
            {targetLabel && (
              <span className="anc-skill-card__target" data-skill-target="true" title={`Target: ${targetLabel}`}>
                <SkillMetricIcon kind="target" size={11} className="anc-skill-card__target-icon" />
                <span className="anc-skill-card__target-label">{targetLabel}</span>
              </span>
            )}
          </span>
        )}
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
    "data-selected": selected ? "true" : undefined,
    "data-disabled": disabled ? "true" : undefined,
    "data-has-metrics": hasMetrics ? "true" : undefined,
  } as const;

  if (isInteractive) {
    return (
      <button
        type="button"
        className={classes}
        disabled={disabled}
        aria-pressed={selected ? true : undefined}
        aria-label={ariaLabel}
        title={description || undefined}
        onClick={disabled ? undefined : onClick}
        {...dataAttrs}
      >
        {cardInner}
      </button>
    );
  }

  return (
    <article
      className={classes}
      aria-label={ariaLabel}
      aria-disabled={disabled ? "true" : undefined}
      title={description || undefined}
      {...dataAttrs}
    >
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
