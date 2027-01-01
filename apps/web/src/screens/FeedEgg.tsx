import { useQuery } from "convex/react";
import { useState } from "react";
import { BODY_PARTS, type BodyPart } from "../../../../packages/contracts/src/index.ts";
import { api } from "../../../../convex/_generated/api";
import { Button } from "../ui-kit";
import { cx } from "../ui-kit/cx";
import { PART_NAMES } from "./CreatureDetails";
import { CreatureFace, shortName, type OwnCreature } from "./CreatureLook";
import { creatureName } from "./creatureName";
import type { Echo } from "./EchoLook";
import { FeedEggStyles } from "./feedEggStyles";
import { Over } from "./Over";
import { PartPicture } from "./PartPicture";
import { cardOf } from "./skillCardOf";

type CreatureId = OwnCreature["id"];
/** The most creatures one egg can be fed. The server holds everybody to it. */
export const MOST_FED = 3;

/** What the player wants to feed to the egg they are about to make. Nothing is taken before they breed. */
export interface Food {
  fed: { id: CreatureId; part: BodyPart }[];
  rarePart?: BodyPart;
}
export const NO_FOOD: Food = { fed: [] };

/** Two creatures, or one and an echo with the part whose ultra skill the egg may get. */
export type PairAsked = { firstId: CreatureId } & ({ secondId: CreatureId } | { echo: { id: Echo["id"]; part: BodyPart } });
/** The part an echo has taken for its ultra skill. Nothing else can touch it. */
export const ultraPartOf = (pair: PairAsked): BodyPart | undefined => ("echo" in pair ? pair.echo.part : undefined);

/** What the server is asked about an egg: the pair, and what is fed and which parts are gold when there is any. */
export const eggAsked = (pair: PairAsked, food: Food, gold: BodyPart[]) => ({ ...pair, ...(food.fed.length > 0 && food), ...(gold.length > 0 && { gold }) });

/** The food without anybody who left, became a parent or joined the team, and without a rare roll when nobody is left. */
export function foodThatCan(food: Food, creatures: readonly OwnCreature[], parents: readonly CreatureId[]): Food {
  const fed = food.fed.filter(({ id }) => {
    const creature = creatures.find((one) => one.id === id);
    return creature && !parents.includes(id) && whyNotFood(creature) === null;
  });
  return fed.length > 0 ? { fed, rarePart: food.rarePart } : NO_FOOD;
}

/** Why a creature cannot be fed, or null when it can. */
export const whyNotFood = (creature: OwnCreature): string | null =>
  creature.locked ?? (creature.teamPosition !== null ? `${shortName(creature)} is in your team.` : creature.readable ? null : `${shortName(creature)} has a skill the game does not know.`);

/** What a player would be sorry to lose with this creature: a rare skill or an EX part. Null when there is nothing. */
export function dearIn(creature: OwnCreature): string | null {
  const rare = creature.parts.some((part) => cardOf(creature, part).rare);
  const ex = creature.parts.some((part) => part.ex);
  return rare && ex ? "a rare skill and an EX skill" : rare ? "a rare skill" : ex ? "an EX skill" : null;
}

