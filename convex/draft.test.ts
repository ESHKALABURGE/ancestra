// @vitest-environment edge-runtime
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { BODY_PARTS, type Creature } from "../packages/contracts/src/index.ts";
import { orderFor } from "../packages/game-rules/src/pvp/draft.ts";
import { api } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { CHALLENGE_SETTINGS } from "./challengeSettings";
import { draftedMatchOf, type DraftView } from "./draft";
import { DRAFT_SETTINGS } from "./draftSettings";
import { draftSchema } from "./draftShape";
import { findTask } from "./lifeSkills";
import { emptyGame, newPlayerWithNothing as newPlayer, setTotalLevel } from "./test.setup";
import { stoppedBy, tryToWalk, WALKS } from "./test.walking";
import { UNLOCKS } from "./unlocks";

/** What the one task everybody ticks pays. */
const ONE_TASK = findTask("running-1km")!.energy;

// These tests use the made-up classes, so a change to one of Jason's real ones never breaks them.
vi.mock("./classes", async () => ({ CLASSES: (await import("./test.classes")).TEST_CLASSES }));
vi.mock("./encounterTables", async () => ({ ENCOUNTER_TABLES: (await import("./test.encounterTables")).TEST_ENCOUNTER_TABLES }));

const SECOND = 1000;
const NOON = Date.parse("2026-12-27T12:00:00+08:00");
// How long a pick has (pvp.md 2.5).
const PICK = DRAFT_SETTINGS.pickSeconds * SECOND;
// Comfortably inside a pick's time, and just past it. The test database's own clock can run a moment ahead
// of the test's clock, so the tests never stand right on the line: the line itself is tested with the rules.
const IN_TIME = NOON + PICK - 5 * SECOND;
const TOO_LATE = NOON + PICK + SECOND;

const SIGN_IN = "Please sign in again.";
const NOT_IN_DRAFT = "You are not in a draft.";
const DRAFT_COMPLETE = "The draft is finished. Both teams are fixed.";
const DRAFT_FORFEITED = "That draft is over. It was forfeited.";
const RAN_OUT = "Your time to pick ran out. Missing a pick forfeits the draft.";
const CANNOT_FIELD = "You can no longer bring a full team, so you forfeit the draft.";
const NOT_YOUR_CREATURE = "You can only pick one of your own creatures.";
const RELEASED = "You have released that creature, so it cannot be picked.";
const ALREADY_PICKED = "You have already picked that creature.";
const CANNOT_BE_READ = "That creature has a skill the game does not know, so it cannot fight for now. Pick another.";

beforeEach(() => void vi.useFakeTimers({ now: NOON, toFake: ["Date"] }));
afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

type Game = ReturnType<typeof emptyGame>;
type Person = Awaited<ReturnType<typeof newPlayer>>;
type Colour = "red" | "blue" | "green";
type Genes = Creature["genes"];
type Begun = Exclude<DraftView, { state: "notBegun" }>;

const players = (t: Game) => t.run((ctx) => ctx.db.query("players").collect());
const idOf = async (t: Game, name: string) => (await players(t)).find((player) => player.displayName === name)!._id;
const allChallenges = (t: Game) => t.run((ctx) => ctx.db.query("challenges").collect());
const allDrafts = (t: Game) => t.run((ctx) => ctx.db.query("drafts").collect());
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

/** Puts a creature straight into the database for a player. `createdAt` puts them in a known order. */
async function give(t: Game, name: string, creatureGenes: Genes, createdAt = 1, extra: { releasedAt?: number } = {}) {
  const ownerId = await idOf(t, name);
  return t.run((ctx) =>
    ctx.db.insert("creatures", { ownerId, genes: creatureGenes, origin: "captured", parentIds: [], breedCount: 0, createdAt, ...extra }),
  );
}
const release = (t: Game, creatureId: Id<"creatures">) => t.run((ctx) => ctx.db.patch(creatureId, { releasedAt: Date.now() }));

/**
 * A new player with three creatures of one made-up class, who has ticked one real task (its energy written
 * down as earned) and then been given `energy`. `creatures` are their creatures, oldest first.
 */
async function contender(t: Game, name: string, colour: Colour, creatureGenes: Genes = genes(colour), energy = 50) {
  const person = await newPlayer(t, name);
  await person.mutation(api.tasks.tick, { taskId: "running-1km" });
  const id = await idOf(t, name);
  await t.run((ctx) => ctx.db.patch(id, { energy }));
  const creatures: Id<"creatures">[] = [];
  for (let count = 0; count < 3; count += 1) creatures.push(await give(t, name, creatureGenes, count + 1));
  // A player needs a team to walk on the map.
  await t.run((ctx) => ctx.db.patch(id, { teamIds: creatures }));
  return { person, id, creatures };
}

interface SetUp {
  size?: number;
  wager?: number;
  /** Who the coin flip makes player A. Tala is always the challenger. */
  playerA?: "tala" | "luis";
  /** Creatures for a player that are not the usual three readable ones. */
  talaGenes?: Genes;
  luisGenes?: Genes;
}

/**
 * Tala (red creatures), Luis (blue) and Mira (green), each with three creatures and 50 energy.
 * Tala challenges Luis and Luis accepts at noon. Nobody has opened the draft yet.
 */
async function accepted(t: Game, { size = 3, wager = 20, playerA = "tala", talaGenes, luisGenes }: SetUp = {}) {
  const tala = await contender(t, "tala", "red");
  const luis = await contender(t, "luis", "blue");
  const mira = await contender(t, "mira", "green");
  // The coin: below a half the challenger is A (the rules test the flip itself).
  vi.spyOn(Math, "random").mockReturnValue(playerA === "tala" ? 0.1 : 0.9);
  const { challengeId } = await tala.person.mutation(api.challenges.send, { playerId: luis.id, size, wager });
  await luis.person.mutation(api.challenges.accept, { challengeId, wager });
  // A challenge counts only creatures that can fight (#63), so creatures that are not the usual ones are
  // changed after it is accepted: a skill of theirs is taken out of the game between the challenge and the draft.
  for (const [player, changed] of [[tala, talaGenes], [luis, luisGenes]] as const) {
    if (changed) for (const id of player.creatures) await t.run((ctx) => ctx.db.patch(id, { genes: changed }));
  }
  return { tala, luis, mira, challengeId };
}

/** The same, with the draft begun at noon. */
async function begun(t: Game, setUp: SetUp = {}) {
  const game = await accepted(t, setUp);
  const { draftId } = await game.tala.person.mutation(api.draft.check, {});
  return { ...game, draftId };
}

const view = async (person: Person) => (await person.query(api.draft.mine, {})) as Begun;
/** Exactly what is sent to this player's browser, as text. */
const sentTo = async (person: Person) => JSON.stringify(await person.query(api.draft.mine, {}));
const pick = (person: Person, creatureId: string) => person.mutation(api.draft.pick, { creatureId });
const ids = (creatures: { id: string }[]) => creatures.map((creature) => creature.id);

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

/** Of several changes made at once: exactly one went through, and every other was refused in one of these sentences. */
function expectOneResult(results: PromiseSettledResult<unknown>[], refusals: string[]) {
  expect(results.filter((result) => result.status === "fulfilled")).toHaveLength(1);
  for (const result of results) {
    if (result.status === "rejected") expect(refusals).toContain((result.reason as { data?: unknown }).data);
  }
}

test("every size a challenge can name has a pick order", () => {
  for (const size of CHALLENGE_SETTINGS.sizes) expect(() => orderFor(size, DRAFT_SETTINGS)).not.toThrow();
  expect(DRAFT_SETTINGS.pickSeconds).toBe(60);
});

