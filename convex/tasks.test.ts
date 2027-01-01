// @vitest-environment edge-runtime
import { afterEach, expect, test, vi } from "vitest";
import economy from "../content/economy.json";
import { LIFE_SKILL_IDS, type LifeSkillId } from "../packages/contracts/src/index.ts";
import { api } from "./_generated/api";
import { xpToNext } from "../packages/game-rules/src/levels.ts";
import { QUESTS_FROM_LOGS } from "../packages/game-rules/src/questsFromLogs.ts";
import { findTask, QUESTS, TASKS } from "./lifeSkills";
import { emptyGame, newPlayer, setTotalLevel, skillAtLevel2 } from "./test.setup";

const SKILLS = LIFE_SKILL_IDS.length;

afterEach(() => vi.useRealTimers());
const running = { taskId: "running-1km" };

/** Does a task the way a player does: with one tick, or glass by glass when it is counted through the day. */
async function doTask(person: Awaited<ReturnType<typeof newPlayer>>, taskId: string) {
  const { times } = findTask(taskId)?.throughTheDay ?? {};
  if (!times) return void (await person.mutation(api.tasks.tick, { taskId }));
  for (let place = 1; place <= times; place += 1) await person.mutation(api.tasks.fill, { taskId, place, full: true });
}

test("a tick adds the XP and energy the server says, and a second tick that day is refused", async () => {
  const t = emptyGame();
  const tala = await newPlayer(t, "tala");
  await tala.mutation(api.tasks.tick, running);
  await expect(tala.mutation(api.tasks.tick, running)).rejects.toThrow("already ticked");
  expect(await tala.query(api.players.me, {})).toMatchObject({ energy: findTask("running-1km")!.energy });
  const { lifeSkills, tasks } = (await tala.query(api.tasks.list, {}))!;
  expect(lifeSkills.map((s) => s.xp)).toEqual([findTask("running-1km")!.xp, 0, 0, 0, 0, 0]);
  expect(tasks.filter((task) => task.done).map((task) => task.id)).toEqual(["running-1km"]);
});

test("two quick presses on the same task still count once", async () => {
  const t = emptyGame();
  const tala = await newPlayer(t, "tala");
  await Promise.allSettled([tala.mutation(api.tasks.tick, running), tala.mutation(api.tasks.tick, running)]);
  expect(await t.run((ctx) => ctx.db.query("activityLogs").collect())).toHaveLength(1);
});

test("there is no daily cap: every different activity pays (D-59)", async () => {
  const t = emptyGame();
  const tala = await newPlayer(t, "tala");
  const { tasks } = (await tala.query(api.tasks.list, {}))!;
  const first = new Map(tasks.filter((x) => x.rhythm === "daily" && !x.locked).map((task) => [`${task.lifeSkillId} ${task.activity}`, task.id]));
  for (const taskId of first.values()) await doTask(tala, taskId);
  const energy = [...first.values()].reduce((sum, taskId) => sum + findTask(taskId)!.energy, 0);
  expect(first.size).toBeGreaterThan(SKILLS);
  expect(await tala.query(api.players.me, {})).toMatchObject({ energy });
  expect(await t.run((ctx) => ctx.db.query("playerDays").collect())).toMatchObject([{ energyEarned: energy, energySpent: 0 }]);
});

test("yesterday, an unknown task and someone signed out are all refused", async () => {
  vi.useFakeTimers({ now: Date.parse("2026-12-27T12:00:00+08:00"), toFake: ["Date"] });
  const t = emptyGame();
  const tala = await newPlayer(t, "tala");
  await expect(tala.mutation(api.tasks.tick, { ...running, day: "2026-12-26" })).rejects.toThrow("on the day you did it");
  await expect(tala.mutation(api.tasks.tick, { taskId: "free-xp" })).rejects.toThrow("does not exist");
  await expect(t.mutation(api.tasks.tick, running)).rejects.toThrow("sign in");
});

/** Every entry, oldest first. */
const entries = (t: ReturnType<typeof emptyGame>) => t.run((ctx) => ctx.db.query("activityLogs").collect());

