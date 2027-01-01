import { useQuery } from "convex/react";
import { useEffect, useRef, useState } from "react";
import { api } from "../../../../convex/_generated/api";
import { ClassEmblemIcon, getClassMeta, Loading, playUiClick, Rarity, ROOT_CLASS_IDS, picture } from "../ui-kit";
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
  type SkillPlace,
} from "./collectionView";
import { CreatureDetails, ItsSkills, PART_NAMES } from "./CreatureDetails";
import { CreatureFace, shortName, type OwnCreature } from "./CreatureLook";
import { creatureName } from "./creatureName";
import { oneGrid } from "./onPhone";
import { LivesOn } from "./livesOn";
import { SkillPage } from "./SkillPage";
import { ManaCost } from "./MiniCard";
import { cardLabel, cardOf, seenCard, type SkillBook } from "./skillCardOf";
import { costWords } from "./skillFacts";
import { useCreatureChoices } from "./teamChoice";
import { MakeEx } from "./TestTools";
import { TreeButton } from "./TreeButton";

const GRIDS = [
  { id: "creatures", label: "Creatures" },
  { id: "skills", label: "Skills" },
] as const;

export const NOT_DISCOVERED = "Not discovered yet";

export interface CollectionViewProps {
  creatures: readonly OwnCreature[];
  /** What is known of all the skills there are. Missing until the server has said it. */
  book?: SkillBook | null;
  shown: Shown;
  onShown: (shown: Shown) => void;
  /** Opens the page about the creature that was pressed. */
  onDetails: () => void;
  /** Opens its family tree. */
  onFamily: () => void;
  /** Opens a card: one of the pressed creature's four, the pressed skill, or one that was only seen. */
  onCard: (skillId: string) => void;
  /** The player came here to fill an empty place in the team. */
  picking?: boolean;
}

export const PICKING = "Add to your team";

/** The place of a skill the player has not discovered. It says so, and which part of the body it is, and nothing more. */
function HiddenSkill({ place }: { place: SkillPlace }) {
  const [asked, setAsked] = useState(false);
  const tile = useRef<HTMLButtonElement>(null);
  // A phone neither points nor takes the focus away, so a press anywhere else closes it.
  useEffect(() => {
    if (!asked) return;
    const elsewhere = ({ target }: PointerEvent) => !tile.current?.contains(target as Node) && setAsked(false);
    document.addEventListener("pointerdown", elsewhere);
    return () => document.removeEventListener("pointerdown", elsewhere);
  }, [asked]);
  return (
    <button
      ref={tile}
      type="button"
      className="anc-square anc-square--none anc-square--hidden"
      aria-label={`${PART_NAMES[place.part]}: ${NOT_DISCOVERED}`}
      data-asked={asked || undefined}
      onClick={() => {
        playUiClick("soft");
        setAsked(!asked);
      }}
    >
      <span aria-hidden="true">?</span>
      <span className="anc-tip" aria-hidden="true">
        <b>{PART_NAMES[place.part]}</b>
        <span>{NOT_DISCOVERED}</span>
      </span>
    </button>
  );
}