test("the draft begins the first time either player opens it, and the coin flip is kept (2.5)", async () => {
  const t = emptyGame();
  const { tala, luis, mira, challengeId } = await accepted(t, { size: 2, playerA: "luis" });

  // Accepted, and nobody has opened the draft: nobody is A or B yet.
  expect(await luis.person.query(api.draft.mine, {})).toEqual({
    state: "notBegun",
    opponent: { playerId: tala.id, displayName: "tala" },
    size: 2,
    wager: 20,
  });
  expect(await allDrafts(t)).toEqual([]);

  vi.setSystemTime(NOON + 10 * SECOND);
  const opened = await luis.person.mutation(api.draft.check, {});
  expect(opened).toMatchObject({ state: "going", forfeitedBy: [] });

  // The coin made Luis player A, although Tala challenged. The first pick has 60 seconds from the opening.
  const [saved] = await allDrafts(t);
  expect(saved).toMatchObject({ challengeId, playerAId: luis.id, playerBId: tala.id, size: 2, wager: 20, picks: [], state: "going" });
  expectAt(saved.beganAt, NOON + 10 * SECOND);
  expectAt(saved.pickBy, NOON + 10 * SECOND + PICK);

  const forLuis = await view(luis.person);
  expect(forLuis).toMatchObject({
    state: "going",
    draftId: opened.draftId,
    opponent: { playerId: tala.id, displayName: "tala" },
    size: 2,
    wager: 20,
    playerA: { playerId: luis.id, displayName: "luis" },
    playerB: { playerId: tala.id, displayName: "tala" },
    youAre: "A",
    secret: false,
    order: ["A", "B", "B", "A"],
    picksMade: { A: 0, B: 0 },
    waitingFor: ["A"],
    yourPick: true,
    pickBy: saved.pickBy,
    pickSeconds: 60,
    yourPicks: [],
    theirPicks: [],
    theirPool: expect.any(Array),
    forfeit: null,
    completedAt: null,
  });
  expect(await view(tala.person)).toMatchObject({ youAre: "B", yourPick: false, waitingFor: ["A"], opponent: { displayName: "luis" } });

  // The flip is made once. Reading or opening the draft again, by either player, with the coin now landing
  // the other way, changes nothing.
  vi.spyOn(Math, "random").mockReturnValue(0.1);
  vi.setSystemTime(NOON + 20 * SECOND);
  expect(await tala.person.mutation(api.draft.check, {})).toEqual(opened);
  expect(await luis.person.mutation(api.draft.check, {})).toEqual(opened);
  expect(await allDrafts(t)).toEqual([saved]);
  expect(await view(luis.person)).toEqual(forLuis);
  expect((await view(tala.person)).playerA).toEqual({ playerId: luis.id, displayName: "luis" });

  // A third player sees nothing of it and cannot act on it.
  expect(await mira.person.query(api.draft.mine, {})).toBeNull();
  await expect(mira.person.mutation(api.draft.check, {})).rejects.toThrow(NOT_IN_DRAFT);
});

test("the coin decides who is A, not who challenged (2.7)", async () => {
  const t = emptyGame();
  const { tala, luis } = await begun(t, { playerA: "tala" });
  expect(await allDrafts(t)).toMatchObject([{ playerAId: tala.id, playerBId: luis.id }]);

  const u = emptyGame();
  const other = await begun(u, { playerA: "luis" });
  expect(await allDrafts(u)).toMatchObject([{ playerAId: other.luis.id, playerBId: other.tala.id }]);
});

test("a 1v1 draft: both pick in secret, and neither sees the other's pick until both are in (2.5)", async () => {
  const t = emptyGame();
  const { tala, luis, mira, draftId } = await begun(t, { size: 1 });
  const [talaPick] = tala.creatures;
  const [, luisPick] = luis.creatures;

  // It is both players' pick at once, with the same 60 seconds.
  const start = await view(tala.person);
  expect(start).toMatchObject({ secret: true, order: null, waitingFor: ["A", "B"], yourPick: true, picksMade: { A: 0, B: 0 } });
  const startForLuis = await view(luis.person);
  expect(startForLuis).toMatchObject({ yourPick: true, pickBy: start.pickBy });
  expectAt(start.pickBy, NOON + PICK);

  vi.setSystemTime(NOON + 20 * SECOND);
  expect(await pick(tala.person, talaPick)).toEqual({ draftId, state: "going", forfeitedBy: [] });

  // Tala sees her own pick. Luis is told only that she has picked: nothing says which creature it is.
  const talaWaiting = await view(tala.person);
  expect(talaWaiting).toMatchObject({ state: "going", waitingFor: ["B"], yourPick: false, picksMade: { A: 1, B: 0 }, theirPicks: [] });
  expect(ids(talaWaiting.yourPicks)).toEqual([talaPick]);
  expect(talaWaiting.canPick).toEqual([]);
  const luisBefore = await view(luis.person);
  expect(luisBefore).toMatchObject({ state: "going", waitingFor: ["B"], yourPick: true, picksMade: { A: 1, B: 0 }, yourPicks: [], theirPicks: [] });
  // Everything else he is sent is word for word what he was sent before she picked.
  expect({ ...luisBefore, picksMade: startForLuis.picksMade, waitingFor: startForLuis.waitingFor }).toEqual(startForLuis);
  // One player picking does not start the time again: both have the same 60 seconds.
  expect(luisBefore.pickBy).toBe(start.pickBy);
  // A player who has picked cannot pick again.
  await expect(pick(tala.person, tala.creatures[1])).rejects.toThrow("You have already picked. Waiting for luis.");

  vi.setSystemTime(IN_TIME);
  expect(await pick(luis.person, luisPick)).toEqual({ draftId, state: "complete", forfeitedBy: [] });

  // Both picks are revealed together.
  const talaAfter = await view(tala.person);
  const luisAfter = await view(luis.person);
  expect(talaAfter).toMatchObject({ state: "complete", waitingFor: [], yourPick: false, pickBy: null, picksMade: { A: 1, B: 1 }, canPick: [], forfeit: null });
  expectAt(talaAfter.completedAt, IN_TIME);
  expect(ids(talaAfter.yourPicks)).toEqual([talaPick]);
  expect(ids(talaAfter.theirPicks)).toEqual([luisPick]);
  expect(ids(luisAfter.yourPicks)).toEqual([luisPick]);
  expect(ids(luisAfter.theirPicks)).toEqual([talaPick]);
  expect(luisAfter.theirPicks[0]).toMatchObject({ classId: "placeholder-red", className: "Placeholder Red" });

  // Even now neither is sent the other's creatures that were not picked.
  const textAfter = await sentTo(luis.person);
  for (const creatureId of tala.creatures.slice(1)) expect(textAfter).not.toContain(creatureId);
  expect(await mira.person.query(api.draft.mine, {})).toBeNull();
});

