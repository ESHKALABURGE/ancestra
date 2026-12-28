import { z } from "zod";

/**
 * One kind of error one person ran into (#511), so that we can fix it and get back to them. The same error again adds
 * to `times` and makes no new row. It never holds a password, a key, sign-in details or anything a player typed.
 */
export const savedErrorSchema = z.object({
  /** The login it happened to. The player is found through it, and there may be none yet. */
  userId: z.string(),
  /** Which part failed: the server, the connection to it, or the page itself. */
  part: z.enum(["server", "connection", "page"]),
  /** The screen the person was on, such as "world". */
  page: z.string().min(1),
  /** The server function that failed, such as "tasks:tick". Only when it was the server. */
  serverFunction: z.string().optional(),
  /** What kind of error it was, such as "TypeError". Never its words: see `names`. */
  kind: z.string(),
  /** Where in the code, newest call first. Names of functions and files of ours, never of a skill or a map. */
  places: z.array(z.string()),
  /** The number the server gave the failed request, to find it back in the server's own log. The latest one. */
  requestId: z.string().optional(),
  /** Which version of the website it was: the first letters of its commit. */
  siteVersion: z.string().optional(),
  /** The fight on the map, or the live match, that was going on. Its id only, which tells nothing by itself. */
  fightId: z.string().optional(),
  /**
   * Everything that can name a skill or a map (docs/design/season-seed.md section 4). Saved during the trial only.
   * Missing once the secret world is live, and whenever the setting for it is missing.
   */
  names: z
    .object({
      /** What the error said. */
      words: z.string().optional(),
      /** Where the player stood, in words. */
      map: z.string().optional(),
      /** The skills of the player's own team. */
      skillIds: z.array(z.string()),
    })
    .optional(),
  /** How often, and the first and the latest time, by the server's clock. */
  times: z.number().int().min(1),
  firstAt: z.number(),
  lastAt: z.number(),
});
export type SavedError = z.infer<typeof savedErrorSchema>;
