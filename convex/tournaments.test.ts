// @vitest-environment edge-runtime
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { BODY_PARTS, type Creature } from "../packages/contracts/src/index.ts";
import { PLAIN_ATTACK_ID } from "../packages/game-rules/src/battle/battle.ts";
import { orderFor } from "../packages/game-rules/src/pvp/draft.ts";
import { standingsOf, type GroupResult } from "../packages/game-rules/src/pvp/tournament.ts";
import { seededRandom } from "../packages/game-rules/src/random.ts";
import { api } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { CHALLENGE_SETTINGS } from "./challengeSettings";
import { DRAFT_SETTINGS } from "./draftSettings";
import type { MatchView } from "./matches";
import type { RecordView } from "./record";
import { emptyGame, newPlayerWithNothing as newPlayer } from "./test.setup";
import { asIfStillWaiting } from "./test.waitingMatch";
import type { FixtureView, PastTournament, TournamentView } from "./tournaments";
import { TOURNAMENT_SETTINGS } from "./tournamentSettings";
import { tournamentSchema } from "./tournamentShape";
import { findTask } from "./lifeSkills";

/** What the one task everybody ticks pays. */
const ONE_TASK = findTask("running-1km")!.energy;

// These tests use the made-up classes, so a change to one of Jason's real ones never breaks them.
vi.mock("./classes", async () => ({ CLASSES: (await import("./test.classes")).TEST_CLASSES }));
vi.mock("./encounterTables", async () => ({ ENCOUNTER_TABLES: (await import("./test.encounterTables")).TEST_ENCOUNTER_TABLES }));

const SECOND = 1000;
const MINUTE = 60 * SECOND;
const NOON = Date.parse("2026-12-27T12:00:00+08:00");
/** The seed every match here is started with: a number that would stand out in anything sent to a browser. */
const SEED = 20261227;

const SIGN_IN = "Please sign in again.";
const NO_SUCH_TOURNAMENT = "There is no such tournament.";
const OVER = "This tournament is over.";
const CANCELLED = "This tournament was cancelled.";
const NO_SUCH_MATCH = "This tournament has no such match.";
const MATCH_OVER = "This match is already over.";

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
/** Five genes the game cannot read: no class has these skills. */
const UNKNOWN_GENES = Object.fromEntries(
  BODY_PARTS.map((part) => [part, { skillId: "taken-out-of-the-game", ex: false, exPoints: 0 }]),
) as Genes;

const give = (t: Game, ownerId: Id<"players">, creatureGenes: Genes, createdAt: number) =>
  t.run((ctx) => ctx.db.insert("creatures", { ownerId, genes: creatureGenes, origin: "captured", parentIds: [], breedCount: 0, createdAt }));
const release = (t: Game, creatureId: Id<"creatures">) => t.run((ctx) => ctx.db.patch(creatureId, { releasedAt: Date.now() }));

/**
 * A new player with creatures of one made-up class, three unless you say otherwise, who has ticked one real
 * task (its energy written down as earned) and then been given 50 energy. `creatures` are theirs, oldest first.
 */
async function contender(t: Game, name: string, colour: Colour, count = 3) {
  const person = await newPlayer(t, name);
  await person.mutation(api.tasks.tick, { taskId: "running-1km" });
  const id = (await t.run((ctx) => ctx.db.query("players").collect())).find((player) => player.displayName === name)!._id;
  await t.run((ctx) => ctx.db.patch(id, { energy: 50 }));
  const creatures: Id<"creatures">[] = [];
  for (let index = 0; index < count; index += 1) creatures.push(await give(t, id, genes(colour), index + 1));
  return { name, person, id, creatures };
}
type Contender = Awaited<ReturnType<typeof contender>>;

/** Tala (red creatures), Luis (blue), Mira (green) and Noel (red), each with three creatures and 50 energy. */
async function fourPlayers(t: Game) {
  const tala = await contender(t, "tala", "red");
  const luis = await contender(t, "luis", "blue");
  const mira = await contender(t, "mira", "green");
  const noel = await contender(t, "noel", "red");
  return { tala, luis, mira, noel };
}

const current = async (who: Contender) => (await who.person.query(api.tournaments.current, {})) as TournamentView;
const past = async (who: Contender) => (await who.person.query(api.tournaments.past, {})) as PastTournament[];
const record = async (who: Contender) => (await who.person.query(api.record.mine, {})) as RecordView;
const allTournaments = (t: Game) => t.run((ctx) => ctx.db.query("tournaments").collect());
const allChallenges = (t: Game) => t.run((ctx) => ctx.db.query("challenges").collect());
const allDrafts = (t: Game) => t.run((ctx) => ctx.db.query("drafts").collect());
const allMatches = (t: Game) => t.run((ctx) => ctx.db.query("matches").collect());
const shownAs = (who: Contender) => ({ playerId: who.id, displayName: who.name });

/** The server's dice for a coin flip: a run of different numbers, the same every time. */
const rollDice = (seed = 65) => vi.spyOn(Math, "random").mockImplementation(seededRandom(seed));

/** The first player opens a tournament, the others join in the order given, and the first player starts it. */
async function running(entrants: Contender[], size = 1) {
  const [opener, ...others] = entrants;
  const { tournamentId } = await opener.person.mutation(api.tournaments.open, { size });
  for (const other of others) await other.person.mutation(api.tournaments.join, { tournamentId });
  await opener.person.mutation(api.tournaments.start, { tournamentId });
  return tournamentId;
}

const isBetween = (fixture: FixtureView, one: Contender, two: Contender) =>
  [one.id, two.id].every((id) => fixture.players.some((player) => player.playerId === id));

/** The match between two players: the one that is not over yet, or the last one when all of theirs are. */
async function fixtureBetween(one: Contender, two: Contender, viewer = one): Promise<FixtureView> {
  const theirs = (await current(viewer)).fixtures.filter((fixture) => isBetween(fixture, one, two));
  return theirs.find((fixture) => fixture.result === null) ?? theirs.at(-1)!;
}

/**
 * `other` says they are ready for their tournament match with `starter`, and then `starter` does, which starts
 * it. Nobody has opened the draft.
 */
async function startMatch(starter: Contender, other: Contender) {
  const { tournamentId } = await current(starter);
  const { fixture } = await fixtureBetween(starter, other);
  await other.person.mutation(api.tournaments.startMatch, { tournamentId, fixture });
  const started = await starter.person.mutation(api.tournaments.startMatch, { tournamentId, fixture });
  return { ...started, challengeId: started.challengeId! };
}
/** One player says they are ready for their match with another. */
async function sayReady(player: Contender, opponent: Contender) {
  const { tournamentId } = await current(player);
  const { fixture } = await fixtureBetween(player, opponent);
  return player.person.mutation(api.tournaments.startMatch, { tournamentId, fixture });
}

/** The same, with the draft begun. The coin makes the player who started the match player A. */
async function drafting(starter: Contender, other: Contender) {
  const { fixture } = await startMatch(starter, other);
  vi.spyOn(Math, "random").mockReturnValue(0.1);
  const { draftId } = await starter.person.mutation(api.draft.check, {});
  return { fixture, draftId };
}

/** The same, with every pick made, oldest creature first. The last pick has begun the match. */
async function drafted(starter: Contender, other: Contender) {
  const ids = await drafting(starter, other);
  const { size } = await current(starter);
  const bySide = { A: starter, B: other };
  const order = orderFor(size, DRAFT_SETTINGS);
  const picked = { A: 0, B: 0 };
  vi.spyOn(Math, "random").mockReturnValue(SEED / 2 ** 32);
  for (const side of order === "together" ? (["A", "B"] as const) : order) {
    await bySide[side].person.mutation(api.draft.pick, { creatureId: bySide[side].creatures[picked[side]] });
    picked[side] += 1;
  }
  return ids;
}

/** The same, with the match started. */
async function started(starter: Contender, other: Contender) {
  const ids = await drafted(starter, other);
  vi.spyOn(Math, "random").mockReturnValue(SEED / 2 ** 32);
  const { matchId } = await starter.person.mutation(api.matches.start, {});
  return { ...ids, matchId };
}

/** Whoever's turn it is attacks, until the match is over. */
async function play(a: Contender, b: Contender) {
  for (let count = 0; count < 600; count += 1) {
    const forA = (await a.person.query(api.matches.view, {})) as Started;
    if (forA.status === "over") return;
    const mover = forA.turn!.yours ? a : b;
    const moves = (mover === a ? forA : ((await b.person.query(api.matches.view, {})) as Started)).turn!.moves!;
    const chosen = moves.find((move) => move.skillId.endsWith("-arms-1")) ?? moves.find((move) => move.skillId === PLAIN_ATTACK_ID)!;
    await mover.person.mutation(api.matches.move, { skillId: chosen.skillId, targetId: chosen.targets![0] });
  }
  throw new Error("The match did not end.");
}

/** A whole tournament match, drafted and played to the end for real. Says who won. */
async function playedOut(starter: Contender, other: Contender) {
  const ids = await started(starter, other);
  await play(starter, other);
  const result = ((await starter.person.query(api.matches.view, { matchId: ids.matchId })) as Started).result!;
  const winner = result.winnerId === starter.id ? starter : other;
  return { ...ids, winner, loser: winner === starter ? other : starter };
}

/** A tournament match that `loser` gives up as soon as it has started (1.2). */
async function forfeitedInMatch(winner: Contender, loser: Contender) {
  const ids = await started(winner, loser);
  await loser.person.mutation(api.matches.forfeit, {});
  return ids;
}

/** A tournament match that `loser` leaves during the draft (2.5). */
async function forfeitedInDraft(winner: Contender, loser: Contender) {
  const ids = await drafting(winner, loser);
  await loser.person.mutation(api.draft.leave, {});
  return ids;
}

/** Every player's energy, and what each has written down as earned and spent, by name. */
async function energyBook(t: Game) {
  const everyone = await t.run((ctx) => ctx.db.query("players").collect());
  const records = await t.run((ctx) => ctx.db.query("playerDays").collect());
  return Object.fromEntries(
    everyone.map((player) => {
      const own = records.filter((each) => each.playerId === player._id);
      const sum = (field: "energyEarned" | "energySpent") => own.reduce((total, each) => total + each[field], 0);
      return [player.displayName, { energy: player.energy, earned: sum("energyEarned"), spent: sum("energySpent") }];
    }),
  );
}

/**
 * What the saved rows themselves say about the tournament's group matches that are over, read straight from
 * the database: who won, and how many of each player's creatures the saved battle shows as defeated.
 * It only fits matches that were played to the end.
 */
