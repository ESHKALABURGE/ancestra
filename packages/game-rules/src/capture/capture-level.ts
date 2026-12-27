// A wild creature's capture level: how hard it is to capture, from how many of its five parts are rare.
//
// BUILT TO A DECISION STILL IN REVIEW. The rule is Jason's (card #47). It is written down in
// docs/decisions/2026-12-27-capture-difficulty-levels.md and docs/design/creatures.md section 5, which were
// in pull request 262 and not yet merged when this was built. If the rule changes before it merges, change
// the settings below to match it.
//
// What the rule says:
// - count how many of the creature's five parts carry a rare skill: 0 is Easy, 1 is Normal, 2 is Hard,
//   and 3 or more is Very hard;
// - nothing else changes the level: not class, purity, EX or the region;
// - players never see the level. They see one word for their chance (docs/design/capture.md section 4).
//
// The chance for each level is Justin's, and has one home: `baseChance` in ./capture.ts.
// Which skills are rare is Jason's (#136): the `rare` mark on each skill in its class file.
import { BODY_PARTS, type BodyPart, type CreatureSkill } from "../../../contracts/src/index.ts";

/** The capture levels, from the easiest to the hardest. Each is a key of `baseChance` in ./capture.ts. */
export const CAPTURE_LEVELS = ["easy", "normal", "hard", "veryHard"] as const;
export type CaptureLevel = (typeof CAPTURE_LEVELS)[number];

export interface CaptureLevelSettings {
  /**
   * The level of a creature with no rare parts, then with one, then with two, and so on.
   * The last level listed is for that many rare parts or more.
   */
  levelByRareParts: readonly CaptureLevel[];
}

/** Jason's rule as it stood in review: 0 is Easy, 1 is Normal, 2 is Hard, 3 or more is Very hard. */
export const STARTING_CAPTURE_LEVEL_SETTINGS: CaptureLevelSettings = {
  levelByRareParts: ["easy", "normal", "hard", "veryHard"],
};

/** What this rule reads from a creature: the skill on each of its five parts. EX is not read. */
export type PartSkills = Readonly<Record<BodyPart, { skillId: string }>>;
/** What this rule reads from a skill. The shared skill shape fits it, and so do the placeholder skills. */
export type RareMark = Pick<CreatureSkill, "id" | "rare">;

/**
 * How many of a creature's five parts carry a rare skill, from 0 to 5.
 * `skills` is every skill in the game. A part whose skill is not among them cannot be counted, so it throws.
 */
export function rarePartCount(genes: PartSkills, skills: readonly RareMark[]): number {
  const rare = new Map(skills.map((skill) => [skill.id, skill.rare]));
  let count = 0;
  for (const part of BODY_PARTS) {
    const isRare = rare.get(genes[part].skillId);
    if (isRare === undefined) throw new Error(`There is no skill called ${genes[part].skillId}.`);
    if (isRare) count += 1;
  }
  return count;
}

/** The capture level for a number of rare parts. */
export function captureLevelFor(rareParts: number, settings: CaptureLevelSettings): CaptureLevel {
  checkSettings(settings);
  if (!Number.isInteger(rareParts) || rareParts < 0 || rareParts > BODY_PARTS.length) {
    throw new Error(`A creature has from 0 to ${BODY_PARTS.length} rare parts.`);
  }
  return settings.levelByRareParts[Math.min(rareParts, settings.levelByRareParts.length - 1)];
}

/** A wild creature's capture level, from its five parts. For the server only. */
export function captureLevel(genes: PartSkills, skills: readonly RareMark[], settings: CaptureLevelSettings): CaptureLevel {
  return captureLevelFor(rarePartCount(genes, skills), settings);
}

function checkSettings(settings: CaptureLevelSettings): void {
  const levels = settings.levelByRareParts;
  if (levels.length === 0) throw new Error("The capture level settings must name a level for a creature with no rare parts.");
  if (levels.some((level) => !CAPTURE_LEVELS.includes(level))) {
    throw new Error("Every capture level in the settings must be one of the named levels.");
  }
  // More rare parts never make a creature easier to capture.
  for (let index = 1; index < levels.length; index += 1) {
    if (CAPTURE_LEVELS.indexOf(levels[index]) < CAPTURE_LEVELS.indexOf(levels[index - 1])) {
      throw new Error("A creature with more rare parts can never have an easier capture level.");
    }
  }
}
