// Canonical Ancestral class stories and server-only skill origin resolution (#488, #501).
// Named `theme` imports keep only the six public class stories in the browser bundle so
// skill lists and secret origin stories from content/classes/*.json are never bundled client-side (D-75).
import { theme as briaroth } from "../../../../content/classes/briaroth.json";
import { theme as emberoth } from "../../../../content/classes/emberoth.json";
import { theme as gravorn } from "../../../../content/classes/gravorn.json";
import { theme as noctharn } from "../../../../content/classes/noctharn.json";
import { theme as thalune } from "../../../../content/classes/thalune.json";
import { theme as zephyrn } from "../../../../content/classes/zephyrn.json";
import { isCreatureClassId, type CreatureClassId } from "../ui-kit";

/** Canonical Wanderyn class story from docs/design/creatures.md section 1.6 (Wanderyn has no class file). */
export const WANDERYN_CLASS_STORY =
  "Mixed. The seventh traveler helped all of the First Six and did something different every day, so nobody ever thought to count them. Their descendants still belong everywhere: they can do a little of everything and master none of it.";

/** Official class stories for the First Six (content/classes/*.json) plus Wanderyn (docs/design/creatures.md 1.6). */
export const CLASS_STORIES: Readonly<Record<CreatureClassId, string>> = {
  emberoth,
  gravorn,
  thalune,
  zephyrn,
  noctharn,
  briaroth,
  wanderyn: WANDERYN_CLASS_STORY,
};

/** Resolves the official class story for a creature class id, or null for unknown/test classes. */
export function lookupClassStory(classId: string): string | null {
  const key = classId.trim().toLowerCase();
  return isCreatureClassId(key) ? CLASS_STORIES[key] : null;
}

interface MaybeOriginPayload {
  originStory?: unknown;
  hidden?: unknown;
  discovered?: unknown;
}

/**
 * Reads an optional server-provided `originStory` from a discovered skill payload (#500, #501).
 * Returns `undefined` whenever omitted, blank, or marked hidden/undiscovered (D-75).
 */
export function readServerOriginStory(skill: unknown): string | undefined {
  if (!skill || typeof skill !== "object") return undefined;
  const payload = skill as MaybeOriginPayload;
  if (payload.hidden === true || payload.discovered === false) return undefined;
  if (!("originStory" in payload)) return undefined;
  const raw = payload.originStory;
  if (typeof raw !== "string") return undefined;
  const trimmed = raw.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

/**
 * Resolves a skill's origin story for large lore cards on Team and Starter Reveal (#501).
 * Strictly reads server-sent `skill.originStory` and never falls back to client-bundled content
 * so undiscovered "?" skills can never leak origin text in the browser bundle (D-75).
 */
export function resolveSkillOriginStory(skill: unknown): string | undefined {
  return readServerOriginStory(skill);
}