async function savedGroupResults(t: Game, tournamentId: Id<"tournaments">): Promise<GroupResult<Id<"players">>[]> {
  return t.run(async (ctx) => {
    const tournament = (await ctx.db.get(tournamentId))!;
    const results: GroupResult<Id<"players">>[] = [];
    for (const fixture of tournament.fixtures) {
      const challengeId = fixture.challengeId;
      if (fixture.stage !== "group" || !challengeId) continue;
      const draft = (await ctx.db.query("drafts").collect()).find((each) => each.challengeId === challengeId);
      const match = draft && (await ctx.db.query("matches").collect()).find((each) => each.draftId === draft._id);
      if (!match?.result) continue;
      const lostBy = (playerId: Id<"players">) =>
        (match.battle.fighters as { side: string; defeated: boolean }[]).filter(
          (fighter) => fighter.side === (match.playerAId === playerId ? "A" : "B") && fighter.defeated,
        ).length;
      results.push({
        players: [fixture.playerOneId, fixture.playerTwoId],
        winnerId: match.result.winnerId,
        lost: [lostBy(fixture.playerOneId), lostBy(fixture.playerTwoId)],
      });
    }
    return results;
  });
}

const places = (view: Pick<TournamentView, "standings">) => view.standings.map((row) => [row.position, row.displayName, row.tieBreak]);
const allowed = { allowed: true, reason: null };
const refused = (reason: string) => ({ allowed: false, reason });

test("a whole tournament of four: six group matches and a final, drafted and played for real, to a champion who is kept for good", async () => {
  const t = emptyGame();
  const { tala, luis, mira, noel } = await fourPlayers(t);
  const everyone = [tala, luis, mira, noel];

  // Nobody is told anything before there is a tournament, and anybody may open one.
  expect(await tala.person.query(api.tournaments.current, {})).toBeNull();
  expect(await past(tala)).toEqual([]);
  expect(await tala.person.query(api.tournaments.opening, {})).toEqual({ open: allowed, sizes: [1, 2, 3], fewestEntrants: 2, mostEntrants: 4 });

  // Luis opens it by hand and names the size. He is its first entrant.
  const opened = await luis.person.mutation(api.tournaments.open, { size: 1 });
  expect(opened).toEqual({ tournamentId: expect.any(String), state: "open" });
  const { tournamentId } = opened;
  expect(await current(mira)).toMatchObject({
    tournamentId,
    state: "open",
    size: 1,
    openedBy: shownAs(luis),
    entrants: [shownAs(luis)],
    fewestEntrants: 2,
    mostEntrants: 4,
    you: { entered: false, join: allowed, leave: refused("You are not in this tournament."), start: refused("Only luis, who opened this tournament, can start it.") },
    fixtures: [],
    standings: [],
    champion: null,
    needsCheck: false,
    startedAt: null,
  });
  expectAt((await current(mira)).openedAt, NOON);

  // The others join, and the player who opened it starts it.
  for (const other of [tala, mira, noel]) expect(await other.person.mutation(api.tournaments.join, { tournamentId })).toEqual({ tournamentId, state: "open" });
  vi.setSystemTime(NOON + MINUTE);
  expect(await luis.person.mutation(api.tournaments.start, { tournamentId })).toEqual({ tournamentId, state: "running" });

  // The server set the matches: everyone plays everyone once. Nothing has been played.
  const begun = await current(tala);
  expectAt(begun.startedAt, NOON + MINUTE);
  expect(begun.entrants.map((entrant) => entrant.displayName)).toEqual(["luis", "tala", "mira", "noel"]);
  expect(begun.fixtures.map((fixture) => [fixture.fixture, fixture.stage, fixture.status, ...fixture.players.map((player) => player.displayName)])).toEqual([
    [0, "group", "notStarted", "luis", "tala"],
    [1, "group", "notStarted", "mira", "noel"],
    [2, "group", "notStarted", "luis", "mira"],
    [3, "group", "notStarted", "tala", "noel"],
    [4, "group", "notStarted", "luis", "noel"],
    [5, "group", "notStarted", "tala", "mira"],
  ]);
  expect(begun.fixtures[0]).toEqual({
    fixture: 0,
    stage: "group",
    players: [
      { ...shownAs(luis), creaturesLost: null },
      { ...shownAs(tala), creaturesLost: null },
    ],
    status: "notStarted",
    yours: true,
    ready: null,
    startedAt: null,
    draftId: null,
    matchId: null,
    result: null,
    start: allowed,
    concede: allowed,
  });
  // A match of two other players can be seen by everyone, and started or conceded only by its own two.
  expect(begun.fixtures[1]).toMatchObject({
    yours: false,
    start: refused("Only the two players of a match can start it."),
    concede: refused("You can only concede your own match."),
  });
  expect(places(begun)).toEqual([
    [1, "luis", "stillTied"],
    [1, "tala", "stillTied"],
    [1, "mira", "stillTied"],
    [1, "noel", "stillTied"],
  ]);
  expect(begun).toMatchObject({ groupStageComplete: false, needsCheck: false, coinFlips: [], champion: null });

  // The first match, step by step: it is an ordinary accepted challenge, draft and match.
  const { fixture, challengeId } = await startMatch(tala, luis);
  expect(fixture).toBe(0);
  expect(await allChallenges(t)).toMatchObject([{ _id: challengeId, challengerId: tala.id, challengedId: luis.id, size: 1, wager: 0, state: "accepted" }]);
  expect((await current(mira)).fixtures[0]).toMatchObject({ status: "drafting", draftId: null, matchId: null, result: null, start: refused("Only the two players of a match can start it.") });
  expect((await current(luis)).fixtures[0]).toMatchObject({
    status: "drafting",
    start: refused("This match has already started."),
    concede: refused("This match has already started, so it cannot be conceded. You can forfeit it in the draft or in the match."),
  });
  expectAt((await current(luis)).fixtures[0].startedAt, NOON + MINUTE);
  // The two players are told about it by the ordinary draft, which either of them opens.
  expect(await luis.person.query(api.draft.mine, {})).toMatchObject({ state: "notBegun", opponent: shownAs(tala), size: 1, wager: 0 });
  vi.setSystemTime(NOON + 5 * MINUTE);
  vi.spyOn(Math, "random").mockReturnValue(0.1);
  const { draftId } = await luis.person.mutation(api.draft.check, {});
  expect((await current(mira)).fixtures[0]).toMatchObject({ status: "drafting", draftId, matchId: null });
  vi.spyOn(Math, "random").mockReturnValue(SEED / 2 ** 32);
  await tala.person.mutation(api.draft.pick, { creatureId: tala.creatures[0] });
  await luis.person.mutation(api.draft.pick, { creatureId: luis.creatures[0] });
  // The last pick has begun the match. Asking to start it only says which match it is.
  const { matchId } = await luis.person.mutation(api.matches.start, {});
  expect((await current(mira)).fixtures[0]).toMatchObject({ status: "playing", draftId, matchId, result: null });
  await play(tala, luis);

  const first = (await current(mira)).fixtures[0];
  const firstWinner = first.result!.winnerId === tala.id ? tala : luis;
  const firstLoser = firstWinner === tala ? luis : tala;
  expect(first).toMatchObject({
    status: "finished",
    draftId,
    matchId,
    result: { how: "played", winnerId: firstWinner.id, loserId: firstLoser.id, forfeitedBy: [] },
    start: refused("Only the two players of a match can start it."),
  });
  expectAt(first.result!.endedAt, NOON + 5 * MINUTE);
  // In a 1v1 the winner lost no creature and the loser lost their one.
  expect(first.players.find((player) => player.playerId === firstWinner.id)!.creaturesLost).toBe(0);
  expect(first.players.find((player) => player.playerId === firstLoser.id)!.creaturesLost).toBe(1);
  expect((await current(firstLoser)).fixtures[0]).toMatchObject({ start: refused(MATCH_OVER), concede: refused(MATCH_OVER) });
  // The accepted challenge is gone, as after any match, so both are free for their next one.
  expect(await allChallenges(t)).toEqual([]);

  // The other five group matches, each started by one of its two players.
  await playedOut(mira, luis);
  await playedOut(luis, noel);
  await playedOut(tala, mira);
  await playedOut(noel, tala);
  expect(await current(tala)).toMatchObject({ groupStageComplete: false, needsCheck: false });
  await playedOut(mira, noel);

  // The group stage is over. The tournament is due to move on, and any player's screen says so.
  const due = await current(noel);
  expect(due.fixtures).toHaveLength(6);
  expect(due.fixtures.every((each) => each.status === "finished" && each.result!.how === "played")).toBe(true);
  expect(due).toMatchObject({ state: "running", groupStageComplete: true, needsCheck: true, champion: null });

  // `check` saves it: a coin flip for any tie nothing else settles, and then the final between the top two.
  rollDice();
  expect(await noel.person.mutation(api.tournaments.check, {})).toEqual({ tournamentId, state: "running" });
  const afterGroup = await current(noel);
  expect(afterGroup).toMatchObject({ state: "running", groupStageComplete: true, needsCheck: false, champion: null });

  // The standings are what the saved matches say, by the tournament rules, and every player is told the same.
  const [row] = await allTournaments(t);
  const flips = new Map(row.coinFlips.map((flip) => [flip.playerId, flip.number]));
  const expected = standingsOf(row.entrantIds, await savedGroupResults(t, tournamentId), flips, TOURNAMENT_SETTINGS);
  expect(expected.map((each) => each.played)).toEqual([3, 3, 3, 3]);
  expect(expected.reduce((points, each) => points + each.points, 0)).toBe(6);
  expect(expected.map((each) => each.position)).toEqual([1, 2, 3, 4]);
  const nameOf = new Map(everyone.map((each) => [each.id, each.name]));
  expect(afterGroup.standings).toEqual(expected.map((each) => ({ ...each, displayName: nameOf.get(each.playerId) })));
  expect((await current(tala)).standings).toEqual(afterGroup.standings);
  expect(afterGroup.coinFlips.map((flip) => flip.playerId).sort()).toEqual([...flips.keys()].sort());

  // The final was added by the server, between the top two, and only they can start it.
  expect(afterGroup.fixtures).toHaveLength(7);
  const [topId, secondId] = expected.map((each) => each.playerId);
  expect(afterGroup.fixtures[6]).toMatchObject({ fixture: 6, stage: "final", status: "notStarted", players: [{ playerId: topId }, { playerId: secondId }] });
  const [top, second, third, fourth] = expected.map((each) => everyone.find((player) => player.id === each.playerId)!);
  await expect(third.person.mutation(api.tournaments.startMatch, { tournamentId, fixture: 6 })).rejects.toThrow("Only the two players of a match can start it.");

  // Checking again changes nothing: nothing more is due until the final is over.
  const savedAfterGroup = await allTournaments(t);
  await third.person.mutation(api.tournaments.check, {});
  expect(await allTournaments(t)).toEqual(savedAfterGroup);

  // The final is one more ordinary match.
  vi.setSystemTime(NOON + 30 * MINUTE);
  const final = await playedOut(second, top);
  expect(final.fixture).toBe(6);
  const won = await current(fourth);
  expect(won).toMatchObject({ state: "running", needsCheck: true, champion: null });
  // While it runs, a call reads what is due, so that any open page can ask for it.
  expect(await fourth.person.query(api.tournaments.forCalls, {})).toMatchObject({ state: "running", needsCheck: true });
  expect(won.fixtures[6]).toMatchObject({ status: "finished", result: { how: "played", winnerId: final.winner.id, loserId: final.loser.id } });

  // `check` saves the champion and the final standings, and the tournament is finished.
  expect(await fourth.person.mutation(api.tournaments.check, {})).toEqual({ tournamentId, state: "finished" });
  const finished = await current(tala);
  expect(finished).toMatchObject({ tournamentId, state: "finished", champion: shownAs(final.winner), needsCheck: false, cancelledAt: null });
  expectAt(finished.finishedAt, NOON + 30 * MINUTE);
  // The champion is first and the other finalist second, whatever the group stage said. The rest are as it left them.
  expect(finished.standings.map((each) => [each.position, each.displayName])).toEqual([
    [1, final.winner.name],
    [2, final.loser.name],
    [3, third.name],
    [4, fourth.name],
  ]);
  expect(finished.standings.slice(2)).toEqual(afterGroup.standings.slice(2));
  expect(finished.you).toMatchObject({ join: refused(OVER), leave: refused(OVER), start: refused(OVER), voteToCancel: refused(OVER) });
  expect(finished.fixtures.every((each) => each.start.reason === OVER && each.concede.reason === OVER)).toBe(true);

  // The calls on every page say the same of it, and never open a match for that: one holds a whole battle, and a call is
  // asked again at every step that anybody walks, for as long as this is the last tournament.
  const call = await tala.person.query(api.tournaments.forCalls, {});
  const { state, champion, you, finishedAt } = finished;
  expect(call).toMatchObject({ tournamentId, state, champion, you, finishedAt, needsCheck: false });
  expect(call!.fixtures).toEqual(finished.fixtures.map(({ fixture, stage, status, yours, ready }) => ({ fixture, stage, status, yours, ready })));
  const matches = await allMatches(t);
  await t.run(async (ctx) => void (await Promise.all(matches.map(({ _id }) => ctx.db.delete(_id)))));
  expect(await tala.person.query(api.tournaments.forCalls, {})).toEqual(call);
  await t.run(async (ctx) => void (await Promise.all(matches.map(({ _id, _creationTime, ...match }) => ctx.db.insert("matches", match)))));

  // What was saved is the record of the tournament: the champion and the final standings, in the agreed shape.
  const [kept] = await allTournaments(t);
  expect(kept).toMatchObject({ state: "finished", championId: final.winner.id, entrantIds: [luis.id, tala.id, mira.id, noel.id] });
  expect(kept.finalStandings!.map((each) => each.playerId)).toEqual([final.winner.id, final.loser.id, third.id, fourth.id]);
  expect(kept.fixtures).toHaveLength(7);
  // A match's result is not copied onto the tournament: the fixture holds only who plays and which challenge it was.
  expect(Object.keys(kept.fixtures[0]).sort()).toEqual(["challengeId", "playerOneId", "playerTwoId", "stage", "startedAt"]);
  expect(() => tournamentSchema.parse(kept)).not.toThrow();

  // It is in the list of past tournaments, for every player, with its final standings.
  expect(await past(mira)).toEqual([
    {
      tournamentId,
      state: "finished",
      size: 1,
      entrants: [shownAs(luis), shownAs(tala), shownAs(mira), shownAs(noel)],
      champion: shownAs(final.winner),
      standings: finished.standings,
      openedAt: finished.openedAt,
      startedAt: finished.startedAt,
      endedAt: finished.finishedAt,
    },
  ]);

  // Nothing is due any more, and nothing about a finished tournament can be changed.
  expect(await tala.person.mutation(api.tournaments.check, {})).toBeNull();
  await expect(tala.person.mutation(api.tournaments.join, { tournamentId })).rejects.toThrow(OVER);
  await expect(tala.person.mutation(api.tournaments.voteToCancel, { tournamentId })).rejects.toThrow(OVER);
  await expect(top.person.mutation(api.tournaments.startMatch, { tournamentId, fixture: 6 })).rejects.toThrow(OVER);
  await expect(top.person.mutation(api.tournaments.concede, { tournamentId, fixture: 6 })).rejects.toThrow(OVER);
  expect(await allTournaments(t)).toEqual([kept]);

  // Every tournament match is on the ordinary win and loss record: three group matches each, and the final.
  for (const player of everyone) {
    const { total } = await record(player);
    expect(total.wins + total.losses).toBe(player === top || player === second ? 4 : 3);
  }
  expect((await record(final.winner)).recent[0]).toMatchObject({ opponent: shownAs(final.loser), result: "win", how: "played", size: 1, wager: 0 });

  // A new tournament can be opened now, and the screen shows it instead.
  const next = await noel.person.mutation(api.tournaments.open, { size: 2 });
  expect(await current(tala)).toMatchObject({ tournamentId: next.tournamentId, state: "open", size: 2, entrants: [shownAs(noel)] });
  expect(await past(tala)).toHaveLength(1);
});