test("a 2v2 draft goes A, B, B, A, and each pick is shown to the other player at once (2.5)", async () => {
  const t = emptyGame();
  const { tala, luis, mira, draftId, challengeId } = await begun(t, { size: 2, playerA: "tala" });
  const [t1, t2, t3] = tala.creatures;
  const [l1, l2, l3] = luis.creatures;

  // Tala is A. Her own creatures that can be picked are sent to her, newest first, and never Luis's.
  const first = await view(tala.person);
  expect(first).toMatchObject({ youAre: "A", yourPick: true, waitingFor: ["A"] });
  expect(ids(first.canPick)).toEqual([t3, t2, t1]);
  // B cannot pick before A.
  await expect(pick(luis.person, l1)).rejects.toThrow("It is tala's pick.");

  vi.setSystemTime(NOON + 30 * SECOND);
  await pick(tala.person, t2);
  // Luis sees it at once, and now has two picks in a row, each with a fresh 60 seconds.
  let forLuis = await view(luis.person);
  expect(forLuis).toMatchObject({ youAre: "B", yourPick: true, waitingFor: ["B"], picksMade: { A: 1, B: 0 } });
  expect(ids(forLuis.theirPicks)).toEqual([t2]);
  expect(ids(forLuis.canPick)).toEqual([l3, l2, l1]);
  expectAt(forLuis.pickBy, NOON + 30 * SECOND + PICK);
  await expect(pick(tala.person, t1)).rejects.toThrow("It is luis's pick.");

  // Well past the first pick's time, but inside this pick's own.
  vi.setSystemTime(NOON + 80 * SECOND);
  await pick(luis.person, l3);
  expect(ids((await view(tala.person)).theirPicks)).toEqual([l3]);
  expect(await view(luis.person)).toMatchObject({ yourPick: true, waitingFor: ["B"], picksMade: { A: 1, B: 1 } });
  expectAt((await view(luis.person)).pickBy, NOON + 80 * SECOND + PICK);

  vi.setSystemTime(NOON + 100 * SECOND);
  await pick(luis.person, l1);
  const forTala = await view(tala.person);
  expect(ids(forTala.theirPicks)).toEqual([l3, l1]);
  expect(forTala).toMatchObject({ yourPick: true, waitingFor: ["A"], state: "going" });
  // A creature that is picked can no longer be picked.
  expect(ids(forTala.canPick)).toEqual([t3, t1]);
  await expect(pick(luis.person, l2)).rejects.toThrow("It is tala's pick.");

  // What the other can still pick is there to read. Luis's team is full, so nothing more of his is sent.
  expect(ids((await view(luis.person)).theirPool)).toEqual([t3, t1]);
  expect(await sentTo(tala.person)).not.toContain(l2);

  // The last pick completes the draft.
  vi.setSystemTime(NOON + 120 * SECOND);
  expect(await pick(tala.person, t3)).toEqual({ draftId, state: "complete", forfeitedBy: [] });
  forLuis = await view(luis.person);
  expect(forLuis).toMatchObject({ state: "complete", waitingFor: [], yourPick: false, pickBy: null, canPick: [], picksMade: { A: 2, B: 2 } });
  expect(ids(forLuis.theirPicks)).toEqual([t2, t3]);
  expect(ids(forLuis.yourPicks)).toEqual([l3, l1]);
  expect(await sentTo(luis.person)).not.toContain(t1);
  expect(await sentTo(tala.person)).not.toContain(l2);

  // THE HAND-OFF to the match: both teams in pick order, the same for either player, and nothing for anyone else.
  const match = { draftId, challengeId, size: 2, wager: 20, playerAId: tala.id, playerBId: luis.id, teamA: [t2, t3], teamB: [l3, l1] };
  for (const id of [tala.id, luis.id]) {
    const handed = await t.run((ctx) => draftedMatchOf(ctx, id));
    expect(handed).toMatchObject(match);
    expectAt(handed!.completedAt, NOON + 120 * SECOND);
  }
  expect(await t.run((ctx) => draftedMatchOf(ctx, mira.id))).toBeNull();

  // Nothing else has started or been paid: the wagers are still held and the accepted challenge is still there.
  expect(await energyBook(t)).toEqual({ tala: HELD, luis: HELD, mira: UNTOUCHED });
  expect(await allChallenges(t)).toMatchObject([{ _id: challengeId, state: "accepted" }]);
  const [saved] = await allDrafts(t);
  expect(saved.picks.map(({ side, creatureId }) => [side, creatureId])).toEqual([["A", t2], ["B", l3], ["B", l1], ["A", t3]]);
  expect(saved.pickBy).toBeUndefined();
});

test("a 3v3 draft goes A, B, B, A, A, B, with whoever the coin chose as A (2.5)", async () => {
  const t = emptyGame();
  const { tala, luis, draftId } = await begun(t, { size: 3, playerA: "luis" });
  const [t1, t2, t3] = tala.creatures;
  const [l1, l2, l3] = luis.creatures;
  const people = { A: luis.person, B: tala.person };
  const names = { A: "luis", B: "tala" };
  const turns = [
    { side: "A", creatureId: l1 },
    { side: "B", creatureId: t3 },
    { side: "B", creatureId: t1 },
    { side: "A", creatureId: l3 },
    { side: "A", creatureId: l2 },
    { side: "B", creatureId: t2 },
  ] as const;
  expect((await view(luis.person)).order).toEqual(turns.map((turn) => turn.side));

  expect(await t.run((ctx) => draftedMatchOf(ctx, tala.id))).toBeNull();
  for (const [made, turn] of turns.entries()) {
    const other = turn.side === "A" ? "B" : "A";
    expect(await view(people[turn.side])).toMatchObject({ state: "going", yourPick: true, waitingFor: [turn.side] });
    // The other player cannot pick out of turn, with a creature of their own.
    const theirs = [...turns].reverse().find((each) => each.side === other)!.creatureId;
    await expect(pick(people[other], theirs)).rejects.toThrow(`It is ${names[turn.side]}'s pick.`);

    vi.setSystemTime(NOON + (made + 1) * 50 * SECOND);
    const result = await pick(people[turn.side], turn.creatureId);
    expect(result.state).toBe(made === turns.length - 1 ? "complete" : "going");

    // The other player is shown every pick so far, this one included, in pick order.
    const madeSoFar = turns.slice(0, made + 1).filter((each) => each.side === turn.side).map((each) => each.creatureId);
    expect(ids((await view(people[other])).theirPicks)).toEqual(madeSoFar);
  }

  expect(await t.run((ctx) => draftedMatchOf(ctx, tala.id))).toMatchObject({
    draftId,
    size: 3,
    playerAId: luis.id,
    playerBId: tala.id,
    teamA: [l1, l3, l2],
    teamB: [t3, t1, t2],
  });
});

test("the other player's picked creature shows its class, and a \"?\" for each skill this player has not discovered", async () => {
  const t = emptyGame();
  const { tala, luis } = await begun(t, { size: 2 });
  await pick(tala.person, tala.creatures[0]);

  const own = (await tala.person.query(api.creatures.list, {}))!.find((creature) => creature.id === tala.creatures[0])!;
  const readable = own.parts.map(({ part, skillId, skill, ex }) => ({ part, skillId, skill, ex }));
  const creature = { id: tala.creatures[0], classId: "placeholder-red", className: "Placeholder Red" };
  const hidden = (part: string) => ({
    hidden: true,
    key: `hidden:${tala.creatures[0]}:${part}`,
    part,
    partVisual: { part, classId: "placeholder-red", rare: false },
  });

  // Tala sees her own pick with the same part and skill fields as the collection. Her own creatures never show a "?".
  const stats = own.readable ? own.stats : undefined;
  expect(stats).toBeDefined();
  expect((await view(tala.person)).yourPicks).toEqual([{ ...creature, stats, parts: readable }]);
  expect(readable.map((part) => part.skill?.name)).toEqual([
    "Placeholder Red Crown 1",
    "Placeholder Red Arms 1",
    "Placeholder Red Mantle 1",
    "Placeholder Red Tail 1",
  ]);
  expect(readable[0].skill?.description).toBe("Made-up words of Placeholder Red Crown 1.");
  // Luis owns no red creature and has seen none of these used, so he is sent the class and four "?" cards, and
  // no id, name or words of a skill anywhere in the answer.
  expect((await view(luis.person)).theirPicks).toEqual([{ ...creature, stats, parts: readable.map(({ part }) => hidden(part)) }]);
  const text = await sentTo(luis.person);
  for (const sent of [text, await sentTo(tala.person)]) expect(sent).not.toContain("strongerIf");
  for (const { skillId, skill } of readable) {
    expect(text).not.toContain(skillId);
    expect(text).not.toContain(skill!.name);
    expect(text).not.toContain(skill!.description);
  }

  // Once he has discovered one, he is sent that card and still nothing about the other three. The EX version is
  // discovered separately, so knowing it does not show the plain one.
  await t.run((ctx) =>
    ctx.db.patch(luis.id, { discovered: [{ skillId: "placeholder-red-arms-1", ex: false }, { skillId: "placeholder-red-tail-1", ex: true }] }),
  );
  expect((await view(luis.person)).theirPicks[0].parts).toEqual(readable.map((part) => (part.part === "arms" ? part : hidden(part.part))));
});

