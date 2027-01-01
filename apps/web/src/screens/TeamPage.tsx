import { useQuery } from "convex/react";
import { useState } from "react";
import { api } from "../../../../convex/_generated/api";
import { LARGEST_TEAM } from "../../../../packages/game-rules/src/battle/battle.ts";
import { Button, Chevron, Loading, rarityName, SkillCard } from "../ui-kit";
import { cx } from "../ui-kit/cx";
import { CreatureDetails, PART_NAMES, UNREADABLE } from "./CreatureDetails";
import { ClassLine, CreatureFace, CreatureFigure, CreatureStats, classWords, shortName, type OwnCreature } from "./CreatureLook";
import { creatureName } from "./creatureName";
import { onPhone } from "./onPhone";
import { Aim, ManaCost, MiniCard, SkillFacts } from "./MiniCard";
import { cardLabel, cardOf, cardWords, type CardFacts } from "./skillCardOf";
import { LivesOn } from "./livesOn";
import { SkillPage } from "./SkillPage";
import { ALL_LOCKED, EMPTY_TEAM, useCreatureChoices } from "./teamChoice";
import { MakeEx } from "./TestTools";
import { TreeButton } from "./TreeButton";
import { conditionIn } from "./skillFacts";

const PLACES = Array.from({ length: LARGEST_TEAM }, (_, index) => index);

/** A card of the creature in front. A computer reads it by pointing at it; on a phone the words stand below the row. */
function TeamCard({ card, read, onPress }: { card: CardFacts; read: boolean; onPress: () => void }) {
  const { part, exPoints, exPointsNeeded, ex } = card.part;
  return (
    <button type="button" className={cx("anc-slot", read && "anc-slot--read")} aria-label={`${PART_NAMES[part]}: ${cardLabel(card, ex)}. ${cardWords(card)}`} onClick={onPress}>
      <span className="anc-slot__card">
        <SkillCard
          skillId={card.part.skill ? card.part.skillId : undefined}
          name={card.name}
          facts={<SkillFacts facts={card.facts} />}
          description={card.short}
          rootClassId={card.classId as never}
          partSlot={part}
          rarity={card.level === null ? undefined : rarityName(card.level)!}
          rare={card.rare}
          artUrl={card.art ?? undefined}
          ex={ex}
          interactive={false}
          size="inspector"
        />
        <Aim target={card.part.skill?.target} />
        <ManaCost cost={card.cost} />
      </span>
      <span className="anc-slot__mini">
        <MiniCard art={card.art} name={card.name} facts={card.facts} cost={card.cost} level={card.level} ex={ex} target={card.part.skill?.target} />
      </span>
      <span className="anc-tip" aria-hidden="true">
        <b>{card.name}</b>
        <span>{card.full}</span>
        {conditionIn(card.own) && <span className="anc-if">{card.own}</span>}
        {card.part.skill && <span className="anc-quiet">{ex ? "EX" : `EX ${exPoints} / ${exPointsNeeded}`}</span>}
      </span>
    </button>
  );
}

export interface TeamViewProps {
  team: readonly OwnCreature[];
  /** Which of them stands in front, and which of its cards is being read. */
  front: number;
  read: number;
  onFront: (index: number) => void;
  onCard: (index: number) => void;
  onDetails: () => void;
  onFamily: () => void;
  onCollection: () => void;
}

