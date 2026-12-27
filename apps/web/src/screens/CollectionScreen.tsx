import { useMutation, useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { useState, type ReactNode } from "react";
import { api } from "../../../../convex/_generated/api";
import type { BodyPart } from "../../../../packages/contracts/src/index.ts";
import { LARGEST_TEAM } from "../../../../packages/game-rules/src/battle/battle.ts";
import {
  Badge,
  Button,
  Card,
  ClassBadge,
  CreatureSprite,
  isCreatureClassId,
  lookupSkillVisual,
  PART_SLOT_META,
  PixelIcon,
  StatBar,
} from "../ui-kit";
import {
  classColorKey,
  resolveCollectionCreatureParts,
  useBattleScreenStyles,
} from "./battleScreenStyles";
import { descriptionPhrase, skillPhrase } from "./effectPhrase";
import { useAction } from "./useAction";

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

const PURITY_SLOTS = [1, 2, 3, 4, 5] as const;

const cx = (...parts: Array<string | false | null | undefined>) => parts.filter(Boolean).join(" ");

/** A share from 0 to 1 as a whole percent: 0.8 is "80%". */
const percent = (share: number) => `${Math.round(share * 100)}%`;
/** A stat with at most two decimal places, so 10.35 stays 10.35 and 110 stays 110. */
const tidy = (stat: number) => String(Math.round(stat * 100) / 100);
/** Visual bar fill clamp (purely decorative; exact stats always come from server values). */
const barPct = (value: number, ceiling: number) => `${Math.min(100, Math.max(12, Math.round((value / ceiling) * 100)))}%`;

function PartRow({ part, creatureClassId }: { part: CollectionPart; creatureClassId: string }) {
  const name = PART_NAMES[part.part];
  const visual = lookupSkillVisual(part.skillId);
  const slotIcon = PART_SLOT_META[part.part].icon;
  const isCrossClass = Boolean(visual && visual.classId !== creatureClassId.trim().toLowerCase());

  return (
    <div className={cx("anc-col-part", visual && `anc-col-part--${visual.classId}`, part.ex && "anc-col-part--ex")}>
      <p className="anc-col-part__text">
        <PixelIcon name={slotIcon} scale={1} className="anc-col-part__icon" />
        <strong>{name}:</strong> {part.skill ? part.skill.name : "Unknown skill"}{" "}
        {isCrossClass && visual && <ClassBadge classId={visual.classId} size="sm" />}{" "}
        {part.ex && <Badge tone="ex">EX</Badge>}
        <br />
        {part.skill ? skillPhrase(part.skill.effects) : "This skill is missing from the game right now."}
        {part.skill && descriptionPhrase(part.skill) && <br />}
        {part.skill && descriptionPhrase(part.skill)}
      </p>
      {!part.ex && (
        <StatBar label="EX progress" ariaLabel={`${name} EX progress`} value={part.exPoints} max={part.exPointsNeeded} tone="xp" />
      )}
    </div>
  );
}

/** What a creature is called on this page: its class, or "Creature" while its class cannot be worked out. */
const nameOf = (creature: CollectionCreature) => (creature.readable ? creature.className : "Creature");

/** The creatures in the team, first place first. The server says which they are and where each one sits. */
export const teamIn = (creatures: Collection) =>
  creatures
    .filter((creature) => creature.teamPosition !== null)
    .sort((a, b) => (a.teamPosition ?? 0) - (b.teamPosition ?? 0));

/** The team to ask the server for when a creature's button is pressed: without it if it was in, with it last if not. */
export const teamAfterPress = (team: CollectionCreature["id"][], pressed: CollectionCreature["id"]) =>
  team.includes(pressed) ? team.filter((id) => id !== pressed) : [...team, pressed];

export const TEAM_FULL = "Your team is full. Take a creature out to add this one.";

/** One illuminated bestiary card for an owned creature (#111). Every number comes from the server. */
export function CreatureCard({ creature, children }: { creature: CollectionCreature; children?: ReactNode }) {
  useBattleScreenStyles();

  const classId = creature.readable ? creature.classId : "wanderyn";
  const colorKey = classColorKey(classId);
  const spriteParts = resolveCollectionCreatureParts(classId, creature.parts);

  return (
    <Card title={nameOf(creature)} className={cx("anc-col-card", `anc-col-card--${colorKey}`)}>
      <div className="anc-col-card__hero">
        <div className={cx("anc-col-card__stage", `anc-col-card__stage--${colorKey}`)}>
          <CreatureSprite
            classId={classId}
            parts={spriteParts}
            facing="right"
            scale={2}
            animate="idle"
            showShadow={false}
            label={nameOf(creature)}
            className="anc-col-card__sprite"
          />
        </div>
        <div className="anc-col-card__meta">
          {creature.readable && isCreatureClassId(creature.classId) && (
            <div>
              <ClassBadge classId={creature.classId} size="sm" showElement />
            </div>
          )}
          <p className="anc-col-card__purity-row">
            <Badge>{ORIGIN_NAMES[creature.origin]}</Badge>{" "}
            {creature.readable
              ? `Purity ${percent(creature.purity)} (${creature.matchingParts} of ${creature.parts.length} parts)`
              : "This creature is safe, but its class and stats cannot be shown until its missing skill is back."}
          </p>
          {creature.readable && (
            <div className="anc-col-purity-pips" aria-hidden="true">
              {PURITY_SLOTS.map((slot) => (
                <span
                  key={slot}
                  className={cx("anc-col-purity-pip", slot <= creature.matchingParts && "anc-col-purity-pip--lit")}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      {creature.readable && (
        <div className="anc-col-stats-box">
          <div className="anc-col-stat-bars" aria-hidden="true">
            <div className="anc-col-stat-bar anc-col-stat-bar--hp">
              <div className="anc-col-stat-bar__fill" style={{ width: barPct(creature.stats.health, 160) }} />
            </div>
            <div className="anc-col-stat-bar anc-col-stat-bar--atk">
              <div className="anc-col-stat-bar__fill" style={{ width: barPct(creature.stats.attack, 30) }} />
            </div>
            <div className="anc-col-stat-bar anc-col-stat-bar--def">
              <div className="anc-col-stat-bar__fill" style={{ width: barPct(creature.stats.defense, 30) }} />
            </div>
            <div className="anc-col-stat-bar anc-col-stat-bar--spd">
              <div className="anc-col-stat-bar__fill" style={{ width: barPct(creature.stats.speed, 35) }} />
            </div>
            <div className="anc-col-stat-bar anc-col-stat-bar--luck">
              <div className="anc-col-stat-bar__fill" style={{ width: barPct(creature.stats.luck, 0.4) }} />
            </div>
          </div>
          <p className="anc-col-stats-text">
            Health {tidy(creature.stats.health)}, Attack {tidy(creature.stats.attack)}, Defense {tidy(creature.stats.defense)},
            Speed {tidy(creature.stats.speed)}, Luck {percent(creature.stats.luck)}
          </p>
        </div>
      )}

      {creature.readable && creature.teamHealingShare > 0 && (
        <p className="anc-col-healer">
          <PixelIcon name="thalune" scale={1} />
          <span>Heals its team for {percent(creature.teamHealingShare)} of the damage it deals.</span>
        </p>
      )}

      <div className="anc-col-parts">
        {creature.parts.map((part) => (
          <PartRow key={part.part} part={part} creatureClassId={classId} />
        ))}
      </div>

      {children}
    </Card>
  );
}

/**
 * Illustrated Daylight Shrine Creature Bestiary & Active 3-Slot Party Pedestal (#111).
 * Each press of a team button sends the whole new team to the server, which decides whether it is allowed.
 */
export function CollectionScreen() {
  useBattleScreenStyles();

  const creatures = useQuery(api.creatures.list);
  const chooseTeam = useMutation(api.team.choose);
  const { message, run } = useAction();
  const [sending, setSending] = useState(false);
  if (!creatures) return <Card>Loading…</Card>;
  if (creatures.length === 0) return <Card title="Your creatures">You do not own any creatures yet.</Card>;

  const team = teamIn(creatures);
  const full = team.length >= LARGEST_TEAM;
  const emptySlots = Math.max(0, LARGEST_TEAM - team.length);

  const press = (creature: CollectionCreature) => {
    const creatureIds = teamAfterPress(team.map((member) => member.id), creature.id);
    setSending(true);
    void run(async () => {
      try {
        await chooseTeam({ creatureIds });
      } finally {
        setSending(false);
      }
    });
  };

  return (
    <div className="anc-col-shell">
      <p role="status">{message}</p>
      <Card title="Your team" tone="highlight" className="anc-col-pedestal">
        {team.length === 0 && <p className="anc-col-pedestal__empty-msg">You have not chosen a team yet.</p>}
        <div className="anc-col-pedestal__slots">
          {team.map((member) => {
            const memberClassId = member.readable ? member.classId : "wanderyn";
            const memberParts = resolveCollectionCreatureParts(memberClassId, member.parts);
            return (
              <div key={member.id} className="anc-col-pedestal__slot">
                <CreatureSprite
                  classId={memberClassId}
                  parts={memberParts}
                  facing="right"
                  scale={1}
                  animate="idle"
                  showShadow={false}
                  label={nameOf(member)}
                />
                <p className="anc-col-pedestal__name">
                  {member.teamPosition}. {nameOf(member)} <Badge>{ORIGIN_NAMES[member.origin]}</Badge>
                </p>
              </div>
            );
          })}
          {Array.from({ length: emptySlots }, (_, index) => (
            <div key={`empty-slot-${index}`} className="anc-col-pedestal__slot anc-col-pedestal__slot--empty" aria-hidden="true">
              <span className="anc-col-pedestal__rune" />
            </div>
          ))}
        </div>
      </Card>
      <div className="anc-col-grid">
        {creatures.map((creature) => {
          const inTeam = creature.teamPosition !== null;
          return (
            <CreatureCard key={creature.id} creature={creature}>
              <p className="anc-col-card__footer">
                {inTeam && <Badge tone="info">In your team, place {creature.teamPosition}</Badge>}{" "}
                <Button
                  variant={inTeam ? "secondary" : "primary"}
                  size="small"
                  disabled={sending || (!inTeam && full)}
                  onClick={() => press(creature)}
                >
                  {inTeam ? "Take out of team" : "Add to team"}
                </Button>{" "}
                {!inTeam && full && TEAM_FULL}
              </p>
            </CreatureCard>
          );
        })}
      </div>
    </div>
  );
}
