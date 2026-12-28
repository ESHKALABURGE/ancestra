import { useQuery } from "convex/react";
import { useState } from "react";
import { api } from "../../../../convex/_generated/api";
import { ClassEmblemIcon, getClassMeta, Loading, Rarity, ROOT_CLASS_IDS } from "../ui-kit";
import { cx } from "../ui-kit/cx";
import {
  ACROSS,
  classCounts,
  fill,
  firstShown,
  ownSkills,
  pressCreature,
  pressSkill,
  skillRows,
  teamFirst,
  type OwnSkill,
  type Shown,
} from "./collectionView";
import { CreatureDetails } from "./CreatureDetails";
import { CreatureFace, shortName, type OwnCreature } from "./CreatureLook";
import { creatureName } from "./creatureName";
import { SkillPage } from "./SkillPage";
import { ManaCost } from "./SkillBadge";
import { cardLabel, cardOf } from "./skillCardOf";
import { costWords } from "./skillFacts";
import { useCreatureChoices } from "./teamChoice";

const GRIDS = [
  { id: "creatures", label: "Creatures" },
  { id: "skills", label: "Skills" },
] as const;

export interface CollectionViewProps {
  creatures: readonly OwnCreature[];
  shown: Shown;
  onShown: (shown: Shown) => void;
  /** Opens the page about the creature that was pressed. */
  onDetails: () => void;
  /** Opens a card: one of the pressed creature's five, or the pressed skill. */
  onCard: (skillId: string) => void;
}

