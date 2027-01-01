// The rules for real-life tasks and quests that need more than one task or more than one file (docs/design/economy.md section 3).
import type { Economy, LifeSkillFile, QuestFile, Task } from "../packages/contracts/src/index.ts";

/** Whole weeks that fit in the shortest month. */
const WEEKS_IN_A_MONTH = 4;

/** The level at which the first quest of every skill opens. */
const FIRST_QUEST_LEVEL = 2;
const levelOf = (task: Task) => task.opensAtLevel ?? 1;
const sameBranch = (a: Task, b: Task) => a.activity === b.activity && a.branch === b.branch;

/** What is wrong with a weekly or monthly task, in the skill it belongs to. */
function goalProblems(goal: Task, tasks: Task[]): string[] {
  const daily = tasks.filter((task) => task.rhythm === "daily");
  const unknown = (goal.counts ?? []).filter((id) => !daily.some((task) => task.id === id));
  if (unknown.length) return unknown.map((id) => `counts "${id}", which is not a daily task of this skill`);
  const counted = daily.filter((task) => goal.counts?.includes(task.id) ?? true);
  const problems: string[] = [];
  // Changing a day into a harder step may not take the day away from the goal.
  for (const task of daily) {
    const easier = counted.find((one) => sameBranch(one, task) && levelOf(one) < levelOf(task));
    if (easier && !counted.includes(task)) problems.push(`counts "${easier.id}", so it also has to count the harder "${task.id}"`);
  }
  if (!counted.some((task) => levelOf(task) <= levelOf(goal))) problems.push("opens before any task it counts");
  // With a limit on every branch it counts, there are only so many days it can ever reach.
  const branches = counted.filter((task, index) => counted.findIndex((other) => sameBranch(other, task)) === index);
  const inAWeek = Math.min(7, branches.reduce((days, { perWeek = 7 }) => days + perWeek, 0));
  const most = goal.rhythm === "weekly" ? inAWeek : inAWeek * WEEKS_IN_A_MONTH;
  if (goal.days !== undefined && goal.days > most) problems.push(`asks for ${goal.days} days, and only ${most} can count`);
  return problems;
}

