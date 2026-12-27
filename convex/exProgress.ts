import type { BodyPart } from "../packages/contracts/src/index.ts";
import type { Battle } from "../packages/game-rules/src/battle/battle.ts";
import { awardExForWin, STARTING_EX_SETTINGS } from "../packages/game-rules/src/ex/ex-progress.ts";
import type { Random } from "../packages/game-rules/src/random.ts";
import type { Doc, Id } from "./_generated/dataModel";
import type { MutationCtx } from "./_generated/server";

// EX progress on the server (card #59): what a win against wild creatures adds to the winning team's genes.
// The design is docs/design/breeding-ex.md section 2 (D-65); section numbers below point there.
//
// The rule itself, who earns, which gene and what happens at the line, is `awardExForWin` in
// packages/game-rules/src/ex/. This file only reads the player's creatures, hands them to the rule, and saves
// what it gives back. The one place that calls it is the end of a played battle, in convex/battles.ts.

/** What one creature's gene earned from one win, as the battle screen is told. */
export interface ExAwardView {
  /** The player's creature. It is the same id the battle shows it under. */
  creatureId: Id<"creatures">;
  /** The body part whose gene earned the points, and the skill on it. */
  part: BodyPart;
  skillId: string;
  /**
   * The points added to the gene. Usually the encounter's EX value. Fewer when the gene needed fewer to become
   * EX: points beyond that are not carried over (2.1).
   */
  points: number;
  /** The gene's points after the win, and the points a gene needs to become EX. */
  exPoints: number;
  exPointsNeeded: number;
  /** True when this win made the gene EX. */
  becameEx: boolean;
}

/** True when the creature is still this player's to train: it exists, it is theirs and they have not released it. */
const stillTheirs = (row: Doc<"creatures"> | null, player: Doc<"players">): row is Doc<"creatures"> =>
  row !== null && row.ownerId === player._id && row.releasedAt === undefined;

/**
 * Gives a player's team its EX points for one win against wild creatures, and saves them on the creatures.
 * Returns what each creature's gene earned. A creature that earned nothing is not listed.
 *
 * Call it once, in the same step that ends the fight as a win, and never for a loss, a fight the player ran
 * from, a fight ended by the daily reset or a PvP match (2.1).
 *
 * - `creatureIds` are the player's creatures that fought, in team order. Every one of them earns, including one
 *   that was knocked out (2.1). One that is gone by the end of the fight, released or no longer theirs, is
 *   left out, and the fight still ends.
 * - `exValue` is the encounter's EX value (2.2). Nothing is given when there is none, or it is not above zero.
 * - `random` is the fight's own run of numbers, carried on from where the battle left it. The caller saves how
 *   many were used.
 */
export async function awardExForFight(
  ctx: MutationCtx,
  player: Doc<"players">,
  win: { creatureIds: readonly Id<"creatures">[]; exValue: number | null; random: Random },
): Promise<ExAwardView[]> {
  const { creatureIds, exValue, random } = win;
  // A value the rule would refuse must never stop a fight from ending, so it gives nothing instead.
  if (exValue === null || !Number.isFinite(exValue) || exValue <= 0) return [];

  const rows = await Promise.all(creatureIds.map((id) => ctx.db.get(id)));
  const team = rows.filter((row) => stillTheirs(row, player));
  const settings = STARTING_EX_SETTINGS;
  const result = awardExForWin(
    team.map((row) => ({ id: row._id, genes: row.genes })),
    exValue,
    settings,
    random,
  );

  const told: ExAwardView[] = [];
  for (const { creatureId, part: partName, becameEx } of result.awards) {
    const row = team.find((one) => one._id === creatureId)!;
    const part = partName as BodyPart;
    const before = row.genes[part];
    // The gene as the rule left it. Only its points and its EX mark change: the skill on it stays.
    const { exPoints, ex } = result.team.find((one) => one.id === creatureId)!.genes[part];
    await ctx.db.patch(row._id, { genes: { ...row.genes, [part]: { skillId: before.skillId, ex, exPoints } } });
    told.push({
      creatureId: row._id,
      part,
      skillId: before.skillId,
      points: Math.max(0, exPoints - before.exPoints),
      exPoints,
      exPointsNeeded: settings.pointsNeeded,
      becameEx,
    });
  }
  return told;
}

// ---------------------------------------------------------------------------------------------------------------
// Where a fight's award is kept, so the battle screen can still be told after the fight is over
// ---------------------------------------------------------------------------------------------------------------
//
// STAND-IN for a saved field (shared shapes, card #33, Kristian). A fight's award needs a home on the fight's
// battle row, and that row has no field for it: the table is in convex/schema.ts and its stand-in shape in
// convex/battleShape.ts, and a change to either is Kristian's to approve. Until then the award rides inside the
// saved battle, which the database keeps whole, as `exAwards`. The battle rules never read it.
//
// When the field exists (`exAwards` on the `battles` table and on `savedBattleSchema`), `exAwardsOf` reads that
// field, the end of a fight in convex/battles.ts writes it, and the other two functions here go.

/** A saved battle with its fight's award kept on it. */
type BattleWithAwards = Battle & { exAwards?: ExAwardView[] };

/** The finished battle with its award kept on it. */
export function withExAwards(battle: Battle, exAwards: ExAwardView[]): Battle {
  const kept: BattleWithAwards = { ...battle, exAwards };
  return kept;
}

/** The battle exactly as the battle rules handed it back, without the award kept on it. */
export function withoutExAwards(battle: Battle): Battle {
  const { exAwards: _kept, ...asTheRulesLeftIt } = battle as BattleWithAwards;
  return asTheRulesLeftIt;
}

/** What the win of this battle's fight gave. Empty when it gave nothing, or the fight was not won. */
export const exAwardsOf = (saved: Pick<Doc<"battles">, "battle">): ExAwardView[] =>
  (saved.battle as BattleWithAwards).exAwards ?? [];