test("each player sees what the other can still pick, and a pick leaves that list (2.5)", async () => {
  const t = emptyGame();
  const { tala, luis } = await begun(t, { size: 2 });
  const mayPick = async (person: Person) => ids((await view(person)).canPick);
  expect(ids((await view(luis.person)).theirPool)).toEqual(await mayPick(tala.person));
  expect(ids((await view(tala.person)).theirPool)).toEqual(await mayPick(luis.person));

  await pick(tala.person, tala.creatures[0]);
  const forLuis = await view(luis.person);
  expect(ids(forLuis.theirPool)).toEqual(await mayPick(tala.person));
  expect(ids(forLuis.theirPool)).not.toContain(tala.creatures[0]);
  // Enough to draft against: the class and the stats. What he has not met stays a "?".
  for (const creature of forLuis.theirPool) {
    expect(creature).toMatchObject({ className: expect.any(String), stats: { health: expect.any(Number), speed: expect.any(Number) } });
    expect(creature.parts.every((part) => "hidden" in part || part.skill)).toBe(true);
  }
});

test("in a 1v1 the list of what the other can pick does not say what they picked", async () => {
  const t = emptyGame();
  const { tala, luis } = await begun(t, { size: 1 });
  const before = (await view(luis.person)).theirPool;
  expect(ids(before)).toContain(tala.creatures[0]);
  await pick(tala.person, tala.creatures[0]);
  expect((await view(luis.person)).theirPool).toEqual(before);
});

test("nobody signed in can see, open, pick in or leave a draft", async () => {
  const t = emptyGame();
  const { tala } = await begun(t);
  await expect(t.mutation(api.draft.check, {})).rejects.toThrow(SIGN_IN);
  await expect(t.mutation(api.draft.pick, { creatureId: tala.creatures[0] })).rejects.toThrow(SIGN_IN);
  await expect(t.mutation(api.draft.leave, {})).rejects.toThrow(SIGN_IN);
  expect(await t.query(api.draft.mine, {})).toBeNull();
  expect(await allDrafts(t)).toMatchObject([{ state: "going", picks: [] }]);
});

test("a player who is not in a draft cannot pick, leave or open one, and sees nothing", async () => {
  const t = emptyGame();
  const { tala, mira } = await begun(t);
  const before = await allDrafts(t);

  await expect(pick(mira.person, mira.creatures[0])).rejects.toThrow(NOT_IN_DRAFT);
  // Not with one of the drafting players' creatures either.
  await expect(pick(mira.person, tala.creatures[0])).rejects.toThrow(NOT_IN_DRAFT);
  await expect(mira.person.mutation(api.draft.leave, {})).rejects.toThrow(NOT_IN_DRAFT);
  await expect(mira.person.mutation(api.draft.check, {})).rejects.toThrow(NOT_IN_DRAFT);
  expect(await mira.person.query(api.draft.mine, {})).toBeNull();
  expect(await t.run((ctx) => draftedMatchOf(ctx, mira.id))).toBeNull();
  expect(await allDrafts(t)).toEqual(before);
  expect(await energyBook(t)).toEqual({ tala: HELD, luis: HELD, mira: UNTOUCHED });

  // A challenge that is only open is not a draft.
  const u = emptyGame();
  const sender = await contender(u, "tala", "red");
  const receiver = await contender(u, "luis", "blue");
  await sender.person.mutation(api.challenges.send, { playerId: receiver.id, size: 1, wager: 0 });
  await expect(sender.person.mutation(api.draft.check, {})).rejects.toThrow(NOT_IN_DRAFT);
  await expect(pick(receiver.person, receiver.creatures[0])).rejects.toThrow(NOT_IN_DRAFT);
  expect(await sender.person.query(api.draft.mine, {})).toBeNull();
  expect(await allDrafts(u)).toEqual([]);
});

test("only the player's own creature can be picked: not the other player's, a released one, one twice, or one the game cannot read", async () => {
  const t = emptyGame();
  const { tala, luis, mira } = await begun(t, { size: 2 });
  const released = await give(t, "tala", genes("red"), 9, { releasedAt: NOON });
  const unreadable = await give(t, "tala", UNKNOWN_GENES, 8);

  // Another player's creature and a creature that does not exist are refused in the same words.
  await expect(pick(tala.person, luis.creatures[0])).rejects.toThrow(NOT_YOUR_CREATURE);
  await expect(pick(tala.person, mira.creatures[0])).rejects.toThrow(NOT_YOUR_CREATURE);
  await expect(pick(tala.person, "no-such-creature")).rejects.toThrow(NOT_YOUR_CREATURE);
  await expect(pick(tala.person, released)).rejects.toThrow(RELEASED);
  await expect(pick(tala.person, unreadable)).rejects.toThrow(CANNOT_BE_READ);
  // Neither is offered to her as a creature she can pick.
  expect(ids((await view(tala.person)).canPick)).toEqual([...tala.creatures].reverse());
  expect(await allDrafts(t)).toMatchObject([{ picks: [] }]);

  await pick(tala.person, tala.creatures[0]);
  await pick(luis.person, luis.creatures[0]);
  // Luis has the next pick too, and cannot pick the same creature again.
  await expect(pick(luis.person, luis.creatures[0])).rejects.toThrow(ALREADY_PICKED);
  await pick(luis.person, luis.creatures[1]);
  await expect(pick(tala.person, tala.creatures[0])).rejects.toThrow(ALREADY_PICKED);
  expect((await allDrafts(t))[0].picks).toHaveLength(3);
});

test("nothing can be picked, and nobody can leave, once the draft is complete", async () => {
  const t = emptyGame();
  const { tala, luis } = await begun(t, { size: 1 });
  await pick(tala.person, tala.creatures[0]);
  await pick(luis.person, luis.creatures[0]);
  const before = await allDrafts(t);

  await expect(pick(tala.person, tala.creatures[1])).rejects.toThrow(DRAFT_COMPLETE);
  await expect(pick(luis.person, luis.creatures[1])).rejects.toThrow(DRAFT_COMPLETE);
  await expect(tala.person.mutation(api.draft.leave, {})).rejects.toThrow(DRAFT_COMPLETE);
  // Long after the last pick's time nothing runs out: the draft is finished.
  vi.setSystemTime(NOON + 10 * PICK);
  expect(await luis.person.mutation(api.draft.check, {})).toMatchObject({ state: "complete", forfeitedBy: [] });
  expect(await allDrafts(t)).toEqual(before);
  expect(await energyBook(t)).toMatchObject({ tala: HELD, luis: HELD });
});

