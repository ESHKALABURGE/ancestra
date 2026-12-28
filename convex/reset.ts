import { internalMutation } from "./_generated/server";
import { moveToToday } from "./session";
import { openWorld } from "./theWorld";

/** Moves every player whose own reset time has passed on to their new day. */
export const endFinishedDays = internalMutation({
  args: {},
  handler: async (ctx) => {
    await openWorld();
    for (const player of await ctx.db.query("players").collect()) await moveToToday(ctx, player);
  },
});
