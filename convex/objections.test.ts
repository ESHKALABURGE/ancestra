// @vitest-environment edge-runtime
import { afterEach, expect, test, vi } from "vitest";
import { api } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { OBJECTION_MAX_LETTERS } from "./settings";
import { emptyGame, newPlayer } from "./test.setup";

const at = (time: string) => vi.setSystemTime(Date.parse(`${time}+08:00`));
afterEach(() => vi.useRealTimers());

/** Tala's day resets at 04:00. Tala ticks a run on Monday evening. Luis's day resets at 09:00, which must not matter. */
async function start() {
  vi.useFakeTimers({ toFake: ["Date"] });
  at("2026-12-28T20:00:00");
  const t = emptyGame();
  const tala = await newPlayer(t, "tala", "04:00");
  const luis = await newPlayer(t, "luis", "09:00");
  const mara = await newPlayer(t, "mara");
  await tala.mutation(api.tasks.tick, { taskId: "running-1km" });
  type Person = typeof tala;
  const entry = async (person: Person) => (await person.query(api.feed.latest, {}))!.at(-1)!;
  const entryId = (await entry(tala)).id;
  const object = (person: Person, reason = "You were at home.") => person.mutation(api.objections.object, { entryId, reason });
  const withdraw = (person: Person, objectionId: Id<"objections">) => person.mutation(api.objections.withdraw, { objectionId });
  return { t, tala, luis, mara, entry, entryId, object, withdraw };
}

test("a player objects with a reason, everyone sees it on the entry, and the objector withdraws it", async () => {
  const { tala, luis, mara, entry, object, withdraw } = await start();
  expect(await entry(luis)).toMatchObject({ canObject: true, objections: [] });
  await object(luis, "  You were at home.  ");
  for (const person of [tala, luis, mara]) {
    expect((await entry(person)).objections).toMatchObject([{ who: "luis", reason: "You were at home.", mine: person === luis }]);
  }
  expect((await entry(luis)).canObject).toBe(false);
  const [{ id }] = (await entry(luis)).objections;
  await expect(withdraw(mara, id)).rejects.toThrow("Only the player who objected");
  await withdraw(luis, id);
  for (const person of [tala, luis, mara]) expect((await entry(person)).objections).toEqual([]);
  await expect(withdraw(luis, id)).rejects.toThrow("already withdrew");
});

test("each other player can have one open objection, and can object again after withdrawing", async () => {
  const { luis, mara, entry, object, withdraw } = await start();
  await object(luis);
  await expect(object(luis)).rejects.toThrow("already objected");
  await object(mara);
  expect((await entry(luis)).objections.map((one) => one.who)).toEqual(["luis", "mara"]);
  await withdraw(luis, (await entry(luis)).objections[0].id);
  await object(luis);
  expect((await entry(luis)).objections.map((one) => one.who)).toEqual(["mara", "luis"]);
});

test("nobody objects to their own entry, without a reason, with a very long one, or signed out", async () => {
  const { t, tala, luis, entryId, entry, object } = await start();
  expect((await entry(tala)).canObject).toBe(false);
  await expect(object(tala)).rejects.toThrow("your own entry");
  await expect(object(luis, "   ")).rejects.toThrow("Write why");
  await expect(object(luis, "a".repeat(OBJECTION_MAX_LETTERS + 1))).rejects.toThrow("at most");
  await expect(t.mutation(api.objections.object, { entryId, reason: "No." })).rejects.toThrow("sign in");
});

test("objecting closes at the end of the next day, by the reset time of the player who ticked it", async () => {
  const { luis, mara, entry, object, withdraw } = await start();
  at("2026-12-30T03:59:00");
  expect((await entry(luis)).canObject).toBe(true);
  await object(luis);
  at("2026-12-30T04:00:00");
  expect((await entry(mara)).canObject).toBe(false);
  await expect(object(mara)).rejects.toThrow("too late");
  // One that is already open stays open, and can still be withdrawn.
  const { objections } = await entry(luis);
  expect(objections).toHaveLength(1);
  await withdraw(luis, objections[0].id);
  expect((await entry(luis)).objections).toEqual([]);
});