test("removing an entry takes back its XP and energy, and the task can be ticked again as a new entry", async () => {
  const t = emptyGame();
  const tala = await newPlayer(t, "tala");
  await tala.mutation(api.tasks.tick, running);
  await tala.mutation(api.tasks.tick, { taskId: "golf-9-holes" });
  await tala.mutation(api.tasks.remove, { entryId: (await entries(t))[0]._id });
  expect(await tala.query(api.players.me, {})).toMatchObject({ energy: energyOf("golf-9-holes") });
  const { lifeSkills, tasks } = (await tala.query(api.tasks.list, {}))!;
  expect(lifeSkills.find((skill) => skill.id === "running")!.xp).toBe(0);
  expect(lifeSkills.find((skill) => skill.id === "golf")!.xp).toBe(findTask("golf-9-holes")!.xp);
  expect(tasks.find((task) => task.id === "running-1km")!.done).toBe(false);

  await tala.mutation(api.tasks.tick, running);
  expect((await entries(t)).map((entry) => entry.removedAt !== undefined)).toEqual([true, false, false]);
  expect(await tala.query(api.players.me, {})).toMatchObject({ energy: energyOf("golf-9-holes") + energyOf("running-1km") });
});

test("only the player who ticked it can remove an entry, once, and however old it is", async () => {
  vi.useFakeTimers({ now: Date.parse("2026-12-27T12:00:00+08:00"), toFake: ["Date"] });
  const t = emptyGame();
  const tala = await newPlayer(t, "tala");
  const luis = await newPlayer(t, "luis");
  await tala.mutation(api.tasks.tick, running);
  const entryId = (await entries(t))[0]._id;
  await expect(luis.mutation(api.tasks.remove, { entryId })).rejects.toThrow("Only the player who ticked");
  await expect(t.mutation(api.tasks.remove, { entryId })).rejects.toThrow("sign in");
  expect((await entries(t))[0].removedAt).toBeUndefined();

  vi.setSystemTime(Date.parse("2027-02-20T12:00:00+08:00"));
  await tala.mutation(api.tasks.remove, { entryId });
  await expect(tala.mutation(api.tasks.remove, { entryId })).rejects.toThrow("already removed");
  expect((await tala.query(api.tasks.list, {}))!.lifeSkills[0].xp).toBe(0);
});

const at = (time: string) => vi.setSystemTime(Date.parse(`${time}+08:00`));
/** Gives a player who has a row for this skill exactly this much XP in it. */
const setSkill = (t: ReturnType<typeof emptyGame>, skill: LifeSkillId, xp: number) =>
  t.run(async (ctx) => {
    const row = (await ctx.db.query("playerLifeSkills").collect()).find((one) => one.lifeSkillId === skill)!;
    await ctx.db.patch(row._id, { xp });
  });
/** Someone who is signed in, on Thursday 24 December at noon, with short ways to ask and do what these tests are about. */
async function onThursday() {
  vi.useFakeTimers({ toFake: ["Date"] });
  at("2026-12-24T12:00:00");
  const t = emptyGame();
  const tala = await newPlayer(t, "tala");
  const tick = (taskId: string) => tala.mutation(api.tasks.tick, { taskId });
  const view = async (id: string) => (await tala.query(api.tasks.list, {}))!.tasks.find((task) => task.id === id)!;
  const has = async (id: LifeSkillId = "running") => {
    const { energy } = (await tala.query(api.players.me, {}))!;
    return { energy, [id]: (await tala.query(api.tasks.list, {}))!.lifeSkills.find((skill) => skill.id === id)!.xp };
  };
  const remove = (entryId: Awaited<ReturnType<typeof entries>>[number]["_id"]) => tala.mutation(api.tasks.remove, { entryId });
  return { t, tala, tick, view, has, remove };
}
const xpOf = (id: string) => findTask(id)!.xp;
const energyOf = (id: string) => findTask(id)!.energy;

test("every task in content/skills/ is sent with what the economy file says it pays", async () => {
  const { tala } = await onThursday();
  const { tasks } = (await tala.query(api.tasks.list, {}))!;
  expect(Object.fromEntries(tasks.map(({ id, xp, energy }) => [id, { xp, energy }]))).toEqual(economy.taskRewards);
});

