// @vitest-environment edge-runtime
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { api, internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { PRESENCE_SETTINGS } from "./presenceSettings";
import { closeGame, emptyGame, playerWithStarter } from "./test.setup";

const SECOND = 1000;
const SIGNAL = PRESENCE_SETTINGS.signalSeconds * SECOND;
const AWAY = PRESENCE_SETTINGS.awayAfterSeconds * SECOND;

// The clock and the server's timers are both the test's own, so a timer goes off only when a test lets time pass.
beforeEach(() => void vi.useFakeTimers({ now: Date.parse("2026-12-28T12:00:00+08:00"), toFake: ["Date", "setTimeout", "clearTimeout"] }));
afterEach(() => void vi.useRealTimers());

type Game = ReturnType<typeof emptyGame>;
type Person = Awaited<ReturnType<typeof playerWithStarter>>;

/** A new player whose browser has never signalled. */
async function away(t: Game, name: string) {
  const person = await playerWithStarter(t, name);
  const id = (await t.run((ctx) => ctx.db.query("players").collect())).find((player) => player.displayName === name)!._id;
  await closeGame(t, id);
  return { person, id };
}
const signal = (person: Person) => person.mutation(api.presence.signal, {});
/** Lets this much time pass on the server, with nobody asking it anything, and waits for its timers. */
async function pass(t: Game, ms: number) {
  vi.advanceTimersByTime(ms);
  await t.finishInProgressScheduledFunctions();
}
const timersWaiting = (t: Game) =>
  t.run(async (ctx) => (await ctx.db.system.query("_scheduled_functions").collect()).filter((job) => job.state.kind === "pending").length);

/** What one player's lobby says about the only other player. */
const seenBy = async (person: Person) => {
  const [{ canChallenge, reason }] = (await person.query(api.challenges.challengeable, {}))!.players;
  return { canChallenge, reason };
};
const FREE = { canChallenge: true, reason: null };
const OFFLINE = { canChallenge: false, reason: "luis is not online." };
const challenge = (from: Person, playerId: Id<"players">) => from.mutation(api.challenges.send, { playerId, size: 1, wager: 0 });

test("a player is online once their game is open, and the server marks them away soon after it is closed", async () => {
  const t = emptyGame();
  const tala = await away(t, "tala");
  const luis = await away(t, "luis");
  await signal(tala.person);
  // Luis has a player but has not opened the game.
  expect(await seenBy(tala.person)).toEqual(OFFLINE);
  await expect(challenge(tala.person, luis.id)).rejects.toThrow("luis is not online.");

  await signal(luis.person);
  expect(await seenBy(tala.person)).toEqual(FREE);
  // One lost signal does not make him look away.
  await pass(t, 2 * SIGNAL);
  expect(await seenBy(tala.person)).toEqual(FREE);

  // He has closed it. Nobody asks the server anything, and it notices by itself.
  await pass(t, AWAY - 2 * SIGNAL + SECOND);
  expect(await seenBy(tala.person)).toEqual(OFFLINE);
  await expect(challenge(tala.person, luis.id)).rejects.toThrow("luis is not online.");

  // He is back.
  await signal(luis.person);
  expect(await seenBy(tala.person)).toEqual(FREE);
  await challenge(tala.person, luis.id);
});

test("a player who stays is never marked away, with one timer and no write that a screen would see", async () => {
  const t = emptyGame();
  const tala = await away(t, "tala");
  const luis = await away(t, "luis");
  await signal(luis.person);
  const rows = () => t.run(async (ctx) => [await ctx.db.query("presence").collect(), await ctx.db.query("players").collect()]);
  const before = await rows();
  for (let count = 0; count < 20; count += 1) {
    await pass(t, SIGNAL);
    await signal(luis.person);
    expect(await seenBy(tala.person)).toEqual(FREE);
    expect(await timersWaiting(t)).toBe(1);
  }
  expect(await rows()).toEqual(before);
  expect(await t.run((ctx) => ctx.db.query("heartbeats").collect())).toHaveLength(1);

  // Once he leaves, the last timer marks him away and sets no other.
  await pass(t, AWAY + SECOND);
  await pass(t, AWAY + SECOND);
  expect(await seenBy(tala.person)).toEqual(OFFLINE);
  expect(await timersWaiting(t)).toBe(0);
});

test("the server goes by its own clock when a challenge is sent, whatever the screen shows", async () => {
  const t = emptyGame();
  const tala = await away(t, "tala");
  const luis = await away(t, "luis");
  await signal(luis.person);
  // The time has passed but the server's timer has not gone off, so the screen still shows Luis as online.
  vi.setSystemTime(Date.now() + AWAY + SECOND);
  expect(await seenBy(tala.person)).toEqual(FREE);
  await expect(challenge(tala.person, luis.id)).rejects.toThrow("luis is not online.");
});

test("an offer cannot be accepted once the player who made it has left, and can if they come back in time", async () => {
  const t = emptyGame();
  const tala = await away(t, "tala");
  const luis = await away(t, "luis");
  await signal(tala.person);
  await pass(t, 2 * SIGNAL);
  await signal(luis.person);
  const { challengeId } = await challenge(tala.person, luis.id);
  await pass(t, AWAY - 2 * SIGNAL + SECOND);
  await expect(luis.person.mutation(api.challenges.accept, { challengeId, wager: 0 })).rejects.toThrow("tala is not online.");
  expect(await t.run((ctx) => ctx.db.query("challenges").collect())).toMatchObject([{ state: "open" }]);

  await signal(tala.person);
  await luis.person.mutation(api.challenges.accept, { challengeId, wager: 0 });
  expect(await t.run((ctx) => ctx.db.query("challenges").collect())).toMatchObject([{ state: "accepted" }]);
});

test("a player can press Ready for a tournament match only while the other one is online", async () => {
  const t = emptyGame();
  const tala = await away(t, "tala");
  const luis = await away(t, "luis");
  const { tournamentId } = await tala.person.mutation(api.tournaments.open, { size: 1 });
  await luis.person.mutation(api.tournaments.join, { tournamentId });
  await tala.person.mutation(api.tournaments.start, { tournamentId });
  const start = async () => (await tala.person.query(api.tournaments.current, {}))!.fixtures[0].start;
  const ready = () => tala.person.mutation(api.tournaments.startMatch, { tournamentId, fixture: 0 });

  expect(await start()).toEqual({ allowed: false, reason: "luis is not online." });
  await expect(ready()).rejects.toThrow("luis is not online.");
  await signal(luis.person);
  expect(await start()).toEqual({ allowed: true, reason: null });
  await ready();
});

test("only a signed-in player can signal, and only for themselves", async () => {
  const t = emptyGame();
  const tala = await away(t, "tala");
  const luis = await away(t, "luis");
  await expect(t.mutation(api.presence.signal, {})).rejects.toThrow("Please sign in again.");
  // There is no way to name another player: anything sent with a signal is refused.
  await expect(tala.person.mutation(api.presence.signal, { playerId: luis.id } as never)).rejects.toThrow();
  expect(await t.run((ctx) => ctx.db.query("heartbeats").collect())).toEqual([]);
  await signal(tala.person);
  expect(await t.run((ctx) => ctx.db.query("heartbeats").collect())).toMatchObject([{ playerId: tala.id }]);
  expect(await t.run((ctx) => ctx.db.query("presence").collect())).toMatchObject([{ playerId: tala.id, online: true }]);
});

test("a player counts as away only after at least two signals in a row are missing", () => {
  expect(PRESENCE_SETTINGS.awayAfterSeconds).toBeGreaterThan(2 * PRESENCE_SETTINGS.signalSeconds);
});

test("after a copy was brought back nobody looks online for ever, and a player who is there comes back by themself (#382)", async () => {
  const t = emptyGame();
  const tala = await away(t, "tala");
  const luis = await away(t, "luis");
  await signal(luis.person);
  // The copy was made while Luis was online. The timer that would mark him away is not in it.
  await t.run(async (ctx) => {
    for (const job of await ctx.db.system.query("_scheduled_functions").collect()) await ctx.scheduler.cancel(job._id);
  });
  await pass(t, 10 * AWAY);
  expect(await seenBy(tala.person)).toEqual(FREE);

  expect(await t.mutation(internal.restore.startTimers, {})).toEqual({ matches: 0, markedAway: 1 });
  expect(await seenBy(tala.person)).toEqual(OFFLINE);
  await signal(luis.person);
  expect(await seenBy(tala.person)).toEqual(FREE);
  await pass(t, AWAY + SECOND);
  expect(await seenBy(tala.person)).toEqual(OFFLINE);
});
