import { v } from "convex/values";
import { internalMutation } from "./_generated/server";
import { testingHelpOn } from "./testingHelp";
import { giveXpUpTo } from "./testTools";
import { totalLevelOf } from "./unlocks";

/**
 * Help for trying things out from the command line (convex/README.md). The buttons for it are in
 * convex/testTools.ts. Everything here is internal, so a browser cannot call it, and
 * it refuses where the help for testing is off (convex/testingHelp.ts).
 */
function requireTestingHelp() {
  if (!testingHelpOn()) {
    throw new Error('This only works while the game is being tried out (convex/testingHelp.ts).');
  }
}

/**
 * Gives a player just enough XP to reach a total level, so what it opens can be tried without weeks of tasks:
 *   npx convex run testServer:raiseLevel '{"displayName": "Tala", "totalLevel": 40}'
 * The lowest skill goes up first, one level at a time. XP the player already has is kept, so this never lowers a level:
 * to try losing one, tick a task before running this and remove it afterwards.
 */
export const raiseLevel = internalMutation({
  args: { displayName: v.string(), totalLevel: v.number() },
  handler: async (ctx, { displayName, totalLevel }): Promise<{ totalLevel: number }> => {
    requireTestingHelp();
    const [player, another] = (await ctx.db.query("players").collect()).filter((one) => one.displayName === displayName);
    if (!player) throw new Error(`There is no player called "${displayName}".`);
    if (another) throw new Error(`More than one player is called "${displayName}". Use one whose name nobody else has.`);

    const now = await totalLevelOf(ctx, player);
    if (!Number.isInteger(totalLevel) || totalLevel <= now) {
      throw new Error(`"${displayName}" is at total level ${now}. Give a whole number above that.`);
    }
    await giveXpUpTo(ctx, player, totalLevel);
    return { totalLevel: await totalLevelOf(ctx, player) };
  },
});
