// Collectible 16-bit Daylight Shrine skill card and mystery battle card (#39, #467, #481).
// Display-only UI kit component: renders server-provided skill state and relays player clicks.
import { useRef, useState, type FocusEvent, type MouseEvent, type PointerEvent, type ReactNode } from "react";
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
import { Rarity, rarityLevel, rarityName } from "./Rarity";
import { isUndiscoveredSkillCard, resolveSkillCardVisual, skillCardArtSrc, type SkillRarity } from "./skillLookup";
import { picture } from "./pictures";

export type PartSlot = CreaturePartSlot;
export type SkillCardSize = "dock" | "inspector" | "compact";
export type SkillCardMode = "battle" | "lore";

/** Maximum 3D micro-tilt angle (in degrees) on interactive pointer hover (#481). */
export const SKILL_CARD_MAX_TILT_DEG = 4.5;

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
  /** What the skill does at a glance. It stands above the description. */
  facts?: ReactNode;
  /**
   * Optional short ancestral origin story (1-2 sentences, #501, #522).
   * Shown ONLY on large lore cards (`mode="lore"` or `showOrigin`) when discovered.
   * Never rendered in battle (`mode="battle"`), on compact/metric cards, or on "?" cards.
   */
  originStory?: string;
  /** Presentation mode: `"battle"` (default, no origins) or `"lore"` (Team & Starter Reveal). */
  mode?: SkillCardMode;
  /** Explicit opt-in/out for showing `originStory` outside battle. Ignored when `mode="battle"` or undiscovered. */
  showOrigin?: boolean;
  metrics?: readonly SkillCardMetric[];
  targetLabel?: string;
  rootClassId?: RootClassId | CreatureClassId;
  partSlot?: PartSlot;
  /** Optional Season 1 server-supplied rarity ("common" | "uncommon" | "rare"). Takes precedence over practice lookup. */
  rarity?: SkillRarity | string;
  rare?: boolean;
  /** Optional static art filename override when a Season 1 skill reuses an existing picture. */
  artAssetKey?: string;
  /** Optional server-provided skill card illustration URL (wins over static art paths). */
  artUrl?: string | null;
  /** Optional server-provided rare skill card illustration URL (highest priority for Season 1 rare art). */
  rareArtUrl?: string | null;
  ex?: boolean;
  badgeText?: string;
  disabled?: boolean;
  selected?: boolean;
  interactive?: boolean;
  mystery?: boolean;
  /** Optional discovery flags (D-75): `discovered={false}` or `known={false}` forces strict "?" mystery mode. */
  discovered?: boolean;
  known?: boolean;
  size?: SkillCardSize;
  onClick?: () => void;
  hoverIndex?: number;
  onCardHover?: (info: SkillCardAudioInfo) => void;
  onCardPress?: (info: SkillCardAudioInfo) => void;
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

function clampUnit(value: number): number {
  if (value < -1) return -1;
  if (value > 1) return 1;
  return value;
}

function cleanSignedZero(value: number): number {
  return Object.is(value, -0) || Math.abs(value) < 0.005 ? 0 : value;
}

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false;
  }
  try {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch {
    return false;
  }
}

interface TiltableElementLike {
  getBoundingClientRect?: () => { left: number; top: number; width: number; height: number };
  style?: { setProperty?: (property: string, value: string) => void };
}

function applyCardTilt(el: TiltableElementLike | null | undefined, clientX: number, clientY: number): void {
  if (!el || typeof el.getBoundingClientRect !== "function" || !el.style?.setProperty) return;
  const rect = el.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return;

  const nx = clampUnit(((clientX - rect.left) / rect.width) * 2 - 1);
  const ny = clampUnit(((clientY - rect.top) / rect.height) * 2 - 1);
  const tiltX = cleanSignedZero(-ny * SKILL_CARD_MAX_TILT_DEG);
  const tiltY = cleanSignedZero(nx * SKILL_CARD_MAX_TILT_DEG);
  const glintX = (nx + 1) * 50;
  const glintY = (ny + 1) * 50;

  el.style.setProperty("--anc-tilt-x", `${tiltX.toFixed(2)}deg`);
  el.style.setProperty("--anc-tilt-y", `${tiltY.toFixed(2)}deg`);
  el.style.setProperty("--anc-glint-x", `${glintX.toFixed(1)}%`);
  el.style.setProperty("--anc-glint-y", `${glintY.toFixed(1)}%`);
}

