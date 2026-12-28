import type { emptyGame } from "./test.setup";

/**
 * Takes back the match the last pick has just begun, so its draft is complete and has no match.
 *
 * The last pick begins the match by itself (card #328), so this happens only to a draft that was completed
 * before that was built. `matches.start` still begins a match for one of those, and these tests keep it honest.
 */
export const asIfStillWaiting = (t: ReturnType<typeof emptyGame>) =>
  t.run(async (ctx) => {
    const newest = await ctx.db.query("matches").order("desc").first();
    if (!newest || newest.result) throw new Error("There is no match that has just begun.");
    await ctx.db.delete(newest._id);
  });
