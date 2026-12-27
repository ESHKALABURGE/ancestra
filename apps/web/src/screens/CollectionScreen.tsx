import { useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { api } from "../../../../convex/_generated/api";
import type { BodyPart } from "../../../../packages/contracts/src/index.ts";
import { Badge, Card, StatBar } from "../ui-kit";
import { skillPhrase } from "./effectPhrase";

type Collection = NonNullable<FunctionReturnType<typeof api.creatures.list>>;
type CollectionCreature = Collection[number];
type CollectionPart = CollectionCreature["parts"][number];

export const PART_NAMES: Record<BodyPart, string> = {
  crown: "Crown",
  eyes: "Eyes",
  arms: "Arms",
  mantle: "Mantle",
  tail: "Tail",
};

export const ORIGIN_NAMES: Record<CollectionCreature["origin"], string> = {
  starter: "Starter",
  captured: "Captured",
  bred: "Bred",
};

/** A share from 0 to 1 as a whole percent: 0.8 is "80%". */
const percent = (share: number) => `${Math.round(share * 100)}%`;
/** A stat with at most two decimal places, so 10.35 stays 10.35 and 110 stays 110. */
const tidy = (stat: number) => String(Math.round(stat * 100) / 100);

function PartRow({ part }: { part: CollectionPart }) {
  const name = PART_NAMES[part.part];
  return (
    <>
      <p>
        <strong>{name}:</strong> {part.skill ? part.skill.name : "Unknown skill"}{" "}
        {part.ex && <Badge tone="ex">EX</Badge>}
        <br />
        {part.skill ? skillPhrase(part.skill.effects) : "This skill is missing from the game right now."}
      </p>
      {!part.ex && (
        <StatBar label="EX progress" ariaLabel={`${name} EX progress`} value={part.exPoints} max={part.exPointsNeeded} tone="xp" />
      )}
    </>
  );
}

/** One creature the player owns. Every number on it comes from the server. */
export function CreatureCard({ creature }: { creature: CollectionCreature }) {
  return (
    <Card title={creature.readable ? creature.className : "Creature"}>
      <p>
        <Badge>{ORIGIN_NAMES[creature.origin]}</Badge>{" "}
        {creature.readable
          ? `Purity ${percent(creature.purity)} (${creature.matchingParts} of ${creature.parts.length} parts)`
          : "This creature is safe, but its class and stats cannot be shown until its missing skill is back."}
      </p>
      {creature.readable && (
        <p>
          Health {tidy(creature.stats.health)}, Attack {tidy(creature.stats.attack)}, Defense {tidy(creature.stats.defense)},
          Speed {tidy(creature.stats.speed)}, Luck {percent(creature.stats.luck)}
        </p>
      )}
      {creature.readable && creature.teamHealingShare > 0 && (
        <p>Heals its team for {percent(creature.teamHealingShare)} of the damage it deals.</p>
      )}
      {creature.parts.map((part) => (
        <PartRow key={part.part} part={part} />
      ))}
    </Card>
  );
}

/** A plain list of the player's creatures. The real collection and team screen is Jasper's to style (#111). */
export function CollectionScreen() {
  const creatures = useQuery(api.creatures.list);
  if (!creatures) return <Card>Loading…</Card>;
  if (creatures.length === 0) return <Card title="Your creatures">You do not own any creatures yet.</Card>;
  return (
    <>
      {creatures.map((creature) => (
        <CreatureCard key={creature.id} creature={creature} />
      ))}
    </>
  );
}
