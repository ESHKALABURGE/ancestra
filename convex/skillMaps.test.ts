// @vitest-environment edge-runtime
import { expect, test } from "vitest";
import { LIFE_SKILL_IDS } from "../packages/contracts/src/index.ts";
import { api } from "./_generated/api";
import { emptyGame, newPlayer, signUp, skillAtLevel2 } from "./test.setup";

async function setXp(t: ReturnType<typeof emptyGame>, name: string, xp: number) {
  await t.run(async (ctx) => {
    const player = (await ctx.db.query("players").collect()).find((one) => one.displayName === name)!;
    await ctx.db.insert("playerLifeSkills", { playerId: player._id, lifeSkillId: "running", xp });
  });
}

test("every player sees how far everybody is, their own map first", async () => {
  const t = emptyGame();
  const tala = await newPlayer(t, "tala");
  const luis = await newPlayer(t, "luis");
  await setXp(t, "tala", 2000);
  const seen = (await luis.query(api.skillMaps.everyone, {}))!;
  expect(seen.map(({ displayName, you }) => [displayName, you])).toEqual([["luis", true], ["tala", false]]);
  const [own, theirs] = seen;
  expect(own!.total).toBe(LIFE_SKILL_IDS.length);
  // The same levels and the same open tasks and goals as tala sees on their own map.
  const list = (await tala.query(api.tasks.list, {}))!;
  const road = (await tala.query(api.unlocks.list, {}))!;
  expect(theirs!.lifeSkills).toEqual(list.lifeSkills);
  expect(theirs!.total).toBe(road.total);
  const open = [...list.tasks, ...list.quests!].filter((one) => !one.locked).map(({ id }) => id);
  expect(theirs!.reached).toEqual([...open, ...road.unlocks.filter((one) => one.reached).map(({ id }) => id)]);
  expect(theirs!.reached.length).toBeGreaterThan(own!.reached.length);
});

test("it says nothing about what anybody logged", async () => {
  const t = emptyGame();
  const tala = await newPlayer(t, "tala");
  const luis = await newPlayer(t, "luis");
  await skillAtLevel2(t, "tala", "cooking");
  const before = (await luis.query(api.skillMaps.everyone, {}))![1]!;
  await tala.mutation(api.tasks.tick, { taskId: "cooking-first-family-recipe" });
  const after = (await luis.query(api.skillMaps.everyone, {}))![1]!;
  expect(Object.keys(after).sort()).toEqual(["displayName", "lifeSkills", "playerId", "reached", "total", "you"]);
  expect(after.reached).toEqual(before.reached);
});

test("only players can look", async () => {
  const t = emptyGame();
  expect(await t.query(api.skillMaps.everyone, {})).toBeNull();
  expect(await (await signUp(t, "stranger")).query(api.skillMaps.everyone, {})).toBeNull();
});
