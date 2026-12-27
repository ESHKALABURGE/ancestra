// @vitest-environment edge-runtime
import { afterEach, expect, test, vi } from "vitest";
import { api } from "./_generated/api";
import { emptyGame, newPlayer } from "./test.setup";

afterEach(() => vi.useRealTimers());
const running = { taskId: "sample-running" };

test("a tick adds the XP and energy the server says, and a second tick that day is refused", async () => {
  const t = emptyGame();
  const tala = await newPlayer(t, "tala");
  await tala.mutation(api.tasks.tick, running);
  await expect(tala.mutation(api.tasks.tick, running)).rejects.toThrow("already ticked");
  expect(await tala.query(api.players.me, {})).toMatchObject({ energy: 100 });
  const { lifeSkills, tasks } = (await tala.query(api.tasks.list, {}))!;
  expect(lifeSkills.map((s) => s.xp)).toEqual([50, 0, 0, 0, 0]);
  expect(tasks.filter((task) => task.done).map((task) => task.id)).toEqual(["sample-running"]);
});

test("two quick presses on the same task still count once", async () => {
  const t = emptyGame();
  const tala = await newPlayer(t, "tala");
  await Promise.allSettled([tala.mutation(api.tasks.tick, running), tala.mutation(api.tasks.tick, running)]);
  expect(await t.run((ctx) => ctx.db.query("activityLogs").collect())).toHaveLength(1);
});

test("there is no daily cap: every different task pays (D-59)", async () => {
  const t = emptyGame();
  const tala = await newPlayer(t, "tala");
  const { tasks } = (await tala.query(api.tasks.list, {}))!;
  for (const task of tasks.filter((x) => x.rhythm === "daily")) await tala.mutation(api.tasks.tick, { taskId: task.id });
  expect(await tala.query(api.players.me, {})).toMatchObject({ energy: 500 });
  expect(await t.run((ctx) => ctx.db.query("playerDays").collect())).toMatchObject([{ energyEarned: 500, energySpent: 0 }]);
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
  await tala.mutation(api.tasks.tick, { taskId: "sample-golf" });
  await tala.mutation(api.tasks.remove, { entryId: (await entries(t))[0]._id });
  expect(await tala.query(api.players.me, {})).toMatchObject({ energy: 100 });
  const { lifeSkills, tasks } = (await tala.query(api.tasks.list, {}))!;
  expect(lifeSkills.find((skill) => skill.id === "running")!.xp).toBe(0);
  expect(lifeSkills.find((skill) => skill.id === "golf")!.xp).toBe(50);
  expect(tasks.find((task) => task.id === "sample-running")!.done).toBe(false);

  await tala.mutation(api.tasks.tick, running);
  expect((await entries(t)).map((entry) => entry.removedAt !== undefined)).toEqual([true, false, false]);
  expect(await tala.query(api.players.me, {})).toMatchObject({ energy: 200 });
});

test("a weekly entry gives back only XP, because it never paid energy", async () => {
  const t = emptyGame();
  const tala = await newPlayer(t, "tala");
  const weekly = (await tala.query(api.tasks.list, {}))!.tasks.find((task) => task.rhythm === "weekly")!;
  await tala.mutation(api.tasks.tick, { taskId: weekly.id });
  const xp = async () => (await tala.query(api.tasks.list, {}))!.lifeSkills.find((s) => s.id === weekly.lifeSkillId)!.xp;
  expect(await xp()).toBe(weekly.xp);
  await tala.mutation(api.tasks.remove, { entryId: (await entries(t))[0]._id });
  expect(await xp()).toBe(0);
  expect(await tala.query(api.players.me, {})).toMatchObject({ energy: 0 });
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
