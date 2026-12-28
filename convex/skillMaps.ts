import { LIFE_SKILL_IDS, type LifeSkillId } from "../packages/contracts/src/index.ts";
import { levelFromXp, totalLevel } from "../packages/game-rules/src/levels.ts";
import { levelToOpen } from "../packages/game-rules/src/taskLimits.ts";
import type { Doc, Id } from "./_generated/dataModel";
import { query } from "./_generated/server";
import { QUESTS, TASKS } from "./lifeSkills";
import { findPlayer } from "./session";
import { UNLOCKS } from "./unlocks";

/** How far one player is in the six real-life skills. Nothing in it comes from what they logged, only from their XP. */
export interface PlayerSkillMap {
  playerId: Id<"players">;
  displayName: string;
  /** Whether this is the player who asks. */
  you: boolean;
  /** The total level. */
  total: number;
  lifeSkills: ({ id: LifeSkillId; xp: number } & ReturnType<typeof levelFromXp>)[];
  /** The tasks, goals and unlocks their levels reach, by id. Whether they ever did one of them is not said. */
  reached: string[];
}

/** Everyone's progress on the skill map, for every signed-in player: the asker first, then the others as they joined. */
export const everyone = query({
  args: {},
  handler: async (ctx): Promise<PlayerSkillMap[] | null> => {
    const me = await findPlayer(ctx);
    if (!me) return null;
    // Both tables whole, once: a handful of players with a row for each skill.
    const players = await ctx.db.query("players").collect();
    const rows = await ctx.db.query("playerLifeSkills").collect();
    const mapOf = (player: Doc<"players">): PlayerSkillMap => {
      const own = rows.filter((row) => row.playerId === player._id);
      const lifeSkills = LIFE_SKILL_IDS.map((id) => {
        const xp = own.find((row) => row.lifeSkillId === id)?.xp ?? 0;
        return { id, xp, ...levelFromXp(xp) };
      });
      const total = totalLevel(own.map((row) => row.xp), LIFE_SKILL_IDS.length);
      const levelIn = (id: LifeSkillId) => lifeSkills.find((skill) => skill.id === id)!.level;
      return {
        playerId: player._id,
        displayName: player.displayName,
        you: player._id === me._id,
        total,
        lifeSkills,
        reached: [
          ...TASKS.filter((task) => levelIn(task.lifeSkillId) >= levelToOpen(task)).map(({ id }) => id),
          ...QUESTS.filter((quest) => levelIn(quest.lifeSkillId) >= quest.opensAtLevel).map(({ id }) => id),
          ...Object.entries(UNLOCKS).flatMap(([id, unlock]) => (total >= unlock.level ? [id] : [])),
        ],
      };
    };
    return [me, ...players.filter((player) => player._id !== me._id)].map(mapOf);
  },
});
