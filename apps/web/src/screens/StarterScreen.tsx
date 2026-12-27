import { useState, type CSSProperties } from "react";
import {
  Badge,
  Button,
  ClassBadge,
  CreatureSprite,
  DEFAULT_CLASS_PARTS,
  getClassMeta,
  isCreatureClassId,
  isRootClassId,
  PageFrame,
  PART_SLOT_META,
  PixelIcon,
  SKILL_VISUAL_LOOKUP,
  SkillCard,
  type CreatureClassId,
  type CreaturePartSlot,
  type CreatureSpritePart,
} from "../ui-kit";
import type { Starter } from "./CreatePlayerScreen";
import { OnboardingStyles } from "./onboardingStyles";
import { StarterScreenStyles } from "./starterScreenStyles";

const PART_NAMES: Record<Starter["skills"][number]["part"], string> = {
  crown: "Crown",
  eyes: "Eyes",
  arms: "Arms",
  mantle: "Mantle",
  tail: "Tail",
};

const ALL_SKILL_VISUALS = Object.values(SKILL_VISUAL_LOOKUP);

/** Official canon lineage lore for the First Six (content/classes/*.json) and Wanderyn (docs/design/creatures.md). */
export const CLASS_LINEAGE_LORE: Readonly<Record<CreatureClassId, string>> = {
  emberoth:
    "Fire. Descended from the traveler who kept a fire burning so nobody froze. It hits hard and burns its enemies.",
  gravorn:
    "Stone. Descended from the traveler who stacked stones into shelter. It protects its friends by drawing attacks to itself.",
  thalune:
    "Water. Descended from the traveler who carried water to others. It heals its team.",
  zephyrn:
    "Wind. Descended from the traveler who ran messages between the others. It is very fast, with many quick hits.",
  noctharn:
    "Night. Descended from the traveler who kept watch in the dark. It hides, poisons and lands lucky hits.",
  briaroth:
    "Seed. Descended from the traveler who planted seeds. It traps enemies: it slows them or costs them a turn.",
  wanderyn:
    "Mixed. Descended from the seventh traveler who walked beside the First Six and helped them all. It can do a little of everything and masters none of it.",
};

/**
 * Fallback plain-English descriptions for all 60 launch tier-1 starter skills directly from content/classes/*.json.
 * Server-provided descriptions always take priority; this guarantees rich readable text if a payload omits description.
 */