test("a missed pick is a forfeit: the other player takes both wagers and both are free again (2.5, 1.2)", async () => {
  const t = emptyGame();
  const { tala, luis, mira, draftId, challengeId } = await begun(t, { size: 2, playerA: "tala" });

  // Just inside the time nothing is forfeited, and looking changes nothing.
  vi.setSystemTime(IN_TIME);
  expect(await luis.person.mutation(api.draft.check, {})).toEqual({ draftId, state: "going", forfeitedBy: [] });
  expect(await view(tala.person)).toMatchObject({ state: "going", yourPick: true, forfeit: null });

  // Tala's time runs out. No pick is made for her (D-16), and she can no longer pick.
  vi.setSystemTime(TOO_LATE);
  await expect(pick(tala.person, tala.creatures[0])).rejects.toThrow(RAN_OUT);
  expect(await allDrafts(t)).toMatchObject([{ state: "going", picks: [] }]);
  // Both are shown the forfeit at once, although nothing has saved it yet and nothing has been paid.
  const due = {
    state: "forfeited",
    waitingFor: [],
    yourPick: false,
    pickBy: null,
    canPick: [],
    forfeit: { by: [{ playerId: tala.id, reason: "missedPick" }], winnerId: luis.id, at: null, saved: false },
  };
  expect(await view(tala.person)).toMatchObject(due);
  expect(await view(luis.person)).toMatchObject(due);
  expect(await energyBook(t)).toEqual({ tala: HELD, luis: HELD, mira: UNTOUCHED });
  // Until it is saved the two are still in their match.
  await expect(mira.person.mutation(api.challenges.send, { playerId: luis.id, size: 1, wager: 0 })).rejects.toThrow(
    "luis is in a match right now.",
  );

  // Either player's screen saves it. Here it is the winner's.
  expect(await luis.person.mutation(api.draft.check, {})).toEqual({ draftId, state: "forfeited", forfeitedBy: [tala.id] });

  // Luis put in 20 and takes both wagers: 40 back, which is not written down as earned. Tala's 20 stays spent.
  expect(await energyBook(t)).toEqual({
    tala: { energy: 30, earned: ONE_TASK, spent: 20 },
    luis: { energy: 70, earned: ONE_TASK, spent: 20 },
    mira: UNTOUCHED,
  });
  // The accepted challenge is ended. The draft is kept as the record of who forfeited.
  expect(await allChallenges(t)).toEqual([]);
  const [saved] = await allDrafts(t);
  expect(saved).toMatchObject({ _id: draftId, challengeId, state: "forfeited", picks: [], forfeit: { by: [{ side: "A", reason: "missedPick" }] } });
  expectAt(saved.forfeit!.at, TOO_LATE);
  expect(saved.pickBy).toBeUndefined();
  expect(draftSchema.safeParse({ ...saved, _id: undefined, _creationTime: undefined }).success).toBe(true);

  // Both still see how it ended, and nothing is handed to a match.
  const over = { ...due, forfeit: { ...due.forfeit, at: saved.forfeit!.at, saved: true } };
  expect(await view(tala.person)).toMatchObject(over);
  expect(await view(luis.person)).toMatchObject(over);
  for (const id of [tala.id, luis.id]) expect(await t.run((ctx) => draftedMatchOf(ctx, id))).toBeNull();
  expect(await tala.person.query(api.challenges.waitingForDraft, {})).toBeNull();

  // Saving it again, from the other screen, pays nothing twice. Nothing can be picked in it any more.
  expect(await tala.person.mutation(api.draft.check, {})).toEqual({ draftId, state: "forfeited", forfeitedBy: [tala.id] });
  expect(await tala.person.mutation(api.draft.leave, {})).toEqual({ draftId, state: "forfeited", forfeitedBy: [tala.id] });
  await expect(pick(tala.person, tala.creatures[0])).rejects.toThrow(DRAFT_FORFEITED);
  await expect(pick(luis.person, luis.creatures[0])).rejects.toThrow(DRAFT_FORFEITED);
  expect((await energyBook(t)).luis).toEqual({ energy: 70, earned: ONE_TASK, spent: 20 });
  expect(await allDrafts(t)).toEqual([saved]);

  // Both are free to challenge again, each other included.
  const again = await tala.person.mutation(api.challenges.send, { playerId: luis.id, size: 1, wager: 5 });
  await luis.person.mutation(api.challenges.accept, { challengeId: again.challengeId, wager: 5 });
  // The new challenge has its own draft, and the old one is no longer shown.
  expect(await tala.person.query(api.draft.mine, {})).toMatchObject({ state: "notBegun", size: 1, wager: 5 });
  await luis.person.mutation(api.draft.check, {});
  expect(await allDrafts(t)).toHaveLength(2);
  expect(await view(tala.person)).toMatchObject({ state: "going", size: 1, wager: 5, forfeit: null });
});

test("in a later turn it is the player whose pick it is who forfeits, whoever saves it", async () => {
  const t = emptyGame();
  const { tala, luis, draftId } = await begun(t, { size: 3, playerA: "tala" });
  vi.setSystemTime(NOON + 10 * SECOND);
  await pick(tala.person, tala.creatures[0]);
  await pick(luis.person, luis.creatures[0]);

  // Luis has a second pick and misses it. Tala, who is not the one picking, cannot pick in his place.
  vi.setSystemTime(NOON + 10 * SECOND + PICK + SECOND);
  await expect(pick(tala.person, tala.creatures[1])).rejects.toThrow("luis has forfeited the draft.");
  await expect(pick(luis.person, luis.creatures[1])).rejects.toThrow(RAN_OUT);
  // Here the player who forfeited saves it himself.
  expect(await luis.person.mutation(api.draft.check, {})).toEqual({ draftId, state: "forfeited", forfeitedBy: [luis.id] });
  expect(await energyBook(t)).toMatchObject({ tala: { energy: 70, earned: ONE_TASK, spent: 20 }, luis: HELD });

  // The picks that were made stay on the record and stay visible to both.
  expect((await allDrafts(t))[0].picks).toHaveLength(2);
  expect(ids((await view(tala.person)).theirPicks)).toEqual([luis.creatures[0]]);
  expect(await view(tala.person)).toMatchObject({ forfeit: { by: [{ playerId: luis.id, reason: "missedPick" }], winnerId: tala.id, saved: true } });
});

test("in 1v1 the player who did not pick in time forfeits, and their opponent's pick is never revealed", async () => {
  const t = emptyGame();
  const { tala, luis, draftId } = await begun(t, { size: 1, playerA: "luis" });
  await pick(tala.person, tala.creatures[2]);

  vi.setSystemTime(TOO_LATE);
  await expect(pick(luis.person, luis.creatures[0])).rejects.toThrow(RAN_OUT);
  expect(await tala.person.mutation(api.draft.check, {})).toEqual({ draftId, state: "forfeited", forfeitedBy: [luis.id] });
  expect(await energyBook(t)).toMatchObject({ tala: { energy: 70, earned: ONE_TASK, spent: 20 }, luis: HELD });

  expect(await view(luis.person)).toMatchObject({ state: "forfeited", picksMade: { A: 0, B: 1 }, theirPicks: [], forfeit: { winnerId: tala.id } });
  const text = await sentTo(luis.person);
  for (const creatureId of tala.creatures) expect(text).not.toContain(creatureId);
});

test("in 1v1 when neither picks in time both forfeit, and each gets their own wager back", async () => {
  const t = emptyGame();
  const { tala, luis, mira, draftId } = await begun(t, { size: 1, playerA: "tala" });

  vi.setSystemTime(TOO_LATE);
  expect(await view(luis.person)).toMatchObject({
    state: "forfeited",
    forfeit: { by: [{ playerId: tala.id, reason: "missedPick" }, { playerId: luis.id, reason: "missedPick" }], winnerId: null, saved: false },
  });
  expect(await tala.person.mutation(api.draft.check, {})).toEqual({ draftId, state: "forfeited", forfeitedBy: [tala.id, luis.id] });

  // Each takes the other's 20: both end where they were before the challenge, with the 20 back written as earned.
  const back = { energy: 50, earned: ONE_TASK, spent: 20 };
  expect(await energyBook(t)).toEqual({ tala: back, luis: back, mira: UNTOUCHED });
  expect(await allChallenges(t)).toEqual([]);
  await mira.person.mutation(api.challenges.send, { playerId: tala.id, size: 1, wager: 0 });
});

