import { v } from "convex/values";
import { LIFE_SKILL_IDS } from "../packages/contracts/src/index.ts";
import { levelFromXp } from "../packages/game-rules/src/levels.ts";
import { internalMutation } from "./_generated/server";
import { totalLevelOf } from "./unlocks";

/**
 * Help for trying things out on the test server (convex/README.md). Everything here is internal, so a browser cannot
 * call it, and it refuses on any server whose private settings do not say TEST_SERVER is "yes". The live one never does.
 */
function requireTestServer() {
  if (process.env.TEST_SERVER !== "yes") {
    throw new Error('This only works on the test server, where TEST_SERVER is set to "yes". Never set it on the live one.');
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
    requireTestServer();
    const [player, another] = (await ctx.db.query("players").collect()).filter((one) => one.displayName === displayName);
    if (!player) throw new Error(`There is no player called "${displayName}".`);
    if (another) throw new Error(`More than one player is called "${displayName}". Use one whose name nobody else has.`);

    const rows = await ctx.db
      .query("playerLifeSkills")
      .withIndex("by_player_skill", (q) => q.eq("playerId", player._id))
      .collect();
    const skills = LIFE_SKILL_IDS.map((lifeSkillId) => {
      const row = rows.find((one) => one.lifeSkillId === lifeSkillId);
      return { lifeSkillId, row, xp: row?.xp ?? 0 };
    });
    const levelOf = ({ xp }: { xp: number }) => levelFromXp(xp).level;
    const now = await totalLevelOf(ctx, player);
    if (!Number.isInteger(totalLevel) || totalLevel <= now) {
      throw new Error(`"${displayName}" is at total level ${now}. Give a whole number above that.`);
    }
    for (let total = now; total < totalLevel; total += 1) {
      const lowest = skills.reduce((a, b) => (levelOf(b) < levelOf(a) ? b : a));
      const { xpIntoLevel, xpForNextLevel } = levelFromXp(lowest.xp);
      if (xpForNextLevel === null) throw new Error(`Every skill is at its highest level at total level ${total}.`);
      lowest.xp += xpForNextLevel - xpIntoLevel;
    }
    for (const { lifeSkillId, row, xp } of skills) {
      if (row) await ctx.db.patch(row._id, { xp });
      else if (xp > 0) await ctx.db.insert("playerLifeSkills", { playerId: player._id, lifeSkillId, xp });
    }
    return { totalLevel: await totalLevelOf(ctx, player) };
  },
});
