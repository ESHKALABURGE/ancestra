// @vitest-environment edge-runtime
import { afterEach, beforeEach, expect, test, vi } from "vitest";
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
import { classAndStats, STARTING_CREATURE_STAT_SETTINGS } from "../packages/game-rules/src/creature/class-and-stats.ts";
import { orderFor, type DraftSide } from "../packages/game-rules/src/pvp/draft.ts";
import { seededRandom } from "../packages/game-rules/src/random.ts";
import { api } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { rulesForFight, UPCOMING_TURNS_SENT } from "./battles";
import { DRAFT_SETTINGS } from "./draftSettings";
import { MATCH_RULES, matchInPlay, type MatchView } from "./matches";
import { matchSchema } from "./matchShape";
import { TEST_CLASSES, TEST_EX_EXTRA_STRENGTH } from "./test.classes";
import { emptyGame, newPlayer } from "./test.setup";

// The real class list is empty until Jason's first class is merged, so these tests use the made-up classes.
vi.mock("./classes", async () => ({ CLASSES: (await import("./test.classes")).TEST_CLASSES }));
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

beforeEach(() => void vi.useFakeTimers({ now: NOON, toFake: ["Date"] }));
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
 * A new player with three creatures, who has ticked one real task (20 energy, written down as earned) and then
 * been given 50 energy. `creatures` are their creatures, oldest first. Each is one colour, or its own genes.
 */
