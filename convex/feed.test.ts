// @vitest-environment edge-runtime
import { expect, test } from "vitest";
import { api } from "./_generated/api";
import { findTask } from "./lifeSkills";
import { emptyGame, newPlayer, signUp } from "./test.setup";

test("all four players see every tick, newest first", async () => {
  const t = emptyGame();
  const four = [];
  for (const name of ["tala", "luis", "mara", "nilo"]) four.push(await newPlayer(t, name));
  for (const person of four) await person.mutation(api.tasks.tick, { taskId: "golf-few-holes" });
  await four[0].mutation(api.tasks.tick, { taskId: "cooking-simple" });
  for (const person of four) {
    const feed = (await person.query(api.feed.latest, {}))!;
    expect(feed.map((entry) => entry.who)).toEqual(["tala", "nilo", "mara", "luis", "tala"]);
    expect(feed[0]).toMatchObject({ task: "Cooked something simple", lifeSkillId: "cooking", xp: findTask("cooking-simple")!.xp });
  }
});

test("a removed tick stays in the feed for everyone, marked as removed", async () => {
  const t = emptyGame();
  const tala = await newPlayer(t, "tala");
  const luis = await newPlayer(t, "luis");
  await tala.mutation(api.tasks.tick, { taskId: "golf-few-holes" });
  await luis.mutation(api.tasks.tick, { taskId: "golf-few-holes" });
  const [, first] = (await tala.query(api.feed.latest, {}))!;
  await tala.mutation(api.tasks.remove, { entryId: first.id });
  const seen = async (person: typeof tala) =>
    (await person.query(api.feed.latest, {}))!.map(({ who, mine, removed }) => ({ who, mine, removed }));
  expect(await seen(tala)).toEqual([
    { who: "luis", mine: false, removed: false },
    { who: "tala", mine: true, removed: true },
  ]);
  expect(await seen(luis)).toEqual([
    { who: "luis", mine: true, removed: false },
    { who: "tala", mine: false, removed: true },
  ]);
});

test("a finished quest is in the feed by its name, like a task", async () => {
  const t = emptyGame();
  const tala = await newPlayer(t, "tala");
  await tala.mutation(api.tasks.tick, { taskId: "cooking-first-family-recipe" });
  expect(await tala.query(api.feed.latest, {})).toMatchObject([{ task: "First family recipe", lifeSkillId: "cooking", xp: 40 }]);
});

test("only players can look", async () => {
  const t = emptyGame();
  expect(await t.query(api.feed.latest, {})).toBeNull();
  expect(await (await signUp(t, "stranger")).query(api.feed.latest, {})).toBeNull();
});
