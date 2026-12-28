import { useState } from "react";
import { LONGEST_CREATURE_NAME, type BodyPart } from "../../../../packages/contracts/src/index.ts";
import { Button, picture } from "../ui-kit";
import { ClassLine, CreatureStats, shortName, type OwnCreature } from "./CreatureLook";
import { tidy } from "./battleWords";
import { lookupClassStory } from "./classLore";
import { creatureName } from "./creatureName";
import { Over } from "./Over";
import { cardOf } from "./skillCardOf";
import { TreeIcon } from "./TreeButton";

export const PART_NAMES: Record<BodyPart, string> = { crown: "Crown", eyes: "Eyes", arms: "Arms", mantle: "Mantle", tail: "Tail" };
export const ORIGIN_NAMES: Record<OwnCreature["origin"], string> = { starter: "Starter", captured: "Captured", bred: "Bred" };
export const UNREADABLE = "This creature is safe, but its class and stats cannot be shown until its missing skill is back.";
export const TEAM_FULL = "Your team is full. Take a creature out to add this one.";

export const NameField = ({ typed, onTyped }: { typed: string; onTyped: (typed: string) => void }) => (
  <label>
    <span>Name</span>
    <input maxLength={LONGEST_CREATURE_NAME} value={typed} onChange={(event) => onTyped(event.target.value)} />
  </label>
);

/** Where the player names a creature. The server decides whether a name is allowed, and an empty one takes the name away. */
export function NameForm({ creature, sending, onName }: { creature: OwnCreature; sending: boolean; onName: (name: string) => void }) {
  const [typed, setTyped] = useState(creature.name ?? "");
  return (
    <form
      className="anc-nameform"
      onSubmit={(event) => {
        event.preventDefault();
        onName(typed);
      }}
    >
      <NameField typed={typed} onTyped={setTyped} />
      <Button type="submit" disabled={sending || typed.trim() === (creature.name ?? "")} aria-label={`Save name of ${creatureName(creature)}`}>
        Save
      </Button>
      {creature.name && (
        <Button disabled={sending} aria-label={`Clear name of ${creatureName(creature)}`} onClick={() => onName("")}>
          Clear
        </Button>
      )}
    </form>
  );
}

/** The pictures of a creature's five skills. A press opens one. */
export const FiveSkills = ({ creature, onCard }: { creature: OwnCreature; onCard: (skillId: string) => void }) => (
  <span className="anc-coll__five">
    {creature.parts.map((part) => {
      const card = cardOf(creature, part);
      return (
        <button key={part.part} type="button" aria-label={`Open ${card.name}`} onClick={() => onCard(part.skillId)}>
          {card.art ? <img src={picture(card.art)} alt="" /> : "?"}
        </button>
      );
    })}
  </span>
);

/** Why the damage on its cards is not what the same skill does on another creature. Nothing when it is the same. */
function OwnNumbers({ creature }: { creature: OwnCreature }) {
  if (!creature.readable || !creature.ownNumbers?.example) return null;
  const { attackBonus, example } = creature.ownNumbers;
  return (
    <p>
      {attackBonus > 0 && `${creature.className} parts ${creature.matchingParts} of ${creature.parts.length}: +${tidy(attackBonus)}% attack. `}
      With {tidy(creature.stats.attack)} attack, {example.from} on a skill becomes {example.to}.
    </p>
  );
}

export interface CreatureDetailsProps {
  creature: OwnCreature;
  /** Whether its stats are shown too: not on the Team page, where they are right behind this. */
  stats?: boolean;
  /** True when the team has no room for another one. */
  full: boolean;
  sending: boolean;
  /** What the server said when it refused, in its own words. */
  message: string | null;
  onTeam: () => void;
  onName: (name: string) => void;
  /** Opens its family tree. */
  onFamily: () => void;
  /** Opens one of its five skills. Without it they are not shown: they stand right behind this. */
  onCard?: (skillId: string) => void;
  onClose: () => void;
}

/** Everything about one creature that its picture, stats and cards do not say, and what the player can do with it. */
export function CreatureDetails({ creature, stats, full, sending, message, onTeam, onName, onFamily, onCard, onClose }: CreatureDetailsProps) {
  const inTeam = creature.teamPosition !== null;
  const story = creature.readable ? lookupClassStory(creature.classId) : null;
  return (
    <Over label={creatureName(creature)} className="anc-details" onClose={onClose}>
      <h2>{shortName(creature)}</h2>
      <p className="anc-details__facts">
        <ClassLine creature={creature} />
        <span className="anc-quiet">{ORIGIN_NAMES[creature.origin]}</span>
      </p>
      {stats && <CreatureStats creature={creature} />}
      {onCard && <FiveSkills creature={creature} onCard={onCard} />}
      {!creature.readable && <p>{UNREADABLE}</p>}
      {creature.locked && <p className="anc-details__locked">{creature.locked}</p>}
      {!inTeam && full && <p>{TEAM_FULL}</p>}
      <Button variant={inTeam ? "secondary" : "primary"} disabled={sending || (!inTeam && (full || creature.locked !== null))} onClick={onTeam}>
        {inTeam ? "Take out of team" : "Add to team"}
      </Button>
      <p role="status">{message}</p>
      {/* Starts again from the saved name whenever that changes. */}
      <NameForm key={creature.name} creature={creature} sending={sending} onName={onName} />
      <Button className="anc-details__tree" onClick={onFamily}>
        <TreeIcon /> Family tree
      </Button>
      <OwnNumbers creature={creature} />
      {creature.readable && creature.teamHealingShare > 0 && (
        <p>Heals its team for {Math.round(creature.teamHealingShare * 100)}% of the damage it deals.</p>
      )}
      {story && <p className="anc-quiet">{story}</p>}
    </Over>
  );
}