function resetCardTilt(el: TiltableElementLike | null | undefined): void {
  if (!el?.style?.setProperty) return;
  el.style.setProperty("--anc-tilt-x", "0deg");
  el.style.setProperty("--anc-tilt-y", "0deg");
  el.style.setProperty("--anc-glint-x", "50%");
  el.style.setProperty("--anc-glint-y", "50%");
}

interface ParentChainElementLike {
  parentElement?: {
    children?: ArrayLike<unknown>;
    parentElement?: { children?: ArrayLike<unknown> } | null;
  } | null;
}

function resolveAudioIndex(hoverIndex: number | undefined, target: EventTarget | null | undefined): number {
  if (typeof hoverIndex === "number" && Number.isFinite(hoverIndex)) {
    return hoverIndex;
  }
  const node = target as ParentChainElementLike | null | undefined;
  const parent = node?.parentElement;
  if (!parent?.children) return 0;

  // Support both direct hand children and single-card slot wrappers (e.g. .anc-pvp-card-slot).
  const isSlotWrapper = parent.children.length === 1 && Boolean(parent.parentElement?.children);
  const container = isSlotWrapper ? parent.parentElement : parent;
  const item: unknown = isSlotWrapper ? parent : node;
  const siblings = container?.children;
  if (!siblings) return 0;

  for (let i = 0; i < siblings.length; i += 1) {
    if (siblings[i] === item) return i;
  }
  return 0;
}

