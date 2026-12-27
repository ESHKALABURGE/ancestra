import { ConvexError } from "convex/values";
import { mutation, type MutationCtx } from "./_generated/server";
import { MUST_BE_PLAYED, mustBePlayed } from "./battles";
import { finishFight, openFight } from "./fightEnd";
import { playerForChange } from "./session";
import { standInBattle } from "./standIns";

async function myFight(ctx: MutationCtx) {
  const player = await playerForChange(ctx);
  const fight = await openFight(ctx, player._id);
  if (!fight) throw new ConvexError("There is no fight to finish.");
  return { player, fight };
}

/** STAND-IN for the battle: fights it at once. Justin's battle screens and rules replace this. */
export const fight = mutation({
  args: {},
  handler: async (ctx) => {
    const { player, fight } = await myFight(ctx);
    // The stand-in is only for a fight with nothing real to fight yet: no encounter table for it, or no classes.
    // Once a real battle can be made (convex/battles.ts), winning at once here would be a free win, so it is refused.
    if (await mustBePlayed(ctx, fight)) throw new ConvexError(MUST_BE_PLAYED);
    const result = standInBattle();
    await finishFight(ctx, player, fight, result, "played");
    return result;
  },
});

/** Leaves a fight for the price of a few moves. */
export const runAway = mutation({
  args: {},
  handler: async (ctx) => {
    const { player, fight } = await myFight(ctx);
    await finishFight(ctx, player, fight, "fled", "played");
  },
});
