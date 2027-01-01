// @vitest-environment edge-runtime
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { BODY_PARTS, type Creature } from "../packages/contracts/src/index.ts";
import { api } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { acceptedChallengeOf } from "./challenges";
import { CHALLENGE_SETTINGS } from "./challengeSettings";
import { challengeSchema } from "./challengeShape";
import { emptyGame, newPlayerWithNothing as newPlayer } from "./test.setup";

// These tests use the made-up classes, so a change to one of Jason's real ones never breaks them.
// A challenge counts only creatures that can fight, and with no classes no creature can.
vi.mock("./classes", async () => ({ CLASSES: (await import("./test.classes")).TEST_CLASSES }));
vi.mock("./encounterTables", async () => ({ ENCOUNTER_TABLES: (await import("./test.encounterTables")).TEST_ENCOUNTER_TABLES }));
// These tests are about challenges, not about how tight the wager caps are, so they run with roomy made-up caps.
// The caps themselves are tested in convex/wagerCaps.test.ts. This also keeps them passing when Jasper sets the
// real amounts (#37).
vi.mock("./challengeSettings", async (importOriginal) => {
  const real = await importOriginal<typeof import("./challengeSettings")>();
  return { ...real, CHALLENGE_SETTINGS: { ...real.CHALLENGE_SETTINGS, perMatchCap: 150, perDayCap: 300 } };
});

const SECOND = 1000;
const NOON = Date.parse("2026-12-27T12:00:00+08:00");
// How long an offer waits (pvp.md 2.3).
const OFFER = CHALLENGE_SETTINGS.offerSeconds * SECOND;
// Comfortably inside an offer's time, and just past it. The test database's own clock can run a moment ahead
// of the test's clock, so the tests never stand right on the line: the line itself is tested with the rules.
const IN_TIME = NOON + OFFER - 5 * SECOND;
const TOO_LATE = NOON + OFFER + SECOND;

const NO_SUCH_CHALLENGE = "You have no such challenge. It may have been declined or withdrawn, or it ran out of time.";
const ALREADY_ACCEPTED = "This challenge has already been accepted.";
const RAN_OUT = "This challenge ran out of time.";

beforeEach(() => void vi.useFakeTimers({ now: NOON, toFake: ["Date"] }));
afterEach(() => void vi.useRealTimers());

type Game = ReturnType<typeof emptyGame>;
type Person = Awaited<ReturnType<typeof newPlayer>>;

const players = (t: Game) => t.run((ctx) => ctx.db.query("players").collect());
const idOf = async (t: Game, name: string) => (await players(t)).find((player) => player.displayName === name)!._id;
const allChallenges = (t: Game) => t.run((ctx) => ctx.db.query("challenges").collect());
/** The test database's own clock can run a moment ahead of the test's clock, so times are compared to the second. */
const expectAt = (time: number | null | undefined, expected: number) => expect(Math.abs(time! - expected)).toBeLessThan(SECOND);

type Genes = Creature["genes"];
/** Five genes the game can read: skill number 1 of one made-up class on every part. */
const READABLE_GENES = Object.fromEntries(
  BODY_PARTS.map((part) => [part, { skillId: `placeholder-red-${part}-1`, ex: false, exPoints: 0 }]),
) as Genes;
/** The same, but the skill on the tail is one no class has, so the game cannot read the creature. */
const UNREADABLE_GENES: Genes = { ...READABLE_GENES, tail: { skillId: "taken-out-of-the-game", ex: false, exPoints: 0 } };

/** Puts a creature straight into the database for a player. It can fight unless you say otherwise. */
async function give(t: Game, name: string, extra: { releasedAt?: number; genes?: Genes } = {}) {
  const ownerId = await idOf(t, name);
  return t.run((ctx) =>
    ctx.db.insert("creatures", { ownerId, genes: READABLE_GENES, origin: "captured", parentIds: [], breedCount: 0, createdAt: 1, ...extra }),
  );
}

/** Sets a player's energy straight in the database. */
async function setEnergy(t: Game, name: string, energy: number) {
  const id = await idOf(t, name);
  await t.run((ctx) => ctx.db.patch(id, { energy }));
}

/** Puts a player into a wild fight they have not finished. */
async function startFight(t: Game, name: string) {
  const player = (await players(t)).find((row) => row.displayName === name)!;
  return t.run((ctx) =>
    ctx.db.insert("encounters", {
      playerId: player._id,
      kind: "wild",
      encounterRef: "stand-in",
      position: player.position,
      teamIds: ["any"],
      seed: 1,
      startedAt: NOON,
    }),
  );
}

/**
 * A new player with three creatures, who has ticked one real task (its energy written down as earned) and
 * then been given `energy`. So every player starts with an energy record of their own that must not change.
 */
async function contender(t: Game, name: string, energy = 50) {
  const person = await newPlayer(t, name);
  await person.mutation(api.tasks.tick, { taskId: "running-1km" });
  await setEnergy(t, name, energy);
  for (let count = 0; count < 3; count += 1) await give(t, name);
  return { person, id: await idOf(t, name) };
}

/** Tala, Luis and Mira, each with three creatures and 50 energy. */
async function threePlayers(t: Game) {
  const tala = await contender(t, "tala");
  const luis = await contender(t, "luis");
  const mira = await contender(t, "mira");
  return { tala: tala.person, luis: luis.person, mira: mira.person, talaId: tala.id, luisId: luis.id, miraId: mira.id };
}

/** Every player's energy and every energy record, to compare before and after. */
async function energyBook(t: Game) {
  const energy = Object.fromEntries((await players(t)).map((player) => [player.displayName, player.energy]));
  const records = await t.run((ctx) => ctx.db.query("playerDays").collect());
  return { energy, records };
}

