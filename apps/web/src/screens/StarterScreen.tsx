import { useState, type CSSProperties } from "react";
import { theme as briaroth } from "../../../../content/classes/briaroth.json";
import { theme as emberoth } from "../../../../content/classes/emberoth.json";
import { theme as gravorn } from "../../../../content/classes/gravorn.json";
import { theme as noctharn } from "../../../../content/classes/noctharn.json";
import { theme as thalune } from "../../../../content/classes/thalune.json";
import { theme as zephyrn } from "../../../../content/classes/zephyrn.json";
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
  emberoth,
  gravorn,
  thalune,
  zephyrn,
  noctharn,
  briaroth,
  // Stand-in: Wanderyn has no class file yet.
  wanderyn:
    "Mixed. Descended from the seventh traveler who walked beside the First Six and helped them all. It can do a little of everything and masters none of it.",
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
export function resolveStarterSkillDescription(skill: Starter["skills"][number]): string {
  const serverText = skill.description?.trim();
  if (serverText) return serverText;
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
      description: resolveStarterSkillDescription(skill),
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