test("a tournament of three: the final appears by itself when the last group match is conceded, and a new tournament can be opened once the final is won", async () => {
  const t = emptyGame();
  const { tala, luis, mira, noel } = await fourPlayers(t);
  const tournamentId = await running([tala, luis, mira], 2);
  expect((await current(noel)).fixtures.map((fixture) => fixture.players.map((player) => player.displayName))).toEqual([
    ["tala", "luis"],
    ["tala", "mira"],
    ["luis", "mira"],
  ]);
  // Noel is not in it. He sees it all the same, and can do nothing to it.
  expect((await current(noel)).you).toMatchObject({ entered: false, join: refused("This tournament has already started, so nobody else can join it.") });

  // Luis gives up his match with Tala as it starts, and Mira leaves her draft with Tala.
  await forfeitedInMatch(tala, luis);
  await forfeitedInDraft(tala, mira);
  const two = await current(noel);
  expect(two.fixtures[0]).toMatchObject({
    status: "finished",
    result: { how: "matchForfeited", winnerId: tala.id, loserId: luis.id, forfeitedBy: [{ playerId: luis.id, reason: "gaveUp" }] },
    players: [{ displayName: "tala", creaturesLost: 0 }, { displayName: "luis", creaturesLost: 2 }],
  });
  expect(two.fixtures[1]).toMatchObject({
    status: "finished",
    matchId: null,
    result: { how: "draftForfeited", winnerId: tala.id, loserId: mira.id, forfeitedBy: [{ playerId: mira.id, reason: "left" }] },
    players: [{ displayName: "tala", creaturesLost: 0 }, { displayName: "mira", creaturesLost: 2 }],
  });
  expect(two).toMatchObject({ groupStageComplete: false, needsCheck: false });

  // Mira concedes the last group match without playing it. That change saves what is due at once: the final.
  vi.setSystemTime(NOON + 10 * MINUTE);
  expect(await mira.person.mutation(api.tournaments.concede, { tournamentId, fixture: 2 })).toEqual({ tournamentId, state: "running" });
  const afterGroup = await current(noel);
  expect(afterGroup).toMatchObject({ groupStageComplete: true, needsCheck: false, coinFlips: [] });
  expect(afterGroup.fixtures[2]).toMatchObject({
    status: "conceded",
    draftId: null,
    matchId: null,
    startedAt: null,
    result: { how: "conceded", winnerId: luis.id, loserId: mira.id, forfeitedBy: [{ playerId: mira.id, reason: "conceded" }] },
    players: [{ displayName: "luis", creaturesLost: 0 }, { displayName: "mira", creaturesLost: 2 }],
  });
  expectAt(afterGroup.fixtures[2].result!.endedAt, NOON + 10 * MINUTE);
  // A forfeit counts as losing every creature: two each time, in a 2v2.
  expect(afterGroup.standings.map((row) => [row.position, row.displayName, row.points, row.wins, row.losses, row.knockedOut, row.lost, row.knockoutDifference, row.tieBreak])).toEqual([
    [1, "tala", 2, 2, 0, 4, 0, 4, null],
    [2, "luis", 1, 1, 1, 2, 2, 0, null],
    [3, "mira", 0, 0, 2, 0, 4, -4, null],
  ]);
  expect(afterGroup.fixtures).toHaveLength(4);
  expect(afterGroup.fixtures[3]).toMatchObject({ stage: "final", status: "notStarted", players: [{ displayName: "tala" }, { displayName: "luis" }] });

  // Luis, second in the group, wins the final: Tala gives it up.
  await forfeitedInMatch(luis, tala);
  expect(await current(mira)).toMatchObject({ state: "running", needsCheck: true, champion: null });

  // Nobody calls `check`. Mira opens a new tournament: the one whose final is won is finished first.
  vi.setSystemTime(NOON + 20 * MINUTE);
  const next = await mira.person.mutation(api.tournaments.open, { size: 1 });
  expect(next.tournamentId).not.toBe(tournamentId);
  expect(await current(tala)).toMatchObject({ tournamentId: next.tournamentId, state: "open", openedBy: shownAs(mira) });

  const [finished] = await past(noel);
  expect(finished).toMatchObject({ tournamentId, state: "finished", size: 2, champion: shownAs(luis) });
  expectAt(finished.endedAt, NOON + 20 * MINUTE);
  // The final decides first and second. It adds nothing to the points or to the knockout difference.
  expect(finished.standings.map((row) => [row.position, row.displayName, row.points, row.knockoutDifference])).toEqual([
    [1, "luis", 1, 0],
    [2, "tala", 2, 4],
    [3, "mira", 0, -4],
  ]);
  const rows = await allTournaments(t);
  expect(rows.map((row) => row.state)).toEqual(["finished", "open"]);
  for (const row of rows) expect(() => tournamentSchema.parse(row)).not.toThrow();

  // The conceded match was never a draft or a match. It counts as a forfeit, so it is on the ordinary record too.
  expect(await allDrafts(t)).toHaveLength(3);
  expect((await record(tala)).total).toEqual({ wins: 2, losses: 1 });
  expect((await record(luis)).total).toEqual({ wins: 2, losses: 1 });
  expect((await record(mira)).total).toEqual({ wins: 0, losses: 2 });
  expect((await record(mira)).against.find((row) => row.displayName === "luis")).toMatchObject({ wins: 0, losses: 1 });
  expect((await record(mira)).recent.find((contest) => contest.how === "conceded")).toMatchObject({
    draftId: null,
    matchId: null,
    opponent: shownAs(luis),
    result: "loss",
    forfeitedBy: [{ playerId: mira.id, reason: "conceded" }],
    wager: 0,
  });
});

