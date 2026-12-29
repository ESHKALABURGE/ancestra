// @vitest-environment edge-runtime
import { expect, test } from "vitest";
import { api } from "./_generated/api";
import { findTask } from "./lifeSkills";
import { emptyGame, newPlayer, signUp, skillAtLevel2 } from "./test.setup";

test("all four players see every tick, newest first", async () => {
  const t = emptyGame();
  const four = [];
  for (const name of ["tala", "luis", "mara", "nilo"]) four.push(await newPlayer(t, name));
  for (const person of four) await person.mutation(api.tasks.tick, { taskId: "golf-9-holes" });
  await four[0].mutation(api.tasks.tick, { taskId: "cooking-simple" });
  for (const person of four) {
    const feed = (await person.query(api.feed.latest, {}))!;
    expect(feed.map((entry) => entry.who)).toEqual(["tala", "nilo", "mara", "luis", "tala"]);
    expect(feed[0]).toMatchObject({ task: "Cooked a meal at home", lifeSkillId: "cooking", xp: findTask("cooking-simple")!.xp });
  }
});

test("a removed tick stays in the feed for everyone, marked as removed", async () => {
  const t = emptyGame();
  const tala = await newPlayer(t, "tala");
  const luis = await newPlayer(t, "luis");
  await tala.mutation(api.tasks.tick, { taskId: "golf-9-holes" });
  await luis.mutation(api.tasks.tick, { taskId: "golf-9-holes" });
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
  await skillAtLevel2(t, "tala", "cooking");
  await tala.mutation(api.tasks.tick, { taskId: "cooking-first-family-recipe" });
  expect(await tala.query(api.feed.latest, {})).toMatchObject([{ task: "First family recipe", lifeSkillId: "cooking", xp: 40 }]);
});

/** Three players and a few days of entries, oldest first, on a clock that is the test's own. */
async function busyFeed() {
  const t = emptyGame();
  const [tala, luis] = [await newPlayer(t, "tala"), await newPlayer(t, "luis")];
  const people = (await tala.query(api.feed.people, {}))!;
  const idOf = (name: string) => people.find((one) => one.name === name)!.id;
  // More than two pages of 50, so that nothing here can come from the part that was already loaded.
  await t.run(async (ctx) => {
    for (let count = 0; count < 120; count += 1) {
      const lifeSkillId = count % 40 === 7 ? "golf" : "running";
      await ctx.db.insert("activityLogs", {
        playerId: idOf(count % 3 === 0 ? "luis" : "tala"),
        taskId: lifeSkillId === "golf" ? "golf-9-holes" : "running-1km",
        lifeSkillId,
        rhythm: "daily",
        day: "2026-12-01",
        period: String(count),
        xp: count,
        energy: 0,
        loggedAt: Date.now() - (120 - count) * 60_000,
        ...(count === 4 && { photo: { storageId: await ctx.storage.store(new Blob(["a"])), addedAt: 5 } }),
        ...(count === 9 && { secondPhoto: { storageId: await ctx.storage.store(new Blob(["b"])), addedAt: 4 } }),
      });
    }
  });
  type Choice = Omit<Parameters<typeof tala.query<typeof api.feed.page>>[1] & object, "paginationOpts">;
  /** Everything a choice gives, page after page, by the number each entry was made with. */
  const all = async (choice: Choice = {}, numItems = 20) => {
    const [seen, pages]: [number[], number[]] = [[], []];
    for (let cursor: string | null = null; ; ) {
      const found: Awaited<ReturnType<typeof tala.query<typeof api.feed.page>>> = await tala.query(api.feed.page, { ...choice, paginationOpts: { numItems, cursor } });
      seen.push(...found.page.map((entry) => entry.xp));
      pages.push(found.page.length);
      if (found.isDone) return { seen, pages };
      cursor = found.continueCursor;
    }
  };
  return { t, tala, luis, idOf, all };
}
const upTo120 = Array.from({ length: 120 }, (_, count) => count);

test("the whole feed comes a page at a time, newest or oldest first, and nothing is missing or twice", async () => {
  const { all } = await busyFeed();
  expect((await all()).seen).toEqual([...upTo120].reverse());
  expect((await all({ oldestFirst: true })).seen).toEqual(upTo120);
  // However much a browser asks for, a page stays small.
  for (const strange of [1e9, 50.9]) expect(Math.max(...(await all({}, strange)).pages)).toBe(50);
});

test("one player, one skill, or both, out of everything and not out of what was loaded", async () => {
  const { all, idOf } = await busyFeed();
  const golf = [7, 47, 87];
  expect((await all({ lifeSkillId: "golf" })).seen).toEqual([...golf].reverse());
  expect((await all({ playerId: idOf("luis") })).seen).toEqual(upTo120.filter((count) => count % 3 === 0).reverse());
  expect((await all({ playerId: idOf("luis"), lifeSkillId: "golf", oldestFirst: true })).seen).toEqual([87]);
  expect((await all({ lifeSkillId: "cooking" })).seen).toEqual([]);
});

test("only entries with a photo: the first or the second one counts, in the order they were logged", async () => {
  const { all, idOf } = await busyFeed();
  expect((await all({ withPhoto: true })).seen).toEqual([9, 4]);
  expect((await all({ withPhoto: true, oldestFirst: true })).seen).toEqual([4, 9]);
  expect((await all({ withPhoto: true, playerId: idOf("luis") })).seen).toEqual([9]);
  expect((await all({ withPhoto: true, lifeSkillId: "golf" })).seen).toEqual([]);
});

test("a page says the same about an entry as the newest entries do", async () => {
  const t = emptyGame();
  const [tala, luis] = [await newPlayer(t, "tala"), await newPlayer(t, "luis")];
  const entryId = await tala.mutation(api.tasks.tick, { taskId: "running-1km" });
  await luis.mutation(api.objections.object, { entryId, reason: "Really?" });
  for (const person of [tala, luis]) {
    const { page } = await person.query(api.feed.page, { paginationOpts: { numItems: 10, cursor: null } });
    expect(page).toEqual(await person.query(api.feed.latest, {}));
  }
});

test("only players can look", async () => {
  const t = emptyGame();
  expect(await t.query(api.feed.latest, {})).toBeNull();
  const stranger = await signUp(t, "stranger");
  expect(await stranger.query(api.feed.latest, {})).toBeNull();
  await (await newPlayer(t, "tala")).mutation(api.tasks.tick, { taskId: "running-1km" });
  for (const caller of [t, stranger]) {
    expect(await caller.query(api.feed.people, {})).toBeNull();
    for (const withPhoto of [true, false]) {
      expect(await caller.query(api.feed.page, { paginationOpts: { numItems: 10, cursor: null }, withPhoto })).toEqual({ page: [], isDone: true, continueCursor: "" });
    }
  }
});
