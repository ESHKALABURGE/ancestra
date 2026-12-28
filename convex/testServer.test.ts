// @vitest-environment edge-runtime
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { api, internal } from "./_generated/api";
import { emptyGame, newPlayer } from "./test.setup";
import * as testServer from "./testServer";
import { UNLOCKS } from "./unlocks";

type Game = ReturnType<typeof emptyGame>;
const raise = (t: Game, displayName: string, totalLevel: number) => t.mutation(internal.testServer.raiseLevel, { displayName, totalLevel });
const skills = (t: Game) => t.run((ctx) => ctx.db.query("playerLifeSkills").collect());

beforeEach(() => vi.stubEnv("TEST_SERVER", "yes"));
afterEach(() => vi.unstubAllEnvs());

test("a player reaches exactly the level that opens each thing, and nobody else changes", async () => {
  const t = emptyGame();
  const tala = await newPlayer(t, "tala");
  const ben = await newPlayer(t, "ben");
  for (const { level } of Object.values(UNLOCKS)) {
    expect(await raise(t, "tala", level)).toEqual({ totalLevel: level });
    expect(await tala.query(api.players.me, {})).toMatchObject({ totalLevel: level });
    const { unlocks } = (await tala.query(api.unlocks.list, {}))!;
    expect(unlocks.map((one) => one.reached)).toEqual(unlocks.map((one) => one.level <= level));
  }
  expect(await ben.query(api.players.me, {})).toMatchObject({ totalLevel: 5 });
});

test("a task ticked before is kept, and removing it loses the level again", async () => {
  const t = emptyGame();
  const tala = await newPlayer(t, "tala");
  await tala.mutation(api.tasks.tick, { taskId: "sample-running" });
  await raise(t, "tala", UNLOCKS.breeding.level);
  const breedingOpen = async () => (await tala.query(api.unlocks.list, {}))!.unlocks.find(({ id }) => id === "breeding")!.reached;
  expect(await breedingOpen()).toBe(true);
  const [entry] = await t.run((ctx) => ctx.db.query("activityLogs").collect());
  await tala.mutation(api.tasks.remove, { entryId: entry._id });
  expect(await breedingOpen()).toBe(false);
});

test("it does nothing on a server that is not marked as the test server", async () => {
  const t = emptyGame();
  await newPlayer(t, "tala");
  for (const setting of [undefined, "", "no", "true", "YES"]) {
    vi.stubEnv("TEST_SERVER", setting);
    await expect(raise(t, "tala", 40), String(setting)).rejects.toThrow("only works on the test server");
  }
  expect(await skills(t)).toEqual([]);
});

test("nothing here can be called from a browser, not even on the test server", () => {
  // Convex answers a browser only for what is public. cheating.test.ts makes sure of the same for every file.
  expect(Object.keys(testServer)).toEqual(["raiseLevel"]);
  for (const [name, one] of Object.entries(testServer)) {
    expect(one, name).toHaveProperty("isInternal", true);
    expect(one, name).not.toHaveProperty("isPublic");
  }
});

test("a level that is not higher, or that nobody can have, is refused and saves nothing", async () => {
  const t = emptyGame();
  await newPlayer(t, "tala");
  for (const wrong of [5, 0, -1, 7.5, NaN]) await expect(raise(t, "tala", wrong), String(wrong)).rejects.toThrow("Give a whole number above that");
  for (const wrong of [496, Infinity]) await expect(raise(t, "tala", wrong), String(wrong)).rejects.toThrow();
  expect(await skills(t)).toEqual([]);
  expect(await raise(t, "tala", 495)).toEqual({ totalLevel: 495 });
});

test("a name that nobody has, or that two players have, is refused", async () => {
  const t = emptyGame();
  await newPlayer(t, "tala");
  await expect(raise(t, "ben", 40)).rejects.toThrow('no player called "ben"');
  await newPlayer(t, "ben");
  await t.run(async (ctx) => {
    for (const { _id } of await ctx.db.query("players").collect()) await ctx.db.patch(_id, { displayName: "tala" });
  });
  await expect(raise(t, "tala", 40)).rejects.toThrow("More than one player");
  expect(await skills(t)).toEqual([]);
});