test("a task opens at its level in that skill, and is sent with that level until then", async () => {
  const { t, tick, view } = await onThursday();
  expect(await view("running-5km")).toMatchObject({ locked: true, opensAtLevel: 15, whyNot: "This opens at Running level 15. You are at level 1." });
  await expect(tick("running-5km")).rejects.toThrow("opens at Running level 15");
  await setTotalLevel(t, "tala", SKILLS - 1 + 15); // level 15 in running, 1 in the others
  expect(await view("running-5km")).toMatchObject({ locked: false });
  expect((await view("running-5km")).whyNot).toBeUndefined();
  await expect(tick("golf-18-holes")).rejects.toThrow("opens at Golf level 5");
  await tick("running-5km");
});

test("a task that opened with today's XP can be ticked from tomorrow, and one that was open this morning today", async () => {
  const { t, tick, view } = await onThursday();
  const opens = 15;
  // Just under the level when the day begins: a run brings it over.
  await setTotalLevel(t, "tala", SKILLS - 1 + opens);
  const { running } = { running: (await t.run((ctx) => ctx.db.query("playerLifeSkills").collect())).find(({ lifeSkillId }) => lifeSkillId === "running")!.xp };
  await setSkill(t, "running", running - 1);
  await tick("running-3km");
  expect(await view("running-5km")).toMatchObject({ locked: false, whyNot: "This opened today. You can log it from tomorrow." });
  await expect(tick("running-5km")).rejects.toThrow("from tomorrow");
  at("2026-12-25T12:00:00");
  expect((await view("running-5km")).whyNot).toBeUndefined();
  await tick("running-5km");
});

test("a tick stays when removing another one lowers the level again", async () => {
  const { t, tick, view, remove } = await onThursday();
  await tick("cooking-tomorrow");
  await setSkill(t, "cooking", 225 + 2 * xpOf("cooking-tomorrow")); // level 5 when the day began
  await tick("cooking-dish-soup");
  await remove((await entries(t))[0]._id);
  expect(await view("cooking-dish-soup")).toMatchObject({ done: true });
  await setSkill(t, "cooking", 0);
  expect(await view("cooking-dish-soup")).toMatchObject({ done: true, locked: true });
});

test("a bigger task takes the place of a smaller one that day: the difference in XP and energy, and one entry", async () => {
  const { t, tala, tick, view, has, remove } = await onThursday();
  const luis = await newPlayer(t, "luis");
  await setTotalLevel(t, "tala", SKILLS - 1 + 15);
  const before = await has();
  await tick("running-1km");
  const [{ _id: entryId }] = await entries(t);
  await luis.mutation(api.objections.object, { entryId, reason: "You were at home." });
  expect(await view("running-3km")).toMatchObject({ done: false, tickedInstead: "running-1km" });

  at("2026-12-24T18:00:00");
  for (const taskId of ["running-3km", "running-5km"]) await tick(taskId);
  expect(await has()).toEqual({ energy: before.energy + energyOf("running-5km"), running: before.running + xpOf("running-5km") });
  // The same entry, now about the bigger run, and the objection still stands.
  const feed = (await luis.query(api.feed.latest, {}))!;
  expect(feed).toMatchObject([{ id: entryId, task: "Ran 5 km", xp: xpOf("running-5km"), energy: energyOf("running-5km"), removed: false, changedAt: Date.now() }]);
  expect(feed[0].objections).toHaveLength(1);
  expect(await tala.query(api.disputed.mine, {})).toMatchObject({ disputed: 1, counted: 1 });

  // The smaller ones are not done, and cannot be ticked any more.
  const small = await view("running-1km");
  expect(small).toMatchObject({ done: false, tickedInstead: "running-5km", whyNot: 'You already ticked "Ran 5 km" that day. Only the biggest one counts.' });
  await expect(tick("running-1km")).rejects.toThrow("Only the biggest one counts");
  await expect(tick("running-5km")).rejects.toThrow("already ticked");

  await remove(entryId);
  expect(await has()).toEqual(before);
});

