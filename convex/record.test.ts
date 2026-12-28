// @vitest-environment edge-runtime
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { BODY_PARTS, type Creature } from "../packages/contracts/src/index.ts";
import { PLAIN_ATTACK_ID } from "../packages/game-rules/src/battle/battle.ts";
import { orderFor } from "../packages/game-rules/src/pvp/draft.ts";
import { api } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { DRAFT_SETTINGS } from "./draftSettings";
import type { MatchView } from "./matches";
import { contestOfDraft, contestOfMatch, finishedContestOfDraft, finishedContestsOf, type RecordView } from "./record";
import { RECENT_CONTESTS_SENT, RECORD_SETTINGS } from "./recordSettings";
import schema from "./schema";
import { asIfStillWaiting } from "./test.waitingMatch";
import { emptyGame, newPlayerWithNothing as newPlayer, signUp } from "./test.setup";

// These tests use the made-up classes, so a change to one of Jason's real ones never breaks them.
vi.mock("./classes", async () => ({ CLASSES: (await import("./test.classes")).TEST_CLASSES }));
vi.mock("./encounterTables", async () => ({ ENCOUNTER_TABLES: (await import("./test.encounterTables")).TEST_ENCOUNTER_TABLES }));

const SECOND = 1000;
const MINUTE = 60 * SECOND;
const NOON = Date.parse("2026-12-27T12:00:00+08:00");
/** The seed every match here is started with: a number that would stand out in anything sent to a browser. */
const SEED = 20261227;

// The server's turn timers (#127) are the test's own too, so none is left running after a test.
beforeEach(() => void vi.useFakeTimers({ now: NOON, toFake: ["Date", "setTimeout", "clearTimeout"] }));
afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

type Game = ReturnType<typeof emptyGame>;
type Colour = "red" | "blue" | "green";
type Genes = Creature["genes"];
type Started = Extract<MatchView, { status: "going" | "over" }>;

/** The test database's own clock can run a moment ahead of the test's clock, so times are compared to the second. */
const expectAt = (time: number | null | undefined, expected: number) => expect(Math.abs(time! - expected)).toBeLessThan(SECOND);

/** Five genes: skill number 1 of one made-up class on every part. */
function genes(colour: Colour): Genes {
  const entries = BODY_PARTS.map((part) => [part, { skillId: `placeholder-${colour}-${part}-1`, ex: false, exPoints: 0 }]);
  return Object.fromEntries(entries) as Genes;
}

