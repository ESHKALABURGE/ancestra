// What a wild creature cares about (its style) and how well it thinks (its sharpness), as numbers to tune.
// The rules are in docs/design/battle.md section 2. wild-picker.ts is what uses them.
import { randomIndex, type Random } from "../random";

/**
 * The launch styles (2.3). This is the list's one home: encounter/wild-group.ts reads it from here for the styles an
 * encounter table may name.
 */
export const WILD_STYLES = ["hunter", "guardian", "disruptor", "erratic"] as const;
export type WildStyle = (typeof WILD_STYLES)[number];

/** How much a style cares about each thing a move can do. 1 is ordinary. */
export interface WildCares {
  /** Taking Health from an enemy, by a hit, a burn or a poison, and making the team hit harder. */
  hurt: number;
  /** Defeating an enemy with this very move. */
  finish: number;
  /** Healing, shielding, cleaning and standing in front of its own side. */
  help: number;
  /** Stunning an enemy or slowing it, and making its own side faster. */
  hinder: number;
  /** The enemy it would rather aim at. */
  favourite: "weakest" | "whoHitUs" | "nextToMove";
}

/**
 * What each style cares about (2.3). An Erratic creature is not listed: every turn it takes on one of these at random.
 */
export const WILD_CARES: Record<Exclude<WildStyle, "erratic">, WildCares> = {
  hunter: { hurt: 1.15, finish: 1.4, help: 0.55, hinder: 0.7, favourite: "weakest" },
  guardian: { hurt: 0.85, finish: 1, help: 1.6, hinder: 0.8, favourite: "whoHitUs" },
  disruptor: { hurt: 0.9, finish: 1, help: 0.7, hinder: 2.8, favourite: "nextToMove" },
};

/** What a creature may or may not notice on a turn. What it does not notice is a beginner's mistake (2.2). */
export const WILD_NOTICES = [
  /** That it holds enough mana for one of its big skills. Without it, it stays with the small ones and its mana piles up. */
  "bigSkills",
  /** That a hit is enough to defeat somebody, or far more than is needed. */
  "finishing",
  /** Class strength, Empower and Expose, the region, and combos. */
  "strength",
  /** What is on a creature already: a second burn, a stun that cannot land, a shield in the way. */
  "alreadyThere",
  /** That mana can be saved for something better. Without it, it uses the best it can pay for now and never rests. */
  "saving",
  /** Its friends: who is about to fall, whom the others are hitting, and what would set up a friend's combo. */
  "friends",
] as const;
export type WildNotice = (typeof WILD_NOTICES)[number];

/** How well a creature of one sharpness thinks. */
export interface WildMind {
  sharpness: number;
  /** For each thing, the chance from 0 to 1 that it notices it on a turn. */
  notices: Record<WildNotice, number>;
  /** How far it may be off when it judges how good a move is, as a share: 0.3 is up to 30% too high or too low. */
  misjudges: number;
  /** How many of its own turns after this one it plans its mana for, when it notices saving. */
  turnsAhead: number;
}

/**
 * The steps from no thought at all to the best a wild creature can do. A sharpness between two steps lies between them,
 * and its `turnsAhead` is that of the lower one. Each region's sharpness is in its encounter table (content/encounters/).
 */
export const WILD_MINDS: readonly WildMind[] = [
  { sharpness: 0, notices: { bigSkills: 0, finishing: 0, strength: 0, alreadyThere: 0, saving: 0, friends: 0 }, misjudges: 0.9, turnsAhead: 1 },
  { sharpness: 0.2, notices: { bigSkills: 0.15, finishing: 0.25, strength: 0.15, alreadyThere: 0.25, saving: 0, friends: 0.1 }, misjudges: 0.65, turnsAhead: 1 },
  { sharpness: 0.5, notices: { bigSkills: 0.8, finishing: 0.8, strength: 0.65, alreadyThere: 0.8, saving: 0.5, friends: 0.4 }, misjudges: 0.25, turnsAhead: 1 },
  { sharpness: 0.8, notices: { bigSkills: 1, finishing: 1, strength: 0.95, alreadyThere: 1, saving: 0.95, friends: 0.9 }, misjudges: 0.08, turnsAhead: 2 },
  { sharpness: 1, notices: { bigSkills: 1, finishing: 1, strength: 1, alreadyThere: 1, saving: 1, friends: 1 }, misjudges: 0, turnsAhead: 2 },
];

/** What a skill may cost and still be a small one. */
export const SMALL_SKILL_MANA = 2;

/** The mind that belongs to a sharpness from 0 to 1. */
export function mindAt(sharpness: number, minds: readonly WildMind[] = WILD_MINDS): WildMind {
  const above = minds.find((mind) => mind.sharpness >= sharpness) ?? minds[minds.length - 1];
  if (above.sharpness <= sharpness) return above;
  const below = [...minds].reverse().find((mind) => mind.sharpness < sharpness) ?? minds[0];
  const share = (sharpness - below.sharpness) / (above.sharpness - below.sharpness);
  const between = (from: number, to: number) => from + (to - from) * share;
  return {
    sharpness,
    notices: Object.fromEntries(
      WILD_NOTICES.map((notice) => [notice, between(below.notices[notice], above.notices[notice])]),
    ) as WildMind["notices"],
    misjudges: between(below.misjudges, above.misjudges),
    turnsAhead: below.turnsAhead,
  };
}

/** What a creature notices this turn. One number is drawn for each thing, whatever its chance is. */
export const noticedBy = (mind: WildMind, random: Random): Record<WildNotice, boolean> =>
  Object.fromEntries(WILD_NOTICES.map((notice) => [notice, random() < mind.notices[notice]])) as Record<WildNotice, boolean>;

/** What a creature of this style cares about this turn. Only an Erratic one draws a number for it. */
export function caresOf(style: WildStyle, random: Random): WildCares {
  if (style !== "erratic") return WILD_CARES[style];
  const all = Object.values(WILD_CARES);
  return all[randomIndex(random, all.length)];
}