/** Of several changes made at once: exactly one went through, and every other was refused in one of these sentences. */
function expectOneResult(results: PromiseSettledResult<unknown>[], refusals: string[]) {
  expect(results.filter((result) => result.status === "fulfilled")).toHaveLength(1);
  for (const result of results) {
    if (result.status === "rejected") expect(refusals).toContain((result.reason as { data?: unknown }).data);
  }
}

/**
 * What a screen is told about the wager caps (card #128), for a player who has wagered this much today.
 * The amounts are read from the settings, so these tests do not change when Jasper sets the real ones.
 */
const limits = (wageredToday = 0) => ({
  perMatchCap: CHALLENGE_SETTINGS.perMatchCap,
  perDayCap: CHALLENGE_SETTINGS.perDayCap,
  wageredToday,
  leftToday: CHALLENGE_SETTINGS.perDayCap === null ? null : CHALLENGE_SETTINGS.perDayCap - wageredToday,
});
const NOTHING_WAGERED = limits();

const send = (from: Person, playerId: Id<"players">, size = 3, wager = 20) =>
  from.mutation(api.challenges.send, { playerId, size, wager });
const row = (list: { displayName: string }[], name: string) => list.find((player) => player.displayName === name)!;

test("a challenge is sent, seen by both, accepted, and left ready for the draft with both wagers held", async () => {
  const t = emptyGame();
  const { tala, luis, mira, talaId, luisId, miraId } = await threePlayers(t);
  const before = await energyBook(t);

  const sent = await send(tala, luisId, 3, 20);
  expectAt(sent.answerBy, NOON + OFFER);

  // Both players see it, each from their own side, and it is waiting for Luis.
  const seen = { id: sent.challengeId, size: 3, wager: 20, state: "open", answerBy: sent.answerBy, acceptedAt: null };
  expect(await tala.query(api.challenges.mine, {})).toEqual({
    incoming: null,
    outgoing: { ...seen, opponent: { playerId: luisId, displayName: "luis" }, yourTurn: false },
    wagerLimits: NOTHING_WAGERED,
  });
  expect(await luis.query(api.challenges.mine, {})).toEqual({
    incoming: { ...seen, opponent: { playerId: talaId, displayName: "tala" }, yourTurn: true },
    outgoing: null,
    wagerLimits: NOTHING_WAGERED,
  });
  // Nothing is held or paid for an offer, and nothing is waiting for a draft yet.
  expect(await energyBook(t)).toEqual(before);
  expect(await tala.query(api.challenges.waitingForDraft, {})).toBeNull();
  // A third player sees nothing of it.
  expect(await mira.query(api.challenges.mine, {})).toEqual({ incoming: null, outgoing: null, wagerLimits: NOTHING_WAGERED });
  expect(await mira.query(api.challenges.waitingForDraft, {})).toBeNull();

  vi.setSystemTime(NOON + 30 * SECOND);
  const accepted = await luis.mutation(api.challenges.accept, { challengeId: sent.challengeId, wager: 20 });
  expect(accepted).toMatchObject({ challengeId: sent.challengeId, size: 3, wager: 20 });
  expectAt(accepted.acceptedAt, NOON + 30 * SECOND);

  // Both wagers are held at once: the energy has left both players and is written down as spent (2.4).
  const after = await energyBook(t);
  expect(after.energy).toEqual({ tala: 30, luis: 30, mira: 50 });
  expect(after.records.map(({ playerId, energyEarned, energySpent }) => ({ playerId, energyEarned, energySpent }))).toEqual(
    before.records.map(({ playerId, energyEarned }) => ({
      playerId,
      energyEarned,
      energySpent: playerId === talaId || playerId === luisId ? 20 : 0,
    })),
  );

  // It is left in the state "accepted" with the two players, the size, the agreed wager and when.
  const saved = { challengerId: talaId, challengedId: luisId, size: 3, wager: 20, state: "accepted", acceptedAt: accepted.acceptedAt };
  expect(await allChallenges(t)).toMatchObject([saved]);
  const [challenge] = await allChallenges(t);
  expect(challenge.awaitingId).toBeUndefined();
  expect(challenge.answerBy).toBeUndefined();

  // The hand-off: the draft card reads the same row for either player, and nothing for anyone else.
  for (const id of [talaId, luisId]) expect(await t.run((ctx) => acceptedChallengeOf(ctx, id))).toMatchObject(saved);
  expect(await t.run((ctx) => acceptedChallengeOf(ctx, miraId))).toBeNull();

  const waiting = { id: sent.challengeId, size: 3, wager: 20, state: "accepted", yourTurn: false, answerBy: null, acceptedAt: accepted.acceptedAt };
  const forTala = { ...waiting, opponent: { playerId: luisId, displayName: "luis" } };
  const forLuis = { ...waiting, opponent: { playerId: talaId, displayName: "tala" } };
  expect(await tala.query(api.challenges.waitingForDraft, {})).toEqual(forTala);
  expect(await luis.query(api.challenges.waitingForDraft, {})).toEqual(forLuis);
  // The 20 held from each of them now counts towards their day's wager cap (2.2).
  expect(await tala.query(api.challenges.mine, {})).toEqual({ incoming: null, outgoing: forTala, wagerLimits: limits(20) });
  expect(await luis.query(api.challenges.mine, {})).toEqual({ incoming: forLuis, outgoing: null, wagerLimits: limits(20) });
  expect(await mira.query(api.challenges.waitingForDraft, {})).toBeNull();

  // An accepted challenge does not run out: it is still there long after the offer's time.
  vi.setSystemTime(NOON + 10 * OFFER);
  expect(await luis.query(api.challenges.waitingForDraft, {})).toEqual(forLuis);
});

test("a declined challenge costs nothing and leaves no record (2.3)", async () => {
  const t = emptyGame();
  const { tala, luis, talaId, luisId } = await threePlayers(t);
  const before = await energyBook(t);

  const { challengeId } = await send(tala, luisId, 2, 50);
  expect(await luis.mutation(api.challenges.decline, { challengeId })).toBeNull();

  expect(await energyBook(t)).toEqual(before);
  expect(await allChallenges(t)).toEqual([]);
  for (const person of [tala, luis]) {
    expect(await person.query(api.challenges.mine, {})).toEqual({ incoming: null, outgoing: null, wagerLimits: NOTHING_WAGERED });
    expect(await person.query(api.challenges.waitingForDraft, {})).toBeNull();
  }
  // Both are free again straight away.
  await send(luis, talaId);
});

