import type { LifeSkillId, Reward, Rhythm, Task } from "../packages/contracts/src/index.ts";
import type { RolloverSettings } from "../packages/game-rules/src/period.ts";
import type { WalkSettings } from "../packages/game-rules/src/walking.ts";

/** STAND-INS. Nothing here is a decision. Each one is replaced by the card named beside it. */

// Until Jasper designs the real tasks (#13, #14, #76 to #78): one sample daily task per life skill,
// and one weekly and one monthly task to try the longer resets with.
const sample = (lifeSkillId: LifeSkillId, name: string): Task => ({
  id: `sample-${lifeSkillId}`,
  lifeSkillId,
  activity: "Sample",
  label: `Sample ${name} task`,
  rhythm: "daily",
});
export const TASKS: Task[] = [
  sample("running", "running"),
  sample("tennis", "tennis"),
  sample("golf", "golf"),
  sample("survival", "survival"),
  sample("cooking", "cooking"),
  { ...sample("running", "weekly running"), id: "sample-running-weekly", rhythm: "weekly" },
  { ...sample("running", "monthly running"), id: "sample-running-monthly", rhythm: "monthly" },
];

// Until Jasper writes content/economy.json (#37). Five tasks make the "typical active day" of 100 energy (D-59).
// Weekly and monthly tasks pay XP only (D-52).
const REWARDS: Record<Rhythm, Reward> = {
  daily: { xp: 50, energy: 20 },
  weekly: { xp: 100, energy: 0 },
  monthly: { xp: 200, energy: 0 },
};
export const rewardFor = (task: Task): Reward => REWARDS[task.rhythm];

// Until Jasper sets when weekly and monthly tasks reopen: Mondays, and the 1st of the month.
export const ROLLOVER: RolloverSettings = { weekStartsOn: 1, monthStartsOn: 1 };

// Kristian's proposal to Jasper (D-69), until Jasper writes content/economy.json (#37).
export const WALKING: WalkSettings = { movesPerEnergy: 5 };