/** Everything the player owns: creatures on the left, the skills of one class on the right. Pressing one side answers on the other. */
export function CollectionView({ creatures, shown, onShown, onDetails, onCard }: CollectionViewProps) {
  const skills = ownSkills(creatures);
  const ordered = teamFirst(creatures);
  const creature = ordered.find(({ id }) => id === shown.creature);
  const skill = creature ? undefined : skills.find(({ id }) => id === shown.skill);
  const has = new Set(creature?.parts.map(({ skillId }) => skillId));
  const counts = creature && classCounts(creature, skills);
  const visible = skill ? ordered.filter(({ id }) => skill.on.includes(id)) : ordered;
  const lit = ({ id }: OwnSkill) => has.has(id) || id === skill?.id;
  const about = (
    <button type="button" className="anc-round anc-coll__info" aria-label={skill ? `Open ${skill.card.name}` : creature && `About ${creatureName(creature)}`} onClick={() => (skill ? onCard(skill.id) : onDetails())}>
      <span aria-hidden="true">i</span>
    </button>
  );
  return (
    <div className="anc-sheet anc-coll" data-grid={shown.grid} data-by={creature ? "creature" : skill ? "skill" : undefined}>
      <div className="anc-tabs anc-coll__tabs">
        {GRIDS.map(({ id, label }) => (
          <button key={id} type="button" aria-pressed={shown.grid === id} onClick={() => onShown({ ...shown, grid: id })}>
            {label}
          </button>
        ))}
      </div>

      <section className="anc-coll__creatures" aria-label="Creatures">
        <header>
          <h2>{skill ? skill.card.name : creature ? shortName(creature) : "Creatures"}</h2>
          {(skill || creature) && about}
          {!creature && <span className="anc-coll__count">{skill ? `${visible.length} of ${ordered.length} have it` : ordered.length}</span>}
        </header>
        <div className="anc-five">
          {fill(visible, skill ? Math.max(ordered.length, ACROSS * ACROSS) : ACROSS * ACROSS).map((one, place) =>
            one ? (
              <button
                key={one.id}
                type="button"
                className={cx("anc-facebtn", one.locked !== null && "anc-facebtn--locked")}
                aria-label={`${creatureName(one)}${one.teamPosition === null ? "" : `, place ${one.teamPosition} in your team`}${one.locked === null ? "" : ", locked"}`}
                aria-pressed={one === creature}
                onClick={() => onShown(pressCreature(shown, one, skills))}
              >
                <CreatureFace creature={one} mark={one.teamPosition} />
              </button>
            ) : (
              <CreatureFace key={place} />
            ),
          )}
        </div>
      </section>

      <section className="anc-coll__skills" aria-label="Skills">
        <header>
          <h2>{creature ? <><span className="anc-coll__its">Its skills</span><span className="anc-coll__who">{shortName(creature)}</span></> : getClassMeta(shown.classId).name}</h2>
          {creature ? (
            <>
              <span className="anc-coll__whoinfo">{about}</span>
              <span className="anc-coll__five">
                {creature.parts.map((part) => {
                  const card = cardOf(creature, part);
                  return (
                    <button key={part.part} type="button" aria-label={`Open ${card.name}`} onClick={() => onCard(part.skillId)}>
                      {card.art ? <img src={card.art} alt="" /> : "?"}
                    </button>
                  );
                })}
              </span>
            </>
          ) : (
            <span className="anc-coll__count">{skills.filter(({ classId }) => classId === shown.classId).length}</span>
          )}
        </header>
        <div className="anc-five">
          {skillRows(skills, shown.classId).map((one, place) =>
            one ? (
              <button
                key={one.id}
                type="button"
                className={cx("anc-square", one.ex && "anc-square--ex")}
                aria-label={`${cardLabel(one.card, one.ex)}${one.card.cost === null ? "" : `. ${costWords(one.card.cost)}`}`}
                aria-pressed={lit(one)}
                onClick={() => onShown(pressSkill(shown, one.id))}
              >
                <span className="anc-square__art">{one.card.art ? <img src={one.card.art} alt="" /> : one.card.name}</span>
                <ManaCost cost={one.card.cost} />
                <Rarity level={one.card.level} />
              </button>
            ) : (
              <span key={place} className="anc-square anc-square--none" aria-hidden="true" />
            ),
          )}
        </div>
      </section>

      <div className="anc-coll__classes">
        {ROOT_CLASS_IDS.map((classId) => {
          const count = counts?.[classId] ?? 0;
          return (
            <button
              key={classId}
              type="button"
              aria-label={`${getClassMeta(classId).name}${counts ? `, ${count} of its skills` : ""}`}
              aria-pressed={classId === shown.classId}
              data-none={(counts && count === 0) || undefined}
              onClick={() => onShown({ ...shown, classId })}
            >
              <ClassEmblemIcon classId={classId} size={32} />
              {count > 0 && <b>{count}</b>}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function CollectionScreen() {
  const creatures = useQuery(api.creatures.list);
  const { full, message, sending, toggle, name } = useCreatureChoices(creatures ?? []);
  const [pressed, setPressed] = useState<Shown | null>(null);
  const [details, setDetails] = useState(false);
  const [card, setCard] = useState<string | null>(null);

  if (!creatures) return <Loading />;
  if (creatures.length === 0) return <p className="anc-pn anc-note">You do not own any creatures yet.</p>;

  const shown = pressed ?? firstShown(teamFirst(creatures));
  const creature = creatures.find(({ id }) => id === shown.creature);
  const cards = creature ? creature.parts.map((part) => cardOf(creature, part)) : ownSkills(creatures).filter(({ id }) => id === shown.skill).map((skill) => skill.card);
  return (
    <>
      <CollectionView creatures={creatures} shown={shown} onShown={setPressed} onDetails={() => setDetails(true)} onCard={setCard} />
      {card !== null && (
        <SkillPage cards={cards} open={cards.findIndex(({ part }) => part.skillId === card)} onOpen={(index) => setCard(cards[index]?.part.skillId ?? null)} onClose={() => setCard(null)} />
      )}
      {details && creature && (
        <CreatureDetails
          creature={creature}
          stats
          full={full}
          sending={sending}
          message={message}
          onTeam={() => toggle(creature)}
          onName={(typed) => name(creature, typed)}
          onClose={() => setDetails(false)}
        />
      )}
    </>
  );
}
