import cookingQuests from "../content/quests/cooking.json";
import golfQuests from "../content/quests/golf.json";
import runningQuests from "../content/quests/running.json";
import strengthQuests from "../content/quests/strength.json";
import survivalQuests from "../content/quests/survival.json";
import tennisQuests from "../content/quests/tennis.json";
import cooking from "../content/skills/cooking.json";
import golf from "../content/skills/golf.json";
import running from "../content/skills/running.json";
import strength from "../content/skills/strength.json";
import survival from "../content/skills/survival.json";
import tennis from "../content/skills/tennis.json";
import { type LifeSkillId, lifeSkillFileSchema, type Quest, questFileSchema, type Reward, type Task } from "../packages/contracts/src/index.ts";
import { QUEST_REWARDS, TASK_REWARDS } from "./economy";

// The one place the server gets the real-life tasks and quests from (docs/design/economy.md section 3). They are in
// content/skills/ and content/quests/, and what they pay is in content/economy.json. The browser never says what a
// tick pays.
const FILES = [running, tennis, golf, survival, cooking, strength].map((file) => lifeSkillFileSchema.parse(file));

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

export type PaidQuest = Quest & { xp: number };

const QUEST_FILES = [runningQuests, tennisQuests, golfQuests, survivalQuests, cookingQuests, strengthQuests].map((file) => questFileSchema.parse(file));

/** Every quest with the XP it pays. A quest without a reward stops the server from starting. */
export const QUESTS: readonly PaidQuest[] = QUEST_FILES.flatMap(({ quests }) =>
  quests.map((quest) => {
    if (!Object.hasOwn(QUEST_REWARDS, quest.id)) throw new Error(`No reward is set for the quest "${quest.id}"`);
    return { ...quest, xp: QUEST_REWARDS[quest.id] };
  }),
);

/** Undefined for a quest that does not exist, and for one that was taken out of the game. */
export const findQuest = (id: string) => QUESTS.find((quest) => quest.id === id);

export const skillName = (id: LifeSkillId) => FILES.find((file) => file.id === id)!.name;
