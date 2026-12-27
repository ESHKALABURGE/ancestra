import { z } from "zod";

// STAND-IN for two shared shapes (card #33, Kristian). Who is online is new saved data, and the agreed shapes in
// packages/contracts do not have it yet. When it is added there, this file goes and everything reads the shapes from
// packages/contracts. convex/schema.test.ts keeps the two tables in step with it.

/** Whether one player is online, as the screens show it. One row for each player; it changes only when they come or go. */
export const presenceSchema = z.object({ playerId: z.string(), online: z.boolean() });
export type Presence = z.infer<typeof presenceSchema>;

/** When one player's browser last said it has the game open, in milliseconds. One row for each player. No screen reads it. */
export const heartbeatSchema = z.object({ playerId: z.string(), seenAt: z.number() });
export type Heartbeat = z.infer<typeof heartbeatSchema>;