/** A new player with three creatures of one made-up class and 50 energy. `creatures` are theirs, oldest first. */
async function contender(t: Game, name: string, colour: Colour) {
  const person = await newPlayer(t, name);
  const id = (await t.run((ctx) => ctx.db.query("players").collect())).find((player) => player.displayName === name)!._id;
  await t.run((ctx) => ctx.db.patch(id, { energy: 50 }));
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
type Contender = Awaited<ReturnType<typeof contender>>;

/** Tala (red creatures), Luis (blue) and Mira (green), each with three creatures and 50 energy. Nobody has played. */
async function threePlayers(t: Game) {
  const tala = await contender(t, "tala", "red");
  const luis = await contender(t, "luis", "blue");
  const mira = await contender(t, "mira", "green");
  return { t, tala, luis, mira };
}

interface Terms {
  size?: number;
  wager?: number;
}

/** One player challenges another, who accepts. Nobody has opened the draft. */
async function accepted(challenger: Contender, challenged: Contender, { size = 1, wager = 0 }: Terms = {}) {
  const { challengeId } = await challenger.person.mutation(api.challenges.send, { playerId: challenged.id, size, wager });
  await challenged.person.mutation(api.challenges.accept, { challengeId, wager });
}

/** The same, with the draft begun. The coin makes the challenger player A. */
async function drafting(challenger: Contender, challenged: Contender, terms: Terms = {}) {
  await accepted(challenger, challenged, terms);
  vi.spyOn(Math, "random").mockReturnValue(0.1);
  const { draftId } = await challenger.person.mutation(api.draft.check, {});
  return draftId;
}

/** The same, with every pick made, oldest creature first. The last pick has begun the match. */
async function drafted(challenger: Contender, challenged: Contender, terms: Terms = {}) {
  const draftId = await drafting(challenger, challenged, terms);
  const bySide = { A: challenger, B: challenged };
  const order = orderFor(terms.size ?? 1, DRAFT_SETTINGS);
  const picked = { A: 0, B: 0 };
  vi.spyOn(Math, "random").mockReturnValue(SEED / 2 ** 32);
  for (const side of order === "together" ? (["A", "B"] as const) : order) {
    await bySide[side].person.mutation(api.draft.pick, { creatureId: bySide[side].creatures[picked[side]] });
    picked[side] += 1;
  }
  return draftId;
}

/** The same, with the match started. */
async function started(challenger: Contender, challenged: Contender, terms: Terms = {}) {
  const draftId = await drafted(challenger, challenged, terms);
  vi.spyOn(Math, "random").mockReturnValue(SEED / 2 ** 32);
  const { matchId } = await challenger.person.mutation(api.matches.start, {});
  return { draftId, matchId };
}

/** Whoever's turn it is attacks, for a number of moves or until the match is over. */
async function play(a: Contender, b: Contender, mostMoves = 400) {
  for (let count = 0; count < mostMoves; count += 1) {
    const forA = (await a.person.query(api.matches.view, {})) as Started;
    if (forA.status === "over") return;
    const mover = forA.turn!.yours ? a : b;
    const moves = (mover === a ? forA : ((await b.person.query(api.matches.view, {})) as Started)).turn!.moves!;
    const chosen = moves.find((move) => move.skillId.endsWith("-arms-1")) ?? moves.find((move) => move.skillId === PLAIN_ATTACK_ID)!;
    await mover.person.mutation(api.matches.move, { skillId: chosen.skillId, targetId: chosen.targets![0] });
  }
}

/** A whole match, played to the end. Who won is on the match's own saved row. */
async function playedOut(challenger: Contender, challenged: Contender, terms: Terms = {}) {
  const ids = await started(challenger, challenged, terms);
  await play(challenger, challenged);
  return ids;
}

const record = async (of: Contender) => (await of.person.query(api.record.mine, {})) as RecordView;
const recordSeenBy = async (viewer: Contender, of: Contender) => (await viewer.person.query(api.record.ofPlayer, { playerId: of.id })) as RecordView;
const savedMatch = async (t: Game, matchId: Id<"matches">) => (await t.run((ctx) => ctx.db.get(matchId)))!;
const NOTHING = { wins: 0, losses: 0 };
const row = (of: Contender, wins: number, losses: number) => ({ playerId: of.id, displayName: of.name, wins, losses });

/** Every row of every table of the game, as text. */
async function everythingSaved(t: Game) {
  const tables = Object.keys(schema.tables) as (keyof typeof schema.tables)[];
  return JSON.stringify(await t.run(async (ctx) => Promise.all(tables.map(async (table) => [table, await ctx.db.query(table).collect()]))));
}

test("before anyone has played, everyone has a record of zeros with a row against every other player", async () => {
  const t = emptyGame();
  const { tala, luis, mira } = await threePlayers(t);

  expect(await record(tala)).toEqual({
    player: { playerId: tala.id, displayName: "tala" },
    yours: true,
    total: NOTHING,
    // Every other player, in name order.
    against: [row(luis, 0, 0), row(mira, 0, 0)],
    recent: [],
  });
  expect((await record(mira)).against).toEqual([row(luis, 0, 0), row(tala, 0, 0)]);
});

test("a played match is a win for one and a loss for the other, in both records and both head-to-head rows", async () => {
  const t = emptyGame();
  const { tala, luis, mira } = await threePlayers(t);
  // The clock is moved before the match starts: a turn has 30 seconds (#127), so a move five minutes into a
  // turn would be refused as late.
  vi.setSystemTime(NOON + 5 * MINUTE);
  const { draftId, matchId } = await started(tala, luis, { size: 2, wager: 20 });
  await play(tala, luis);

  // The match's own saved row says who won. The record must say the same.
  const { result } = await savedMatch(t, matchId);
  expect(result).toMatchObject({ how: "played", forfeitedBy: [] });
  const [winner, loser] = result!.winnerId === tala.id ? [tala, luis] : [luis, tala];
  expect(result!.loserId).toBe(loser.id);

  const contest = { draftId, matchId, how: "played", forfeitedBy: [], size: 2, wager: 20, endedAt: result!.endedAt };
  const won = await record(winner);
  expect(won).toEqual({
    player: { playerId: winner.id, displayName: winner.name },
    yours: true,
    total: { wins: 1, losses: 0 },
    against: [row(loser, 1, 0), row(mira, 0, 0)].sort((a, b) => a.displayName.localeCompare(b.displayName)),
    recent: [{ ...contest, opponent: { playerId: loser.id, displayName: loser.name }, result: "win" }],
  });
  const lost = await record(loser);
  expect(lost).toEqual({
    player: { playerId: loser.id, displayName: loser.name },
    yours: true,
    total: { wins: 0, losses: 1 },
    against: [row(winner, 0, 1), row(mira, 0, 0)].sort((a, b) => a.displayName.localeCompare(b.displayName)),
    recent: [{ ...contest, opponent: { playerId: winner.id, displayName: winner.name }, result: "loss" }],
  });
  expectAt(won.recent[0].endedAt, NOON + 5 * MINUTE);

  // The third player's own record has not moved.
  expect(await record(mira)).toMatchObject({ total: NOTHING, against: [row(luis, 0, 0), row(tala, 0, 0)], recent: [] });
  // The winner is the player the wagers were paid to: 50, less 20 held, plus both 20s.
  const energyOf = async (of: Contender) => (await t.run((ctx) => ctx.db.get(of.id)))!.energy;
  expect([await energyOf(winner), await energyOf(loser)]).toEqual([70, 30]);
});

test("everyone can see everyone's record, exactly as its owner sees it", async () => {
  const t = emptyGame();
  const { tala, luis, mira } = await threePlayers(t);
  await playedOut(tala, luis, { wager: 20 });

  for (const owner of [tala, luis, mira]) {
    const own = await record(owner);
    for (const viewer of [tala, luis, mira]) {
      // Only `yours` differs: it is true for the owner alone.
      expect(await recordSeenBy(viewer, owner)).toEqual({ ...own, yours: viewer === owner });
    }
  }
  // Asking for somebody who does not exist is answered with nothing, not with an error.
  expect(await mira.person.query(api.record.ofPlayer, { playerId: "nobody-has-this-id" })).toBeNull();
  expect(await mira.person.query(api.record.ofPlayer, { playerId: tala.creatures[0] })).toBeNull();
});

test("giving a match up is a loss for the player who gave up and a win for the other (1.2)", async () => {
  const t = emptyGame();
  const { tala, luis, mira } = await threePlayers(t);
  const { draftId, matchId } = await started(tala, luis, { size: 2, wager: 10 });
  await play(tala, luis, 3);
  vi.setSystemTime(NOON + 90 * SECOND);
  await luis.person.mutation(api.matches.forfeit, {});

  const contest = { draftId, matchId, how: "matchForfeited", forfeitedBy: [{ playerId: luis.id, reason: "gaveUp" }], size: 2, wager: 10 };
  expect(await record(tala)).toMatchObject({
    total: { wins: 1, losses: 0 },
    against: [row(luis, 1, 0), row(mira, 0, 0)],
    recent: [{ ...contest, opponent: { playerId: luis.id, displayName: "luis" }, result: "win" }],
  });
  expect(await record(luis)).toMatchObject({
    total: { wins: 0, losses: 1 },
    against: [row(mira, 0, 0), row(tala, 0, 1)],
    recent: [{ ...contest, opponent: { playerId: tala.id, displayName: "tala" }, result: "loss" }],
  });
  expectAt((await record(luis)).recent[0].endedAt, NOON + 90 * SECOND);
  expect((await record(mira)).total).toEqual(NOTHING);
});

test("a player who cannot field their team as the match starts forfeits it, and it counts the same (3.3)", async () => {
  const t = emptyGame();
  const { tala, luis } = await threePlayers(t);
  const draftId = await drafted(tala, luis, { size: 2 });
  await asIfStillWaiting(t);
  await t.run((ctx) => ctx.db.patch(tala.creatures[1], { releasedAt: Date.now() }));
  const { matchId } = await luis.person.mutation(api.matches.start, {});

  const contest = { draftId, matchId, how: "matchForfeited", forfeitedBy: [{ playerId: tala.id, reason: "cannotField" }] };
  expect(await record(tala)).toMatchObject({ total: { wins: 0, losses: 1 }, recent: [{ ...contest, result: "loss" }] });
  expect(await record(luis)).toMatchObject({ total: { wins: 1, losses: 0 }, recent: [{ ...contest, result: "win" }] });
});

test("a draft forfeited before the match began counts: a loss for the player who forfeited, a win for the other (2.4, 2.5)", async () => {
  const t = emptyGame();
  const { tala, luis, mira } = await threePlayers(t);

  // Luis leaves the draft against Tala.
  const left = await drafting(tala, luis, { size: 3, wager: 20 });
  await tala.person.mutation(api.draft.pick, { creatureId: tala.creatures[0] });
  vi.setSystemTime(NOON + 20 * SECOND);
  await luis.person.mutation(api.draft.leave, {});
  expect(await t.run((ctx) => ctx.db.query("matches").collect())).toEqual([]);

  const leftContest = { draftId: left, matchId: null, how: "draftForfeited", forfeitedBy: [{ playerId: luis.id, reason: "left" }], size: 3, wager: 20 };
  expect(await record(tala)).toMatchObject({
    total: { wins: 1, losses: 0 },
    against: [row(luis, 1, 0), row(mira, 0, 0)],
    recent: [{ ...leftContest, opponent: { playerId: luis.id, displayName: "luis" }, result: "win" }],
  });
  expect(await record(luis)).toMatchObject({
    total: { wins: 0, losses: 1 },
    against: [row(mira, 0, 0), row(tala, 0, 1)],
    recent: [{ ...leftContest, opponent: { playerId: tala.id, displayName: "tala" }, result: "loss" }],
  });
  expectAt((await record(tala)).recent[0].endedAt, NOON + 20 * SECOND);

  // Mira misses her pick against Luis ten minutes later. It is Mira who is player A and picks first.
  vi.setSystemTime(NOON + 10 * MINUTE);
  const missed = await drafting(mira, luis, { size: 2 });
  vi.setSystemTime(NOON + 10 * MINUTE + DRAFT_SETTINGS.pickSeconds * SECOND + SECOND);
  // The forfeit is due but nobody has saved it: the wagers are not paid, and it is not on anyone's record yet.
  expect((await record(mira)).total).toEqual(NOTHING);
  expect((await record(luis)).total).toEqual({ wins: 0, losses: 1 });
  await luis.person.mutation(api.draft.check, {});

  expect(await record(mira)).toMatchObject({
    total: { wins: 0, losses: 1 },
    against: [row(luis, 0, 1), row(tala, 0, 0)],
    recent: [{ draftId: missed, matchId: null, how: "draftForfeited", forfeitedBy: [{ playerId: mira.id, reason: "missedPick" }], result: "loss" }],
  });
  // Luis now has one of each, newest first.
  expect(await record(luis)).toMatchObject({
    total: { wins: 1, losses: 1 },
    against: [row(mira, 1, 0), row(tala, 0, 1)],
    recent: [
      { draftId: missed, opponent: { displayName: "mira" }, result: "win" },
      { draftId: left, opponent: { displayName: "tala" }, result: "loss" },
    ],
  });
});

test("when both forfeit at once each has a loss and nobody has a win (the stand-in)", async () => {
  expect(RECORD_SETTINGS.whenBothForfeit).toBe("lossForBoth");
  const t = emptyGame();
  const { tala, luis, mira } = await threePlayers(t);

  // A 1v1 draft in which neither picks in time.
  const draftId = await drafting(tala, luis, { size: 1, wager: 20 });
  vi.setSystemTime(NOON + DRAFT_SETTINGS.pickSeconds * SECOND + SECOND);
  await tala.person.mutation(api.draft.check, {});

  const inDraft = {
    draftId,
    matchId: null,
    how: "draftForfeited",
    forfeitedBy: [{ playerId: tala.id, reason: "missedPick" }, { playerId: luis.id, reason: "missedPick" }],
    result: "loss",
  };
  expect(await record(tala)).toMatchObject({ total: { wins: 0, losses: 1 }, against: [row(luis, 0, 1), row(mira, 0, 0)], recent: [inDraft] });
  expect(await record(luis)).toMatchObject({ total: { wins: 0, losses: 1 }, against: [row(mira, 0, 0), row(tala, 0, 1)], recent: [inDraft] });

  // A match that neither can field a team for as it starts.
  vi.setSystemTime(NOON + 10 * MINUTE);
  const second = await drafted(tala, luis, { size: 2 });
  await asIfStillWaiting(t);
  await t.run((ctx) => ctx.db.patch(tala.creatures[0], { releasedAt: Date.now() }));
  await t.run((ctx) => ctx.db.patch(luis.creatures[1], { releasedAt: Date.now() }));
  const { matchId } = await tala.person.mutation(api.matches.start, {});
  expect((await savedMatch(t, matchId)).result).toMatchObject({ winnerId: null, loserId: null });

  for (const player of [tala, luis]) {
    const theirs = await record(player);
    expect(theirs.total).toEqual({ wins: 0, losses: 2 });
    expect(theirs.recent).toMatchObject([{ draftId: second, matchId, how: "matchForfeited", result: "loss" }, inDraft]);
    expect(theirs.recent[0].forfeitedBy.map((each) => each.reason)).toEqual(["cannotField", "cannotField"]);
  }
  expect((await record(mira)).total).toEqual(NOTHING);
});

test("a match with nothing wagered counts exactly like one with a wager (2.6)", async () => {
  const t = emptyGame();
  const { tala, luis } = await threePlayers(t);
  const { matchId } = await playedOut(tala, luis, { wager: 0 });
  const { result } = await savedMatch(t, matchId);
  const [winner, loser] = result!.winnerId === tala.id ? [tala, luis] : [luis, tala];

  expect(await record(winner)).toMatchObject({ total: { wins: 1, losses: 0 }, recent: [{ wager: 0, result: "win", how: "played" }] });
  expect(await record(loser)).toMatchObject({ total: { wins: 0, losses: 1 }, recent: [{ wager: 0, result: "loss", how: "played" }] });
  // No energy moved, and it still counted.
  expect((await t.run((ctx) => ctx.db.query("players").collect())).map((player) => player.energy)).toEqual([50, 50, 50]);
});

test("nothing counts until it is finished: an open challenge, a draft, a match not yet started, a match still going", async () => {
  const t = emptyGame();
  const { tala, luis, mira } = await threePlayers(t);
  const untouched = async () => {
    for (const player of [tala, luis, mira]) expect(await record(player)).toMatchObject({ total: NOTHING, recent: [] });
  };

  // A challenge nobody has answered, then one that is declined: it "leaves no record" (2.3).
  const { challengeId } = await tala.person.mutation(api.challenges.send, { playerId: luis.id, size: 1, wager: 0 });
  await untouched();
  await luis.person.mutation(api.challenges.decline, { challengeId });
  await untouched();

  // An accepted challenge, a draft that is going, a complete draft.
  await accepted(tala, luis, { size: 2, wager: 10 });
  await untouched();
  vi.spyOn(Math, "random").mockReturnValue(0.1);
  await tala.person.mutation(api.draft.check, {});
  await tala.person.mutation(api.draft.pick, { creatureId: tala.creatures[0] });
  await untouched();
  await luis.person.mutation(api.draft.pick, { creatureId: luis.creatures[0] });
  await luis.person.mutation(api.draft.pick, { creatureId: luis.creatures[1] });
  await tala.person.mutation(api.draft.pick, { creatureId: tala.creatures[1] });
  await untouched();

  // The match itself, started and a few moves in.
  await tala.person.mutation(api.matches.start, {});
  await untouched();
  await play(tala, luis, 4);
  expect((await t.run((ctx) => ctx.db.query("matches").collect()))[0].result).toBeUndefined();
  await untouched();

  // Once it is over it counts, once.
  await play(tala, luis);
  const totals = [(await record(tala)).total, (await record(luis)).total];
  expect(totals).toContainEqual({ wins: 1, losses: 0 });
  expect(totals).toContainEqual({ wins: 0, losses: 1 });
  expect((await record(mira)).total).toEqual(NOTHING);
});

test("every contest counts once, and only the newest few are listed, newest first", async () => {
  const t = emptyGame();
  const { tala, luis, mira } = await threePlayers(t);
  const more = RECENT_CONTESTS_SENT + 3;

  // Tala and Luis take turns leaving a draft against each other, a minute apart: Luis leaves first.
  const drafts: Id<"drafts">[] = [];
  for (let count = 0; count < more; count += 1) {
    vi.setSystemTime(NOON + count * MINUTE);
    drafts.push(await drafting(tala, luis));
    await (count % 2 === 0 ? luis : tala).person.mutation(api.draft.leave, {});
  }
  // Then Mira plays one real match against Tala, last of all.
  vi.setSystemTime(NOON + more * MINUTE);
  const last = await playedOut(mira, tala);
  const miraWon = (await savedMatch(t, last.matchId)).result!.winnerId === mira.id;

  const wins = Math.ceil(more / 2);
  const talas = await record(tala);
  expect(talas.total).toEqual({ wins: wins + (miraWon ? 0 : 1), losses: more - wins + (miraWon ? 1 : 0) });
  expect(talas.against).toEqual([row(luis, wins, more - wins), row(mira, miraWon ? 0 : 1, miraWon ? 1 : 0)]);
  // The list is the newest few, newest first: the match against Mira, then the drafts from the last backwards.
  expect(talas.recent).toHaveLength(RECENT_CONTESTS_SENT);
  expect(talas.recent.map((each) => each.draftId)).toEqual([last.draftId, ...[...drafts].reverse()].slice(0, RECENT_CONTESTS_SENT));
  const times = talas.recent.map((each) => each.endedAt);
  expect(times).toEqual([...times].sort((a, b) => b - a));
  expect(talas.recent.slice(0, 3).map((each) => [each.opponent.displayName, each.result])).toEqual([
    ["mira", miraWon ? "loss" : "win"],
    ["luis", "win"],
    ["luis", "loss"],
  ]);

  // Luis's rows are the mirror of Tala's, and every contest is in exactly one of his two rows.
  expect(await record(luis)).toMatchObject({ total: { wins: more - wins, losses: wins }, against: [row(mira, 0, 0), row(tala, more - wins, wins)] });
  // Across the whole game every win is somebody's loss.
  const totals = await Promise.all([tala, luis, mira].map(async (player) => (await record(player)).total));
  expect(totals.reduce((sum, total) => sum + total.wins, 0)).toBe(more + 1);
  expect(totals.reduce((sum, total) => sum + total.losses, 0)).toBe(more + 1);
});

test("nobody signed out, and nobody without a player, is told anything", async () => {
  const t = emptyGame();
  const { tala, luis } = await threePlayers(t);
  await playedOut(tala, luis);

  expect(await t.query(api.record.mine, {})).toBeNull();
  expect(await t.query(api.record.ofPlayer, { playerId: tala.id })).toBeNull();
  const noPlayerYet = await signUp(t, "ana");
  expect(await noPlayerYet.query(api.record.mine, {})).toBeNull();
  expect(await noPlayerYet.query(api.record.ofPlayer, { playerId: tala.id })).toBeNull();
});

test("only how a contest ended is sent: never the battle, the seed, the events or a creature", async () => {
  const t = emptyGame();
  const { tala, luis, mira } = await threePlayers(t);
  const { matchId } = await playedOut(tala, luis, { size: 3, wager: 20 });
  await drafting(mira, luis, { size: 2 });
  await mira.person.mutation(api.draft.pick, { creatureId: mira.creatures[0] });
  await luis.person.mutation(api.draft.leave, {});

  // The saved match does hold all of it.
  const saved = await savedMatch(t, matchId);
  expect(saved.seed).toBe(SEED);
  expect(saved.events.length).toBeGreaterThan(0);
  expect(saved.battle.fighters).toHaveLength(6);

  const allowed = ["draftId", "matchId", "opponent", "result", "how", "forfeitedBy", "size", "wager", "endedAt"].sort();
  for (const viewer of [tala, luis, mira]) {
    for (const owner of [tala, luis, mira]) {
      const sent = await recordSeenBy(viewer, owner);
      expect(Object.keys(sent).sort()).toEqual(["against", "player", "recent", "total", "yours"]);
      for (const contest of sent.recent) expect(Object.keys(contest).sort()).toEqual(allowed);

      const text = JSON.stringify(sent);
      for (const word of ["battle", "seed", "events", "randomDraws", "fighters", "turnOrder", "health", "skill", "genes", "picks", "creature", "energy"]) {
        expect(text).not.toContain(word);
      }
      expect(text).not.toContain(String(SEED));
      for (const creatureId of [...tala.creatures, ...luis.creatures, ...mira.creatures]) expect(text).not.toContain(creatureId);
    }
  }
});

test("looking at a record writes nothing: no energy, no XP, no EX, no row of any kind (2.6, 2.7)", async () => {
  const t = emptyGame();
  const { tala, luis, mira } = await threePlayers(t);
  await playedOut(tala, luis, { wager: 20 });
  await drafting(mira, luis);
  await luis.person.mutation(api.draft.leave, {});
  // A match that is going while the records are read.
  await started(tala, mira, { size: 2 });

  const before = await everythingSaved(t);
  for (let count = 0; count < 3; count += 1) {
    for (const viewer of [tala, luis, mira]) {
      await viewer.person.query(api.record.mine, {});
      for (const owner of [tala, luis, mira]) await viewer.person.query(api.record.ofPlayer, { playerId: owner.id });
    }
    await t.query(api.record.mine, {});
  }
  expect(await everythingSaved(t)).toBe(before);
});

test("the helpers the tournament card reuses read one draft's contest, and a player's contests newest first", async () => {
  const t = emptyGame();
  const { tala, luis, mira } = await threePlayers(t);

  const played = await playedOut(tala, luis, { size: 1, wager: 20 });
  vi.setSystemTime(NOON + 10 * MINUTE);
  const left = await drafting(mira, tala, { size: 2 });
  await mira.person.mutation(api.draft.leave, {});
  vi.setSystemTime(NOON + 20 * MINUTE);
  const going = await started(luis, mira, { size: 1 });

  const winnerId = (await savedMatch(t, played.matchId)).result!.winnerId!;
  const loserId = winnerId === tala.id ? luis.id : tala.id;
  const playedContest = { draftId: played.draftId, matchId: played.matchId, playerAId: tala.id, playerBId: luis.id, how: "played", winnerId, loserId, forfeitedBy: [], size: 1, wager: 20 };
  const leftContest = {
    draftId: left,
    matchId: null,
    playerAId: mira.id,
    playerBId: tala.id,
    how: "draftForfeited",
    winnerId: tala.id,
    loserId: mira.id,
    forfeitedBy: [{ playerId: mira.id, reason: "left" }],
    size: 2,
    wager: 0,
  };

  // One draft's contest: finished in the match, finished in the draft, and not finished at all.
  expect(await t.run((ctx) => finishedContestOfDraft(ctx, played.draftId))).toMatchObject(playedContest);
  expect(await t.run((ctx) => finishedContestOfDraft(ctx, left))).toMatchObject(leftContest);
  expect(await t.run((ctx) => finishedContestOfDraft(ctx, going.draftId))).toBeNull();

  // A player's contests, newest first. The match that is still going is in nobody's.
  expect(await t.run((ctx) => finishedContestsOf(ctx, tala.id))).toMatchObject([leftContest, playedContest]);
  expect(await t.run((ctx) => finishedContestsOf(ctx, luis.id))).toMatchObject([playedContest]);
  expect(await t.run((ctx) => finishedContestsOf(ctx, mira.id))).toMatchObject([leftContest]);

  // A contest is nothing more than these fields, whatever else the saved rows hold.
  const fields = ["draftId", "endedAt", "forfeitedBy", "how", "loserId", "matchId", "playerAId", "playerBId", "size", "wager", "winnerId"];
  for (const contest of await t.run((ctx) => finishedContestsOf(ctx, tala.id))) expect(Object.keys(contest).sort()).toEqual(fields);

  // A draft or a match that is still going is not a contest, and a complete draft is counted through its match.
  const rows = await t.run(async (ctx) => ({ drafts: await ctx.db.query("drafts").collect(), matches: await ctx.db.query("matches").collect() }));
  const goingMatch = rows.matches.find((match) => match._id === going.matchId)!;
  expect(contestOfMatch(goingMatch, { size: 1, wager: 0 })).toBeNull();
  expect(rows.drafts.map((draft) => [draft.state, contestOfDraft(draft) !== null])).toEqual([["complete", false], ["forfeited", true], ["complete", false]]);
});

// ---------------------------------------------------------------------------------------------------------------
// What the app tells a player who was not watching (`fights.endedWithoutYou`)
// ---------------------------------------------------------------------------------------------------------------

const told = (who: Contender) => who.person.query(api.fights.endedWithoutYou, {});

test("a match the turn timer ended is told to both players, with how it ended and the wager, and nothing about a creature", async () => {
  const { t, tala, luis, mira } = await threePlayers(emptyGame());
  const { matchId } = await started(tala, luis, { wager: 10 });
  expect(await told(tala)).toEqual([]);
  // Nobody plays, so the server's own timer skips turns until somebody has forfeited.
  await t.finishAllScheduledFunctions(vi.runAllTimers);
  const { loserId } = (await savedMatch(t, matchId)).result!;
  for (const [who, other] of [[tala, luis], [luis, tala]]) {
    const [contest] = (await record(who)).recent;
    expect(contest).toMatchObject({ result: who.id === loserId ? "loss" : "win", wager: 10, forfeitedBy: [{ playerId: loserId, reason: "timedOut" }] });
    expect(contest.opponent).toEqual({ playerId: other.id, displayName: other.name });
    expect(await told(who)).toEqual([{ about: "match", id: matchId, tournament: false, contest }]);
  }
  expect(await told(mira)).toEqual([]);
});

test("a match a player gave up, and a draft they left, are told to the other player and not to them", async () => {
  const { tala, luis } = await threePlayers(emptyGame());
  const { matchId } = await started(tala, luis);
  await luis.person.mutation(api.matches.forfeit, {});
  expect(await told(tala)).toMatchObject([{ id: matchId, contest: { result: "win" } }]);
  expect(await told(luis)).toEqual([]);

  // The newer contest takes the older one's place.
  const draftId = await drafting(tala, luis);
  expect(await told(tala)).toEqual([]);
  await tala.person.mutation(api.draft.leave, {});
  expect(await told(luis)).toMatchObject([{ id: draftId, contest: { result: "win", how: "draftForfeited" } }]);
  expect(await told(tala)).toEqual([]);
});

test("a tournament match says so, and one the other player conceded is told too", async () => {
  const { t, tala, luis, mira } = await threePlayers(emptyGame());
  const { draftId, matchId } = await started(tala, luis);
  await luis.person.mutation(api.matches.forfeit, {});
  const { challengeId } = (await t.run((ctx) => ctx.db.get(draftId)))!;
  await t.run((ctx) =>
    ctx.db.insert("tournaments", {
      openedById: tala.id,
      size: 1,
      entrantIds: [tala.id, luis.id, mira.id],
      state: "running",
      fixtures: [
        { stage: "group", playerOneId: tala.id, playerTwoId: luis.id, challengeId, startedAt: NOON },
        { stage: "group", playerOneId: mira.id, playerTwoId: tala.id, conceded: { byId: mira.id, at: NOON } },
      ],
      coinFlips: [],
      cancelVotes: [],
      openedAt: NOON,
      startedAt: NOON,
    }),
  );
  expect(await told(tala)).toMatchObject([
    { id: matchId, tournament: true, contest: { result: "win", opponent: { displayName: "luis" } } },
    { id: `conceded-${mira.id}-${NOON}`, tournament: true, contest: { result: "win", how: "conceded", opponent: { displayName: "mira" } } },
  ]);
  expect(await told(mira)).toEqual([]);
});
