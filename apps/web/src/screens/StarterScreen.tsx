import type { CreatureSkill } from "../../../../packages/contracts/src/index.ts";
import { useState } from "react";
import {
  Button,
  ClassEmblemIcon,
  CreatureSprite,
  getDefaultPartForSlot,
  isCreatureClassId,
  isRootClassId,
  isSafeArtUrl,
  lookupPracticeSkillByName,
  PageFrame,
  PART_SLOT_META,
  Rarity,
  rarityLevel,
  resolveSidedPartArtUrls,
  resolveSkillCardVisual,
  SkillCard,
  SoundToggleButton,
  type CreatureClassId,
  type BodyPartSlot,
  type CreatureSpritePart,
  type ServerSkillMetadata,
  type SkillRarity,
  picture,
} from "../ui-kit";
import { CLASS_STORIES, resolveSkillOriginStory } from "./classLore";
import type { Starter } from "./CreatePlayerScreen";
import { PART_NAMES } from "./CreatureDetails";
import { OnboardingStyles } from "./onboardingStyles";
import { Aim, ManaCost, MiniCard, SkillFacts } from "./MiniCard";
import { costWords, fullWords, shortWords, skillFacts, type SkillFact } from "./skillFacts";

type SeasonAwareStarterSkill = Starter["skills"][number] & Partial<ServerSkillMetadata>;

/** Official canon lineage lore for the First Six (content/classes/*.json) and Wanderyn (docs/design/creatures.md 1.6). */
export const CLASS_LINEAGE_LORE: Readonly<Record<CreatureClassId, string>> = CLASS_STORIES;

