// @vitest-environment edge-runtime
import { STARTING_PLAIN_STATS } from "../packages/game-rules/src/creature/class-and-stats.ts";
import { afterEach, expect, test, vi } from "vitest";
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
import { pickWildMove, WILD_STYLES } from "../packages/game-rules/src/battle/wild-picker.ts";
import { classAndStats, STARTING_CREATURE_STAT_SETTINGS } from "../packages/game-rules/src/creature/class-and-stats.ts";
import { makeWildGroup, STARTING_WILD_GROUP_SETTINGS } from "../packages/game-rules/src/encounter/wild-group.ts";
import { seededRandom } from "../packages/game-rules/src/random.ts";
import { wildFightSeed } from "./wildGroup";
import { findMap, START_MAP } from "../packages/game-rules/src/worldMap.ts";
import { api, internal } from "./_generated/api";
import type { Doc, Id } from "./_generated/dataModel";
import { battleIn, UPCOMING_TURNS_SENT, type BattleView } from "./battles";
import { TEST_CLASSES, TEST_EX_EXTRA_STRENGTH } from "./test.classes";
import { TEST_ENCOUNTER_TABLES, TEST_TABLE_IDS } from "./test.encounterTables";
import { emptyGame, newPlayerWithNothing as newPlayer, setTotalLevel } from "./test.setup";
import { UNLOCKS } from "./unlocks";
import { WORLD } from "./world";

