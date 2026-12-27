import { z } from "zod";
import { bodyPart, geneSchema } from "../packages/contracts/src/index.ts";
import type { Battle, BattleEvent } from "../packages/game-rules/src/battle/battle.ts";
import { WILD_STYLES } from "../packages/game-rules/src/battle/wild-picker.ts";
import { MOST_WILD_CREATURES } from "../packages/game-rules/src/encounter/wild-group.ts";

// STAND-IN for a shared shape (card #33, Kristian). A battle in progress is new saved data, and the agreed
// shapes in packages/contracts do not have it yet. When Kristian adds it there, this file goes and everything
// reads the shape from packages/contracts. convex/schema.test.ts keeps the `battles` table in step with it.

/**
 * One battle the server holds for one fight on the map (card #103). It is saved when the battle starts and kept
 * after it ends, so the capture and EX steps can read what was fought.
 *
 * How the fight ended is NOT here. It has one home: `outcome` on the fight's own row in `encounters`.
 * A battle can be played only while that fight is still open.
 */
export const savedBattleSchema = z.object({
  /** The fight on the map this battle belongs to. A fight never has two battles. */
  encounterId: z.string(),
  /** Whose battle it is: the same player as on the fight. */
  playerId: z.string(),
  /**
   * The wild creatures met: drawn once from the encounter table when the battle starts, or, in a boss fight,
   * the group written out in the boss entry. `id` is the creature's id inside the battle. The style is what the
   * server plays it with, and is never sent to a browser.
   */
  wild: z
    .array(z.object({ id: z.string(), genes: z.record(bodyPart, geneSchema), style: z.enum(WILD_STYLES) }))
    .min(1)
    .max(MOST_WILD_CREATURES),
  /**
   * The sharpness of the table, or of the boss entry, as the battle started (docs/design/battle.md section 2.1).
   * Never sent to a browser.
   */
  sharpness: z.number().min(0).max(1),
  /**
   * In a boss fight (card #115), the `id` of the one creature in `wild` that is the boss. It can never be
   * captured (D-18); the others are its escorts, which can (D-63). Left out for a wild fight.
   */
  bossId: z.string().optional(),
  /**
   * The battle as it stands, exactly as the battle rules hand it back. Its shape has one home,
   * packages/game-rules/src/battle/state.ts, so it is kept whole and not spelled out again here.
   */
  battle: z.custom<Battle>(),
  /** Everything that has happened in the battle so far, oldest first. */
  events: z.array(z.custom<BattleEvent>()),
  /**
   * How many random numbers the fight has used so far, all from the seed on the fight's row. The next call
   * carries on from the next number, so a fight that is closed and reopened plays out exactly as one that is not.
   */
  randomDraws: z.number().int().min(0),
  /**
   * After a win: when the player chose to leave every wild creature they had not tried to capture (card #344,
   * docs/design/capture.md section 1). Left out until they do, and when they tried them all.
   */
  leftTheRestAt: z.number().optional(),
  /**
   * What a won fight gave the team's genes toward EX, one entry for each creature that earned (card #59,
   * docs/design/breeding-ex.md section 2). Left out until the fight is won, and for a win that gave nothing.
   */
  exAwards: z
    .array(
      z.object({
        creatureId: z.string(),
        part: bodyPart,
        skillId: z.string(),
        points: z.number().min(0),
        exPoints: z.number().min(0),
        exPointsNeeded: z.number().min(0),
        becameEx: z.boolean(),
      }),
    )
    .optional(),
});
export type SavedBattle = z.infer<typeof savedBattleSchema>;
