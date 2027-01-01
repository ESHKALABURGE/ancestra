import { z } from "zod";
import { bodyPart } from "../packages/contracts/src/index.ts";

// STAND-IN for a shared shape (card #33, Kristian). An egg is new saved data, and the agreed shapes in
// packages/contracts do not have it yet. When Kristian adds it there, this file goes and everything
// reads the shape from packages/contracts. convex/schema.test.ts keeps the `eggs` table in step with it.

/**
 * One egg in one of a player's nests (docs/design/breeding-ex.md section 3.3).
 * It is saved when breeding starts and removed when the player collects the creature that hatched from it.
 */
export const eggSchema = z.object({
  ownerId: z.string(),
  /** Which of the player's nests it is in, counted from 1. */
  nest: z.number().int().min(1),
  /** The two parents, in the order the player chose them. Always exactly two. */
  parentIds: z.tuple([z.string(), z.string()]),
  /** The skill the offspring will carry on each body part. Worked out when breeding starts and never changed (3.3). */
  genes: z.record(bodyPart, z.string()),
  /** The seed every dice roll for these genes came from, so the result can be checked and never rolled again. */
  seed: z.number(),
  /** When the egg hatches. From then on the player can collect it. */
  hatchesAt: z.number(),
  /** The creatures that were fed to it (1.6). Left out when there were none. */
  fedIds: z.array(z.string()).optional(),
  /** The echo that gave it its chance of an ultra skill (1.8). Both parents are then the player's own creature. Left out for two creatures. */
  echoId: z.string().optional(),
  /** A rare skill its owner may take in the place of the one on this part, or pass, when they collect it (1.6). */
  offer: z.object({ part: bodyPart, skillId: z.string() }).optional(),
});
export type Egg = z.infer<typeof eggSchema>;
