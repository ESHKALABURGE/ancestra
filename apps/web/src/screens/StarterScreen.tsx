import type { CSSProperties } from "react";
import {
  Badge,
  Button,
  Card,
  ClassBadge,
  CreatureSprite,
  DEFAULT_CLASS_PARTS,
  getClassMeta,
  isRootClassId,
  PageFrame,
  PART_SLOT_META,
  PixelIcon,
  SKILL_VISUAL_LOOKUP,
  type CreaturePartSlot,
  type CreatureSpritePart,
} from "../ui-kit";
import type { Starter } from "./CreatePlayerScreen";
import { OnboardingStyles } from "./onboardingStyles";

const PART_NAMES: Record<Starter["skills"][number]["part"], string> = {
  crown: "Crown",
  eyes: "Eyes",
  arms: "Arms",
  mantle: "Mantle",
  tail: "Tail",
};

const ALL_SKILL_VISUALS = Object.values(SKILL_VISUAL_LOOKUP);

/** Normalises the server's starter class name to a visual class id for CreatureSprite and ClassBadge. */
export function resolveStarterClassId(className: string): string {
  const key = className.trim().toLowerCase();
  return isRootClassId(key) ? key : key || "wanderyn";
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

/** Shown once, right after a player is made: the creature they were given. */
export function StarterScreen({ starter, onContinue }: { starter: Starter; onContinue: () => void }) {
  const classId = resolveStarterClassId(starter.className);
  const meta = getClassMeta(classId);
  const parts = resolveStarterParts(starter);
  const themeStyle = {
    "--anc-ob-starter-color": meta.color,
    "--anc-ob-starter-soft": meta.softBg,
  } as CSSProperties;

  return (
    <PageFrame
      title="Ancestra"
      focusMode
      className="anc-ob-frame"
      status={
        <span className="anc-ob-header-pill">
          <PixelIcon name="sparkle" scale={1} />
          Starter Awakening
        </span>
      }
    >
      <OnboardingStyles />
      <div className="anc-ob-shell anc-ob-shell--ceremony anc-ob-starter" style={themeStyle}>
        <Card title={`Your first creature: ${starter.className}`} tone="highlight">
          <div className="anc-ob-ceremony-head">
            <span className="anc-ob-ceremony-kicker">
              <PixelIcon name="sparkle" scale={1} />
              AWAKENED AT THE DAYLIGHT SHRINE
            </span>
            <Badge tone="success">Active in Team</Badge>
          </div>

          {/* Ceremonial Sunlit Shrine Pedestal */}
          <div className="anc-ob-pedestal-frame">
            <div className="anc-ob-pedestal-stage">
              <div className="anc-ob-sunbeams" aria-hidden="true" />
              <div className="anc-ob-aura-sparkles" aria-hidden="true">
                <span className="anc-ob-mote anc-ob-mote--1" />
                <span className="anc-ob-mote anc-ob-mote--2" />
                <span className="anc-ob-mote anc-ob-mote--3" />
                <span className="anc-ob-mote anc-ob-mote--4" />
              </div>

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

              <div className="anc-ob-pedestal-meta">
                <div className="anc-ob-pedestal-badges">
                  <ClassBadge classId={classId} showElement />
                  <Badge tone="energy">{meta.role}</Badge>
                </div>
                <p className="anc-ob-pedestal-lead">It is in your team already. These are its five skills:</p>
              </div>
            </div>
          </div>

          {/* Five Ornate Genetic Skill Cards */}
          <div className="anc-ob-skills-heading">
            <span className="anc-ob-skills-heading__label">
              <PixelIcon name="crown" scale={1} />
              Five Awakened Genes
            </span>
            <Badge tone="neutral">100% Pure · 5 of 5</Badge>
          </div>

          <ul className="anc-ob-skill-grid">
            {starter.skills.map(({ part, name, description }) => {
              const slotMeta = PART_SLOT_META[part];
              return (
                <li key={part} className="anc-ob-skill-card" data-skill-part={part}>
                  <div className="anc-ob-skill-card__top">
                    <div className="anc-ob-skill-card__slot-wrap">
                      <span className="anc-ob-skill-card__icon" aria-hidden="true">
                        <PixelIcon name={slotMeta.icon} scale={2} />
                      </span>
                      <div>
                        <span className="anc-ob-skill-card__slot">{PART_NAMES[part]}:</span>{" "}
                        <strong className="anc-ob-skill-card__name">{name}</strong>
                      </div>
                    </div>
                  </div>
                  {description && <p className="anc-ob-skill-card__desc">{description}</p>}
                </li>
              );
            })}
          </ul>

          {/* Ceremonial Hero CTA */}
          <div className="anc-ob-ceremony-footer">
            <p className="anc-ob-ceremony-footer__note">
              Tick off today&apos;s real-life tasks to earn Energy, step onto the island, and battle wild creatures.
            </p>
            <Button variant="primary" onClick={onContinue} className="anc-ob-hero-cta">
              <PixelIcon name="sparkle" scale={1} />
              Start playing
            </Button>
          </div>
        </Card>
      </div>
    </PageFrame>
  );
}