test("a tournament of two is only the final, here a 3v3 played to the end, and the creatures lost are read from the saved battle", async () => {
  const t = emptyGame();
  const { tala, luis, mira } = await fourPlayers(t);
  const tournamentId = await running([tala, luis], 3);

  // No group stage: the final is there at once, and nobody is ranked before it.
  const begun = await current(mira);
  expect(begun.fixtures).toHaveLength(1);
  expect(begun.fixtures[0]).toMatchObject({ fixture: 0, stage: "final", status: "notStarted", players: [{ displayName: "tala" }, { displayName: "luis" }] });
  expect(begun).toMatchObject({ groupStageComplete: true, needsCheck: false, coinFlips: [] });
  expect(places(begun)).toEqual([
    [1, "tala", null],
    [1, "luis", null],
  ]);

  const { winner, loser, matchId } = await playedOut(luis, tala);
  const [match] = await allMatches(t);
  const defeated = (side: string) => (match.battle.fighters as { side: string; defeated: boolean }[]).filter((fighter) => fighter.side === side && fighter.defeated).length;
  const sideOf = (who: Contender) => (match.playerAId === who.id ? "A" : "B");
  const over = await current(mira);
  expect(over.fixtures[0]).toMatchObject({ status: "finished", matchId, result: { how: "played", winnerId: winner.id, loserId: loser.id } });
  const lostBy = (who: Contender) => over.fixtures[0].players.find((player) => player.playerId === who.id)!.creaturesLost;
  expect(lostBy(loser)).toBe(3);
  expect(lostBy(winner)).toBe(defeated(sideOf(winner)));
  expect(lostBy(winner)).toBeLessThan(3);
  expect(defeated(sideOf(loser))).toBe(3);

  expect(over).toMatchObject({ state: "running", needsCheck: true });
  // Anyone signed in may run the check, also a player who is not in the tournament.
  expect(await mira.person.mutation(api.tournaments.check, {})).toEqual({ tournamentId, state: "finished" });
  const finished = await current(mira);
  expect(finished).toMatchObject({ state: "finished", champion: shownAs(winner), coinFlips: [] });
  expect(finished.standings.map((row) => [row.position, row.displayName, row.points, row.played, row.tieBreak])).toEqual([
    [1, winner.name, 0, 0, null],
    [2, loser.name, 0, 0, null],
  ]);
  const [kept] = await allTournaments(t);
  expect(() => tournamentSchema.parse(kept)).not.toThrow();
});

test("opening, joining, leaving and starting, with every refusal in plain words, and only one tournament at a time (3.2)", async () => {
  const t = emptyGame();
  const { tala, luis, mira, noel } = await fourPlayers(t);
  const ines = await contender(t, "ines", "green");
  const pia = await contender(t, "pia", "blue", 2);

  // Nobody signed in can ask or change anything.
  expect(await t.query(api.tournaments.current, {})).toBeNull();
  expect(await t.query(api.tournaments.past, {})).toBeNull();
  expect(await t.query(api.tournaments.opening, {})).toBeNull();
  await expect(t.mutation(api.tournaments.open, { size: 1 })).rejects.toThrow(SIGN_IN);
  await expect(t.mutation(api.tournaments.check, {})).rejects.toThrow(SIGN_IN);
  for (const change of [api.tournaments.join, api.tournaments.leave, api.tournaments.start, api.tournaments.voteToCancel, api.tournaments.takeBackVote]) {
    await expect(t.mutation(change, { tournamentId: "any" })).rejects.toThrow(SIGN_IN);
  }
  await expect(t.mutation(api.tournaments.startMatch, { tournamentId: "any", fixture: 0 })).rejects.toThrow(SIGN_IN);
  await expect(t.mutation(api.tournaments.concede, { tournamentId: "any", fixture: 0 })).rejects.toThrow(SIGN_IN);

  // A size the game does not have, and a size the player does not own enough creatures for.
  for (const size of [0, 4, 1.5, -1]) await expect(tala.person.mutation(api.tournaments.open, { size })).rejects.toThrow("A match is 1v1, 2v2 or 3v3.");
  await expect(pia.person.mutation(api.tournaments.open, { size: 3 })).rejects.toThrow("A 3v3 tournament needs 3 creatures that can fight and you have 2.");
  expect(await pia.person.query(api.tournaments.opening, {})).toMatchObject({ open: allowed, sizes: [1, 2] });
  // Only creatures that can fight count: not one that was released, nor one the game cannot read.
  await release(t, ines.creatures[0]);
  await give(t, ines.id, UNKNOWN_GENES, 9);
  await expect(ines.person.mutation(api.tournaments.open, { size: 3 })).rejects.toThrow("A 3v3 tournament needs 3 creatures that can fight and you have 2.");
  const nobody = await contender(t, "nobody", "red", 0);
  expect(await nobody.person.query(api.tournaments.opening, {})).toMatchObject({
    open: refused("A 1v1 tournament needs 1 creature that can fight and you have 0."),
    sizes: [],
  });
  expect(await allTournaments(t)).toEqual([]);
  await expect(tala.person.mutation(api.tournaments.check, {})).resolves.toBeNull();

  // Tala opens a 3v3 tournament. While it is open nobody can open another.
  const { tournamentId } = await tala.person.mutation(api.tournaments.open, { size: 3 });
  const ALREADY_OPEN = "A tournament is already open. Join that one, or wait until it is over.";
  await expect(luis.person.mutation(api.tournaments.open, { size: 1 })).rejects.toThrow(ALREADY_OPEN);
  await expect(tala.person.mutation(api.tournaments.open, { size: 1 })).rejects.toThrow(ALREADY_OPEN);
  expect(await luis.person.query(api.tournaments.opening, {})).toMatchObject({ open: refused(ALREADY_OPEN), sizes: [] });

  // A tournament that does not exist, or an id that is not a tournament's.
  for (const badId of ["nonsense", tala.id, ""]) {
    await expect(luis.person.mutation(api.tournaments.join, { tournamentId: badId })).rejects.toThrow(NO_SUCH_TOURNAMENT);
    await expect(luis.person.mutation(api.tournaments.leave, { tournamentId: badId })).rejects.toThrow(NO_SUCH_TOURNAMENT);
    await expect(luis.person.mutation(api.tournaments.start, { tournamentId: badId })).rejects.toThrow(NO_SUCH_TOURNAMENT);
    await expect(luis.person.mutation(api.tournaments.startMatch, { tournamentId: badId, fixture: 0 })).rejects.toThrow(NO_SUCH_TOURNAMENT);
    await expect(luis.person.mutation(api.tournaments.concede, { tournamentId: badId, fixture: 0 })).rejects.toThrow(NO_SUCH_TOURNAMENT);
    await expect(luis.person.mutation(api.tournaments.voteToCancel, { tournamentId: badId })).rejects.toThrow(NO_SUCH_TOURNAMENT);
    await expect(luis.person.mutation(api.tournaments.takeBackVote, { tournamentId: badId })).rejects.toThrow(NO_SUCH_TOURNAMENT);
  }

  // It cannot start with one player, only the player who opened it starts it, and it has no matches yet.
  const TOO_FEW = "A tournament needs at least 2 players. Wait for someone to join.";
  await expect(tala.person.mutation(api.tournaments.start, { tournamentId })).rejects.toThrow(TOO_FEW);
  expect((await current(tala)).you).toMatchObject({ entered: true, join: refused("You are already in this tournament."), start: refused(TOO_FEW) });
  await expect(tala.person.mutation(api.tournaments.startMatch, { tournamentId, fixture: 0 })).rejects.toThrow("This tournament has not started yet.");
  await expect(tala.person.mutation(api.tournaments.concede, { tournamentId, fixture: 0 })).rejects.toThrow("This tournament has not started yet.");

  // Joining: once each, with enough creatures that can fight.
  await expect(tala.person.mutation(api.tournaments.join, { tournamentId })).rejects.toThrow("You are already in this tournament.");
  await expect(pia.person.mutation(api.tournaments.join, { tournamentId })).rejects.toThrow("A 3v3 tournament needs 3 creatures that can fight and you have 2.");
  await expect(ines.person.mutation(api.tournaments.join, { tournamentId })).rejects.toThrow("A 3v3 tournament needs 3 creatures that can fight and you have 2.");
  expect((await current(pia)).you.join).toEqual(refused("A 3v3 tournament needs 3 creatures that can fight and you have 2."));
  await luis.person.mutation(api.tournaments.join, { tournamentId });
  await expect(luis.person.mutation(api.tournaments.join, { tournamentId })).rejects.toThrow("You are already in this tournament.");
  const ONLY_TALA = "Only tala, who opened this tournament, can start it.";
  await expect(luis.person.mutation(api.tournaments.start, { tournamentId })).rejects.toThrow(ONLY_TALA);
  await expect(mira.person.mutation(api.tournaments.start, { tournamentId })).rejects.toThrow(ONLY_TALA);
  expect((await current(luis)).you).toMatchObject({ entered: true, leave: allowed, start: refused(ONLY_TALA) });
  expect((await current(tala)).you).toMatchObject({ start: allowed, leave: refused("You opened this tournament, so you cannot leave it. You can cancel it instead.") });

  // Leaving: only someone who is in it, and not the player who opened it. Whoever left can join again, at the end.
  await expect(mira.person.mutation(api.tournaments.leave, { tournamentId })).rejects.toThrow("You are not in this tournament.");
  await expect(tala.person.mutation(api.tournaments.leave, { tournamentId })).rejects.toThrow("You opened this tournament, so you cannot leave it. You can cancel it instead.");
  await mira.person.mutation(api.tournaments.join, { tournamentId });
  expect(await luis.person.mutation(api.tournaments.leave, { tournamentId })).toEqual({ tournamentId, state: "open" });
  expect((await current(luis)).entrants).toEqual([shownAs(tala), shownAs(mira)]);
  await luis.person.mutation(api.tournaments.join, { tournamentId });
  await noel.person.mutation(api.tournaments.join, { tournamentId });
  expect((await current(luis)).entrants).toEqual([shownAs(tala), shownAs(mira), shownAs(luis), shownAs(noel)]);

  // Four is the most. A fifth player with enough creatures is told it is full.
  await give(t, ines.id, genes("green"), 10);
  await expect(ines.person.mutation(api.tournaments.join, { tournamentId })).rejects.toThrow("This tournament is full. It can have at most 4 players.");
  expect((await current(ines)).you.join).toEqual(refused("This tournament is full. It can have at most 4 players."));

  // Started. Nobody joins or leaves any more, it cannot be started twice, and no other can be opened.
  await tala.person.mutation(api.tournaments.start, { tournamentId });
  await expect(tala.person.mutation(api.tournaments.start, { tournamentId })).rejects.toThrow("This tournament has already started.");
  await expect(ines.person.mutation(api.tournaments.join, { tournamentId })).rejects.toThrow("This tournament has already started, so nobody else can join it.");
  const CANNOT_LEAVE = "This tournament has started, so you cannot leave it. You can concede your matches, or vote to cancel it.";
  await expect(luis.person.mutation(api.tournaments.leave, { tournamentId })).rejects.toThrow(CANNOT_LEAVE);
  expect((await current(luis)).you).toMatchObject({ leave: refused(CANNOT_LEAVE), start: refused("This tournament has already started.") });
  const ALREADY_RUNNING = "A tournament is already running. Only one runs at a time.";
  await expect(ines.person.mutation(api.tournaments.open, { size: 1 })).rejects.toThrow(ALREADY_RUNNING);
  expect(await ines.person.query(api.tournaments.opening, {})).toMatchObject({ open: refused(ALREADY_RUNNING), sizes: [] });
  expect(await allTournaments(t)).toHaveLength(1);

  // Its matches: one that is not there, and one of two other players.
  for (const fixture of [6, 99, -1, 1.5]) {
    await expect(tala.person.mutation(api.tournaments.startMatch, { tournamentId, fixture })).rejects.toThrow(NO_SUCH_MATCH);
    await expect(tala.person.mutation(api.tournaments.concede, { tournamentId, fixture })).rejects.toThrow(NO_SUCH_MATCH);
  }
  const theirs = (await fixtureBetween(mira, luis)).fixture;
  await expect(tala.person.mutation(api.tournaments.startMatch, { tournamentId, fixture: theirs })).rejects.toThrow("Only the two players of a match can start it.");
  await expect(tala.person.mutation(api.tournaments.concede, { tournamentId, fixture: theirs })).rejects.toThrow("You can only concede your own match.");
  await expect(ines.person.mutation(api.tournaments.startMatch, { tournamentId, fixture: theirs })).rejects.toThrow("Only the two players of a match can start it.");

  // A match that has been started cannot be started again or conceded; nor can one that is over.
  const { fixture } = await startMatch(tala, luis);
  for (const player of [tala, luis]) {
    await expect(player.person.mutation(api.tournaments.startMatch, { tournamentId, fixture })).rejects.toThrow("This match has already started.");
    await expect(player.person.mutation(api.tournaments.concede, { tournamentId, fixture })).rejects.toThrow(
      "This match has already started, so it cannot be conceded. You can forfeit it in the draft or in the match.",
    );
  }
  await luis.person.mutation(api.draft.leave, {});
  for (const player of [tala, luis]) {
    await expect(player.person.mutation(api.tournaments.startMatch, { tournamentId, fixture })).rejects.toThrow(MATCH_OVER);
    await expect(player.person.mutation(api.tournaments.concede, { tournamentId, fixture })).rejects.toThrow(MATCH_OVER);
  }

  // Voting to cancel: only its players, once each, and only a vote that was given is taken back.
  await expect(ines.person.mutation(api.tournaments.voteToCancel, { tournamentId })).rejects.toThrow("Only a player in this tournament can vote to cancel it.");
  await expect(ines.person.mutation(api.tournaments.takeBackVote, { tournamentId })).rejects.toThrow("Only a player in this tournament can vote to cancel it.");
  await expect(noel.person.mutation(api.tournaments.takeBackVote, { tournamentId })).rejects.toThrow("You have not voted to cancel this tournament.");
  await noel.person.mutation(api.tournaments.voteToCancel, { tournamentId });
  await expect(noel.person.mutation(api.tournaments.voteToCancel, { tournamentId })).rejects.toThrow("You have already voted to cancel this tournament.");
  expect((await current(noel)).you).toMatchObject({ voteToCancel: refused("You have already voted to cancel this tournament."), takeBackVote: allowed });
  expect((await current(mira)).you).toMatchObject({ voteToCancel: allowed, takeBackVote: refused("You have not voted to cancel this tournament.") });
  expect((await current(ines)).you).toMatchObject({ voteToCancel: refused("Only a player in this tournament can vote to cancel it.") });

  // Cancelled: nothing about it can be changed any more, and each refusal says so.
  await mira.person.mutation(api.tournaments.voteToCancel, { tournamentId });
  expect(await luis.person.mutation(api.tournaments.voteToCancel, { tournamentId })).toEqual({ tournamentId, state: "cancelled", votes: 3, votesNeeded: 3 });
  await expect(ines.person.mutation(api.tournaments.join, { tournamentId })).rejects.toThrow(CANCELLED);
  await expect(luis.person.mutation(api.tournaments.leave, { tournamentId })).rejects.toThrow(CANCELLED);
  await expect(tala.person.mutation(api.tournaments.start, { tournamentId })).rejects.toThrow(CANCELLED);
  await expect(tala.person.mutation(api.tournaments.voteToCancel, { tournamentId })).rejects.toThrow(CANCELLED);
  await expect(noel.person.mutation(api.tournaments.takeBackVote, { tournamentId })).rejects.toThrow(CANCELLED);
  await expect(mira.person.mutation(api.tournaments.startMatch, { tournamentId, fixture: theirs })).rejects.toThrow(CANCELLED);
  await expect(mira.person.mutation(api.tournaments.concede, { tournamentId, fixture: theirs })).rejects.toThrow(CANCELLED);
  const cancelled = await current(mira);
  expect(cancelled.you).toMatchObject({ join: refused(CANCELLED), leave: refused(CANCELLED), start: refused(CANCELLED), voteToCancel: refused(CANCELLED), takeBackVote: refused(CANCELLED) });
  expect(cancelled.fixtures.every((each) => each.start.reason === CANCELLED && each.concede.reason === CANCELLED)).toBe(true);
});

