import { z } from "zod";
import { MOST_BOOSTS } from "../packages/game-rules/src/capture/capture.ts";

// STAND-IN for a shared shape (card #33, Kristian). A capture try is new saved data, and the agreed shapes in
// packages/contracts do not have it yet. When Kristian adds it there, this file goes and everything reads the
// shape from packages/contracts. convex/schema.test.ts keeps the `captureAttempts` table in step with it.

/**
 * One try at capturing one wild creature of one won fight (card #54, docs/design/capture.md section 1).
 * It is saved when the roll is made and never changed. A wild creature that has a row here has had its one roll.
 *
 * The chance and the number rolled are NOT here, and are never saved anywhere: both can be worked out again
 * from the fight, and neither is ever sent to a browser.
 */
export const savedCaptureAttemptSchema = z
  .object({
    /** The fight on the map the creature was met in. */
    encounterId: z.string(),
    /** Whose try it was: the same player as on the fight. */
    playerId: z.string(),
    /** The wild creature's id inside the battle, as `wild` on the saved battle names it. One row at most for each. */
    wildId: z.string(),
    /** How many boosts the player added, from 0 to 3. */
    boosts: z.number().int().min(0).max(MOST_BOOSTS),
    /** The energy the try and its boosts cost together. It was taken whether or not the capture succeeded (section 3). */
    energySpent: z.number().int().min(0),
    /** True when the capture succeeded. */
    caught: z.boolean(),
    /** The creature it became in the player's collection. Set when the capture succeeded, and only then. */
    creatureId: z.string().optional(),
    triedAt: z.number(),
  })
  .refine((attempt) => attempt.caught === (attempt.creatureId !== undefined), {
    message: "A capture names the creature it made when it succeeded, and only then.",
  });
export type SavedCaptureAttempt = z.infer<typeof savedCaptureAttemptSchema>;
