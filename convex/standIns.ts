import type { LifeSkillId, Reward, Task } from "../packages/contracts/src/index.ts";

/** STAND-INS. Nothing here is a decision. Each one is replaced by the card named beside it. */

// Until Jasper designs the real tasks (#13, #14, #76 to #78): one sample task per life skill.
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
];

// Until Jasper writes content/economy.json (#37). Five tasks make the "typical active day" of 100 energy (D-59).
const DAILY_REWARD: Reward = { xp: 50, energy: 20 };
export const rewardFor = (_task: Task): Reward => DAILY_REWARD;