test("a tournament is cancelled when more than half of its entrants agree, and a cancelled one has no champion (3.2)", async () => {
  const t = emptyGame();
  const { tala, luis, mira, noel } = await fourPlayers(t);

  // Four entrants: two is exactly half, which is not enough. Three is.
  const first = await running([tala, luis, mira, noel]);
  expect((await current(tala)).cancel).toEqual({ votes: [], votesNeeded: 3 });
  vi.setSystemTime(NOON + MINUTE);
  expect(await tala.person.mutation(api.tournaments.voteToCancel, { tournamentId: first })).toEqual({ tournamentId: first, state: "running", votes: 1, votesNeeded: 3 });
  expect(await luis.person.mutation(api.tournaments.voteToCancel, { tournamentId: first })).toMatchObject({ state: "running", votes: 2 });
  const voted = await current(mira);
  expect(voted.cancel.votes.map((vote) => vote.displayName)).toEqual(["tala", "luis"]);
  expectAt(voted.cancel.votes[0].at, NOON + MINUTE);
  // A vote can be taken back, and then it no longer counts.
  expect(await luis.person.mutation(api.tournaments.takeBackVote, { tournamentId: first })).toEqual({ tournamentId: first, state: "running", votes: 1, votesNeeded: 3 });
  expect(await mira.person.mutation(api.tournaments.voteToCancel, { tournamentId: first })).toMatchObject({ state: "running", votes: 2 });
  expect((await current(noel)).state).toBe("running");

  // A match is being played when the third vote comes.
  vi.setSystemTime(NOON + 10 * MINUTE);
  await started(tala, luis);
  expect(await noel.person.mutation(api.tournaments.voteToCancel, { tournamentId: first })).toEqual({ tournamentId: first, state: "cancelled", votes: 3, votesNeeded: 3 });
  const cancelled = await current(noel);
  expect(cancelled).toMatchObject({ tournamentId: first, state: "cancelled", champion: null, needsCheck: false, finishedAt: null });
  expectAt(cancelled.cancelledAt, NOON + 10 * MINUTE);
  const [kept] = await allTournaments(t);
  expect(kept.championId).toBeUndefined();
  expect(kept.finalStandings).toBeUndefined();
  expect(() => tournamentSchema.parse(kept)).not.toThrow();
  expect(await past(noel)).toMatchObject([{ tournamentId: first, state: "cancelled", champion: null, standings: [] }]);
  expect(await noel.person.mutation(api.tournaments.check, {})).toBeNull();

  // The match that was being played goes on as an ordinary match with no wager, and is on the ordinary record.
  await play(tala, luis);
  expect((await record(tala)).total.wins + (await record(tala)).total.losses).toBe(1);
  expect((await allTournaments(t))[0]).toEqual(kept);

  // Three entrants: one vote is not more than half. Two are. It was still open for joining.
  const { tournamentId: second } = await luis.person.mutation(api.tournaments.open, { size: 1 });
  await tala.person.mutation(api.tournaments.join, { tournamentId: second });
  await mira.person.mutation(api.tournaments.join, { tournamentId: second });
  expect(await mira.person.mutation(api.tournaments.voteToCancel, { tournamentId: second })).toMatchObject({ state: "open", votes: 1, votesNeeded: 2 });
  expect(await tala.person.mutation(api.tournaments.voteToCancel, { tournamentId: second })).toMatchObject({ state: "cancelled", votes: 2, votesNeeded: 2 });
  // It never started, so nothing was played in it: it is not in the list of past tournaments.
  expect(await current(tala)).toMatchObject({ tournamentId: second, state: "cancelled", startedAt: null, standings: [], fixtures: [] });
  expect((await past(tala)).map((each) => each.tournamentId)).toEqual([first]);

  // Two entrants: either one cancels it, here the one who did not open it.
  const third = await running([mira, noel]);
  expect((await current(noel)).cancel.votesNeeded).toBe(1);
  expect(await noel.person.mutation(api.tournaments.voteToCancel, { tournamentId: third })).toMatchObject({ state: "cancelled", votes: 1, votesNeeded: 1 });

  // Nobody has joined yet: the player who opened it cancels it alone.
  const { tournamentId: fourth } = await tala.person.mutation(api.tournaments.open, { size: 1 });
  expect(await tala.person.mutation(api.tournaments.voteToCancel, { tournamentId: fourth })).toMatchObject({ state: "cancelled", votes: 1, votesNeeded: 1 });

  // With fewer entrants fewer votes are needed: when a player leaves, the votes that are left are counted again.
  // Three are in it and only Tala has voted, which is not enough. Luis leaves: with two left, her one vote is.
  const { tournamentId: fifth } = await tala.person.mutation(api.tournaments.open, { size: 1 });
  await luis.person.mutation(api.tournaments.join, { tournamentId: fifth });
  await mira.person.mutation(api.tournaments.join, { tournamentId: fifth });
  expect(await tala.person.mutation(api.tournaments.voteToCancel, { tournamentId: fifth })).toMatchObject({ state: "open", votes: 1, votesNeeded: 2 });
  expect(await luis.person.mutation(api.tournaments.leave, { tournamentId: fifth })).toEqual({ tournamentId: fifth, state: "cancelled" });
  // A player who leaves takes their own vote with them.
  const { tournamentId: sixth } = await tala.person.mutation(api.tournaments.open, { size: 1 });
  for (const other of [luis, mira, noel]) await other.person.mutation(api.tournaments.join, { tournamentId: sixth });
  await luis.person.mutation(api.tournaments.voteToCancel, { tournamentId: sixth });
  await mira.person.mutation(api.tournaments.voteToCancel, { tournamentId: sixth });
  expect(await luis.person.mutation(api.tournaments.leave, { tournamentId: sixth })).toEqual({ tournamentId: sixth, state: "open" });
  expect((await current(tala)).cancel).toMatchObject({ votes: [{ displayName: "mira" }], votesNeeded: 2 });
  expect(await noel.person.mutation(api.tournaments.voteToCancel, { tournamentId: sixth })).toMatchObject({ state: "cancelled", votes: 2 });

  const rows = await allTournaments(t);
  expect(rows.map((row) => row.state)).toEqual(["cancelled", "cancelled", "cancelled", "cancelled", "cancelled", "cancelled"]);
  for (const row of rows) expect(() => tournamentSchema.parse(row)).not.toThrow();

  // After all that, a tournament can still be opened and played.
  await running([tala, luis]);
  expect((await current(mira)).state).toBe("running");
});