export function taskProblems(skills: { path: string; data: LifeSkillFile }[], economy?: Economy): string[] {
  const problems: string[] = [];
  for (const { path, data } of skills) {
    // Everyone starts at level 1, so every activity needs something to tick there.
    const openFromTheStart = new Set(data.tasks.filter((task) => levelOf(task) === 1).map((task) => task.activity));
    for (const activity of new Set(data.tasks.map((task) => task.activity))) {
      if (!openFromTheStart.has(activity)) problems.push(`${path}: "${activity}" has no task that is open from level 1`);
    }
    for (const task of data.tasks) {
      const isDaily = task.rhythm === "daily";
      if (!isDaily && task.branch !== undefined) problems.push(`${path}: task "${task.id}": only a daily task can have a branch`);
      if (!isDaily && task.perWeek !== undefined) problems.push(`${path}: task "${task.id}": only a daily task can have perWeek`);
      if (!isDaily && task.throughTheDay) problems.push(`${path}: task "${task.id}": only a daily task can have throughTheDay`);
      // The limit is one for the whole branch, so its tasks cannot say different things.
      const first = data.tasks.find((other) => other.rhythm === "daily" && sameBranch(other, task))!;
      if (isDaily && first.perWeek !== task.perWeek) {
        problems.push(`${path}: task "${task.id}": perWeek must be the same as on "${first.id}", which is in the same branch`);
      }
      if (isDaily && task.days !== undefined) problems.push(`${path}: task "${task.id}": a daily task cannot have days`);
      if (!isDaily && task.days === undefined) problems.push(`${path}: task "${task.id}": a ${task.rhythm} task has to say how many days`);
      if (isDaily && task.counts) problems.push(`${path}: task "${task.id}": only a weekly or monthly task can have counts`);
      if (!isDaily) problems.push(...goalProblems(task, data.tasks).map((problem) => `${path}: task "${task.id}": ${problem}`));
    }
  }
  // Without the economy file, or without any skill file, there is nothing to compare.
  if (!economy || !skills.length) return problems;
  const rewards = economy.taskRewards;

  const ids = new Set(skills.flatMap(({ data }) => data.tasks.map((task) => task.id)));
  for (const id of Object.keys(rewards)) {
    if (!ids.has(id)) problems.push(`economy.json: taskRewards.${id}: no file in skills/ has this task`);
  }
  for (const { path, data } of skills) {
    for (const task of data.tasks) {
      if (!Object.hasOwn(rewards, task.id)) {
        problems.push(`${path}: task "${task.id}" has no reward in economy.json, under taskRewards`);
        continue;
      }
      const { xp, energy } = rewards[task.id];
      if (task.rhythm !== "daily") {
        if (energy) problems.push(`economy.json: taskRewards.${task.id}: only daily tasks pay energy (D-52)`);
        continue;
      }
      // One tick counts for each activity a day, so a task that opens later has to be worth switching to.
      // Branches are side by side, so a step is only compared with the earlier ones of its own branch.
      const better = data.tasks.find(
        (other) =>
          other.rhythm === "daily" &&
          sameBranch(other, task) &&
          levelOf(other) < levelOf(task) &&
          Object.hasOwn(rewards, other.id) &&
          rewards[other.id].xp >= xp,
      );
      if (better) problems.push(`economy.json: taskRewards.${task.id}: must pay more XP than "${better.id}", which opens earlier`);
      const stronger = data.tasks.find(
        (other) =>
          other.rhythm === "daily" &&
          sameBranch(other, task) &&
          levelOf(other) < levelOf(task) &&
          Object.hasOwn(rewards, other.id) &&
          rewards[other.id].energy > energy,
      );
      if (stronger) problems.push(`economy.json: taskRewards.${task.id}: may not pay less energy than "${stronger.id}", which opens earlier`);
    }
  }
  return problems;
}

export function questProblems(files: { path: string; data: QuestFile }[], economy?: Economy): string[] {
  const problems: string[] = [];
  for (const { path, data } of files) {
    for (const quest of data.quests) {
      if (quest.lifeSkillId !== data.id) problems.push(`${path}: quest "${quest.id}" belongs to "${quest.lifeSkillId}"`);
    }
    // The first one is something to reach on the first day or two. At level 1 it would lift a new player by itself.
    if (Math.min(...data.quests.map((quest) => quest.opensAtLevel)) !== FIRST_QUEST_LEVEL) problems.push(`${path}: the first quest has to open at level ${FIRST_QUEST_LEVEL}`);
    const goals = data.quests.filter((quest) => quest.goal);
    if (goals.length > 1) problems.push(`${path}: a skill has one goal, not ${goals.length}: ${goals.map((quest) => `"${quest.id}"`).join(", ")}`);
  }
  if (!economy || !files.length) return problems;
  const rewards = economy.questRewards;
  const ids = new Set(files.flatMap(({ data }) => data.quests.map((quest) => quest.id)));
  for (const id of Object.keys(rewards)) {
    if (!ids.has(id)) problems.push(`economy.json: questRewards.${id}: no file in quests/ has this quest`);
  }
  for (const { path, data } of files) {
    for (const quest of data.quests) {
      if (!Object.hasOwn(rewards, quest.id)) {
        problems.push(`${path}: quest "${quest.id}" has no reward in economy.json, under questRewards`);
        continue;
      }
      // A quest that opens later is a harder one. The goal of the skill stands apart: it pays the most, whenever it opens.
      const better = data.quests.find(
        ({ id, opensAtLevel, goal }) => !goal && !quest.goal && opensAtLevel < quest.opensAtLevel && Object.hasOwn(rewards, id) && rewards[id] >= rewards[quest.id],
      );
      if (better) problems.push(`economy.json: questRewards.${quest.id}: must pay more XP than "${better.id}", which opens earlier`);
    }
  }
  return problems;
}