test("leaving the draft is a forfeit, the same as a missed pick (2.4, 2.5)", async () => {
  const t = emptyGame();
  const { tala, luis, mira, draftId } = await begun(t, { size: 3, playerA: "tala" });
  await pick(tala.person, tala.creatures[0]);

  // It is Luis's pick, with plenty of time. Tala leaves anyway.
  vi.setSystemTime(NOON + 20 * SECOND);
  expect(await tala.person.mutation(api.draft.leave, {})).toEqual({ draftId, state: "forfeited", forfeitedBy: [tala.id] });

  expect(await energyBook(t)).toEqual({
    tala: { energy: 30, earned: ONE_TASK, spent: 20 },
    luis: { energy: 70, earned: ONE_TASK, spent: 20 },
    mira: UNTOUCHED,
  });
  expect(await allChallenges(t)).toEqual([]);
  const [saved] = await allDrafts(t);
  expect(saved).toMatchObject({ state: "forfeited", forfeit: { by: [{ side: "A", reason: "left" }] } });
  expectAt(saved.forfeit!.at, NOON + 20 * SECOND);
  const over = { state: "forfeited", forfeit: { by: [{ playerId: tala.id, reason: "left" }], winnerId: luis.id, saved: true } };
  expect(await view(tala.person)).toMatchObject(over);
  expect(await view(luis.person)).toMatchObject(over);

  // Leaving twice is not a second forfeit, and the other player cannot then leave it as well.
  expect(await tala.person.mutation(api.draft.leave, {})).toMatchObject({ forfeitedBy: [tala.id] });
  expect(await luis.person.mutation(api.draft.leave, {})).toMatchObject({ forfeitedBy: [tala.id] });
  await expect(pick(luis.person, luis.creatures[0])).rejects.toThrow(DRAFT_FORFEITED);
  expect((await energyBook(t)).luis).toEqual({ energy: 70, earned: ONE_TASK, spent: 20 });

  // After the forfeit both can send a new challenge.
  await luis.person.mutation(api.challenges.send, { playerId: mira.id, size: 1, wager: 0 });
  await expect(tala.person.mutation(api.challenges.send, { playerId: luis.id, size: 1, wager: 0 })).rejects.toThrow(
    "luis is in another challenge right now.",
  );
  await mira.person.mutation(api.challenges.decline, { challengeId: (await allChallenges(t))[0]._id });
  await tala.person.mutation(api.challenges.send, { playerId: luis.id, size: 1, wager: 0 });
});

test("a player can leave from the moment the challenge is accepted, before anyone has opened the draft (2.4)", async () => {
  const t = emptyGame();
  const { tala, luis } = await accepted(t, { size: 2 });
  expect(await allDrafts(t)).toEqual([]);

  expect(await luis.person.mutation(api.draft.leave, {})).toMatchObject({ state: "forfeited", forfeitedBy: [luis.id] });
  expect(await energyBook(t)).toMatchObject({ tala: { energy: 70, earned: ONE_TASK, spent: 20 }, luis: HELD });
  expect(await allChallenges(t)).toEqual([]);
  expect(await allDrafts(t)).toMatchObject([{ state: "forfeited", forfeit: { by: [{ reason: "left" }] } }]);
});

test("a player who leaves after the other's time ran out does not forfeit: the missed pick does", async () => {
  const t = emptyGame();
  const { tala, luis } = await begun(t, { size: 2, playerA: "tala" });

  vi.setSystemTime(TOO_LATE);
  expect(await luis.person.mutation(api.draft.leave, {})).toMatchObject({ state: "forfeited", forfeitedBy: [tala.id] });
  expect(await energyBook(t)).toMatchObject({ tala: HELD, luis: { energy: 70, earned: ONE_TASK, spent: 20 } });
  expect(await allDrafts(t)).toMatchObject([{ forfeit: { by: [{ side: "A", reason: "missedPick" }] } }]);
});

test("a forfeit with a wager of zero moves no energy and still frees both players", async () => {
  const t = emptyGame();
  const { tala, luis, mira } = await begun(t, { size: 1, wager: 0 });
  const before = await energyBook(t);
  expect(before).toEqual({ tala: UNTOUCHED, luis: UNTOUCHED, mira: UNTOUCHED });

  await tala.person.mutation(api.draft.leave, {});
  expect(await energyBook(t)).toEqual(before);
  expect(await allChallenges(t)).toEqual([]);
  expect(await view(luis.person)).toMatchObject({ state: "forfeited", wager: 0, forfeit: { winnerId: luis.id } });
  await mira.person.mutation(api.challenges.send, { playerId: tala.id, size: 1, wager: 0 });
});

test("a forfeit saved after the winner's daily reset pays the wagers into their new day (2.6)", async () => {
  const t = emptyGame();
  const { tala, luis } = await begun(t, { size: 2, playerA: "tala" });

  // Everyone resets at 03:00. Nobody looks at the draft until the next morning.
  vi.setSystemTime(Date.parse("2026-12-28T09:00:00+08:00"));
  await luis.person.mutation(api.draft.check, {});

  const everyone = await players(t);
  const days = await t.run((ctx) => ctx.db.query("playerDays").collect());
  const luisNow = everyone.find((player) => player._id === luis.id)!;
  // What was left of yesterday's energy is still there. The 40 joins it, so a wager never makes energy last longer.
  expect(luisNow).toMatchObject({ energy: 70, energyEndsToday: 70 });
  expect(days.filter((day) => day.playerId === luis.id).map(({ day, energyEarned, energySpent }) => ({ day, energyEarned, energySpent }))).toEqual([
    { day: "2026-12-27", energyEarned: ONE_TASK, energySpent: 20 },
    { day: luisNow.day, energyEarned: 0, energySpent: 0 },
  ]);
  expect(luisNow.day).toBe("2026-12-28");
  // Tala, who forfeited, gets nothing and has nothing new written down.
  expect(days.filter((day) => day.playerId === tala.id)).toHaveLength(1);
});

test("a player who releases a creature they picked can no longer bring a full team, and forfeits (3.3)", async () => {
  const t = emptyGame();
  const { tala, luis, draftId } = await begun(t, { size: 2, playerA: "tala" });
  await pick(tala.person, tala.creatures[0]);
  await pick(luis.person, luis.creatures[0]);

  // Tala lets her picked creature go while it is Luis's pick. A pick is final, so it cannot be swapped.
  await release(t, tala.creatures[0]);
  const due = { state: "forfeited", forfeit: { by: [{ playerId: tala.id, reason: "cannotField" }], winnerId: luis.id, saved: false } };
  expect(await view(tala.person)).toMatchObject(due);
  expect(await view(luis.person)).toMatchObject(due);
  // The draft cannot go on to complete with a creature that is gone.
  await expect(pick(luis.person, luis.creatures[1])).rejects.toThrow("tala has forfeited the draft.");
  await expect(pick(tala.person, tala.creatures[1])).rejects.toThrow(CANNOT_FIELD);
  expect((await allDrafts(t))[0]).toMatchObject({ state: "going" });
  expect(await t.run((ctx) => draftedMatchOf(ctx, luis.id))).toBeNull();

  expect(await luis.person.mutation(api.draft.check, {})).toEqual({ draftId, state: "forfeited", forfeitedBy: [tala.id] });
  expect(await energyBook(t)).toMatchObject({ tala: HELD, luis: { energy: 70, earned: ONE_TASK, spent: 20 } });
  expect(await allChallenges(t)).toEqual([]);
  // Luis is still shown the creature she had picked.
  expect(ids((await view(luis.person)).theirPicks)).toEqual([tala.creatures[0]]);
});

test("the last pick cannot complete a draft in which a picked creature has been released", async () => {
  const t = emptyGame();
  const { tala, luis } = await begun(t, { size: 1 });
  await pick(tala.person, tala.creatures[0]);
  await release(t, tala.creatures[0]);

  await expect(pick(luis.person, luis.creatures[0])).rejects.toThrow("tala has forfeited the draft.");
  expect(await luis.person.mutation(api.draft.check, {})).toMatchObject({ state: "forfeited", forfeitedBy: [tala.id] });
  expect(await t.run((ctx) => draftedMatchOf(ctx, luis.id))).toBeNull();
});