export const STARTER_SKILL_DESCRIPTIONS: Readonly<Record<string, string>> = {
  "seed-cap":
    "Scatters sticky seeds that slow one enemy, while this creature heals each turn. It heals much more if that enemy was already slowed.",
  "sprout-leaves":
    "Sleepy leaves make one enemy miss its next turn, while this creature heals each turn.",
  "seed-eyes":
    "Soaks up the sun. This creature heals each turn and deals more damage for a short time.",
  "sprout-gaze": "A kind look makes new leaves grow over one friend, who heals.",
  "seed-slingers": "Slings seeds at every enemy for quick hits.",
  "sprout-fists":
    "A fresh, leafy punch hits one enemy, and new growth pushes out the harmful effects on this creature.",
  "seed-husk":
    "Curls up inside a husk and comes out fresh. This creature heals, and its harmful effects are gone.",
  "sprout-cloak":
    "Covers one friend in young leaves that shield it and let it deal more damage.",
  "seed-rattle":
    "Shakes a rattle of seeds that puzzles one enemy, which is slower and takes more damage.",
  "sprout-tail":
    "Sprouts wrap around the feet of one enemy, which misses its next turn, while this creature springs away faster.",
  "spark-tuft":
    "A spark lands on one enemy, which takes much more damage for a few turns.",
  "ember-circlet":
    "A ring of embers settles over every enemy, and they take more damage for a short time.",
  "spark-glance":
    "A sharp look throws a spark at one enemy, and this creature deals more damage for a short time.",
  "ember-gaze":
    "A glowing look warms one friend, who heals each turn and deals more damage for a short time.",
  "fiery-fists":
    "One strong, burning punch on one enemy. It hits much harder if that enemy is burning.",
  "ember-claws": "Hot claws hit one enemy and leave it burning.",
  "smoke-cloak":
    "Hits one enemy, then vanishes in smoke, so enemies cannot choose this creature for a turn.",
  "ash-coat":
    "Hits one enemy, and falling ash settles into a shield on this creature. The shield is much bigger if that enemy is burning.",
  "spark-trail":
    "Races off in a shower of sparks. This creature is much faster for a few turns.",
  "ember-lash": "A lash of the tail sets one enemy burning fiercely.",
  "pebble-ring":
    "A ring of pebbles circles its head. This creature heals, and enemies must choose it when they attack one target.",
  "slate-visor":
    "Lowers a stone visor that shields this creature and spots a weak point, so one enemy takes more damage.",
  "pebble-gaze": "Rests like a stone in the sun, and this creature heals each turn.",
  "slate-stare":
    "A cold stare finds the cracks in every enemy, which take more damage, while this creature heals each turn.",
  "pebble-knuckles":
    "Punches one enemy and stands in the way, so enemies must choose this creature when they attack one target.",
  "slate-blades":
    "Quick cuts from thin stone blades hit one enemy, and the blades fold into a shield. The cuts are much deeper if this creature is already shielded.",
  "pebble-coat": "A coat of small stones shields this creature.",
  "slate-plates": "Slides stone plates in front of one friend, who is shielded.",
  "pebble-rattle":
    "Rattles its tail to tease its enemies, who must choose it when they attack one target, and it is faster for a few turns.",
  "slate-tail":
    "Drops a slab of stone in front of one friend, who is shielded and cannot be chosen for a turn.",
  "dusk-ears":
    "Listens from the dark for a weak spot. One enemy takes more damage, and enemies cannot choose this creature for a turn.",
  "shadow-horns":
    "Shadows pull at one enemy, which is slower, and feed this creature, which deals more damage.",
  "dusk-gaze":
    "Rests in the last light of the day. This creature heals and deals more damage for a short time.",
  "shadow-stare": "A long stare poisons one enemy, while this creature heals each turn.",
  "dusk-claws":
    "Quick claws strike one enemy, while this creature heals each turn. They strike much harder from hiding.",
  "shadow-needles":
    "Throws needles of shadow at one enemy, then hides, so enemies cannot choose this creature for a turn.",
  "dusk-cloak":
    "Flicks poison at one enemy from under its cloak, then hides, so enemies cannot choose this creature for a turn.",
  "shadow-shroud":
    "Melts into shadow. The harmful effects slip off this creature, and it deals more damage for a short time.",
  "dusk-tail":
    "Stings one enemy with poison and darts away, so this creature is faster for a few turns.",
  "shadow-trail":
    "Leaves a trail of shadow that confuses every enemy. They take more damage, and this creature is faster.",
  "dew-drops":
    "Cold drops find the gaps in one enemy, which takes more damage, and wash the harmful effects off this creature.",
  "stream-fins":
    "A stream of clean water washes away the harmful effects on one friend, who then heals each turn.",
  "dew-eyes":
    "Bright drops of dew fall on one friend, who heals and loses its harmful effects.",
  "stream-gaze": "A calm look settles on one friend, who heals each turn.",
  "dew-ribbons": "Ribbons of water snap at one enemy, and this creature heals.",
  "stream-darts":
    "Throws quick streams of water darts at every enemy, and this creature heals.",
  "dew-veil": "A cool veil shields one friend and heals it.",
  "stream-cloak":
    "Running water washes away the harmful effects on this creature, which then heals each turn.",
  "dew-trail":
    "Slips away along a trail of dew. The harmful effects on this creature are gone, and it is faster for a few turns.",
  "stream-tail":
    "A strong current drags at one enemy, which is much slower for a few turns.",
  "breath-plume":
    "Steals the wind from one enemy. That enemy is slower and this creature is faster for a few turns.",
  "breeze-feathers":
    "Feathers read the wind and find an opening. One enemy takes more damage, and this creature deals more.",
  "breath-gaze":
    "Quick puffs of air hit one enemy, and this creature deals more damage for a short time.",
  "breeze-eyes":
    "Drifts away on the breeze. This creature is faster, and enemies cannot choose it for a turn.",
  "breath-fins":
    "Thin fins slice one enemy with quick hits. They cut much deeper if this creature is already faster than normal.",
  "breeze-blades":
    "Light blades cut one enemy with quick hits, and this creature is faster for a few turns.",
  "breath-wisps":
    "Fades into wisps of cloud. This creature is shielded, and enemies cannot choose it for a turn.",
  "breeze-scarf":
    "Wraps one friend in a soft scarf of wind that shields it and makes it faster.",
  "breath-ribbon":
    "A ribbon of fresh air follows one friend, who is faster and heals each turn.",
  "breeze-streamer":
    "Tangles one enemy in a long streamer that slows it, then slips away, so enemies cannot choose this creature for a turn.",
};

