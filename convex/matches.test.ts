// @vitest-environment edge-runtime
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { BODY_PARTS, type Creature } from "../packages/contracts/src/index.ts";
import {
  PLAIN_ATTACK_ID,
  playMove,
  startBattleWithEvents,
  STARTING_BATTLE_RULES,
  type Battle,
  type BattleCreature,
  type BattleEvent,
  type Move,
} from "../packages/game-rules/src/battle/battle.ts";
import { FIGHT_OPENING_MS } from "../packages/game-rules/src/battle/opening.ts";
import { skipTurn } from "../packages/game-rules/src/battle/skipped-turn.ts";
import { classAndStats, STARTING_CREATURE_STAT_SETTINGS, STARTING_PLAIN_STATS } from "../packages/game-rules/src/creature/class-and-stats.ts";
import { orderFor, type DraftSide } from "../packages/game-rules/src/pvp/draft.ts";
import { seededRandom } from "../packages/game-rules/src/random.ts";
import { api, internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { rulesForFight, UPCOMING_TURNS_SENT } from "./battles";
import { DRAFT_SETTINGS } from "./draftSettings";
import { MATCH_RULES, matchInPlay, type MatchView } from "./matches";
import { MATCH_SETTINGS } from "./matchSettings";
import { matchSchema } from "./matchShape";
import { TEST_CLASSES, TEST_EX_EXTRA_STRENGTH } from "./test.classes";
import { emptyGame, newPlayerWithNothing as newPlayer } from "./test.setup";
import { stoppedBy, tryToWalk, WALKS } from "./test.walking";
import { asIfStillWaiting } from "./test.waitingMatch";
import { findTask } from "./lifeSkills";

/** What the one task everybody ticks pays. */
const ONE_TASK = findTask("running-1km")!.energy;

// These tests use the made-up classes, so a change to one of Jason's real ones never breaks them.
vi.mock("./classes", async () => ({ CLASSES: (await import("./test.classes")).TEST_CLASSES }));
vi.mock("./encounterTables", async () => ({ ENCOUNTER_TABLES: (await import("./test.encounterTables")).TEST_ENCOUNTER_TABLES }));
// No real region has a modifier yet. Here Region 2 makes the made-up red class deal twice the damage.
const RED_IN_REGION_2 = vi.hoisted(() => ({ classId: "placeholder-red", damagePercent: 100 }));
vi.mock("./world", async (importOriginal) => {
  const real = await importOriginal<typeof import("./world")>();
  const WORLD = real.WORLD.map((region) => (region.id === "region-2" ? { ...region, modifier: RED_IN_REGION_2 } : region));
  return { ...real, WORLD };
});

const SECOND = 1000;
const NOON = Date.parse("2026-12-27T12:00:00+08:00");

const SIGN_IN = "Please sign in again.";
const NOT_IN_A_MATCH = "You are not in a match.";
const STILL_DRAFTING = "Your match cannot start yet. The draft is not finished.";
const NOT_STARTED = "Your match has not started yet.";
const MATCH_OVER = "That match is over.";

// The clock and the server's timers are both the test's own. A turn's timer goes off only when a test lets
// that much time pass (`pass` below), so a test that never does is never interrupted by one.
beforeEach(() => void vi.useFakeTimers({ now: NOON, toFake: ["Date", "setTimeout", "clearTimeout"] }));
afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

type Game = ReturnType<typeof emptyGame>;
type Person = Awaited<ReturnType<typeof newPlayer>>;
type Colour = "red" | "blue" | "green";
type Genes = Creature["genes"];
type Name = "tala" | "luis";
type Started = Extract<MatchView, { status: "going" | "over" }>;

const players = (t: Game) => t.run((ctx) => ctx.db.query("players").collect());
const idOf = async (t: Game, name: string) => (await players(t)).find((player) => player.displayName === name)!._id;
const allChallenges = (t: Game) => t.run((ctx) => ctx.db.query("challenges").collect());
const allMatches = (t: Game) => t.run((ctx) => ctx.db.query("matches").collect());
const allCreatures = (t: Game) => t.run((ctx) => ctx.db.query("creatures").collect());
/** The test database's own clock can run a moment ahead of the test's clock, so times are compared to the second. */
const expectAt = (time: number | null | undefined, expected: number) => expect(Math.abs(time! - expected)).toBeLessThan(SECOND);

/** Five genes: skill number 1 of one made-up class on every part. */
function genes(colour: Colour, change: Partial<Genes> = {}): Genes {
  const entries = BODY_PARTS.map((part) => [part, { skillId: `placeholder-${colour}-${part}-1`, ex: false, exPoints: 0 }]);
  return { ...(Object.fromEntries(entries) as Genes), ...change };
}
/** Five genes the game cannot read: no class has these skills. */
const UNKNOWN_GENES = Object.fromEntries(
  BODY_PARTS.map((part) => [part, { skillId: "taken-out-of-the-game", ex: false, exPoints: 0 }]),
) as Genes;

const release = (t: Game, creatureId: Id<"creatures">) => t.run((ctx) => ctx.db.patch(creatureId, { releasedAt: Date.now() }));

/**
 * A new player with three creatures, who has ticked one real task (its energy written down as earned) and then
 * been given 50 energy. `creatures` are their creatures, oldest first. Each is one colour, or its own genes.
 */
async function contender(t: Game, name: string, team: (Colour | Genes)[]) {
  const person = await newPlayer(t, name);
  await person.mutation(api.tasks.tick, { taskId: "running-1km" });
  const id = await idOf(t, name);
  await t.run((ctx) => ctx.db.patch(id, { energy: 50 }));
  const creatures: Id<"creatures">[] = [];
  for (const [index, member] of team.entries()) {
    const creatureGenes = typeof member === "string" ? genes(member) : member;
    creatures.push(
      await t.run((ctx) =>
        ctx.db.insert("creatures", { ownerId: id, genes: creatureGenes, origin: "captured", parentIds: [], breedCount: 0, createdAt: index + 1 }),
      ),
    );
  }
  // A player needs a team to walk on the map.
  await t.run((ctx) => ctx.db.patch(id, { teamIds: creatures }));
  return { person, id, creatures, team: team.map((member) => (typeof member === "string" ? genes(member) : member)) };
}

interface SetUp {
  size?: number;
  wager?: number;
  /** Who the coin flip makes player A. Tala is always the challenger. */
  playerA?: Name;
  /** Each player's three creatures. Left out, Tala's are red and Luis's are blue. */
  talaTeam?: (Colour | Genes)[];
  luisTeam?: (Colour | Genes)[];
  /** The seed the match is started with. */
  seed?: number;
}

/**
 * Tala, Luis and Mira (green), each with three creatures and 50 energy. Tala challenges Luis, Luis accepts,
 * and both draft their creatures oldest first, in the order the size asks for. The last pick has begun the
 * match, with a known number as its seed. `teams` are each player's picks, in pick order.
 */
async function drafted(t: Game, { size = 3, wager = 20, playerA = "tala", talaTeam, luisTeam, seed = 20261227 }: SetUp = {}) {
  const tala = await contender(t, "tala", talaTeam ?? ["red", "red", "red"]);
  const luis = await contender(t, "luis", luisTeam ?? ["blue", "blue", "blue"]);
  const mira = await contender(t, "mira", ["green", "green", "green"]);
  // The coin: below a half the challenger is A (the draft rules test the flip itself).
  vi.spyOn(Math, "random").mockReturnValue(playerA === "tala" ? 0.1 : 0.9);
  const { challengeId } = await tala.person.mutation(api.challenges.send, { playerId: luis.id, size, wager });
  await luis.person.mutation(api.challenges.accept, { challengeId, wager });
  const { draftId } = await tala.person.mutation(api.draft.check, {});

  const bySide: Record<DraftSide, typeof tala> = playerA === "tala" ? { A: tala, B: luis } : { A: luis, B: tala };
  const order = orderFor(size, DRAFT_SETTINGS);
  const picked = { A: 0, B: 0 };
  // The seed is what the server's own dice give as the match begins: here, a known number.
  vi.spyOn(Math, "random").mockReturnValue(seed / 2 ** 32);
  for (const side of order === "together" ? (["A", "B"] as const) : order) {
    await bySide[side].person.mutation(api.draft.pick, { creatureId: bySide[side].creatures[picked[side]] });
    picked[side] += 1;
  }
  const teams = { tala: tala.creatures.slice(0, size), luis: luis.creatures.slice(0, size) };
  return { t, tala, luis, mira, challengeId, draftId, teams, playerA, bySide };
}

/** The same, with the id of the match. Nobody has to start it. The opening has just been seen: the first turn begins now. */
async function started(t: Game, setUp: SetUp = {}) {
  vi.setSystemTime(Date.now() - FIGHT_OPENING_MS);
  const game = await drafted(t, setUp);
  vi.advanceTimersByTime(FIGHT_OPENING_MS);
  return { ...game, matchId: (await saved(t))._id };
}
type InPlay = Awaited<ReturnType<typeof started>>;

const view = async (person: Person, sinceEvent?: number) => (await person.query(api.matches.view, { sinceEvent })) as Started;
/** Exactly what is sent to this player's browser, as text. */
const sentTo = async (person: Person) => JSON.stringify(await person.query(api.matches.view, {}));
const saved = async (t: Game) => (await allMatches(t))[0];

/** The player whose creature is to move, the other player, and what the mover's screen is told. */
async function turnOf(game: Pick<InPlay, "tala" | "luis">) {
  const forTala = await view(game.tala.person);
  const mover: Name = forTala.turn!.yours ? "tala" : "luis";
  const other: Name = mover === "tala" ? "luis" : "tala";
  return { mover, other, view: mover === "tala" ? forTala : await view(game.luis.person) };
}

type Chooser = (view: Started) => Move;
/** Uses the creature's attack on the first enemy it may choose, or the plain attack. */
const attack: Chooser = (shown) => {
  const moves = shown.turn!.moves!;
  const chosen = moves.find((move) => move.skillId.endsWith("-arms-1")) ?? moves.find((move) => move.skillId === PLAIN_ATTACK_ID)!;
  return { skillId: chosen.skillId, targetId: chosen.targets![0] };
};

/** Plays a started match to its end, or for a number of moves: whoever's turn it is attacks. Returns who moved, and how it ended. */
async function play(game: Pick<InPlay, "tala" | "luis">, choose: Chooser = attack, mostMoves = 400) {
  const moves: (Move & { by: Name })[] = [];
  for (let count = 0; count < mostMoves; count += 1) {
    if ((await view(game.tala.person)).status === "over") break;
    const turn = await turnOf(game);
    const chosen = choose(turn.view);
    moves.push({ ...chosen, by: turn.mover });
    await game[turn.mover].person.mutation(api.matches.move, chosen);
  }
  return { moves, result: (await view(game.tala.person)).result };
}

/** Every player's energy, and what each has written down as earned and spent, by name. */
async function energyBook(t: Game) {
  const everyone = await players(t);
  const records = await t.run((ctx) => ctx.db.query("playerDays").collect());
  return Object.fromEntries(
    everyone.map((player) => {
      const own = records.filter((record) => record.playerId === player._id);
      const sum = (field: "energyEarned" | "energySpent") => own.reduce((total, record) => total + record[field], 0);
      return [player.displayName, { energy: player.energy, earned: sum("energyEarned"), spent: sum("energySpent") }];
    }),
  );
}
// Everyone earned the energy of one task and was then given 50 energy. Tala and Luis each had 20 held at acceptance.
const HELD = { energy: 30, earned: ONE_TASK, spent: 20 };
const UNTOUCHED = { energy: 50, earned: ONE_TASK, spent: 0 };
/** The winner of a match with 20 wagered: their own 20 back and the loser's 20, written down as earned. */
const PAID = { energy: 70, earned: ONE_TASK + 40, spent: 20 };

/** Creature ids are different in every game, so they are swapped for the creature's side and place in its team. */
const byPlace = (fighterIds: string[], size: number, text: string) =>
  fighterIds.reduce((all, id, index) => all.replaceAll(id, `${index < size ? "A" : "B"}-${(index % size) + 1}`), text);

test("a 1v1 match, from a complete draft to a win: the wagers are paid and both players can challenge again", async () => {
  const t = emptyGame();
  const game = await drafted(t, { size: 1, wager: 20 });
  const { tala, luis, mira } = game;
  await asIfStillWaiting(t);

  // A draft that was completed before the last pick began the match: both are told so, and nothing is saved.
  expect(await tala.person.query(api.matches.view, {})).toEqual({
    status: "notStarted",
    opponent: { playerId: luis.id, displayName: "luis" },
    size: 1,
    wager: 20,
  });
  expect(await luis.person.query(api.matches.view, {})).toMatchObject({ status: "notStarted", opponent: { displayName: "tala" } });
  expect(await allMatches(t)).toEqual([]);
  await expect(tala.person.mutation(api.matches.move, { skillId: PLAIN_ATTACK_ID, targetId: game.teams.luis[0] })).rejects.toThrow(NOT_STARTED);

  // Either player starts it. Luis does, ten seconds later.
  vi.setSystemTime(NOON + 10 * SECOND);
  const begun = await luis.person.mutation(api.matches.start, {});
  expect(begun).toEqual({ matchId: expect.any(String), status: "going", result: null });
  const row = await saved(t);
  expect(row).toMatchObject({ _id: begun.matchId, draftId: game.draftId, playerAId: tala.id, playerBId: luis.id, randomDraws: expect.any(Number) });
  expect(Number.isInteger(row.seed)).toBe(true);
  expectAt(row.startedAt, NOON + 10 * SECOND);
  // The clock of the first turn waits for the opening, so nobody loses seconds to it.
  expect(row.turnBeganAt! - row.startedAt).toBe(FIGHT_OPENING_MS);
  expect([tala.id, luis.id]).toContain(row.turnPlayerId);
  expect(row.result).toBeUndefined();
  expect(() => matchSchema.parse(row)).not.toThrow();
  expect(await t.run((ctx) => matchInPlay(ctx, tala.id))).toMatchObject({ _id: begun.matchId });

  const first = await view(tala.person);
  expect(first).toMatchObject({
    status: "going",
    matchId: begun.matchId,
    playerA: { playerId: tala.id, displayName: "tala" },
    playerB: { playerId: luis.id, displayName: "luis" },
    youAre: "A",
    opponent: { playerId: luis.id, displayName: "luis" },
    size: 1,
    wager: 20,
    eventsFrom: 0,
    result: null,
  });
  // Each side is that player's drafted creature, with the creature's own id.
  expect(first.creatures.map(({ id, side, yours, className }) => ({ id, side, yours, className }))).toEqual([
    { id: game.teams.tala[0], side: "A", yours: true, className: "Placeholder Red" },
    { id: game.teams.luis[0], side: "B", yours: false, className: "Placeholder Blue" },
  ]);
  expect(first.creatures[0]).toMatchObject({ health: STARTING_PLAIN_STATS.health, fullHealth: STARTING_PLAIN_STATS.health, defeated: false, effects: [] });
  expect(first.upcomingTurns).toHaveLength(UPCOMING_TURNS_SENT);
  expect(first.upcomingTurns[0]).toBe(first.turn!.creatureId);
  expect([...first.tieBreakOrder].sort()).toEqual([game.teams.tala[0], game.teams.luis[0]].sort());
  expect(await view(luis.person)).toMatchObject({ youAre: "B", opponent: { displayName: "tala" }, wager: 20 });

  // Both wagers are still held while the match is going, and both players still count as in a match.
  expect(await energyBook(t)).toEqual({ tala: HELD, luis: HELD, mira: UNTOUCHED });
  await expect(mira.person.mutation(api.challenges.send, { playerId: tala.id, size: 1, wager: 0 })).rejects.toThrow("tala is in a match right now.");

  // Twenty seconds later, inside the first turn's time, the first move is sent and the rest follow at once.
  vi.setSystemTime(NOON + 30 * SECOND);
  const { result } = await play(game);
  expect(result).toMatchObject({ how: "played", forfeitedBy: [] });
  const winner = result!.winnerId === tala.id ? tala : luis;
  const loser = winner === tala ? luis : tala;
  expect(result!.loserId).toBe(loser.id);
  expectAt(result!.endedAt, NOON + 30 * SECOND);

  // The winner takes both wagers at once, written down as earned today. The loser gets nothing back.
  const book = await energyBook(t);
  expect(book[winner === tala ? "tala" : "luis"]).toEqual(PAID);
  expect(book[loser === tala ? "tala" : "luis"]).toEqual(HELD);
  expect(book.mira).toEqual(UNTOUCHED);

  // The match is kept, with how it ended and the whole battle. It no longer says whose turn it is.
  const kept = await saved(t);
  expect(kept.result).toEqual({ how: "played", winnerId: winner.id, loserId: loser.id, forfeitedBy: [], endedAt: result!.endedAt });
  expect(kept.battle.winner).toBe(winner === tala ? "A" : "B");
  expect(kept.events.at(-1)).toEqual({ type: "ended", winner: kept.battle.winner });
  expect(kept.turnPlayerId).toBeUndefined();
  expect(kept.turnBeganAt).toBeUndefined();
  expect(kept.timedOutInARow).toBeUndefined();
  expect(() => matchSchema.parse(kept)).not.toThrow();
  expect(await allMatches(t)).toHaveLength(1);

  // Both players are shown the end, each from their own side, without asking for the match by its id.
  const forWinner = await view(winner.person);
  const forLoser = await view(loser.person);
  expect(forWinner).toMatchObject({ status: "over", turn: null, upcomingTurns: [], result: { winnerId: winner.id, youWon: true } });
  expect(forLoser).toMatchObject({ status: "over", turn: null, upcomingTurns: [], result: { winnerId: winner.id, youWon: false } });
  expect(forLoser.creatures.find((creature) => creature.yours)).toMatchObject({ health: 0, defeated: true });
  expect(await loser.person.query(api.matches.view, { matchId: begun.matchId })).toEqual(forLoser);

  // The accepted challenge is gone, so nobody is in a match any more and both can challenge and be challenged again.
  expect(await allChallenges(t)).toEqual([]);
  expect(await t.run((ctx) => matchInPlay(ctx, tala.id))).toBeNull();
  await luis.person.mutation(api.challenges.send, { playerId: tala.id, size: 1, wager: 0 });

  // The match cannot be played on, started again or forfeited.
  await expect(tala.person.mutation(api.matches.move, { skillId: PLAIN_ATTACK_ID, targetId: game.teams.luis[0] })).rejects.toThrow(MATCH_OVER);
  await expect(luis.person.mutation(api.matches.forfeit, {})).rejects.toThrow(MATCH_OVER);
  await expect(luis.person.mutation(api.matches.start, {})).rejects.toThrow(NOT_IN_A_MATCH);
  expect(await saved(t)).toEqual(kept);
  expect(await energyBook(t)).toEqual(book);
});

test.each([
  { size: 2, wager: 0 },
  { size: 3, wager: 15 },
])("a $size against $size match is played to a win by taking turns, and nobody can move out of turn", async ({ size, wager }) => {
  const t = emptyGame();
  const game = await started(t, { size, wager, playerA: "luis" });
  const { tala, luis } = game;

  // Luis is player A here: his drafted creatures come first, in pick order, then Tala's.
  const first = await view(tala.person);
  expect(first).toMatchObject({ youAre: "B", size, wager, playerA: { displayName: "luis" }, playerB: { displayName: "tala" } });
  expect(first.creatures.map((creature) => [creature.id, creature.side, creature.yours])).toEqual([
    ...game.teams.luis.map((id) => [id, "A", false]),
    ...game.teams.tala.map((id) => [id, "B", true]),
  ]);

  const movers: Name[] = [];
  for (let count = 0; count < 400 && (await view(tala.person)).status === "going"; count += 1) {
    const turn = await turnOf(game);
    // The creature to move is the mover's own, and the server left the turn where the battle rules put it.
    const actor = turn.view.creatures.find((creature) => creature.id === turn.view.turn!.creatureId)!;
    expect(actor.yours).toBe(true);
    expect((await saved(t)).turnPlayerId).toBe(game[turn.mover].id);
    // The other player cannot move for it, with the mover's creature's skill or with anything else.
    const before = await saved(t);
    const chosen = attack(turn.view);
    await expect(game[turn.other].person.mutation(api.matches.move, chosen)).rejects.toThrow(`It is ${turn.mover}'s creature's turn.`);
    expect(await saved(t)).toEqual(before);

    await game[turn.mover].person.mutation(api.matches.move, chosen);
    movers.push(turn.mover);
  }

  // Nothing was played for anyone: every move was one a player sent, and both players moved.
  const kept = await saved(t);
  const sent = (kept.events as BattleEvent[]).filter((event) => event.type === "skillUsed");
  expect(sent).toHaveLength(movers.length);
  expect(new Set(movers)).toEqual(new Set(["tala", "luis"]));
  // The turn order, not the players, decides who moves: the same player moved twice in a row at least once.
  expect(movers.some((mover, index) => index > 0 && movers[index - 1] === mover)).toBe(true);

  expect(kept.result).toMatchObject({ how: "played", forfeitedBy: [] });
  const winner = kept.result!.winnerId === tala.id ? "tala" : "luis";
  const loser = winner === "tala" ? "luis" : "tala";
  expect(kept.result!.loserId).toBe(game[loser].id);
  // Every creature of the losing side is out, and at least one of the winner's is standing.
  const end = await view(game[winner].person);
  expect(end.creatures.filter((creature) => !creature.yours).every((creature) => creature.defeated)).toBe(true);
  expect(end.creatures.filter((creature) => creature.yours).some((creature) => !creature.defeated)).toBe(true);

  // Both wagers go to the winner. With nothing wagered, no energy moves and nothing is written down.
  const book = await energyBook(t);
  expect(book[winner]).toEqual({ energy: 50 + wager, earned: ONE_TASK + 2 * wager, spent: wager });
  expect(book[loser]).toEqual({ energy: 50 - wager, earned: ONE_TASK, spent: wager });
  // The challenge is ended either way, so both can challenge again.
  expect(await allChallenges(t)).toEqual([]);
  await game[loser].person.mutation(api.challenges.send, { playerId: game[winner].id, size, wager: 0 });
});

test("each player sees the other's move in the one view both watch, without doing anything themselves", async () => {
  const t = emptyGame();
  const game = await started(t, { size: 2 });
  vi.setSystemTime(NOON + 20 * SECOND);

  for (let moves = 0; moves < 4; moves += 1) {
    const turn = await turnOf(game);
    const watcher = game[turn.other].person;
    const before = await view(watcher);
    const moverBefore = turn.view;
    // Before the move both are told the same match: the same creatures, turn order and events.
    const shared = ({ creatures, upcomingTurns, tieBreakOrder, events, eventCount }: Started) => ({
      creatures: creatures.map(({ yours, skills, plainAttack, ...rest }) => rest),
      upcomingTurns,
      tieBreakOrder,
      events,
      eventCount,
    });
    expect(shared(before)).toEqual(shared(moverBefore));
    expect(before.turn).toMatchObject({ creatureId: moverBefore.turn!.creatureId, yours: false, moves: null });
    expect(moverBefore.turn!.yours).toBe(true);

    vi.setSystemTime(NOON + (25 + moves * 10) * SECOND);
    const chosen = attack(moverBefore);
    const answer = await game[turn.mover].person.mutation(api.matches.move, chosen);

    // The watcher only reads the same question again, and the move is there: what was used, on whom, and what it did.
    const after = await view(watcher);
    expect(after.eventCount).toBeGreaterThan(before.eventCount);
    const fresh = after.events.slice(before.eventCount);
    expect(fresh).toEqual(answer.events);
    expect(fresh[0]).toEqual({ type: "skillUsed", byId: moverBefore.turn!.creatureId, skillId: chosen.skillId, ex: false, targetId: chosen.targetId });
    const hit = fresh.find((event) => event.type === "damage" && event.targetId === chosen.targetId) as Extract<BattleEvent, { type: "damage" }>;
    expect(hit.healthLost).toBeGreaterThan(0);
    const target = (shown: Started) => shown.creatures.find((creature) => creature.id === chosen.targetId)!;
    expect(target(after).health).toBe(target(before).health - hit.healthLost);
    expect(target(after).yours).toBe(true);
    // Asking for the events since a number gives only the later ones.
    expect(await view(watcher, before.eventCount)).toMatchObject({ eventsFrom: before.eventCount, events: fresh, eventCount: after.eventCount });

    // A new turn has begun, and both are told whose it is and when it began.
    const moverAfter = await view(game[turn.mover].person);
    expect(shared(after)).toEqual(shared(moverAfter));
    expect(after.turn!.creatureId).toBe(moverAfter.turn!.creatureId);
    expect(after.turn!.yours).toBe(!moverAfter.turn!.yours);
    expectAt(after.turn!.beganAt, NOON + (25 + moves * 10) * SECOND);
    expect(after.turn!.beganAt).toBe(moverAfter.turn!.beganAt);
    expect(after.turn!.beganAt).toBeGreaterThan(before.turn!.beganAt);
  }
});

test("the legal moves and targets are sent only to the player whose turn it is, and the seed to nobody", async () => {
  const t = emptyGame();
  const game = await started(t, { size: 3, seed: 987654321 });
  const sent: string[] = [];

  for (let moves = 0; moves < 400 && (await view(game.tala.person)).status === "going"; moves += 1) {
    const turn = await turnOf(game);
    const forMover = await sentTo(game[turn.mover].person);
    const forOther = await sentTo(game[turn.other].person);
    sent.push(forMover, forOther);

    // The mover is sent every skill it can pay for and the plain attack, each with who it may be aimed at.
    const actor = turn.view.creatures.find((creature) => creature.id === turn.view.turn!.creatureId)!;
    const payable = actor.skills.flatMap((skill) => (!skill.hidden && skill.cost <= actor.mana ? [skill.skillId] : []));
    expect(turn.view.turn!.moves!.map((move) => move.skillId)).toEqual([...payable, PLAIN_ATTACK_ID]);
    expect(forMover).toContain('"targets"');
    // The other player is sent no move and no target at all.
    expect(forOther).not.toContain('"targets"');
    expect(forOther).toContain('"moves":null');
    expect(forOther).toContain('"rest":null');

    // Each is sent five cards for every creature, as the draft showed them, and everyone's mana. A "?" card does not say what it costs.
    for (const shown of [turn.view, await view(game[turn.other].person)]) {
      for (const creature of shown.creatures) {
        expect(creature.skills.map((skill) => skill.part)).toEqual([...BODY_PARTS]);
        expect(creature.skills.every((skill) => "cost" in skill === !skill.hidden)).toBe(true);
        expect(Object.keys(creature).sort()).toEqual(
          ["className", "classId", "defeated", "effects", "fullHealth", "fullMana", "health", "id", "mana", "side", "skills", "yours", ...(creature.yours ? ["plainAttack"] : [])].sort(),
        );
        // Both know the plain attack of their own creatures before their turn: the same card the turn then has as a move.
        if (creature.yours) expect(creature.plainAttack).toMatchObject({ skillId: PLAIN_ATTACK_ID, cost: 0 });
      }
    }
    const answer = await game[turn.mover].person.mutation(api.matches.move, attack(turn.view));
    sent.push(JSON.stringify(answer));
  }
  sent.push(await sentTo(game.tala.person), await sentTo(game.luis.person));

  // Nothing sent at any point says the seed, how far the run of random numbers has got, or anything a roll could be worked out from.
  const row = await saved(t);
  expect(row.seed).toBe(987654321);
  expect(row.randomDraws).toBeGreaterThan(0);
  const text = sent.join("\n");
  for (const word of ["seed", "randomDraws", "genes", "stats", "turnOrder", "bar", "luck", "exPoints", "turnPlayerId"]) {
    expect(text).not.toContain(`"${word}"`);
  }
  expect(text.toLowerCase()).not.toContain("seed");
  expect(text).not.toContain("987654321");
});

test("a third player sees nothing of a match and cannot act in it, and nobody signed out can do anything", async () => {
  const t = emptyGame();
  const game = await started(t, { size: 2 });
  const { mira } = game;
  await play(game, attack, 3);
  const before = await saved(t);
  const target = game.teams.luis[0];

  // Mira, with and without the match's id.
  expect(await mira.person.query(api.matches.view, {})).toBeNull();
  expect(await mira.person.query(api.matches.view, { matchId: game.matchId })).toBeNull();
  await expect(mira.person.mutation(api.matches.move, { skillId: PLAIN_ATTACK_ID, targetId: target })).rejects.toThrow(NOT_IN_A_MATCH);
  await expect(mira.person.mutation(api.matches.forfeit, {})).rejects.toThrow(NOT_IN_A_MATCH);
  await expect(mira.person.mutation(api.matches.start, {})).rejects.toThrow(NOT_IN_A_MATCH);
  expect(await t.run((ctx) => matchInPlay(ctx, mira.id))).toBeNull();

  // Nobody signed in.
  expect(await t.query(api.matches.view, {})).toBeNull();
  expect(await t.query(api.matches.view, { matchId: game.matchId })).toBeNull();
  await expect(t.mutation(api.matches.move, { skillId: PLAIN_ATTACK_ID, targetId: target })).rejects.toThrow(SIGN_IN);
  await expect(t.mutation(api.matches.forfeit, {})).rejects.toThrow(SIGN_IN);
  await expect(t.mutation(api.matches.start, {})).rejects.toThrow(SIGN_IN);

  expect(await saved(t)).toEqual(before);
  expect(await energyBook(t)).toEqual({ tala: HELD, luis: HELD, mira: UNTOUCHED });

  // After the match Mira still sees nothing of it.
  await play(game);
  expect(await mira.person.query(api.matches.view, {})).toBeNull();
  expect(await mira.person.query(api.matches.view, { matchId: game.matchId })).toBeNull();
});

test("a match cannot be started, played or forfeited before its draft is complete", async () => {
  const t = emptyGame();
  const tala = await contender(t, "tala", ["red", "red", "red"]);
  const luis = await contender(t, "luis", ["blue", "blue", "blue"]);
  const anything = { skillId: PLAIN_ATTACK_ID, targetId: luis.creatures[0] };

  // A challenge that is only open is not a match.
  const { challengeId } = await tala.person.mutation(api.challenges.send, { playerId: luis.id, size: 2, wager: 0 });
  await expect(tala.person.mutation(api.matches.start, {})).rejects.toThrow(NOT_IN_A_MATCH);
  await expect(tala.person.mutation(api.matches.move, anything)).rejects.toThrow(NOT_IN_A_MATCH);
  await expect(tala.person.mutation(api.matches.forfeit, {})).rejects.toThrow(NOT_IN_A_MATCH);
  expect(await tala.person.query(api.matches.view, {})).toBeNull();

  // Accepted, and the draft is going: the match cannot start yet. Leaving now is the draft's business.
  await luis.person.mutation(api.challenges.accept, { challengeId, wager: 0 });
  await tala.person.mutation(api.draft.check, {});
  for (const person of [tala.person, luis.person]) {
    await expect(person.mutation(api.matches.start, {})).rejects.toThrow(STILL_DRAFTING);
    await expect(person.mutation(api.matches.move, anything)).rejects.toThrow(STILL_DRAFTING);
    await expect(person.mutation(api.matches.forfeit, {})).rejects.toThrow(STILL_DRAFTING);
    expect(await person.query(api.matches.view, {})).toBeNull();
  }
  expect(await allMatches(t)).toEqual([]);
  expect(await allChallenges(t)).toMatchObject([{ state: "accepted" }]);
});

test("a move is refused in plain words, the same words as in a wild fight, and a refused move changes nothing", async () => {
  // Red against red in a 1v1, so whoever moves first has the made-up red skills.
  const t = emptyGame();
  const game = await started(t, { size: 1, luisTeam: ["red", "red", "red"] });
  const turn = await turnOf(game);
  const mine = turn.view.turn!.creatureId;
  const theirs = turn.view.creatures.find((creature) => !creature.yours)!.id;
  const move = (skillId: string, targetId?: string) => game[turn.mover].person.mutation(api.matches.move, { skillId, targetId });
  const before = await saved(t);

  await expect(move("placeholder-blue-arms-1", theirs)).rejects.toThrow("Your creature does not have that skill.");
  await expect(move("placeholder-red-arms-1")).rejects.toThrow("Choose a target for that skill.");
  await expect(move("placeholder-red-arms-1", mine)).rejects.toThrow("That skill cannot be used on that creature right now.");
  await expect(move("placeholder-red-arms-1", "nobody")).rejects.toThrow("That skill cannot be used on that creature right now.");
  await expect(move("placeholder-red-mantle-1", mine)).rejects.toThrow("That skill does not take a target.");
  await expect(game[turn.other].person.mutation(api.matches.move, { skillId: PLAIN_ATTACK_ID, targetId: mine })).rejects.toThrow(
    `It is ${turn.mover}'s creature's turn.`,
  );
  expect(await saved(t)).toEqual(before);
  expect(await view(game[turn.mover].person)).toEqual(turn.view);

  // Mana works as in any battle: the made-up Stun costs 3 of the 5 on the first turn.
  await move("placeholder-red-crown-1", theirs);
  // The stunned creature loses its turn, so the same player moves again at once: two turns in a row.
  const next = await turnOf(game);
  expect(next.mover).toBe(turn.mover);
  expect(next.view.events.some((event) => event.type === "turnLost" && event.creatureId === theirs)).toBe(true);
  expect(next.view.creatures.find((creature) => creature.id === mine)).toMatchObject({ mana: 4, fullMana: 10 });
  await move("placeholder-red-mantle-1");
  // The other player sees everyone's mana too.
  const forOther = await view(game[turn.other].person);
  expect(forOther.creatures.find((creature) => creature.id === mine)!.mana).toBe(
    (await view(game[turn.mover].person)).creatures.find((creature) => creature.id === mine)!.mana,
  );
});

test("Rest gives 2 extra mana, is offered to the mover alone", async () => {
  const t = emptyGame();
  const game = await started(t, { size: 1 });
  const turn = await turnOf(game);
  expect(turn.view.turn!.rest).toEqual({ gives: 2 });
  expect((await view(game[turn.other].person)).turn!.rest).toBeNull();
  const mine = turn.view.turn!.creatureId;
  await game[turn.mover].person.mutation(api.matches.move, { skillId: "rest" });
  const after = await view(game[turn.other].person);
  expect(after.events).toContainEqual({ type: "rested", creatureId: mine, amount: 2, manaLeft: 7 });
});

test("a match uses the one set of starting rules: an EX skill fights as its EX version, and is shown as EX", async () => {
  expect(MATCH_RULES).toBe(STARTING_BATTLE_RULES);

  const exArms = genes("red", { arms: { skillId: "placeholder-red-arms-1", ex: true, exPoints: 100 } });
  const t = emptyGame();
  const game = await started(t, { size: 1, talaTeam: [exArms, "red", "red"], luisTeam: ["red", "red", "red"] });
  const plainStrength = 30;
  const shownTo = async (person: Person) =>
    (await view(person)).creatures.map((creature) => creature.skills.find((skill) => skill.part === "arms")!);
  const plain = { skillId: "placeholder-red-arms-1", description: "Made-up words of Placeholder Red Arms 1.", ex: false, effects: [{ effect: "strike", strength: plainStrength }] };
  // Luis has a red creature of his own, so he knows the plain version. The EX version is discovered separately
  // (#197), so until it is used he is sent a "?" for it.
  expect(await shownTo(game.luis.person)).toEqual([
    {
      hidden: true,
      key: `hidden:${game.teams.tala[0]}:arms`,
      part: "arms",
      partVisual: { part: "arms", classId: "placeholder-red", rare: false },
    },
    expect.objectContaining(plain),
  ]);
  const bothShown = async (person: Person) =>
    expect(await shownTo(person)).toMatchObject([
      { skillId: "placeholder-red-arms-1", name: "Placeholder Red Arms 1", exDescription: "Made-up EX words of Placeholder Red Arms 1.", ex: true, target: "oneEnemy", effects: [{ effect: "strike", strength: plainStrength + TEST_EX_EXTRA_STRENGTH }] },
      plain,
    ]);
  await bothShown(game.tala.person);

  // The two creatures are the same but for the EX gene, so the EX hit is the bigger one.
  await play(game, attack, 2);
  // It has now been used, so both players are shown it, as EX.
  await bothShown(game.tala.person);
  await bothShown(game.luis.person);
  const hits = ((await saved(t)).events as BattleEvent[]).filter((event) => event.type === "damage");
  const used = ((await saved(t)).events as BattleEvent[]).filter((event) => event.type === "skillUsed");
  expect(used.map((event) => [event.byId, event.ex])).toEqual(expect.arrayContaining([[game.teams.tala[0], true], [game.teams.luis[0], false]]));
  // A lucky hit is bigger by the lucky multiplier, so it is taken out before the two are compared.
  const amount = (byId: string) => {
    const hit = hits.find((one) => one.byId === byId)!;
    return hit.lucky ? hit.amount / STARTING_BATTLE_RULES.settings.luckyHitMultiplier : hit.amount;
  };
  expect(amount(game.teams.tala[0])).toBeGreaterThan(amount(game.teams.luis[0]));
});

test("starting twice, by either player or both at once, makes one match and draws one seed", async () => {
  const t = emptyGame();
  const game = await drafted(t, { size: 2 });
  await asIfStillWaiting(t);
  vi.spyOn(Math, "random").mockReturnValue(1234 / 2 ** 32);
  const both = await Promise.all([game.luis.person.mutation(api.matches.start, {}), game.tala.person.mutation(api.matches.start, {})]);
  expect(both[0]).toEqual(both[1]);
  const first = await saved(t);
  expect(first.seed).toBe(1234);

  // The server's dice would now give another seed. Starting again draws nothing.
  vi.spyOn(Math, "random").mockReturnValue(5678 / 2 ** 32);
  expect(await game.tala.person.mutation(api.matches.start, {})).toEqual(both[0]);
  expect(await game.luis.person.mutation(api.matches.start, {})).toEqual(both[0]);
  expect(await allMatches(t)).toEqual([first]);

  // Still one after the match has moved on, and the match is not set back.
  await play(game, attack, 2);
  const moved = await saved(t);
  expect(await game.luis.person.mutation(api.matches.start, {})).toEqual(both[0]);
  expect(await allMatches(t)).toEqual([moved]);
  expect(moved.seed).toBe(1234);
  expect(moved.events.length).toBeGreaterThan(first.events.length);
});

test("the same seed and the same choices give the same match, exactly as the battle rules alone work it out", async () => {
  const setUp = { size: 3, seed: 424242, talaTeam: ["red", "blue", "green"] as Colour[], luisTeam: ["green", "red", "blue"] as Colour[] };
  const once = await started(emptyGame(), setUp);
  const played = await play(once);
  expect(played.result).not.toBeNull();
  const first = await saved(once.t);
  const firstIds = (first.battle as Battle).fighters.map((fighter) => fighter.id);

  // A second game: the same seed and the same moves, sent blind by the same players.
  const again = await started(emptyGame(), setUp);
  const againIds = ((await saved(again.t)).battle as Battle).fighters.map((fighter) => fighter.id);
  for (const chosen of played.moves) {
    const targetId = chosen.targetId === undefined ? undefined : againIds[firstIds.indexOf(chosen.targetId)];
    await again[chosen.by].person.mutation(api.matches.move, { skillId: chosen.skillId, targetId });
  }
  const second = await saved(again.t);
  expect(byPlace(againIds, 3, JSON.stringify(second.events))).toBe(byPlace(firstIds, 3, JSON.stringify(first.events)));
  expect(second.randomDraws).toBe(first.randomDraws);
  expect(second.result!.winnerId === again.tala.id).toBe(first.result!.winnerId === once.tala.id);

  // Every call above loaded the match from the database. Worked out in one go by the rules, with one run of
  // random numbers from the seed, the match is the same: nothing was drawn twice and nothing was skipped.
  const skills = TEST_CLASSES.flatMap((creatureClass) => creatureClass.skills);
  const fighter = (id: string, side: string, from: Genes): BattleCreature => {
    const { classId, matchingParts, stats, teamHealingShare } = classAndStats(from, TEST_CLASSES, STARTING_CREATURE_STAT_SETTINGS);
    return {
      id,
      side,
      stats,
      skills: BODY_PARTS.map((part) => skills.find((skill) => skill.id === from[part].skillId)!),
      exSkillIds: BODY_PARTS.filter((part) => from[part].ex).map((part) => from[part].skillId),
      classId,
      matchingParts,
      teamHealingShare,
    };
  };
  const random = seededRandom(setUp.seed);
  let { battle, events } = startBattleWithEvents(
    [
      ...once.teams.tala.map((id, index) => fighter(id, "A", once.tala.team[index])),
      ...once.teams.luis.map((id, index) => fighter(id, "B", once.luis.team[index])),
    ],
    STARTING_BATTLE_RULES,
    random,
  );
  for (const { skillId, targetId } of played.moves) {
    const result = playMove(battle, targetId === undefined ? { skillId } : { skillId, targetId }, STARTING_BATTLE_RULES, random);
    battle = result.battle;
    events = [...events, ...result.events];
  }
  expect(first.events).toEqual(events);
  expect(first.battle).toEqual(battle);

  // Another seed gives another match.
  const other = await started(emptyGame(), { ...setUp, seed: 7 });
  await play(other);
  const third = await saved(other.t);
  const otherIds = (third.battle as Battle).fighters.map((fighter) => fighter.id);
  expect(byPlace(otherIds, 3, JSON.stringify(third.events))).not.toBe(byPlace(firstIds, 3, JSON.stringify(first.events)));
});

test("a match gives no EX and nothing to capture, and leaves every creature as it was", async () => {
  const t = emptyGame();
  const game = await started(t, { size: 3 });
  const creaturesBefore = await allCreatures(t);
  const { result } = await play(game);
  expect(result).not.toBeNull();

  // No gene gained an EX point or became EX, on the winning side or the losing one, and nothing else about a
  // creature changed: no Health, effect or waiting skill is ever written onto it, so each is at full Health again.
  const creaturesAfter = await allCreatures(t);
  expect(creaturesAfter).toEqual(creaturesBefore);
  for (const creature of creaturesAfter) {
    for (const part of BODY_PARTS) expect(creature.genes[part]).toMatchObject({ ex: false, exPoints: 0 });
  }
  // Nobody gained a creature, and nothing is left to capture: a capture comes from a won fight on the map, and
  // a match is never a fight on the map or one of its battles.
  expect(creaturesAfter).toHaveLength(9);
  expect(await t.run((ctx) => ctx.db.query("encounters").collect())).toEqual([]);
  expect(await t.run((ctx) => ctx.db.query("battles").collect())).toEqual([]);
  expect(await t.run((ctx) => ctx.db.query("eggs").collect())).toEqual([]);
  // What a match does leave behind is what its two players have discovered from it (#197): the skills on their
  // own creatures and every move they saw used, and nothing for a player who was not in it.
  const used = ((await saved(t)).events as BattleEvent[]).flatMap((event) =>
    event.type === "skillUsed" && event.skillId !== PLAIN_ATTACK_ID ? [`${event.skillId} ${event.ex}`] : [],
  );
  for (const player of await players(t)) {
    const own = creaturesAfter.filter((creature) => creature.ownerId === player._id);
    const owned = own.flatMap((creature) => BODY_PARTS.map((part) => `${creature.genes[part].skillId} ${creature.genes[part].ex}`));
    const expected = player.displayName === "mira" ? [] : [...new Set([...owned, ...used])];
    expect(player.discovered.map(({ skillId, ex }) => `${skillId} ${ex}`).sort()).toEqual(expected.sort());
  }
  // Neither player is left in a fight, or moved on the map.
  expect(await game.tala.person.query(api.walk.here, {})).toMatchObject({ fight: null, canMove: true });
});

test("no region modifier applies in a match, even for players standing in a region that has one", async () => {
  const REGION_1 = { x: 1, y: 1 };
  const REGION_2 = { x: 0, y: 1 };
  // Where these players will stand, a wild fight's rules carry one more damage adjustment: red deals twice the damage.
  const place = { region: REGION_2, map: { x: 1, y: 1 }, tile: { x: 2, y: 2 } };
  expect(rulesForFight({ position: place }).damageAdjustments).toHaveLength(STARTING_BATTLE_RULES.damageAdjustments.length + 1);
  expect(rulesForFight({ position: { ...place, region: REGION_1 } })).toBe(STARTING_BATTLE_RULES);

  // The same match twice, red against red: once with both players in plain Region 1, once with both in Region 2.
  const hits = async (region: { x: number; y: number }) => {
    const t = emptyGame();
    const game = await drafted(t, { size: 2, luisTeam: ["red", "red", "red"] });
    for (const id of [game.tala.id, game.luis.id]) await t.run((ctx) => ctx.db.patch(id, { position: { ...place, region } }));
    vi.spyOn(Math, "random").mockReturnValue(11 / 2 ** 32);
    await game.tala.person.mutation(api.matches.start, {});
    await play(game, attack, 6);
    const row = await saved(t);
    expect((await players(t)).filter((player) => player.displayName !== "mira").map((player) => player.position.region)).toEqual([region, region]);
    const ids = (row.battle as Battle).fighters.map((fighter) => fighter.id);
    const damage = (row.events as BattleEvent[]).flatMap((event) => (event.type === "damage" ? [event.amount] : []));
    return { damage, events: byPlace(ids, 2, JSON.stringify(row.events)) };
  };
  const plain = await hits(REGION_1);
  const inRegion2 = await hits(REGION_2);
  expect(plain.damage.length).toBeGreaterThan(1);
  expect(inRegion2.damage).toEqual(plain.damage);
  expect(inRegion2.events).toBe(plain.events);
});

test("giving up forfeits the match: the other player wins and takes both wagers, on either player's turn", async () => {
  const t = emptyGame();
  const game = await started(t, { size: 2 });
  await play(game, attack, 3);
  // The player whose turn it is NOT gives up: a player may forfeit at any time (1.2).
  const turn = await turnOf(game);
  const quitter = game[turn.other];
  const winner = game[turn.mover];
  const before = await saved(t);

  vi.setSystemTime(NOON + 90 * SECOND);
  const answer = await quitter.person.mutation(api.matches.forfeit, {});
  const result = { how: "forfeited", winnerId: winner.id, loserId: quitter.id, forfeitedBy: [{ playerId: quitter.id, reason: "gaveUp" }] };
  expect(answer).toMatchObject({ matchId: game.matchId, status: "over", result });
  expectAt(answer.result!.endedAt, NOON + 90 * SECOND);

  // Paid exactly as a played win is: both wagers to the other player, and the challenge ended.
  const book = await energyBook(t);
  expect(book[turn.mover]).toEqual(PAID);
  expect(book[turn.other]).toEqual(HELD);
  expect(book.mira).toEqual(UNTOUCHED);
  expect(await allChallenges(t)).toEqual([]);

  // The battle is kept as it stood, with nobody having won it. The match's own row says how it ended.
  const kept = await saved(t);
  expect(kept.result).toMatchObject(result);
  expect(kept.battle).toEqual(before.battle);
  expect(kept.events).toEqual(before.events);
  expect(kept.battle.winner).toBeNull();
  expect(kept.turnPlayerId).toBeUndefined();
  expect(() => matchSchema.parse(kept)).not.toThrow();

  // Both are shown it at once, and nothing more can be played.
  expect(await view(winner.person)).toMatchObject({ status: "over", turn: null, upcomingTurns: [], result: { ...result, youWon: true } });
  expect(await view(quitter.person)).toMatchObject({ status: "over", turn: null, result: { ...result, youWon: false } });
  await expect(winner.person.mutation(api.matches.move, attack(turn.view))).rejects.toThrow(MATCH_OVER);
  await expect(quitter.person.mutation(api.matches.forfeit, {})).rejects.toThrow(MATCH_OVER);
  await expect(winner.person.mutation(api.matches.forfeit, {})).rejects.toThrow(MATCH_OVER);
  expect(await energyBook(t)).toEqual(book);
  await winner.person.mutation(api.challenges.send, { playerId: quitter.id, size: 1, wager: 0 });
});

test("a player can give up on their own turn, and before either player has started the match", async () => {
  // On their own turn.
  const t = emptyGame();
  const game = await started(t, { size: 1 });
  const turn = await turnOf(game);
  expect(await game[turn.mover].person.mutation(api.matches.forfeit, {})).toMatchObject({
    status: "over",
    result: { how: "forfeited", winnerId: game[turn.other].id, loserId: game[turn.mover].id },
  });
  expect((await energyBook(t))[turn.other]).toEqual(PAID);

  // The draft is complete and nobody has started the match. Leaving the draft is no longer possible, so giving
  // up starts the match and forfeits it at once. Both forfeits at once leave one forfeit.
  const u = emptyGame();
  const unstarted = await drafted(u, { size: 2 });
  await expect(unstarted.luis.person.mutation(api.draft.leave, {})).rejects.toThrow("The draft is finished. Both teams are fixed.");
  const answer = await unstarted.luis.person.mutation(api.matches.forfeit, {});
  expect(answer).toMatchObject({
    status: "over",
    result: { how: "forfeited", winnerId: unstarted.tala.id, loserId: unstarted.luis.id, forfeitedBy: [{ playerId: unstarted.luis.id, reason: "gaveUp" }] },
  });
  expect(await energyBook(u)).toEqual({ tala: PAID, luis: HELD, mira: UNTOUCHED });
  expect(await allChallenges(u)).toEqual([]);
  const [row] = await allMatches(u);
  expect(row.battle.fighters).toHaveLength(4);
  expect(() => matchSchema.parse(row)).not.toThrow();
  await expect(unstarted.tala.person.mutation(api.matches.forfeit, {})).rejects.toThrow(MATCH_OVER);
  expect(await energyBook(u)).toEqual({ tala: PAID, luis: HELD, mira: UNTOUCHED });
});

test("a player whose drafted creature was released before the match starts forfeits it, and the other is paid (3.3)", async () => {
  const t = emptyGame();
  const game = await drafted(t, { size: 2 });
  const { tala, luis } = game;
  // A draft that was left waiting. Tala lets a creature she drafted go. Until someone starts the match nothing happens.
  await asIfStillWaiting(t);
  await release(t, game.teams.tala[1]);
  expect(await luis.person.query(api.matches.view, {})).toMatchObject({ status: "notStarted" });
  expect(await energyBook(t)).toEqual({ tala: HELD, luis: HELD, mira: UNTOUCHED });

  vi.setSystemTime(NOON + 30 * SECOND);
  const result = { how: "forfeited", winnerId: luis.id, loserId: tala.id, forfeitedBy: [{ playerId: tala.id, reason: "cannotField" }] };
  const answer = await tala.person.mutation(api.matches.start, {});
  expect(answer).toMatchObject({ status: "over", result });
  expect(await energyBook(t)).toEqual({ tala: HELD, luis: PAID, mira: UNTOUCHED });
  expect(await allChallenges(t)).toEqual([]);

  // The match is kept as the record of it. It never had a battle, so nothing was drawn and nothing happened.
  const [row] = await allMatches(t);
  expect(row).toMatchObject({ draftId: game.draftId, playerAId: tala.id, playerBId: luis.id, events: [], randomDraws: 0, result });
  expect(row.battle).toBeUndefined();
  expect(row.turnPlayerId).toBeUndefined();
  expect(() => matchSchema.parse(row)).not.toThrow();
  const over = { status: "over", matchId: answer.matchId, size: 2, wager: 20, creatures: [], turn: null, upcomingTurns: [], tieBreakOrder: [], events: [] };
  expect(await view(luis.person)).toMatchObject({ ...over, result: { ...result, youWon: true } });
  expect(await view(tala.person)).toMatchObject({ ...over, result: { ...result, youWon: false } });

  // Luis's screen may ask to start it a moment later. Nothing is started or paid twice.
  await expect(luis.person.mutation(api.matches.start, {})).rejects.toThrow(NOT_IN_A_MATCH);
  await expect(luis.person.mutation(api.matches.move, { skillId: PLAIN_ATTACK_ID, targetId: game.teams.tala[0] })).rejects.toThrow(MATCH_OVER);
  expect(await allMatches(t)).toEqual([row]);
  expect(await energyBook(t)).toEqual({ tala: HELD, luis: PAID, mira: UNTOUCHED });
  await luis.person.mutation(api.challenges.send, { playerId: tala.id, size: 1, wager: 0 });
});

test("a drafted creature the game can no longer read forfeits the same way, and when neither team can fight each gets their wager back", async () => {
  // A skill of Luis's drafted creature is taken out of the game between the draft and the match.
  const t = emptyGame();
  const game = await drafted(t, { size: 1 });
  await asIfStillWaiting(t);
  await t.run((ctx) => ctx.db.patch(game.teams.luis[0], { genes: UNKNOWN_GENES }));
  expect(await game.luis.person.mutation(api.matches.start, {})).toMatchObject({
    status: "over",
    result: { how: "forfeited", winnerId: game.tala.id, loserId: game.luis.id, forfeitedBy: [{ playerId: game.luis.id, reason: "cannotField" }] },
  });
  expect(await energyBook(t)).toEqual({ tala: PAID, luis: HELD, mira: UNTOUCHED });

  // A creature given away counts the same as one released: it is no longer theirs.
  const u = emptyGame();
  const given = await drafted(u, { size: 1 });
  await asIfStillWaiting(u);
  await u.run((ctx) => ctx.db.patch(given.teams.tala[0], { ownerId: given.mira.id }));
  expect(await given.luis.person.mutation(api.matches.start, {})).toMatchObject({ result: { winnerId: given.luis.id, loserId: given.tala.id } });

  // Neither can field their team: both forfeit at the same moment, nobody wins, and each gets their own wager back.
  const w = emptyGame();
  const neither = await drafted(w, { size: 3 });
  await asIfStillWaiting(w);
  await release(w, neither.teams.tala[2]);
  await release(w, neither.teams.luis[0]);
  const answer = await neither.tala.person.mutation(api.matches.start, {});
  expect(answer).toMatchObject({
    status: "over",
    result: {
      how: "forfeited",
      winnerId: null,
      loserId: null,
      forfeitedBy: [
        { playerId: neither.tala.id, reason: "cannotField" },
        { playerId: neither.luis.id, reason: "cannotField" },
      ],
    },
  });
  const back = { energy: 50, earned: ONE_TASK + 20, spent: 20 };
  expect(await energyBook(w)).toEqual({ tala: back, luis: back, mira: UNTOUCHED });
  expect(await allChallenges(w)).toEqual([]);
  expect(await view(neither.luis.person)).toMatchObject({ status: "over", result: { winnerId: null, youWon: null } });
  const [row] = await allMatches(w);
  expect(() => matchSchema.parse(row)).not.toThrow();
});

test("a creature released during a match fights on: the teams were fixed when the match started", async () => {
  const t = emptyGame();
  const game = await started(t, { size: 1 });
  await release(t, game.teams.tala[0]);
  const { result } = await play(game);
  expect(result).toMatchObject({ how: "played" });
  expect((await saved(t)).battle.fighters.map((fighter: { id: string }) => fighter.id)).toEqual([game.teams.tala[0], game.teams.luis[0]]);
});

test("winnings from a match that ends after the winner's daily reset land in their new day (2.6)", async () => {
  const t = emptyGame();
  const game = await started(t, { size: 1 });
  // Everyone resets at 03:00. The match is given up the next morning.
  vi.setSystemTime(Date.parse("2026-12-28T09:00:00+08:00"));
  await game.tala.person.mutation(api.matches.forfeit, {});

  const luisNow = (await players(t)).find((player) => player._id === game.luis.id)!;
  const days = await t.run((ctx) => ctx.db.query("playerDays").collect());
  // Yesterday's energy is gone, as at any reset. The 40 is today's, written down as earned today.
  expect(luisNow).toMatchObject({ energy: 40, day: "2026-12-28" });
  expect(days.filter((day) => day.playerId === game.luis.id).map(({ day, energyEarned, energySpent }) => ({ day, energyEarned, energySpent }))).toEqual([
    { day: "2026-12-27", energyEarned: ONE_TASK, energySpent: 20 },
    { day: "2026-12-28", energyEarned: 40, energySpent: 0 },
  ]);
});

test("a saved match says whose turn it is while going, who won once over, and has no battle only when a team could not fight", () => {
  const going = {
    draftId: "d", playerAId: "a", playerBId: "b", seed: 1, startedAt: NOON, battle: {}, events: [], randomDraws: 3,
    turnPlayerId: "a", turnBeganAt: NOON, timedOutInARow: { A: 0, B: 2 },
  };
  const { turnPlayerId, turnBeganAt, timedOutInARow, ...kept } = going;
  const result = { how: "played", winnerId: "a", loserId: "b", forfeitedBy: [], endedAt: NOON };
  const gaveUp = { how: "forfeited", winnerId: "a", loserId: "b", forfeitedBy: [{ playerId: "b", reason: "gaveUp" }], endedAt: NOON };
  const { battle, ...unfought } = kept;
  const couldNot = { ...gaveUp, forfeitedBy: [{ playerId: "b", reason: "cannotField" }] };
  const bothCouldNot = { how: "forfeited", winnerId: null, loserId: null, forfeitedBy: ["a", "b"].map((playerId) => ({ playerId, reason: "cannotField" })), endedAt: NOON };
  const timedOut = { ...gaveUp, forfeitedBy: [{ playerId: "b", reason: "timedOut" }] };
  for (const fine of [going, { ...kept, result }, { ...kept, result: gaveUp }, { ...kept, result: timedOut }, { ...unfought, result: couldNot }, { ...unfought, result: bothCouldNot }]) {
    expect(() => matchSchema.parse(fine)).not.toThrow();
  }
  expect(turnPlayerId).toBe("a");
  expect(turnBeganAt).toBe(NOON);
  expect(timedOutInARow).toEqual({ A: 0, B: 2 });
  expect(battle).toEqual({});

  for (const wrong of [
    // A match against yourself.
    { ...going, playerBId: "a" },
    // Going, but it does not say whose turn it is, when it began, or it is a third player's turn.
    kept,
    { ...kept, turnPlayerId: "a" },
    { ...going, turnPlayerId: "c" },
    // Going, but it does not say how many turns in a row each player has let time out, or a count is not a whole number from zero up.
    { ...kept, turnPlayerId: "a", turnBeganAt: NOON },
    { ...going, timedOutInARow: { A: 0 } },
    { ...going, timedOutInARow: { A: -1, B: 0 } },
    { ...going, timedOutInARow: { A: 0.5, B: 0 } },
    // Going with no battle.
    { ...unfought, turnPlayerId: "a", turnBeganAt: NOON, timedOutInARow },
    // Over, but still somebody's turn, or still counting timed-out turns.
    { ...going, result },
    { ...kept, timedOutInARow, result },
    // Played to the end with nobody winning, with a winner who also lost, or with a third player winning.
    { ...kept, result: { ...result, winnerId: null } },
    { ...kept, result: { ...result, loserId: "a" } },
    { ...kept, result: { ...result, winnerId: "c" } },
    // Played to the end, but somebody is said to have forfeited. Forfeited, but nobody is said to have.
    { ...kept, result: { ...result, forfeitedBy: [{ playerId: "b", reason: "gaveUp" }] } },
    { ...kept, result: { ...gaveUp, forfeitedBy: [] } },
    // The player who forfeited is said to have won, or forfeited twice, or is not in the match.
    { ...kept, result: { ...gaveUp, forfeitedBy: [{ playerId: "a", reason: "gaveUp" }] } },
    { ...kept, result: { ...gaveUp, forfeitedBy: [{ playerId: "b", reason: "gaveUp" }, { playerId: "b", reason: "gaveUp" }] } },
    { ...kept, result: { ...gaveUp, forfeitedBy: [{ playerId: "c", reason: "gaveUp" }] } },
    // Both forfeited, but one is said to have won.
    { ...unfought, result: { ...bothCouldNot, winnerId: "a", loserId: "b" } },
    // A team could not fight, but there is a battle. Or there is no battle although both teams could.
    { ...kept, result: couldNot },
    { ...unfought, result: gaveUp },
    // Timing out is a forfeit like any other: the player who timed out is the loser.
    { ...kept, result: { ...gaveUp, forfeitedBy: [{ playerId: "a", reason: "timedOut" }] } },
    // A reason that does not exist.
    { ...kept, result: { ...gaveUp, forfeitedBy: [{ playerId: "b", reason: "bored" }] } },
  ]) {
    expect(() => matchSchema.parse(wrong)).toThrow();
  }
});

describe("the turn timer (pvp.md section 1)", () => {
  /** How long a turn has, in milliseconds. */
  const TURN = MATCH_SETTINGS.turnSeconds * SECOND;
  const TURN_RAN_OUT = "Time ran out for this turn, so it is skipped.";

  /**
   * Lets this much time pass on the server, and waits for any of the server's timers that went off on the way.
   * Nobody asks the server anything meanwhile: no screen is open.
   */
  async function pass(t: Game, ms: number) {
    vi.advanceTimersByTime(ms);
    await t.finishInProgressScheduledFunctions();
  }
  /** Long enough for the turn being waited for to run out, and no longer than that one turn. */
  const outwait = (t: Game) => pass(t, TURN + SECOND);

  /** Every turn timer the server has set, oldest first: the turn it is for, when it goes off, and whether it has. */
  const timers = (t: Game) =>
    t.run(async (ctx) =>
      (await ctx.db.system.query("_scheduled_functions").collect())
        .filter((job) => job.name.includes("turnRanOut"))
        .map((job) => ({ turn: (job.args[0] as { turn: number }).turn, at: job.scheduledTime, state: job.state.kind })),
    );
  const timedOut = (events: BattleEvent[]) =>
    events.filter((event): event is Extract<BattleEvent, { type: "turnLost" }> => event.type === "turnLost" && event.reason === "timedOut");
  const sideOf = (game: Pick<InPlay, "playerA">, name: Name): DraftSide => (game.playerA === name ? "A" : "B");
  const count = (game: Pick<InPlay, "playerA">, tala: number, luis: number) =>
    game.playerA === "tala" ? { A: tala, B: luis } : { A: luis, B: tala };

  test("the last pick begins the match and sets a timer for the end of its first turn, with nobody pressing anything", async () => {
    const t = emptyGame();
    const game = await drafted(t, { size: 1 });
    const row = await saved(t);
    expect(row).toMatchObject({ draftId: game.draftId, playerAId: game.tala.id, playerBId: game.luis.id, seed: 20261227 });
    expect(row.result).toBeUndefined();
    expect(row.startedAt).toBe((await t.run((ctx) => ctx.db.get(game.draftId)))!.completedAt);
    for (const person of [game.tala.person, game.luis.person]) expect((await view(person)).status).toBe("going");
    expect(row.timedOutInARow).toEqual({ A: 0, B: 0 });
    expect(await timers(t)).toEqual([{ turn: row.battle.turnsStarted, at: row.turnBeganAt! + TURN, state: "pending" }]);
    // A screen that still asks to start it gets the same match, and sets no second timer.
    expect((await game.tala.person.mutation(api.matches.start, {})).matchId).toBe(row._id);
    expect(await allMatches(t)).toEqual([row]);
    expect(await timers(t)).toHaveLength(1);

    // If neither player ever comes back, the timer alone ends it: no wager can sit held for good.
    for (let turns = 0; turns < 12 && !(await saved(t)).result; turns += 1) await pass(t, TURN);
    expect((await saved(t)).result).toMatchObject({ how: "forfeited", forfeitedBy: [{ reason: "timedOut" }] });
    expect(await allChallenges(t)).toEqual([]);
  });

  /** What bringing a copy back does to the server's timers: none of those that were running are in it (#382). */
  const loseTimers = (t: Game) =>
    t.run(async (ctx) => {
      for (const job of await ctx.db.system.query("_scheduled_functions").collect()) if (job.state.kind === "pending") await ctx.scheduler.cancel(job._id);
    });

  test("a match in a copy that was brought back goes on, from the turn it was at", async () => {
    const t = emptyGame();
    const game = await started(t, { size: 1 });
    await loseTimers(t);
    // A day later, on the new database. Nothing ends the turn, and nobody can move any more.
    await pass(t, 24 * 60 * 60 * SECOND);
    const stuck = await turnOf(game);
    await expect(game[stuck.mover].person.mutation(api.matches.move, attack(stuck.view))).rejects.toThrow(TURN_RAN_OUT);

    expect(await t.mutation(internal.restore.startTimers, {})).toMatchObject({ matches: 1 });
    const { mover, view: shown } = await turnOf(game);
    expect(mover).toBe(stuck.mover);
    await game[mover].person.mutation(api.matches.move, attack(shown));
    // And the timer runs again: if both leave now, the match still ends.
    for (let turns = 0; turns < 12 && !(await saved(t)).result; turns += 1) await outwait(t);
    expect((await saved(t)).result).toBeDefined();
    // One that is over is left alone.
    expect(await t.mutation(internal.restore.startTimers, {})).toMatchObject({ matches: 0 });
  });

  test("starting the timers of a brought back copy twice changes nothing: the turn still lasts its full time and ends once", async () => {
    const t = emptyGame();
    await started(t, { size: 1 });
    await loseTimers(t);
    await pass(t, 24 * 60 * 60 * SECOND);
    await t.mutation(internal.restore.startTimers, {});
    await pass(t, 10 * SECOND);
    await t.mutation(internal.restore.startTimers, {});
    const { battle } = await saved(t);
    // The first timer goes off now, 10 seconds too early for the turn as it stands. It must not end it.
    await pass(t, TURN - 5 * SECOND);
    expect((await saved(t)).battle.turnsStarted).toBe(battle.turnsStarted);
    // Now the turn is over. Both timers are for it, and it is skipped once.
    await pass(t, 6 * SECOND);
    expect((await saved(t)).battle.turnsStarted).toBe(battle.turnsStarted + 1);
  });

  const endings: [string, (t: Game, game: InPlay) => Promise<unknown>][] = [
    ["one side is beaten", (_, game) => play(game)],
    ["a player gives up", (_, game) => game.luis.person.mutation(api.matches.forfeit, {})],
    [
      "both players close the game and the server's timer ends it",
      async (t) => {
        for (let turns = 0; turns < 12 && !(await saved(t)).result; turns += 1) await outwait(t);
      },
    ],
  ];
  test.each(endings)("neither player can walk or travel during a match, and both can as soon as %s (#377)", async (_, end) => {
    const t = emptyGame();
    const game = await started(t, { size: 1 });
    const both = [game.tala, game.luis];
    for (const player of both) expect(await tryToWalk(t, player)).toEqual(stoppedBy("match"));
    // Somebody else's match stops nobody.
    expect(await tryToWalk(t, game.mira)).toEqual(WALKS);

    await end(t, game);
    expect((await saved(t)).result).toBeDefined();
    for (const player of both) expect(await tryToWalk(t, player)).toEqual(WALKS);
  });

  test("each player is told when the turn ends, how long a turn is, and both counts of timed-out turns", async () => {
    const t = emptyGame();
    const game = await started(t, { size: 2 });
    const row = await saved(t);
    for (const person of [game.tala.person, game.luis.person]) {
      const shown = await view(person);
      expect(shown.turn).toMatchObject({ beganAt: row.turnBeganAt, endsAt: row.turnBeganAt! + TURN });
      expect(shown).toMatchObject({ turnSeconds: 30, timedOutTurnsToForfeit: 3, timedOutTurnsInARow: { A: 0, B: 0 } });
      expect(shown.turnSeconds).toBe(MATCH_SETTINGS.turnSeconds);
      expect(shown.timedOutTurnsToForfeit).toBe(MATCH_SETTINGS.timedOutTurnsToForfeit);
    }
    // The end is a moment by the server's clock, not a countdown: asking again later gives the same answer.
    const before = await view(game.tala.person);
    await pass(t, 10 * SECOND);
    expect(await view(game.tala.person)).toEqual(before);

    // Once the match is over there is no turn and nothing is being counted. The settings are still told.
    await game.tala.person.mutation(api.matches.forfeit, {});
    expect(await view(game.luis.person)).toMatchObject({ status: "over", turn: null, turnSeconds: 30, timedOutTurnsToForfeit: 3, timedOutTurnsInARow: null });
  });

  test("a turn that runs out of time is skipped by the server itself: an event says so, and the next creature is up", async () => {
    const t = emptyGame();
    const game = await started(t, { size: 2 });
    const turn = await turnOf(game);
    const skippedId = turn.view.turn!.creatureId;
    const before = await saved(t);

    // Just before the time is up nothing has happened.
    await pass(t, TURN - 2 * SECOND);
    expect(await saved(t)).toEqual(before);

    // Nobody asks the server anything. The time runs out, and the server skips the turn by itself.
    await pass(t, 3 * SECOND);
    const after = await saved(t);
    // The battle moved on exactly as the battle rules pass a turn: the skipped turn counts as a turn taken for
    // the turn order (the bars and the turns counted in the cycle are part of `battle`), and nothing was rolled.
    const expected = skipTurn(before.battle as Battle, MATCH_RULES);
    expect(after.battle).toEqual(expected.battle);
    expect(after.events).toEqual([...before.events, ...expected.events]);
    expect(after.events[before.events.length]).toEqual({ type: "turnLost", creatureId: skippedId, reason: "timedOut" });
    expect(after.randomDraws).toBe(before.randomDraws);
    expect(after.battle.movesPlayed).toBe(0);
    expect(after.battle.turnsStarted).toBe(before.battle.turnsStarted + 1);
    const taken = (row: typeof after) => row.battle.turnOrder.combatants.find((combatant: { id: string }) => combatant.id === skippedId).turnsTaken;
    expect(taken(after)).toBe(taken(before));
    expect(taken(after)).toBe(1);
    expect(after.result).toBeUndefined();
    expect(() => matchSchema.parse(after)).not.toThrow();

    // The player who was away has one timed-out turn. The other has none.
    expect(after.timedOutInARow).toEqual(turn.mover === "tala" ? count(game, 1, 0) : count(game, 0, 1));

    // The next creature is up, the one the screen was already showing as next, and its own turn has just begun.
    const shown = await view(game.tala.person);
    expect(shown.turn!.creatureId).toBe(turn.view.upcomingTurns[1]);
    expect(shown.turn!.creatureId).not.toBe(skippedId);
    expect(after.turnPlayerId).toBe(shown.turn!.yours ? game.tala.id : game.luis.id);
    expectAt(shown.turn!.beganAt, NOON + TURN + SECOND);
    expect(shown.turn!.endsAt).toBe(shown.turn!.beganAt + TURN);
    expect(shown.timedOutTurnsInARow).toEqual(after.timedOutInARow);
    // Both players are shown the skipped turn in the events they already watch.
    expect((await view(game.luis.person)).events).toEqual(shown.events);
    expect(timedOut(shown.events)).toEqual([{ type: "turnLost", creatureId: skippedId, reason: "timedOut" }]);

    // The new turn has its own timer. The old one has gone off, once.
    expect(await timers(t)).toEqual([
      { turn: before.battle.turnsStarted, at: before.turnBeganAt! + TURN, state: "success" },
      { turn: after.battle.turnsStarted, at: after.turnBeganAt! + TURN, state: "pending" },
    ]);
    // The wagers are still held: a skipped turn pays nobody.
    expect(await energyBook(t)).toEqual({ tala: HELD, luis: HELD, mira: UNTOUCHED });
  });

  test("three of one player's turns in a row timing out forfeits the match, and the other player is paid", async () => {
    const t = emptyGame();
    // Every made-up creature has the same Speed, so the seed alone decides the order of the six. With this one
    // the two players' turns come mixed together.
    const game = await started(t, { size: 3, wager: 20, playerA: "luis", seed: 1 });
    const { tala, luis } = game;
    // Tala is away. Luis plays every turn of his in good time.
    const skipped: string[] = [];
    let luisMovesBetween = 0;
    for (let turns = 0; turns < 30 && (await view(luis.person)).status === "going"; turns += 1) {
      const turn = await turnOf(game);
      if (turn.mover === "luis") {
        await luis.person.mutation(api.matches.move, attack(turn.view));
        if (skipped.length > 0) luisMovesBetween += 1;
        // The other player's move does not touch her count, and he has none of his own.
        expect((await view(luis.person)).timedOutTurnsInARow).toEqual(count(game, skipped.length, 0));
        continue;
      }
      skipped.push(turn.view.turn!.creatureId);
      await outwait(t);
      if (skipped.length < 3) expect((await view(tala.person)).timedOutTurnsInARow).toEqual(count(game, skipped.length, 0));
    }
    // The count is the player's, across all her creatures: the three turns were not one creature's.
    expect(skipped).toHaveLength(3);
    expect(new Set(skipped).size).toBeGreaterThan(1);
    expect(luisMovesBetween).toBeGreaterThan(0);

    const result = { how: "forfeited", winnerId: luis.id, loserId: tala.id, forfeitedBy: [{ playerId: tala.id, reason: "timedOut" }] };
    const kept = await saved(t);
    expect(kept.result).toMatchObject(result);
    expect(() => matchSchema.parse(kept)).not.toThrow();
    // Two turns were skipped. The third ended the match where it stood: nobody won the battle itself.
    expect(timedOut(kept.events).map((event) => event.creatureId)).toEqual(skipped.slice(0, 2));
    expect(kept.battle.winner).toBeNull();
    expect(kept.battle.actorId).toBe(skipped[2]);
    expect(kept.turnPlayerId).toBeUndefined();
    expect(kept.timedOutInARow).toBeUndefined();

    // Paid exactly as any forfeit is: both wagers to the other player, and the challenge ended.
    expect(await energyBook(t)).toEqual({ tala: HELD, luis: PAID, mira: UNTOUCHED });
    expect(await allChallenges(t)).toEqual([]);
    expect(await view(luis.person)).toMatchObject({ status: "over", turn: null, timedOutTurnsInARow: null, result: { ...result, youWon: true } });
    expect(await view(tala.person)).toMatchObject({ status: "over", turn: null, result: { ...result, youWon: false } });
    await luis.person.mutation(api.challenges.send, { playerId: tala.id, size: 1, wager: 0 });

    // Nothing more happens to it, however long it is left.
    const book = await energyBook(t);
    await pass(t, 10 * TURN);
    expect(await saved(t)).toEqual(kept);
    expect(await energyBook(t)).toEqual(book);
    expect((await timers(t)).every((timer) => timer.state === "success")).toBe(true);
  });

  test("one real move sets a player's count back to zero, and a refused move does not", async () => {
    const t = emptyGame();
    const game = await started(t, { size: 3 });
    const { tala, luis } = game;
    // What Tala does on each of her turns. Luis always plays.
    const plan = ["away", "away", "move", "away", "away", "move"] as const;
    const counts: number[] = [];
    let hers = 0;
    while (hers < plan.length) {
      const turn = await turnOf(game);
      if (turn.mover === "luis") {
        await luis.person.mutation(api.matches.move, attack(turn.view));
        continue;
      }
      if (hers === 1) {
        // A move the rules refuse saves nothing, so it does not count as a real move.
        await expect(tala.person.mutation(api.matches.move, { skillId: "placeholder-blue-arms-1" })).rejects.toThrow("Your creature does not have that skill.");
        expect((await view(tala.person)).timedOutTurnsInARow).toEqual(count(game, 1, 0));
      }
      if (plan[hers] === "away") await outwait(t);
      else await tala.person.mutation(api.matches.move, attack(turn.view));
      counts.push((await view(tala.person)).timedOutTurnsInARow![sideOf(game, "tala")]);
      hers += 1;
    }
    expect(counts).toEqual([1, 2, 0, 1, 2, 0]);
    // Four of her turns timed out, never three in a row: the match is still going and nobody has been paid.
    const row = await saved(t);
    expect(row.result).toBeUndefined();
    expect(timedOut(row.events)).toHaveLength(4);
    expect(row.timedOutInARow).toEqual({ A: 0, B: 0 });
    expect(await energyBook(t)).toEqual({ tala: HELD, luis: HELD, mira: UNTOUCHED });
  });

  test.each([
    { size: 1, playerA: "tala" },
    { size: 1, playerA: "luis" },
    { size: 2, playerA: "luis" },
    { size: 3, playerA: "tala" },
  ] as const)("when both players are away in a $size against $size, whoever reaches three first forfeits (A is $playerA)", async ({ size, playerA }) => {
    const t = emptyGame();
    const game = await started(t, { size, playerA });
    // Nobody ever moves. Each turn runs out in its turn, and the server skips it by itself.
    const order: Name[] = [];
    for (let turns = 0; turns < 10 && (await view(game.tala.person)).status === "going"; turns += 1) {
      order.push((await turnOf(game)).mover);
      await outwait(t);
    }
    // Whose third timed-out turn came first?
    const third = (name: Name) => order.map((mover, index) => (mover === name ? index : -1)).filter((index) => index >= 0)[2] ?? Infinity;
    const loser: Name = third("tala") < third("luis") ? "tala" : "luis";
    const winner: Name = loser === "tala" ? "luis" : "tala";
    // The match ended on that very turn, and the other player had not reached three.
    expect(order.at(-1)).toBe(loser);
    expect(order.filter((mover) => mover === loser)).toHaveLength(3);
    expect(order.filter((mover) => mover === winner).length).toBeLessThan(3);

    const kept = await saved(t);
    expect(kept.result).toMatchObject({
      how: "forfeited",
      winnerId: game[winner].id,
      loserId: game[loser].id,
      forfeitedBy: [{ playerId: game[loser].id, reason: "timedOut" }],
    });
    expectAt(kept.result!.endedAt, NOON + order.length * (TURN + SECOND));
    // Nobody played a move: every turn before the last was skipped.
    expect((kept.events as BattleEvent[]).some((event) => event.type === "skillUsed")).toBe(false);
    expect(timedOut(kept.events)).toHaveLength(order.length - 1);
    const book = await energyBook(t);
    expect(book[winner]).toEqual(PAID);
    expect(book[loser]).toEqual(HELD);
    expect(await allChallenges(t)).toEqual([]);
  });

  test("an old timer that goes off after the player already moved does nothing", async () => {
    const t = emptyGame();
    const game = await started(t, { size: 2 });
    const first = await turnOf(game);
    // The player moves ten seconds into the turn. The timer set for that turn is still waiting.
    await pass(t, 10 * SECOND);
    await game[first.mover].person.mutation(api.matches.move, attack(first.view));
    const moved = await saved(t);
    expect((await timers(t)).map((timer) => timer.state)).toEqual(["pending", "pending"]);

    // Thirty seconds after the first turn began the old timer goes off. The turn it was for is over, so nothing changes.
    await pass(t, TURN - 10 * SECOND + SECOND);
    expect((await timers(t)).map((timer) => timer.state)).toEqual(["success", "pending"]);
    expect(await saved(t)).toEqual(moved);
    expect(timedOut(moved.events)).toEqual([]);
    expect(moved.timedOutInARow).toEqual({ A: 0, B: 0 });

    // The second turn still has its own full thirty seconds, and is skipped when they are up.
    const second = await turnOf(game);
    await pass(t, 8 * SECOND);
    expect(await saved(t)).toEqual(moved);
    await pass(t, 2 * SECOND);
    const after = await saved(t);
    expect(timedOut(after.events)).toEqual([{ type: "turnLost", creatureId: second.view.turn!.creatureId, reason: "timedOut" }]);
    expect(after.timedOutInARow).toEqual(second.mover === "tala" ? count(game, 1, 0) : count(game, 0, 1));
  });

  test("a move sent after the time has run out is refused even before the timer has gone off, and the timer still skips the turn", async () => {
    const t = emptyGame();
    const game = await started(t, { size: 2 });
    const turn = await turnOf(game);
    const mover = game[turn.mover].person;
    // A move one second before the end is in time. (It is not sent here: this turn is to run out.)
    // Each player already has one timed-out turn, so that a wrongly counted move would show.
    await t.run((ctx) => ctx.db.patch(game.matchId, { timedOutInARow: { A: 1, B: 1 } }));
    const before = await saved(t);

    // The server's clock passes the end of the turn, but its timer has not gone off yet.
    vi.setSystemTime(NOON + TURN + SECOND);
    expect((await timers(t)).map((timer) => timer.state)).toEqual(["pending"]);
    await expect(mover.mutation(api.matches.move, attack(turn.view))).rejects.toThrow(TURN_RAN_OUT);
    // The other player is still told whose turn it is, as ever.
    await expect(game[turn.other].person.mutation(api.matches.move, attack(turn.view))).rejects.toThrow(`It is ${turn.mover}'s creature's turn.`);
    // The refusal saved nothing: no move was played, the turn was not skipped, and no count changed.
    expect(await saved(t)).toEqual(before);

    // The timer goes off, late, and skips the turn. The late call did not count as a real move.
    await outwait(t);
    const after = await saved(t);
    expect(timedOut(after.events)).toEqual([{ type: "turnLost", creatureId: turn.view.turn!.creatureId, reason: "timedOut" }]);
    expect((after.events as BattleEvent[]).some((event) => event.type === "skillUsed")).toBe(false);
    expect(after.timedOutInARow).toEqual(turn.mover === "tala" ? count(game, 2, 1) : count(game, 1, 2));
    expect((await timers(t)).map((timer) => timer.state)).toEqual(["success", "pending"]);
  });

  test("a move sent in the last second of a turn is played", async () => {
    const t = emptyGame();
    const game = await started(t, { size: 2 });
    const turn = await turnOf(game);
    await pass(t, TURN - 2 * SECOND);
    const answer = await game[turn.mover].person.mutation(api.matches.move, attack(turn.view));
    expect(answer.events[0]).toMatchObject({ type: "skillUsed", byId: turn.view.turn!.creatureId });
    expect(timedOut((await saved(t)).events)).toEqual([]);
  });

  test("a move chosen for a turn that is over is not played for the next one: it came late over a bad line, or from a second tab", async () => {
    const t = emptyGame();
    const game = await started(t, { size: 1 });
    const chosen = await turnOf(game);
    const late = { ...attack(chosen.view), seen: chosen.view.eventCount };
    await outwait(t);
    const other = await turnOf(game);
    expect(other.mover).not.toBe(chosen.mover);
    await game[other.mover].person.mutation(api.matches.move, { ...attack(other.view), seen: other.view.eventCount });
    // The same creature's turn again, and the same skill would be fine. But it was chosen for another moment.
    const again = await turnOf(game);
    expect(again.mover).toBe(chosen.mover);
    const before = await saved(t);
    await expect(game[again.mover].person.mutation(api.matches.move, late)).rejects.toThrow("That turn is over already.");
    expect(await saved(t)).toEqual(before);
    const answer = await game[again.mover].person.mutation(api.matches.move, { ...attack(again.view), seen: again.view.eventCount });
    expect(answer.eventsFrom).toBe(again.view.eventCount);
  });

  test("a timer that goes off after the match has ended does nothing", async () => {
    const t = emptyGame();
    const game = await started(t, { size: 2 });
    await pass(t, 5 * SECOND);
    await game.tala.person.mutation(api.matches.forfeit, {});
    const kept = await saved(t);
    const book = await energyBook(t);
    expect((await timers(t)).map((timer) => timer.state)).toEqual(["pending"]);

    await pass(t, 10 * TURN);
    expect((await timers(t)).map((timer) => timer.state)).toEqual(["success"]);
    expect(await saved(t)).toEqual(kept);
    expect(kept.result).toMatchObject({ how: "forfeited", forfeitedBy: [{ playerId: game.tala.id, reason: "gaveUp" }] });
    expect(await energyBook(t)).toEqual(book);
  });

  test("a match given up before it was started leaves a timer that does nothing", async () => {
    const t = emptyGame();
    const game = await drafted(t, { size: 1 });
    await game.luis.person.mutation(api.matches.forfeit, {});
    const kept = await saved(t);
    const book = await energyBook(t);
    await pass(t, 10 * TURN);
    expect(await saved(t)).toEqual(kept);
    expect(await energyBook(t)).toEqual(book);
  });

  test("a timer is only ever right about its own turn: early, for another turn, or for no match, it skips nothing", async () => {
    const t = emptyGame();
    const game = await started(t, { size: 2 });
    const before = await saved(t);
    const turn = before.battle.turnsStarted as number;

    // For the right turn but before its time: the turn is not skipped, and a timer is set again for the right moment.
    await pass(t, 5 * SECOND);
    await t.mutation(internal.matchTimer.turnRanOut, { matchId: game.matchId, turn });
    expect(await saved(t)).toEqual(before);
    expect(await timers(t)).toEqual([
      { turn, at: before.turnBeganAt! + TURN, state: "pending" },
      { turn, at: before.turnBeganAt! + TURN, state: "pending" },
    ]);
    // When the time is up the turn is skipped once, not twice: the second timer finds a later turn and does nothing.
    await pass(t, TURN);
    await pass(t, SECOND);
    const after = await saved(t);
    expect(timedOut(after.events)).toHaveLength(1);
    expect(after.timedOutInARow!.A + after.timedOutInARow!.B).toBe(1);
    expect((await timers(t)).map((timer) => timer.state)).toEqual(["success", "success", "pending"]);

    // For a turn that is not the one being waited for, the one before it or the one after, even when the turn
    // being waited for has itself run out on the clock: that turn's own timer skips it, and nothing else does.
    vi.setSystemTime(after.turnBeganAt! + TURN + SECOND);
    await t.mutation(internal.matchTimer.turnRanOut, { matchId: game.matchId, turn });
    await t.mutation(internal.matchTimer.turnRanOut, { matchId: game.matchId, turn: after.battle.turnsStarted + 1 });
    expect(await saved(t)).toEqual(after);
    expect(await timers(t)).toHaveLength(3);

    // For a match that is no longer there.
    await t.run((ctx) => ctx.db.delete(game.matchId));
    await t.mutation(internal.matchTimer.turnRanOut, { matchId: game.matchId, turn: after.battle.turnsStarted });
    await pass(t, 10 * TURN);
    expect(await allMatches(t)).toEqual([]);
  });

  test("a match played normally to a win has no skipped turn, and none of its timers changes anything afterwards", async () => {
    const t = emptyGame();
    const game = await started(t, { size: 2, wager: 20 });
    // Every move is sent five seconds into its turn.
    const moves: Name[] = [];
    for (let turns = 0; turns < 400 && (await view(game.tala.person)).status === "going"; turns += 1) {
      const turn = await turnOf(game);
      await pass(t, 5 * SECOND);
      await game[turn.mover].person.mutation(api.matches.move, attack(turn.view));
      moves.push(turn.mover);
    }
    const kept = await saved(t);
    expect(kept.result).toMatchObject({ how: "played", forfeitedBy: [] });
    expect(timedOut(kept.events)).toEqual([]);
    expect((kept.events as BattleEvent[]).filter((event) => event.type === "skillUsed")).toHaveLength(moves.length);
    const book = await energyBook(t);
    const winner: Name = kept.result!.winnerId === game.tala.id ? "tala" : "luis";
    expect(book[winner]).toEqual(PAID);

    // A timer was set for every turn that had to be waited for. Some went off during the match, after their turn was over.
    const set = await timers(t);
    expect(set.length).toBeGreaterThanOrEqual(moves.length);
    expect(set.some((timer) => timer.state === "pending")).toBe(true);

    // Every timer left goes off, and nothing changes: the match, the energy and the ended challenge are as they were.
    await t.finishAllScheduledFunctions(vi.runAllTimers);
    await pass(t, 10 * TURN);
    const done = await timers(t);
    expect(done).toHaveLength(set.length);
    expect(done.every((timer) => timer.state === "success")).toBe(true);
    expect(await saved(t)).toEqual(kept);
    expect(await energyBook(t)).toEqual(book);
    expect(await allChallenges(t)).toEqual([]);
  });
});

test("a skill a player has not discovered never reaches their browser, at any step of a match (#197)", async () => {
  const t = emptyGame();
  // Tala's creatures are red, one with an EX tail; Luis's are blue. Neither knows any skill of the other's.
  const exTail = genes("red", { tail: { skillId: "placeholder-red-tail-1", ex: true, exPoints: 100 } });
  const game = await drafted(t, { size: 3, talaTeam: [exTail, "red", "red"] });
  const skills = new Map(TEST_CLASSES.flatMap((one) => one.skills).map((skill) => [skill.id, skill]));
  const team = { tala: game.tala.team, luis: game.luis.team };
  const other = { tala: "luis", luis: "tala" } as const;
  const usedSoFar = async () =>
    new Set((((await allMatches(t))[0]?.events ?? []) as BattleEvent[]).flatMap((event) => (event.type === "skillUsed" ? [`${event.skillId} ${event.ex}`] : [])));

  let hiddenChecked = 0;
  // Read once after each step, not before each check: reading the whole match again is what takes the time.
  let used = await usedSoFar();
  /** Checks one answer sent to one player's browser, whatever it is, against what has been used so far. */
  const check = (viewer: Name, answer: unknown) => {
    const text = JSON.stringify(answer);
    expect(text).not.toContain("strongerIf");
    for (const gene of team[other[viewer]].flatMap((one) => BODY_PARTS.map((part) => one[part]))) {
      if (used.has(`${gene.skillId} true`) || used.has(`${gene.skillId} false`)) continue;
      expect(text).not.toContain(gene.skillId);
      expect(text).not.toContain(skills.get(gene.skillId)!.name);
      expect(text).not.toContain(skills.get(gene.skillId)!.description);
      expect(text).not.toContain(skills.get(gene.skillId)!.exDescription);
      hiddenChecked += 1;
    }
  };
  /**
   * What a browser is sent about the match and the draft, and with `all` everything else it can ask for about
   * the players. The rest hardly changes from move to move, so it is asked for less often to keep this quick.
   */
  const checkViews = async ({ all }: { all: boolean }) => {
    for (const viewer of ["tala", "luis"] as const) {
      const { person } = game[viewer];
      check(viewer, await person.query(api.draft.mine, {}));
      if (all) {
        check(viewer, await person.query(api.challenges.mine, {}));
        check(viewer, await person.query(api.challenges.challengeable, {}));
        check(viewer, await person.query(api.record.mine, {}));
        check(viewer, await person.query(api.record.ofPlayer, { playerId: game[other[viewer]].id }));
        check(viewer, await person.query(api.tournaments.current, {}));
        check(viewer, await person.query(api.creatures.list, {}));
        check(viewer, await person.query(api.players.me, {}));
      }
      // Each card of the other player's is exactly the real one once that version has been used, and until then
      // exactly a "?" card. A player's own creatures never show a "?".
      const shown = (await person.query(api.matches.view, {})) as MatchView;
      check(viewer, shown);
      if (shown.status === "notStarted") continue;
      for (const creature of shown.creatures) {
        const place = game.teams[creature.yours ? viewer : other[viewer]].indexOf(creature.id as Id<"creatures">);
        const own = team[creature.yours ? viewer : other[viewer]][place];
        creature.skills.forEach((card, index) => {
          const part = BODY_PARTS[index];
          const { skillId, ex } = own[part];
          if (creature.yours || used.has(`${skillId} ${ex}`)) expect(card).toMatchObject({ skillId, ex, part, name: skills.get(skillId)!.name });
          else {
            const { classId, rare } = skills.get(skillId)!;
            expect(card).toEqual({ hidden: true, key: `hidden:${creature.id}:${part}`, part, partVisual: { part, classId, rare } });
          }
        });
      }
    }
  };

  await checkViews({ all: true });
  // Each turn uses a different one of the moves allowed, so that skills are discovered through the match.
  for (let turn = 0; turn < 400 && (await view(game.tala.person)).status === "going"; turn += 1) {
    const { mover, view: shown } = await turnOf(game);
    const moves = shown.turn!.moves!;
    const chosen = moves[turn % moves.length];
    const answer = await game[mover].person.mutation(api.matches.move, { skillId: chosen.skillId, targetId: chosen.targets?.[0] });
    used = await usedSoFar();
    check(mover, answer);
    // The move just used is in the answer by its own id: it is discovered the moment it is used.
    expect(answer.events).toContainEqual(expect.objectContaining({ type: "skillUsed", skillId: chosen.skillId }));
    await checkViews({ all: turn % 10 === 0 });
  }
  await checkViews({ all: true });
  expect((await view(game.tala.person)).status).toBe("over");
  // The test is only worth something if there was a lot to hide, and if some of it was discovered on the way.
  expect(hiddenChecked).toBeGreaterThan(200);
  expect([...used].filter((used) => used.includes("placeholder-")).length).toBeGreaterThan(5);
}, 30_000);

test("both players see the name a creature has now beside its class, in a match saved before it had one", async () => {
  const t = emptyGame();
  const { tala, luis } = await drafted(t, { size: 1 });
  const shown = async (person: Person) => ((await person.query(api.matches.view, {})) as Started).creatures.map(({ name, className }) => ({ name, className }));
  const unnamed = [{ className: "Placeholder Red" }, { className: "Placeholder Blue" }];
  expect(await shown(luis.person)).toEqual(unnamed);

  await tala.person.mutation(api.creatures.rename, { creatureId: tala.creatures[0], name: "Mossy" });
  const named = [{ name: "Mossy", className: "Placeholder Red" }, unnamed[1]];
  expect(await shown(tala.person)).toEqual(named);
  expect(await shown(luis.person)).toEqual(named);
});