test("a withdrawn challenge costs nothing and leaves no record", async () => {
  const t = emptyGame();
  const { tala, luis, luisId, miraId } = await threePlayers(t);
  const before = await energyBook(t);

  const { challengeId } = await send(tala, luisId, 1, 50);
  // The player it is waiting for declines instead of withdrawing, and nothing changes when they try.
  await expect(luis.mutation(api.challenges.withdraw, { challengeId })).rejects.toThrow(
    "This offer is waiting for your answer. You can decline it.",
  );
  expect(await allChallenges(t)).toHaveLength(1);
  expect(await tala.mutation(api.challenges.withdraw, { challengeId })).toBeNull();

  expect(await energyBook(t)).toEqual(before);
  expect(await allChallenges(t)).toEqual([]);
  expect(await luis.query(api.challenges.mine, {})).toEqual({ incoming: null, outgoing: null, wagerLimits: NOTHING_WAGERED });
  await expect(luis.mutation(api.challenges.accept, { challengeId, wager: 50 })).rejects.toThrow(NO_SUCH_CHALLENGE);
  await send(tala, miraId);
});

test("an ignored challenge runs out after 60 seconds, costs nothing, and cannot be answered afterwards (2.3)", async () => {
  const t = emptyGame();
  const { tala, luis, mira, luisId, miraId } = await threePlayers(t);
  const before = await energyBook(t);
  const { challengeId } = await send(tala, luisId, 3, 20);

  // Just before its time it is still there and blocks both players.
  vi.setSystemTime(IN_TIME);
  expect((await luis.query(api.challenges.mine, {}))!.incoming).toMatchObject({ id: challengeId, state: "open" });
  await expect(send(mira, luisId)).rejects.toThrow("luis is in another challenge right now.");

  vi.setSystemTime(TOO_LATE);
  // Nobody is shown it any more, and both players can be challenged again.
  for (const person of [tala, luis]) {
    expect(await person.query(api.challenges.mine, {})).toEqual({ incoming: null, outgoing: null, wagerLimits: NOTHING_WAGERED });
  }
  const lobby = (await mira.query(api.challenges.challengeable, {}))!.players;
  expect(lobby.map((player) => player.canChallenge)).toEqual([true, true]);

  // No answer of any kind works after it ran out, from either player.
  await expect(luis.mutation(api.challenges.accept, { challengeId, wager: 20 })).rejects.toThrow(RAN_OUT);
  await expect(luis.mutation(api.challenges.decline, { challengeId })).rejects.toThrow(RAN_OUT);
  await expect(luis.mutation(api.challenges.counter, { challengeId, wager: 5 })).rejects.toThrow(RAN_OUT);
  await expect(tala.mutation(api.challenges.withdraw, { challengeId })).rejects.toThrow(RAN_OUT);
  expect(await energyBook(t)).toEqual(before);
  expect(await tala.query(api.challenges.waitingForDraft, {})).toBeNull();

  // The next challenge either player is part of clears the old one away, so nothing of it is left.
  const next = await send(mira, luisId, 1, 0);
  expect((await allChallenges(t)).map((challenge) => challenge._id)).toEqual([next.challengeId]);
  await expect(luis.mutation(api.challenges.accept, { challengeId, wager: 20 })).rejects.toThrow(NO_SUCH_CHALLENGE);
  // Tala, whose challenge it was, is free too.
  await expect(send(tala, miraId)).rejects.toThrow("mira is in another challenge right now.");
  await luis.mutation(api.challenges.decline, { challengeId: next.challengeId });
  await send(tala, miraId);
  expect(await energyBook(t)).toEqual(before);
});

test("after a challenge ran out the same two players can start again, and only the new one is kept", async () => {
  const t = emptyGame();
  const { tala, luis, talaId, luisId } = await threePlayers(t);
  const before = await energyBook(t);
  await send(tala, luisId, 3, 20);

  vi.setSystemTime(TOO_LATE);
  const again = await send(luis, talaId, 1, 5);
  expect(await allChallenges(t)).toMatchObject([{ _id: again.challengeId, challengerId: luisId, challengedId: talaId, size: 1, wager: 5 }]);
  expectAt(again.answerBy, TOO_LATE + OFFER);
  expect((await tala.query(api.challenges.mine, {}))!.incoming).toMatchObject({ id: again.challengeId, yourTurn: true });
  expect(await energyBook(t)).toEqual(before);
});

test("a saved challenge says who must answer while it is open, and only when it was accepted afterwards", () => {
  const open = { challengerId: "a", challengedId: "b", size: 3, wager: 20, state: "open", awaitingId: "b", answerBy: NOON + OFFER };
  const accepted = { challengerId: "a", challengedId: "b", size: 3, wager: 20, state: "accepted", acceptedAt: NOON };
  const fits = (challenge: object) => challengeSchema.safeParse(challenge).success;

  expect(fits(open)).toBe(true);
  expect(fits({ ...open, awaitingId: "a" })).toBe(true);
  expect(fits(accepted)).toBe(true);
  expect(fits({ ...open, awaitingId: undefined })).toBe(false);
  expect(fits({ ...open, awaitingId: "c" })).toBe(false);
  expect(fits({ ...open, answerBy: undefined })).toBe(false);
  expect(fits({ ...open, acceptedAt: NOON })).toBe(false);
  expect(fits({ ...accepted, acceptedAt: undefined })).toBe(false);
  expect(fits({ ...accepted, awaitingId: "b" })).toBe(false);
  expect(fits({ ...accepted, answerBy: NOON })).toBe(false);
  expect(fits({ ...open, challengedId: "a", awaitingId: "a" })).toBe(false);
  expect(fits({ ...open, wager: -1 })).toBe(false);
  expect(fits({ ...open, wager: 2.5 })).toBe(false);
  expect(fits({ ...open, size: 0 })).toBe(false);
});

