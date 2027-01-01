import { useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { useState } from "react";
import { api } from "../../../../convex/_generated/api";
import type { BodyPart } from "../../../../packages/contracts/src/index.ts";
import { BODY_PART_SLOTS, ClassEmblemIcon, isCreatureClassId, Loading } from "../ui-kit";
import { PART_NAMES } from "./CreatureDetails";
import { CreatureFace, shortName, type OwnCreature } from "./CreatureLook";
import { EggPreviewStyles } from "./eggPreviewStyles";
import { EchoFace, type Echo } from "./EchoLook";
import { eggAsked, NO_FOOD, type Food, type PairAsked, ultraPartOf } from "./FeedEgg";
import { Over } from "./Over";
import { PartPicture } from "./PartPicture";

export type Preview = NonNullable<FunctionReturnType<typeof api.breeding.preview>>;
type PreviewPart = Preview["parts"][number];

/** What one part of its own class adds to the purity of a creature, in percent. */
const ONE_PART = 100 / BODY_PART_SLOTS.length;

/** "3 to 4", or "4" when it can only be that. */
const span = (from: number, to: number) => (from === to ? `${to}` : `${from} to ${to}`);

/** What one part could be, for somebody who cannot see the pictures. */
export function partWords({ part, parents, other }: PreviewPart): string {
  const own = parents.map(({ name, percent }) => `${name} ${percent}%`);
  const more = other ? [`something else ${other.percent}%`] : [];
  return `${PART_NAMES[part]}: ${[...own, ...more].join(", ")}`;
}

/** What a mutation could bring, in words. Which ones the player has not discovered is never said. */
export function otherWords({ part, other }: PreviewPart): string {
  if (!other) return "";
  const names = other.known.map(({ name }) => name);
  if (other.undiscovered) names.push(names.length > 0 ? "one you have not discovered" : `a ${PART_NAMES[part].toLowerCase()} skill you have not discovered`);
  return `${other.percent}%: ${names.join(", ").replace(/, ([^,]*)$/, " or $1")}`;
}

function Row({ row, gold, plain }: { row: PreviewPart; gold: boolean; plain: boolean }) {
  const { part, other } = row;
  const parents = row.parents.filter(({ from }) => from !== "fed");
  const fed = row.parents.filter(({ from }) => from === "fed");
  return (
    <li>
      <h3>{PART_NAMES[part]}</h3>
      <div className="anc-egg-row" data-gold={gold || undefined} data-plain={plain || undefined} data-fed={fed.length > 0 || undefined} role="img" aria-label={partWords(row)}>
        {parents.map(({ skillId, name, look, percent, from }) => (
          <span key={skillId} className="anc-egg-get" data-from={from}>
            <PartPicture part={part} skillId={skillId} look={look} />
            <b>{percent}%</b>
            <small>{name}</small>
          </span>
        ))}
        {fed.length > 0 && (
          <span className="anc-egg-fed">
            {fed.map(({ skillId, name, look, percent }) => (
              <span key={skillId} title={name}>
                <PartPicture part={part} skillId={skillId} look={look} />
                <b>{percent}%</b>
              </span>
            ))}
          </span>
        )}
        {other && (
          <span className="anc-egg-other" title={otherWords(row)}>
            <span className="anc-egg-other__pictures">
              {other.known.slice(0, other.undiscovered ? 2 : 3).map(({ skillId, look }) => (
                <PartPicture key={skillId} part={part} skillId={skillId} look={look} />
              ))}
              {other.undiscovered && <PartPicture part={part} skillId="?" />}
            </span>
            <b>{other.percent}%</b>
          </span>
        )}
      </div>
    </li>
  );
}

/** Whether this part can be made gold now: there is room, and no second part that could hatch ultra. */
const hasRoom = ({ parts, choices, most, ultras }: Preview["gold"], part: BodyPart): boolean =>
  choices.includes(part) && parts.length < most && !(ultras.includes(part) && parts.some((one) => ultras.includes(one)));

/** The gold parts after a press on this one. A part that is gold stops being it, and nothing happens where there is no room. */
export const goldAfterPress = (gold: Preview["gold"], part: BodyPart): BodyPart[] =>
  gold.parts.includes(part) ? gold.parts.filter((one) => one !== part) : hasRoom(gold, part) ? [...gold.parts, part] : [...gold.parts];

/** Whether the player still has to choose which parts may hatch rare before this egg can be made (breeding-ex.md 1.7). */
export const mustChooseGold = ({ gold }: Pick<Preview, "gold">): boolean => gold.choices.length > 0 && gold.parts.length < gold.most;

/** More parts could hatch rare than an egg may have, so the player chooses. */
function GoldParts({ gold, fixed, onGold }: { gold: Preview["gold"]; fixed?: BodyPart; onGold: (gold: BodyPart[]) => void }) {
  return (
    <section className="anc-egg-gold" aria-label="Gold parts">
      <h3>
        Choose {gold.most === 1 ? "1 gold part" : `${gold.most} gold parts`} <b>{gold.parts.length}/{gold.most}</b>
      </h3>
      <div className="anc-feed__places">
        {BODY_PART_SLOTS.map((part) => {
          const isGold = gold.parts.includes(part);
          return (
            <button key={part} type="button" disabled={part === fixed || (!isGold && !hasRoom(gold, part))} aria-pressed={isGold} onClick={() => onGold(goldAfterPress(gold, part))}>
              {PART_NAMES[part]}
            </button>
          );
        })}
      </div>
      <p>Only gold parts can hatch rare.</p>
    </section>
  );
}

/** `mutation` is the one word the page says for it. */
export function EggPreviewView({ first, second, echo, ultraPart, preview, mutation, onGold = () => {} }: { first: OwnCreature; second?: OwnCreature; echo?: Echo; ultraPart?: BodyPart; preview: Preview; mutation?: string | null; onGold?: (gold: BodyPart[]) => void }) {
  return (
    <>
      {preview.gold.choices.length > 0 && <GoldParts gold={preview.gold} fixed={ultraPart} onGold={onGold} />}
      <div className="anc-egg-who" aria-hidden="true">
        <span>
          <CreatureFace creature={first} /> <b>{shortName(first)}</b>
        </span>
        <span>
          {second ? <CreatureFace creature={second} /> : echo && <EchoFace echo={echo} />} <b>{second ? shortName(second) : "Echo"}</b>
        </span>
      </div>
      <ul className="anc-egg-parts">
        {preview.parts.map((row) => (
          <Row key={row.part} row={row} gold={preview.gold.choices.length > 0 && preview.gold.parts.includes(row.part)} plain={preview.gold.choices.includes(row.part) && !preview.gold.parts.includes(row.part)} />
        ))}
      </ul>
      <p className="anc-egg-mutation">
        <span className="anc-egg-spark" aria-hidden="true" />
        <span>
          Mutation: {mutation && <b>{mutation.toLowerCase()}. </b>}
          <b>{preview.mutationPercent}%</b> chance that at least one part changes
        </span>
      </p>
      {preview.rare.percent > 0 && (
        <p className="anc-egg-mutation">
          <span>
            Rare roll: <b>{preview.rare.percent}%</b>
          </span>
        </p>
      )}
      <ul className="anc-egg-classes">
        {preview.classes.map(({ classId, className, percent, fewestParts, mostParts }) => (
          <li key={classId}>
            {isCreatureClassId(classId) && <ClassEmblemIcon classId={classId} size={28} />}
            <span>
              <b>
                {className} <span>{percent}%</span>
              </b>
              {mostParts > 0 && <small>Purity {span(fewestParts * ONE_PART, mostParts * ONE_PART)}%</small>}
            </span>
          </li>
        ))}
      </ul>
    </>
  );
}

/** What an egg of these two could become. Every chance is the server's, from the same rules that breed the egg. */
export function EggPreview({ pair, first, second, echo, food = NO_FOOD, gold = [], onGold, mutation, onClose }: { pair: PairAsked; first: OwnCreature; second?: OwnCreature; echo?: Echo; food?: Food; gold?: BodyPart[]; onGold?: (gold: BodyPart[]) => void; mutation?: string | null; onClose: () => void }) {
  const fresh = useQuery(api.breeding.preview, eggAsked(pair, food, gold));
  // While new chances come in, the last ones stay, so the page does not jump under a finger.
  const [last, setLast] = useState(fresh);
  if (fresh !== undefined && fresh !== last) setLast(fresh);
  const preview = fresh ?? last;
  return (
    <Over label="What could hatch" className="anc-eggpreview" onClose={onClose}>
      <EggPreviewStyles />
      <h2>What could hatch</h2>
      {preview ? <EggPreviewView first={first} second={second} echo={echo} ultraPart={ultraPartOf(pair)} preview={preview} mutation={mutation} onGold={onGold} /> : preview === null ? <p>The chances of these two cannot be shown.</p> : <Loading />}
    </Over>
  );
}