test("a player who cannot field a full team forfeits that match, whoever starts it (3.3)", async () => {
  const t = emptyGame();
  const { tala, luis, mira } = await fourPlayers(t);
  const tournamentId = await running([tala, luis, mira], 3);

  // Mira joined with three creatures and has since released one. Her matches can still be started.
  await release(t, mira.creatures[0]);
  expect((await fixtureBetween(tala, mira)).start).toEqual(allowed);
  const { fixture } = await drafting(tala, mira);
  const first = (await current(luis)).fixtures[fixture];
  expect(first).toMatchObject({
    status: "finished",
    matchId: null,
    result: { how: "draftForfeited", winnerId: tala.id, loserId: mira.id, forfeitedBy: [{ playerId: mira.id, reason: "cannotField" }] },
    players: [{ displayName: "tala", creaturesLost: 0 }, { displayName: "mira", creaturesLost: 3 }],
  });

  // It is the same when she starts the match herself.
  await drafting(mira, luis);
  expect((await fixtureBetween(luis, mira)).result).toMatchObject({ how: "draftForfeited", winnerId: luis.id, forfeitedBy: [{ playerId: mira.id, reason: "cannotField" }] });
  expect((await record(mira)).total).toEqual({ wins: 0, losses: 2 });

  // A creature released after it was drafted, in a draft that was left waiting: the match is forfeited as it starts.
  await drafted(tala, luis);
  await asIfStillWaiting(t);
  await release(t, luis.creatures[1]);
  await tala.person.mutation(api.matches.start, {});
  expect((await fixtureBetween(tala, luis)).result).toMatchObject({ how: "matchForfeited", winnerId: tala.id, forfeitedBy: [{ playerId: luis.id, reason: "cannotField" }] });
  expect((await fixtureBetween(tala, luis)).players).toMatchObject([{ displayName: "tala", creaturesLost: 0 }, { displayName: "luis", creaturesLost: 3 }]);

  const group = await current(tala);
  expect(group.standings.map((row) => [row.position, row.displayName, row.points, row.knockoutDifference])).toEqual([
    [1, "tala", 2, 6],
    [2, "luis", 1, 0],
    [3, "mira", 0, -6],
  ]);
  expect(group.needsCheck).toBe(true);
  await luis.person.mutation(api.tournaments.check, {});

  // The final, between Tala and Luis. Luis now has two creatures, so he forfeits it in the draft: Tala is champion.
  await drafting(luis, tala);
  expect(await mira.person.mutation(api.tournaments.check, {})).toEqual({ tournamentId, state: "finished" });
  expect(await current(mira)).toMatchObject({ state: "finished", champion: shownAs(tala) });
});

test("step 1 of the tie ladder through real results: two players level on points are set apart by the match between them (3.4)", async () => {
  const t = emptyGame();
  const { tala, luis, mira, noel } = await fourPlayers(t);
  await running([tala, luis, mira, noel]);

  // Tala and Luis win two each, and Luis beat Tala. Mira and Noel win one each, and Mira beat Noel.
  await forfeitedInMatch(luis, tala);
  await forfeitedInMatch(tala, mira);
  await forfeitedInDraft(tala, noel);
  await forfeitedInMatch(luis, mira);
  await forfeitedInDraft(noel, luis);
  await forfeitedInMatch(mira, noel);

  // Every knockout difference within a pair is the same, so only the match between the two can set them apart.
  const group = await current(tala);
  expect(group.standings.map((row) => [row.position, row.displayName, row.points, row.knockoutDifference, row.tieBreak, row.tiedWith])).toEqual([
    [1, "luis", 2, 1, "headToHead", [tala.id]],
    [2, "tala", 2, 1, "headToHead", [luis.id]],
    [3, "mira", 1, -1, "headToHead", [noel.id]],
    [4, "noel", 1, -1, "headToHead", [mira.id]],
  ]);
  // No coin was needed, so none is flipped, and the final is between the top two.
  await noel.person.mutation(api.tournaments.check, {});
  const afterGroup = await current(tala);
  expect(afterGroup.coinFlips).toEqual([]);
  expect((await allTournaments(t))[0].coinFlips).toEqual([]);
  expect(afterGroup.standings).toEqual(group.standings);
  expect(afterGroup.fixtures[6]).toMatchObject({ stage: "final", players: [{ displayName: "luis" }, { displayName: "tala" }] });
});

test("step 2 of the tie ladder through real results: three players level on points are set apart by knockout difference, read from a played 3v3 (3.4)", async () => {
  const t = emptyGame();
  const { tala, luis, mira } = await fourPlayers(t);
  await running([tala, luis, mira], 3);

  // Tala and Luis play their 3v3 to the end for real. The winner lost some creatures on the way.
  const { winner, loser, fixture } = await playedOut(tala, luis);
  const played = (await current(mira)).fixtures[fixture];
  const lostByWinner = played.players.find((player) => player.playerId === winner.id)!.creaturesLost!;
  expect(played.players.find((player) => player.playerId === loser.id)!.creaturesLost).toBe(3);
  // If this ever fails the made-up creatures have changed and the three would be level on everything.
  expect(lostByWinner).toBeGreaterThan(0);
  expect(lostByWinner).toBeLessThan(3);

  // A ring: the loser of that match beats Mira, and Mira beats its winner, both by a forfeit. One point each.
  await forfeitedInMatch(loser, mira);
  await forfeitedInDraft(mira, winner);

  // The loser of the played match knocked out some creatures in it, and that is what puts them top.
  const group = await current(mira);
  expect(group.standings.map((row) => [row.position, row.displayName, row.points, row.knockedOut, row.lost, row.knockoutDifference, row.tieBreak])).toEqual([
    [1, loser.name, 1, lostByWinner + 3, 3, lostByWinner, "knockoutDifference"],
    [2, "mira", 1, 3, 3, 0, "knockoutDifference"],
    [3, winner.name, 1, 3, lostByWinner + 3, -lostByWinner, "knockoutDifference"],
  ]);
  // Head to head would say otherwise for each pair of them. It does not apply to three.
  expect(group.standings.every((row) => row.tiedWith.length === 2)).toBe(true);

  await mira.person.mutation(api.tournaments.check, {});
  const afterGroup = await current(mira);
  expect(afterGroup.coinFlips).toEqual([]);
  expect(afterGroup.fixtures[3]).toMatchObject({ stage: "final", players: [{ displayName: loser.name }, { displayName: "mira" }] });
});

test("step 3 of the tie ladder: a coin flip by the server, saved, shown to everyone, and the same on every read (3.4)", async () => {
  const t = emptyGame();
  const { tala, luis, mira, noel } = await fourPlayers(t);
  const tournamentId = await running([tala, luis, mira]);

  // A ring of forfeits in a 1v1: one point each, and a knockout difference of nothing each.
  await forfeitedInMatch(tala, luis);
  await forfeitedInMatch(luis, mira);
  await forfeitedInDraft(mira, tala);

  // Nothing else can set them apart. Until the coin is flipped they share first place.
  const waiting = await current(noel);
  expect(waiting.standings.map((row) => [row.position, row.displayName, row.points, row.knockoutDifference, row.tieBreak, row.coinFlip])).toEqual([
    [1, "tala", 1, 0, "stillTied", null],
    [1, "luis", 1, 0, "stillTied", null],
    [1, "mira", 1, 0, "stillTied", null],
  ]);
  expect(waiting).toMatchObject({ groupStageComplete: true, needsCheck: true, coinFlips: [] });
  expect(waiting.fixtures).toHaveLength(3);
  // Looking does not flip it: a query saves nothing.
  expect((await allTournaments(t))[0].coinFlips).toEqual([]);

  // The server flips it once, with its own dice, and keeps the numbers.
  vi.setSystemTime(NOON + 15 * MINUTE);
  rollDice(7);
  await noel.person.mutation(api.tournaments.check, {});
  const saved = (await allTournaments(t))[0].coinFlips;
  expect(saved.map((flip) => flip.playerId)).toEqual([tala.id, luis.id, mira.id]);
  expect(new Set(saved.map((flip) => flip.number)).size).toBe(3);
  for (const flip of saved) expectAt(flip.at, NOON + 15 * MINUTE);

  // The higher number is placed first, and everyone is shown the numbers, also a player who is not in it.
  const flipped = await current(noel);
  const byNumber = [...saved].sort((a, b) => b.number - a.number);
  expect(flipped.standings.map((row) => [row.position, row.playerId, row.tieBreak, row.coinFlip])).toEqual(
    byNumber.map((flip, index) => [index + 1, flip.playerId, "coinFlip", flip.number]),
  );
  expect(flipped.coinFlips).toEqual(saved.map((flip) => ({ playerId: flip.playerId, displayName: [tala, luis, mira].find((each) => each.id === flip.playerId)!.name, number: flip.number, at: flip.at })));
  expect(flipped.needsCheck).toBe(false);
  // The final is between the two the coin put first.
  expect(flipped.fixtures[3]).toMatchObject({ stage: "final", players: [{ playerId: byNumber[0].playerId }, { playerId: byNumber[1].playerId }] });

  // Read again, by someone else, later, with the dice landing another way, and after another check: nothing changes.
  vi.setSystemTime(NOON + 40 * MINUTE);
  rollDice(99);
  expect((await current(tala)).standings).toEqual(flipped.standings);
  await tala.person.mutation(api.tournaments.check, {});
  await mira.person.mutation(api.tournaments.check, {});
  expect((await allTournaments(t))[0].coinFlips).toEqual(saved);
  const again = await current(luis);
  expect(again.standings).toEqual(flipped.standings);
  expect(again.coinFlips).toEqual(flipped.coinFlips);
  expect(again.fixtures).toHaveLength(4);

  // The flip stays in the final standings that are kept.
  const finalists = [tala, luis, mira].filter((each) => each.id !== byNumber[2].playerId);
  await finalists[0].person.mutation(api.tournaments.concede, { tournamentId, fixture: 3 });
  const finished = await current(noel);
  expect(finished).toMatchObject({ state: "finished", champion: shownAs(finalists[1]) });
  expect(finished.standings.map((row) => [row.position, row.playerId])).toEqual([
    [1, finalists[1].id],
    [2, finalists[0].id],
    [3, byNumber[2].playerId],
  ]);
  expect(finished.standings.every((row) => row.tieBreak === "coinFlip" && row.coinFlip !== null)).toBe(true);
  expect(finished.coinFlips).toEqual(flipped.coinFlips);
});

