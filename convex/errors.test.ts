// @vitest-environment edge-runtime
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { api } from "./_generated/api";
import { ERROR_SETTINGS } from "./errorSettings";
import { emptyGame, playerWithStarter, signUp } from "./test.setup";

const NOON = Date.parse("2026-12-28T12:00:00+08:00");
beforeEach(() => {
  vi.useFakeTimers({ now: NOON, toFake: ["Date", "setTimeout", "clearTimeout"] });
  vi.stubEnv("ERROR_READERS", "tala, Mira");
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

const ERROR = {
  part: "server" as const,
  page: "world",
  serverFunction: "walk:move",
  kind: "TypeError",
  places: ["handler convex/walk.ts:120:7", "(no name) assets/index-abc.js:1:200"],
  requestId: "0123abcd",
  siteVersion: "0123456",
  words: "x is not a function",
};
const rows = (t: ReturnType<typeof emptyGame>) => t.run((ctx) => ctx.db.query("errors").collect());
const later = (seconds: number) => vi.setSystemTime(Date.now() + seconds * 1000);
/** The test database moves the clock on by a thousandth of a second now and then. */
const about = (moment: number) => expect.closeTo(moment, -2);
const quiet = ERROR_SETTINGS.quietSeconds + 1;

test("an error is saved with the player, the page, the time and what failed", async () => {
  const t = emptyGame();
  const luis = await playerWithStarter(t, "luis");
  await luis.mutation(api.errors.save, ERROR);
  const player = (await t.run((ctx) => ctx.db.query("players").first()))!;
  const { words: _, ...kept } = ERROR;
  expect(await rows(t)).toMatchObject([{ ...kept, playerId: player._id, times: 1, firstAt: about(NOON), lastAt: about(NOON) }]);
});

test("only the players on the private list can read them", async () => {
  const t = emptyGame();
  const [tala, luis, mira] = [await playerWithStarter(t, "Tala"), await playerWithStarter(t, "luis"), await playerWithStarter(t, "mira")];
  await luis.mutation(api.errors.save, ERROR);
  for (const reader of [tala, mira]) expect(await reader.query(api.errors.latest, {})).toMatchObject([{ who: "luis", page: "world", times: 1 }]);
  // Not even the player it happened to.
  expect(await luis.query(api.errors.latest, {})).toBeNull();
  expect(await t.query(api.errors.latest, {})).toBeNull();
});

test("a player who calls themself like somebody on the list still reads nothing", async () => {
  const t = emptyGame();
  const faker = await signUp(t, "faker");
  await faker.mutation(api.players.create, { displayName: "tala", resetTime: "03:00", timeZone: "Asia/Manila", classId: "emberoth" });
  expect(await faker.query(api.errors.latest, {})).toBeNull();
});

test("without the setting nobody can read them", async () => {
  const t = emptyGame();
  const tala = await playerWithStarter(t, "tala");
  for (const none of [undefined, "", " , "]) {
    vi.stubEnv("ERROR_READERS", none);
    expect(await tala.query(api.errors.latest, {})).toBeNull();
  }
});

test("names of skills and maps are saved only while the setting says trial", async () => {
  const t = emptyGame();
  const luis = await playerWithStarter(t, "luis");
  for (const [index, off] of [undefined, "", "yes", "false", "TRIAL"].entries()) {
    vi.stubEnv("ERROR_NAMES", off);
    await luis.mutation(api.errors.save, { ...ERROR, serverFunction: `walk:off${index}` });
  }
  for (const row of await rows(t)) {
    expect(row.names).toBeUndefined();
    expect(JSON.stringify(row)).not.toMatch(/Wakeshore|emberoth|not a function/i);
  }
  vi.stubEnv("ERROR_NAMES", "trial");
  await luis.mutation(api.errors.save, { ...ERROR, serverFunction: "walk:on" });
  const { names } = (await rows(t)).at(-1)!;
  expect(names).toMatchObject({ words: "x is not a function", map: expect.stringContaining(", map 1,1, tile ") });
  expect(names!.skillIds).toHaveLength(5);
});

test("once names are off again, the next time the same error comes its names go too", async () => {
  const t = emptyGame();
  const luis = await playerWithStarter(t, "luis");
  vi.stubEnv("ERROR_NAMES", "trial");
  await luis.mutation(api.errors.save, ERROR);
  vi.stubEnv("ERROR_NAMES", undefined);
  later(quiet);
  await luis.mutation(api.errors.save, ERROR);
  const [row, ...more] = await rows(t);
  expect(more).toEqual([]);
  expect(row.times).toBe(2);
  expect(row.names).toBeUndefined();
});

test("the same error again is counted, not saved again, and one that never stops writes little", async () => {
  const t = emptyGame();
  const luis = await playerWithStarter(t, "luis");
  for (let i = 0; i < 20; i++) await luis.mutation(api.errors.save, { ...ERROR, requestId: `${i}` });
  expect(await rows(t)).toMatchObject([{ times: 1 }]);
  later(quiet);
  await luis.mutation(api.errors.save, { ...ERROR, requestId: "abc" });
  expect(await rows(t)).toMatchObject([{ times: 2, firstAt: about(NOON), lastAt: about(NOON + quiet * 1000), requestId: "abc" }]);
});

test("one player can never fill the table, and the oldest makes room", async () => {
  const t = emptyGame();
  const [luis, mira] = [await playerWithStarter(t, "luis"), await playerWithStarter(t, "mira")];
  await mira.mutation(api.errors.save, ERROR);
  for (let i = 0; i < ERROR_SETTINGS.mostPerPlayer + 3; i++) {
    later(1);
    await luis.mutation(api.errors.save, { ...ERROR, serverFunction: `walk:f${i}` });
  }
  const names = (await rows(t)).map((row) => row.serverFunction);
  expect(names).toHaveLength(ERROR_SETTINGS.mostPerPlayer + 1);
  expect(names).toContain("walk:move");
  expect(names).not.toContain("walk:f2");
  expect(names).toContain("walk:f3");
});

test("anything that is not what our own page sends is dropped", async () => {
  const t = emptyGame();
  const luis = await playerWithStarter(t, "luis");
  const text = "my password is hunter2 ".repeat(500);
  await luis.mutation(api.errors.save, {
    part: "page",
    page: text,
    serverFunction: text,
    kind: text,
    places: [text, ...Array.from({ length: 500 }, (_, i) => `go convex/walk.ts:${i}:1`)],
    requestId: text,
    siteVersion: text,
    words: text,
  });
  const [row] = await rows(t);
  expect(JSON.stringify(row)).not.toContain("hunter2");
  expect(row).toMatchObject({ page: "unknown", kind: "Error" });
  expect(row.places).toHaveLength(6);
});

test("the fight that was going on is saved by its id, and one that is over is not", async () => {
  const t = emptyGame();
  const luis = await playerWithStarter(t, "luis");
  const fightId = await t.run(async (ctx) => {
    const player = (await ctx.db.query("players").first())!;
    return ctx.db.insert("encounters", {
      playerId: player._id,
      kind: "wild",
      encounterRef: "somewhere",
      position: player.position,
      teamIds: player.teamIds,
      seed: 1,
      startedAt: NOON,
    });
  });
  await luis.mutation(api.errors.save, ERROR);
  expect((await rows(t))[0].fightId).toBe(fightId);
  await t.run((ctx) => ctx.db.patch(fightId, { outcome: { result: "fled", endedBy: "played", endedAt: NOON } }));
  later(quiet);
  await luis.mutation(api.errors.save, ERROR);
  expect((await rows(t))[0].fightId).toBeUndefined();
});