async function contender(t: Game, name: string, team: (Colour | Genes)[]) {
  const person = await newPlayer(t, name);
  await person.mutation(api.tasks.tick, { taskId: "sample-running" });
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
 * and both draft their creatures oldest first, in the order the size asks for. The draft is complete and
 * nobody has started the match. `teams` are each player's picks, in pick order.
 */
async function drafted(t: Game, { size = 3, wager = 20, playerA = "tala", talaTeam, luisTeam }: SetUp = {}) {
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
  for (const side of order === "together" ? (["A", "B"] as const) : order) {
    await bySide[side].person.mutation(api.draft.pick, { creatureId: bySide[side].creatures[picked[side]] });
    picked[side] += 1;
  }
  const teams = { tala: tala.creatures.slice(0, size), luis: luis.creatures.slice(0, size) };
  return { t, tala, luis, mira, challengeId, draftId, teams, playerA, bySide };
}

/** The same, with the match started by Tala. The seed is what the server's own dice gave: here, a known number. */
async function started(t: Game, setUp: SetUp = {}) {
  const game = await drafted(t, setUp);
  vi.spyOn(Math, "random").mockReturnValue((setUp.seed ?? 20261227) / 2 ** 32);
  const { matchId } = await game.tala.person.mutation(api.matches.start, {});
  return { ...game, matchId };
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
// Everyone earned 20 from one task and was then given 50 energy. Tala and Luis each had 20 held at acceptance.
const HELD = { energy: 30, earned: 20, spent: 20 };
const UNTOUCHED = { energy: 50, earned: 20, spent: 0 };
/** The winner of a match with 20 wagered: their own 20 back and the loser's 20, written down as earned. */
const PAID = { energy: 70, earned: 60, spent: 20 };

/** Creature ids are different in every game, so they are swapped for the creature's side and place in its team. */
const byPlace = (fighterIds: string[], size: number, text: string) =>
  fighterIds.reduce((all, id, index) => all.replaceAll(id, `${index < size ? "A" : "B"}-${(index % size) + 1}`), text);

test("a 1v1 match, from a complete draft to a win: the wagers are paid and both players can challenge again", async () => {
  const t = emptyGame();
  const game = await drafted(t, { size: 1, wager: 20 });
  const { tala, luis, mira } = game;

  // The draft is complete and nobody has started the match: both are told so, and nothing is saved.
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
  expectAt(row.turnBeganAt, NOON + 10 * SECOND);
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
  expect(first.creatures[0]).toMatchObject({ health: 100, fullHealth: 100, defeated: false, effects: [] });
  expect(first.upcomingTurns).toHaveLength(UPCOMING_TURNS_SENT);
  expect(first.upcomingTurns[0]).toBe(first.turn!.creatureId);
  expect([...first.tieBreakOrder].sort()).toEqual([game.teams.tala[0], game.teams.luis[0]].sort());
  expect(await view(luis.person)).toMatchObject({ youAre: "B", opponent: { displayName: "tala" }, wager: 20 });

  // Both wagers are still held while the match is going, and both players still count as in a match.
  expect(await energyBook(t)).toEqual({ tala: HELD, luis: HELD, mira: UNTOUCHED });
  await expect(mira.person.mutation(api.challenges.send, { playerId: tala.id, size: 1, wager: 0 })).rejects.toThrow("tala is in a match right now.");

  vi.setSystemTime(NOON + 5 * 60 * SECOND);
  const { result } = await play(game);
  expect(result).toMatchObject({ how: "played", forfeitedBy: [] });
  const winner = result!.winnerId === tala.id ? tala : luis;
  const loser = winner === tala ? luis : tala;
  expect(result!.loserId).toBe(loser.id);
  expectAt(result!.endedAt, NOON + 5 * 60 * SECOND);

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
  expect(book[winner]).toEqual({ energy: 50 + wager, earned: 20 + 2 * wager, spent: wager });
  expect(book[loser]).toEqual({ energy: 50 - wager, earned: 20, spent: wager });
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
      creatures: creatures.map(({ yours, skills, ...rest }) => rest),
      upcomingTurns,
      tieBreakOrder,
      events,
      eventCount,
    });
    expect(shared(before)).toEqual(shared(moverBefore));
    expect(before.turn).toMatchObject({ creatureId: moverBefore.turn!.creatureId, yours: false, moves: null });
    expect(moverBefore.turn!.yours).toBe(true);

    vi.setSystemTime(NOON + (30 + moves * 10) * SECOND);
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
    expectAt(after.turn!.beganAt, NOON + (30 + moves * 10) * SECOND);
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

    // The mover is sent every ready skill and the plain attack, each with who it may be aimed at.
    const actor = turn.view.creatures.find((creature) => creature.id === turn.view.turn!.creatureId)!;
    const ready = actor.skills.filter((skill) => skill.waitTurns === 0).map((skill) => skill.skillId);
    expect(turn.view.turn!.moves!.map((move) => move.skillId)).toEqual([...ready, PLAIN_ATTACK_ID]);
    expect(forMover).toContain('"targets"');
    // The other player is sent no move and no target at all.
    expect(forOther).not.toContain('"targets"');
    expect(forOther).toContain('"moves":null');
    expect(forOther).not.toContain("Plain attack");

    // Each is sent all five skills of every creature, as the draft showed them, but the waits of their own only.
    for (const shown of [turn.view, await view(game[turn.other].person)]) {
      for (const creature of shown.creatures) {
        expect(creature.skills.map((skill) => skill.part)).toEqual([...BODY_PARTS]);
        expect(creature.skills.every((skill) => (creature.yours ? typeof skill.waitTurns === "number" : skill.waitTurns === null))).toBe(true);
        expect(Object.keys(creature).sort()).toEqual(
          ["className", "classId", "defeated", "effects", "fullHealth", "health", "id", "side", "skills", "yours"].sort(),
        );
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

  // The waits apply as in any battle: the made-up Stun waits five of the creature's own turns after it is used.
  await move("placeholder-red-crown-1", theirs);
  // The stunned creature loses its turn, so the same player moves again at once: two turns in a row.
  const next = await turnOf(game);
  expect(next.mover).toBe(turn.mover);
  expect(next.view.events.some((event) => event.type === "turnLost" && event.creatureId === theirs)).toBe(true);
  const stun = next.view.creatures.find((creature) => creature.id === mine)!.skills.find((skill) => skill.part === "crown")!;
  expect(stun).toMatchObject({ skillId: "placeholder-red-crown-1", waitTurns: STARTING_BATTLE_RULES.settings.waits.stun });
  expect(next.view.turn!.moves!.map((one) => one.skillId)).not.toContain("placeholder-red-crown-1");
  await expect(move("placeholder-red-crown-1", theirs)).rejects.toThrow("That skill is not ready yet.");
  // The other player is not told how long it still waits.
  const forOther = await view(game[turn.other].person);
  expect(forOther.creatures.find((creature) => creature.id === mine)!.skills.map((skill) => skill.waitTurns)).toEqual([null, null, null, null, null]);
});

test("a match uses the one set of starting rules: an EX skill fights as its EX version, and both players are shown it", async () => {
  expect(MATCH_RULES).toBe(STARTING_BATTLE_RULES);

  const exArms = genes("red", { arms: { skillId: "placeholder-red-arms-1", ex: true, exPoints: 100 } });
  const t = emptyGame();
  const game = await started(t, { size: 1, talaTeam: [exArms, "red", "red"], luisTeam: ["red", "red", "red"] });
  const plainStrength = 30;
  const shownTo = async (person: Person) =>
    (await view(person)).creatures.map((creature) => creature.skills.find((skill) => skill.part === "arms")!);
  // Luis is shown Tala's creature's five skills as the draft showed them, the EX one as EX.
  for (const person of [game.tala.person, game.luis.person]) {
    expect(await shownTo(person)).toMatchObject([
      { skillId: "placeholder-red-arms-1", name: "Placeholder Red Arms 1", ex: true, target: "oneEnemy", effects: [{ effect: "strike", strength: plainStrength + TEST_EX_EXTRA_STRENGTH }] },
      { skillId: "placeholder-red-arms-1", ex: false, effects: [{ effect: "strike", strength: plainStrength }] },
    ]);
  }

  // The two creatures are the same but for the EX gene, so the EX hit is the bigger one.
  await play(game, attack, 2);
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
  const discoveredBefore = (await players(t)).map((player) => player.discovered);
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
  expect((await players(t)).map((player) => player.discovered)).toEqual(discoveredBefore);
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
  // Tala lets a creature she drafted go after the last pick. Until someone starts the match nothing happens.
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
  await t.run((ctx) => ctx.db.patch(game.teams.luis[0], { genes: UNKNOWN_GENES }));
  expect(await game.luis.person.mutation(api.matches.start, {})).toMatchObject({
    status: "over",
    result: { how: "forfeited", winnerId: game.tala.id, loserId: game.luis.id, forfeitedBy: [{ playerId: game.luis.id, reason: "cannotField" }] },
  });
  expect(await energyBook(t)).toEqual({ tala: PAID, luis: HELD, mira: UNTOUCHED });

  // A creature given away counts the same as one released: it is no longer theirs.
  const u = emptyGame();
  const given = await drafted(u, { size: 1 });
  await u.run((ctx) => ctx.db.patch(given.teams.tala[0], { ownerId: given.mira.id }));
  expect(await given.luis.person.mutation(api.matches.start, {})).toMatchObject({ result: { winnerId: given.luis.id, loserId: given.tala.id } });

  // Neither can field their team: both forfeit at the same moment, nobody wins, and each gets their own wager back.
  const w = emptyGame();
  const neither = await drafted(w, { size: 3 });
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
  const back = { energy: 50, earned: 40, spent: 20 };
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
    { day: "2026-12-27", energyEarned: 20, energySpent: 20 },
    { day: "2026-12-28", energyEarned: 40, energySpent: 0 },
  ]);
});

