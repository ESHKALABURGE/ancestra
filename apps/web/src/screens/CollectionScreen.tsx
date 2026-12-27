import { useMutation, useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { useState, type ReactNode } from "react";
import { api } from "../../../../convex/_generated/api";
import { LONGEST_CREATURE_NAME, type BodyPart } from "../../../../packages/contracts/src/index.ts";
import { LARGEST_TEAM } from "../../../../packages/game-rules/src/battle/battle.ts";
import { Badge, Button, Card, StatBar } from "../ui-kit";
import { creatureName } from "./creatureName";
import { descriptionPhrase, skillPhrase } from "./effectPhrase";
import { useSending } from "./useSending";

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
        {part.skill && descriptionPhrase(part.skill) && <br />}
        {part.skill && descriptionPhrase(part.skill)}
      </p>
      {!part.ex && (
        <StatBar label="EX progress" ariaLabel={`${name} EX progress`} value={part.exPoints} max={part.exPointsNeeded} tone="xp" />
      )}
    </>
  );
}

/** The creatures in the team, first place first. The server says which they are and where each one sits. */
export const teamIn = (creatures: Collection) =>
  creatures
    .filter((creature) => creature.teamPosition !== null)
    .sort((a, b) => (a.teamPosition ?? 0) - (b.teamPosition ?? 0));

/** The team to ask the server for when a creature's button is pressed: without it if it was in, with it last if not. */
export const teamAfterPress = (team: CollectionCreature["id"][], pressed: CollectionCreature["id"]) =>
  team.includes(pressed) ? team.filter((id) => id !== pressed) : [...team, pressed];

export const EMPTY_TEAM = "Your team is empty. Choose a creature below that can fight before you walk on.";
export const ALL_LOCKED = "Your team is empty, and every creature you own is locked.";
export const TEAM_FULL = "Your team is full. Take a creature out to add this one.";

/** One creature the player owns. Every number on it comes from the server. `children` go at the bottom of the card. */
export function CreatureCard({ creature, children }: { creature: CollectionCreature; children?: ReactNode }) {
  return (
    <Card title={creatureName(creature)}>
      <p>
        <Badge>{ORIGIN_NAMES[creature.origin]}</Badge> {creature.locked && <Badge tone="locked">Locked</Badge>}{" "}
        {creature.readable
          ? `Purity ${percent(creature.purity)} (${creature.matchingParts} of ${creature.parts.length} parts)`
          : "This creature is safe, but its class and stats cannot be shown until its missing skill is back."}
      </p>
      {creature.locked && <p>{creature.locked}</p>}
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
      {children}
    </Card>
  );
}

/**
 * Where the player names a creature. `onName` sends what was typed to the server, which decides whether it is
 * allowed. An empty name takes the name away.
 */
function NameForm({ creature, sending, onName }: { creature: CollectionCreature; sending: boolean; onName: (name: string) => void }) {
  const [typed, setTyped] = useState(creature.name ?? "");
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        onName(typed);
      }}
    >
      <label>
        Name <input maxLength={LONGEST_CREATURE_NAME} value={typed} onChange={(event) => setTyped(event.target.value)} />
      </label>{" "}
      <Button type="submit" size="small" disabled={sending} aria-label={`Save name of ${creatureName(creature)}`}>
        Save name
      </Button>{" "}
      {creature.name && (
        <Button size="small" disabled={sending} aria-label={`Clear name of ${creatureName(creature)}`} onClick={() => onName("")}>
          Clear name
        </Button>
      )}
    </form>
  );
}

/**
 * A plain list of the player's creatures, with their team at the top. Each press of a button sends the whole
 * new team to the server, which decides whether it is allowed. The real collection and team screen is Jasper's
 * to style (#111).
 */
export function CollectionScreen() {
  const creatures = useQuery(api.creatures.list);
  const chooseTeam = useMutation(api.team.choose);
  const rename = useMutation(api.creatures.rename);
  const { message, sending, send } = useSending();
  if (!creatures) return <Card>Loading…</Card>;
  if (creatures.length === 0) return <Card title="Your creatures">You do not own any creatures yet.</Card>;

  const team = teamIn(creatures);
  const full = team.length >= LARGEST_TEAM;
  const press = (creature: CollectionCreature) => {
    const creatureIds = teamAfterPress(team.map((member) => member.id), creature.id);
    send(() => chooseTeam({ creatureIds }));
  };
  return (
    <>
      <p role="status">{message}</p>
      <Card title="Your team">
        {team.length === 0 && <p>{creatures.some((creature) => creature.locked === null) ? EMPTY_TEAM : ALL_LOCKED}</p>}
        {team.map((member) => (
          <p key={member.id}>
            {member.teamPosition}. {creatureName(member)} <Badge>{ORIGIN_NAMES[member.origin]}</Badge>
          </p>
        ))}
      </Card>
      {creatures.map((creature) => {
        const inTeam = creature.teamPosition !== null;
        return (
          <CreatureCard key={creature.id} creature={creature}>
            <p>
              {inTeam && <Badge>In your team, place {creature.teamPosition}</Badge>}{" "}
              <Button
                variant={inTeam ? "secondary" : "primary"}
                size="small"
                disabled={sending || (!inTeam && (full || creature.locked !== null))}
                onClick={() => press(creature)}
              >
                {inTeam ? "Take out of team" : "Add to team"}
              </Button>{" "}
              {!inTeam && full && TEAM_FULL}
            </p>
            {/* Starts again from the saved name whenever that changes. */}
            <NameForm
              key={creature.name}
              creature={creature}
              sending={sending}
              onName={(name) => send(() => rename({ creatureId: creature.id, name }))}
            />
          </CreatureCard>
        );
      })}
    </>
  );
}