export interface ResolvedStarterSkillCard {
  part: CreaturePartSlot;
  name: string;
  description: string;
  skillId?: string;
  rootClassId: CreatureClassId;
  rare: boolean;
}

/** Normalises the server's starter class name to a visual class id for CreatureSprite and ClassBadge. */
export function resolveStarterClassId(className: string): string {
  const key = className.trim().toLowerCase();
  return isRootClassId(key) ? key : key || "wanderyn";
}

/** Returns the official canon lineage lore for a starter class id (gracefully falling back to Wanderyn). */
export function resolveStarterLore(classId: string): string {
  const key = classId.trim().toLowerCase();
  return isCreatureClassId(key) ? CLASS_LINEAGE_LORE[key] : CLASS_LINEAGE_LORE.wanderyn;
}

/** Resolves a readable plain-English description for a starter skill, prioritizing server text first. */
export function resolveStarterSkillDescription(
  skill: Starter["skills"][number],
  resolvedSkillId?: string,
): string {
  const serverText = skill.description?.trim();
  if (serverText) return serverText;
  if (resolvedSkillId && STARTER_SKILL_DESCRIPTIONS[resolvedSkillId]) {
    return STARTER_SKILL_DESCRIPTIONS[resolvedSkillId];
  }
  const slotMeta = PART_SLOT_META[skill.part];
  return `${slotMeta.label} skill. ${slotMeta.roleHint}.`;
}

/** Resolves the starter's five rolled skills to their exact layered pixel-art parts (with class defaults as fallback). */
export function resolveStarterParts(starter: Starter): CreatureSpritePart[] {
  const classId = resolveStarterClassId(starter.className);
  const fallbackBySlot = new Map<CreaturePartSlot, CreatureSpritePart>(
    isRootClassId(classId) ? DEFAULT_CLASS_PARTS[classId].map((part) => [part.part, part]) : [],
  );

  const resolved: CreatureSpritePart[] = [];
  for (const skill of starter.skills) {
    const normalizedName = skill.name.trim().toLowerCase();
    const match =
      ALL_SKILL_VISUALS.find(
        (entry) => entry.part === skill.part && entry.classId === classId && entry.name.toLowerCase() === normalizedName,
      ) ?? ALL_SKILL_VISUALS.find((entry) => entry.part === skill.part && entry.name.toLowerCase() === normalizedName);

    if (match) {
      resolved.push({ skillId: match.skillId, classId: match.classId, part: match.part });
    } else {
      const fallback = fallbackBySlot.get(skill.part);
      if (fallback) resolved.push(fallback);
    }
  }
  return resolved;
}

