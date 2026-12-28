// @vitest-environment edge-runtime
import { afterEach, expect, test, vi } from "vitest";
import { api, internal } from "./_generated/api";
import { emptyGame, newPlayer } from "./test.setup";

afterEach(() => vi.useRealTimers());

const NOON = Date.parse("2026-12-28T12:00:00+08:00");

test("a player saved on the old scale keeps the same worth of energy, moves, debts and wagers, once", async () => {
  vi.useFakeTimers({ now: NOON, toFake: ["Date"] });
  const t = emptyGame();
  const tala = await newPlayer(t, "tala");
  await newPlayer(t, "luis");
  await tala.mutation(api.tasks.tick, { taskId: "sample-running" });
  // As it was saved before the change: a task paid 20, one energy bought five moves, and one had been walked.
  await t.run(async (ctx) => {
    const [old, fresh] = await ctx.db.query("players").collect();
    await ctx.db.patch(old._id, { energy: 9, movesLeft: 4 });
    const [today] = await ctx.db.query("playerDays").collect();
    await ctx.db.patch(today._id, { energyEarned: 20, energySpent: 11 });
    await ctx.db.insert("playerDays", { playerId: old._id, day: "2026-12-26", energyEarned: 20, energySpent: 25, energyOwed: 3 });
    await ctx.db.patch((await ctx.db.query("activityLogs").first())!._id, { energy: 20 });
    const sides = { size: 1, wager: 10 };
    const challengeId = await ctx.db.insert("challenges", { ...sides, challengerId: old._id, challengedId: fresh._id, state: "accepted", acceptedAt: 1 });
    await ctx.db.insert("drafts", { ...sides, challengeId, playerAId: old._id, playerBId: fresh._id, picks: [], state: "complete", beganAt: 1, completedAt: 2 });
  });
  const saved = () =>
    t.run(async (ctx) => ({
      players: (await ctx.db.query("players").collect()).map(({ energy, movesLeft }) => ({ energy, movesLeft })),
      days: (await ctx.db.query("playerDays").collect()).map(({ energyEarned, energySpent, energyOwed }) => ({ energyEarned, energySpent, energyOwed })),
      logs: (await ctx.db.query("activityLogs").collect()).map(({ energy }) => energy),
      wagers: [...(await ctx.db.query("challenges").collect()), ...(await ctx.db.query("drafts").collect())].map(({ wager }) => wager),
    }));

  expect(await t.mutation(internal.energyScale.switchOver, {})).toEqual({ players: 1 });
  const after = await saved();
  expect(after).toEqual({
    // 9 energy and 4 paid moves could walk 49 steps, and still can. Luis was never on the old scale.
    players: [{ energy: 49, movesLeft: undefined }, { energy: 0, movesLeft: undefined }],
    days: [
      { energyEarned: 100, energySpent: 51, energyOwed: 0 },
      { energyEarned: 100, energySpent: 125, energyOwed: 15 },
    ],
    logs: [100],
    wagers: [50, 50],
  });

  expect(await t.mutation(internal.energyScale.switchOver, {})).toEqual({ players: 0 });
  expect(await saved()).toEqual(after);

  // What was spent before the change is still owed exactly when the task is removed after it.
  const entry = await t.run((ctx) => ctx.db.query("activityLogs").first());
  await tala.mutation(api.tasks.remove, { entryId: entry!._id });
  expect(await tala.query(api.players.me, {})).toMatchObject({ energy: -51 });
});
