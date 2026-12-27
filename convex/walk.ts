import { ConvexError, v } from "convex/values";
import { takeStep, type Refusal } from "../packages/game-rules/src/walking.ts";
import { findMap, findRegion } from "../packages/game-rules/src/worldMap.ts";
import { mutation, query } from "./_generated/server";
import { asOfToday, findPlayer, playerForChange, recordEnergy } from "./session";
import { WALKING } from "./standIns";
import { WORLD } from "./world";

/** The map the signed-in player stands on. */
export const here = query({
  args: {},
  handler: async (ctx) => {
    const saved = await findPlayer(ctx);
    if (!saved) return null;
    const { position, energy, movesLeft } = asOfToday(saved, Date.now());
    const { entrance, boss } = findMap(WORLD, position);
    return {
      position,
      canMove: movesLeft > 0 || energy > 0,
      movesLeft,
      regionLabel: findRegion(WORLD, position.region)!.label,
      entrance,
      boss: boss?.tile ?? null,
    };
  },
});

const REFUSALS: Record<Refusal, string> = {
  edge: "That is the edge of the map.",
  "no-energy": "You are out of energy. Tick a task to earn more.",
};

/** One step. The browser only sends a direction. */
export const move = mutation({
  args: { direction: v.union(v.literal("up"), v.literal("down"), v.literal("left"), v.literal("right")) },
  handler: async (ctx, { direction }) => {
    const player = await playerForChange(ctx);
    const step = takeStep(player, direction, WALKING);
    if (!step.ok) throw new ConvexError(REFUSALS[step.reason]);
    const { position, energy, movesLeft } = step.walker;
    await ctx.db.patch(player._id, { position, energy, movesLeft });
    await recordEnergy(ctx, player, { spent: step.energySpent });
  },
});
