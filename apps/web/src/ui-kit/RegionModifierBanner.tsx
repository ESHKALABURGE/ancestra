// Active Region Modifier banner (#196, D-76).
// Shown on region selector, map, pre-battle, and battle screens so modifiers are never a hidden rule.
import { getClassMeta, type CreatureClassId } from "./creatureRegistry";
import { cx } from "./cx";
import { PixelIcon } from "./PixelIcon";

export interface RegionModifierBannerProps {
  /** Region display name, e.g. "Volcano Slopes" or "Region 2". */
  regionName: string;
  /** Affected creature class id, e.g. "emberoth". */
  classId: CreatureClassId | string;
  /** Signed damage percentage from regionSchema.modifier.damagePercent (e.g. 10 -> "+10%", -10 -> "-10%"). */
  damagePercent: number;
  /** Custom explanation tooltip/subtext. Defaults to the D-76 rule wording. */
  tooltip?: string;
  /** Compact single-row plaque for battle headers and map cards. */
  compact?: boolean;
  className?: string;
}

/** Formats a signed modifier percentage cleanly: 10 -> "+10%", -15 -> "-15%", 0 -> "0%". */
export function formatModifierPercent(damagePercent: number): string {
  if (!Number.isFinite(damagePercent)) return "0%";
  const rounded = Math.round(damagePercent);
  if (rounded > 0) return `+${rounded}%`;
  return `${rounded}%`;
}

/** Plain-language summary matching D-76, e.g. "+10% Emberoth damage in Volcano Slopes". */
export function formatRegionModifierHeadline(regionName: string, className: string, damagePercent: number): string {
  return `${formatModifierPercent(damagePercent)} ${className} damage in ${regionName}`;
}

/**
 * Ornate Daylight Shrine plaque announcing the active region modifier (D-76).
 * Applies to every creature of that class fighting in the region, player and wild alike (never in PvP).
 */
export function RegionModifierBanner({
  regionName,
  classId,
  damagePercent,
  tooltip,
  compact = false,
  className,
}: RegionModifierBannerProps) {
  const meta = getClassMeta(classId);
  const pct = formatModifierPercent(damagePercent);
  const tone = damagePercent < 0 ? "debuff" : "buff";
  const headline = formatRegionModifierHeadline(regionName, meta.name, damagePercent);
  const defaultTooltip = `Applies to every ${meta.name} fighting in ${regionName} — your team and wild creatures alike (never in PvP).`;
  const note = tooltip ?? defaultTooltip;

  return (
    <aside
      className={cx(
        "anc-region-banner",
        `anc-region-banner--${tone}`,
        `anc-region-banner--${meta.id}`,
        compact && "anc-region-banner--compact",
        className,
      )}
      aria-label={`Region modifier: ${headline}`}
      title={note}
      data-class-id={meta.id}
      data-modifier-tone={tone}
    >
      <span className="anc-region-banner__emblem" aria-hidden="true">
        <PixelIcon name={meta.icon} scale={compact ? 1 : 2} />
      </span>
      <div className="anc-region-banner__body">
        <div className="anc-region-banner__top">
          <span className="anc-region-banner__tag">
            <PixelIcon name="region" scale={1} className="anc-region-banner__tag-icon" />
            <span>Region modifier</span>
          </span>
          <span className={cx("anc-region-banner__delta", `anc-region-banner__delta--${tone}`)}>{pct}</span>
        </div>
        <p className="anc-region-banner__headline">{headline}</p>
        {!compact && <p className="anc-region-banner__note">{note}</p>}
      </div>
    </aside>
  );
}
