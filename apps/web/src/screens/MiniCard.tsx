import type { ReactNode } from "react";
import type { CreatureSkill } from "../../../../packages/contracts/src/index.ts";
import { Rarity, SkillMetricIcon, picture } from "../ui-kit";
import { cx } from "../ui-kit/cx";
import { isLongName } from "../ui-kit/longName";
import type { SkillFact } from "./skillFacts";

/**
 * One quiet line with what a skill does: a small picture and its number for each thing. The line keeps its height also
 * when there is nothing to say, so cards next to each other stay even. The words of the card say the same, so it is
 * only for the eye. `fresh` are the places of the numbers that have just changed: they pulse once.
 */
export function SkillFacts({ facts, fresh }: { facts: readonly SkillFact[]; fresh?: ReadonlySet<number> }) {
  return (
    <span className="anc-facts" aria-hidden="true">
      {facts.map(({ icon, number, trend }, place) => (
        <span key={place} className={cx("anc-fact", trend && `anc-fact--${trend}`, fresh?.has(place) && "anc-fact--fresh")}>
          <SkillMetricIcon kind={icon} />
          {number !== null && <b>{number}</b>}
          {trend && <i>{trend === "up" ? "▲" : "▼"}</i>}
        </span>
      ))}
    </span>
  );
}

/** The crystal on the corner of a card, with the mana the skill costs, also when that is nothing. A skill nobody has seen has none. */
export function ManaCost({ cost }: { cost: number | null | undefined }) {
  if (cost === null || cost === undefined) return null;
  return (
    <span className="anc-mana" data-mana-cost={cost} aria-hidden="true">
      <b data-long={String(cost).length > 1 || undefined}>{cost}</b>
    </span>
  );
}

/** On how many a skill lands and on whose side, in the corner of a card: one dot or three, red for enemies and green for its own side. The words say it too. */
export function Aim({ target }: { target: CreatureSkill["target"] | null | undefined }) {
  if (!target) return null;
  const all = target === "allEnemies" || target === "allAllies";
  return (
    <span className="anc-aim" data-aim={target} aria-hidden="true">
      <i />
      {all && <i />}
      {all && <i />}
    </span>
  );
}

/** A small card: the painting, the cost, how rare it is, the name, and what it does. */
export function MiniCard({
  art,
  name,
  facts = [],
  fresh,
  cost,
  level,
  ex,
  target,
}: {
  art: string | null;
  name: string;
  /** Nothing for a card that stands for a skill the player cannot read. */
  facts?: readonly SkillFact[];
  fresh?: ReadonlySet<number>;
  /** Null for the same. */
  cost: number | null | undefined;
  level: number | null;
  ex?: boolean;
  /** Whom it lands on. Nothing for a card that stands for a skill the player cannot read. */
  target?: CreatureSkill["target"] | null;
}): ReactNode {
  return (
    <span className={cx("anc-mini", ex && "anc-mini--ex")}>
      <span className="anc-mini__art">
        {art ? <img src={picture(art)} alt="" draggable={false} /> : <span className="anc-mini__none" aria-hidden="true">?</span>}
        {ex && <span className="anc-mini__ex">EX</span>}
      </span>
      <Aim target={target} />
      <ManaCost cost={cost} />
      <Rarity level={level} />
      <span className="anc-mini__name" data-long={isLongName(name) || undefined}>{name}</span>
      <SkillFacts facts={facts} fresh={fresh} />
    </span>
  );
}
