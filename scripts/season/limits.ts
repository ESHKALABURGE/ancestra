import type { Region } from "../../packages/contracts/src/index.ts";

// Every limit the season check (#518) holds a new world against. It is the only file with these numbers in it.
//
// The rules themselves are in docs/design/season-seed.md. The numbers are agreed by all four in #507, so until then:
//
//   EVERY VALUE MARKED "TRIAL" IS A STARTING POINT, NOT A DECISION. #507 may change any of them, here and nowhere else.
//
// A value is in wins out of 100 fights, unless it says something else.

/** From, and up to and including. */
export type Range = readonly [least: number, most: number];

export const LIMITS = {
  /** TRIAL, from #507. Each class, in teams of three different classes. */
  classWins: [45, 55] as Range,

  /**
   * TRIAL. #507 says "about 90 in 100, never 100" for three of one class against three of the class it is strong against.
   * The practice world is not there yet: its six pairs are between 46 and 100.
   */
  strongClassWins: [75, 98] as Range,

  /** TRIAL. The average of all skills of a level. content/classes/README.md says near 48, 50 and 53. */
  levelWins: { 1: [46.5, 49.5], 2: [48.5, 51.5], 3: [51.5, 55] } as Record<number, Range>,

  /** TRIAL. Any single skill, whatever its level. In the practice world they are between 42 and 58. */
  skillWins: [40, 60] as Range,

  /** TRIAL. How many more fights EX wins, on average. content/classes/README.md says about 2. */
  exWinsMore: [0.5, 3.5] as Range,

  /** From content/classes/README.md: EX on one skill never wins more than about this many more. */
  mostExWinsMore: 4,

  /** From content/classes/README.md: EX is the same skill with one extension. */
  exExtensions: 1,

  /** TRIAL. A new player's first creature, alone, against the wild creatures of region 1. The practice world: 49 to 76. */
  leastStarterWins: 40,

  /** From docs/design/battle.md section 3.5, which also says what a good team is and how it is played. */
  bossWins: [25, 42] as Range,

  /** TRIAL. The strong combinations that are put in on purpose. */
  combinations: {
    howMany: [3, 6] as Range,
    /** The skills one of them needs, over the whole team. */
    skills: [2, 6] as Range,
    /** The team with it, against the same team with other skills in their place. */
    wins: [57, 80] as Range,
  },

  /** TRIAL. The strongest of many random teams, against ordinary teams. In the practice world it wins about 88. */
  mostWinsOfAnyTeam: 93,

  /** TRIAL. How many of the 30 rare skills reach a whole team. "Usually" in content/classes/README.md; today 26. */
  leastRareOnWholeTeam: 16,

  /** TRIAL. How far the boss is from the start, against the practice world. docs/design/season-seed.md: "about as far". */
  bossMapsAway: [3, 5] as Range,
  bossStepsTimes: [0.75, 1.3] as Range,
  /** From docs/design/world.md section 1.2: close to that map's main entrance. In steps up, down, left and right. */
  mostStepsBossToEntrance: 3,

  /** TRIAL. The fights a day of walking gives in each region, against the practice world. */
  fightsADayTimes: [0.8, 1.25] as Range,

  /** TRIAL. The share of a map's tiles that must differ from the practice map in the same place. */
  leastNewTiles: 0.15,

  /** From docs/design/world.md section 6.5. */
  safePath: { regionOneTimesRegionTwo: 3, mostTilesInOnePieceOfRegionTwo: 3 },

  /** As many as the practice world has on a map today (apps/web/src/screens/worldLandmarks/). */
  landmarksOnAMap: [5, 9] as Range,

  /** A story is one or two short sentences (docs/design/creatures.md section 1.6). The longest today has 157 letters. */
  story: { mostSentences: 2, mostLetters: 200 },

  /** TRIAL. What Jasper's recipe needs to know about a rare picture, in letters (docs/design/rare-art-recipe.md). */
  pictureDescription: [40, 600] as Range,
} as const;

/** What each region may and may not have (docs/design/season-seed.md section 2, battle.md and creatures.md). */
export const RARE_SKILLS_OF_EACH_CLASS: Record<Region["id"], number> = { "region-1": 0, "region-2": 2, "locked-region": 3 };

/**
 * How many fights the computer plays. More fights are surer and slower. With these the whole check takes about a
 * minute on five cores.
 */
export const FIGHTS = {
  mixed: 16_000,
  circle: 800,
  starter: 1_000,
  /** Never fewer: docs/design/battle.md section 3.5. */
  boss: 1_500,
  combination: 1_000,
  /** Many random teams play a few fights each, and the best of them play many more. */
  teams: { howMany: 400, first: 20, best: 20, then: 300 },
};

/**
 * A result of a single skill, team or combination is partly luck. It breaks a limit only when it is outside by more
 * than this many times the usual luck, so a good world does not fail by chance. (One in 700 would, at 3.)
 */
export const LUCK = 3;

/** The check never uses every core, so the computer stays usable. */
export const CORES_LEFT_FREE = 3;
/** How many fights one core is handed at a time. */
export const FIGHTS_IN_ONE_GO = 40;