test("different activities add up", async () => {
  const { tick, has } = await onThursday();
  await tick("cooking-simple");
  await tick("cooking-tomorrow");
  expect(await has("cooking")).toEqual({ energy: energyOf("cooking-simple") + energyOf("cooking-tomorrow"), cooking: xpOf("cooking-simple") + xpOf("cooking-tomorrow") });
});

/** Tennis on Thursday, and only jump rope on Friday, which is no day for the weekly task. It asks for 2 days and it is Saturday now. */
async function oneDayShort({ tick }: Pick<Awaited<ReturnType<typeof onThursday>>, "tick">) {
  await tick("tennis-serve-30");
  await tick("tennis-match"); // the same day, so it adds no day
  at("2026-12-25T12:00:00");
  await tick("tennis-rope-15");
  at("2026-12-26T12:00:00");
}

test("a weekly goal finishes by itself with its last day, and pays XP and no energy", async () => {
  const game = await onThursday();
  await oneDayShort(game);
  await game.tick("golf-9-holes"); // another skill
  expect(await game.view("tennis-week-2")).toMatchObject({ days: 2, daysDone: 1, whyNot: "This needs 2 days. You have 1 so far." });
  await expect(game.tick("tennis-week-2")).rejects.toThrow("This needs 2 days. You have 1 so far.");
  const before = await game.has("tennis");
  await game.tick("tennis-serve-30");
  expect(await game.has("tennis")).toEqual({ energy: before.energy + energyOf("tennis-serve-30"), tennis: before.tennis + xpOf("tennis-serve-30") + xpOf("tennis-week-2") });
  expect(await game.view("tennis-week-2")).toMatchObject({ done: true, daysDone: 2 });
  await expect(game.tick("tennis-week-2")).rejects.toThrow("already ticked");
  expect(await game.view("tennis-month-8")).toMatchObject({ done: false, daysDone: 2 });
});

test("a weekly task goes when removing a daily one leaves too few days, and the player is told first", async () => {
  const game = await onThursday();
  await oneDayShort(game);
  await game.tick("tennis-serve-30");
  const [serves, match] = await entries(game.t);
  const effects = (entryId: typeof serves._id) => game.tala.query(api.tasks.removalEffects, { entryId });

  // Thursday still counts without the serves, because of the match.
  expect((await effects(serves._id))!.alsoRemoves).toBeUndefined();
  await game.remove(serves._id);
  expect(await game.view("tennis-week-2")).toMatchObject({ done: true });

  expect((await effects(match._id))!.alsoRemoves).toEqual([{ task: "Tennis on 2 days this week", xp: xpOf("tennis-week-2") }]);
  const before = await game.has("tennis");
  await game.remove(match._id);
  expect((await game.has("tennis")).tennis).toBe(before.tennis - xpOf("tennis-match") - xpOf("tennis-week-2"));
  expect(await game.view("tennis-week-2")).toMatchObject({ done: false, daysDone: 1 });
  expect((await entries(game.t)).filter((entry) => entry.removedAt === undefined).map((entry) => entry.taskId)).toEqual(["tennis-rope-15", "tennis-serve-30"]);
});

test("what came by itself cannot be removed or objected to by itself: that is for its days", async () => {
  const game = await onThursday();
  await oneDayShort(game);
  await game.tick("tennis-serve-30");
  const before = await game.has("tennis");
  const goal = (await entries(game.t)).at(-1)!;
  expect(goal.taskId).toBe("tennis-week-2");
  await expect(game.remove(goal._id)).rejects.toThrow("This came by itself. Remove one of its days, and it goes too.");
  expect(await game.tala.query(api.tasks.removalEffects, { entryId: goal._id })).toBeNull();
  expect(await game.has("tennis")).toEqual(before);
  const luis = await newPlayer(game.t, "luis");
  await expect(luis.mutation(api.objections.object, { entryId: goal._id, reason: "Really?" })).rejects.toThrow("Object to one of its days.");
  const seen = (await luis.query(api.feed.latest, {}))!;
  expect(seen.map(({ task, canObject, byItself }) => [task, canObject, byItself]).slice(0, 2)).toEqual([[findTask("tennis-week-2")!.label, false, true], [findTask("tennis-serve-30")!.label, true, undefined]]);
});