test("releasing a creature that was not picked is fine while enough are left, and a forfeit once too few are", async () => {
  const t = emptyGame();
  const { tala, luis } = await begun(t, { size: 2, playerA: "tala" });
  await pick(tala.person, tala.creatures[0]);

  // Tala has two left and needs one more: releasing one changes nothing but what she can pick.
  await release(t, tala.creatures[1]);
  expect(await view(tala.person)).toMatchObject({ state: "going", forfeit: null });
  await pick(luis.person, luis.creatures[0]);
  await pick(luis.person, luis.creatures[1]);
  expect(ids((await view(tala.person)).canPick)).toEqual([tala.creatures[2]]);
  await expect(pick(tala.person, tala.creatures[1])).rejects.toThrow(RELEASED);

  // With her last one gone too she can never finish her team.
  await release(t, tala.creatures[2]);
  expect(await view(luis.person)).toMatchObject({ state: "forfeited", forfeit: { by: [{ playerId: tala.id, reason: "cannotField" }], saved: false } });
  expect(await tala.person.mutation(api.draft.check, {})).toMatchObject({ state: "forfeited", forfeitedBy: [tala.id] });
});

/** Makes it as if these creatures came from region 3, so they are locked below its level (#431). */
const fromRegion3 = (t: Game, ...creatureIds: Id<"creatures">[]) =>
  t.run(async (ctx) => {
    for (const id of creatureIds) await ctx.db.patch(id, { regionIds: ["locked-region"] });
  });
const LOCKED = `This creature is locked. You can use it again at total level ${UNLOCKS["locked-region"].level}.`;

test("a locked creature cannot be picked, a pick already made stands, and the match is played with it", async () => {
  const t = emptyGame();
  const { tala, luis } = await begun(t, { size: 2, playerA: "tala" });
  await fromRegion3(t, tala.creatures[0]);
  expect(ids((await view(tala.person)).canPick)).toEqual([tala.creatures[2], tala.creatures[1]]);
  expect((await view(tala.person)).locked).toMatchObject([{ id: tala.creatures[0], reason: LOCKED }]);
  // Nobody is told anything about the other player's locked creatures.
  expect((await view(luis.person)).locked).toEqual([]);
  expect(await sentTo(luis.person)).not.toContain(tala.creatures[0]);
  await expect(pick(tala.person, tala.creatures[0])).rejects.toThrow(LOCKED);

  // With the level it can be picked. Losing the level afterwards leaves that pick alone.
  await setTotalLevel(t, "tala", UNLOCKS["locked-region"].level);
  await pick(tala.person, tala.creatures[0]);
  await fromRegion3(t, tala.creatures[1]);
  await setTotalLevel(t, "tala", UNLOCKS["locked-region"].level - 1);
  await pick(luis.person, luis.creatures[0]);
  await pick(luis.person, luis.creatures[1]);
  await expect(pick(tala.person, tala.creatures[1])).rejects.toThrow(LOCKED);
  expect(await pick(tala.person, tala.creatures[2])).toMatchObject({ state: "complete" });
  const [match] = await t.run((ctx) => ctx.db.query("matches").collect());
  expect(match.result).toBeUndefined();
  expect(JSON.stringify(match.battle)).toContain(tala.creatures[0]);
});

test("a player left with too few creatures to pick because they locked forfeits, as in any draft", async () => {
  const t = emptyGame();
  const { tala, luis } = await begun(t, { size: 2, playerA: "tala" });
  await fromRegion3(t, tala.creatures[1], tala.creatures[2]);
  expect(await view(luis.person)).toMatchObject({ state: "forfeited", forfeit: { by: [{ playerId: tala.id, reason: "cannotField" }] } });
});

test("locked creatures do not count for the size of a challenge or a tournament", async () => {
  const t = emptyGame();
  const tala = await contender(t, "tala", "red");
  const luis = await contender(t, "luis", "blue");
  const opens = async () => (await tala.person.query(api.tournaments.opening, {}))!.sizes;
  const send = (size: number) => tala.person.mutation(api.challenges.send, { playerId: luis.id, size, wager: 0 });
  expect(await opens()).toEqual([1, 2, 3]);
  await fromRegion3(t, tala.creatures[0], tala.creatures[1]);
  expect(await opens()).toEqual([1]);
  await expect(tala.person.mutation(api.tournaments.open, { size: 2 })).rejects.toThrow("creature");
  await expect(send(2)).rejects.toThrow("creature");
  await setTotalLevel(t, "tala", UNLOCKS["locked-region"].level);
  expect(await opens()).toEqual([1, 2, 3]);
  await send(3);
});

test("a player whose creatures the game cannot read cannot bring a team, and forfeits as soon as the draft opens", async () => {
  const t = emptyGame();
  const { tala, luis } = await accepted(t, { size: 3, luisGenes: UNKNOWN_GENES });
  expect(await tala.person.mutation(api.draft.check, {})).toMatchObject({ state: "forfeited", forfeitedBy: [luis.id] });
  expect(await energyBook(t)).toMatchObject({ tala: { energy: 70, earned: ONE_TASK, spent: 20 }, luis: HELD });
  expect(await allDrafts(t)).toMatchObject([{ forfeit: { by: [{ reason: "cannotField" }] } }]);

  // When neither can, both forfeit and each gets their own wager back.
  const u = emptyGame();
  const neither = await accepted(u, { size: 3, talaGenes: UNKNOWN_GENES, luisGenes: UNKNOWN_GENES });
  expect(await neither.luis.person.mutation(api.draft.check, {})).toMatchObject({ forfeitedBy: [neither.tala.id, neither.luis.id] });
  const back = { energy: 50, earned: ONE_TASK, spent: 20 };
  expect(await energyBook(u)).toMatchObject({ tala: back, luis: back });
  expect(await allChallenges(u)).toEqual([]);
});

test("neither player can walk or travel while a draft is going, and both can before it begins (#377)", async () => {
  const t = emptyGame();
  const { tala, luis, mira } = await accepted(t, { size: 2, playerA: "tala" });
  // Accepted, but nobody has opened the draft: that is not a draft yet.
  for (const player of [tala, luis, mira]) expect(await tryToWalk(t, player)).toEqual(WALKS);

  await luis.person.mutation(api.draft.check, {});
  for (const player of [tala, luis]) expect(await tryToWalk(t, player)).toEqual(stoppedBy("draft"));
  // The screen is told when the draft may run out, so it can ask the server to look.
  expect((await tala.person.query(api.walk.here, {}))!.contest).toMatchObject({ kind: "draft", pickBy: (await allDrafts(t))[0].pickBy });
  await pick(tala.person, tala.creatures[0]);
  for (const player of [tala, luis]) expect(await tryToWalk(t, player)).toEqual(stoppedBy("draft"));
  // Somebody else's draft stops nobody.
  expect(await tryToWalk(t, mira)).toEqual(WALKS);
});

test("an offer nobody has accepted does not stop either player from walking (#377)", async () => {
  const t = emptyGame();
  const tala = await contender(t, "tala", "red");
  const luis = await contender(t, "luis", "blue");
  await tala.person.mutation(api.challenges.send, { playerId: luis.id, size: 1, wager: 0 });
  for (const player of [tala, luis]) expect(await tryToWalk(t, player)).toEqual(WALKS);
});

test("both players can walk as soon as somebody leaves the draft (#377)", async () => {
  const t = emptyGame();
  const { tala, luis } = await begun(t, { size: 2 });
  await tala.person.mutation(api.draft.leave, {});
  for (const player of [tala, luis]) expect(await tryToWalk(t, player)).toEqual(WALKS);
});