/** Choosing who is fed, the part each of them helps, and the part for the rare roll. */
export function FeedEgg({ pair, creatures, food, gold = [], onFood, onClose }: { pair: PairAsked; creatures: readonly OwnCreature[]; food: Food; gold?: BodyPart[]; onFood: (food: Food) => void; onClose: () => void }) {
  const preview = useQuery(api.breeding.preview, { ...pair, fed: food.fed, rarePart: food.rarePart, ...(gold.length > 0 && { gold }) });
  const taken = ultraPartOf(pair);
  const [refused, setRefused] = useState<string | null>(null);
  const could = creatures.filter(({ id }) => id !== pair.firstId && !("secondId" in pair && id === pair.secondId));
  const isFed = (id: CreatureId) => food.fed.some((one) => one.id === id);
  const without = (id: CreatureId): Food => {
    const fed = food.fed.filter((one) => one.id !== id);
    return fed.length > 0 ? { ...food, fed } : NO_FOOD;
  };
  const press = (creature: OwnCreature) => {
    if (isFed(creature.id)) return onFood(without(creature.id));
    const reason = whyNotFood(creature) ?? (food.fed.length >= MOST_FED ? `An egg eats ${MOST_FED} at most.` : null);
    setRefused(reason);
    if (reason === null) onFood({ ...food, fed: [...food.fed, { id: creature.id, part: taken === "crown" ? "arms" : "crown" }] });
  };
  const percentOf = (part: BodyPart, skillId: string) => preview?.parts.find((row) => row.part === part)?.parents.find((one) => one.skillId === skillId)?.percent;

  return (
    <Over label="Feed the egg" className="anc-feed" onClose={onClose}>
      <FeedEggStyles />
      <h2>Feed the egg</h2>
      <p className="anc-feed__say" role="status">{refused ?? `Up to ${MOST_FED}. They are gone for good.`}</p>
      {food.fed.length > 0 && (
        <ul className="anc-feed__fed">
          {food.fed.map(({ id, part: helps }) => {
            const creature = creatures.find((one) => one.id === id);
            if (!creature) return null;
            const skillId = creature.parts.find(({ part }) => part === helps)!.skillId;
            const percent = percentOf(helps, skillId);
            return (
              <li key={id}>
                <button type="button" className="anc-facebtn" aria-label={`Do not feed ${creatureName(creature)}`} onClick={() => onFood(without(id))}>
                  <CreatureFace creature={creature} />
                </button>
                <div className="anc-feed__parts" role="group" aria-label={`The part ${creatureName(creature)} helps`}>
                  {creature.parts.map((part) => {
                    const { name } = cardOf(creature, part);
                    return (
                      <button
                        key={part.part}
                        type="button"
                        aria-label={`${PART_NAMES[part.part]}: ${name}`}
                        aria-pressed={part.part === helps}
                        disabled={part.part === taken}
                        title={`${PART_NAMES[part.part]}: ${name}`}
                        onClick={() => onFood({ ...food, fed: food.fed.map((one) => (one.id === id ? { id, part: part.part } : one)) })}
                      >
                        <PartPicture part={part.part} skillId={part.skillId} look={part.skill} />
                        <small>{PART_NAMES[part.part]}</small>
                      </button>
                    );
                  })}
                </div>
                <b className="anc-feed__percent">{percent === undefined ? "" : `${percent}%`}</b>
              </li>
            );
          })}
        </ul>
      )}
      {food.fed.length > 0 && preview && (
        <section className="anc-feed__rare" aria-label="Rare roll">
          <h3>
            Rare roll <b>{food.rarePart ? `${preview.rare.percent}%` : ""}</b>
          </h3>
          {preview.rare.parts.length === 0 ? (
            <p>You have no rare skills open yet.</p>
          ) : (
            <div className="anc-feed__places">
              {BODY_PARTS.map((part) => (
                <button key={part} type="button" disabled={!preview.rare.parts.includes(part) || part === taken} aria-pressed={food.rarePart === part} onClick={() => onFood({ ...food, rarePart: food.rarePart === part ? undefined : part })}>
                  {PART_NAMES[part]}
                </button>
              ))}
            </div>
          )}
          {preview.gold.choices.length > 0 && <p>Choose the {preview.gold.most} gold parts under Chances.</p>}
        </section>
      )}
      <div className="anc-five anc-feed__creatures">
        {could.map((creature) => (
          <button key={creature.id} type="button" className="anc-facebtn" aria-label={creatureName(creature)} aria-pressed={isFed(creature.id)} aria-disabled={whyNotFood(creature) !== null} onClick={() => press(creature)}>
            <CreatureFace creature={creature} />
          </button>
        ))}
      </div>
      {could.length === 0 && <p>You have nobody else to feed.</p>}
      <Button variant="primary" onClick={onClose}>
        Done
      </Button>
    </Over>
  );
}

/** Asks once more before creatures are lost for good. */
export function LoseThem({ food, creatures, sending, onYes, onClose }: { food: Food; creatures: readonly OwnCreature[]; sending: boolean; onYes: () => void; onClose: () => void }) {
  const them = food.fed.flatMap(({ id }) => creatures.find((one) => one.id === id) ?? []);
  return (
    <Over label="Feed them to the egg?" className="anc-feed" onClose={onClose}>
      <FeedEggStyles />
      <h2>Lose {them.length === 1 ? "1 creature" : `${them.length} creatures`}?</h2>
      <ul className="anc-feed__lose">
        {them.map((creature) => {
          const dear = dearIn(creature);
          return (
            <li key={creature.id} className={cx(dear && "anc-feed__dear")}>
              <CreatureFace creature={creature} />
              <span>
                <b>{shortName(creature)}</b>
                {dear && <small>Has {dear}</small>}
              </span>
            </li>
          );
        })}
      </ul>
      <p>They are gone for good, whatever hatches.</p>
      <Button variant="primary" disabled={sending} onClick={onYes}>
        Feed and breed
      </Button>
    </Over>
  );
}
