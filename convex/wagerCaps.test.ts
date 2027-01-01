// @vitest-environment edge-runtime
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { BODY_PARTS, type Creature } from "../packages/contracts/src/index.ts";
import { PLAIN_ATTACK_ID } from "../packages/game-rules/src/battle/battle.ts";
import { api, internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { DRAFT_SETTINGS } from "./draftSettings";
import type { MatchView } from "./matches";
import { emptyGame, newPlayerWithNothing as newPlayer } from "./test.setup";
import { wageredTodayBy } from "./wagerCaps";
import { findTask } from "./lifeSkills";

/** What the one task everybody ticks pays. */
const ONE_TASK = findTask("running-1km")!.energy;

// Card #128: the winner receives the wager, the per-match and per-day caps hold, and winnings disappear at
// the daily reset like all energy. The design is docs/design/pvp.md sections 2.2, 2.4, 2.6 and 2.7.

// These tests use the made-up classes, so a change to one of Jason's real ones never breaks them.
vi.mock("./classes", async () => ({ CLASSES: (await import("./test.classes")).TEST_CLASSES }));
vi.mock("./encounterTables", async () => ({ ENCOUNTER_TABLES: (await import("./test.encounterTables")).TEST_ENCOUNTER_TABLES }));

// The real amounts are Jasper's and will change. These tests use made-up ones: at most 30 a match and 50 a
// day. A test can change them, as if the setting had been changed, and they are put back before the next test.
const TEST_CAPS = { perMatchCap: 30, perDayCap: 50 } as const;
const CAPS = vi.hoisted((): { perMatchCap: number | null; perDayCap: number | null } => ({ perMatchCap: 30, perDayCap: 50 }));
vi.mock("./challengeSettings", async (importOriginal) => {
  const real = await importOriginal<typeof import("./challengeSettings")>();
  return {
    ...real,
    CHALLENGE_SETTINGS: {
      ...real.CHALLENGE_SETTINGS,
      get perMatchCap() {
        return CAPS.perMatchCap;
      },
      get perDayCap() {
        return CAPS.perDayCap;
      },
    },
  };
});

const SECOND = 1000;
const MINUTE = 60 * SECOND;
const manila = (time: string) => Date.parse(`${time}+08:00`);
const NOON = manila("2026-12-27T12:00:00");

beforeEach(() => {
  Object.assign(CAPS, TEST_CAPS);
  // The server's turn timers (#127) are the test's own too, so none is left running after a test.
  vi.useFakeTimers({ now: NOON, toFake: ["Date", "setTimeout", "clearTimeout"] });
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

type Game = ReturnType<typeof emptyGame>;
type Person = Awaited<ReturnType<typeof newPlayer>>;
type Genes = Creature["genes"];
type Started = Extract<MatchView, { status: "going" | "over" }>;
interface Player {
  name: string;
  person: Person;
  id: Id<"players">;
  creatures: Id<"creatures">[];
}

const players = (t: Game) => t.run((ctx) => ctx.db.query("players").collect());
const allChallenges = (t: Game) => t.run((ctx) => ctx.db.query("challenges").collect());
const allDrafts = (t: Game) => t.run((ctx) => ctx.db.query("drafts").collect());
const savedPlayer = async (t: Game, who: Player) => (await players(t)).find((player) => player._id === who.id)!;

/** Five genes the game can read: skill number 1 of one made-up class on every part. */
const genes = (colour: "red" | "blue" | "green") =>
  Object.fromEntries(BODY_PARTS.map((part) => [part, { skillId: `placeholder-${colour}-${part}-1`, ex: false, exPoints: 0 }])) as Genes;

/**
 * A new player with three creatures, who has ticked one real task (its energy written down as earned) and then
 * been given 100 energy. Their day resets at 03:00 in Manila unless you say otherwise.
 */
async function contender(t: Game, name: string, colour: "red" | "blue" | "green", resetTime = "03:00"): Promise<Player> {
  const person = await newPlayer(t, name, resetTime);
  await person.mutation(api.tasks.tick, { taskId: "running-1km" });
  const id = (await players(t)).find((player) => player.displayName === name)!._id;
  await t.run((ctx) => ctx.db.patch(id, { energy: 100 }));
  const creatures: Id<"creatures">[] = [];
  for (let count = 0; count < 3; count += 1) {
    creatures.push(
      await t.run((ctx) =>
        ctx.db.insert("creatures", { ownerId: id, genes: genes(colour), origin: "captured", parentIds: [], breedCount: 0, createdAt: count + 1 }),
      ),
    );
  }
  return { name, person, id, creatures };
}

/** Tala, Luis and Mira, each with three creatures and 100 energy. */
async function threePlayers(t: Game, resets: { tala?: string; luis?: string; mira?: string } = {}) {
  const tala = await contender(t, "tala", "red", resets.tala);
  const luis = await contender(t, "luis", "blue", resets.luis);
  const mira = await contender(t, "mira", "green", resets.mira);
  return { tala, luis, mira };
}

const setEnergy = (t: Game, who: Player, energy: number) => t.run((ctx) => ctx.db.patch(who.id, { energy }));

/** Every player's energy, and what each has written down as earned and spent over all their days, by name. */
async function energyBook(t: Game) {
  const records = await t.run((ctx) => ctx.db.query("playerDays").collect());
  return Object.fromEntries(
    (await players(t)).map((player) => {
      const own = records.filter((record) => record.playerId === player._id);
      const sum = (field: "energyEarned" | "energySpent") => own.reduce((total, record) => total + record[field], 0);
      return [player.displayName, { energy: player.energy, earned: sum("energyEarned"), spent: sum("energySpent") }];
    }),
  );
}
/** One player's energy records, day by day. */
async function daysOf(t: Game, who: Player) {
  const records = await t.run((ctx) => ctx.db.query("playerDays").collect());
  return records
    .filter((record) => record.playerId === who.id)
    .map(({ day, energyEarned, energySpent }) => ({ day, energyEarned, energySpent }))
    .sort((a, b) => a.day.localeCompare(b.day));
}
// Everyone earned the energy of one task and was then given 100 energy.
const UNTOUCHED = { energy: 100, earned: ONE_TASK, spent: 0 };

const send = (from: Player, to: Player, wager: number, size = 1) =>
  from.person.mutation(api.challenges.send, { playerId: to.id, size, wager });
const accept = (who: Player, challengeId: Id<"challenges">, wager: number) =>
  who.person.mutation(api.challenges.accept, { challengeId, wager });
const counter = (who: Player, challengeId: Id<"challenges">, wager: number) =>
  who.person.mutation(api.challenges.counter, { challengeId, wager });

/** `from` challenges `to` to a 1v1 for this wager and `to` accepts: the wager is held from both. */
async function agree(from: Player, to: Player, wager: number, size = 1) {
  const { challengeId } = await send(from, to, wager, size);
  await accept(to, challengeId, wager);
  return challengeId;
}
/** The two agree a wager and the loser leaves the draft at once: a forfeit, so the winner takes both wagers. */
async function losesTo(loser: Player, winner: Player, wager: number) {
  await agree(loser, winner, wager);
  await loser.person.mutation(api.draft.leave, {});
}

/** What a player's own screen is told about the caps. */
const limitsOf = async (who: Player) => (await who.person.query(api.challenges.mine, {}))!.wagerLimits;
const wagered = async (who: Player) => (await limitsOf(who)).wageredToday;
const lobby = async (who: Player) => (await who.person.query(api.challenges.challengeable, {}))!;
const lobbyRow = async (who: Player, other: Player) => (await lobby(who)).players.find((player) => player.playerId === other.id)!;

const perMatchSentence = (cap: number) => `A wager can be at most ${cap} energy.`;
const yourDaySentence = (left: number) => `You can wager ${left} more energy today.`;
const theirDaySentence = (name: string, wager: number) => `${name} cannot wager ${wager} more energy today.`;

/** Both players pick their first creature in a 1v1 draft, then the match is started. */
async function draftAndStart(first: Player, second: Player) {
  await first.person.mutation(api.draft.check, {});
  for (const each of [first, second]) await each.person.mutation(api.draft.pick, { creatureId: each.creatures[0] });
  await first.person.mutation(api.matches.start, {});
}
const matchView = async (who: Player) => (await who.person.query(api.matches.view, {})) as Started;
/** Plays a started match to its end: whoever's turn it is attacks. Returns the winner and the loser. */
async function playToTheEnd(first: Player, second: Player) {
  for (let count = 0; count < 400; count += 1) {
    const shown = await matchView(first);
    if (shown.status === "over") break;
    const mover = shown.turn!.yours ? first : second;
    const moves = (shown.turn!.yours ? shown : await matchView(second)).turn!.moves!;
    const chosen = moves.find((move) => move.skillId.endsWith("-arms-1")) ?? moves.find((move) => move.skillId === PLAIN_ATTACK_ID)!;
    await mover.person.mutation(api.matches.move, { skillId: chosen.skillId, targetId: chosen.targets![0] });
  }
  const { result } = await matchView(first);
  expect(result).toMatchObject({ how: "played", forfeitedBy: [] });
  const winner = result!.winnerId === first.id ? first : second;
  return { winner, loser: winner === first ? second : first };
}

// ---------------------------------------------------------------------------------------------------------------
// The winner receives the wager (2.6)
// ---------------------------------------------------------------------------------------------------------------

test("a played match: the winner receives both wagers, and the loser's is gone", async () => {
  const t = emptyGame();
  const { tala, luis, mira } = await threePlayers(t);
  await agree(tala, luis, 30);
  // Held from both at acceptance, and written down as spent (2.4).
  const held = { energy: 70, earned: ONE_TASK, spent: 30 };
  expect(await energyBook(t)).toEqual({ tala: held, luis: held, mira: UNTOUCHED });

  await draftAndStart(tala, luis);
  // Still held while the match is going.
  expect(await energyBook(t)).toEqual({ tala: held, luis: held, mira: UNTOUCHED });
  const { winner, loser } = await playToTheEnd(tala, luis);

  // The winner has their own 30 back and the loser's 30, written down as earned. The loser gets nothing back.
  const book = await energyBook(t);
  expect(book[winner.name]).toEqual({ energy: 130, earned: ONE_TASK, spent: 30 });
  expect(book[loser.name]).toEqual(held);
  expect(book.mira).toEqual(UNTOUCHED);
  // No energy was made or lost: the three still hold 300 between them.
  expect(book.tala.energy + book.luis.energy + book.mira.energy).toBe(300);
  expect(await allChallenges(t)).toEqual([]);
});

test("a forfeit, in the draft or in the match: the player who did not forfeit receives both wagers", async () => {
  // Leaving the draft.
  const t = emptyGame();
  const { tala, luis } = await threePlayers(t);
  await losesTo(tala, luis, 30);
  expect(await energyBook(t)).toMatchObject({ tala: { energy: 70, earned: ONE_TASK, spent: 30 }, luis: { energy: 130, earned: ONE_TASK, spent: 30 } });
  expect(await allChallenges(t)).toEqual([]);

  // Giving up a match that has started.
  const u = emptyGame();
  const second = await threePlayers(u);
  await agree(second.tala, second.luis, 30);
  await draftAndStart(second.tala, second.luis);
  await second.luis.person.mutation(api.matches.forfeit, {});
  expect(await energyBook(u)).toMatchObject({ tala: { energy: 130, earned: ONE_TASK, spent: 30 }, luis: { energy: 70, earned: ONE_TASK, spent: 30 } });
  expect(await allChallenges(u)).toEqual([]);
});

test("both forfeiting at the same moment: nobody wins, and each gets their own wager back", async () => {
  const t = emptyGame();
  const { tala, luis, mira } = await threePlayers(t);
  await agree(tala, luis, 30);
  await tala.person.mutation(api.draft.check, {});

  // A 1v1 draft: neither picks in time, so both forfeit together.
  vi.setSystemTime(NOON + DRAFT_SETTINGS.pickSeconds * SECOND + SECOND);
  expect(await luis.person.mutation(api.draft.check, {})).toMatchObject({ state: "forfeited", forfeitedBy: [expect.any(String), expect.any(String)] });

  const back = { energy: 100, earned: ONE_TASK, spent: 30 };
  expect(await energyBook(t)).toEqual({ tala: back, luis: back, mira: UNTOUCHED });
  expect(await allChallenges(t)).toEqual([]);
});

test("a wager of zero: there is a winner, and no energy moves and nothing is written down", async () => {
  const t = emptyGame();
  const { tala, luis } = await threePlayers(t);
  const before = await energyBook(t);

  await agree(tala, luis, 0);
  expect(await energyBook(t)).toEqual(before);
  await draftAndStart(tala, luis);
  await playToTheEnd(tala, luis);
  expect(await energyBook(t)).toEqual(before);

  await losesTo(luis, tala, 0);
  expect(await energyBook(t)).toEqual(before);
  expect(await allChallenges(t)).toEqual([]);
});

// ---------------------------------------------------------------------------------------------------------------
// The per-match cap (2.2)
// ---------------------------------------------------------------------------------------------------------------

test("a wager above the per-match cap is refused when it is sent, countered and accepted", async () => {
  const t = emptyGame();
  const { tala, luis } = await threePlayers(t);
  const before = await energyBook(t);

  // Sending: both have 100 energy and have wagered nothing today, so only the per-match cap is in the way.
  await expect(send(tala, luis, 31)).rejects.toThrow(perMatchSentence(30));
  expect(await allChallenges(t)).toEqual([]);

  // Countering.
  const { challengeId } = await send(tala, luis, 30);
  await expect(counter(luis, challengeId, 31)).rejects.toThrow(perMatchSentence(30));
  expect(await allChallenges(t)).toMatchObject([{ state: "open", wager: 30, awaitingId: luis.id }]);

  // Accepting: the cap is lowered while the offer of 30 waits. It is checked again at that moment.
  CAPS.perMatchCap = 25;
  await expect(accept(luis, challengeId, 30)).rejects.toThrow(perMatchSentence(25));
  expect(await allChallenges(t)).toMatchObject([{ state: "open", wager: 30 }]);
  expect(await energyBook(t)).toEqual(before);

  // At the cap is fine, on every step.
  await counter(luis, challengeId, 25);
  await accept(tala, challengeId, 25);
  expect((await energyBook(t)).tala).toEqual({ energy: 75, earned: ONE_TASK, spent: 25 });
});

// ---------------------------------------------------------------------------------------------------------------
// The per-day cap (2.2, D-35, D-78)
// ---------------------------------------------------------------------------------------------------------------

test("a wager that would take either player past the daily cap is refused when it is sent, countered and accepted", async () => {
  const t = emptyGame();
  const { tala, luis, mira } = await threePlayers(t);
  // Tala and Luis have each had 30 held today, so each may wager 20 more. Mira has wagered nothing.
  await losesTo(tala, luis, 30);
  expect(await limitsOf(tala)).toEqual({ perMatchCap: 30, perDayCap: 50, wageredToday: 30, leftToday: 20 });
  expect(await limitsOf(luis)).toEqual({ perMatchCap: 30, perDayCap: 50, wageredToday: 30, leftToday: 20 });
  expect(await limitsOf(mira)).toEqual({ perMatchCap: 30, perDayCap: 50, wageredToday: 0, leftToday: 50 });
  const before = await energyBook(t);

  // Sending: the sender's own day, then the other player's.
  await expect(send(tala, mira, 21)).rejects.toThrow(yourDaySentence(20));
  await expect(send(mira, tala, 21)).rejects.toThrow(theirDaySentence("tala", 21));
  expect(await allChallenges(t)).toEqual([]);

  // Countering, in both directions.
  const { challengeId } = await send(mira, tala, 10);
  await expect(counter(tala, challengeId, 21)).rejects.toThrow(yourDaySentence(20));
  await counter(tala, challengeId, 15);
  await expect(counter(mira, challengeId, 21)).rejects.toThrow(theirDaySentence("tala", 21));
  expect(await allChallenges(t)).toMatchObject([{ state: "open", wager: 15, awaitingId: mira.id }]);
  await mira.person.mutation(api.challenges.decline, { challengeId });

  // Accepting: an offer of 25 is on the table although Tala may only wager 20 more, as if the setting had
  // been changed while it waited. Everything is checked again when it is accepted, whoever accepts.
  const offer = (awaiting: Player) =>
    t.run((ctx) =>
      ctx.db.insert("challenges", {
        challengerId: awaiting === tala ? mira.id : tala.id,
        challengedId: awaiting.id,
        size: 1,
        wager: 25,
        state: "open",
        awaitingId: awaiting.id,
        answerBy: Date.now() + MINUTE,
      }),
    );
  const toTala = await offer(tala);
  await expect(accept(tala, toTala, 25)).rejects.toThrow(yourDaySentence(20));
  await t.run((ctx) => ctx.db.delete(toTala));
  const toMira = await offer(mira);
  await expect(accept(mira, toMira, 25)).rejects.toThrow(theirDaySentence("tala", 25));
  await t.run((ctx) => ctx.db.delete(toMira));

  // Nothing was held for any of it.
  expect(await energyBook(t)).toEqual(before);

  // Exactly what is left is fine. After it Tala has wagered the whole cap and Mira 20.
  await agree(mira, tala, 20);
  expect(await limitsOf(tala)).toMatchObject({ wageredToday: 50, leftToday: 0 });
  expect(await limitsOf(mira)).toMatchObject({ wageredToday: 20, leftToday: 30 });
});

test("a wager counts from the moment it is held: in an accepted challenge, a draft and a match that are not finished", async () => {
  const t = emptyGame();
  const { tala, luis, mira } = await threePlayers(t);
  const count = async () => [await wagered(tala), await wagered(luis), await wagered(mira)];

  // An offer is not held, so it does not count.
  const { challengeId } = await send(tala, luis, 30);
  expect(await count()).toEqual([0, 0, 0]);

  // Accepted, and nobody has opened the draft.
  await accept(luis, challengeId, 30);
  expect(await allDrafts(t)).toEqual([]);
  expect(await count()).toEqual([30, 30, 0]);

  // The draft is going. The wager is counted once, not once for the challenge and once for the draft.
  await tala.person.mutation(api.draft.check, {});
  expect(await allDrafts(t)).toMatchObject([{ state: "going" }]);
  expect(await count()).toEqual([30, 30, 0]);

  // The draft is complete, then the match is going.
  for (const each of [tala, luis]) await each.person.mutation(api.draft.pick, { creatureId: each.creatures[0] });
  expect(await count()).toEqual([30, 30, 0]);
  await tala.person.mutation(api.matches.start, {});
  expect(await count()).toEqual([30, 30, 0]);
  // What the list of players shows already allows for it: the most Mira and Tala could agree is Tala's 20.
  expect(await lobbyRow(mira, tala)).toMatchObject({ canChallenge: false, highestWager: 20 });

  // And once it is over, for the winner and the loser alike.
  await playToTheEnd(tala, luis);
  expect(await count()).toEqual([30, 30, 0]);
  expect(await allChallenges(t)).toEqual([]);
});

test("nothing gives any of the day's cap back: not declining, withdrawing, an offer running out, forfeiting, losing or winning", async () => {
  const t = emptyGame();
  const { tala, luis, mira } = await threePlayers(t);

  // Declined, withdrawn and lapsed offers were never held: they count for nothing (2.3).
  const first = await send(tala, luis, 30);
  await luis.person.mutation(api.challenges.decline, { challengeId: first.challengeId });
  const second = await send(tala, luis, 30);
  await tala.person.mutation(api.challenges.withdraw, { challengeId: second.challengeId });
  await send(tala, luis, 30);
  vi.setSystemTime(NOON + 2 * MINUTE);
  expect([await wagered(tala), await wagered(luis)]).toEqual([0, 0]);

  // Tala forfeits a draft for 30. It counts for the player who forfeited and for the one who won.
  await losesTo(tala, luis, 30);
  expect([await wagered(tala), await wagered(luis)]).toEqual([30, 30]);

  // More offers declined, withdrawn and left to run out afterwards do not bring the count down.
  const third = await send(tala, mira, 20);
  await mira.person.mutation(api.challenges.decline, { challengeId: third.challengeId });
  const fourth = await send(tala, mira, 20);
  await tala.person.mutation(api.challenges.withdraw, { challengeId: fourth.challengeId });
  await send(tala, mira, 20);
  vi.setSystemTime(NOON + 5 * MINUTE);
  expect([await wagered(tala), await wagered(luis), await wagered(mira)]).toEqual([30, 30, 0]);

  // Tala plays Mira for 20 and the match is played to its end: it counts whoever wins.
  await agree(tala, mira, 20);
  await draftAndStart(tala, mira);
  await playToTheEnd(tala, mira);
  expect([await wagered(tala), await wagered(mira)]).toEqual([50, 20]);

  // Tala has wagered the whole cap. Nothing above zero can be sent to or by Tala for the rest of the day.
  await expect(send(tala, luis, 1)).rejects.toThrow(yourDaySentence(0));
  await expect(send(luis, tala, 1)).rejects.toThrow(theirDaySentence("tala", 1));
  expect(await lobbyRow(luis, tala)).toMatchObject({ canChallenge: true, highestWager: 0 });
});

test("when both forfeit and each gets their own wager back, it still counts towards both players' day", async () => {
  const t = emptyGame();
  const { tala, luis } = await threePlayers(t);
  await agree(tala, luis, 30);
  await tala.person.mutation(api.draft.check, {});
  vi.setSystemTime(NOON + DRAFT_SETTINGS.pickSeconds * SECOND + SECOND);
  await luis.person.mutation(api.draft.check, {});

  expect((await energyBook(t)).tala.energy).toBe(100);
  expect([await wagered(tala), await wagered(luis)]).toEqual([30, 30]);
  await expect(send(tala, luis, 21)).rejects.toThrow(yourDaySentence(20));
});

test("a wager of zero is never capped: not by a spent daily cap, and not by caps of zero", async () => {
  const t = emptyGame();
  const { tala, luis, mira } = await threePlayers(t);
  await losesTo(tala, luis, 30);
  await losesTo(tala, mira, 20);
  expect(await limitsOf(tala)).toMatchObject({ wageredToday: 50, leftToday: 0 });

  // Tala can still send and accept a wager of zero.
  const sent = await send(tala, luis, 0);
  await accept(luis, sent.challengeId, 0);
  await tala.person.mutation(api.draft.leave, {});
  const received = await send(mira, tala, 0);
  await accept(tala, received.challengeId, 0);
  await mira.person.mutation(api.draft.leave, {});
  // And an offer above zero can always be countered down to zero.
  const countered = await send(mira, luis, 10);
  await counter(luis, countered.challengeId, 0);
  await accept(mira, countered.challengeId, 0);
  await mira.person.mutation(api.draft.leave, {});
  // A wager of zero adds nothing to anyone's count.
  expect([await wagered(tala), await wagered(luis), await wagered(mira)]).toEqual([50, 30, 20]);

  // With both caps set to zero no energy can be wagered at all, and a match for nothing is still allowed.
  CAPS.perMatchCap = 0;
  CAPS.perDayCap = 0;
  await expect(send(luis, mira, 1)).rejects.toThrow(perMatchSentence(0));
  expect(await limitsOf(luis)).toEqual({ perMatchCap: 0, perDayCap: 0, wageredToday: 30, leftToday: 0 });
  expect(await lobbyRow(luis, mira)).toMatchObject({ canChallenge: true, highestWager: 0 });
  await agree(luis, mira, 0);
});

test("a new day of the player's own gives them a fresh daily cap", async () => {
  const t = emptyGame();
  const { tala, luis, mira } = await threePlayers(t);
  await losesTo(tala, luis, 30);
  await losesTo(tala, mira, 20);
  await expect(send(tala, luis, 1)).rejects.toThrow(yourDaySentence(0));

  // One minute before Tala's reset at 03:00 nothing has changed.
  vi.setSystemTime(manila("2026-12-28T02:59:00"));
  expect(await limitsOf(tala)).toMatchObject({ wageredToday: 50, leftToday: 0 });

  // At the reset the count starts again. The energy is new too, so some is given for the test.
  vi.setSystemTime(manila("2026-12-28T03:00:30"));
  expect(await limitsOf(tala)).toEqual({ perMatchCap: 30, perDayCap: 50, wageredToday: 0, leftToday: 50 });
  await t.mutation(internal.reset.endFinishedDays, {});
  for (const each of [tala, luis]) await setEnergy(t, each, 100);
  await agree(tala, luis, 30);
  expect(await limitsOf(tala)).toMatchObject({ wageredToday: 30, leftToday: 20 });
  // Yesterday's drafts are still saved. They are simply not counted any more.
  expect(await allDrafts(t)).toHaveLength(2);
});

test("two players with different reset times are each counted in their own day", async () => {
  const t = emptyGame();
  // Tala's day starts at 03:00 and Luis's at 21:00. Mira's starts at 03:00 too.
  const { tala, luis, mira } = await threePlayers(t, { luis: "21:00" });

  // At noon Tala forfeits 30 to Luis. It is the same match, and it counts in each player's own day.
  await losesTo(tala, luis, 30);
  expect([await wagered(tala), await wagered(luis)]).toEqual([30, 30]);

  // 21:30 the same evening: Luis's new day has begun and Tala's has not.
  vi.setSystemTime(manila("2026-12-27T21:30:00"));
  expect(await limitsOf(tala)).toMatchObject({ wageredToday: 30, leftToday: 20 });
  expect(await limitsOf(luis)).toMatchObject({ wageredToday: 0, leftToday: 50 });
  await t.mutation(internal.reset.endFinishedDays, {});
  await setEnergy(t, luis, 100);

  // Luis may wager a whole day's cap again, but against Tala only what Tala has left.
  await expect(send(luis, tala, 21)).rejects.toThrow(theirDaySentence("tala", 21));
  await expect(send(tala, luis, 21)).rejects.toThrow(yourDaySentence(20));
  expect(await lobbyRow(luis, tala)).toMatchObject({ highestWager: 20 });
  expect(await lobbyRow(luis, mira)).toMatchObject({ highestWager: 30 });
  await losesTo(luis, tala, 20);
  await losesTo(luis, mira, 30);
  expect([await wagered(tala), await wagered(luis), await wagered(mira)]).toEqual([50, 50, 30]);

  // 03:30 the next morning: Tala's and Mira's new day has begun, and Luis is still in the day that began at 21:00.
  vi.setSystemTime(manila("2026-12-28T03:30:00"));
  expect([await wagered(tala), await wagered(luis), await wagered(mira)]).toEqual([0, 50, 0]);
  await t.mutation(internal.reset.endFinishedDays, {});
  for (const each of [tala, mira]) await setEnergy(t, each, 100);
  await expect(send(tala, luis, 1)).rejects.toThrow(theirDaySentence("luis", 1));
  await agree(tala, mira, 30);
});

test("the count is the same whichever player the coin made A, and for the challenger and the challenged alike", async () => {
  const t = emptyGame();
  const { tala, luis, mira } = await threePlayers(t);
  // The coin: below a half the challenger is player A of the draft, otherwise the challenged player is.
  const coin = vi.spyOn(Math, "random");
  coin.mockReturnValue(0.1);
  await losesTo(tala, luis, 10);
  coin.mockReturnValue(0.9);
  await losesTo(tala, mira, 10);
  coin.mockReturnValue(0.1);
  await losesTo(luis, tala, 10);
  coin.mockReturnValue(0.9);
  await losesTo(mira, tala, 10);

  const drafts = await allDrafts(t);
  expect(drafts.filter((draft) => draft.playerAId === tala.id)).toHaveLength(2);
  expect(drafts.filter((draft) => draft.playerBId === tala.id)).toHaveLength(2);
  expect([await wagered(tala), await wagered(luis), await wagered(mira)]).toEqual([40, 20, 20]);
  // The server's own count, asked for directly, says the same.
  const row = await savedPlayer(t, tala);
  expect(await t.run((ctx) => wageredTodayBy(ctx, row, Date.now()))).toBe(40);
});

test("with no caps set, nothing is capped and nothing is counted against a limit", async () => {
  CAPS.perMatchCap = null;
  CAPS.perDayCap = null;
  const t = emptyGame();
  const { tala, luis } = await threePlayers(t);
  await losesTo(tala, luis, 60);
  expect(await limitsOf(tala)).toEqual({ perMatchCap: null, perDayCap: null, wageredToday: 60, leftToday: null });
  // Energy is then the only limit: Tala has 40 left.
  expect(await lobbyRow(tala, luis)).toMatchObject({ highestWager: 40 });
  await expect(send(tala, luis, 41)).rejects.toThrow("You cannot wager 41 energy. You have 40.");
});

test("a wager accepted just before a reset counts in the day its draft is opened (the one known rough edge)", async () => {
  const t = emptyGame();
  const { tala, luis } = await threePlayers(t);
  // Accepted ten seconds before both players' reset at 03:00, and nobody opens the draft until after it.
  vi.setSystemTime(manila("2026-12-28T02:59:50"));
  await agree(tala, luis, 30);
  expect(await wagered(tala)).toBe(30);

  // After the reset, before the draft is opened, the wager belongs to the day that ended.
  vi.setSystemTime(manila("2026-12-28T03:00:10"));
  expect(await wagered(tala)).toBe(0);
  // A draft saves when it began, not when its challenge was accepted. Once it is opened the wager is dated by that.
  await tala.person.mutation(api.draft.leave, {});
  expect([await wagered(tala), await wagered(luis)]).toEqual([30, 30]);
});

// ---------------------------------------------------------------------------------------------------------------
// What the screens are told
// ---------------------------------------------------------------------------------------------------------------

test("the list of players and a player's own challenges both say the caps and what is left today", async () => {
  const t = emptyGame();
  const { tala, luis, mira } = await threePlayers(t);
  const fresh = { perMatchCap: 30, perDayCap: 50, wageredToday: 0, leftToday: 50 };
  expect((await lobby(tala)).wagerLimits).toEqual(fresh);
  expect(await limitsOf(tala)).toEqual(fresh);
  // The most two players could agree is the smallest of every limit: here the per-match cap, not their 100 energy.
  expect((await lobby(tala)).players.map(({ displayName, highestWager }) => ({ displayName, highestWager }))).toEqual([
    { displayName: "luis", highestWager: 30 },
    { displayName: "mira", highestWager: 30 },
  ]);

  await losesTo(tala, luis, 30);
  const used = { perMatchCap: 30, perDayCap: 50, wageredToday: 30, leftToday: 20 };
  expect((await lobby(tala)).wagerLimits).toEqual(used);
  expect((await lobby(luis)).wagerLimits).toEqual(used);
  expect((await lobby(mira)).wagerLimits).toEqual(fresh);
  // Each player's own figures are theirs alone. The list shows only the most the two could agree.
  expect(await lobbyRow(mira, tala)).toMatchObject({ highestWager: 20 });
  expect(await lobbyRow(mira, luis)).toMatchObject({ highestWager: 20 });
  expect(await lobbyRow(tala, luis)).toMatchObject({ highestWager: 20 });

  // Nobody signed out is told anything.
  expect(await t.query(api.challenges.challengeable, {})).toBeNull();
  expect(await t.query(api.challenges.mine, {})).toBeNull();
});

// ---------------------------------------------------------------------------------------------------------------
// Winnings end at the next daily reset, like what is left of yesterday's energy (2.6, D-35, D-78)
// ---------------------------------------------------------------------------------------------------------------

test("winnings are gone after the winner's own next reset, and the energy of that day stays one more", async () => {
  const t = emptyGame();
  const { tala, luis } = await threePlayers(t);
  await losesTo(luis, tala, 30);
  expect(await savedPlayer(t, tala)).toMatchObject({ energy: 130, day: "2026-12-27" });

  // One minute before Tala's reset the winnings are still there.
  vi.setSystemTime(manila("2026-12-28T02:59:00"));
  await t.mutation(internal.reset.endFinishedDays, {});
  expect(await savedPlayer(t, tala)).toMatchObject({ energy: 130, day: "2026-12-27" });

  // The reset passes. Nobody has the app open: the timer that ends finished days does it.
  vi.setSystemTime(manila("2026-12-28T03:00:30"));
  await t.mutation(internal.reset.endFinishedDays, {});
  expect(await savedPlayer(t, tala)).toMatchObject({ energy: 100, energyEndsToday: 100, day: "2026-12-28" });
  expect(await savedPlayer(t, luis)).toMatchObject({ energy: 70, energyEndsToday: 70, day: "2026-12-28" });
  // What was earned and spent stays written down against the day it happened, and nothing is added to the new day.
  expect(await daysOf(t, tala)).toEqual([{ day: "2026-12-27", energyEarned: ONE_TASK, energySpent: 30 }]);
  vi.setSystemTime(manila("2026-12-29T03:00:30"));
  await t.mutation(internal.reset.endFinishedDays, {});
  await expect(send(tala, luis, 1)).rejects.toThrow("You cannot wager 1 energy. You have 0.");
});

test("a winner whose day ended before the payout gets the winnings in their new day, and loses them at the reset after that", async () => {
  const t = emptyGame();
  // Luis's day starts at 21:00. Tala's starts at 03:00.
  const { tala, luis } = await threePlayers(t, { luis: "21:00" });
  await agree(tala, luis, 30);
  // At noon it is still the day of Luis's that began at 21:00 the evening before.
  expect(await savedPlayer(t, luis)).toMatchObject({ energy: 70, day: "2026-12-26" });

  // Neither opens the draft. Tala leaves at 21:30, after Luis's reset. Luis still has the 70 left over,
  // and the 60 is paid into the new day.
  vi.setSystemTime(manila("2026-12-27T21:30:00"));
  await tala.person.mutation(api.draft.leave, {});
  expect(await savedPlayer(t, luis)).toMatchObject({ energy: 130, energyEndsToday: 130, day: "2026-12-27" });
  expect(await daysOf(t, luis)).toEqual([
    { day: "2026-12-26", energyEarned: ONE_TASK, energySpent: 30 },
    { day: "2026-12-27", energyEarned: 0, energySpent: 0 },
  ]);

  // The winnings last for that day of Luis's and no longer.
  vi.setSystemTime(manila("2026-12-28T20:59:00"));
  await t.mutation(internal.reset.endFinishedDays, {});
  expect(await savedPlayer(t, luis)).toMatchObject({ energy: 130 });
  vi.setSystemTime(manila("2026-12-28T21:00:30"));
  await t.mutation(internal.reset.endFinishedDays, {});
  expect(await savedPlayer(t, luis)).toMatchObject({ energy: 0, day: "2026-12-28" });
});

test("energy that is owed is not wiped by winnings expiring: only what is above zero is cleared", async () => {
  const t = emptyGame();
  const { tala, luis } = await threePlayers(t);
  await losesTo(luis, tala, 30);
  // Tala ends the day owing 15 (D-68), for example after a task of theirs was removed.
  await setEnergy(t, tala, -15);
  vi.setSystemTime(manila("2026-12-28T03:00:30"));
  await t.mutation(internal.reset.endFinishedDays, {});
  expect(await savedPlayer(t, tala)).toMatchObject({ energy: -15 });
});

// ---------------------------------------------------------------------------------------------------------------
// Checked for abuse (2.7)
// ---------------------------------------------------------------------------------------------------------------

test("passing energy by losing on purpose is limited: one player can lose at most the daily cap in a day", async () => {
  const t = emptyGame();
  const { tala, luis, mira } = await threePlayers(t);
  // Tala throws matches to Luis and then Mira, as much as the game allows.
  await expect(send(tala, luis, 31)).rejects.toThrow(perMatchSentence(30));
  await losesTo(tala, luis, 30);
  await expect(send(tala, mira, 21)).rejects.toThrow(yourDaySentence(20));
  await losesTo(tala, mira, 20);
  await expect(send(tala, mira, 1)).rejects.toThrow(yourDaySentence(0));
  // Tala is down exactly the daily cap and can pass no more today.
  expect((await energyBook(t)).tala.energy).toBe(100 - 50);
});

test("feeding one player is limited: one player can win at most the daily cap in a day, however many lose to them", async () => {
  const t = emptyGame();
  const { tala, luis, mira } = await threePlayers(t);
  // Luis and Mira both throw matches to Tala. Tala's own wagers count towards Tala's day, so the second is cut short.
  await losesTo(luis, tala, 30);
  await expect(send(mira, tala, 21)).rejects.toThrow(theirDaySentence("tala", 21));
  await losesTo(mira, tala, 20);
  await expect(send(mira, tala, 1)).rejects.toThrow(theirDaySentence("tala", 1));
  await expect(send(luis, tala, 1)).rejects.toThrow(theirDaySentence("tala", 1));
  // Tala is up exactly the daily cap, and it is all gone at Tala's reset.
  expect((await energyBook(t)).tala.energy).toBe(100 + 50);
});

test("a player cannot wager energy they do not have, or energy that is already held", async () => {
  const t = emptyGame();
  const { tala, luis, mira } = await threePlayers(t);
  await setEnergy(t, tala, 10);
  await expect(send(tala, luis, 11)).rejects.toThrow("You cannot wager 11 energy. You have 10.");
  await expect(send(luis, tala, 11)).rejects.toThrow("tala does not have 11 energy to wager right now.");
  // A player who owes energy can wager nothing above zero.
  await setEnergy(t, tala, -5);
  await expect(send(tala, luis, 1)).rejects.toThrow("You cannot wager 1 energy. You have -5.");

  // Held energy has left the player, and while it is held they cannot be in another challenge at all (2.4).
  await setEnergy(t, tala, 30);
  await agree(tala, luis, 30);
  expect((await energyBook(t)).tala.energy).toBe(0);
  await expect(send(tala, mira, 0)).rejects.toThrow("You already have a match to play.");
  await expect(send(mira, tala, 0)).rejects.toThrow("tala is in a match right now.");
});

test("a loss cannot be dodged: leaving the draft, giving up the match and missing a pick all pay the wager", async () => {
  // Leaving the draft and giving up a match are in the forfeit test above. Here: simply not picking.
  const t = emptyGame();
  const { tala, luis } = await threePlayers(t);
  await agree(tala, luis, 30);
  await tala.person.mutation(api.draft.check, {});
  await luis.person.mutation(api.draft.pick, { creatureId: luis.creatures[0] });
  // Tala never picks, and after an accepted challenge cannot decline or withdraw either.
  const [challenge] = await allChallenges(t);
  await expect(tala.person.mutation(api.challenges.withdraw, { challengeId: challenge._id })).rejects.toThrow("This challenge has already been accepted.");
  await expect(tala.person.mutation(api.challenges.decline, { challengeId: challenge._id })).rejects.toThrow("This challenge has already been accepted.");
  vi.setSystemTime(NOON + DRAFT_SETTINGS.pickSeconds * SECOND + SECOND);
  await luis.person.mutation(api.draft.check, {});
  expect(await energyBook(t)).toMatchObject({ tala: { energy: 70 }, luis: { energy: 130 } });
  // And the wager Tala lost still counts towards Tala's day.
  expect(await wagered(tala)).toBe(30);
});