test("a counter changes only the wager and goes back to the other player, until someone accepts (2.3)", async () => {
  const t = emptyGame();
  const { tala, luis, talaId, luisId } = await threePlayers(t);
  const before = await energyBook(t);
  const { challengeId } = await send(tala, luisId, 2, 10);

  // The same wager is not a counter, and the player who made an offer cannot answer it themselves.
  await expect(luis.mutation(api.challenges.counter, { challengeId, wager: 10 })).rejects.toThrow(
    "A counter-offer needs a different wager. The offer is already 10 energy.",
  );
  const waitingForLuis = "This offer is waiting for luis's answer, not yours. You can withdraw it.";
  await expect(tala.mutation(api.challenges.accept, { challengeId, wager: 10 })).rejects.toThrow(waitingForLuis);
  await expect(tala.mutation(api.challenges.counter, { challengeId, wager: 30 })).rejects.toThrow(waitingForLuis);
  await expect(tala.mutation(api.challenges.decline, { challengeId })).rejects.toThrow(waitingForLuis);

  // Luis counters with 40. The offer goes back to Tala with a fresh 60 seconds.
  vi.setSystemTime(NOON + 50 * SECOND);
  const countered = await luis.mutation(api.challenges.counter, { challengeId, wager: 40 });
  expectAt(countered.answerBy, NOON + 50 * SECOND + OFFER);
  expect((await tala.query(api.challenges.mine, {}))!.outgoing).toMatchObject({ size: 2, wager: 40, yourTurn: true, answerBy: countered.answerBy });
  expect((await luis.query(api.challenges.mine, {}))!.incoming).toMatchObject({ size: 2, wager: 40, yourTurn: false });
  const waitingForTala = "This offer is waiting for tala's answer, not yours. You can withdraw it.";
  await expect(luis.mutation(api.challenges.accept, { challengeId, wager: 40 })).rejects.toThrow(waitingForTala);

  // A counter has the same limits as a first offer.
  await expect(tala.mutation(api.challenges.counter, { challengeId, wager: 51 })).rejects.toThrow("You cannot wager 51 energy. You have 50.");
  await expect(tala.mutation(api.challenges.counter, { challengeId, wager: 2.5 })).rejects.toThrow("A wager is a whole number of energy, from 0 up.");

  // Tala counters back, well past the first offer's time but inside the second's.
  vi.setSystemTime(NOON + 90 * SECOND);
  await tala.mutation(api.challenges.counter, { challengeId, wager: 25 });

  // Luis accepts the wager he was shown before that counter arrived: nothing is agreed.
  await expect(luis.mutation(api.challenges.accept, { challengeId, wager: 40 })).rejects.toThrow(
    "The wager on offer has changed. Look at it again before you accept.",
  );
  expect(await energyBook(t)).toEqual(before);

  const accepted = await luis.mutation(api.challenges.accept, { challengeId, wager: 25 });
  expect(accepted).toMatchObject({ size: 2, wager: 25 });
  expect((await energyBook(t)).energy).toMatchObject({ tala: 25, luis: 25 });
  // Who challenged whom is kept through every counter.
  expect(await allChallenges(t)).toMatchObject([{ challengerId: talaId, challengedId: luisId, size: 2, wager: 25, state: "accepted" }]);
});

test("the player who countered can withdraw, and the other can decline the counter", async () => {
  const t = emptyGame();
  const { tala, luis, luisId } = await threePlayers(t);
  const before = await energyBook(t);

  const first = await send(tala, luisId, 1, 10);
  await luis.mutation(api.challenges.counter, { challengeId: first.challengeId, wager: 20 });
  await expect(tala.mutation(api.challenges.withdraw, { challengeId: first.challengeId })).rejects.toThrow(
    "This offer is waiting for your answer. You can decline it.",
  );
  await luis.mutation(api.challenges.withdraw, { challengeId: first.challengeId });
  expect(await allChallenges(t)).toEqual([]);

  const second = await send(tala, luisId, 1, 10);
  await luis.mutation(api.challenges.counter, { challengeId: second.challengeId, wager: 20 });
  await tala.mutation(api.challenges.decline, { challengeId: second.challengeId });
  expect(await allChallenges(t)).toEqual([]);
  expect(await energyBook(t)).toEqual(before);
});

test("a wager of zero is always allowed and moves nothing when it is accepted", async () => {
  const t = emptyGame();
  const { tala, luis, luisId } = await threePlayers(t);
  await setEnergy(t, "tala", 0);
  await setEnergy(t, "luis", -5);
  const before = await energyBook(t);

  const { challengeId } = await send(tala, luisId, 3, 0);
  await luis.mutation(api.challenges.accept, { challengeId, wager: 0 });
  expect(await energyBook(t)).toEqual(before);
  expect(await luis.query(api.challenges.waitingForDraft, {})).toMatchObject({ wager: 0, state: "accepted" });
});

test("nobody signed in can send, answer or see anything", async () => {
  const t = emptyGame();
  const { tala, luisId } = await threePlayers(t);
  const { challengeId } = await send(tala, luisId);
  const signIn = "Please sign in again.";

  await expect(t.mutation(api.challenges.send, { playerId: luisId, size: 1, wager: 0 })).rejects.toThrow(signIn);
  await expect(t.mutation(api.challenges.accept, { challengeId, wager: 20 })).rejects.toThrow(signIn);
  await expect(t.mutation(api.challenges.decline, { challengeId })).rejects.toThrow(signIn);
  await expect(t.mutation(api.challenges.counter, { challengeId, wager: 1 })).rejects.toThrow(signIn);
  await expect(t.mutation(api.challenges.withdraw, { challengeId })).rejects.toThrow(signIn);
  expect(await t.query(api.challenges.challengeable, {})).toBeNull();
  expect(await t.query(api.challenges.mine, {})).toBeNull();
  expect(await t.query(api.challenges.waitingForDraft, {})).toBeNull();
  expect(await allChallenges(t)).toMatchObject([{ state: "open", wager: 20 }]);
});

