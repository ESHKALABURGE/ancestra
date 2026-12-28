import { useMutation, useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { useState, type ReactNode } from "react";
import { api } from "../../../../convex/_generated/api";
import { LONGEST_CREATURE_NAME, type BodyPart } from "../../../../packages/contracts/src/index.ts";
import { LARGEST_TEAM } from "../../../../packages/game-rules/src/battle/battle.ts";
import {
  Badge,
  Button,
  Card,
  ClassBadge,
  CreatureSprite,
  isCreatureClassId,
  lookupSkillVisual,
  PixelIcon,
  SkillCard,
  StatBar,
  type CreatureClassId,
} from "../ui-kit";
import {
  classColorKey,
  resolveCollectionCreatureParts,
  useBattleScreenStyles,
} from "./battleScreenStyles";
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

/** Official canon class lineage lore from content/classes/*.json plus Wanderyn. */
export const CLASS_LORE: Readonly<Record<CreatureClassId, string>> = {
  emberoth:
    "Fire lineage. Descended from the traveler who kept a fire burning so nobody froze. Hits hard and burns its enemies.",
  gravorn:
    "Stone lineage. Descended from the traveler who stacked stones into shelter. Protects friends by drawing attacks to itself.",
  thalune:
    "Water lineage. Descended from the traveler who carried water to others. Keeps its team standing with steady healing.",
  zephyrn:
    "Wind lineage. Descended from the traveler who ran messages between the others. Strikes fast with quick flurries.",
  noctharn:
    "Night lineage. Descended from the traveler who kept watch in the dark. Hides in shadow, poisons, and lands lucky hits.",
  briaroth:
    "Seed lineage. Descended from the traveler who planted seeds. Traps enemies by slowing them or costing them a turn.",
  wanderyn:
    "Adaptable lineage. A wanderer shaped by every road it walks, drawing strength from mixed ancestral traits.",
};

/** Resolves the canon class lore blurb for a creature's class id, or null for unknown/test classes. */
export function lookupClassLore(classId: string): string | null {
  const key = classId.trim().toLowerCase();
  return isCreatureClassId(key) ? CLASS_LORE[key] : null;
}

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
  const cardRootClassId =
    visual?.classId ?? (isCreatureClassId(creatureClassId) ? creatureClassId : undefined);
  const effectText = part.skill
    ? skillPhrase(part.skill.effects)
    : "This skill is missing from the game right now.";
  const extraWords = part.skill ? descriptionPhrase(part.skill) : "";
  const fullCardDescription = extraWords ? `${effectText}. ${extraWords}` : effectText;

  return (
    <div
      className={cx("anc-col-part", visual && `anc-col-part--${visual.classId}`, part.ex && "anc-col-part--ex")}
      data-collection-part={part.part}
    >
      {/* Collectible 16-bit SkillCard with full readable plain-English text (no icons-only metrics outside battle) */}
      <SkillCard
        skillId={part.skill ? part.skillId : undefined}
        name={part.skill ? part.skill.name : "Unknown skill"}
        description={fullCardDescription}
        rootClassId={cardRootClassId}
        partSlot={part.part}
        rare={visual?.rare}
        ex={part.ex}
        interactive={false}
        size="inspector"
        className="anc-col-part__card"
      />
      {/* Accessible full gene line preserving exact body-part label and EX badge semantics */}
      <span className="anc-sr-only">
        {name}: {part.skill ? part.skill.name : "Unknown skill"}{" "}
        {part.ex && <Badge tone="ex">EX</Badge>} {effectText}
        {extraWords ? ` ${extraWords}` : ""}
      </span>
      {!part.ex && (
        <div className="anc-col-part__ex-bar">
          <StatBar
            label="EX progress"
            ariaLabel={`${name} EX progress`}
            value={part.exPoints}
            max={part.exPointsNeeded}
            tone="xp"
          />
        </div>
      )}
    </div>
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

/** One illuminated bestiary card for an owned creature (#111). Every number comes from the server. */
export function CreatureCard({ creature, children }: { creature: CollectionCreature; children?: ReactNode }) {
  useBattleScreenStyles();

  const classId = creature.readable ? creature.classId : "wanderyn";
  const colorKey = classColorKey(classId);
  const spriteParts = resolveCollectionCreatureParts(classId, creature.parts);
  const classLore = creature.readable ? lookupClassLore(creature.classId) : null;

  return (
    <Card title={creatureName(creature)} className={cx("anc-col-card", `anc-col-card--${colorKey}`)}>
      <div className="anc-col-card__hero">
        <div className={cx("anc-col-card__stage", `anc-col-card__stage--${colorKey}`)}>
          <CreatureSprite
            classId={classId}
            parts={spriteParts}
            facing="right"
            scale={2}
            animate="idle"
            showShadow={false}
            label={creatureName(creature)}
            className="anc-col-card__sprite"
          />
          <span className="anc-col-card__pedestal-ring" aria-hidden="true" />
        </div>
        <div className="anc-col-card__meta">
          <div className="anc-col-card__badges">
            <p className="anc-col-card__purity-row">
              <Badge>{ORIGIN_NAMES[creature.origin]}</Badge> {creature.locked && <Badge tone="locked">Locked</Badge>}{" "}
              {creature.readable
                ? `Purity ${percent(creature.purity)} (${creature.matchingParts} of ${creature.parts.length} parts)`
                : "This creature is safe, but its class and stats cannot be shown until its missing skill is back."}
            </p>
            {creature.readable && isCreatureClassId(creature.classId) && (
              <div className="anc-col-card__class-pill">
                <ClassBadge classId={creature.classId} size="sm" showElement />
              </div>
            )}
          </div>

          {creature.readable && (
            <div className="anc-col-purity-meter" aria-hidden="true">
              <div className="anc-col-purity-track">
                <div className="anc-col-purity-track__fill" style={{ width: percent(creature.purity) }} />
              </div>
              <div className="anc-col-purity-pips">
                {PURITY_SLOTS.map((slot) => (
                  <span
                    key={slot}
                    className={cx("anc-col-purity-pip", slot <= creature.matchingParts && "anc-col-purity-pip--lit")}
                  />
                ))}
              </div>
            </div>
          )}

          {classLore && (
            <p className="anc-col-lore" data-class-lore={colorKey}>
              {classLore}
            </p>
          )}

          {creature.locked && <p className="anc-col-card__locked">{creature.locked}</p>}

          {creature.readable && (
            <div className="anc-col-stats-box" data-stat-chips="true">
              <div className="anc-col-stat-chips" aria-hidden="true">
                <div className="anc-col-stat-chip anc-col-stat-chip--hp">
                  <span className="anc-col-stat-chip__label">HP</span>
                  <strong className="anc-col-stat-chip__val">{tidy(creature.stats.health)}</strong>
                  <span className="anc-col-stat-bar anc-col-stat-bar--hp">
                    <span className="anc-col-stat-bar__fill" style={{ width: barPct(creature.stats.health, 160) }} />
                  </span>
                </div>
                <div className="anc-col-stat-chip anc-col-stat-chip--atk">
                  <span className="anc-col-stat-chip__label">ATK</span>
                  <strong className="anc-col-stat-chip__val">{tidy(creature.stats.attack)}</strong>
                  <span className="anc-col-stat-bar anc-col-stat-bar--atk">
                    <span className="anc-col-stat-bar__fill" style={{ width: barPct(creature.stats.attack, 30) }} />
                  </span>
                </div>
                <div className="anc-col-stat-chip anc-col-stat-chip--def">
                  <span className="anc-col-stat-chip__label">DEF</span>
                  <strong className="anc-col-stat-chip__val">{tidy(creature.stats.defense)}</strong>
                  <span className="anc-col-stat-bar anc-col-stat-bar--def">
                    <span className="anc-col-stat-bar__fill" style={{ width: barPct(creature.stats.defense, 30) }} />
                  </span>
                </div>
                <div className="anc-col-stat-chip anc-col-stat-chip--spd">
                  <span className="anc-col-stat-chip__label">SPD</span>
                  <strong className="anc-col-stat-chip__val">{tidy(creature.stats.speed)}</strong>
                  <span className="anc-col-stat-bar anc-col-stat-bar--spd">
                    <span className="anc-col-stat-bar__fill" style={{ width: barPct(creature.stats.speed, 35) }} />
                  </span>
                </div>
                <div className="anc-col-stat-chip anc-col-stat-chip--luck">
                  <span className="anc-col-stat-chip__label">LCK</span>
                  <strong className="anc-col-stat-chip__val">{percent(creature.stats.luck)}</strong>
                  <span className="anc-col-stat-bar anc-col-stat-bar--luck">
                    <span className="anc-col-stat-bar__fill" style={{ width: barPct(creature.stats.luck, 0.4) }} />
                  </span>
                </div>
              </div>
              <p className="anc-sr-only">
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
        </div>
      </div>

      <div className="anc-col-parts" data-collection-skill-cards="true">
        {creature.parts.map((part) => (
          <PartRow key={part.part} part={part} creatureClassId={classId} />
        ))}
      </div>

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
      className="anc-col-name-form"
      onSubmit={(event) => {
        event.preventDefault();
        onName(typed);
      }}
    >
      <label className="anc-col-name-form__label">
        Name{" "}
        <input
          className="anc-col-name-form__input"
          maxLength={LONGEST_CREATURE_NAME}
          value={typed}
          onChange={(event) => setTyped(event.target.value)}
        />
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
 * Illustrated Daylight Shrine Creature Bestiary & Active 3-Slot Party Pedestal (#111).
 * Each press of a team button sends the whole new team to the server, which decides whether it is allowed.
 */
export function CollectionScreen() {
  useBattleScreenStyles();

  const creatures = useQuery(api.creatures.list);
  const chooseTeam = useMutation(api.team.choose);
  const rename = useMutation(api.creatures.rename);
  const { message, sending, send } = useSending();
  if (!creatures) return <Card>Loading…</Card>;
  if (creatures.length === 0) return <Card title="Your creatures">You do not own any creatures yet.</Card>;

  const team = teamIn(creatures);
  const full = team.length >= LARGEST_TEAM;
  const emptySlots = Math.max(0, LARGEST_TEAM - team.length);

  const press = (creature: CollectionCreature) => {
    const creatureIds = teamAfterPress(team.map((member) => member.id), creature.id);
    send(() => chooseTeam({ creatureIds }));
  };

  return (
    <div className="anc-col-shell">
      <p role="status">{message}</p>
      <Card title="Your team" tone="highlight" className="anc-col-pedestal">
        {team.length === 0 && (
          <p className="anc-col-pedestal__empty-msg">
            {creatures.some((creature) => creature.locked === null) ? EMPTY_TEAM : ALL_LOCKED}
          </p>
        )}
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
                  label={creatureName(member)}
                />
                <p className="anc-col-pedestal__name">
                  {member.teamPosition}. {creatureName(member)} <Badge>{ORIGIN_NAMES[member.origin]}</Badge>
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
      </div>
    </div>
  );
}
