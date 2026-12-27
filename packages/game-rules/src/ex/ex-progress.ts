// EX progress: what a win against wild creatures adds to the winning team's genes.
// The rules are in docs/design/breeding-ex.md section 2 (D-65). Section numbers below point there.
import { randomIndex, type Random } from "../random";

export interface ExSettings {
  /** The points a gene needs to become EX (2.3). */
  pointsNeeded: number;
}

/**
 * Starting settings, to be tuned after playing (#138).
 * The target is about 20 wins per gene in the starting region (2.3), so with 100 points
 * needed, the starting region's encounters carry an EX value of 5.
 */
export const STARTING_EX_SETTINGS: ExSettings = { pointsNeeded: 100 };

export interface GeneProgress {
  exPoints: number;
  ex: boolean;
}

/** A creature on the winning team. `genes` is keyed by body part. */
export interface TeamMember {
  id: string;
  genes: Readonly<Record<string, GeneProgress>>;
}

export interface ExAward {
  creatureId: string;
  /** The body part whose gene earned the points. */
  part: string;
  becameEx: boolean;
}

export interface ExResult {
  team: TeamMember[];
  /** One entry per creature that earned points. A creature that earned nothing is not listed. */
  awards: ExAward[];
}

/**
 * Gives a winning team its EX points for one win against wild creatures.
 *
 * Call it only for a win against wild creatures: a loss and a PvP match give nothing (2.1).
 * Pass every creature on the team, including any that were knocked out.
 */
export function awardExForWin(
  team: readonly TeamMember[],
  exValue: number,
  settings: ExSettings,
  random: Random,
): ExResult {
  if (!(settings.pointsNeeded > 0)) throw new Error("The points a gene needs must be above zero.");
  if (!Number.isFinite(exValue) || exValue < 0) throw new Error("An EX value cannot be below zero.");

  const awards: ExAward[] = [];
  const after = team.map((member) => {
    // Parts are read in a fixed order, so the same seed always picks the same gene.
    const open = Object.keys(member.genes)
      .sort()
      .filter((part) => !member.genes[part].ex);
    // A creature whose genes are all EX earns nothing more (2.1).
    if (open.length === 0 || exValue === 0) return member;

    const part = open[randomIndex(random, open.length)];
    const points = member.genes[part].exPoints + exValue;
    const becameEx = points >= settings.pointsNeeded;
    awards.push({ creatureId: member.id, part, becameEx });
    return {
      ...member,
      genes: {
        ...member.genes,
        // Points beyond what the gene needs are not carried over (2.1).
        [part]: { exPoints: becameEx ? settings.pointsNeeded : points, ex: becameEx },
      },
    };
  });
  return { team: after, awards };
}
