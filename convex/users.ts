import { ConvexError, v } from "convex/values";
import { internalMutation } from "./_generated/server";
import { joining } from "./invites";

/**
 * Called by the login service when someone signs up. The player is made afterwards, in players.create, which asks for
 * the invite code. While nobody can join there is no login to be had either (#529).
 */
export const createUser = internalMutation({
  args: { method: v.object({ name: v.literal("usernamePassword"), profile: v.object({}) }) },
  returns: v.id("users"),
  handler: async (ctx) => {
    if (joining() === "closed") throw new ConvexError("New players cannot join right now.");
    return ctx.db.insert("users", {});
  },
});