export interface ResolvedStarterSkillCard {
  part: Starter["skills"][number]["part"];
  name: string;
  description: string;
  /** What it does, as small pictures with numbers. */
  facts: readonly SkillFact[];
  /** The same in words, or nothing when the server did not say: short for the card, and with every number. */
  short: string;
  full: string;
  originStory?: string;
  /** The mana it costs, when the server says it. */
  cost?: number;
  /** Whom it lands on, when the server says it. */
  target?: CreatureSkill["target"];
  skillId?: string;
  rootClassId: CreatureClassId;
  rarity?: SkillRarity;
  rare: boolean;
  artAssetKey?: string;
  artUrl?: string | null;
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

/**
 * Resolves the starter's four rolled skills to their exact layered pixel-art parts (Season 1 Seed server-first).
 * Prefers server-supplied `skillId`, `classId`, `artAssetKey`, and `partArtUrl`/`rarePartArtUrl` directly;
 * falls back to practice-world name lookup and class default slot art only when those server fields are omitted.
 */
export function resolveStarterParts(starter: Starter): CreatureSpritePart[] {
  const classId = resolveStarterClassId(starter.className);
  const rootClass = isRootClassId(classId) ? classId : null;

  const resolved: CreatureSpritePart[] = [];
  for (const rawSkill of starter.skills) {
    const skill = rawSkill as SeasonAwareStarterSkill;
    const serverPartUrl = isSafeArtUrl(skill.rarePartArtUrl)
      ? skill.rarePartArtUrl.trim()
      : isSafeArtUrl(skill.partArtUrl)
        ? skill.partArtUrl.trim()
        : undefined;
    const explicitAssetKey = skill.artAssetKey?.trim() || skill.assetKey?.trim() || undefined;
    const explicitSkillId = skill.skillId?.trim() || undefined;
    const sided = resolveSidedPartArtUrls(skill.part, skill);

    if (serverPartUrl || explicitAssetKey || explicitSkillId || sided.left || sided.right) {
      const visual = resolveSkillCardVisual({ ...skill, part: skill.part }, classId);
      const fallback = rootClass ? getDefaultPartForSlot(rootClass, skill.part) : undefined;
      const partSkillId = explicitSkillId ?? explicitAssetKey ?? fallback?.skillId ?? `${classId}-${skill.part}`;
      const partClassId = visual.rootClassId ?? visual.classId ?? fallback?.classId ?? classId;
      resolved.push({
        skillId: partSkillId,
        classId: partClassId,
        part: skill.part,
        ...(skill.hasBackLayer ? { hasBackLayer: true } : {}),
        ...(explicitAssetKey ? { artAssetKey: explicitAssetKey } : {}),
        ...(serverPartUrl ? { artUrl: serverPartUrl } : {}),
        ...(visual.partBackArtUrl ? { backArtUrl: visual.partBackArtUrl } : {}),
        ...(sided.left ? { artUrlLeft: sided.left } : {}),
        ...(sided.right ? { artUrlRight: sided.right } : {}),
      });
      continue;
    }

    const practiceMatch = lookupPracticeSkillByName(skill.part, skill.name, classId);
    if (practiceMatch) {
      resolved.push({ skillId: practiceMatch.skillId, classId: practiceMatch.classId, part: practiceMatch.part });
    } else if (rootClass) {
      const fallback = getDefaultPartForSlot(rootClass, skill.part);
      if (fallback) resolved.push(fallback);
    }
  }
  return resolved;
}

/**
 * Resolves all four starter skills into full-text lore card view-models for collectible root-class SkillCards.
 * Server-supplied `name`, `skillId`, `classId`, `rarity`/`rare`, `originStory`, `artAssetKey`, and `artUrl`/`rareArtUrl`
 * always take priority over practice-world name lookup (`docs/design/season-seed.md` §5).
 */
export function resolveStarterSkillCards(starter: Starter): ResolvedStarterSkillCard[] {
  const classId = resolveStarterClassId(starter.className);
  const resolvedRoot: CreatureClassId = isCreatureClassId(classId) ? classId : "wanderyn";
  const rootClass = isRootClassId(classId) ? classId : null;

  return starter.skills.map((rawSkill) => {
    const skill = rawSkill as SeasonAwareStarterSkill;
    const fallback = rootClass ? getDefaultPartForSlot(rootClass, skill.part) : undefined;
    const practiceMatch =
      !skill.skillId && !skill.artAssetKey && !skill.assetKey
        ? lookupPracticeSkillByName(skill.part, skill.name, classId)
        : undefined;

    const merged: ServerSkillMetadata = {
      ...skill,
      skillId: skill.skillId ?? practiceMatch?.skillId ?? fallback?.skillId,
      part: skill.part,
      name: skill.name,
    };
    const visual = resolveSkillCardVisual(merged, fallback?.classId ?? resolvedRoot);
    const cardClassId: CreatureClassId =
      visual.classId ?? (fallback && isCreatureClassId(fallback.classId) ? fallback.classId : resolvedRoot);
    const originStory = resolveSkillOriginStory(skill);

    return {
      part: skill.part,
      name: skill.name,
      description: resolveStarterSkillDescription(skill),
      facts: skillFacts({ effects: skill.effects ?? [] }),
      short: shortWords({ target: skill.target, effects: skill.effects ?? [] }),
      full: fullWords({ target: skill.target, effects: skill.effects ?? [] }),
      originStory,
      cost: skill.cost,
      target: skill.target,
      skillId: visual.skillId,
      rootClassId: cardClassId,
      rarity: visual.rarity,
      rare: visual.rare,
      artAssetKey: visual.artAssetKey,
      artUrl: visual.artUrl,
    };
  });
}

/** One skill in words: what it does, and where it comes from when the server says so. */
export function SkillWords({ card }: { card: ResolvedStarterSkillCard }) {
  return (
    <>
      <b>{card.name}</b>
      <p>{card.description}</p>
      {card.originStory && (
        <p className="anc-quiet" data-skill-origin="true">
          {card.originStory}
        </p>
      )}
    </>
  );
}

/** Shown once, right after a player is made: their first creature, its story and its four skills. */
export function StarterScreen({ starter, onContinue }: { starter: Starter; onContinue: () => void }) {
  const [readPart, setReadPart] = useState<BodyPartSlot | null>(null);
  const classId = resolveStarterClassId(starter.className);
  const cards = resolveStarterSkillCards(starter);
  const read = cards.find(({ part }) => part === readPart);

  return (
    <PageFrame title="Ancestra" focusMode fullBleed className="anc-ob-frame anc-ob-frame--starter" status={<SoundToggleButton compact />}>
      <OnboardingStyles />
      <img className="anc-ob-painting" src={picture("/assets/battle/bg-wakeshore.png")} alt="" />
      <div className="anc-ob-shade" aria-hidden="true" />
      <div className="anc-ob-stage anc-sr-stage" data-starter-class={classId}>
        <div className="anc-sr-meet">
          <div className="anc-sr-hero">
            <span className="anc-fig">
              <span className="anc-ob-shadow" aria-hidden="true" />
              <CreatureSprite classId={classId} parts={resolveStarterParts(starter)} scale={4} animate="idle" showShadow={false} label={`Your first creature: ${starter.className}`} />
            </span>
          </div>
          <section className="anc-pn anc-sr-words" aria-label={`Your first creature: ${starter.className}`}>
            <h2>
              {isCreatureClassId(classId) && <ClassEmblemIcon classId={classId} size={36} />} {starter.className}
            </h2>
            <div className="anc-sr-says" aria-live="polite">
              {read ? (
                <SkillWords card={read} />
              ) : (
                <>
                  <p>
                    <strong>It is in your team already.</strong>
                  </p>
                  <p>{resolveStarterLore(classId)}</p>
                </>
              )}
            </div>
            <Button variant="primary" onClick={onContinue}>
              Start playing
            </Button>
          </section>
        </div>
        <ul className="anc-sr-hand" aria-label="Its four skills">
          {cards.map((card) => (
            <li key={card.part} data-skill-part={card.part}>
              <button
                type="button"
                className="anc-slot"
                aria-pressed={readPart === card.part}
                aria-label={`${PART_NAMES[card.part]}: ${card.name}. ${card.full && `${card.full} `}${card.description}${card.cost === undefined ? "" : ` ${costWords(card.cost)}`}`}
                onClick={() => setReadPart(readPart === card.part ? null : card.part)}
              >
                <span className="anc-slot__card">
                  <SkillCard
                    skillId={card.skillId}
                    name={card.name}
                    facts={<SkillFacts facts={card.facts} />}
                    description={card.short || card.description}
                    rootClassId={card.rootClassId}
                    partSlot={card.part}
                    rarity={card.rarity}
                    rare={card.rare}
                    artAssetKey={card.artAssetKey}
                    artUrl={card.artUrl}
                    size="inspector"
                    interactive={false}
                  />
                  <Aim target={card.target} />
                  <ManaCost cost={card.cost} />
                </span>
                <span className="anc-slot__mini">
                  <MiniCard art={card.artUrl ?? null} name={card.name} facts={card.facts} cost={card.cost} level={rarityLevel(card.rarity, card.rare)} target={card.target} />
                </span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </PageFrame>
  );
}