test("the challenger is whoever is signed in, and cannot be themselves or a player who does not exist", async () => {
  const t = emptyGame();
  const { tala, talaId, luisId } = await threePlayers(t);

  await expect(send(tala, talaId)).rejects.toThrow("You cannot challenge yourself.");
  // A player who was there once and is not any more.
  const gone = await t.run(async (ctx) => {
    const { _id, _creationTime, ...luis } = (await ctx.db.get(luisId))!;
    const id = await ctx.db.insert("players", { ...luis, displayName: "gone" });
    await ctx.db.delete(id);
    return id;
  });
  await expect(send(tala, gone)).rejects.toThrow("That player does not exist.");
  await expect(send(tala, "not an id" as Id<"players">)).rejects.toThrow("That player does not exist.");
  expect(await allChallenges(t)).toEqual([]);

  // There is no way to send a challenge in someone else's name: the row always names the sender.
  await send(tala, luisId);
  expect(await allChallenges(t)).toMatchObject([{ challengerId: talaId, challengedId: luisId, awaitingId: luisId }]);
});

test("a size or a wager outside what is allowed is refused with its reason (2.2)", async () => {
  const t = emptyGame();
  const { tala, luis, luisId, talaId } = await threePlayers(t);
  await setEnergy(t, "luis", 30);

  for (const size of [0, 4, 1.5]) await expect(send(tala, luisId, size, 0)).rejects.toThrow("A match is 1v1, 2v2 or 3v3.");
  for (const wager of [-1, 0.5]) {
    await expect(send(tala, luisId, 1, wager)).rejects.toThrow("A wager is a whole number of energy, from 0 up.");
  }
  // More energy than either player has at that moment.
  await expect(send(tala, luisId, 1, 51)).rejects.toThrow("You cannot wager 51 energy. You have 50.");
  await expect(send(tala, luisId, 1, 31)).rejects.toThrow("luis does not have 31 energy to wager right now.");
  await expect(send(luis, talaId, 1, 31)).rejects.toThrow("You cannot wager 31 energy. You have 30.");
  expect(await allChallenges(t)).toEqual([]);
  // The most both can cover is fine.
  await send(tala, luisId, 1, 30);
});

test("the wager caps in the settings are set, and the per-match one refuses a wager above it (2.2)", async () => {
  // The amounts are stand-ins for Jasper's economy file, so this reads them and never names a number.
  // Every other test of the caps is in convex/wagerCaps.test.ts, with made-up amounts.
  const perMatch = CHALLENGE_SETTINGS.perMatchCap!;
  const perDay = CHALLENGE_SETTINGS.perDayCap!;
  for (const cap of [perMatch, perDay]) expect(Number.isInteger(cap) && cap > 0).toBe(true);

  const t = emptyGame();
  const { tala, luis, luisId } = await threePlayers(t);
  for (const name of ["tala", "luis"]) await setEnergy(t, name, perMatch + perDay);
  await expect(send(tala, luisId, 1, perMatch + 1)).rejects.toThrow(`A wager can be at most ${perMatch} energy.`);
  expect((await tala.query(api.challenges.challengeable, {}))!.players[0]).toMatchObject({ displayName: "luis", highestWager: Math.min(perMatch, perDay) });
  const { challengeId } = await send(tala, luisId, 1, Math.min(perMatch, perDay));
  await luis.mutation(api.challenges.accept, { challengeId, wager: Math.min(perMatch, perDay) });
  expect((await luis.query(api.challenges.mine, {}))!.wagerLimits).toEqual(limits(Math.min(perMatch, perDay)));
});

test("a size can only be offered if both players own enough creatures, not counting released ones (2.2)", async () => {
  const t = emptyGame();
  const tala = await newPlayer(t, "tala");
  const luis = await newPlayer(t, "luis");
  const [talaId, luisId] = [await idOf(t, "tala"), await idOf(t, "luis")];
  await give(t, "tala");
  await give(t, "tala");
  await give(t, "tala", { releasedAt: 5 });
  await give(t, "luis");

  await expect(send(tala, luisId, 3, 0)).rejects.toThrow("A 3v3 match needs 3 creatures that can fight and you have 2.");
  await expect(send(tala, luisId, 2, 0)).rejects.toThrow("luis does not have enough creatures that can fight for a 2v2 match.");
  await expect(send(luis, talaId, 2, 0)).rejects.toThrow("A 2v2 match needs 2 creatures that can fight and you have 1.");
  expect((await tala.query(api.challenges.challengeable, {}))!.players).toMatchObject([{ displayName: "luis", canChallenge: true, sizes: [1] }]);
  await send(tala, luisId, 1, 0);
});