test("a saved match says whose turn it is while going, who won once over, and has no battle only when a team could not fight", () => {
  const going = { draftId: "d", playerAId: "a", playerBId: "b", seed: 1, startedAt: NOON, battle: {}, events: [], randomDraws: 3, turnPlayerId: "a", turnBeganAt: NOON };
  const { turnPlayerId, turnBeganAt, ...kept } = going;
  const result = { how: "played", winnerId: "a", loserId: "b", forfeitedBy: [], endedAt: NOON };
  const gaveUp = { how: "forfeited", winnerId: "a", loserId: "b", forfeitedBy: [{ playerId: "b", reason: "gaveUp" }], endedAt: NOON };
  const { battle, ...unfought } = kept;
  const couldNot = { ...gaveUp, forfeitedBy: [{ playerId: "b", reason: "cannotField" }] };
  const bothCouldNot = { how: "forfeited", winnerId: null, loserId: null, forfeitedBy: ["a", "b"].map((playerId) => ({ playerId, reason: "cannotField" })), endedAt: NOON };
  for (const fine of [going, { ...kept, result }, { ...kept, result: gaveUp }, { ...unfought, result: couldNot }, { ...unfought, result: bothCouldNot }]) {
    expect(() => matchSchema.parse(fine)).not.toThrow();
  }
  expect(turnPlayerId).toBe("a");
  expect(turnBeganAt).toBe(NOON);
  expect(battle).toEqual({});

  for (const wrong of [
    // A match against yourself.
    { ...going, playerBId: "a" },
    // Going, but it does not say whose turn it is, when it began, or it is a third player's turn.
    kept,
    { ...kept, turnPlayerId: "a" },
    { ...going, turnPlayerId: "c" },
    // Going with no battle.
    { ...unfought, turnPlayerId: "a", turnBeganAt: NOON },
    // Over, but still somebody's turn.
    { ...going, result },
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
    // A reason that does not exist.
    { ...kept, result: { ...gaveUp, forfeitedBy: [{ playerId: "b", reason: "bored" }] } },
  ]) {
    expect(() => matchSchema.parse(wrong)).toThrow();
  }
});