/** Puts entries of earlier days in the log, as if they had been ticked then. */
const loggedOn = (t: ReturnType<typeof emptyGame>, days: string[], ...taskIds: string[]) =>
  t.run(async (ctx) => {
    const playerId = (await ctx.db.query("players").first())!._id;
    for (const day of days) {
      for (const taskId of taskIds) {
        const { lifeSkillId, xp } = findTask(taskId)!;
        await ctx.db.insert("activityLogs", { playerId, taskId, lifeSkillId, rhythm: "daily", day, period: day, xp, energy: 0, loggedAt: Date.parse(day) });
      }
    }
  });
const daysOf = (month: string, from: number, count: number) => Array.from({ length: count }, (_, at) => `${month}-${String(from + at).padStart(2, "0")}`);
/** The XP a level starts at. */
const xpForLevel = (level: number) => Array.from({ length: level - 1 }, (_, below) => xpToNext(below + 1)).reduce((sum, xp) => sum + xp, 0);
/** Gives a skill enough XP for a level, and makes its row if there is none. */
const atLevel = async (t: ReturnType<typeof emptyGame>, skill: LifeSkillId, level: number) => {
  await t.run(async (ctx) => {
    const playerId = (await ctx.db.query("players").first())!._id;
    if (!(await ctx.db.query("playerLifeSkills").collect()).some((one) => one.lifeSkillId === skill)) await ctx.db.insert("playerLifeSkills", { playerId, lifeSkillId: skill, xp: 0 });
  });
  await setSkill(t, skill, xpForLevel(level));
};

test("days logged long ago count: one more tick finishes every goal they fill, and pays each once", async () => {
  const { t, tick, view, has } = await onThursday();
  await loggedOn(t, daysOf("2026-12", 10, 14), "running-1km");
  await tick("running-1km");
  expect([(await view("running-week-3")).done, (await view("running-month-12")).done]).toEqual([true, true]);
  expect((await has()).running).toBe(xpOf("running-1km") + xpOf("running-week-3") + xpOf("running-month-12"));
  await tick("running-first-new-route"); // another tick changes nothing about them
  expect((await entries(t)).filter((entry) => entry.rhythm === "weekly" || entry.rhythm === "monthly")).toHaveLength(2);
});

test("a goal that opens with the XP of another one comes with it", async () => {
  const { t, tick, view } = await onThursday();
  await loggedOn(t, daysOf("2026-12", 21, 3), "running-1km");
  await atLevel(t, "running", 20);
  await setSkill(t, "running", xpForLevel(20) - 200); // the run is not enough for level 20, the goal of 3 days is
  await tick("running-1km");
  expect([(await view("running-week-3")).done, (await view("running-week-4")).done]).toEqual([true, true]);
});

test("the four big goals that the log can answer come by themselves, and never by asking", async () => {
  const { t, tala, tick } = await onThursday();
  for (const skill of LIFE_SKILL_IDS) await atLevel(t, skill, 45);
  const quest = async (id: string) => (await tala.query(api.tasks.list, {}))!.quests!.find((one) => one.id === id)!;
  for (const id of Object.keys(QUESTS_FROM_LOGS)) {
    await expect(tick(id), id).rejects.toThrow("This comes by itself, once your days are there.");
    expect((await quest(id)).whyNot, id).toContain("You have 0 so far.");
  }
  await tick("running-race-21km");

  await loggedOn(t, daysOf("2026-11", 2, 11), "strength-full"); // a day short, in another month
  await loggedOn(t, daysOf("2026-12", 1, 10), "strength-split");
  await tick("strength-muscle");
  expect(await quest("strength-goal-12-workouts")).toMatchObject({ done: false, days: 12, daysDone: 11 });

  await loggedOn(t, ["2026-12-05", "2026-12-06"], "golf-broke-85");
  await tick("golf-broke-90");

  await loggedOn(t, ["2026-12-21", "2026-12-22", "2026-12-23"], "survival-sleep-8", "survival-water-8", "survival-steps-10000", "survival-healthy-day");
  for (const habit of ["survival-sleep-8", "survival-water-8", "survival-steps-10000", "survival-healthy-day"]) await doTask(tala, habit);
  expect(await quest("survival-goal-all-four")).toMatchObject({ done: false, daysDone: 4 });

  at("2026-12-25T12:00:00");
  await tick("strength-full");
  for (const habit of ["survival-sleep-8", "survival-water-8", "survival-steps-10000"]) await doTask(tala, habit);
  expect((await quest("survival-goal-all-four")).done).toBe(false);
  await tick("survival-healthy-day");
  for (const id of Object.keys(QUESTS_FROM_LOGS)) expect((await quest(id)).done, id).toBe(true);
  expect((await entries(t)).filter((entry) => entry.rhythm === "once").map((entry) => entry.energy)).toEqual([0, 0, 0, 0]);
});