test("only creatures that can fight count towards a size: one with a skill the game does not know does not (2.2)", async () => {
  const t = emptyGame();
  const tala = await newPlayer(t, "tala");
  const luis = await newPlayer(t, "luis");
  const [talaId, luisId] = [await idOf(t, "tala"), await idOf(t, "luis")];
  // Tala owns three creatures, but the game can read only two of them. Luis owns three it can read.
  await give(t, "tala");
  await give(t, "tala");
  const unreadable = await give(t, "tala", { genes: UNREADABLE_GENES });
  for (let count = 0; count < 3; count += 1) await give(t, "luis");

  await expect(send(tala, luisId, 3, 0)).rejects.toThrow("A 3v3 match needs 3 creatures that can fight and you have 2.");
  await expect(send(luis, talaId, 3, 0)).rejects.toThrow("tala does not have enough creatures that can fight for a 3v3 match.");
  expect(await allChallenges(t)).toEqual([]);
  // Both lists offer only the sizes the two can really field.
  expect((await tala.query(api.challenges.challengeable, {}))!.players).toMatchObject([{ displayName: "luis", canChallenge: true, sizes: [1, 2] }]);
  expect((await luis.query(api.challenges.challengeable, {}))!.players).toMatchObject([{ displayName: "tala", canChallenge: true, sizes: [1, 2] }]);

  // A creature that stops being readable after the offer stops the offer being accepted, like one that is released.
  const { challengeId } = await send(tala, luisId, 2, 0);
  const one = (await t.run((ctx) => ctx.db.query("creatures").collect())).find((row) => row.ownerId === talaId && row._id !== unreadable)!;
  await t.run((ctx) => ctx.db.patch(one._id, { genes: UNREADABLE_GENES }));
  await expect(luis.mutation(api.challenges.accept, { challengeId, wager: 0 })).rejects.toThrow(
    "tala does not have enough creatures that can fight for a 2v2 match.",
  );
  expect(await allChallenges(t)).toMatchObject([{ state: "open" }]);
  await luis.mutation(api.challenges.decline, { challengeId });

  // A player whose only creature cannot fight cannot challenge anyone.
  const nilo = await newPlayer(t, "nilo");
  await give(t, "nilo", { genes: UNREADABLE_GENES });
  expect((await nilo.query(api.challenges.challengeable, {}))!.players.map(({ canChallenge, reason }) => ({ canChallenge, reason }))).toEqual(
    [1, 2].map(() => ({ canChallenge: false, reason: "A 1v1 match needs 1 creature that can fight and you have 0." })),
  );
});

test("a player has one challenge at a time, as sender or receiver (2.1)", async () => {
  const t = emptyGame();
  const { tala, luis, mira, talaId, luisId, miraId } = await threePlayers(t);
  await send(tala, luisId);

  const one = "You already have a challenge open. A player can have one at a time.";
  await expect(send(tala, miraId)).rejects.toThrow(one);
  await expect(send(tala, luisId)).rejects.toThrow(one);
  await expect(send(luis, miraId)).rejects.toThrow(one);
  await expect(send(luis, talaId)).rejects.toThrow(one);
  await expect(send(mira, talaId)).rejects.toThrow("tala is in another challenge right now.");
  await expect(send(mira, luisId)).rejects.toThrow("luis is in another challenge right now.");
  expect(await allChallenges(t)).toHaveLength(1);
});

test("a player in a fight cannot challenge or be challenged, and an offer cannot be accepted into a fight (2.1)", async () => {
  const t = emptyGame();
  const { tala, luis, mira, talaId, luisId, miraId } = await threePlayers(t);
  const fight = await startFight(t, "tala");

  await expect(send(tala, luisId)).rejects.toThrow("You are in a fight. Finish it first.");
  await expect(send(luis, talaId)).rejects.toThrow("tala is in a fight right now.");
  expect(await allChallenges(t)).toEqual([]);

  // A fight that starts after the offer was made stops the offer from being accepted, by either side.
  const before = await energyBook(t);
  const first = await send(luis, miraId);
  await startFight(t, "mira");
  await expect(mira.mutation(api.challenges.accept, { challengeId: first.challengeId, wager: 20 })).rejects.toThrow(
    "You are in a fight. Finish it first.",
  );
  await mira.mutation(api.challenges.decline, { challengeId: first.challengeId });

  await t.run((ctx) => ctx.db.delete(fight));
  const second = await send(tala, luisId);
  await startFight(t, "tala");
  await expect(luis.mutation(api.challenges.accept, { challengeId: second.challengeId, wager: 20 })).rejects.toThrow(
    "tala is in a fight right now.",
  );
  expect(await energyBook(t)).toEqual(before);
  expect(await allChallenges(t)).toMatchObject([{ state: "open" }]);
});

test("players with an accepted challenge cannot be in another one until their match is over (2.1, 2.4)", async () => {
  const t = emptyGame();
  const { tala, luis, mira, talaId, luisId, miraId } = await threePlayers(t);
  const { challengeId } = await send(tala, luisId);
  await luis.mutation(api.challenges.accept, { challengeId, wager: 20 });

  await expect(send(tala, miraId)).rejects.toThrow("You already have a match to play.");
  await expect(send(luis, miraId)).rejects.toThrow("You already have a match to play.");
  await expect(send(mira, talaId)).rejects.toThrow("tala is in a match right now.");
  await expect(send(mira, luisId)).rejects.toThrow("luis is in a match right now.");
  // Long after the offer's time, too.
  vi.setSystemTime(NOON + 10 * OFFER);
  await expect(send(mira, talaId)).rejects.toThrow("tala is in a match right now.");
  expect(await allChallenges(t)).toHaveLength(1);
});

test("nobody can answer a challenge they are not part of, and it is refused like one that does not exist", async () => {
  const t = emptyGame();
  const { tala, luis, mira, luisId } = await threePlayers(t);
  const before = await energyBook(t);
  const { challengeId } = await send(tala, luisId, 3, 20);

  await expect(mira.mutation(api.challenges.accept, { challengeId, wager: 20 })).rejects.toThrow(NO_SUCH_CHALLENGE);
  await expect(mira.mutation(api.challenges.decline, { challengeId })).rejects.toThrow(NO_SUCH_CHALLENGE);
  await expect(mira.mutation(api.challenges.counter, { challengeId, wager: 1 })).rejects.toThrow(NO_SUCH_CHALLENGE);
  await expect(mira.mutation(api.challenges.withdraw, { challengeId })).rejects.toThrow(NO_SUCH_CHALLENGE);
  await expect(luis.mutation(api.challenges.accept, { challengeId: "not an id", wager: 20 })).rejects.toThrow(NO_SUCH_CHALLENGE);

  // The challenge is untouched and still Luis's to answer.
  expect(await allChallenges(t)).toMatchObject([{ state: "open", wager: 20, awaitingId: luisId }]);
  expect(await energyBook(t)).toEqual(before);
  await luis.mutation(api.challenges.accept, { challengeId, wager: 20 });
  // Accepted, it is still nobody else's.
  await expect(mira.mutation(api.challenges.accept, { challengeId, wager: 20 })).rejects.toThrow(NO_SUCH_CHALLENGE);
});