/** The team: one creature in front with its stats and four cards, the others in circles next to it. */
export function TeamView({ team, front, read, onFront, onCard, onDetails, onFamily, onCollection }: TeamViewProps) {
  const creature = team[front] ?? team[0];
  if (!creature) return null;
  const cards = creature.parts.map((part) => cardOf(creature, part));
  const reading = cards[read] ?? cards[0];
  const turn = (by: number) => onFront((team.indexOf(creature) + by + team.length) % team.length);
  return (
    <>
      <div className="anc-stage">
        <div className="anc-faces">
          {PLACES.map((place) => {
            const member = team[place];
            const words = member?.readable ? classWords(member.classId) : null;
            return member ? (
              <button key={member.id} type="button" className="anc-facebtn" aria-label={creatureName(member)} aria-pressed={member === creature} onClick={() => onFront(place)}>
                <CreatureFace creature={member} />
                <span className="anc-tip" aria-hidden="true">
                  <b>{shortName(member)}</b>
                  {member.readable && (
                    <span>
                      {member.className}, {member.matchingParts} of {member.parts.length} parts
                    </span>
                  )}
                  {words && <span className="anc-quiet">{words}</span>}
                </span>
              </button>
            ) : (
              <button key={place} type="button" className="anc-facebtn" aria-label="Empty place, choose a creature" onClick={onCollection}>
                <CreatureFace />
              </button>
            );
          })}
        </div>
        {team.length > 1 && (
          <button type="button" className="anc-round anc-stage__prev" aria-label="Previous creature" onClick={() => turn(-1)}>
            <Chevron to="left" />
          </button>
        )}
        <TreeButton of={creatureName(creature)} className="anc-stage__tree" onPress={onFamily} />
        <CreatureFigure key={creature.id} creature={creature} />
        {team.length > 1 && (
          <button type="button" className="anc-round anc-stage__next" aria-label="Next creature" onClick={() => turn(1)}>
            <Chevron to="right" />
          </button>
        )}
      </div>
      <section className="anc-sheet anc-teamsheet" aria-label={creatureName(creature)}>
        <header>
          <h2>{shortName(creature)}</h2>
          <ClassLine creature={creature} />
          <button type="button" className="anc-round anc-teamsheet__info" aria-label={`About ${creatureName(creature)}`} onClick={onDetails}>
            <span aria-hidden="true">i</span>
          </button>
          {creature.readable ? <CreatureStats creature={creature} /> : <p>{UNREADABLE}</p>}
        </header>
        <div className="anc-slots">
          {cards.map((card, index) => (
            <TeamCard key={card.part.part} card={card} read={card === reading} onPress={() => onCard(index)} />
          ))}
        </div>
        {reading && (
          <button type="button" className="anc-strip" onClick={() => onCard(cards.indexOf(reading))}>
            <span>
              <b>{reading.name}</b>
              {reading.full}
            </span>
            <Chevron to="right" />
          </button>
        )}
      </section>
    </>
  );
}

/** On a phone the first press on a card reads it, and a press on the one being read opens it. On a computer a press opens it. */
export const pressOpens = (phone: boolean, read: number, pressed: number) => !phone || read === pressed;

export function TeamPage({ onCollection, onFamily }: { onCollection: () => void; onFamily: (id: OwnCreature["id"]) => void }) {
  const creatures = useQuery(api.creatures.list);
  const { team, full, message, sending, toggle, name } = useCreatureChoices(creatures ?? []);
  const [front, setFront] = useState(0);
  const [read, setRead] = useState(0);
  const [open, setOpen] = useState<"card" | "details" | null>(null);
  /** Whose details were opened. Once it is taken out of the team another one stands in front, and they close. */
  const [about, setAbout] = useState<OwnCreature["id"] | null>(null);

  if (!creatures) return <Loading />;
  const creature = team[front] ?? team[0];
  if (!creature) {
    return (
      <div className="anc-pn anc-note">
        <p>{creatures.length === 0 ? "You do not own any creatures yet." : creatures.some(({ locked }) => locked === null) ? EMPTY_TEAM : ALL_LOCKED}</p>
        {creatures.length > 0 && (
          <Button variant="primary" onClick={onCollection}>
            Choose
          </Button>
        )}
      </div>
    );
  }
  return (
    <>
      <TeamView
        team={team}
        front={front}
        read={read}
        onFront={(index) => {
          setFront(index);
          setRead(0);
        }}
        onCard={(index) => {
          setRead(index);
          if (pressOpens(onPhone(), read, index)) setOpen("card");
        }}
        onDetails={() => {
          setAbout(creature.id);
          setOpen("details");
        }}
        onFamily={() => onFamily(creature.id)}
        onCollection={onCollection}
      />
      {open === "card" && (
        <SkillPage
          cards={creature.parts.map((part) => cardOf(creature, part))}
          open={read}
          onOpen={setRead}
          onClose={() => setOpen(null)}
          tool={<MakeEx creatures={[creature]} skillId={creature.parts[read]?.skillId} />}
          where={<LivesOn card={creature.parts[read] && cardOf(creature, creature.parts[read])} />}
        />
      )}
      {open === "details" && about === creature.id && (
        <CreatureDetails
          creature={creature}
          full={full}
          sending={sending}
          message={message}
          onTeam={() => toggle(creature)}
          onName={(typed) => name(creature, typed)}
          onFamily={() => onFamily(creature.id)}
          onClose={() => setOpen(null)}
        />
      )}
    </>
  );
}