test("a big goal from an earlier month comes when its level opens, and goes with one of its days", async () => {
  const { t, tala, tick, remove } = await onThursday();
  await loggedOn(t, daysOf("2026-11", 2, 12), "strength-full");
  await tick("strength-muscle");
  const done = async () => (await tala.query(api.tasks.list, {}))!.quests!.find((one) => one.id === "strength-goal-12-workouts")!.done;
  expect(await done()).toBe(false); // level 1
  await atLevel(t, "strength", 20);
  await tick("strength-push-ups-10");
  expect(await done()).toBe(true);
  const [workout] = await entries(t);
  expect((await tala.query(api.tasks.removalEffects, { entryId: workout._id }))!.alsoRemoves).toEqual([{ task: "First month with 12 workouts", xp: 300 }]);
  await remove(workout._id);
  expect(await done()).toBe(false);
});

test("a tick of a task that left the game stays in the log with its XP, and can still be removed", async () => {
  const { t, tala, tick, has, remove } = await onThursday();
  await tick("running-1km");
  const [{ _id }] = await entries(t);
  await t.run((ctx) => ctx.db.patch(_id, { taskId: "sample-running", xp: 50 }));
  await setSkill(t, "running", 50);
  expect(TASKS.some((task) => task.id === "sample-running")).toBe(false);
  expect(await tala.query(api.feed.latest, {})).toMatchObject([{ task: "A task that is no longer in the game", xp: 50 }]);
  await tick("running-1km");
  await remove(_id);
  expect(await has()).toEqual({ energy: energyOf("running-1km"), running: xpOf("running-1km") });
});

/** The quest in the list, by id. */
const questOf = async (tala: Awaited<ReturnType<typeof onThursday>>["tala"], id: string) =>
  (await tala.query(api.tasks.list, {}))!.quests!.find((quest) => quest.id === id)!;

test("a quest pays its XP once ever and never energy, whatever day it is and however often it is sent", async () => {
  const { t, tala, tick, has } = await onThursday();
  const start = await skillAtLevel2(t, "tala", "running");
  const quest = "running-first-new-route";
  expect(await questOf(tala, quest)).toMatchObject({ label: "First run on a new route", xp: 40, done: false, locked: false });
  await Promise.allSettled([tick(quest), tick(quest)]);
  expect(await has()).toEqual({ energy: 0, running: start + 40 });
  expect(await questOf(tala, quest)).toMatchObject({ done: true, whyNot: "You already finished this quest. It can only be done once." });
  for (const time of ["2026-12-25", "2026-12-28", "2027-01-01", "2027-06-01"]) {
    at(`${time}T12:00:00`);
    expect((await questOf(tala, quest)).done).toBe(true);
    await expect(tick(quest)).rejects.toThrow("only be done once");
  }
  expect(await entries(t)).toMatchObject([{ taskId: quest, rhythm: "once", period: "once", xp: 40, energy: 0 }]);
});

test("the list sends every quest with what the economy file says it pays, and no energy", async () => {
  const { tala } = await onThursday();
  const quests = (await tala.query(api.tasks.list, {}))!.quests!;
  expect(Object.fromEntries(quests.map(({ id, xp }) => [id, xp]))).toEqual(economy.questRewards);
  expect(quests.some((quest) => "energy" in quest)).toBe(false);
});

