import type { Region } from "../../packages/contracts/src/index.ts";

// Every limit the season check (#518) holds a new world against. It is the only file with these numbers in it.
//
// The rules themselves are in docs/design/season-seed.md, and in docs/process/season-session.md section 2. The numbers are agreed by all four in #507, so until then:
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

  /** TRIAL. How many more fights EX on one part wins, for each level of skill. The smallest and the most, on average. */
  exWinsMore: { 1: [0, 1], 2: [1, 3], 3: [2, 5] } as Record<number, Range>,

  /** EX makes the number of a common or uncommon skill at most this many times as big. A very small one may grow by 1. */
  exNumberTimes: 1.15,
  /** The one small extra of an uncommon EX: a round longer, a little mana, one Cleanse, or a small percent for a short time. */
  exSmallExtra: { rounds: 1, mana: 2, percent: 15, percentRounds: 2 },

  /** TRIAL. A new player's first creature, alone, against the wild creatures of region 1. The practice world: 49 to 76. */
  leastStarterWins: 40,

  /** From docs/design/battle.md section 3.5, which also says what a good team is and how it is played. */
  bossWins: [25, 42] as Range,
  /**
   * TRIAL. The awakened boss is a harder fight (docs/design/battle.md section 3.6), and no page says how hard. Here a late
   * team, with two rare parts on each creature and everything EX, wins as often as a good team beats the first boss, and
   * the good team wins less often than it does there.
   */
  awakenedWins: [25, 42] as Range,
  /**
   * TRIAL. A middle team, with one rare part on each creature and half of everything EX, wins at least this often against
   * the awakened boss. Without it a world could pass in which a player has to wait for a late team before trying at all.
   */
  leastAwakenedMiddleWins: 10,

  /** A helper of the first boss has one rare skill. TRIAL: one of the awakened boss has one or two. */
  helperRares: { first: [1, 1] as Range, awakened: [1, 2] as Range },
  /** None of the strongest skills of that step is on a helper of the first boss. */
  strongestNotOnHelpers: 2,

  /** What a class has against a boss: this many uncommon skills, of this many kinds. And how many classes can answer each of its tricks. */
  answers: { skills: 2, kinds: 2, classesForATrick: 3 },

  /** The six rare skills of the first step of a region: how far apart they may be, and how much better than an ordinary one. */
  firstStep: { mostApart: 6, leastOverOrdinary: 2 },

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

  /** TRIAL. How many of the 24 rare skills reach a whole team. "Usually" in content/classes/README.md; today 20. */
  leastRareOnWholeTeam: 13,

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

  /** TRIAL. What an artist needs to know about a picture, in letters. */
  pictureDescription: [40, 600] as Range,
} as const;

/**
 * In how many steps the rare skills of each region open. Every step has six, one of each class (docs/design/world.md
 * section 6.2). The levels are in content/economy.json.
 */
export const RARE_STEPS: Record<Region["id"], number> = { "region-1": 0, "region-2": 2, "locked-region": 2 };
/** How many classes live on a map (docs/decisions/2027-01-01-every-map-has-its-own-creatures.md). */
export const CLASSES_AT_HOME = 2;

/**
 * How many fights the computer plays. More fights are surer and slower. With these the whole check takes some minutes
 * on five cores. Most of that is the boss, because a player thinks ahead there.
 */
export const FIGHTS = {
  mixed: 16_000,
  circle: 800,
  starter: 1_000,
  /** Never fewer: docs/design/battle.md section 3.5. */
  boss: 1_500,
  combination: 1_000,
  /** For each of the four ultra skills. */
  ultra: 1_000,
  /** Many random teams play a few fights each, and the best of them play many more. */
  teams: { howMany: 400, first: 20, best: 20, then: 300 },
};

/** `npm run season bosses` plays fewer, for a quick look at a boss that is still being changed. Only the full check counts. */
export const QUICK_BOSS_FIGHTS = 300;

/**
 * A result of a single skill, team or combination is partly luck. It breaks a limit only when it is outside by more
 * than this many times the usual luck, so a good world does not fail by chance. (One in 700 would, at 3.)
 */
export const LUCK = 3;

/** The check never uses every core, so the computer stays usable. SEASON_CORES asks for fewer still. */
export const CORES_LEFT_FREE = 3;
/** How many fights one core is handed at a time. */
export const FIGHTS_IN_ONE_GO = 40;