test("a challenge cannot be answered twice", async () => {
  const t = emptyGame();
  const { tala, luis, luisId } = await threePlayers(t);
  const { challengeId } = await send(tala, luisId, 3, 20);
  await luis.mutation(api.challenges.accept, { challengeId, wager: 20 });
  const held = await energyBook(t);
  expect(held.energy).toEqual({ tala: 30, luis: 30, mira: 50 });

  // Accepting again holds nothing more, and an accepted challenge cannot be declined, countered or withdrawn.
  await expect(luis.mutation(api.challenges.accept, { challengeId, wager: 20 })).rejects.toThrow(ALREADY_ACCEPTED);
  await expect(tala.mutation(api.challenges.accept, { challengeId, wager: 20 })).rejects.toThrow(ALREADY_ACCEPTED);
  await expect(luis.mutation(api.challenges.decline, { challengeId })).rejects.toThrow(ALREADY_ACCEPTED);
  await expect(luis.mutation(api.challenges.counter, { challengeId, wager: 5 })).rejects.toThrow(ALREADY_ACCEPTED);
  await expect(tala.mutation(api.challenges.withdraw, { challengeId })).rejects.toThrow(ALREADY_ACCEPTED);
  expect(await energyBook(t)).toEqual(held);
  expect(await allChallenges(t)).toMatchObject([{ state: "accepted" }]);
});

test("a declined challenge cannot be declined or accepted afterwards", async () => {
  const t = emptyGame();
  const { tala, luis, luisId } = await threePlayers(t);
  const before = await energyBook(t);
  const { challengeId } = await send(tala, luisId, 3, 20);
  await luis.mutation(api.challenges.decline, { challengeId });

  await expect(luis.mutation(api.challenges.decline, { challengeId })).rejects.toThrow(NO_SUCH_CHALLENGE);
  await expect(luis.mutation(api.challenges.accept, { challengeId, wager: 20 })).rejects.toThrow(NO_SUCH_CHALLENGE);
  await expect(tala.mutation(api.challenges.withdraw, { challengeId })).rejects.toThrow(NO_SUCH_CHALLENGE);
  expect(await energyBook(t)).toEqual(before);
});

test("energy spent or a creature released after the offer stops it being accepted, and nothing is held (2.2, 2.4)", async () => {
  const t = emptyGame();
  const { tala, luis, luisId } = await threePlayers(t);
  const { challengeId } = await send(tala, luisId, 3, 40);
  const accept = () => luis.mutation(api.challenges.accept, { challengeId, wager: 40 });

  // Tala spends energy while Luis is thinking.
  await setEnergy(t, "tala", 39);
  await expect(accept()).rejects.toThrow("tala does not have 40 energy to wager right now.");
  await setEnergy(t, "tala", 50);
  await setEnergy(t, "luis", 39);
  await expect(accept()).rejects.toThrow("You cannot wager 40 energy. You have 39.");
  await setEnergy(t, "luis", 50);

  // Tala lets a creature go.
  const [creature] = await t.run((ctx) => ctx.db.query("creatures").collect());
  await t.run((ctx) => ctx.db.patch(creature._id, { releasedAt: NOON }));
  await expect(accept()).rejects.toThrow("tala does not have enough creatures that can fight for a 3v3 match.");

  expect((await energyBook(t)).energy).toMatchObject({ tala: 50, luis: 50 });
  expect(await allChallenges(t)).toMatchObject([{ state: "open", wager: 40 }]);
  // Luis can still decline, or counter with what both can cover.
  await luis.mutation(api.challenges.counter, { challengeId, wager: 10 });
});

test("energy that expired at a reset between the offer and the answer cannot be wagered (2.6)", async () => {
  const t = emptyGame();
  const { tala, luis, luisId } = await threePlayers(t);
  // Both reset at 03:00. The offer is made half a minute before the second reset and answered ten seconds after.
  vi.setSystemTime(Date.parse("2026-12-29T02:59:30+08:00"));
  const { challengeId } = await send(tala, luisId, 1, 20);

  vi.setSystemTime(Date.parse("2026-12-29T03:00:10+08:00"));
  await expect(luis.mutation(api.challenges.accept, { challengeId, wager: 20 })).rejects.toThrow("You cannot wager 20 energy. You have 0.");
  await luis.mutation(api.challenges.counter, { challengeId, wager: 0 });
  await tala.mutation(api.challenges.accept, { challengeId, wager: 0 });
  expect((await energyBook(t)).energy).toMatchObject({ tala: 0, luis: 0 });
});

test("two answers at once give one result", async () => {
  // Accept and decline, sent together by the same player.
  for (const order of ["accept first", "decline first"]) {
    const t = emptyGame();
    const { tala, luis, luisId } = await threePlayers(t);
    const before = await energyBook(t);
    const { challengeId } = await send(tala, luisId, 3, 20);

    const accept = () => luis.mutation(api.challenges.accept, { challengeId, wager: 20 });
    const decline = () => luis.mutation(api.challenges.decline, { challengeId });
    const answers = order === "accept first" ? [accept(), decline()] : [decline(), accept()];
    expectOneResult(await Promise.allSettled(answers), [ALREADY_ACCEPTED, NO_SUCH_CHALLENGE]);

    const left = await allChallenges(t);
    const after = await energyBook(t);
    if (left.length === 0) {
      // The decline won: nothing was held.
      expect(after).toEqual(before);
    } else {
      // The accept won: each wager was held exactly once.
      expect(left).toMatchObject([{ state: "accepted", wager: 20 }]);
      expect(after.energy).toMatchObject({ tala: 30, luis: 30 });
    }
    expect(await tala.query(api.challenges.waitingForDraft, {})).toEqual(left.length === 0 ? null : expect.anything());
  }
});

