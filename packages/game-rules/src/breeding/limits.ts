// Breeding limits, nests and the hatch timer: whether two creatures may breed, how long their egg takes,
// and the one word a player sees for the mutation chance.
// The rules are in docs/design/breeding-ex.md section 3 (settles #56). Section numbers below point there.
//
// Nothing here knows about the database. The server looks the creatures up, checks they belong to the
// player, and passes in what these rules need. The numbers live with the server's breeding settings.

export interface BreedingSettings {
  /** How many times one creature can be a parent in its life (3.1). */
  breedsPerCreature: number;
  /** How many nests a player has. Each holds one egg (3.3). */
  nests: number;
  /** How long an egg takes when all ten of the parents' genes are of the commonest level, in hours (3.4). */
  hatchHoursCommonest: number;
  /** How long an egg takes when all ten of the parents' genes are of the rarest level, in hours (3.4). */
  hatchHoursRarest: number;
  /**
   * The number of the rarest level, where 1 is the commonest (3.4).
   * Null while the levels do not exist: every egg then takes the commonest time.
   */
  rarestLevel: number | null;
  /** The mutation chance per part from which the player is told "Medium" in place of "Low" (3.2). */
  mutationMediumFrom: number;
  /** The mutation chance per part from which the player is told "High" (3.2). */
  mutationHighFrom: number;
}

/** What the rules need to know about one of the two creatures. */
export interface BreedingCandidate {
  id: string;
  /** How many times it has bred so far (3.1). */
  breedCount: number;
  /** True once its player has let it go (3.6). */
  released: boolean;
}

/** What the rules need to know about the player who wants to breed. */
export interface BreederState {
  /** How many of their nests hold an egg, hatched or not (3.3). */
  eggsInNests: number;
  /** The energy they have right now. */
  energy: number;
  /** What breeding costs (3.5). The amount is set in the economy file, not here. */
  energyCost: number;
}

/** Each reason two creatures may not breed. The server turns it into a sentence for the player. */
export type BreedRefusal = "sameCreature" | "released" | "noBreedsLeft" | "noFreeNest" | "cannotPay";

/** The one word a player sees for the mutation chance. The number stays hidden (3.2). */
export type MutationWord = "Low" | "Medium" | "High";

/** How many more times a creature can be a parent: "3 of 5 left" (3.1). Never below zero. */
export function breedsLeft(breedCount: number, settings: BreedingSettings): number {
  checkSettings(settings);
  if (!(breedCount >= 0)) throw new Error("A breed count cannot be below zero.");
  return Math.max(0, settings.breedsPerCreature - breedCount);
}

/** How many of a player's nests are free (3.3). Never below zero. */
export function freeNests(eggsInNests: number, settings: BreedingSettings): number {
  checkSettings(settings);
  if (!(eggsInNests >= 0)) throw new Error("A player cannot have fewer than no eggs.");
  return Math.max(0, settings.nests - eggsInNests);
}

/**
 * Why these two creatures may not breed right now, or null when they may.
 *
 * Any two creatures can breed (D-27): relatives too, and a creature that is already a parent of an egg
 * in another nest (3.3). What stops a breed is only: the same creature twice, a released creature (3.6),
 * a creature with no breeds left (3.1), no free nest (3.3), or too little energy (3.5).
 * The first reason that applies, in that order, is the one returned.
 */
export function breedRefusal(
  first: BreedingCandidate,
  second: BreedingCandidate,
  player: BreederState,
  settings: BreedingSettings,
): BreedRefusal | null {
  checkSettings(settings);
  if (!(player.energyCost >= 0)) throw new Error("The energy cost of breeding cannot be below zero.");
  if (first.id === second.id) return "sameCreature";
  if (first.released || second.released) return "released";
  if (breedsLeft(first.breedCount, settings) === 0 || breedsLeft(second.breedCount, settings) === 0) return "noBreedsLeft";
  if (freeNests(player.eggsInNests, settings) === 0) return "noFreeNest";
  if (player.energy < player.energyCost) return "cannotPay";
  return null;
}

/**
 * How many hours an egg takes to hatch (3.4).
 *
 * `parentGeneLevels` is the rarity level of each of the two parents' ten genes, where 1 is the commonest.
 * All commonest gives the shortest time, all rarest the longest, and in between it is in proportion.
 * It reads only the parents' genes, which the player can see, so the timer never gives away the egg.
 * While the levels do not exist (`rarestLevel` is null) every egg takes the shortest time.
 */
export function hatchHours(parentGeneLevels: readonly number[], settings: BreedingSettings): number {
  checkSettings(settings);
  const { hatchHoursCommonest, hatchHoursRarest, rarestLevel } = settings;
  if (rarestLevel === null || rarestLevel === 1 || parentGeneLevels.length === 0) return hatchHoursCommonest;

  let rareShare = 0;
  for (const level of parentGeneLevels) {
    if (!(level >= 1 && level <= rarestLevel)) throw new Error(`A rarity level must be from 1 to ${rarestLevel}.`);
    rareShare += (level - 1) / (rarestLevel - 1);
  }
  rareShare /= parentGeneLevels.length;
  return hatchHoursCommonest + (hatchHoursRarest - hatchHoursCommonest) * rareShare;
}

/** The word a player sees for a mutation chance per part (3.2). `chance` comes from `mutationChance`. */
export function mutationWord(chance: number, settings: BreedingSettings): MutationWord {
  checkSettings(settings);
  if (!(chance >= 0 && chance <= 1)) throw new Error("A mutation chance must be from 0 to 1.");
  // Chances are sums of small fractions, so one that should land exactly on a line can fall a hair short of it.
  const reaches = (line: number) => chance >= line - 1e-9;
  if (reaches(settings.mutationHighFrom)) return "High";
  if (reaches(settings.mutationMediumFrom)) return "Medium";
  return "Low";
}

function checkSettings(settings: BreedingSettings): void {
  const wholeAndAboveZero = (count: number) => Number.isInteger(count) && count > 0;
  if (!wholeAndAboveZero(settings.breedsPerCreature)) throw new Error("The breed limit must be a whole number above zero.");
  if (!wholeAndAboveZero(settings.nests)) throw new Error("The number of nests must be a whole number above zero.");
  if (!(settings.hatchHoursCommonest > 0 && settings.hatchHoursRarest >= settings.hatchHoursCommonest)) {
    throw new Error("The hatch times must be above zero, and the rarest cannot be shorter than the commonest.");
  }
  if (settings.rarestLevel !== null && !wholeAndAboveZero(settings.rarestLevel)) {
    throw new Error("The rarest level must be a whole number above zero, or null while there are no levels.");
  }
  const { mutationMediumFrom, mutationHighFrom } = settings;
  if (!(mutationMediumFrom >= 0 && mutationHighFrom >= mutationMediumFrom && mutationHighFrom <= 1)) {
    throw new Error('The lines for "Medium" and "High" must be from 0 to 1, with "High" not below "Medium".');
  }
}
