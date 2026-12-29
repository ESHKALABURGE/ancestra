import { useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { api } from "../../../../convex/_generated/api";
import { ClassEmblemIcon, isCreatureClassId, Loading } from "../ui-kit";
import { PART_NAMES } from "./CreatureDetails";
import { CreatureFace, shortName, type OwnCreature } from "./CreatureLook";
import { EggPreviewStyles } from "./eggPreviewStyles";
import { NO_FOOD, type Food } from "./FeedEgg";
import { Over } from "./Over";
import { PartPicture } from "./PartPicture";

export type Preview = NonNullable<FunctionReturnType<typeof api.breeding.preview>>;
type PreviewPart = Preview["parts"][number];

/** "3 to 5", or "4" when it can only be that. */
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

function Row({ row }: { row: PreviewPart }) {
  const { part, other } = row;
  const parents = row.parents.filter(({ from }) => from !== "fed");
  const fed = row.parents.filter(({ from }) => from === "fed");
  return (
    <li>
      <h3>{PART_NAMES[part]}</h3>
      <div className="anc-egg-row" data-fed={fed.length > 0 || undefined} role="img" aria-label={partWords(row)}>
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

/** `mutation` is the one word the page says for it. */
export function EggPreviewView({ first, second, preview, mutation }: { first: OwnCreature; second: OwnCreature; preview: Preview; mutation?: string | null }) {
  return (
    <>
      <div className="anc-egg-who" aria-hidden="true">
        <span>
          <CreatureFace creature={first} /> <b>{shortName(first)}</b>
        </span>
        <span>
          <CreatureFace creature={second} /> <b>{shortName(second)}</b>
        </span>
      </div>
      <ul className="anc-egg-parts">
        {preview.parts.map((row) => (
          <Row key={row.part} row={row} />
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
              {mostParts > 0 && <small>Purity {span(fewestParts * 20, mostParts * 20)}%</small>}
            </span>
          </li>
        ))}
      </ul>
    </>
  );
}

/** What an egg of these two could become. Every chance is the server's, from the same rules that breed the egg. */
export function EggPreview({ first, second, food = NO_FOOD, mutation, onClose }: { first: OwnCreature; second: OwnCreature; food?: Food; mutation?: string | null; onClose: () => void }) {
  const preview = useQuery(api.breeding.preview, { firstId: first.id, secondId: second.id, ...(food.fed.length > 0 && food) });
  return (
    <Over label="What could hatch" className="anc-eggpreview" onClose={onClose}>
      <EggPreviewStyles />
      <h2>What could hatch</h2>
      {preview ? <EggPreviewView first={first} second={second} preview={preview} mutation={mutation} /> : preview === null ? <p>The chances of these two cannot be shown.</p> : <Loading />}
    </Over>
  );
}