test("a quest opens at its level in that skill", async () => {
  const { t, tala, tick } = await onThursday();
  const quest = "running-first-with-somebody";
  expect(await questOf(tala, quest)).toMatchObject({ locked: true, whyNot: "This opens at Running level 10. You are at level 1." });
  await expect(tick(quest)).rejects.toThrow("opens at Running level 10");
  await setTotalLevel(t, "tala", SKILLS - 1 + 10);
  await tick(quest);
  expect(await questOf(tala, quest)).toMatchObject({ locked: false, done: true });
});

test("a quest can be the same outing as a task, and is not a day for a weekly one", async () => {
  const { t, tala, tick, has } = await onThursday();
  const start = await skillAtLevel2(t, "tala", "running");
  await tick("running-first-new-route");
  await expect(tick("running-week-3")).rejects.toThrow("You have 0 so far");
  await tick("running-1km");
  expect(await has()).toEqual({ energy: energyOf("running-1km"), running: start + 40 + xpOf("running-1km") });
  expect((await questOf(tala, "running-first-new-route")).done).toBe(true);
});

test("a removed quest gives its XP back and opens again, and a task that is removed leaves it alone", async () => {
  const { t, tala, tick, has, remove } = await onThursday();
  const start = await skillAtLevel2(t, "tala", "running");
  await tick("running-first-new-route");
  await tick("running-1km");
  const [quest, run] = await entries(t);
  await remove(run._id);
  expect(await has()).toEqual({ energy: 0, running: start + 40 });
  expect(await tala.query(api.tasks.removalEffects, { entryId: quest._id })).toEqual({ closes: null, locks: [], stopsEggs: [] });
  at("2027-02-01T12:00:00");
  await remove(quest._id);
  expect(await has()).toEqual({ energy: 0, running: start });
  expect((await questOf(tala, "running-first-new-route")).done).toBe(false);
  await tick("running-first-new-route");
  expect(await has()).toEqual({ energy: 0, running: start + 40 });
});

test("a weekly task opens again on Monday and a monthly one on the 1st (#89)", async () => {
  const { t, tick, view } = await onThursday(); // 24 December
  await skillAtLevel2(t, "tala", "running");
  await t.run(async (ctx) => {
    const player = (await ctx.db.query("players").first())!;
    for (let date = 10; date <= 23; date++) {
      const day = `2026-12-${date}`;
      const log = { taskId: "running-1km", lifeSkillId: "running", rhythm: "daily", day, period: day, xp: 50, energy: 90 } as const;
      await ctx.db.insert("activityLogs", { ...log, playerId: player._id, loggedAt: Date.parse(day) });
    }
  });
  await tick("running-first-new-route"); // any tick will do: Monday 21 to Wednesday 23 are three days
  at("2026-12-28T02:59:00"); // still Sunday: the day starts at 03:00
  expect([(await view("running-week-3")).done, (await view("running-month-12")).done]).toEqual([true, true]);
  at("2026-12-28T03:01:00");
  expect([(await view("running-week-3")).done, (await view("running-month-12")).done]).toEqual([false, true]);
  at("2027-01-01T02:59:00");
  expect((await view("running-month-12")).done).toBe(true);
  at("2027-01-01T03:01:00");
  expect((await view("running-month-12")).done).toBe(false);
});

test("a workout has three branches on one tick a day: the biggest counts, and push-ups add up with it", async () => {
  const { t, tick, view, has } = await onThursday();
  expect(await has("strength")).toEqual({ energy: 0, strength: 0 }); // no row yet
  await tick("strength-muscle");
  expect(await view("strength-full")).toMatchObject({ branch: "Full body", tickedInstead: "strength-muscle", locked: false });
  await tick("strength-full");
  await expect(tick("strength-split")).rejects.toThrow('You already ticked "Full body workout" that day. Only the biggest one counts.');
  await tick("strength-push-ups-10");
  expect(await has("strength")).toEqual({
    energy: energyOf("strength-full") + energyOf("strength-push-ups-10"),
    strength: xpOf("strength-full") + xpOf("strength-push-ups-10"),
  });
  expect((await entries(t)).map((entry) => entry.taskId)).toEqual(["strength-full", "strength-push-ups-10"]);
});

test("no quest has the id of a task", () => {
  expect(QUESTS.filter((quest) => findTask(quest.id))).toEqual([]);
});
