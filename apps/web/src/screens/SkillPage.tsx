import type { ReactNode } from "react";
import { Rarity, rarityName, picture } from "../ui-kit";
import { cx } from "../ui-kit/cx";
import { Over } from "./Over";
import { ManaCost, MiniCard, SkillFacts } from "./MiniCard";
import type { CardFacts } from "./skillCardOf";
import { costWords } from "./skillFacts";

/** On the card of a skill the player has met, but has on no creature. */
export const SEEN_ONLY = "Seen, but none of yours has it.";

/** How far a skill is on its way to EX, or that it is there. */
export function ExMeter({ card }: { card: CardFacts }) {
  const { ex, exPoints, exPointsNeeded } = card.part;
  const share = ex ? 100 : Math.min(100, Math.round((exPoints / exPointsNeeded) * 100));
  return (
    <div className="anc-ex">
      <b>EX</b>
      <span className="anc-meter" aria-hidden="true">
        <i style={{ width: `${share}%` }} />
      </span>
      <span>{ex ? "Done" : `${exPoints} / ${exPointsNeeded}`}</span>
    </div>
  );
}

export interface SkillPageProps {
  cards: readonly CardFacts[];
  open: number;
  onOpen: (index: number) => void;
  onClose: () => void;
  /** Stands under the EX meter: "Make EX", while the game is being tried out. */
  tool?: ReactNode;
  /** Stands under what the card does: where the skill lives. */
  where?: ReactNode;
}

/** One card, big: what it does with every number, how far it is to EX, and where it comes from. The others are below it. */
export function SkillPage({ cards, open, onOpen, onClose, tool, where }: SkillPageProps) {
  const card = cards[open];
  if (!card) return null;
  return (
    <Over label={card.name} className="anc-skillpage" onClose={onClose}>
      <div className="anc-skillpage__art">
        {card.art ? <img src={picture(card.art)} alt="" /> : <span className="anc-mini__none">?</span>}
        <ManaCost cost={card.cost} />
        <Rarity level={card.level} />
      </div>
      <div className="anc-skillpage__words">
        <h2>
          {card.name} {card.level !== null && <small>{rarityName(card.level)}</small>}
        </h2>
        <SkillFacts facts={card.facts} />
        <p>
          {card.full}
          {card.cost !== null && <span className="anc-sr-only"> {costWords(card.cost)}</span>}
        </p>
        {card.own && <p className="anc-quiet">{card.own}</p>}
        {card.seen ? <p className="anc-skillpage__seen">{SEEN_ONLY}</p> : card.part.skill && <ExMeter card={card} />}
        {tool}
        {card.exWords && <p className="anc-quiet">{card.exWords}</p>}
        {where}
        {card.story && <p className="anc-quiet anc-skillpage__story">{card.story}</p>}
      </div>
      {cards.length > 1 && (
        <div className="anc-skillpage__row">
          {cards.map((one, index) => (
            <button key={one.part.part} type="button" className={cx("anc-minibtn", index === open && "anc-minibtn--on")} aria-pressed={index === open} onClick={() => onOpen(index)}>
              <MiniCard art={one.art} name={one.name} facts={one.facts} cost={one.cost} level={one.level} ex={one.part.ex} target={one.part.skill?.target} />
            </button>
          ))}
        </div>
      )}
    </Over>
  );
}