// The real class list and the real list of encounter tables are both empty for now, so these tests use made-up ones.
vi.mock("./classes", async () => ({ CLASSES: (await import("./test.classes")).TEST_CLASSES }));
vi.mock("./encounterTables", async () => ({
  ENCOUNTER_TABLES: (await import("./test.encounterTables")).TEST_ENCOUNTER_TABLES,
}));
// No real region has a modifier yet. Here Region 2 makes the made-up red class deal twice the damage.
const RED_IN_REGION_2 = vi.hoisted(() => ({ classId: "placeholder-red", damagePercent: 100 }));
vi.mock("./world", async (importOriginal) => {
  const real = await importOriginal<typeof import("./world")>();
  const WORLD = real.WORLD.map((region) => (region.id === "region-2" ? { ...region, modifier: RED_IN_REGION_2 } : region));
  return { ...real, WORLD };
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

type Game = ReturnType<typeof emptyGame>;
type Person = Awaited<ReturnType<typeof newPlayer>>;
type Colour = "red" | "blue" | "green";
type Genes = Creature["genes"];
type Going = Extract<BattleView, { status: "going" | "over" }>;

/** Five genes: skill number 1 of one made-up class on every part. */
function genes(colour: Colour, change: Partial<Genes> = {}): Genes {
  const entries = BODY_PARTS.map((part) => [part, { skillId: `placeholder-${colour}-${part}-1`, ex: false, exPoints: 0 }]);
  return { ...(Object.fromEntries(entries) as Genes), ...change };
}

const REGION_1 = { x: 1, y: 1 };
const REGION_2 = { x: 0, y: 1 };
const place = { region: REGION_1, map: { x: 1, y: 1 }, tile: { x: 2, y: 2 } };

async function playerOf(t: Game, displayName: string) {
  const players = await t.run((ctx) => ctx.db.query("players").collect());
  return players.find((player) => player.displayName === displayName)!;
}

/** Puts a creature straight into the database for a player. Nothing in the game gives creatures out yet. */
async function give(t: Game, displayName: string, creatureGenes: Genes, change: Partial<Doc<"creatures">> = {}) {
  const { _id: ownerId } = await playerOf(t, displayName);
  return t.run((ctx) =>
    ctx.db.insert("creatures", {
      ownerId,
      genes: creatureGenes,
      origin: "captured",
      parentIds: [],
      breedCount: 0,
      createdAt: 1,
      ...change,
    }),
  );
}

interface FightSetUp {
  /** The player's team, one colour or one set of genes for each creature. Chosen BEFORE the step, as the map sends it. */
  team?: (Colour | Genes)[];
  /** Which made-up encounter table the fight uses. Left out, it is the one a step on the map asks for. */
  table?: string;
  seed?: number;
  region?: { x: number; y: number };
  /** The map in that region. Left out, it is one next to the first map, where a group can be more than one creature. */
  map?: { x: number; y: number };
  name?: string;
}

/** Walks a player into a fight the real way: one step with the dice at 0. Then points the fight at a table and a seed. */
async function stepIntoAFight(t: Game, person: Person, name: string, setUp: FightSetUp = {}) {
  const { _id, teamIds } = await playerOf(t, name);
  // The map starts no fight for a player with no team, so one is lent for the step and taken back after it.
  const lent = teamIds.length === 0 ? [await give(t, name, genes("red"))] : teamIds;
  await t.run((ctx) => ctx.db.patch(_id, { teamIds: lent, energy: 20, quietMovesLeft: 0, position: { ...place, tile: { x: 1, y: 2 } } }));
  vi.spyOn(Math, "random").mockReturnValue(0);
  await person.mutation(api.walk.move, { direction: "right" });
  vi.restoreAllMocks();
  await t.run((ctx) => ctx.db.patch(_id, { teamIds }));
  if (teamIds.length === 0) await t.run((ctx) => ctx.db.delete(lent[0] as Id<"creatures">));
  return t.run(async (ctx) => {
    const fights = await ctx.db.query("encounters").collect();
    const fight = fights.find((one) => one.playerId === _id && !one.outcome)!;
    await ctx.db.patch(fight._id, {
      teamIds,
      encounterRef: setUp.table ?? fight.encounterRef,
      seed: setUp.seed ?? fight.seed,
      position: { ...fight.position, region: setUp.region ?? fight.position.region, map: setUp.map ?? { x: 0, y: 1 } },
    });
    return fight._id;
  });
}

/** A new player with a team, standing in an open fight that has not started. */
async function inAFight(setUp: FightSetUp = {}, t: Game = emptyGame()) {
  const name = setUp.name ?? "tala";
  const person = await newPlayer(t, name);
  const creatureIds: Id<"creatures">[] = [];
  for (const member of setUp.team ?? ["red", "red", "red"]) {
    creatureIds.push(await give(t, name, typeof member === "string" ? genes(member) : member));
  }
  if (creatureIds.length > 0) await person.mutation(api.team.choose, { creatureIds });
  const encounterId = await stepIntoAFight(t, person, name, setUp);
  const player = () => playerOf(t, name);
  const fight = () => t.run(async (ctx) => (await ctx.db.get(encounterId))!);
  const battles = () => t.run((ctx) => ctx.db.query("battles").collect());
  const saved = async () => (await battles()).find((battle) => battle.encounterId === encounterId)!;
  /** What the battle screen is told about this fight, open or over. */
  const view = async (sinceEvent?: number) => (await person.query(api.battles.view, { encounterId, sinceEvent })) as Going;
  return { t, person, name, creatureIds, encounterId, player, fight, battles, saved, view };
}

type Chooser = (view: Going) => Move;
/** Uses the creature's attack on the first enemy it may choose, or the plain attack. */
const attack: Chooser = (view) => {
  const moves = view.turn!.moves;
  const chosen = moves.find((move) => move.skillId.endsWith("-arms-1")) ?? moves.find((move) => move.skillId === PLAIN_ATTACK_ID)!;
  return { skillId: chosen.skillId, targetId: chosen.targets![0] };
};
/** Only ever uses the plain attack. */
const plainAttackOnly: Chooser = (view) => {
  const chosen = view.turn!.moves.find((move) => move.skillId === PLAIN_ATTACK_ID)!;
  return { skillId: chosen.skillId, targetId: chosen.targets![0] };
};

/**
 * Plays a started fight to its end, or for a number of moves. Before every move it checks that the server has
 * left the turn with one of the player's creatures. Returns the moves played and how it ended.
 */
async function play(fight: Awaited<ReturnType<typeof inAFight>>, choose: Chooser = attack, mostMoves = 300) {
  const moves: Move[] = [];
  for (let count = 0; count < mostMoves; count += 1) {
    const view = await fight.view();
    if (view.status === "over") return { moves, result: view.result };
    expect(view.creatures.find((creature) => creature.id === view.turn!.creatureId)!.side).toBe("player");
    const chosen = choose(view);
    moves.push(chosen);
    const { result } = await fight.person.mutation(api.battles.move, chosen);
    if (result) return { moves, result };
  }
  return { moves, result: null };
}

/**
 * The same fight worked out in one go by the battle rules alone, with one run of random numbers and nothing
 * saved in between. A fight held by the server must come out exactly like this, however often it was interrupted.
 */
function uninterrupted(seed: number, tableId: string, team: { id: string; genes: Genes }[], moves: Move[]) {
  const random = seededRandom(seed);
  const table = TEST_ENCOUNTER_TABLES.find((one) => one.id === tableId)!;
  const group = makeWildGroup(table, TEST_CLASSES, STARTING_WILD_GROUP_SETTINGS, random);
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
  const rules = STARTING_BATTLE_RULES;
  let battle: Battle;
  let events: BattleEvent[];
  ({ battle, events } = startBattleWithEvents(
    [...team.map((one) => fighter(one.id, "player", one.genes)), ...group.map((one, index) => fighter(`wild-${index + 1}`, "wild", one.genes))],
    rules,
    random,
  ));
  const wildTurns = () => {
    while (battle.winner === null && battle.actorId!.startsWith("wild-")) {
      const { style } = group[Number(battle.actorId!.slice("wild-".length)) - 1];
      const chosen = pickWildMove(battle, rules, { style, sharpness: table.sharpness }, random, { eventsSoFar: events });
      const result = playMove(battle, chosen, rules, random);
      battle = result.battle;
      events = [...events, ...result.events];
    }
  };
  wildTurns();
  for (const chosen of moves) {
    const result = playMove(battle, chosen, rules, random);
    battle = result.battle;
    events = [...events, ...result.events];
    wildTurns();
  }
  return { battle, events, group };
}

test("a whole fight, from the step that starts it to a win: the map is told once and the battle is kept", async () => {
  const fight = await inAFight({ table: TEST_TABLE_IDS.oneHunter });
  expect(await fight.person.query(api.walk.here, {})).toMatchObject({ fight: { kind: "wild" }, canMove: false });
  expect(await fight.person.query(api.battles.view, {})).toEqual({
    status: "notStarted",
    encounterId: fight.encounterId,
    kind: "wild",
    canStart: true,
    runAway: { offered: true, energy: 2 },
    // The wild creature that stands there: its class and how its parts look. No skill, number, style or EX version.
    wild: [
      {
        id: "wild-1",
        classId: "placeholder-red",
        className: "Placeholder Red",
        // A part whose skill the player knows, from a creature of their own, also says which picture it is.
        parts: BODY_PARTS.map((part) => ({ part, classId: "placeholder-red", rare: false, ...(["crown", "tail"].includes(part) && { artAssetKey: `placeholder-red-${part}-1` }) })),
      },
    ],
  });

  expect(await fight.person.mutation(api.battles.start, {})).toEqual({ encounterId: fight.encounterId });
  const first = await fight.view();
  expect(first).toMatchObject({ status: "going", kind: "wild", result: null, endedBy: null, eventsFrom: 0 });
  expect(first.creatures.map((creature) => [creature.id, creature.side])).toEqual([
    ...fight.creatureIds.map((id) => [id, "player"]),
    ["wild-1", "wild"],
  ]);
  expect(first.creatures[0]).toMatchObject({ className: "Placeholder Red", fullHealth: STARTING_PLAIN_STATS.health, defeated: false });
  expect(first.upcomingTurns).toHaveLength(UPCOMING_TURNS_SENT);
  expect(first.upcomingTurns[0]).toBe(first.turn!.creatureId);
  expect([...first.tieBreakOrder].sort()).toEqual(first.creatures.map((creature) => creature.id).sort());

  const { result } = await play(fight);
  expect(result).toBe("win");
  // The map was told once: the fight is closed as a win, and the player stays where they were (world.md 2.1).
  expect((await fight.fight()).outcome).toMatchObject({ result: "win", endedBy: "played" });
  expect(await fight.player()).toMatchObject({ position: place, energy: 19, quietMovesLeft: 0 });
  // The player decides on the creatures they beat (#344), and then walks on.
  expect(await fight.person.query(api.walk.here, {})).toMatchObject({ fight: null, canMove: false });
  await fight.person.mutation(api.capture.leaveRest, { encounterId: fight.encounterId });
  expect(await fight.person.query(api.walk.here, {})).toMatchObject({ fight: null, canMove: true });
  // The dice are at their highest, so this step never starts a new fight.
  vi.spyOn(Math, "random").mockReturnValue(0.99);
  await fight.person.mutation(api.walk.move, { direction: "up" });
  vi.restoreAllMocks();

  // The finished battle is kept for the capture and EX steps: who was fought, in which fight, and that it was won.
  const kept = await fight.saved();
  expect(kept).toMatchObject({ encounterId: fight.encounterId, playerId: (await fight.player())._id });
  expect(kept.battle.winner).toBe("player");
  expect(kept.wild).toHaveLength(1);
  expect(Object.keys(kept.wild[0].genes).sort()).toEqual([...BODY_PARTS].sort());
  const over = await fight.view();
  expect(over).toMatchObject({ status: "over", result: "win", endedBy: "played", turn: null, upcomingTurns: [] });
  expect(over.events.at(-1)).toEqual({ type: "ended", winner: "player" });
  expect(over.creatures.find((creature) => creature.id === "wild-1")).toMatchObject({ health: 0, defeated: true });
  // With no fight open there is nothing to show unless the screen says which fight it means.
  expect(await fight.person.query(api.battles.view, {})).toBeNull();
});

test("a whole fight to a loss: the map is told once and sends the player to an entrance picked at random", async () => {
  const fight = await inAFight({ team: ["red"], table: TEST_TABLE_IDS.threeHunters });
  await fight.person.mutation(api.battles.start, {});
  // The highest roll picks the last of the map's entrances, which is a side one.
  vi.spyOn(Math, "random").mockReturnValue(0.99);
  const { result } = await play(fight, plainAttackOnly);
  expect(result).toBe("loss");
  expect((await fight.fight()).outcome).toMatchObject({ result: "loss", endedBy: "played" });
  const tile = findMap(WORLD, place).sideEntrances.at(-1)!;
  expect(await fight.player()).toMatchObject({ position: { ...place, tile }, energy: 19 });
  expect(await fight.view()).toMatchObject({ status: "over", result: "loss", endedBy: "played", turn: null });
  expect((await fight.saved()).battle.winner).toBe("wild");
  expect(await fight.person.query(api.walk.here, {})).toMatchObject({ fight: null });
});

test("before the fight a part looks the same whether its skill is EX or not, so nothing tells which one is", async () => {
  const lookIn = async (table: string) => {
    const fight = await inAFight({ table, seed: 3 });
    const view = (await fight.person.query(api.battles.view, {})) as Extract<BattleView, { status: "notStarted" }>;
    await fight.person.mutation(api.battles.start, {});
    const { genes: theirs } = (await fight.saved()).wild[0];
    return { looks: view.wild![0].parts, ex: BODY_PARTS.map((part) => theirs[part].ex), skillIds: BODY_PARTS.map((part) => theirs[part].skillId) };
  };
  const [plain, ex] = [await lookIn(TEST_TABLE_IDS.oneHunter), await lookIn(TEST_TABLE_IDS.oneExHunter)];
  expect([plain.ex, ex.ex]).toEqual([BODY_PARTS.map(() => false), BODY_PARTS.map(() => true)]);
  expect(ex.skillIds).toEqual(plain.skillIds);
  // The player has skills of this class, so some of these parts are known to them.
  expect(plain.looks.some(({ artAssetKey }) => artAssetKey)).toBe(true);
  expect(ex.looks).toEqual(plain.looks);
});

test("the server plays every wild turn itself, so a move on a wild creature's turn cannot happen", async () => {
  // `play` checks before every move that the turn is with one of the player's creatures.
  const fight = await inAFight({ table: TEST_TABLE_IDS.threeHunters });
  await fight.person.mutation(api.battles.start, {});
  const { moves } = await play(fight, attack, 3);
  expect(moves).toHaveLength(3);
  const events = (await fight.view()).events;
  const wildMoves = events.filter((event) => event.type === "skillUsed" && event.byId.startsWith("wild-"));
  expect(wildMoves.length).toBeGreaterThan(0);

  // Even if the saved battle were somehow left on a wild creature's turn, the player could not move for it.
  const saved = await fight.saved();
  await fight.t.run((ctx) => ctx.db.patch(saved._id, { battle: { ...saved.battle, actorId: "wild-1" } }));
  await expect(fight.person.mutation(api.battles.move, { skillId: PLAIN_ATTACK_ID, targetId: "wild-2" })).rejects.toThrow(
    "It is not your creature's turn.",
  );
});

test("a move is refused in plain words, and a refused move changes nothing", async () => {
  const fight = await inAFight({ table: TEST_TABLE_IDS.threeHunters });
  const move = (skillId: string, targetId?: string) => fight.person.mutation(api.battles.move, { skillId, targetId });

  await expect(fight.t.mutation(api.battles.move, { skillId: PLAIN_ATTACK_ID })).rejects.toThrow("Please sign in again.");
  await expect(fight.t.mutation(api.battles.start, {})).rejects.toThrow("Please sign in again.");
  await expect(move(PLAIN_ATTACK_ID, "wild-1")).rejects.toThrow("This fight has not started yet.");

  await fight.person.mutation(api.battles.start, {});
  const before = await fight.saved();
  const { turn, creatures } = await fight.view();
  const mine = creatures.find((creature) => creature.id === turn!.creatureId)!;
  const ally = creatures.find((creature) => creature.side === "player" && creature.id !== mine.id)!;

  await expect(move("placeholder-blue-arms-1", "wild-1")).rejects.toThrow("Your creature does not have that skill.");
  await expect(move("placeholder-red-arms-1")).rejects.toThrow("Choose a target for that skill.");
  await expect(move("placeholder-red-arms-1", ally.id)).rejects.toThrow("That skill cannot be used on that creature right now.");
  await expect(move("placeholder-red-arms-1", "nobody")).rejects.toThrow("That skill cannot be used on that creature right now.");
  await expect(move("placeholder-red-mantle-1", mine.id)).rejects.toThrow("That skill does not take a target.");
  expect(await fight.saved()).toEqual(before);

  // The made-up Stun costs 3 mana. With less, it is not offered, and it is refused.
  expect(mine).toMatchObject({ mana: 5, fullMana: 10 });
  expect(mine.skills.find((skill) => skill.part === "crown")).toMatchObject({ skillId: "placeholder-red-crown-1", cost: 3 });
  const [battle] = await fight.battles();
  const poor = before.battle.fighters.map((fighter: { id: string }) => (fighter.id === mine.id ? { ...fighter, mana: 2 } : fighter));
  await fight.t.run((ctx) => ctx.db.patch(battle._id, { battle: { ...before.battle, fighters: poor } }));
  expect((await fight.view()).turn!.moves.map((one) => one.skillId)).not.toContain("placeholder-red-crown-1");
  await expect(move("placeholder-red-crown-1", "wild-1")).rejects.toThrow("Your creature does not have enough mana for that skill.");
});

test("Rest is always offered: it takes no target, ends the turn and gives 2 extra mana", async () => {
  const fight = await inAFight({ table: TEST_TABLE_IDS.threeHunters });
  await fight.person.mutation(api.battles.start, {});
  const { turn } = await fight.view();
  expect(turn!.rest).toEqual({ gives: 2 });
  await expect(fight.person.mutation(api.battles.move, { skillId: "rest", targetId: "wild-1" })).rejects.toThrow("That skill does not take a target.");
  const { events } = await fight.person.mutation(api.battles.move, { skillId: "rest" });
  expect(events[0]).toEqual({ type: "rested", creatureId: turn!.creatureId, amount: 2, manaLeft: 7 });
});

test("a fight saved before creatures had mana goes on, with the mana a fight starts with", async () => {
  const fight = await inAFight({ table: TEST_TABLE_IDS.threeHunters });
  await fight.person.mutation(api.battles.start, {});
  const { battle } = await fight.saved();
  const [{ _id }] = await fight.battles();
  const without = battle.fighters.map(({ mana: _mana, ...fighter }: { mana: number }) => ({ ...fighter, waits: {} }));
  await fight.t.run((ctx) => ctx.db.patch(_id, { battle: { ...battle, fighters: without } }));
  const view = await fight.view();
  expect(view.creatures.map((creature) => creature.mana)).toEqual(view.creatures.map(() => 3));
  expect((await play(fight)).result).not.toBeNull();
});

test("a move with no fight, or after the fight is over, is refused in plain words", async () => {
  const t = emptyGame();
  const nobody = await newPlayer(t, "nobody");
  await expect(nobody.mutation(api.battles.move, { skillId: PLAIN_ATTACK_ID })).rejects.toThrow("You are not in a fight.");
  await expect(nobody.mutation(api.battles.start, {})).rejects.toThrow("You are not in a fight.");
  expect(await nobody.query(api.battles.view, {})).toBeNull();
  expect(await t.query(api.battles.view, {})).toBeNull();

  const fight = await inAFight({ table: TEST_TABLE_IDS.oneHunter }, t);
  await fight.person.mutation(api.battles.start, {});
  await play(fight);
  const ended = await fight.fight();
  await expect(fight.person.mutation(api.battles.move, { skillId: PLAIN_ATTACK_ID, targetId: "wild-1" })).rejects.toThrow(
    "That fight is over.",
  );
  await expect(fight.person.mutation(api.battles.start, {})).rejects.toThrow("You are not in a fight.");
  // The map was not told a second time.
  expect(await fight.fight()).toEqual(ended);
});

test("another player cannot see or move in someone's battle", async () => {
  const fight = await inAFight({ table: TEST_TABLE_IDS.threeHunters });
  await fight.person.mutation(api.battles.start, {});
  const before = await fight.saved();

  const other = await newPlayer(fight.t, "other");
  expect(await other.query(api.battles.view, { encounterId: fight.encounterId })).toBeNull();
  expect(await other.query(api.battles.view, {})).toBeNull();
  await expect(other.mutation(api.battles.move, { skillId: PLAIN_ATTACK_ID, targetId: "wild-1" })).rejects.toThrow(
    "You are not in a fight.",
  );
  await expect(other.mutation(api.battles.start, {})).rejects.toThrow("You are not in a fight.");
  expect(await fight.t.query(api.battles.view, { encounterId: fight.encounterId })).toBeNull();
  expect(await fight.saved()).toEqual(before);
});

test("starting twice makes one battle and one wild group", async () => {
  const fight = await inAFight();
  await fight.person.mutation(api.battles.start, {});
  const first = await fight.saved();
  expect(await fight.person.mutation(api.battles.start, {})).toEqual({ encounterId: fight.encounterId });
  await fight.person.mutation(api.battles.start, {});
  expect(await fight.battles()).toEqual([first]);

  // Still one after the fight has moved on.
  await fight.person.mutation(api.battles.move, attack(await fight.view()));
  await fight.person.mutation(api.battles.start, {});
  const battles = await fight.battles();
  expect(battles).toHaveLength(1);
  expect(battles[0].wild).toEqual(first.wild);
});

/** What stands there before the fight, and what a battle then began with, put the same way. */
const looksOf = (wild: readonly { id: string; genes: Genes }[]) =>
  wild.map(({ id, genes: its }) => ({ id, parts: BODY_PARTS.map((part) => TEST_CLASSES.flatMap(({ skills }) => skills).find((skill) => skill.id === its[part].skillId)!).map(({ part, classId, rare }) => ({ part, classId, rare })) }));

test("the wild creatures a player sees before the fight are the ones they fight, however often they look", async () => {
  for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
    const fight = await inAFight({ seed });
    const look = () => fight.person.query(api.battles.view, {});
    const seen = await look();
    expect(await look()).toEqual(seen);
    expect(await fight.battles()).toEqual([]);
    await fight.person.mutation(api.battles.start, {});
    const { wild } = await fight.saved();
    expect(seen).toMatchObject({ wild: looksOf(wild) });
  }
});

test("reaching the level for rare creatures, or losing it, never changes the creatures that already stand there", async () => {
  const RARE = "placeholder-blue-eyes-3";
  const table = TEST_ENCOUNTER_TABLES.find((one) => one.id === TEST_TABLE_IDS.fromAStep)!;
  const { level } = UNLOCKS["rare-creatures"];
  let dice = 1;
  while (!makeWildGroup(table, TEST_CLASSES, STARTING_WILD_GROUP_SETTINGS, seededRandom(dice)).some(({ genes }) => genes.eyes.skillId === RARE)) dice += 1;
  for (const [atFirst, later, rare] of [
    [level - 1, level, false],
    [level, level - 1, true],
  ] as const) {
    const fight = await inAFight();
    // Met the real way, with these dice: the seed itself says whether rare creatures were open.
    await fight.t.run((ctx) => ctx.db.delete(fight.encounterId));
    await setTotalLevel(fight.t, fight.name, atFirst);
    await fight.t.run(async (ctx) => {
      const { _id, position } = await ctx.db.query("players").collect().then((all) => all.find(({ displayName }) => displayName === fight.name)!);
      vi.spyOn(Math, "random").mockReturnValue(dice / 2 ** 32);
      await ctx.db.insert("encounters", {
        playerId: _id, kind: "wild", encounterRef: TEST_TABLE_IDS.fromAStep, position: { ...position, map: { x: 0, y: 1 } },
        teamIds: fight.creatureIds, seed: wildFightSeed(atFirst >= level), startedAt: Date.now(),
      });
      vi.restoreAllMocks();
    });
    const seen = await fight.person.query(api.battles.view, {});
    await setTotalLevel(fight.t, fight.name, later);
    expect(await fight.person.query(api.battles.view, {})).toEqual(seen);
    await fight.person.mutation(api.battles.start, {});
    const [{ wild }] = await fight.battles();
    expect(seen).toMatchObject({ wild: looksOf(wild) });
    expect(wild.some(({ genes }) => genes.eyes.skillId === RARE)).toBe(rare);
  }
});

test("a step into a fight settles whether rare creatures were open to the player", async () => {
  const { level } = UNLOCKS["rare-creatures"];
  const t = emptyGame();
  const fight = await inAFight({}, t);
  expect(Math.floor((await fight.fight()).seed / 2 ** 32)).toBe(1);
  await fight.t.run((ctx) => ctx.db.delete(fight.encounterId));
  await setTotalLevel(t, fight.name, level);
  const next = await stepIntoAFight(t, fight.person, fight.name);
  expect(Math.floor((await t.run((ctx) => ctx.db.get(next)))!.seed / 2 ** 32)).toBe(2);
});

test("a fight from before the seed said it reads the level when its battle starts, and never again", async () => {
  const RARE = "placeholder-blue-eyes-3";
  const table = TEST_ENCOUNTER_TABLES.find((one) => one.id === TEST_TABLE_IDS.fromAStep)!;
  const groupOf = (seed: number, rareSkillChance = STARTING_WILD_GROUP_SETTINGS.rareSkillChance) =>
    makeWildGroup(table, TEST_CLASSES, { ...STARTING_WILD_GROUP_SETTINGS, rareSkillChance }, seededRandom(seed));
  let seed = 1;
  while (!groupOf(seed).some((creature) => creature.genes.eyes.skillId === RARE)) seed += 1;

  const { level } = UNLOCKS["rare-creatures"];
  const wildOf = async (fight: Awaited<ReturnType<typeof inAFight>>) =>
    (await fight.saved()).wild.map((creature) => ({ genes: creature.genes, style: creature.style }));
  for (const [before, after, expected] of [
    [level - 1, level, groupOf(seed, 0)],
    [level, level - 1, groupOf(seed)],
  ] as const) {
    const fight = await inAFight({ seed });
    const reach = (total: number) => setTotalLevel(fight.t, fight.name, total);
    await reach(before);
    await fight.person.mutation(api.battles.start, {});
    expect(await wildOf(fight)).toEqual(expected);

    // XP gained or lost during the fight changes nothing in it.
    await reach(after);
    await fight.person.mutation(api.battles.start, {});
    await fight.person.mutation(api.battles.move, attack(await fight.view()));
    expect(await wildOf(fight)).toEqual(expected);
  }
  expect(JSON.stringify(groupOf(seed, 0))).not.toContain(RARE);
});

test("on the first map a wild group is always one creature, and one map further it is what the table says", async () => {
  const wildOn = async (map: { x: number; y: number }) => {
    const fight = await inAFight({ map, table: TEST_TABLE_IDS.threeHunters });
    const told = await fight.person.query(api.battles.view, {});
    await fight.person.mutation(api.battles.start, {});
    const [battle] = await fight.t.run((ctx) => ctx.db.query("battles").collect());
    // What the screen is told before the battle starts is what stands there after it.
    expect(told).toMatchObject({ wild: battle.wild.map(({ id }) => ({ id })) });
    return battle.wild.length;
  };
  expect(await wildOn(START_MAP.map)).toBe(1);
  expect(await wildOn({ x: 0, y: 1 })).toBe(3);
});

test("the same seed and the same choices give the same fight, and another seed gives another", async () => {
  const setUp = { seed: 20261227, team: ["red", "blue", "green"] as Colour[] };
  const once = await inAFight(setUp);
  await once.person.mutation(api.battles.start, {});
  const played = await play(once);
  expect(played.result).not.toBeNull();

  // A second game: the same seed and the same moves, sent blind.
  const again = await inAFight(setUp);
  await again.person.mutation(api.battles.start, {});
  // The creatures have other ids in another game, so ids are swapped for the creature's place in its team.
  const byPlace = (ids: string[], text: string) => ids.reduce((all, id, index) => all.replaceAll(id, `team-${index + 1}`), text);
  for (const chosen of played.moves) {
    const targetId = chosen.targetId && byPlace(once.creatureIds, chosen.targetId).replace(/^team-(\d)$/, (_, n) => again.creatureIds[n - 1]);
    await again.person.mutation(api.battles.move, { skillId: chosen.skillId, targetId });
  }
  const first = await once.saved();
  const second = await again.saved();
  expect(byPlace(again.creatureIds, JSON.stringify(second.events))).toBe(byPlace(once.creatureIds, JSON.stringify(first.events)));
  expect(second.wild).toEqual(first.wild);
  expect(second.randomDraws).toBe(first.randomDraws);
  expect((await again.fight()).outcome!.result).toBe(played.result);

  const other = await inAFight({ ...setUp, seed: 7 });
  await other.person.mutation(api.battles.start, {});
  await play(other);
  expect(byPlace(other.creatureIds, JSON.stringify((await other.saved()).events))).not.toBe(
    byPlace(once.creatureIds, JSON.stringify(first.events)),
  );
});

test("closing and reopening mid-fight changes nothing: the fight carries on exactly as one never interrupted", async () => {
  // Three Guardians, who choose by who last hit their side: what they remember must survive every interruption.
  const setUp = { seed: 4242, team: ["red", "blue", "green"] as Colour[], table: TEST_TABLE_IDS.threeGuardians };
  const fight = await inAFight(setUp);
  await fight.person.mutation(api.battles.start, {});
  const firstMoves = (await play(fight, attack, 4)).moves;

  // Reopening the app is only asking again. The answer is the same every time, and nothing is rolled meanwhile.
  const midway = await fight.view();
  const savedMidway = await fight.saved();
  expect(midway.status).toBe("going");
  expect(await fight.view()).toEqual(midway);
  expect(await fight.person.query(api.battles.view, {})).toEqual(midway);
  await fight.person.mutation(api.battles.start, {});
  expect(await fight.saved()).toEqual(savedMidway);
  // Asking for the events since a number gives only the later ones.
  const since = await fight.view(midway.eventCount - 3);
  expect(since).toMatchObject({ eventsFrom: midway.eventCount - 3, eventCount: midway.eventCount });
  expect(since.events).toEqual(midway.events.slice(-3));

  const rest = await play(fight);
  expect(rest.result).not.toBeNull();
  const moves = [...firstMoves, ...rest.moves];

  // Every call above loaded the battle from the database. Worked out in one go, the fight is the same.
  const team = fight.creatureIds.map((id, index) => ({ id, genes: genes(setUp.team[index]) }));
  const oneGo = uninterrupted(setUp.seed, setUp.table, team, moves);
  const saved = await fight.saved();
  expect(saved.events).toEqual(oneGo.events);
  expect(saved.battle).toEqual(oneGo.battle);
  expect(saved.wild.map((creature) => creature.genes)).toEqual(oneGo.group.map((creature) => creature.genes));
  // The Guardians did what Guardians do: they helped a hurt ally at least once.
  const helped = oneGo.events.some(
    (event) => event.type === "skillUsed" && event.byId.startsWith("wild-") && event.targetId?.startsWith("wild-"),
  );
  expect(helped).toBe(true);
});

test("a region's modifier reaches the fight's rules", async () => {
  // The same fight twice, once in plain Region 1 and once in Region 2, where red creatures deal twice the damage.
  const hits = async (region: { x: number; y: number }) => {
    const fight = await inAFight({ seed: 11, team: ["red"], table: TEST_TABLE_IDS.oneHunter, region });
    await fight.person.mutation(api.battles.start, {});
    await play(fight, attack, 3);
    const events = (await fight.saved()).events as BattleEvent[];
    return events.flatMap((event) => (event.type === "damage" ? [event.amount] : []));
  };
  const plain = await hits(REGION_1);
  const boosted = await hits(REGION_2);
  // Bigger hits end the fight sooner, so the second fight is compared hit for hit for as long as it lasted.
  expect(boosted.length).toBeGreaterThan(1);
  // Both sides are red here, so every hit is bigger: the modifier is never for one side alone (battle.md 6.1).
  // Each hit is rounded once, at the end, so twice a rounded hit can be one off.
  boosted.forEach((amount, index) => expect(Math.abs(amount - plain[index] * (1 + RED_IN_REGION_2.damagePercent / 100))).toBeLessThanOrEqual(1));
});

test("after a fight the team starts the next one at full Health with nothing on it", async () => {
  const fight = await inAFight({ seed: 5, table: TEST_TABLE_IDS.threeHunters });
  await fight.person.mutation(api.battles.start, {});
  // Each creature uses its Stun when it can pay for it, so mana has been spent when the fight ends.
  const stun: Chooser = (view) =>
    view.turn!.moves.some((move) => move.skillId === "placeholder-red-crown-1")
      ? { skillId: "placeholder-red-crown-1", targetId: "wild-1" }
      : attack(view);
  const { result } = await play(fight, stun);
  expect(result).not.toBeNull();
  const after = await fight.view();
  const mine = (view: Going) => view.creatures.filter((creature) => creature.side === "player");
  // The first fight left its mark: Health lost and mana spent or saved.
  expect(mine(after).some((creature) => creature.health < creature.fullHealth)).toBe(true);
  expect(mine(after).some((creature) => creature.mana !== STARTING_BATTLE_RULES.settings.mana.start)).toBe(true);
  // Nothing about Health, effects or mana is ever written onto the player's creatures. (A win does add EX points
  // to a gene, card #59; that is checked in convex/exProgress.test.ts.)
  const rows = await fight.t.run((ctx) => ctx.db.query("creatures").collect());
  expect(rows.map((row) => Object.keys(row).sort())).toEqual(
    rows.map(() => ["_creationTime", "_id", "breedCount", "createdAt", "genes", "origin", "ownerId", "parentIds"]),
  );

  const nextId = await stepIntoAFight(fight.t, fight.person, fight.name, { seed: 6, table: TEST_TABLE_IDS.threeHunters });
  await fight.person.mutation(api.battles.start, {});
  const next = (await fight.person.query(api.battles.view, { encounterId: nextId })) as Going;
  expect(next.status).toBe("going");
  for (const creature of mine(next)) {
    // Wild creatures may already have moved in the new fight. Whatever is missing or on a creature came from this fight alone.
    const lost = next.events.reduce(
      (sum, event) => (event.type === "damage" && event.targetId === creature.id ? sum + event.healthLost : sum),
      0,
    );
    expect(creature.fullHealth).toBe(STARTING_PLAIN_STATS.health);
    expect(creature.health).toBe(creature.fullHealth - lost);
    expect(creature.defeated).toBe(false);
    const { start, eachTurn } = STARTING_BATTLE_RULES.settings.mana;
    expect(creature.mana).toBe(next.turn!.creatureId === creature.id ? start + eachTurn : start);
    const landedNow = next.events.filter((event) => event.type === "effectApplied" && event.targetId === creature.id);
    expect(creature.effects).toHaveLength(landedNow.length);
  }
  // And when no wild creature has moved yet, that is simply full Health and no effects.
  const untouched = mine(next).filter((creature) => !next.events.some((event) => "targetId" in event && event.targetId === creature.id));
  expect(untouched.length).toBeGreaterThan(0);
  for (const creature of untouched) expect(creature).toMatchObject({ health: STARTING_PLAIN_STATS.health, effects: [] });
});

test("no fight is ever won without playing it: not one with nothing real to fight, not a boss, not a real one", async () => {
  // No encounter table has this name, so there is nothing real to fight yet.
  const nothing = await inAFight({ table: "no-such-table" });
  expect(await nothing.person.query(api.battles.view, {})).toMatchObject({ status: "notStarted", canStart: false });
  await expect(nothing.person.mutation(api.battles.start, {})).rejects.toThrow("There is nothing to fight here yet.");
  await expect(nothing.person.mutation(api.fights.fight, {})).rejects.toThrow("There is nothing to fight here yet.");
  expect((await nothing.fight()).outcome).toBeUndefined();
  expect(await nothing.battles()).toEqual([]);
  // The way out is to run. A fight that ended without a battle has none to show.
  await nothing.person.mutation(api.fights.runAway, {});
  expect((await nothing.fight()).outcome).toMatchObject({ result: "fled" });
  expect(await nothing.view()).toBeNull();

  // A boss that is not in the game has no battle either.
  const boss = await inAFight();
  await boss.t.run((ctx) => ctx.db.patch(boss.encounterId, { kind: "boss", encounterRef: "region-2-boss" }));
  await expect(boss.person.mutation(api.battles.start, {})).rejects.toThrow("Boss fights cannot be fought yet.");
  await expect(boss.person.mutation(api.fights.fight, {})).rejects.toThrow("There is nothing to fight here yet.");
  expect((await boss.fight()).outcome).toBeUndefined();

  // The table exists: the player is told to play it, before the battle has started and after.
  const real = await inAFight();
  const refusal = "This fight has to be played. Start the battle to fight it.";
  await expect(real.person.mutation(api.fights.fight, {})).rejects.toThrow(refusal);
  await real.person.mutation(api.battles.start, {});
  await expect(real.person.mutation(api.fights.fight, {})).rejects.toThrow(refusal);
  expect((await real.fight()).outcome).toBeUndefined();
  expect((await real.view()).status).toBe("going");
});

test("two tabs that play the same turn play it once: the second move does not count for the turn after it", async () => {
  const fight = await inAFight({ table: TEST_TABLE_IDS.threeHunters });
  await fight.person.mutation(api.battles.start, {});
  const view = await fight.view();
  const chosen = { skillId: "rest", seen: view!.status === "going" ? view!.eventCount : -1 };
  await fight.person.mutation(api.battles.move, chosen);
  const once = await fight.saved();
  await expect(fight.person.mutation(api.battles.move, chosen)).rejects.toThrow("That turn is over already.");
  expect(await fight.saved()).toEqual(once);
});

test("running away from a battle in progress leaves nothing to play", async () => {
  const fight = await inAFight({ table: TEST_TABLE_IDS.threeHunters });
  await fight.person.mutation(api.battles.start, {});
  await fight.person.mutation(api.battles.move, attack(await fight.view()));
  await fight.person.mutation(api.fights.runAway, {});

  expect((await fight.fight()).outcome).toMatchObject({ result: "fled", endedBy: "played" });
  expect(await fight.player()).toMatchObject({ position: place, energy: 17 });
  expect(await fight.person.query(api.battles.view, {})).toBeNull();
  expect(await fight.view()).toMatchObject({ status: "over", result: "fled", endedBy: "played", turn: null, upcomingTurns: [] });
  const left = await fight.saved();
  await expect(fight.person.mutation(api.battles.move, { skillId: PLAIN_ATTACK_ID, targetId: "wild-1" })).rejects.toThrow(
    "That fight is over.",
  );
  await expect(fight.person.mutation(api.battles.start, {})).rejects.toThrow("You are not in a fight.");
  expect(await fight.saved()).toEqual(left);
  await fight.person.mutation(api.walk.move, { direction: "up" });
});

test("a battle still going at the daily reset is lost, and cannot be played on", async () => {
  vi.useFakeTimers({ now: Date.parse("2026-12-27T20:00:00+08:00"), toFake: ["Date"] });
  const fight = await inAFight({ table: TEST_TABLE_IDS.threeHunters });
  await fight.person.mutation(api.battles.start, {});
  vi.setSystemTime(Date.parse("2026-12-28T03:00:00+08:00"));
  await fight.t.mutation(internal.reset.endFinishedDays, {});

  expect(await fight.view()).toMatchObject({ status: "over", result: "loss", endedBy: "reset", turn: null });
  await expect(fight.person.mutation(api.battles.move, { skillId: PLAIN_ATTACK_ID, targetId: "wild-1" })).rejects.toThrow(
    "That fight is over.",
  );
});

test("the team that fights is the one the map sent with the fight, not a team chosen afterwards", async () => {
  const fight = await inAFight({ team: ["red", "blue"] });
  const late = await give(fight.t, fight.name, genes("green"));
  await fight.person.mutation(api.team.choose, { creatureIds: [late] });
  await fight.person.mutation(api.battles.start, {});
  const mine = (await fight.view()).creatures.filter((creature) => creature.side === "player");
  expect(mine.map((creature) => [creature.id, creature.className])).toEqual([
    [fight.creatureIds[0], "Placeholder Red"],
    [fight.creatureIds[1], "Placeholder Blue"],
  ]);
});

test("a player with no team is told so in plain words and is not left stuck", async () => {
  // The map starts no fight without a team. A team can still be emptied after one has started.
  const fight = await inAFight({ team: [] });
  expect((await fight.fight()).teamIds).toEqual([]);
  const sentence = "You have no creature in your team. Choose your team and come back to this fight, or run away.";
  await expect(fight.person.mutation(api.battles.start, {})).rejects.toThrow(sentence);
  expect(await fight.battles()).toEqual([]);
  expect((await fight.fight()).outcome).toBeUndefined();
  // Leaving the team empty is no way to win.
  await expect(fight.person.mutation(api.fights.fight, {})).rejects.toThrow("This fight has to be played.");

  // One way out: choose a team now, and the same fight can be fought.
  const creature = await give(fight.t, fight.name, genes("red"));
  await fight.person.mutation(api.team.choose, { creatureIds: [creature] });
  await fight.person.mutation(api.battles.start, {});
  expect((await fight.view()).creatures.filter((one) => one.side === "player").map((one) => one.id)).toEqual([creature]);

  // The other way out: run away.
  const other = await inAFight({ team: [], name: "other" }, fight.t);
  await expect(other.person.mutation(api.battles.start, {})).rejects.toThrow(sentence);
  await other.person.mutation(api.fights.runAway, {});
  expect(await other.person.query(api.walk.here, {})).toMatchObject({ fight: null, canMove: true });

  // A team whose creatures were all released after the step is an empty team too.
  const released = await inAFight({ team: ["red"], name: "third" }, fight.t);
  await released.t.run((ctx) => ctx.db.patch(released.creatureIds[0], { releasedAt: 1 }));
  await expect(released.person.mutation(api.battles.start, {})).rejects.toThrow(sentence);
});

test("a team with a creature the game cannot read is told so in plain words and is not left stuck", async () => {
  const lostSkill = genes("red", { tail: { skillId: "a-skill-taken-out-of-the-game", ex: false, exPoints: 0 } });
  const fight = await inAFight({ team: ["red", lostSkill] });
  await expect(fight.person.mutation(api.battles.start, {})).rejects.toThrow(
    "One of your team's creatures has a skill the game does not know, so it cannot fight for now. " +
      "Choose a team without it and come back to this fight, or run away.",
  );
  expect(await fight.battles()).toEqual([]);
  expect((await fight.fight()).outcome).toBeUndefined();

  await fight.person.mutation(api.team.choose, { creatureIds: [fight.creatureIds[0]] });
  await fight.person.mutation(api.battles.start, {});
  expect((await play(fight)).result).not.toBeNull();
  expect(await fight.person.query(api.walk.here, {})).toMatchObject({ fight: null });
});

test("the battle screen is told what a player may see: skills, EX versions, costs, mana, targets and turn order", async () => {
  const exArms = genes("blue", { arms: { skillId: "placeholder-blue-arms-1", ex: true, exPoints: 100 } });
  const fight = await inAFight({ seed: 3, team: [exArms, "blue"], table: TEST_TABLE_IDS.oneExHunter });
  await fight.person.mutation(api.battles.start, {});
  const view = await fight.view();

  // The player's own creatures: all five skills, the EX version where the gene is EX.
  const [first, second] = view.creatures;
  const plainStrength = 25;
  expect(first.skills.map((skill) => skill.part)).toEqual([...BODY_PARTS]);
  expect(first.skills.find((skill) => skill.part === "arms")).toEqual({
    skillId: "placeholder-blue-arms-1",
    name: "Placeholder Blue Arms 1",
    description: "Made-up words of Placeholder Blue Arms 1.",
    exDescription: "Made-up EX words of Placeholder Blue Arms 1.",
    part: "arms",
    ex: true,
    target: "oneEnemy",
    effects: [{ effect: "strike", strength: plainStrength + TEST_EX_EXTRA_STRENGTH }],
    cost: 2,
    classId: "placeholder-blue",
    rare: false,
    artAssetKey: "placeholder-blue-arms-1",
  });
  expect(second.skills.find((skill) => skill.part === "arms")).toMatchObject({
    ex: false,
    effects: [{ effect: "strike", strength: plainStrength }],
  });

  // The creature whose turn it is: every skill it can pay for and the plain attack, each with who it may be aimed at.
  const actor = view.creatures.find((creature) => creature.id === view.turn!.creatureId)!;
  const moves = view.turn!.moves;
  // A player's own creature never has a "?" card (battle.md 5.2).
  expect(moves.map((move) => move.skillId)).toEqual([...actor.skills.map((skill) => (skill.hidden ? "?" : skill.skillId)), PLAIN_ATTACK_ID]);
  expect(moves.at(-1)).toEqual({
    skillId: PLAIN_ATTACK_ID,
    name: "Plain attack",
    part: null,
    cost: 0,
    ex: false,
    target: "oneEnemy",
    effects: [{ effect: "strike", strength: STARTING_BATTLE_RULES.settings.plainAttackStrength }],
    targets: ["wild-1"],
  });
  // Each of its skills says what it does in its own words. The plain attack has none.
  for (const move of moves.slice(0, -1)) expect(move.description).toBe(`Made-up words of ${move.name}.`);
  const targetsOf = (part: string) => moves.find((move) => move.part === part)!.targets;
  expect(targetsOf("arms")).toEqual(["wild-1"]);
  expect(targetsOf("eyes")).toEqual(fight.creatureIds);
  // The made-up blue crown hits every enemy and the tail is used on itself: neither takes a chosen target.
  expect(targetsOf("crown")).toBeNull();
  expect(targetsOf("tail")).toBeNull();

  // An effect that lands on a creature is shown on it.
  await fight.person.mutation(api.battles.move, { skillId: `placeholder-blue-mantle-1`, targetId: actor.id });
  const after = await fight.view();
  expect(after.creatures.find((creature) => creature.id === actor.id)!.effects).toContainEqual({
    kind: "recovery",
    size: expect.any(Number),
    turnsLeft: expect.any(Number),
  });

  // A wild creature lists its five parts. Its EX skill shows as EX once it has been seen used. Its mana is
  // there for everyone to see, and what a skill costs only once the skill can be read.
  await play(fight, attack, 4);
  const wild = (await fight.view()).creatures.find((creature) => creature.side === "wild")!;
  expect(wild.skills.map((skill) => skill.part)).toEqual([...BODY_PARTS]);
  const discovered = wild.skills.filter((skill) => !skill.hidden);
  expect(discovered.length).toBeGreaterThan(0);
  for (const skill of discovered) expect(skill).toMatchObject({ ex: true });
  expect(wild).toMatchObject({ mana: expect.any(Number), fullMana: 10 });
  for (const skill of wild.skills) expect("cost" in skill).toBe(!skill.hidden);
});

test("nothing that would let a player predict the wild side is ever sent", async () => {
  // A blue team against red wild creatures, so a red skill in the answer can only have come from the wild side.
  const fight = await inAFight({ seed: 99, team: ["blue", "blue", "blue"], table: TEST_TABLE_IDS.threeHunters });
  await fight.person.mutation(api.battles.start, {});
  const sent: unknown[] = [await fight.person.query(api.battles.view, {})];
  const wildGenes = new Map((await fight.saved()).wild.map((creature) => [creature.id, creature.genes]));
  let result: string | null = null;
  for (let count = 0; count < 300 && result === null; count += 1) {
    const view = await fight.view();
    const answer = await fight.person.mutation(api.battles.move, attack(view));
    sent.push(answer, await fight.view());
    result = answer.result;

    // After every move: a wild creature lists its five parts, shows only the skills that have been seen used
    // (battle.md 5.1; this player had discovered nothing before the fight), and none of its numbers.
    const now = await fight.view();
    const used = new Set(now.events.flatMap((event) => (event.type === "skillUsed" ? [event.skillId] : [])));
    for (const creature of now.creatures.filter((one) => one.side === "wild")) {
      expect(creature.skills.map((skill) => skill.part)).toEqual([...BODY_PARTS]);
      for (const card of creature.skills) {
        expect(card.hidden === true).toBe(!used.has(wildGenes.get(creature.id)![card.part!].skillId));
        if (!card.hidden) continue;
        expect(Object.keys(card).sort()).toEqual(["hidden", "key", "part", "partVisual"]);
        expect(card.partVisual).toEqual({ part: card.part, classId: expect.any(String), rare: expect.any(Boolean) });
      }
      expect(Object.keys(creature).sort()).toEqual(
        ["className", "classId", "defeated", "effects", "fullHealth", "fullMana", "health", "id", "mana", "side", "skills"].sort(),
      );
    }
  }
  expect(result).not.toBeNull();

  const saved = await fight.saved();
  const text = JSON.stringify(sent);
  // The words themselves: the seed, the styles, the sharpness, and how the saved battle keeps them.
  for (const word of ["seed", "style", "sharpness", "randomDraws", "genes", "turnOrder", "bar", ...WILD_STYLES]) {
    expect(text).not.toContain(`"${word}"`);
  }
  expect(text.toLowerCase()).not.toContain("seed");
  expect(text.toLowerCase()).not.toContain("sharp");
  expect(text.toLowerCase()).not.toContain("style");
  // A wild skill that was never used in the fight is nowhere in anything that was sent.
  const usedByWild = new Set(
    (saved.events as BattleEvent[]).flatMap((event) => (event.type === "skillUsed" && event.byId.startsWith("wild-") ? [event.skillId] : [])),
  );
  const wildSkillIds = saved.wild.flatMap((creature) => BODY_PARTS.map((part) => creature.genes[part].skillId));
  const neverUsed = wildSkillIds.filter((skillId) => !usedByWild.has(skillId));
  expect(neverUsed.length).toBeGreaterThan(0);
  for (const skillId of neverUsed) expect(text).not.toContain(skillId);
});

test("a battle shows the name each of the player's creatures has now, and saves none of them", async () => {
  const { person, creatureIds, saved, view } = await inAFight({ team: ["red", "red"] });
  await person.mutation(api.battles.start, {});
  // The battle was saved before anything had a name, as every older one was.
  const before = await view();
  expect(before.creatures.every((creature) => creature.name === undefined)).toBe(true);
  const row = await saved();

  await person.mutation(api.creatures.rename, { creatureId: creatureIds[1], name: "Mossy" });
  expect(await view()).toEqual({
    ...before,
    creatures: before.creatures.map((creature) => (creature.id === creatureIds[1] ? { ...creature, name: "Mossy" } : creature)),
  });
  expect(await saved()).toEqual(row);
});