test("both players can walk once a pick has run out of time, even if no screen has saved the forfeit (#377)", async () => {
  const t = emptyGame();
  const { tala, luis } = await begun(t, { size: 2, playerA: "tala" });
  vi.setSystemTime(TOO_LATE);
  for (const player of [tala, luis]) expect(await tryToWalk(t, player)).toEqual(WALKS);
  expect(await allDrafts(t)).toMatchObject([{ state: "going" }]);
  // Walking away does not dodge the forfeit: it is still saved the next time a screen asks.
  await luis.person.mutation(api.draft.check, {});
  expect(await allDrafts(t)).toMatchObject([{ state: "forfeited", forfeit: { by: [{ side: "A", reason: "missedPick" }] } }]);
  for (const player of [tala, luis]) expect(await tryToWalk(t, player)).toEqual(WALKS);
});

test("both players can walk once one of them can no longer bring a full team (#377)", async () => {
  const t = emptyGame();
  const { tala, luis } = await begun(t, { size: 2, playerA: "tala" });
  await pick(tala.person, tala.creatures[0]);
  await release(t, tala.creatures[0]);
  for (const player of [tala, luis]) expect(await tryToWalk(t, player)).toEqual(WALKS);
});

test("two picks sent at once give one pick", async () => {
  // The same player, with two different creatures, in an ordered draft.
  const t = emptyGame();
  const { tala, luis } = await begun(t, { size: 2, playerA: "tala" });
  const twice = await Promise.allSettled([pick(tala.person, tala.creatures[0]), pick(tala.person, tala.creatures[1])]);
  expectOneResult(twice, ["It is luis's pick."]);
  expect((await allDrafts(t))[0].picks).toHaveLength(1);
  // And the same creature twice.
  const same = await Promise.allSettled([pick(luis.person, luis.creatures[0]), pick(luis.person, luis.creatures[0])]);
  expectOneResult(same, [ALREADY_PICKED]);
  expect((await allDrafts(t))[0].picks).toHaveLength(2);

  // The same player twice in a secret draft.
  const u = emptyGame();
  const second = await begun(u, { size: 1 });
  const secret = await Promise.allSettled([
    pick(second.tala.person, second.tala.creatures[0]),
    pick(second.tala.person, second.tala.creatures[1]),
  ]);
  expectOneResult(secret, ["You have already picked. Waiting for luis."]);
  expect((await allDrafts(u))[0].picks).toHaveLength(1);
});

test("both players picking at once in 1v1 gives each their one pick, and opening the draft at once makes one draft", async () => {
  const t = emptyGame();
  const { tala, luis } = await accepted(t, { size: 1 });
  const opened = await Promise.all([tala.person.mutation(api.draft.check, {}), luis.person.mutation(api.draft.check, {})]);
  expect(opened[0]).toEqual(opened[1]);
  expect(await allDrafts(t)).toHaveLength(1);

  const both = await Promise.all([pick(tala.person, tala.creatures[0]), pick(luis.person, luis.creatures[0])]);
  expect(both.map((result) => result.state).sort()).toEqual(["complete", "going"]);
  expect(await t.run((ctx) => draftedMatchOf(ctx, tala.id))).toMatchObject({ teamA: [tala.creatures[0]], teamB: [luis.creatures[0]] });
});

test("a forfeit and a pick at once, and two saves at once, pay the wagers exactly once", async () => {
  const t = emptyGame();
  const { tala, luis } = await begun(t, { size: 2, playerA: "tala" });
  const results = await Promise.allSettled([tala.person.mutation(api.draft.leave, {}), pick(tala.person, tala.creatures[0])]);
  // Whichever came first, Tala left: the draft is forfeited and Luis was paid once.
  expect(results[0].status).toBe("fulfilled");
  expect(await allDrafts(t)).toMatchObject([{ state: "forfeited" }]);
  expect(await energyBook(t)).toMatchObject({ tala: HELD, luis: { energy: 70, earned: ONE_TASK, spent: 20 } });

  const u = emptyGame();
  const second = await begun(u, { size: 2, playerA: "tala" });
  vi.setSystemTime(TOO_LATE);
  const saves = await Promise.all([second.tala.person.mutation(api.draft.check, {}), second.luis.person.mutation(api.draft.check, {})]);
  expect(saves[0]).toEqual(saves[1]);
  expect(await energyBook(u)).toMatchObject({ tala: HELD, luis: { energy: 70, earned: ONE_TASK, spent: 20 } });
});

test("a saved draft says when its next pick is due while going, has every pick once complete, and who forfeited once forfeited", () => {
  const pickOf = (side: "A" | "B", creatureId: string) => ({ side, creatureId, pickedAt: NOON });
  const base = { challengeId: "c", playerAId: "a", playerBId: "b", size: 1, wager: 20, beganAt: NOON };
  const going = { ...base, picks: [pickOf("A", "a1")], state: "going", pickBy: NOON + PICK };
  const complete = { ...base, picks: [pickOf("A", "a1"), pickOf("B", "b1")], state: "complete", completedAt: NOON };
  const forfeited = { ...base, picks: [], state: "forfeited", forfeit: { by: [{ side: "A", reason: "left" }], at: NOON } };
  const fits = (draft: object) => draftSchema.safeParse(draft).success;

  expect(fits(going)).toBe(true);
  expect(fits(complete)).toBe(true);
  expect(fits(forfeited)).toBe(true);
  expect(fits({ ...forfeited, forfeit: { by: [{ side: "A", reason: "missedPick" }, { side: "B", reason: "cannotField" }], at: NOON } })).toBe(true);

  expect(fits({ ...going, pickBy: undefined })).toBe(false);
  expect(fits({ ...going, completedAt: NOON })).toBe(false);
  expect(fits({ ...going, forfeit: forfeited.forfeit })).toBe(false);
  expect(fits({ ...going, picks: complete.picks })).toBe(false);
  expect(fits({ ...complete, picks: going.picks })).toBe(false);
  expect(fits({ ...complete, completedAt: undefined })).toBe(false);
  expect(fits({ ...complete, pickBy: NOON })).toBe(false);
  expect(fits({ ...forfeited, forfeit: undefined })).toBe(false);
  expect(fits({ ...forfeited, pickBy: NOON })).toBe(false);
  expect(fits({ ...forfeited, forfeit: { by: [], at: NOON } })).toBe(false);
  expect(fits({ ...forfeited, forfeit: { by: [{ side: "A", reason: "left" }, { side: "A", reason: "missedPick" }], at: NOON } })).toBe(false);
  expect(fits({ ...going, playerBId: "a" })).toBe(false);
  expect(fits({ ...going, picks: [pickOf("A", "a1"), pickOf("A", "a2")] })).toBe(false);
  expect(fits({ ...going, size: 2, picks: [pickOf("A", "a1"), pickOf("B", "a1")] })).toBe(false);
  expect(fits({ ...going, wager: -1 })).toBe(false);
  expect(fits({ ...going, size: 0 })).toBe(false);
});

test("the other player sees the name of a creature beside its class, and in a secret draft not whether it was picked", async () => {
  const t = emptyGame();
  const { tala, luis } = await begun(t, { size: 1 });
  await tala.person.mutation(api.creatures.rename, { creatureId: tala.creatures[0], name: "Mossy" });
  expect((await view(tala.person)).canPick.map((creature) => creature.name)).toEqual([undefined, undefined, "Mossy"]);
  await pick(tala.person, tala.creatures[0]);
  expect(await view(luis.person)).toMatchObject({ theirPicks: [], theirPool: [{}, {}, { name: "Mossy" }] });

  await pick(luis.person, luis.creatures[0]);
  expect((await view(luis.person)).theirPicks).toMatchObject([{ name: "Mossy", className: "Placeholder Red" }]);
  expect((await view(tala.person)).yourPicks).toMatchObject([{ name: "Mossy", className: "Placeholder Red" }]);
});