function invokeAudioHook(
  hook: ((info: SkillCardAudioInfo) => void) | undefined,
  info: SkillCardAudioInfo,
): void {
  if (!hook) return;
  try {
    hook(info);
  } catch {
    // Audio feedback must never interrupt card selection or server move submission.
  }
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
  facts,
  originStory,
  mode,
  showOrigin,
  metrics,
  targetLabel,
  rootClassId,
  partSlot,
  rarity,
  rare,
  artAssetKey,
  artUrl,
  rareArtUrl,
  ex = false,
  badgeText,
  disabled = false,
  selected = false,
  interactive,
  mystery = false,
  discovered,
  known,
  size = "dock",
  onClick,
  hoverIndex,
  onCardHover,
  onCardPress,
  ariaLabel,
  className,
}: SkillCardProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const [loadedSrc, setLoadedSrc] = useState<string | null>(null);
  const pointerInsideRef = useRef(false);

  const isMystery = Boolean(mystery || isUndiscoveredSkillCard({ discovered, known, name }));
  const resolvedVisual = !isMystery
    ? resolveSkillCardVisual(
        {
          skillId,
          name,
          classId: rootClassId,
          part: partSlot,
          rarity,
          rare,
          description,
          originStory,
          artAssetKey,
          artUrl,
          rareArtUrl,
        },
        rootClassId,
      )
    : undefined;
  const resolvedPartSlot = partSlot ?? resolvedVisual?.part;
  const partMeta = resolvedPartSlot ? PART_SLOT_META[resolvedPartSlot] : undefined;
  const isEx = Boolean(ex);

  if (isMystery) {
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

  const resolvedClassId = resolveClassId(rootClassId, resolvedVisual?.rootClassId);
  const classMeta = CLASS_META[resolvedClassId];
  const isRare = resolvedVisual?.rare ?? false;
  const level = rarityLevel(resolvedVisual?.rarity, isRare);
  const isPlain = skillId === "plain-attack";
  const displayName = resolvedVisual?.name || (isPlain ? "Plain Attack" : "Skill");
  const artSrc =
    rareArtUrl || artUrl || artAssetKey
      ? (resolvedVisual?.artUrl ?? null)
      : skillId
        ? (skillCardArtSrc(skillId, rootClassId) ?? resolvedVisual?.artUrl ?? null)
        : (resolvedVisual?.artUrl ?? null);
  const showArt = Boolean(artSrc) && failedSrc !== artSrc;
  const artLoaded = Boolean(artSrc) && loadedSrc === artSrc && showArt;
  const badgeTone = resolveBadgeTone(badgeText);
  const isInteractive = interactive !== undefined ? interactive : Boolean(onClick);
  const hasMetrics = Boolean(metrics && metrics.length > 0);
  const resolvedMode: SkillCardMode = mode ?? (showOrigin ? "lore" : "battle");
  const trimmedOrigin = originStory?.trim() || resolvedVisual?.originStory?.trim() || "";
  const canShowOrigin =
    Boolean(trimmedOrigin) &&
    resolvedMode === "lore" &&
    showOrigin !== false &&
    size !== "compact" &&
    !hasMetrics;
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
    resolvedMode === "lore" && "anc-skill-card--lore",
    canShowOrigin && "anc-skill-card--has-origin",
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
      {level !== null && (
        <>
          <Rarity level={level} />
          <span className="anc-sr-only">{level === 3 ? "Rare" : rarityName(level)}</span>
        </>
      )}

      <span className="anc-skill-card__shimmer-clip" aria-hidden="true">
        {isEx && <span className="anc-skill-card__ex-shimmer" />}
        <span className="anc-skill-card__foil-glint" />
      </span>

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
              src={picture(artSrc)}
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
            {facts}
            <span className="anc-skill-card__desc">{summaryText}</span>
            {targetLabel && (
              <span className="anc-skill-card__target" data-skill-target="true" title={`Target: ${targetLabel}`}>
                <SkillMetricIcon kind="target" size={11} className="anc-skill-card__target-icon" />
                <span className="anc-skill-card__target-label">{targetLabel}</span>
              </span>
            )}
          </span>
        )}

        {canShowOrigin && (
          <span className="anc-skill-card__origin" data-skill-origin="true">
            <span className="anc-skill-card__origin-label">
              <PixelIcon name="sparkle" scale={1} className="anc-skill-card__origin-icon" />
              <span>Origin</span>
            </span>
            <span className="anc-skill-card__origin-text">{trimmedOrigin}</span>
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
    "data-card-mode": resolvedMode,
    "data-has-origin": canShowOrigin ? "true" : undefined,
    "data-rarity": resolvedVisual?.rarity,
    "data-rare": isRare ? "true" : undefined,
    "data-ex": isEx ? "true" : undefined,
    "data-selected": selected ? "true" : undefined,
    "data-disabled": disabled ? "true" : undefined,
    "data-has-metrics": hasMetrics ? "true" : undefined,
    "data-hover-index": typeof hoverIndex === "number" ? String(hoverIndex) : undefined,
  } as const;

  if (isInteractive) {
    const buildAudioInfo = (target: EventTarget | null | undefined): SkillCardAudioInfo => ({
      index: resolveAudioIndex(hoverIndex, target),
      rootClassId: resolvedClassId,
      ex: isEx,
      disabled,
    });

    const handlePointerEnter = (e: PointerEvent<HTMLButtonElement>) => {
      pointerInsideRef.current = true;
      const info = buildAudioInfo(e.currentTarget);
      invokeAudioHook(onCardHover, info);
      invokeAudioHook(globalSkillCardAudioHooks?.onHover, info);
    };

    const handleFocus = (e: FocusEvent<HTMLButtonElement>) => {
      if (pointerInsideRef.current) return;
      const info = buildAudioInfo(e.currentTarget);
      invokeAudioHook(onCardHover, info);
      invokeAudioHook(globalSkillCardAudioHooks?.onHover, info);
    };

    const handlePointerMove = (e: PointerEvent<HTMLButtonElement>) => {
      if (disabled || e.pointerType === "touch" || prefersReducedMotion()) return;
      applyCardTilt(e.currentTarget, e.clientX, e.clientY);
    };

    const handlePointerLeave = (e: PointerEvent<HTMLButtonElement>) => {
      pointerInsideRef.current = false;
      resetCardTilt(e.currentTarget);
    };

    const handleBlur = (e: FocusEvent<HTMLButtonElement>) => {
      resetCardTilt(e.currentTarget);
    };

    const handleClick = (e: MouseEvent<HTMLButtonElement>) => {
      const info = buildAudioInfo(e.currentTarget);
      if (disabled) {
        invokeAudioHook(onCardPress, info);
        invokeAudioHook(globalSkillCardAudioHooks?.onDisabledPress, info);
        return;
      }
      invokeAudioHook(onCardPress, info);
      invokeAudioHook(globalSkillCardAudioHooks?.onPress, info);
      onClick?.();
    };

    return (
      <button
        type="button"
        className={classes}
        disabled={disabled}
        aria-pressed={selected ? true : undefined}
        aria-label={ariaLabel}
        title={description || undefined}
        onClick={handleClick}
        onPointerEnter={handlePointerEnter}
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        onFocus={handleFocus}
        onBlur={handleBlur}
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
