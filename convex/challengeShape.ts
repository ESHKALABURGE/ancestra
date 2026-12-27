import { z } from "zod";

// STAND-IN for a shared shape (card #33, Kristian). A challenge is new saved data, and the agreed shapes in
// packages/contracts do not have it yet. When Kristian adds it there, this file goes and everything
// reads the shape from packages/contracts. convex/schema.test.ts keeps the `challenges` table in step with it.

/**
 * One challenge between two players (docs/design/pvp.md section 2).
 *
 * It is saved when it is sent. While it is open it holds the offer on the table and who must answer it.
 * A declined, withdrawn or lapsed challenge is removed and leaves no record (2.3). An accepted one stays:
 * it is what the draft and the match start from (2.4).
 */
export const challengeSchema = z
  .object({
    /** The player who sent the challenge. */
    challengerId: z.string(),
    /** The player it was sent to. */
    challengedId: z.string(),
    /** How many creatures each player brings: 1, 2 or 3 (2.2). It never changes after the first offer (2.3). */
    size: z.number().int().min(1),
    /**
     * The energy each player puts in (2.2). While the challenge is open this is the offer on the table.
     * Once it is accepted this is the agreed wager, and that much is held from each player (2.4).
     */
    wager: z.number().int().min(0),
    state: z.enum(["open", "accepted"]),
    /** Open only: the player who must answer the offer on the table. It swaps with every counter (2.3). */
    awaitingId: z.string().optional(),
    /** Open only: the moment the offer on the table lapses (2.3). */
    answerBy: z.number().optional(),
    /** Accepted only: when it was accepted and both wagers were held (2.4). */
    acceptedAt: z.number().optional(),
  })
  .refine((challenge) => challenge.challengerId !== challenge.challengedId, "A challenge is between two different players.")
  .refine(
    (challenge) =>
      challenge.state === "open"
        ? (challenge.awaitingId === challenge.challengerId || challenge.awaitingId === challenge.challengedId) &&
          challenge.answerBy !== undefined &&
          challenge.acceptedAt === undefined
        : challenge.awaitingId === undefined && challenge.answerBy === undefined && challenge.acceptedAt !== undefined,
    "An open challenge says who must answer and by when. An accepted one says only when it was accepted.",
  );
export type Challenge = z.infer<typeof challengeSchema>;
