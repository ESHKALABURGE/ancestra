import { expect, test } from "vitest";
import type { Reward, Rhythm, Task } from "../../contracts/src/index.ts";
import { OPENED_TODAY, taskState, ticksLostWith } from "./taskLimits.ts";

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
const state = (one: Task & Reward, ticks: ReturnType<typeof ticked>[], level = 99, day = MONDAY, all = tasks) =>
  taskState(one, { ticks, day, level, skillName: "Running", tasks: all, rollover });

test("a task opens at its level, and one that names no level is always open", () => {
  expect(state(small, [], 1).refusal).toBeNull();
  expect(state(big, [], 4).refusal).toBe("This opens at Running level 5. You are at level 4.");
  expect(state(big, [], 5).refusal).toBeNull();
});

test("a task that opened today waits until tomorrow, and a goal does not", () => {
  const today = (one: Task & Reward, level: number, morningLevel: number) =>
    taskState(one, { ticks: [ticked(small, MONDAY)], day: MONDAY, level, morningLevel, skillName: "Running", tasks, rollover }).refusal;
  expect(today(big, 5, 4)).toBe(OPENED_TODAY);
  expect(today(big, 5, 5)).toBeNull();
  expect(today(big, 4, 4)).toContain("This opens at Running level 5");
  expect(today({ ...week, opensAtLevel: 5 }, 5, 4)).not.toBe(OPENED_TODAY);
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

test("a branch counts on so many days a week, and says when it opens again", () => {
  const short = task("short", 10, { branch: "Distance" });
  const race = task("race", 30, { branch: "Race", perWeek: 2 });
  const longRace = task("long-race", 40, { branch: "Race", perWeek: 2 });
  const elsewhere = task("elsewhere", 30, { branch: "Race", activity: "Bike", perWeek: 2 });
  const bare = task("bare", 5, { activity: "Drive", perWeek: 1 });
  const all = [short, race, longRace, elsewhere, bare];
  const on = (one: Task & Reward, day: string, ticks: ReturnType<typeof ticked>[]) => state(one, ticks, 99, day, all);
  const [tuesday, wednesday, sunday, nextMonday] = ["2026-12-29", "2026-12-30", "2027-01-03", "2027-01-04"];
  const full = [ticked(race, MONDAY), ticked(longRace, tuesday)];
  const refusal = '"Race" counts on 2 days a week, and this week is full. It opens again on Monday.';

  expect(on(race, tuesday, full.slice(0, 1))).toMatchObject({ usedThisWeek: 1, refusal: null });
  for (const day of [wednesday, sunday]) for (const one of [race, longRace]) expect(on(one, day, full)).toMatchObject({ usedThisWeek: 2, refusal });
  expect(on(race, nextMonday, full)).toMatchObject({ usedThisWeek: 0, refusal: null });
  // The other branch, and the same name in another activity, are not touched by it.
  expect(on(short, wednesday, full)).toMatchObject({ usedThisWeek: undefined, refusal: null });
  expect(on(elsewhere, wednesday, full)).toMatchObject({ usedThisWeek: 0, refusal: null });

  // Changing the tick of a day uses no second day of its own branch, and one of another branch needs a free day.
  const second = [ticked(race, MONDAY), ticked(race, tuesday)];
  expect(on(longRace, tuesday, second)).toMatchObject({ usedThisWeek: 2, refusal: null });
  expect(on(race, wednesday, [...full, ticked(short, wednesday)]).refusal).toBe(refusal);
  // Changed into another branch, or removed: the day is free again.
  expect(on(race, wednesday, [ticked(short, MONDAY), ticked(race, tuesday)])).toMatchObject({ usedThisWeek: 1, refusal: null });

  // Without a branch it is the whole activity. A task that left the game uses nothing.
  expect(on(bare, tuesday, [ticked(bare, MONDAY)]).refusal).toBe('"Drive" counts on 1 day a week, and this week is full. It opens again on Monday.');
  expect(on(bare, tuesday, [{ ...ticked(bare, MONDAY), taskId: "gone" }]).refusal).toBeNull();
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

test("a goal can count only certain tasks, and each goal of a week counts its own", () => {
  const six = task("sleep-6", 10, { activity: "Sleep" });
  const seven = task("sleep-7", 20, { activity: "Sleep" });
  const eight = task("sleep-8", 30, { activity: "Sleep" });
  const any = task("any", 50, { activity: "Weekly goal", rhythm: "weekly", days: 2 });
  const well = task("well", 60, { activity: "Weekly goal", rhythm: "weekly", days: 2, counts: ["sleep-7", "sleep-8"] });
  const all = [six, seven, eight, any, well, stretch];
  const [tuesday, wednesday] = ["2026-12-29", "2026-12-30"];
  const ticks = [ticked(six, MONDAY), ticked(seven, tuesday), ticked(stretch, tuesday)];
  const on = (one: Task & Reward, given = ticks) => state(one, given, 99, wednesday, all);
  expect(on(any)).toMatchObject({ daysDone: 2, refusal: null });
  expect(on(well)).toMatchObject({ daysDone: 1, refusal: "This needs 2 days. You have 1 so far." });
  const night = ticked(eight, wednesday);
  expect(on(well, [...ticks, night])).toMatchObject({ daysDone: 2, refusal: null });

  // Only a tick that counted can take the goal away.
  const goal = ticked(well, wednesday, MONDAY);
  const lost = (gone: typeof night, others: (typeof night)[]) => ticksLostWith(gone, others, all, rollover);
  expect(lost(ticks[0], [ticks[1], ticks[2], night, goal])).toEqual([]);
  expect(lost(ticks[2], [ticks[0], ticks[1], night, goal])).toEqual([]);
  expect(lost(night, [...ticks, goal])).toEqual([goal]);
  // A day that was changed into something else after the goal was ticked leaves it, until a day that counted goes.
  const changed = ticked(stretch, wednesday);
  expect(lost(changed, [...ticks, goal])).toEqual([]);
  expect(lost(ticks[1], [ticks[0], changed, goal])).toEqual([goal]);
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
