import { z } from "zod";

// STAND-IN for a shared shape (card #33, Kristian). A draft is new saved data, and the agreed shapes in
// packages/contracts do not have it yet. When Kristian adds it there, this file goes and everything
// reads the shape from packages/contracts. convex/schema.test.ts keeps the `drafts` table in step with it.

const side = z.enum(["A", "B"]);

/**
 * The team draft of one accepted challenge (docs/design/pvp.md section 2.5).
 *
 * It is saved when the draft begins and kept afterwards. A complete draft is what the match starts from.
 * A forfeited draft is the record of who forfeited: its challenge is removed, so this row is all that is left.
 */
export const draftSchema = z
  .object({
    /** The accepted challenge this draft belongs to. A challenge never has two drafts. */
    challengeId: z.string(),
    /** The result of the coin flip, made once when the draft begins and never changed (2.5). */
    playerAId: z.string(),
    playerBId: z.string(),
    /**
     * How many creatures each player brings, and the energy held from EACH of them. Both were fixed when the
     * challenge was accepted (2.3, 2.4) and are copied here when the draft begins, because the challenge is
     * removed when a draft is forfeited.
     */
    size: z.number().int().min(1),
    wager: z.number().int().min(0),
    /** Every pick so far, in the order they were made. A pick is final. */
    picks: z.array(z.object({ side, creatureId: z.string(), pickedAt: z.number() })),
    state: z.enum(["going", "complete", "forfeited"]),
    /** When the draft began. */
    beganAt: z.number(),
    /** Going only: the moment the pick being waited for must be made by (2.5). */
    pickBy: z.number().optional(),
    /** Complete only: when the last pick was made. */
    completedAt: z.number().optional(),
    /**
     * Forfeited only: who forfeited and why, and when it was saved. Usually one player. Both when they
     * forfeited at the same moment, for example a 1v1 where neither picked in time.
     */
    forfeit: z
      .object({
        by: z.array(z.object({ side, reason: z.enum(["missedPick", "left", "cannotField"]) })).min(1).max(2),
        at: z.number(),
      })
      .optional(),
  })
  .refine((draft) => draft.playerAId !== draft.playerBId, "A draft is between two different players.")
  .refine(
    (draft) => side.options.every((each) => draft.picks.filter((pick) => pick.side === each).length <= draft.size),
    "A player picks at most as many creatures as the match size.",
  )
  .refine(
    (draft) => new Set(draft.picks.map((pick) => pick.creatureId)).size === draft.picks.length,
    "A creature is picked at most once.",
  )
  .refine(
    (draft) => !draft.forfeit || new Set(draft.forfeit.by.map((each) => each.side)).size === draft.forfeit.by.length,
    "A player forfeits a draft at most once.",
  )
  .refine((draft) => {
    const full = draft.picks.length === draft.size * 2;
    const has = { pickBy: draft.pickBy !== undefined, completedAt: draft.completedAt !== undefined, forfeit: draft.forfeit !== undefined };
    if (draft.state === "going") return !full && has.pickBy && !has.completedAt && !has.forfeit;
    if (draft.state === "complete") return full && !has.pickBy && has.completedAt && !has.forfeit;
    return !has.pickBy && !has.completedAt && has.forfeit;
  }, "A draft that is going says when the next pick is due. A complete one has every pick and says when it was completed. A forfeited one says who forfeited.");
export type Draft = z.infer<typeof draftSchema>;
