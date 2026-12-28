import cooking from "../content/skills/cooking.json";
import golf from "../content/skills/golf.json";
import running from "../content/skills/running.json";
import survival from "../content/skills/survival.json";
import tennis from "../content/skills/tennis.json";
import { type LifeSkillId, lifeSkillFileSchema, type Reward, type Task } from "../packages/contracts/src/index.ts";
import { TASK_REWARDS } from "./economy";

// The one place the server gets the real-life tasks from (docs/design/economy.md section 3). The tasks are in
// content/skills/ and what they pay is in content/economy.json. The browser never says what a tick pays.
const FILES = [running, tennis, golf, survival, cooking].map((file) => lifeSkillFileSchema.parse(file));

export type PaidTask = Task & Reward;

/** Every task with what it pays. A task without a reward stops the server from starting. */
export const TASKS: readonly PaidTask[] = FILES.flatMap(({ tasks }) =>
  tasks.map((task) => {
    if (!Object.hasOwn(TASK_REWARDS, task.id)) throw new Error(`No reward is set for the task "${task.id}"`);
    return { ...task, ...TASK_REWARDS[task.id] };
  }),
);

/** Undefined for a task that does not exist, and for one that was taken out of the game. */
export const findTask = (id: string) => TASKS.find((task) => task.id === id);

export const skillName = (id: LifeSkillId) => FILES.find((file) => file.id === id)!.name;