test("a match nobody won: in the group it gives no point and is not played again, and in the final it is played again", async () => {
  const t = emptyGame();
  const { tala, luis, mira } = await fourPlayers(t);
  const tournamentId = await running([tala, luis, mira]);

  // Tala and Luis are in their 1v1 draft and neither picks in time: both forfeit at the same moment.
  const { fixture } = await drafting(tala, luis);
  vi.setSystemTime(NOON + 61 * SECOND);
  await luis.person.mutation(api.draft.check, {});
  const nobody = (await current(mira)).fixtures[fixture];
  expect(nobody).toMatchObject({
    status: "finished",
    result: { how: "draftForfeited", winnerId: null, loserId: null, forfeitedBy: [{ playerId: tala.id, reason: "missedPick" }, { playerId: luis.id, reason: "missedPick" }] },
    players: [{ displayName: "tala", creaturesLost: 1 }, { displayName: "luis", creaturesLost: 1 }],
  });
  // Neither has a point. It counts as a match played and not won for both, and is not there to play again.
  expect((await current(mira)).standings.map((row) => [row.displayName, row.played, row.wins, row.losses, row.points, row.knockoutDifference])).toEqual([
    ["tala", 1, 0, 1, 0, 0],
    ["luis", 1, 0, 1, 0, 0],
    ["mira", 0, 0, 0, 0, 0],
  ]);
  await expect(tala.person.mutation(api.tournaments.startMatch, { tournamentId, fixture })).rejects.toThrow(MATCH_OVER);

  // Each of them then beats Mira. They are level on a point, and the match between them had no winner, so the
  // ladder goes on: the same knockout difference, and then the coin.
  await forfeitedInMatch(tala, mira);
  await forfeitedInMatch(luis, mira);
  expect((await current(mira)).fixtures).toHaveLength(3);
  expect(places(await current(mira))).toEqual([
    [1, "tala", "stillTied"],
    [1, "luis", "stillTied"],
    [3, "mira", null],
  ]);
  rollDice();
  await mira.person.mutation(api.tournaments.check, {});
  const afterGroup = await current(mira);
  expect(afterGroup.coinFlips.map((flip) => flip.displayName)).toEqual(["tala", "luis"]);
  expect(afterGroup.standings.slice(0, 2).every((row) => row.tieBreak === "coinFlip")).toBe(true);
  expect(afterGroup.fixtures[3]).toMatchObject({ stage: "final", status: "notStarted" });

  // The final: again neither picks in time. Nobody won it, so there is no champion yet.
  vi.setSystemTime(NOON + 10 * MINUTE);
  await drafting(luis, tala);
  vi.setSystemTime(NOON + 12 * MINUTE);
  await tala.person.mutation(api.draft.check, {});
  expect(await current(mira)).toMatchObject({ state: "running", needsCheck: true, champion: null });
  expect(await mira.person.mutation(api.tournaments.check, {})).toEqual({ tournamentId, state: "running" });

  // Another match of the final is added, and the one nobody won stays in the list.
  const replay = await current(mira);
  expect(replay.fixtures.map((each) => [each.stage, each.status])).toEqual([
    ["group", "finished"],
    ["group", "finished"],
    ["group", "finished"],
    ["final", "finished"],
    ["final", "notStarted"],
  ]);
  expect(replay.fixtures[3].result).toMatchObject({ winnerId: null, loserId: null });
  expect(replay).toMatchObject({ state: "running", needsCheck: false, champion: null });
  expect(replay.fixtures[4].players.map((player) => player.playerId)).toEqual(replay.fixtures[3].players.map((player) => player.playerId));

  // This time it is won, and its winner is the champion.
  await forfeitedInMatch(luis, tala);
  expect(await tala.person.mutation(api.tournaments.check, {})).toEqual({ tournamentId, state: "finished" });
  expect(await current(mira)).toMatchObject({ state: "finished", champion: shownAs(luis) });
  expect((await current(mira)).standings.map((row) => row.displayName)).toEqual(["luis", "tala", "mira"]);
  for (const row of await allTournaments(t)) expect(() => tournamentSchema.parse(row)).not.toThrow();
});

test("a tournament match has no wager: it holds no energy, moves no energy, uses up no wager cap, gives no EX and no capture, and counts on both records (3.3)", async () => {
  const t = emptyGame();
  const { tala, luis, mira } = await fourPlayers(t);
  const before = {
    energy: await energyBook(t),
    creatures: await t.run((ctx) => ctx.db.query("creatures").collect()),
    players: await t.run((ctx) => ctx.db.query("players").collect()),
  };
  const UNTOUCHED = { energy: 50, earned: ONE_TASK, spent: 0 };
  expect(before.energy).toEqual({ tala: UNTOUCHED, luis: UNTOUCHED, mira: UNTOUCHED, noel: UNTOUCHED });
  await running([tala, luis, mira], 2);

  // Started: an accepted challenge with a wager of nothing. Nothing is held from either player.
  await startMatch(tala, luis);
  expect(await allChallenges(t)).toMatchObject([{ state: "accepted", wager: 0, size: 2 }]);
  expect(await energyBook(t)).toEqual(before.energy);
  expect((await luis.person.query(api.challenges.waitingForDraft, {}))!.wager).toBe(0);

  // Drafted and played to the end. Still nothing has moved, for the winner or the loser.
  const { fixture } = await fixtureBetween(tala, luis);
  vi.spyOn(Math, "random").mockReturnValue(0.1);
  await tala.person.mutation(api.draft.check, {});
  for (const [who, index] of [[tala, 0], [luis, 0], [luis, 1], [tala, 1]] as const) await who.person.mutation(api.draft.pick, { creatureId: who.creatures[index] });
  expect(await allDrafts(t)).toMatchObject([{ wager: 0, size: 2, state: "complete" }]);
  vi.spyOn(Math, "random").mockReturnValue(SEED / 2 ** 32);
  await tala.person.mutation(api.matches.start, {});
  expect(await energyBook(t)).toEqual(before.energy);
  await play(tala, luis);
  const result = (await current(mira)).fixtures[fixture].result!;
  expect(result.how).toBe("played");
  expect(await energyBook(t)).toEqual(before.energy);

  // A match given up as it starts, and one left during the draft, move nothing either.
  vi.setSystemTime(NOON + 10 * MINUTE);
  await forfeitedInMatch(tala, mira);
  await forfeitedInDraft(mira, luis);
  expect(await energyBook(t)).toEqual(before.energy);
  expect((await allDrafts(t)).every((draft) => draft.wager === 0)).toBe(true);

  // Neither wager cap was used: each player may still wager a whole day's cap, and the most on one match.
  for (const player of [tala, luis, mira]) {
    expect((await player.person.query(api.challenges.mine, {}))!.wagerLimits).toEqual({
      perMatchCap: CHALLENGE_SETTINGS.perMatchCap,
      perDayCap: CHALLENGE_SETTINGS.perDayCap,
      wageredToday: 0,
      leftToday: CHALLENGE_SETTINGS.perDayCap,
    });
  }
  expect((await tala.person.query(api.challenges.challengeable, {}))!.players.find((row) => row.displayName === "luis")).toMatchObject({
    canChallenge: true,
    // All of the 50 energy they each have, because the most for one match is more than that.
    highestWager: Math.min(50, CHALLENGE_SETTINGS.perMatchCap!),
  });

  // No EX and no capture: no creature changed, nobody gained one, no player changed, and there was no wild fight.
  expect(await t.run((ctx) => ctx.db.query("creatures").collect())).toEqual(before.creatures);
  // The one thing a match writes on a player is what they have discovered from the moves used in it (#197).
  const withoutDiscoveries = (rows: typeof before.players) => rows.map(({ discovered: _discovered, ...rest }) => rest);
  expect(withoutDiscoveries(await t.run((ctx) => ctx.db.query("players").collect()))).toEqual(withoutDiscoveries(before.players));
  expect(await t.run((ctx) => ctx.db.query("encounters").collect())).toEqual([]);
  expect(await t.run((ctx) => ctx.db.query("battles").collect())).toEqual([]);
  expect(await t.run((ctx) => ctx.db.query("eggs").collect())).toEqual([]);

  // Each of the three matches is on both players' ordinary win and loss record, like any other match.
  const winner = result.winnerId === tala.id ? tala : luis;
  const talaWonIt = winner === tala ? 1 : 0;
  expect((await record(tala)).total).toEqual({ wins: 1 + talaWonIt, losses: 1 - talaWonIt });
  expect((await record(luis)).total).toEqual({ wins: 1 - talaWonIt, losses: 1 + talaWonIt });
  expect((await record(mira)).total).toEqual({ wins: 1, losses: 1 });
  const talas = await record(tala);
  expect(talas.recent.map((contest) => [contest.opponent.displayName, contest.result, contest.how, contest.size, contest.wager])).toEqual([
    ["mira", "win", "matchForfeited", 2, 0],
    ["luis", talaWonIt ? "win" : "loss", "played", 2, 0],
  ]);
  expect(talas.against.find((row) => row.displayName === "mira")).toMatchObject({ wins: 1, losses: 0 });
});

