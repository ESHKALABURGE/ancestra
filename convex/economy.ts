import file from "../content/economy.json";
import { economySchema } from "../packages/contracts/src/index.ts";

// The amounts live only in content/economy.json (D-47).
// A file that breaks a rule stops the server from starting, so a wrong number never reaches a player.
const economy = economySchema.parse(file);

/** What everything costs in energy. */
export const ENERGY_COSTS = economy.energyCosts;

/** The total level that opens each thing (docs/decisions/2026-12-27-total-level-unlocks.md). */
export const TOTAL_LEVEL_UNLOCKS = economy.totalLevelUnlocks;

/** What each real-life task pays, by task id. Use TASKS in convex/lifeSkills.ts, which puts it next to the task. */
export const TASK_REWARDS = economy.taskRewards;

/** The XP of each quest, by quest id. Use QUESTS in convex/lifeSkills.ts. */
export const QUEST_REWARDS = economy.questRewards;

/** What the test tools give, on the test server only (testTools.ts). */
export const TEST_TOOLS = economy.testTools;