test("an accept and a withdrawal at once, and two accepts at once, hold each wager once or not at all", async () => {
  const t = emptyGame();
  const { tala, luis, luisId } = await threePlayers(t);
  const first = await send(tala, luisId, 3, 20);
  const results = await Promise.allSettled([
    tala.mutation(api.challenges.withdraw, { challengeId: first.challengeId }),
    luis.mutation(api.challenges.accept, { challengeId: first.challengeId, wager: 20 }),
  ]);
  expectOneResult(results, [ALREADY_ACCEPTED, NO_SUCH_CHALLENGE]);
  const { energy } = await energyBook(t);
  expect([energy.tala, energy.luis]).toEqual((await allChallenges(t)).length === 0 ? [50, 50] : [30, 30]);

  const u = emptyGame();
  const second = await threePlayers(u);
  const sent = await send(second.tala, second.luisId, 3, 20);
  const twice = await Promise.allSettled([
    second.luis.mutation(api.challenges.accept, { challengeId: sent.challengeId, wager: 20 }),
    second.luis.mutation(api.challenges.accept, { challengeId: sent.challengeId, wager: 20 }),
  ]);
  expectOneResult(twice, [ALREADY_ACCEPTED]);
  expect((await energyBook(u)).energy).toMatchObject({ tala: 30, luis: 30 });
});

test("two challenges sent to the same player at once, or to each other at once, leave one challenge", async () => {
  const t = emptyGame();
  const { tala, mira, luisId } = await threePlayers(t);
  const both = await Promise.allSettled([send(tala, luisId), send(mira, luisId)]);
  expectOneResult(both, ["luis is in another challenge right now."]);
  expect(await allChallenges(t)).toHaveLength(1);

  const u = emptyGame();
  const second = await threePlayers(u);
  const crossed = await Promise.allSettled([send(second.tala, second.luisId), send(second.luis, second.talaId)]);
  // Whoever comes second has by then been challenged themselves.
  expectOneResult(crossed, ["You already have a challenge open. A player can have one at a time."]);
  expect(await allChallenges(u)).toHaveLength(1);
});

test("the list of who can be challenged says why not, and shows a busy player's business to nobody else (2.1)", async () => {
  const t = emptyGame();
  const { tala, luis, mira, talaId, luisId, miraId } = await threePlayers(t);
  await setEnergy(t, "luis", 30);
  const view = async (person: Person) => (await person.query(api.challenges.challengeable, {}))!;

  // Everyone is free: every other player is listed in name order, with the sizes and the most that can be wagered.
  expect(await view(tala)).toEqual({
    offerSeconds: 60,
    wagerLimits: NOTHING_WAGERED,
    players: [
      { playerId: luisId, displayName: "luis", canChallenge: true, reason: null, busyUntil: null, sizes: [1, 2, 3], highestWager: 30 },
      { playerId: miraId, displayName: "mira", canChallenge: true, reason: null, busyUntil: null, sizes: [1, 2, 3], highestWager: 50 },
    ],
  });

  // Tala challenges Luis. Tala and Luis can challenge nobody, and Mira is told only that they are busy, and until when.
  const { challengeId, answerBy } = await send(tala, luisId, 3, 20);
  const one = "You already have a challenge open. A player can have one at a time.";
  for (const person of [tala, luis]) {
    expect((await view(person)).players.map(({ canChallenge, reason, busyUntil }) => ({ canChallenge, reason, busyUntil }))).toEqual([
      { canChallenge: false, reason: one, busyUntil: answerBy },
      { canChallenge: false, reason: one, busyUntil: answerBy },
    ]);
  }
  const forMira = (await view(mira)).players;
  expect(row(forMira, "tala")).toEqual({
    playerId: talaId,
    displayName: "tala",
    canChallenge: false,
    reason: "tala is in another challenge right now.",
    busyUntil: answerBy,
    sizes: [1, 2, 3],
    highestWager: 50,
  });
  expect(row(forMira, "luis")).toMatchObject({ canChallenge: false, reason: "luis is in another challenge right now.", busyUntil: answerBy });
  // Nothing Mira is sent names the other player, the size or the wager of their challenge.
  expect(JSON.stringify(forMira)).not.toContain(challengeId);

  // Accepted: they are in a match, with no time at which that ends by itself.
  await luis.mutation(api.challenges.accept, { challengeId, wager: 20 });
  expect(row((await view(mira)).players, "tala")).toMatchObject({ canChallenge: false, reason: "tala is in a match right now.", busyUntil: null });
  expect(row((await view(tala)).players, "mira")).toMatchObject({ canChallenge: false, reason: "You already have a match to play.", busyUntil: null });
});

test("the list says when a fight or a lack of creatures is in the way", async () => {
  const t = emptyGame();
  const { tala, mira } = await threePlayers(t);
  const empty = await newPlayer(t, "nilo");
  const view = async (person: Person) => (await person.query(api.challenges.challengeable, {}))!.players;

  expect(row(await view(tala), "nilo")).toMatchObject({
    canChallenge: false,
    reason: "nilo does not have enough creatures that can fight for a 1v1 match.",
    sizes: [],
    highestWager: 0,
  });
  expect((await view(empty)).map(({ canChallenge, reason }) => ({ canChallenge, reason }))).toEqual(
    [1, 2, 3].map(() => ({ canChallenge: false, reason: "A 1v1 match needs 1 creature that can fight and you have 0." })),
  );

  await startFight(t, "tala");
  expect(row(await view(mira), "tala")).toMatchObject({ canChallenge: false, reason: "tala is in a fight right now.", busyUntil: null });
  expect(row(await view(tala), "mira")).toMatchObject({ canChallenge: false, reason: "You are in a fight. Finish it first." });
});