test("ordinary challenges stay possible while a tournament runs, and a player who is busy cannot start a tournament match, nor the other way round", async () => {
  const t = emptyGame();
  const { tala, luis, mira, noel } = await fourPlayers(t);
  const ines = await contender(t, "ines", "green");
  const tournamentId = await running([tala, luis, mira, noel]);
  const before = await allTournaments(t);

  // Mira and Noel agree an ordinary challenge with a wager, as on any other day.
  const { challengeId } = await mira.person.mutation(api.challenges.send, { playerId: noel.id, size: 1, wager: 10 });
  // While the offer is open, both of them are in a challenge.
  expect((await fixtureBetween(tala, mira)).start).toEqual(refused("mira is in another challenge right now."));
  expect((await fixtureBetween(mira, tala)).start).toEqual(refused("You already have a challenge open. A player can have one at a time."));
  await expect(sayReady(tala, mira)).rejects.toThrow("mira is in another challenge right now.");
  await expect(sayReady(noel, luis)).rejects.toThrow("You already have a challenge open. A player can have one at a time.");
  await noel.person.mutation(api.challenges.accept, { challengeId, wager: 10 });
  expect((await energyBook(t)).mira).toEqual({ energy: 40, earned: ONE_TASK, spent: 10 });

  // Now they have a match to play. Neither can start a tournament match, and nobody can start one with them.
  expect((await fixtureBetween(tala, mira)).start).toEqual(refused("mira is in a match right now."));
  expect((await fixtureBetween(mira, tala)).start).toEqual(refused("You already have a match to play."));
  await expect(sayReady(tala, mira)).rejects.toThrow("mira is in a match right now.");
  await expect(sayReady(noel, luis)).rejects.toThrow("You already have a match to play.");
  // Their own tournament match with each other cannot be started on top of it either.
  await expect(sayReady(mira, noel)).rejects.toThrow("You already have a match to play.");
  // A refusal saves nothing.
  expect(await allTournaments(t)).toEqual(before);
  // They can still concede: that needs nobody to be free.
  expect((await fixtureBetween(mira, tala)).concede).toEqual(allowed);

  // Tala and Luis are free, and start theirs. From then on they count as in a match for everyone.
  await startMatch(tala, luis);
  await expect(ines.person.mutation(api.challenges.send, { playerId: tala.id, size: 1, wager: 0 })).rejects.toThrow("tala is in a match right now.");
  await expect(luis.person.mutation(api.challenges.send, { playerId: ines.id, size: 1, wager: 0 })).rejects.toThrow("You already have a match to play.");
  expect((await ines.person.query(api.challenges.challengeable, {}))!.players.map((row) => [row.displayName, row.canChallenge])).toEqual([
    ["luis", false],
    ["mira", false],
    ["noel", false],
    ["tala", false],
  ]);

  // The ordinary match is not one of the tournament's: when it ends the standings do not move.
  await mira.person.mutation(api.draft.leave, {});
  expect((await energyBook(t)).noel).toEqual({ energy: 60, earned: ONE_TASK + 20, spent: 10 });
  const standing = await current(ines);
  expect(standing.standings.every((row) => row.played === 0 && row.points === 0)).toBe(true);
  expect(standing.fixtures.filter((each) => each.status !== "notStarted").map((each) => each.players.map((player) => player.displayName))).toEqual([["tala", "luis"]]);
  // Mira and Noel are free again, and their tournament match can be started now.
  expect((await fixtureBetween(mira, noel)).start).toEqual(allowed);

  // A player in a wild fight cannot start a tournament match, and nobody can start one with them.
  await t.run(async (ctx) => {
    const player = (await ctx.db.get(mira.id))!;
    await ctx.db.insert("encounters", { playerId: mira.id, kind: "wild", encounterRef: "stand-in", position: player.position, teamIds: ["any"], seed: 1, startedAt: NOON });
  });
  expect((await fixtureBetween(mira, noel)).start).toEqual(refused("You are in a fight. Finish it first."));
  expect((await fixtureBetween(noel, mira)).start).toEqual(refused("mira is in a fight right now."));
  await expect(sayReady(mira, noel)).rejects.toThrow("You are in a fight. Finish it first.");
  await expect(sayReady(noel, mira)).rejects.toThrow("mira is in a fight right now.");

  // An offer nobody answered lapses after a minute, and then it no longer stands in the way.
  await luis.person.mutation(api.draft.leave, {});
  await tala.person.mutation(api.challenges.send, { playerId: ines.id, size: 1, wager: 0 });
  await expect(sayReady(tala, noel)).rejects.toThrow("You already have a challenge open. A player can have one at a time.");
  vi.setSystemTime(NOON + 61 * SECOND);
  expect((await fixtureBetween(tala, noel)).start).toEqual(allowed);
  await startMatch(noel, tala);
  expect((await current(ines)).tournamentId).toBe(tournamentId);
});

test("nothing sent to a browser about a tournament contains a battle, a seed or an event", async () => {
  const t = emptyGame();
  const { tala, luis, mira, noel } = await fourPlayers(t);
  const tournamentId = await running([tala, luis, mira], 2);
  const sent: unknown[] = [];

  // One match is played to the end and another is in the middle of being played.
  await playedOut(tala, luis);
  await started(tala, mira);
  for (let count = 0; count < 4; count += 1) {
    const forTala = (await tala.person.query(api.matches.view, {})) as Started;
    const mover = forTala.turn!.yours ? tala : mira;
    const moves = (mover === tala ? forTala : ((await mira.person.query(api.matches.view, {})) as Started)).turn!.moves!;
    const chosen = moves.find((move) => move.skillId === PLAIN_ATTACK_ID)!;
    await mover.person.mutation(api.matches.move, { skillId: chosen.skillId, targetId: chosen.targets![0] });
  }
  const matches = await allMatches(t);
  expect(matches.map((match) => match.seed)).toEqual([SEED, SEED]);
  expect(matches.every((match) => match.events.length > 0 && match.battle !== undefined)).toBe(true);

  // Everything every kind of player is told, and everything the changes answer with.
  for (const viewer of [tala, luis, mira, noel]) {
    sent.push(await current(viewer), await past(viewer), await viewer.person.query(api.tournaments.opening, {}));
  }
  sent.push(await noel.person.mutation(api.tournaments.check, {}));
  sent.push(await luis.person.mutation(api.tournaments.voteToCancel, { tournamentId }));
  sent.push(await luis.person.mutation(api.tournaments.takeBackVote, { tournamentId }));
  sent.push(await mira.person.mutation(api.tournaments.concede, { tournamentId, fixture: (await fixtureBetween(luis, mira)).fixture }));
  await mira.person.mutation(api.matches.forfeit, {});
  rollDice();
  sent.push(await noel.person.mutation(api.tournaments.check, {}));
  const final = await fixtureBetween(tala, luis);
  expect(final.stage).toBe("final");
  sent.push(await tala.person.mutation(api.tournaments.startMatch, { tournamentId, fixture: final.fixture }));
  sent.push(await luis.person.mutation(api.tournaments.startMatch, { tournamentId, fixture: final.fixture }));
  await luis.person.mutation(api.draft.leave, {});
  sent.push(await noel.person.mutation(api.tournaments.check, {}));
  for (const viewer of [tala, noel]) sent.push(await current(viewer), await past(viewer));
  expect(await current(noel)).toMatchObject({ state: "finished", champion: shownAs(tala) });

  const text = JSON.stringify(sent);
  for (const never of ['"battle"', '"events"', '"seed"', '"randomDraws"', '"fighters"', '"genes"', '"turnOrder"', String(SEED)]) expect(text).not.toContain(never);
  // No creature is named either: a creature's id is never part of what a tournament says.
  for (const creatureId of [...tala.creatures, ...luis.creatures, ...mira.creatures]) expect(text).not.toContain(creatureId);

  // The tournament's own saved row holds none of it either: a match's result has one home, and it is not here.
  const stored = JSON.stringify(await allTournaments(t));
  for (const never of ['"battle"', '"events"', '"seed"', '"winnerId"', '"result"', String(SEED)]) expect(stored).not.toContain(never);
});

test("the call on every page says nothing that the tournament page does not say to the same player, and nothing to somebody who is signed out", async () => {
  const t = emptyGame();
  const { luis, tala, mira, noel } = await fourPlayers(t);
  const sameForAll = async () => {
    for (const who of [luis, tala, mira, noel]) {
      const page = await current(who);
      const { fixtures, ...call } = (await who.person.query(api.tournaments.forCalls, {}))!;
      expect(page).toMatchObject(call);
      expect(fixtures).toEqual(page.fixtures.map(({ fixture, stage, status, yours, ready }) => ({ fixture, stage, status, yours, ready })));
    }
    expect(await t.query(api.tournaments.forCalls, {})).toBeNull();
  };
  expect(await luis.person.query(api.tournaments.forCalls, {})).toBeNull();
  const { tournamentId } = await luis.person.mutation(api.tournaments.open, { size: 1 });
  await sameForAll();
  for (const who of [tala, mira]) await who.person.mutation(api.tournaments.join, { tournamentId });
  await luis.person.mutation(api.tournaments.start, { tournamentId });
  const { fixture } = await fixtureBetween(luis, tala);
  await luis.person.mutation(api.tournaments.startMatch, { tournamentId, fixture });
  expect((await current(noel)).fixtures.some(({ ready }) => ready !== null)).toBe(true);
  await sameForAll();
});

test("a match starts only when both of its players say they are ready, close together (#331)", async () => {
  const t = emptyGame();
  const { tala, luis, mira } = await fourPlayers(t);
  await running([tala, luis, mira]);
  const theirs = async (viewer: Contender) => (await current(viewer)).fixtures.find((each) => each.players.every(({ playerId }) => playerId !== mira.id))!;
  const WINDOW = (await current(tala)).readySeconds * SECOND;
  expect(WINDOW).toBe(CHALLENGE_SETTINGS.offerSeconds * SECOND);

  // Tala is ready. Nothing starts: there is no challenge and no draft for Luis to miss a pick in.
  const now = Date.now();
  expect(await sayReady(tala, luis)).toMatchObject({ state: "running", challengeId: null });
  expect(await allChallenges(t)).toEqual([]);
  expect(await luis.person.query(api.draft.mine, {})).toBeNull();
  for (const viewer of [tala, luis, mira]) {
    const shown = await theirs(viewer);
    expect(shown).toMatchObject({ status: "notStarted", startedAt: null, ready: { ...shownAs(tala), yours: viewer === tala } });
    expectAt(shown.ready!.until, now + WINDOW);
  }
  // Saying it again only starts her time afresh. She cannot be both players.
  vi.setSystemTime(now + WINDOW / 2);
  expect(await sayReady(tala, luis)).toMatchObject({ challengeId: null });
  expect(await allChallenges(t)).toEqual([]);

  // Luis comes too late. Hers has lapsed, so now it is he who is waiting.
  vi.setSystemTime(now + WINDOW / 2 + WINDOW + SECOND);
  expect((await theirs(luis)).ready).toBeNull();
  expect(await sayReady(luis, tala)).toMatchObject({ challengeId: null });
  expect((await theirs(tala)).ready).toMatchObject(shownAs(luis));

  // Tala answers in time, and the match starts for both of them at once.
  const { challengeId } = await sayReady(tala, luis);
  expect(await allChallenges(t)).toMatchObject([{ _id: challengeId, state: "accepted", wager: 0 }]);
  expect(await theirs(mira)).toMatchObject({ status: "drafting", ready: null });
  expect(await luis.person.query(api.draft.mine, {})).toMatchObject({ state: "notBegun" });
  for (const row of await allTournaments(t)) expect(() => tournamentSchema.parse(row)).not.toThrow();
});

test("a player who is ready can still concede, and one who has gone into a fight is not dragged into a match (#331)", async () => {
  const t = emptyGame();
  const { tala, luis, mira } = await fourPlayers(t);
  const tournamentId = await running([tala, luis, mira]);
  // Luis says he is ready and then walks into a wild fight. Tala cannot start the match with him.
  await sayReady(luis, tala);
  await t.run(async (ctx) => {
    const player = (await ctx.db.get(luis.id))!;
    await ctx.db.insert("encounters", { playerId: luis.id, kind: "wild", encounterRef: "stand-in", position: player.position, teamIds: ["any"], seed: 1, startedAt: NOON });
  });
  await expect(sayReady(tala, luis)).rejects.toThrow("luis is in a fight right now.");
  expect(await allChallenges(t)).toEqual([]);

  // Mira is ready for hers, and then thinks better of it.
  await sayReady(mira, tala);
  const { fixture } = await fixtureBetween(mira, tala);
  await mira.person.mutation(api.tournaments.concede, { tournamentId, fixture });
  expect((await current(tala)).fixtures[fixture]).toMatchObject({ status: "conceded", ready: null });
  for (const row of await allTournaments(t)) expect(() => tournamentSchema.parse(row)).not.toThrow();
});