/** Resolves all five starter skills into full-text lore card view-models for collectible root-class SkillCards. */
export function resolveStarterSkillCards(starter: Starter): ResolvedStarterSkillCard[] {
  const classId = resolveStarterClassId(starter.className);
  const resolvedRoot: CreatureClassId = isCreatureClassId(classId) ? classId : "wanderyn";
  const fallbackBySlot = new Map<CreaturePartSlot, CreatureSpritePart>(
    isRootClassId(classId) ? DEFAULT_CLASS_PARTS[classId].map((part) => [part.part, part]) : [],
  );

  return starter.skills.map((skill) => {
    const normalizedName = skill.name.trim().toLowerCase();
    const match =
      ALL_SKILL_VISUALS.find(
        (entry) => entry.part === skill.part && entry.classId === classId && entry.name.toLowerCase() === normalizedName,
      ) ?? ALL_SKILL_VISUALS.find((entry) => entry.part === skill.part && entry.name.toLowerCase() === normalizedName);

    const fallback = fallbackBySlot.get(skill.part);
    const skillId = match?.skillId ?? fallback?.skillId;
    const cardClassId: CreatureClassId = match?.classId ?? (fallback && isCreatureClassId(fallback.classId) ? fallback.classId : resolvedRoot);

    return {
      part: skill.part,
      name: skill.name,
      description: resolveStarterSkillDescription(skill, skillId),
      skillId,
      rootClassId: cardClassId,
      rare: match?.rare ?? false,
    };
  });
}

