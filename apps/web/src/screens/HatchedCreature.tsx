import { useMutation } from "convex/react";
import { useEffect, useState } from "react";
import { api } from "../../../../convex/_generated/api";
import { Button, Rarity } from "../ui-kit";
import { cx } from "../ui-kit/cx";
import { resolveCollectionCreatureParts } from "./battleScreenStyles";
import { NameForm, UNREADABLE } from "./CreatureDetails";
import { classOf, ClassLine, CreatureFigure, shortName, type OwnCreature } from "./CreatureLook";
import { celebrate } from "./moments/moments";
import { Over } from "./Over";
import { cardLabel, cardOf } from "./skillCardOf";
import { useSending } from "./useSending";

/** Who came out of the egg, with its five parts and the place for its name. It stays until the player closes it. */
export function HatchedCreature({ creature, onClose }: { creature: OwnCreature; onClose: () => void }) {
  const rename = useMutation(api.creatures.rename);
  const { message, sending, send } = useSending();
  const [star] = useState(() => {
    const classId = classOf(creature);
    return creature.readable ? { classId, parts: resolveCollectionCreatureParts(classId, creature.parts), name: shortName(creature) } : null;
  });
  // The shell breaks over this, and it is here when the light is gone.
  useEffect(() => {
    if (star) celebrate({ kind: "hatch", creature: star });
  }, [star]);
  return (
    <Over label="Your egg hatched" className="anc-hatched" onClose={onClose}>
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
                  <span className="anc-square__art">{card.art && <img src={card.art} alt="" draggable={false} />}</span>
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
      <NameForm key={creature.name} creature={creature} sending={sending} onName={(name) => send(() => rename({ creatureId: creature.id, name }))} />
      <Button variant="primary" onClick={onClose}>
        Done
      </Button>
      <p role="status">{message}</p>
    </Over>
  );
}
