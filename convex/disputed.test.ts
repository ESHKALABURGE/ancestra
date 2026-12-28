// @vitest-environment edge-runtime
import { afterEach, expect, test, vi } from "vitest";
import { api } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { emptyGame, newPlayer } from "./test.setup";

const at = (time: string) => vi.setSystemTime(Date.parse(`${time}+08:00`));
afterEach(() => vi.useRealTimers());

/** Tala's day resets at 04:00. Tala is the one who is counted. */
async function start() {
  vi.useFakeTimers({ toFake: ["Date"] });
  at("2026-12-28T20:00:00");
  const t = emptyGame();
  const tala = await newPlayer(t, "tala", "04:00");
  const luis = await newPlayer(t, "luis", "09:00");
  const mara = await newPlayer(t, "mara");
  const talaId = await t.run(async (ctx) => (await ctx.db.query("players").collect()).find((p) => p.displayName === "tala")!._id);
  /** Saves ticks of Tala, made right now. */
  const ticks = (howMany: number) =>
    t.run(async (ctx) => {
      const ids: Id<"activityLogs">[] = [];
      for (let i = 0; i < howMany; i += 1) {
        const id = await ctx.db.insert("activityLogs", {
          playerId: talaId,
          taskId: `task-${i}`,
          lifeSkillId: "running",
          rhythm: "daily",
          day: "2026-12-28",
          period: "2026-12-28",
          xp: 0,
          energy: 0,
          loggedAt: Date.now(),
        });
        ids.push(id);
      }
      if (!(await ctx.db.query("playerLifeSkills").first())) {
        await ctx.db.insert("playerLifeSkills", { playerId: talaId, lifeSkillId: "running", xp: 0 });
      }
      return ids;
    });
  type Person = typeof tala;
  const object = (person: Person, entryId: Id<"activityLogs">) =>
    person.mutation(api.objections.object, { entryId, reason: "You were at home." });
  const withdraw = async (person: Person, entryId: Id<"activityLogs">) => {
    const entry = (await person.query(api.feed.latest, {}))!.find((one) => one.id === entryId)!;
    await person.mutation(api.objections.withdraw, { objectionId: entry.objections.find((one) => one.mine)!.id });
  };
  const remove = (entryId: Id<"activityLogs">) => tala.mutation(api.tasks.remove, { entryId });
  const shown = () => tala.query(api.disputed.mine, {});
  return { t, tala, luis, mara, talaId, ticks, object, withdraw, remove, shown };
}

test("the example in honesty.md: 2 of 40 is 5%, and everyone sees the same", async () => {
  const { tala, luis, talaId, ticks, object, withdraw, remove, shown } = await start();
  const [open, removed, withdrawn] = await ticks(40);
  await object(luis, open);
  await object(luis, removed);
  await remove(removed);
  await object(luis, withdrawn);
  await withdraw(luis, withdrawn);
  const five = { percent: 5, disputed: 2, counted: 40, windowDays: 30 };
  expect(await shown()).toEqual(five);
  expect(await luis.query(api.disputed.ofPlayer, { playerId: talaId })).toEqual(five);
  // It counts what a player ticked, never what they objected to.
  expect(await luis.query(api.disputed.mine, {})).toMatchObject({ percent: null, counted: 0 });
  // Replying changes nothing.
  const entry = (await tala.query(api.feed.latest, {}))!.find((one) => one.id === open)!;
  await tala.mutation(api.objections.reply, { objectionId: entry.objections[0].id, text: "I ran indoors." });
  expect(await shown()).toEqual(five);
});

test("a real tick is counted, and there is no percentage before the first one", async () => {
  const { tala, shown } = await start();
  expect(await shown()).toEqual({ percent: null, disputed: 0, counted: 0, windowDays: 30 });
  await tala.mutation(api.tasks.tick, { taskId: "sample-running" });
  expect(await shown()).toEqual({ percent: 0, disputed: 0, counted: 1, windowDays: 30 });
});

test("a task removed with no objection open is not counted, also when one was withdrawn first", async () => {
  const { luis, ticks, object, withdraw, remove, shown } = await start();
  const [plain, settled] = await ticks(2);
  await remove(plain);
  expect(await shown()).toMatchObject({ percent: 0, counted: 1 });
  await object(luis, settled);
  await withdraw(luis, settled);
  await remove(settled);
  expect(await shown()).toMatchObject({ percent: null, disputed: 0, counted: 0 });
});

test("a task counts once however many object, and stays disputed until every objection is withdrawn", async () => {
  const { luis, mara, ticks, object, withdraw, shown } = await start();
  const [entry] = await ticks(4);
  await object(luis, entry);
  await object(mara, entry);
  expect(await shown()).toMatchObject({ percent: 25, disputed: 1, counted: 4 });
  await withdraw(luis, entry);
  expect(await shown()).toMatchObject({ percent: 25, disputed: 1 });
  await withdraw(mara, entry);
  expect(await shown()).toMatchObject({ percent: 0, disputed: 0, counted: 4 });
});

test("a task stops counting 30 of the player's own days later, even with an objection still open", async () => {
  const { luis, ticks, object, shown } = await start();
  // 03:00 is still Monday 28 December for Tala.
  at("2026-12-29T03:00:00");
  const [entry] = await ticks(1);
  await object(luis, entry);
  // The 30th day, 28 December included, is 26 January. It ends at 04:00 the next morning.
  at("2027-01-27T03:59:00");
  expect(await shown()).toMatchObject({ percent: 100, disputed: 1, counted: 1 });
  at("2027-01-27T04:00:00");
  expect(await shown()).toMatchObject({ percent: null, disputed: 0, counted: 0 });
});

test("signed out, or for a player who does not exist, there is nothing", async () => {
  const { t, luis, talaId } = await start();
  expect(await t.query(api.disputed.mine, {})).toBeNull();
  expect(await t.query(api.disputed.ofPlayer, { playerId: talaId })).toBeNull();
  expect(await luis.query(api.disputed.ofPlayer, { playerId: "nobody" })).toBeNull();
});
