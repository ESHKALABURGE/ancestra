// The small picture of a card that was used in a fight: the skill, the plain attack, or Rest.
import { SkillMetricIcon, picture } from "../ui-kit";
import type { TurnKind } from "./fightTurns";
import { fightCardOf, isHidden, type Fighter } from "./FightStage";

/** A card that was used, as far as the player may read it. */
export interface Played {
  name: string;
  art: string | null;
  ex: boolean;
  /** What it does, with this creature's numbers. */
  words: string;
}

const PLAIN_ATTACK = { skillId: "plain-attack", name: "Plain attack", part: null, ex: false, cost: 0, target: "oneEnemy", effects: [] } as const;

/**
 * The card this creature used. A skill is discovered the moment it is used, so it can nearly always be read. One that
 * still is a "?" says no more than its card on the creature does (battle.md 5.2).
 */
export function playedCard(creature: Pick<Fighter, "classId" | "skills">, skillId: string, ex: boolean): Played {
  const plain = skillId === PLAIN_ATTACK.skillId;
  const skill = plain ? { ...PLAIN_ATTACK, effects: [] } : creature.skills.find((card) => !isHidden(card) && card.skillId === skillId);
  if (!skill || isHidden(skill)) return { name: "?", art: null, ex: false, words: "Nobody has shown you this one yet." };
  const card = fightCardOf(skill, creature.classId);
  return { name: card.name, art: card.look.artUrl ?? null, ex, words: plain ? "Hits 1 enemy. Costs nothing." : card.full };
}

/** `card` is nothing for a turn without one: Rest shows its crystal, and a lost turn what took it. */
export function PlayedCard({ card, kind = "rest" }: { card: Played | null; kind?: TurnKind }) {
  if (card) {
    return (
      <span className="anc-b-used" data-ex={card.ex || undefined}>
        {card.art ? <img src={picture(card.art)} alt="" draggable={false} /> : <span>?</span>}
      </span>
    );
  }
  return (
    <span className="anc-b-used anc-b-used--none" data-kind={kind}>
      {kind === "stunned" && <SkillMetricIcon kind="stun" size={26} />}
      {kind === "fell" && <SkillMetricIcon kind="dot" size={26} />}
    </span>
  );
}