/** Shown once, right after a player is made: a zero-scroll ceremonial showcase of their first Ancestral. */
export function StarterScreen({ starter, onContinue }: { starter: Starter; onContinue: () => void }) {
  const [selectedPart, setSelectedPart] = useState<CreaturePartSlot | null>(null);

  const classId = resolveStarterClassId(starter.className);
  const meta = getClassMeta(classId);
  const lore = resolveStarterLore(classId);
  const parts = resolveStarterParts(starter);
  const skillCards = resolveStarterSkillCards(starter);
  const strongMeta = meta.strongAgainst ? getClassMeta(meta.strongAgainst) : null;
  const weakMeta = meta.weakAgainst ? getClassMeta(meta.weakAgainst) : null;
  const spotlighted = selectedPart ? skillCards.find((card) => card.part === selectedPart) ?? null : null;

  const themeStyle = {
    "--anc-ob-starter-color": meta.color,
    "--anc-ob-starter-soft": meta.softBg,
  } as CSSProperties;

  return (
    <PageFrame
      title="Ancestra"
      focusMode
      className="anc-ob-frame anc-ob-frame--starter"
      status={
        <span className="anc-ob-header-pill">
          <PixelIcon name="sparkle" scale={1} />
          Starter Awakening
        </span>
      }
    >
      <OnboardingStyles />
      <StarterScreenStyles />
      <div
        className="anc-sr-viewport anc-ob-starter"
        data-starter-ceremony="zero-scroll"
        data-starter-class={classId}
        style={themeStyle}
      >
        {/* Top ~48%: Dramatic Daylight Shrine Summoning Stage */}
        <section className="anc-ob-pedestal-frame" aria-label={`${starter.className} awakening ceremony`}>
          <div className="anc-ob-pedestal-stage">
            <div className="anc-ob-sunbeams" aria-hidden="true" />
            <div className="anc-ob-aura-sparkles" aria-hidden="true">
              <span className="anc-ob-mote anc-ob-mote--1" />
              <span className="anc-ob-mote anc-ob-mote--2" />
              <span className="anc-ob-mote anc-ob-mote--3" />
              <span className="anc-ob-mote anc-ob-mote--4" />
              <span className="anc-ob-mote anc-ob-mote--5" />
              <span className="anc-ob-mote anc-ob-mote--6" />
            </div>

            <div className="anc-sr-dais-col">
              <div className="anc-sr-archway" aria-hidden="true" />
              <div className="anc-ob-pedestal-sprite-wrap">
                <CreatureSprite
                  classId={classId}
                  parts={parts}
                  scale={3}
                  animate="idle"
                  className="anc-ob-pedestal-sprite"
                  label={`${starter.className} starter creature`}
                />
                <div className="anc-ob-pedestal-plinth" aria-hidden="true">
                  <div className="anc-ob-pedestal-top" />
                  <div className="anc-ob-pedestal-base" />
                </div>
              </div>
              <span
                className={`anc-sr-spotlight-pill${spotlighted ? "" : " anc-sr-spotlight-pill--idle"}`}
                aria-live="polite"
              >
                <PixelIcon name={spotlighted ? PART_SLOT_META[spotlighted.part].icon : "sparkle"} scale={1} />
                {spotlighted ? `${PART_NAMES[spotlighted.part]} · ${spotlighted.name}` : "5 Starting Genes Awakened"}
              </span>
            </div>

            <div className="anc-sr-chronicle-col">
              <div className="anc-sr-eyebrow-row">
                <span className="anc-ob-ceremony-kicker">
                  <PixelIcon name="sparkle" scale={1} />
                  FIRST ANCESTRAL AWAKENED
                </span>
                <span className="anc-sr-pills">
                  <Badge tone="energy">Starter Companion</Badge>
                  <Badge tone="success">In Your Team</Badge>
                </span>
              </div>

              <div className="anc-sr-title-block">
                <div className="anc-sr-title-row">
                  <h2 className="anc-sr-class-title">{starter.className.toUpperCase()}</h2>
                  <ClassBadge classId={classId} showElement size="md" />
                  <Badge tone="neutral">{meta.role}</Badge>
                </div>
                <p className="anc-sr-first-caption">Your first creature: {starter.className}</p>
              </div>

              {/* Warm Parchment Official Lineage Lore Plaque */}
              <div className="anc-sr-lore-plaque" data-starter-lore-plaque="true">
                <div className="anc-sr-lore-head">
                  <span className="anc-sr-lore-kicker">
                    <PixelIcon name="region" scale={1} />
                    Ancestral Lineage
                  </span>
                  {(strongMeta || weakMeta) && (
                    <span className="anc-sr-matchups">
                      {strongMeta && <span className="anc-sr-match-up">Strong vs {strongMeta.name}</span>}
                      {weakMeta && <span className="anc-sr-match-down">Weak vs {weakMeta.name}</span>}
                    </span>
                  )}
                </div>
                <p className="anc-sr-lore-text">{lore}</p>
              </div>

              <div className="anc-sr-cta-row">
                <Button variant="primary" onClick={onContinue} className="anc-ob-hero-cta">
                  <PixelIcon name="sparkle" scale={1} />
                  Start playing
                </Button>
                <p className="anc-sr-cta-hint">
                  Tick tasks for Energy, explore the island, and battle wild creatures.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Bottom ~46%: 5 Collectible Full-Text Lore SkillCards */}
        <section className="anc-sr-deck-section" aria-label="Starting five skills">
          <div className="anc-sr-deck-head">
            <div className="anc-sr-deck-head-left">
              <span className="anc-sr-deck-title">
                <PixelIcon name="crown" scale={1} />
                Starting Five Skills
              </span>
              <span className="anc-sr-deck-lead">It is in your team already. These are its five skills:</span>
            </div>
            <div className="anc-sr-deck-head-right">
              <span className="anc-sr-deck-tip">Hover or tap any card to spotlight</span>
              <Badge tone="neutral">5 / 5 Genes</Badge>
            </div>
          </div>

          <span className="anc-sr-only" data-starter-skills-summary="true">
            {skillCards.map((card) => `${PART_NAMES[card.part]}: ${card.name}`).join(". ")}.
          </span>

          <ul className="anc-ob-skill-hand" data-card-hand="true">
            {skillCards.map((card) => (
              <li key={card.part} className="anc-ob-skill-slot" data-skill-part={card.part}>
                <SkillCard
                  skillId={card.skillId}
                  name={card.name}
                  description={card.description}
                  rootClassId={card.rootClassId}
                  partSlot={card.part}
                  rare={card.rare}
                  size="inspector"
                  interactive
                  selected={selectedPart === card.part}
                  onClick={() => setSelectedPart((current) => (current === card.part ? null : card.part))}
                  ariaLabel={`${PART_NAMES[card.part]}: ${card.name}. ${card.description}`}
                  className="anc-sr-lore-card"
                />
              </li>
            ))}
          </ul>
        </section>
      </div>
    </PageFrame>
  );
}