test("once an entry is removed its objections are settled: no new one, and an open one stays", async () => {
  const { tala, luis, mara, entry, entryId, object, withdraw } = await start();
  await object(luis);
  await tala.mutation(api.tasks.remove, { entryId });
  expect(await entry(mara)).toMatchObject({ removed: true, canObject: false, objections: [{ who: "luis" }] });
  await expect(object(mara)).rejects.toThrow("already removed");
  await expect(withdraw(luis, (await entry(luis)).objections[0].id)).rejects.toThrow("already removed");
});

test("the player who ticked it replies once, and both players see the reply", async () => {
  const { t, tala, luis, mara, entry, object } = await start();
  await object(luis);
  const [{ id: objectionId, reply }] = (await entry(luis)).objections;
  expect(reply).toBeNull();
  const answer = (person: typeof tala, text = "I ran indoors.") => person.mutation(api.objections.reply, { objectionId, text });
  await expect(answer(luis)).rejects.toThrow("Only the player who ticked");
  await expect(answer(mara)).rejects.toThrow("Only the player who ticked");
  await expect(t.mutation(api.objections.reply, { objectionId, text: "Hello." })).rejects.toThrow("sign in");
  await expect(answer(tala, " ")).rejects.toThrow("Write your reply");
  at("2027-01-20T12:00:00"); // long after new objections closed
  await answer(tala);
  for (const person of [tala, luis]) expect((await entry(person)).objections).toMatchObject([{ who: "luis", reply: "I ran indoors." }]);
  await expect(answer(tala)).rejects.toThrow("already replied");
});

test("each objection to an entry gets its own reply", async () => {
  const { tala, luis, mara, entry, object } = await start();
  await object(luis);
  await object(mara);
  const [, second] = (await entry(tala)).objections;
  await tala.mutation(api.objections.reply, { objectionId: second.id, text: "Ask Luis." });
  expect((await entry(mara)).objections).toMatchObject([
    { who: "luis", reply: null },
    { who: "mara", reply: "Ask Luis." },
  ]);
});

test("a withdrawn objection and a removed entry take no reply", async () => {
  const { tala, luis, mara, entry, entryId, object, withdraw } = await start();
  await object(luis);
  await object(mara);
  const [first, second] = (await entry(tala)).objections;
  await withdraw(luis, first.id);
  await expect(tala.mutation(api.objections.reply, { objectionId: first.id, text: "No." })).rejects.toThrow("withdrawn");
  await tala.mutation(api.tasks.remove, { entryId });
  await expect(tala.mutation(api.objections.reply, { objectionId: second.id, text: "No." })).rejects.toThrow("already removed");
});

test("the bell hears of an open objection however old the entry is, and of a reply, and nobody hears what is not for them", async () => {
  const { tala, luis, mara, object, withdraw } = await start();
  const news = (person: typeof tala) => person.query(api.objections.forMe, {});
  expect(await news(tala)).toEqual([]);
  await object(luis);
  // A week later it still waits.
  at("2027-01-05T12:00:00");
  expect(await news(tala)).toMatchObject([{ kind: "objection", who: "luis", task: "Ran 1 km", text: "You were at home." }]);
  // When somebody objected, and not when the entry was logged or looked at.
  expect(new Date((await news(tala))![0].at).toISOString()).toMatch(/^2026-12-28/);
  expect(await news(luis)).toEqual([]);
  expect(await news(mara)).toEqual([]);

  const [{ id }] = (await news(tala))!;
  await tala.mutation(api.objections.reply, { objectionId: id, text: "Luis was not there." });
  expect(await news(tala)).toEqual([]);
  expect(await news(luis)).toMatchObject([{ kind: "reply", who: "tala", text: "Luis was not there." }]);
  await withdraw(luis, id);
  expect(await news(luis)).toEqual([]);

});

test("nothing is said about an entry that was removed", async () => {
  const { tala, mara, entryId, object } = await start();
  await object(mara, "I saw you.");
  expect(await tala.query(api.objections.forMe, {})).toHaveLength(1);
  await tala.mutation(api.tasks.remove, { entryId });
  expect(await tala.query(api.objections.forMe, {})).toEqual([]);
});
