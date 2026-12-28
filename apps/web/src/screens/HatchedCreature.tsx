import { useMutation } from "convex/react";
import { useLayoutEffect, useRef, useState } from "react";
import { api } from "../../../../convex/_generated/api";
import { Button, Rarity, picture } from "../ui-kit";
import { cx } from "../ui-kit/cx";
import { resolveCollectionCreatureParts } from "./battleScreenStyles";
import { NameField, UNREADABLE } from "./CreatureDetails";
import { classOf, ClassLine, CreatureFigure, shortName, type OwnCreature } from "./CreatureLook";
import { celebrate, useShowing } from "./moments/moments";
import { Over } from "./Over";
import { cardLabel, cardOf } from "./skillCardOf";
import { TreeButton } from "./TreeButton";
import { useSending } from "./useSending";

/** An egg that was collected: first it hatches, then whoever was in it is shown, until the player closes it. */
export function HatchedCreature({ creature, onFamily, onClose }: { creature: OwnCreature; onFamily: () => void; onClose: () => void }) {
  const hatching = useShowing()?.moment.kind === "hatch";
  const [told, setTold] = useState(false);
  const begun = useRef(false);
  // Before anything is painted, or the page would give away who is in the egg.
  useLayoutEffect(() => {
    if (begun.current) return;
    begun.current = true;
    const classId = classOf(creature);
    if (creature.readable) celebrate({ kind: "hatch", creature: { classId, parts: resolveCollectionCreatureParts(classId, creature.parts), name: shortName(creature) } });
    setTold(true);
  }, [creature]);
  return told && !hatching ? <WhoHatched creature={creature} onFamily={onFamily} onClose={onClose} /> : null;
}

/** The new creature, with its five parts and the place for its name. */
export function WhoHatched({ creature, onFamily, onClose }: { creature: OwnCreature; onFamily: () => void; onClose: () => void }) {
  const rename = useMutation(api.creatures.rename);
  const { message, sending, send } = useSending();
  const [typed, setTyped] = useState(creature.name ?? "");
  /** Keeps what was typed, then closes. Stays open when the server refuses the name. */
  const done = () => (typed.trim() === (creature.name ?? "") ? onClose() : send(() => rename({ creatureId: creature.id, name: typed }), undefined, onClose));
  return (
    <Over label="Your egg hatched" className="anc-hatched" onClose={onClose}>
      <TreeButton of={shortName(creature)} onPress={onFamily} />
      <h2>{shortName(creature)}</h2>
      <CreatureFigure creature={creature} />
      <ClassLine creature={creature} />
      {creature.readable ? (
        <ul className="anc-hatched__parts">
          {creature.parts.map((part) => {
            const card = cardOf(creature, part);
            return (
              <li key={part.part} title={cardLabel(card, part.ex)}>
                <span className={cx("anc-square", part.ex && "anc-square--ex")} aria-hidden="true">
                  <span className="anc-square__art">{card.art && <img src={picture(card.art)} alt="" draggable={false} />}</span>
                  <Rarity level={card.level} />
                </span>
                <span className="anc-sr-only">{cardLabel(card, part.ex)}</span>
              </li>
            );
          })}
        </ul>
      ) : (
        <p>{UNREADABLE}</p>
      )}
      <form
        className="anc-nameform"
        onSubmit={(event) => {
          event.preventDefault();
          done();
        }}
      >
        <NameField typed={typed} onTyped={setTyped} />
      </form>
      <Button variant="primary" disabled={sending} onClick={done}>
        Done
      </Button>
      <p role="status">{message}</p>
    </Over>
  );
}
