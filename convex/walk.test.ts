// @vitest-environment edge-runtime
import { expect, test } from "vitest";
import type { Doc } from "./_generated/dataModel";
import { api } from "./_generated/api";
import { emptyGame, newPlayer } from "./test.setup";

type Game = ReturnType<typeof emptyGame>;
/** Changes the only player in the test directly, to set up a situation. */
const setPlayer = (t: Game, change: Partial<Doc<"players">>) =>
  t.run(async (ctx) => ctx.db.patch((await ctx.db.query("players").first())!._id, change));

test("a step costs energy, and the new place is still there next time", async () => {
  const t = emptyGame();
  const tala = await newPlayer(t, "tala");
  await expect(tala.mutation(api.walk.move, { direction: "up" })).rejects.toThrow("out of energy");
  await setPlayer(t, { energy: 20 });
  await tala.mutation(api.walk.move, { direction: "up" });
  await tala.mutation(api.walk.move, { direction: "left" });
  expect(await tala.query(api.walk.here, {})).toMatchObject({ position: { tile: { x: 6, y: 6 } }, movesLeft: 3 });
  expect(await tala.query(api.players.me, {})).toMatchObject({ energy: 19 });
  expect(await t.run((ctx) => ctx.db.query("playerDays").first())).toMatchObject({ energySpent: 1 });
});

test("a refused step changes nothing", async () => {
  const t = emptyGame();
  const tala = await newPlayer(t, "tala");
  await setPlayer(t, { energy: 20, position: { region: { x: 1, y: 1 }, map: { x: 1, y: 0 }, tile: { x: 7, y: 0 } } });
  await expect(tala.mutation(api.walk.move, { direction: "up" })).rejects.toThrow("edge");
  expect(await tala.query(api.players.me, {})).toMatchObject({ energy: 20 });
});
