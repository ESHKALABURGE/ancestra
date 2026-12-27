import { v } from "convex/values";
import { internalMutation } from "./_generated/server";

/** Called by the login service when someone signs up. The player is made afterwards, in players.create. */
export const createUser = internalMutation({
  args: { method: v.object({ name: v.literal("usernamePassword"), profile: v.object({}) }) },
  returns: v.id("users"),
  handler: (ctx) => ctx.db.insert("users", {}),
});
