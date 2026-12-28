// Canonical Ancestral class stories and skill origin resolution (#488, #501).
// Class stories come directly from Jason's files in content/classes/*.json; Wanderyn matches
// docs/design/creatures.md section 1.6.
import briarothClass from "../../../../content/classes/briaroth.json";
import emberothClass from "../../../../content/classes/emberoth.json";
import gravornClass from "../../../../content/classes/gravorn.json";
import noctharnClass from "../../../../content/classes/noctharn.json";
import thaluneClass from "../../../../content/classes/thalune.json";
import zephyrnClass from "../../../../content/classes/zephyrn.json";
import { isCreatureClassId, type CreatureClassId } from "../ui-kit";

/** Canonical Wanderyn class story from docs/design/creatures.md section 1.6 (Wanderyn has no class file). */
export const WANDERYN_CLASS_STORY =
  "Mixed. The seventh traveler helped all of the First Six and did something different every day, so nobody ever thought to count them. Their descendants still belong everywhere: they can do a little of everything and master none of it.";

/** Official class stories for the First Six (content/classes/*.json) plus Wanderyn (docs/design/creatures.md 1.6). */
export const CLASS_STORIES: Readonly<Record<CreatureClassId, string>> = {
  emberoth: emberothClass.theme,
  gravorn: gravornClass.theme,
  thalune: thaluneClass.theme,
  zephyrn: zephyrnClass.theme,
  noctharn: noctharnClass.theme,
  briaroth: briarothClass.theme,
  wanderyn: WANDERYN_CLASS_STORY,
};

/** Resolves the official class story for a creature class id, or null for unknown/test classes. */
export function lookupClassStory(classId: string): string | null {
  const key = classId.trim().toLowerCase();
  return isCreatureClassId(key) ? CLASS_STORIES[key] : null;
}

interface RawClassSkillOrigin {
  id: string;
  originStory?: string;
}

const FIRST_SIX_CLASS_FILES = [
  emberothClass,
  gravornClass,
  thaluneClass,
  zephyrnClass,
  noctharnClass,
  briarothClass,
] as const;

/**
 * STAND-IN for #500: while packages/contracts and Convex do not yet forward `originStory`
 * on skill payloads, Team and Starter Reveal fall back to Jason's class files for owned/known
 * skills. Never used in battles or on "?" undiscovered skills (D-75).
 */
export const SKILL_ORIGIN_STANDIN_BY_ID: Readonly<Record<string, string>> = Object.fromEntries(
  FIRST_SIX_CLASS_FILES.flatMap((classFile) =>
    (classFile.skills as readonly RawClassSkillOrigin[]).flatMap((skill) => {
      const trimmed = skill.originStory?.trim();
      return trimmed ? [[skill.id, trimmed] as const] : [];
    }),
  ),
);

interface MaybeOriginPayload {
  originStory?: unknown;
}

/** Reads an optional server-provided `originStory` from a skill payload (ready for #500). */
export function readServerOriginStory(skill: unknown): string | undefined {
  if (!skill || typeof skill !== "object" || !("originStory" in skill)) return undefined;
  const raw = (skill as MaybeOriginPayload).originStory;
  if (typeof raw !== "string") return undefined;
  const trimmed = raw.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

/**
 * Resolves a skill's origin story for large lore cards on Team and Starter Reveal (#501).
 * Prefers server-sent `skill.originStory` when present, falling back to the #500 stand-in
 * lookup by canonical `skillId` only when the skill payload itself is present (never for null/hidden skills).
 */
export function resolveSkillOriginStory(
  skill: unknown,
  skillId?: string | null,
): string | undefined {
  if (!skill) return undefined;
  const fromServer = readServerOriginStory(skill);
  if (fromServer) return fromServer;
  const normalizedId = skillId?.trim();
  if (!normalizedId) return undefined;
  return SKILL_ORIGIN_STANDIN_BY_ID[normalizedId];
}
