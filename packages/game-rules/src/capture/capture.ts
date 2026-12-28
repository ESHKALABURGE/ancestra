// The capture rule: the chance of a capture, what a boost does to it, the roll, and the word the player sees.
// The rules are in docs/design/capture.md sections 2 to 4. Section numbers below point there.
//
// The chance is for the server only. The browser is only ever sent the word (4).
// Energy is not handled here: the three boost prices are in the economy file (#37).
import type { Random } from "../random";

/** A player may add up to three boosts to one creature (3). */
export const MOST_BOOSTS = 3;

/** The four words a player can be shown, from the lowest chance to the highest (4). */
export const HINT_WORDS = ["Slim", "Fair", "Good", "Strong"] as const;
export type HintWord = (typeof HINT_WORDS)[number];

export interface CaptureSettings {
  /**
   * The base chance for each capture difficulty level (2). The levels are Jason's (creatures.md section 5), and
   * ./capture-level.ts works out which one a creature has.
   */
  baseChance: Readonly<Record<string, number>>;
  /** No capture is ever more likely than this, whatever is spent (3). It must be below 1. */
  ceiling: number;
  /** The share of the gap to the ceiling that each boost closes (3). */
  boostGapShare: number;
  /** The lowest chance that is shown as Fair, as Good and as Strong. Anything lower is Slim (4). */
  hintFrom: { fair: number; good: number; strong: number };
}

/** Starting settings, to be tuned after playing (#138). */
export const STARTING_CAPTURE_SETTINGS: CaptureSettings = {
  baseChance: { easy: 0.35, normal: 0.25, hard: 0.17, veryHard: 0.1 },
  ceiling: 0.9,
  boostGapShare: 0.25,
  hintFrom: { fair: 0.25, good: 0.45, strong: 0.65 },
};

export interface CaptureAttempt {
  /** The wild creature's capture difficulty level. */
  difficulty: string;
  /**
   * The capture modifier of the encounter table the creature came from (2).
   * It is added to the base chance: 0 leaves it alone, 0.2 adds 20 points, -0.1 takes 10 away.
   */
  modifier: number;
  /** How many boosts the player added, from 0 to 3. */
  boosts: number;
}

/** The chance that a capture succeeds, from 0 up to the ceiling. For the server only. */
export function captureChance(attempt: CaptureAttempt, settings: CaptureSettings): number {
  checkSettings(settings);
  const base = settings.baseChance[attempt.difficulty];
  if (base === undefined) throw new Error(`There is no capture difficulty called ${attempt.difficulty}.`);
  if (!Number.isFinite(attempt.modifier)) throw new Error("The capture modifier must be a number.");
  if (!Number.isInteger(attempt.boosts) || attempt.boosts < 0 || attempt.boosts > MOST_BOOSTS) {
    throw new Error(`A capture takes from 0 to ${MOST_BOOSTS} boosts.`);
  }
  // The modifier cannot lift a chance above the ceiling, or push it below zero (2).
  let chance = Math.min(settings.ceiling, Math.max(0, base + attempt.modifier));
  // Each boost closes a set share of what is left of the gap to the ceiling (3).
  for (let boost = 0; boost < attempt.boosts; boost += 1) {
    chance += (settings.ceiling - chance) * settings.boostGapShare;
  }
  return chance;
}

/** The one word the player sees for a chance (4). */
export function captureHint(chance: number, settings: CaptureSettings): HintWord {
  checkSettings(settings);
  if (chance >= settings.hintFrom.strong) return "Strong";
  if (chance >= settings.hintFrom.good) return "Good";
  if (chance >= settings.hintFrom.fair) return "Fair";
  return "Slim";
}

/** The word the player sees for an attempt, worked out without sending the chance anywhere. */
export function hintFor(attempt: CaptureAttempt, settings: CaptureSettings): HintWord {
  return captureHint(captureChance(attempt, settings), settings);
}

/**
 * The roll: the capture succeeds if the number drawn is under the chance (2).
 * Each creature gets one roll, and every roll stands on its own (1 and 5).
 * Pass the battle's own seeded random source, so closing the app cannot change the result.
 */
export function rollCapture(attempt: CaptureAttempt, settings: CaptureSettings, random: Random): boolean {
  return random() < captureChance(attempt, settings);
}

function checkSettings(settings: CaptureSettings): void {
  if (!(settings.ceiling > 0 && settings.ceiling < 1)) {
    throw new Error("The ceiling must be above 0 and below 1, so no capture is ever certain.");
  }
  if (!(settings.boostGapShare >= 0 && settings.boostGapShare <= 1)) {
    throw new Error("The share of the gap a boost closes must be from 0 to 1.");
  }
  if (Object.values(settings.baseChance).some((chance) => !(chance >= 0 && chance <= 1))) {
    throw new Error("Every base chance must be from 0 to 1.");
  }
  const { fair, good, strong } = settings.hintFrom;
  if (!(fair > 0 && fair < good && good < strong && strong <= 1)) {
    throw new Error("The hint words must start at rising chances: Fair, then Good, then Strong.");
  }
}
