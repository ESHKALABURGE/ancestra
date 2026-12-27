// @vitest-environment edge-runtime
import { expect, test } from "vitest";
import { api } from "./_generated/api";
import { emptyGame, newPlayer, signUp } from "./test.setup";

test("all four players see every tick, newest first", async () => {
  const t = emptyGame();
  const four = [];
  for (const name of ["tala", "luis", "mara", "nilo"]) four.push(await newPlayer(t, name));
  for (const person of four) await person.mutation(api.tasks.tick, { taskId: "sample-golf" });
  await four[0].mutation(api.tasks.tick, { taskId: "sample-cooking" });
  for (const person of four) {
    const feed = (await person.query(api.feed.latest, {}))!;
    expect(feed.map((entry) => entry.who)).toEqual(["tala", "nilo", "mara", "luis", "tala"]);
    expect(feed[0]).toMatchObject({ task: "Sample cooking task", lifeSkillId: "cooking", xp: 50 });
  }
});

test("a removed tick is not shown, and only players can look", async () => {
  const t = emptyGame();
  const tala = await newPlayer(t, "tala");
  await tala.mutation(api.tasks.tick, { taskId: "sample-golf" });
  await t.run(async (ctx) => {
    const log = await ctx.db.query("activityLogs").first();
    await ctx.db.patch(log!._id, { removedAt: Date.now() });
  });
  expect(await tala.query(api.feed.latest, {})).toEqual([]);
  expect(await t.query(api.feed.latest, {})).toBeNull();
  expect(await (await signUp(t, "stranger")).query(api.feed.latest, {})).toBeNull();
});
