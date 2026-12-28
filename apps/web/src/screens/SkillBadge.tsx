import { useId, type ReactNode } from "react";
import { Rarity, SkillMetricIcon } from "../ui-kit";
import { cx } from "../ui-kit/cx";
import type { BadgeShape, SkillBadge as Badge, Trend } from "./skillFacts";

const DROP = "M54-6c4 20 36 30 41 60 4 28-18 48-45 48S1 82 5 54c2-13 11-19 14-32 8 4 11 10 12 17C44 30 54 14 54-6Z";
const SHIELD = "M50 3 92 16v32c0 24-18 40-42 50C26 88 8 72 8 48V16Z";

/** Each kind of effect has its own shape and color, so a card can be read without its words. */
const SHAPES: Record<BadgeShape, readonly [path: string, light: string, dark: string]> = {
  damage: ["M50 2 61 22 82 12 78 35 99 40 82 55 94 75 71 74 66 97 50 80 34 97 29 74 6 75 18 55 1 40 22 35 18 12 39 22Z", "#D2452F", "#7D1C10"],
  heal: ["M50 94C18 70 3 53 3 32 3 15 16 5 29 5c9 0 17 5 21 13C54 10 62 5 71 5c13 0 26 10 26 27 0 21-15 38-47 62Z", "#5AA63E", "#28561D"],
  burn: [DROP, "#EE7F22", "#8E3A0B"],
  poison: [DROP, "#7FA32E", "#3A5210"],
  shield: [SHIELD, "#5A8FC9", "#26456F"],
  exposed: [SHIELD, "#8A62C4", "#40296F"],
  slower: ["M4 50 46 8v22h12L36 50l22 20H46v22ZM44 50 86 8v84Z", "#8193A5", "#3E4C5A"],
  faster: ["M96 50 54 8v22H42l22 20-22 20h12v22ZM56 50 14 8v84Z", "#3FA79B", "#17544F"],
  stronger: ["M50 2 95 46H74v50H26V46H5Z", "#D98B1E", "#8A5512"],
  mana: ["M50 2 88 25v50L50 98 12 75V25Z", "#2FA8E8", "#0B3F86"],
  plain: ["M50 3a47 47 0 1 1-.1 0Z", "#6D4A2F", "#2D1B10"],
};

/**
 * The shape on the corner of a card, with the number of the skill's first effect. The words say it too, so it is quiet.
 * `trend` marks a number that something on the creature changes for now, with a colored rim and an arrow; the digits stay as
 * they are, because they have to be read on every color of badge. `fresh` is true right
 * after it changed: then it pulses once.
 */
export function SkillBadge({ badge, trend = null, fresh = false }: { badge: Badge | null; trend?: Trend; fresh?: boolean }) {
  const id = `anc-badge-${useId().replace(/\W/g, "")}`;
  if (!badge) return null;
  const [path, light, dark] = SHAPES[badge.shape];
  return (
    <span className={cx("anc-shape", `anc-shape--${badge.shape}`, trend && `anc-shape--${trend}`, fresh && "anc-shape--fresh")} aria-hidden="true">
      <svg viewBox="-4 -4 108 108">
        <defs>
          <linearGradient id={id} x2="0" y2="1">
            <stop stopColor={light} />
            <stop offset="1" stopColor={dark} />
          </linearGradient>
        </defs>
        {trend && <path className="anc-shape__rim" d={path} strokeWidth="24" strokeLinejoin="round" />}
        <path d={path} stroke="#1E172E" strokeWidth="9" strokeLinejoin="round" />
        <path d={path} fill={`url(#${id})`} stroke="#F7D27A" strokeWidth="4" strokeLinejoin="round" />
        {badge.shape === "exposed" && <path d="M52 5 42 30l14 10-10 18 8 38" fill="none" stroke="#1E172E" strokeOpacity="0.6" strokeWidth="4" />}
      </svg>
      {badge.number === null ? <SkillMetricIcon kind={badge.icon} size={42} /> : <b data-long={badge.number.length > 2 || undefined}>{badge.number}</b>}
      {trend && <i className="anc-shape__trend">{trend === "up" ? "▲" : "▼"}</i>}
    </span>
  );
}

/** The crystal on the other corner of a card, with the mana the skill costs, also when that is nothing. A skill nobody has seen has none. */
export function ManaCost({ cost }: { cost: number | null | undefined }) {
  if (cost === null || cost === undefined) return null;
  return (
    <span className="anc-mana" data-mana-cost={cost} aria-hidden="true">
      <b data-long={String(cost).length > 1 || undefined}>{cost}</b>
    </span>
  );
}

/** A small card: the painting, the badge, the cost, how rare it is and the name. */
export function MiniCard({
  art,
  name,
  badge,
  cost,
  level,
  ex,
  trend,
  fresh,
}: {
  art: string | null;
  name: string;
  badge: Badge | null;
  /** Null for a card that stands for a skill the player cannot read. */
  cost: number | null | undefined;
  level: number | null;
  ex?: boolean;
  trend?: Trend;
  fresh?: boolean;
}): ReactNode {
  return (
    <span className="anc-mini">
      {art ? <img src={art} alt="" draggable={false} /> : <span className="anc-mini__none" aria-hidden="true">?</span>}
      <SkillBadge badge={badge} trend={trend} fresh={fresh} />
      <ManaCost cost={cost} />
      <Rarity level={level} />
      {ex && <span className="anc-mini__ex">EX</span>}
      <span className="anc-mini__name">{name}</span>
    </span>
  );
}