/** Everything the player owns: creatures on the left, the skills of one class on the right. Pressing one side answers on the other. */
export function CollectionView({ creatures, book, shown, onShown, onDetails, onFamily, onCard, picking }: CollectionViewProps) {
  const skills = ownSkills(creatures);
  const ordered = teamFirst(creatures);
  const creature = ordered.find(({ id }) => id === shown.creature);
  const skill = creature ? undefined : skills.find(({ id }) => id === shown.skill);
  const has = new Set(creature?.parts.map(({ skillId }) => skillId));
  const counts = creature && classCounts(creature, skills);
  // A creature that is pressed shows its own versions. Otherwise the player chooses between normal and EX.
  const asEx = Boolean(shown.ex) && !creature;
  const exNow = (one: OwnSkill) => (creature ? one.exOn.includes(creature.id) : asEx && one.ex);
  const having = skill && (asEx ? skill.exOn : skill.on);
  const visible = having ? ordered.filter(({ id }) => having.includes(id)) : ordered;
  const places = skillRows(skills, shown.classId, book);
  const discovered = places.filter((place) => place && place.kind !== "hidden").length;
  const inAll = places.filter(Boolean).length;
  const lit = ({ id }: Pick<OwnSkill, "id">) => has.has(id) || id === skill?.id;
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
          <h2>{skill ? skill.card.name : creature ? shortName(creature) : picking ? PICKING : "Creatures"}</h2>
          {(skill || creature) && about}
          {creature && <TreeButton of={creatureName(creature)} className="anc-coll__tree" onPress={onFamily} />}
          {!creature && <span className="anc-coll__count">{skill ? `${visible.length} of ${ordered.length} have it${asEx ? " as EX" : ""}` : ordered.length}</span>}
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
          <h2>{creature ? "Its skills" : getClassMeta(shown.classId).name}</h2>
          {creature ? (
            <>
              <ItsSkills creature={creature} onCard={onCard} />
            </>
          ) : (
            <>
              <span className="anc-coll__version" role="group" aria-label="Which version">
                {[false, true].map((ex) => (
                  <button key={String(ex)} type="button" aria-pressed={asEx === ex} onClick={() => onShown({ ...shown, ex, skill: null })}>
                    {ex ? "EX" : "Normal"}
                  </button>
                ))}
              </span>
              <span className="anc-coll__count">{asEx ? skills.filter((one) => one.classId === shown.classId && one.ex).length : book ? `${discovered} of ${inAll}` : discovered}</span>
            </>
          )}
        </header>
        <div className="anc-five anc-five--skills">
          {places.map((one, place) =>
            one?.kind === "hidden" ? (
              <HiddenSkill key={`${shown.classId} ${one.id}`} place={one} />
            ) : one?.kind === "seen" ? (
              <button key={one.id} type="button" className="anc-square anc-square--seen" aria-label={`${cardLabel(one.card, false)}, seen but not yours${one.card.cost === null ? "" : `. ${costWords(one.card.cost)}`}`} aria-haspopup="dialog" onClick={() => onCard(one.id)}>
                <span className="anc-square__art">{one.card.art ? <img src={picture(one.card.art)} alt="" /> : one.card.name}</span>
                <ManaCost cost={one.card.cost} />
                <Rarity level={one.card.level} />
              </button>
            ) : one ? (
              <button
                key={one.id}
                type="button"
                className={cx("anc-square", exNow(one) && "anc-square--ex", asEx && !one.ex && "anc-square--notex")}
                aria-label={`${cardLabel(one.card, exNow(one))}${asEx && !one.ex ? ", not EX yet" : ""}${one.card.cost === null ? "" : `. ${costWords(one.card.cost)}`}`}
                aria-pressed={lit(one)}
                onClick={() => onShown(pressSkill(shown, one.id))}
              >
                <span className="anc-square__art">{one.card.art ? <img src={picture(one.card.art)} alt="" /> : one.card.name}</span>
                <ManaCost cost={one.card.cost} />
                <Rarity level={one.card.level} />
                {!creature && (asEx ? one.exOn : one.on).length > 1 && <b className="anc-square__many">×{(asEx ? one.exOn : one.on).length}</b>}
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

/** `onPicked` is given when the player came for an empty place in the team: the next creature pressed takes it. */
export function CollectionScreen({ onFamily, onPicked }: { onFamily: (id: OwnCreature["id"]) => void; onPicked?: () => void }) {
  const creatures = useQuery(api.creatures.list);
  const book = useQuery(api.creatures.skillBook);
  const { full, message, sending, toggle, name } = useCreatureChoices(creatures ?? []);
  const [pressed, setPressed] = useState<Shown | null>(null);
  const [details, setDetails] = useState(false);
  const [card, setCard] = useState<string | null>(null);

  if (!creatures) return <Loading />;
  if (creatures.length === 0) return <p className="anc-pn anc-note">You do not own any creatures yet.</p>;

  const shown = pressed ?? firstShown(teamFirst(creatures));
  const show = (next: Shown) => {
    const one = next.creature === shown.creature ? undefined : creatures.find(({ id }) => id === next.creature);
    if (one && onPicked && one.teamPosition === null && one.locked === null) return toggle(one, onPicked);
    // Without room for its skills next to it, the card about the creature opens, with them on it.
    const opens = one !== undefined && oneGrid();
    setPressed(opens ? { ...next, grid: "creatures" } : next);
    if (opens) setDetails(true);
  };
  const close = () => {
    setDetails(false);
    if (oneGrid()) setPressed({ ...shown, creature: null });
  };
  const creature = creatures.find(({ id }) => id === shown.creature);
  const seen = book?.discovered.find(({ skillId }) => skillId === card);
  const mine = creature ? creature.parts.map((part) => cardOf(creature, part)) : ownSkills(creatures).filter(({ id }) => id === shown.skill).map((skill) => (shown.ex && skill.exCard) || skill.card);
  // A press on a skill that was only seen opens that one alone.
  const cards = seen && !ownSkills(creatures).some(({ id }) => id === card) ? [seenCard(seen)] : mine;
  return (
    <>
      <CollectionView creatures={creatures} book={book} shown={shown} picking={onPicked !== undefined} onShown={show} onDetails={() => setDetails(true)} onFamily={() => creature && onFamily(creature.id)} onCard={setCard} />
      {onPicked && message && !details && <p role="status">{message}</p>}
      {details && creature && (
        <CreatureDetails
          creature={creature}
          stats
          full={full}
          sending={sending}
          message={message}
          onTeam={() => toggle(creature)}
          onName={(typed) => name(creature, typed)}
          onFamily={() => onFamily(creature.id)}
          onCard={oneGrid() ? setCard : undefined}
          onClose={close}
        />
      )}
      {card !== null && (
        <SkillPage
          cards={cards}
          open={cards.findIndex(({ part }) => part.skillId === card)}
          onOpen={(index) => setCard(cards[index]?.part.skillId ?? null)}
          onClose={() => setCard(null)}
          tool={<MakeEx creatures={creature ? [creature] : creatures} skillId={card} />}
          where={<LivesOn card={cards.find(({ part }) => part.skillId === card)} />}
        />
      )}
    </>
  );
}
