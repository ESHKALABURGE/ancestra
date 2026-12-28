import { expect, test } from "vitest";
import type { Reward, Rhythm, Task } from "../../contracts/src/index.ts";
import { taskState, ticksLostWith } from "./taskLimits.ts";

const rollover = { weekStartsOn: 1, monthStartsOn: 1 };
const task = (id: string, xp: number, more: Partial<Task> = {}): Task & Reward => ({
  id, lifeSkillId: "running", activity: "Run", label: `Label of ${id}`, rhythm: "daily", xp, energy: 1, ...more,
});
const small = task("small", 10);
const big = task("big", 20, { opensAtLevel: 5 });
const twin = task("twin", 10);
const stretch = task("stretch", 5, { activity: "Body care" });
// The same activity name in another skill is another activity.
const golf = task("golf", 99, { lifeSkillId: "golf" });
const week = task("week", 50, { activity: "Weekly goal", rhythm: "weekly", days: 2 });
const month = task("month", 70, { activity: "Monthly goal", rhythm: "monthly", days: 3 });
const tasks = [small, big, twin, stretch, golf, week, month];

const ticked = ({ id, lifeSkillId, rhythm, xp }: Task & Reward, day: string, period = day) => ({ taskId: id, lifeSkillId, rhythm: rhythm as Rhythm, day, period, xp });
const MONDAY = "2026-12-28";
const state = (one: Task & Reward, ticks: ReturnType<typeof ticked>[], level = 99, day = MONDAY) =>
  taskState(one, { ticks, day, level, skillName: "Running", tasks, rollover });

test("a task opens at its level, and one that names no level is always open", () => {
  expect(state(small, [], 1).refusal).toBeNull();
  expect(state(big, [], 4).refusal).toBe("This opens at Running level 5. You are at level 4.");
  expect(state(big, [], 5).refusal).toBeNull();
});

test("only a task that pays more takes the place of one of the same activity that day", () => {
  const first = ticked(small, MONDAY);
  expect(state(big, [first])).toMatchObject({ other: first, refusal: null });
  expect(state(twin, [first]).refusal).toBe('You already ticked "Label of small" that day. Only the biggest one counts.');
  expect(state(small, [ticked(big, MONDAY)]).refusal).toContain("Label of big");
  expect(state(small, [first])).toMatchObject({ done: first, other: undefined });
  for (const ticks of [[ticked(small, "2026-12-27")], [ticked(stretch, MONDAY)], [ticked(golf, MONDAY)], [{ ...first, taskId: "gone" }]]) {
    expect(state(big, ticks)).toMatchObject({ other: undefined, refusal: null });
  }
});

test("a week and a month count each day once, only in their own skill and time", () => {
  const ticks = [
    ticked(small, "2026-12-27"), // the week before, the same month
    ticked(small, MONDAY),
    ticked(stretch, MONDAY),
    ticked(golf, "2026-12-29"),
    ticked(week, "2026-12-30", MONDAY),
  ];
  expect(state(week, ticks.slice(0, 4), 99, "2026-12-30")).toMatchObject({ daysDone: 1, refusal: "This needs 2 days. You have 1 so far." });
  expect(state(month, ticks, 99, "2026-12-30").daysDone).toBe(2);
  expect(state(small, ticks).daysDone).toBeUndefined();
  // A week that runs into a new month still counts its days, and the new month starts at none.
  const newYear = [...ticks, ticked(small, "2027-01-01")];
  expect(state(week, newYear.filter((tick) => tick.rhythm === "daily"), 99, "2027-01-01")).toMatchObject({ daysDone: 2, refusal: null });
  expect(state(month, newYear, 99, "2027-01-01").daysDone).toBe(1);
});

test("a removed tick takes the weekly and monthly ones with it that no longer have their days", () => {
  const monday = ticked(small, MONDAY);
  const tuesday = ticked(small, "2026-12-29");
  const weekly = ticked(week, "2026-12-29", MONDAY);
  const monthly = ticked(month, "2026-12-29", "2026-12-01");
  const early = [ticked(small, "2026-12-01"), ticked(small, "2026-12-02")];
  expect(ticksLostWith(monday, [tuesday, weekly], tasks, rollover)).toEqual([weekly]);
  expect(ticksLostWith(monday, [ticked(stretch, MONDAY), tuesday, weekly], tasks, rollover)).toEqual([]);
  // The month still has its three days, the week does not.
  expect(ticksLostWith(monday, [...early, tuesday, weekly, monthly], tasks, rollover)).toEqual([weekly]);
  expect(ticksLostWith(early[0], [monday, tuesday, weekly, monthly], tasks, rollover)).toEqual([monthly]);
  // Another skill, or a weekly tick itself, takes nothing with it.
  expect(ticksLostWith(ticked(golf, MONDAY), [tuesday, weekly], tasks, rollover)).toEqual([]);
  expect(ticksLostWith(weekly, [monday, monthly], tasks, rollover)).toEqual([]);
});
