// @vitest-environment edge-runtime
import { afterEach, expect, test, vi } from "vitest";
import { BODY_PARTS, type Creature, type CreatureSkill, type SkillEffect } from "../packages/contracts/src/index.ts";
import {
  PLAIN_ATTACK_ID,
  playMove,
  startBattleWithEvents,
  STARTING_BATTLE_RULES,
  type BattleCreature,
  type BattleEvent,
} from "../packages/game-rules/src/battle/battle.ts";
import { classAndStats, STARTING_CREATURE_STAT_SETTINGS } from "../packages/game-rules/src/creature/class-and-stats.ts";
import { STARTING_DISCOVERY_SETTINGS, whatIsKnown } from "../packages/game-rules/src/discovery/discovery.ts";
import { STARTING_EX_SETTINGS } from "../packages/game-rules/src/ex/ex-progress.ts";
import { seededRandom } from "../packages/game-rules/src/random.ts";
import { api } from "./_generated/api";
import type { Doc, Id } from "./_generated/dataModel";
import type { BattleView } from "./battles";
import {
  discover,
  eventsFor,
  hiddenSkillKey,
  knownTo,
  revealedByEvents,
  shownSkillCard,
  skillCard,
  skillCards,
  skillCardsFromGenes,
  type Discovered,
  type ShownSkillCard,
} from "./discovery";
import schema from "./schema";
import { DISCOVERY_TABLE_IDS, DISCOVERY_TEST_CLASSES, VEIL_CLASS } from "./test.discovery";
import { emptyGame, newPlayerWithNothing as newPlayer } from "./test.setup";

// Undiscovered skills on the server (card #197, docs/design/battle.md section 5, D-75). The rules themselves
// have their own tests in packages/game-rules/src/discovery/. These play real fights on the server and read
// everything a browser is sent.
//
// The real class list and the real list of encounter tables are both empty for now, so these tests use made-up
// ones. The wild creatures are all of one made-up class, "Test Veil", whose skills have ids, names and numbers
// that appear nowhere else (convex/test.discovery.ts).
vi.mock("./classes", async () => ({ CLASSES: (await import("./test.discovery")).DISCOVERY_TEST_CLASSES }));
vi.mock("./encounterTables", async () => ({ ENCOUNTER_TABLES: (await import("./test.discovery")).DISCOVERY_TEST_TABLES }));

afterEach(() => {
  vi.restoreAllMocks();
});

type Game = ReturnType<typeof emptyGame>;
type Genes = Creature["genes"];
type Going = Extract<BattleView, { status: "going" | "over" }>;

const VEIL_SKILLS = VEIL_CLASS.skills;
const SKILL_BY_ID = new Map(DISCOVERY_TEST_CLASSES.flatMap((one) => one.skills).map((skill) => [skill.id, skill]));
const plain = (skillId: string): Discovered => ({ skillId, ex: false });
const exOf = (skillId: string): Discovered => ({ skillId, ex: true });
const keyOf = ({ skillId, ex }: Discovered) => `${skillId} ${ex ? "EX" : "plain"}`;

/** Five genes: skill number 1 of the made-up blue class on every part. */
function blue(change: Partial<Genes> = {}): Genes {
  const entries = BODY_PARTS.map((part) => [part, { skillId: `placeholder-blue-${part}-1`, ex: false, exPoints: 0 }]);
  return { ...(Object.fromEntries(entries) as Genes), ...change };
}
/** Five genes of the made-up Test Veil class: the first skill it has for each part, EX on the parts named. */
function veil(exParts: string[] = []): Genes {
  const entries = BODY_PARTS.map((part) => {
    const skill = VEIL_SKILLS.find((one) => one.part === part)!;
    return [part, { skillId: skill.id, ex: exParts.includes(part), exPoints: 0 }];
  });
  return Object.fromEntries(entries) as Genes;
}

const place = { region: { x: 1, y: 1 }, map: { x: 1, y: 1 }, tile: { x: 2, y: 2 } };

async function playerOf(t: Game, displayName: string) {
  const players = await t.run((ctx) => ctx.db.query("players").collect());
  return players.find((player) => player.displayName === displayName)!;
}

/** Puts a creature straight into the database for a player. Nothing but capture and breeding gives creatures out yet. */
async function give(t: Game, displayName: string, creatureGenes: Genes, change: Partial<Doc<"creatures">> = {}) {
  const { _id: ownerId } = await playerOf(t, displayName);
  return t.run((ctx) =>
    ctx.db.insert("creatures", { ownerId, genes: creatureGenes, origin: "starter", parentIds: [], breedCount: 0, createdAt: 1, ...change }),
  );
}

interface FightSetUp {
  name?: string;
  /** The genes of each creature in the player's team. Left out, it is three made-up blue creatures. */
  team?: Genes[];
  table?: string;
  seed?: number;
  /** What the player's saved list holds before the fight. */
  knownBefore?: Discovered[];
}

/** A new player with a team, standing in an open fight against Test Veil creatures that has not started. */
async function inAFight(setUp: FightSetUp = {}, t: Game = emptyGame()) {
  const name = setUp.name ?? "tala";
  const team = setUp.team ?? [blue(), blue(), blue()];
  const person = await newPlayer(t, name);
  const creatureIds: Id<"creatures">[] = [];
  for (const member of team) creatureIds.push(await give(t, name, member));
  await person.mutation(api.team.choose, { creatureIds });
  // Walks into a fight the real way: one step with the dice at 0. Then points the fight at a table and a seed.
  const { _id } = await playerOf(t, name);
  await t.run((ctx) =>
    ctx.db.patch(_id, { energy: 20, quietMovesLeft: 0, position: { ...place, tile: { x: 1, y: 2 } }, discovered: setUp.knownBefore ?? [] }),
  );
  vi.spyOn(Math, "random").mockReturnValue(0);
  await person.mutation(api.walk.move, { direction: "right" });
  vi.restoreAllMocks();
  const encounterId = await t.run(async (ctx) => {
    const fights = await ctx.db.query("encounters").collect();
    const fight = fights.find((one) => one.playerId === _id && !one.outcome)!;
    // One map next to the first one, where a group can be more than one creature (battle.md 2.5).
    await ctx.db.patch(fight._id, { position: { ...fight.position, map: { x: 0, y: 1 } }, encounterRef: setUp.table ?? DISCOVERY_TABLE_IDS.plain, seed: setUp.seed ?? 7 });
    return fight._id;
  });
  const player = () => playerOf(t, name);
  const saved = () => t.run(async (ctx) => (await ctx.db.query("battles").collect()).find((battle) => battle.encounterId === encounterId));
  const view = async () => (await person.query(api.battles.view, { encounterId })) as Going;
  return { t, person, name, team, creatureIds, encounterId, player, saved, view };
}
type Fight = Awaited<ReturnType<typeof inAFight>>;

/** The plain attack on the first enemy the server allows: the player's team shows nothing of its own, and the fight lasts. */
const plainAttack = (view: Going) => {
  const chosen = view.turn!.moves.find((move) => move.skillId === PLAIN_ATTACK_ID)!;
  return { skillId: chosen.skillId, targetId: chosen.targets![0] };
};

/**
 * Everything a browser can ask the server for while a fight is on the screen: every question the server answers,
 * each way it can be asked. `eventCount` is how many of the fight's events the browser already has.
 */
async function everythingABrowserCanAsk({ person, encounterId, creatureIds }: Fight, eventCount: number): Promise<unknown[]> {
  return [
    await person.query(api.battles.view, {}),
    await person.query(api.battles.view, { encounterId }),
    await person.query(api.battles.view, { encounterId, sinceEvent: eventCount }),
    await person.query(api.capture.view, {}),
    await person.query(api.capture.view, { encounterId }),
    await person.query(api.creatures.list, {}),
    await person.query(api.breeding.nests, {}),
    ...(creatureIds.length > 1 ? [await person.query(api.breeding.pair, { firstId: creatureIds[0], secondId: creatureIds[1] })] : []),
    await person.query(api.players.me, {}),
    await person.query(api.walk.here, {}),
    await person.query(api.walk.worldMap, {}),
    await person.query(api.tasks.list, {}),
    await person.query(api.feed.latest, {}),
  ];
}

/** The text that only one version of a skill has: its numbers, as a card would carry them. */
const numbersOf = (skill: CreatureSkill, ex: boolean) =>
  (ex ? skill.exEffects : skill.effects).flatMap((effect) => ("strength" in effect ? [`"strength":${effect.strength}`] : []));

/** What a creature of these made-up classes does with a skill: with an Attack of 100 that is its strength, in whole points. */
const asDone = (effects: readonly SkillEffect[]) =>
  effects.map((effect) => ("strength" in effect && !["speed", "empowerExpose", "mana"].includes(effect.effect) ? { ...effect, strength: Math.round(effect.strength) } : effect));

/** All that is sent about a skill the player has not discovered: the part, and how it looks. */
const hiddenCard = (creatureId: string, { part, classId, rare }: CreatureSkill) => ({
  hidden: true,
  key: `hidden:${creatureId}:${part}`,
  part,
  partVisual: { part, classId, rare },
});

/** One skill on one creature: which skill, and which version. */
interface Held {
  creatureId: string;
  own: boolean;
  skill: CreatureSkill;
  ex: boolean;
}
const heldIn = (creatureId: string, own: boolean, genes: Genes): Held[] =>
  BODY_PARTS.map((part) => ({ creatureId, own, skill: SKILL_BY_ID.get(genes[part].skillId)!, ex: genes[part].ex }));

/**
 * What this test works out for itself, without asking the code under test: everything the player knows at one
 * moment. It is what they knew before the fight, every skill on their own creatures (the plain version, and the
 * EX version of a gene that is EX), and every move the saved battle says has been used so far.
 */
function knownNow(fight: Fight, knownBefore: Discovered[], events: readonly BattleEvent[]) {
  const owned = fight.team.flatMap((genes) =>
    BODY_PARTS.flatMap((part) => (genes[part].ex ? [plain(genes[part].skillId), exOf(genes[part].skillId)] : [plain(genes[part].skillId)])),
  );
  const used = events.flatMap((event) =>
    event.type === "skillUsed" && event.skillId !== PLAIN_ATTACK_ID ? [{ skillId: event.skillId, ex: event.ex }] : [],
  );
  return new Set([...knownBefore, ...owned, ...used].map(keyOf));
}

/**
 * Reads everything the browser was sent at one moment, as text, and checks it against what the player knows:
 * - nothing of a Test Veil skill the player may not see is anywhere in it: not its id, its name, its words or its numbers;
 * - every wild creature lists its five parts, a discovered skill as its real card and any other as a bare "?" card;
 * - the player's own creatures never show a "?".
 * Returns how many "?" cards there were, and which versions of wild skills were shown.
 */
function checkWhatWasSent(sent: unknown[], known: Set<string>, holders: Held[], view: Going | null) {
  const text = JSON.stringify(sent);
  // A combo is not on any card, hidden or shown.
  expect(text).not.toContain("strongerIf");
  // Whoever holds a skill in a version the player may see: their own creatures, and wild creatures whose version is known.
  const mayBeSeen = holders.filter((held) => held.own || known.has(keyOf({ skillId: held.skill.id, ex: held.ex })));
  for (const skill of VEIL_SKILLS) {
    const shownSomewhere = mayBeSeen.filter((held) => held.skill.id === skill.id);
    if (shownSomewhere.length === 0) {
      expect(text, `the id of ${skill.name}`).not.toContain(skill.id);
      expect(text, `the name of ${skill.name}`).not.toContain(skill.name);
      expect(text, `the words of ${skill.name}`).not.toContain(skill.description);
    }
    // What EX adds is sent only for a version that is EX and may be seen, never beside a plain card.
    if (!shownSomewhere.some((held) => held.ex)) expect(text, `the EX words of ${skill.name}`).not.toContain(skill.exDescription);
    for (const ex of [false, true]) {
      if (shownSomewhere.some((held) => held.ex === ex)) continue;
      for (const numbers of numbersOf(skill, ex)) expect(text, `${skill.name}${ex ? " (EX)" : ""}: ${numbers}`).not.toContain(numbers);
    }
  }

  let hiddenCards = 0;
  const shownWild: string[] = [];
  if (!view) return { hiddenCards, shownWild };
  const viewText = JSON.stringify(view);
  for (const creature of view.creatures) {
    const held = holders.filter((one) => one.creatureId === creature.id);
    expect(creature.skills.map((card) => card.part)).toEqual([...BODY_PARTS]);
    creature.skills.forEach((card, index) => {
      const { skill, ex, own } = held[index];
      if (own || known.has(keyOf({ skillId: skill.id, ex }))) {
        // The real card, whole: its name and what this version does.
        // Everything on the card is the skill's, but for its numbers: those are what this creature does with it.
        const { effects, changed, ...rest } = card as ShownSkillCard;
        const { effects: written, ...expected } = shownSkillCard(skill, ex);
        expect(rest).toEqual(expected);
        expect(changed?.normal ?? effects).toEqual(asDone(written));
        for (const word of [skill.id, skill.name, skill.description, ...(ex ? [skill.exDescription] : [])]) expect(viewText).toContain(word);
        if (!own) shownWild.push(keyOf({ skillId: skill.id, ex }));
      } else {
        // A "?" card: its body part and how that looks, a stand-in made of the creature and the part, and nothing else.
        expect(card).toEqual(hiddenCard(creature.id, skill));
        hiddenCards += 1;
      }
    });
  }
  return { hiddenCards, shownWild };
}

/** Every saved row of the game, table by table. */
const everythingSaved = (t: Game) =>
  t.run(async (ctx) => {
    const tables = Object.keys(schema.tables) as (keyof typeof schema.tables)[];
    const rows = await Promise.all(tables.map((table) => ctx.db.query(table).collect()));
    return Object.fromEntries(tables.map((table, index) => [table, rows[index]]));
  });
/** The same, without the one thing discovery may write, and without the battle rows a move rewrites anyway. */
function apartFromDiscovery(saved: Awaited<ReturnType<typeof everythingSaved>>) {
  const players = (saved.players as Doc<"players">[]).map(({ discovered: _discovered, ...rest }) => rest);
  return { ...saved, players, battles: null };
}

/**
 * Plays a whole fight and, at every step, reads everything the browser was sent: before the battle starts,
 * after it starts, after every move and once it is over. Returns what it saw on the way.
 */
async function fightAndWatch(setUp: FightSetUp) {
  const fight = await inAFight(setUp);
  const knownBefore = setUp.knownBefore ?? [];
  const own = fight.team.flatMap((genes, index) => heldIn(fight.creatureIds[index], true, genes));

  const before = await everythingABrowserCanAsk(fight, 0);
  expect(before[0]).toMatchObject({ status: "notStarted" });

  const started = await fight.person.mutation(api.battles.start, {});
  const wild = (await fight.saved())!.wild;
  const holders = [...own, ...wild.flatMap((creature) => heldIn(creature.id, false, creature.genes))];
  // Before the battle started the same wild creatures stood there, and nothing was sent of a skill that is a "?" in it.
  checkWhatWasSent(before, knownNow(fight, knownBefore, []), holders, null);
  // Not even one the player knows is sent as a card there: only the name of its picture, as in the collection.
  for (const { parts } of (before[0] as { wild: { parts: object[] }[] }).wild) {
    for (const part of parts) expect(["artAssetKey", "classId", "part", "rare"]).toEqual(expect.arrayContaining(Object.keys(part)));
  }
  const wildVersions = new Set(holders.filter((held) => !held.own).map((held) => keyOf({ skillId: held.skill.id, ex: held.ex })));

  let list = (await fight.player()).discovered;
  let eventCount = 0;
  let mostHiddenCards = 0;
  let result: string | null = null;
  const discoveredInTheFight = new Set<string>();
  const hiddenAtFirst = new Set<string>();

  /**
   * One step: the answer to what the player just did, then everything the browser can ask afterwards. Starting
   * the battle answers with no events, so what was used before the player's first turn shows in the view only.
   */
  const step = async (answer: unknown, answerHasEvents = true) => {
    const saved = (await fight.saved())!;
    const events = saved.events as BattleEvent[];
    const known = knownNow(fight, knownBefore, events);
    const view = await fight.view();
    const sent = [answer, ...(await everythingABrowserCanAsk(fight, eventCount))];
    const { hiddenCards, shownWild } = checkWhatWasSent(sent, known, holders, view);
    mostHiddenCards = Math.max(mostHiddenCards, hiddenCards);
    // The collection may show any skill that is known, so it is checked by itself: those in it are, whichever creature had them.
    const book = (await fight.person.query(api.creatures.skillBook, {}))!;
    for (const one of book.discovered) expect(known).toContain(keyOf(one));

    // The moment a "?" move is used it is discovered (5.3): the very answer that reports the move names it.
    const justUsed = revealedByEvents(events.slice(eventCount)).map(keyOf).filter((key) => wildVersions.has(key));
    for (const key of justUsed) {
      if (answerHasEvents) expect(JSON.stringify(answer)).toContain(key.split(" ")[0]);
      expect(shownWild).toContain(key);
    }
    // And it is saved in the same step: the saved list holds every move used so far and every skill the team has.
    const now = (await fight.player()).discovered;
    for (const key of known) expect(now.map(keyOf)).toContain(key);
    // The saved list never shrinks, never changes what it held, and never lists anything twice.
    expect(now.slice(0, list.length)).toEqual(list);
    expect(new Set(now.map(keyOf)).size).toBe(now.length);
    list = now;
    eventCount = events.length;
    return { known, view };
  };

  const first = await step(started, false);
  for (const key of wildVersions) if (!first.known.has(key)) hiddenAtFirst.add(key);

  for (let moves = 0; moves < 300 && result === null; moves += 1) {
    const view = await fight.view();
    const savedBefore = apartFromDiscovery(await everythingSaved(fight.t));
    const answer = await fight.person.mutation(api.battles.move, plainAttack(view));
    result = answer.result;
    // A move that does not end the fight saves the battle and what was discovered, and nothing else at all (5.5).
    if (result === null) expect(apartFromDiscovery(await everythingSaved(fight.t))).toEqual(savedBefore);
    const { known } = await step(answer);
    for (const key of hiddenAtFirst) if (known.has(key)) discoveredInTheFight.add(key);
  }
  expect(result).not.toBeNull();
  const over = await fight.view();
  expect(over.status).toBe("over");
  const neverUsed = [...hiddenAtFirst].filter((key) => !discoveredInTheFight.has(key));
  return { fight, wild, hiddenAtFirst, discoveredInTheFight, neverUsed, mostHiddenCards, list };
}

test("a hidden card never reaches the browser: in a whole fight, nothing of a wild skill is sent until it is used, and from that answer on it is", async () => {
  // A blue team that has discovered nothing, against three Test Veil creatures that use random skills.
  const { hiddenAtFirst, discoveredInTheFight, neverUsed, mostHiddenCards, list } = await fightAndWatch({ seed: 7 });
  // The fight really did all three: wild cards started as a "?", some were discovered on the way by being used,
  // and some were never used and stayed a "?" to the end.
  expect(mostHiddenCards).toBeGreaterThan(0);
  expect(hiddenAtFirst.size).toBeGreaterThan(0);
  expect(discoveredInTheFight.size).toBeGreaterThan(0);
  expect(neverUsed.length).toBeGreaterThan(0);
  // Only what was used or owned was saved: nothing that stayed hidden is in the player's list.
  for (const key of neverUsed) expect(list.map(keyOf)).not.toContain(key);
  expect(list.every((entry) => entry.ex === false)).toBe(true);
});

test("the EX version is hidden apart from the plain one: knowing every plain version shows nothing of an EX card until it is used", async () => {
  // Every wild gene is EX, and the player already knows the plain version of every Test Veil skill.
  const knownBefore = VEIL_SKILLS.map((skill) => plain(skill.id));
  const { hiddenAtFirst, discoveredInTheFight, neverUsed, mostHiddenCards, list } = await fightAndWatch({
    table: DISCOVERY_TABLE_IDS.allEx,
    seed: 11,
    knownBefore,
  });
  expect(mostHiddenCards).toBeGreaterThan(0);
  expect([...hiddenAtFirst].every((key) => key.endsWith(" EX"))).toBe(true);
  expect(discoveredInTheFight.size).toBeGreaterThan(0);
  expect(neverUsed.length).toBeGreaterThan(0);
  // The plain versions are still in the list, the EX versions that were used have joined them, and no other has.
  for (const known of knownBefore) expect(list).toContainEqual(known);
  for (const key of discoveredInTheFight) expect(list.map(keyOf)).toContain(key);
  for (const key of neverUsed) expect(list.map(keyOf)).not.toContain(key);
});

test("the plain version is hidden apart from the EX one, and one skill met in both versions is told apart", async () => {
  // Two genes of every wild creature are EX, so the same skill can be plain on one creature and EX on another.
  // The player already knows the EX version of every Test Veil skill, and no plain version.
  const knownBefore = VEIL_SKILLS.map((skill) => exOf(skill.id));
  const { wild, hiddenAtFirst, discoveredInTheFight, neverUsed } = await fightAndWatch({
    table: DISCOVERY_TABLE_IDS.someEx,
    seed: 1,
    knownBefore,
  });
  const versions = wild.flatMap((creature) => BODY_PARTS.map((part) => creature.genes[part]));
  expect(versions.some((gene) => gene.ex) && versions.some((gene) => !gene.ex)).toBe(true);
  // One skill is in this fight in both versions.
  expect(versions.some((gene) => gene.ex && versions.some((other) => !other.ex && other.skillId === gene.skillId))).toBe(true);
  // Only plain versions were ever hidden: the EX ones were known from the start.
  expect(hiddenAtFirst.size).toBeGreaterThan(0);
  expect([...hiddenAtFirst].every((key) => key.endsWith(" plain"))).toBe(true);
  expect(discoveredInTheFight.size).toBeGreaterThan(0);
  expect(neverUsed.length).toBeGreaterThan(0);
});

test("a player's own creatures never show a ?, and a skill they own is not hidden on a wild creature either", async () => {
  // One of the team is a Test Veil creature with an EX gene. The saved list is empty: nothing was ever saved for it.
  const { fight, wild, hiddenAtFirst, list } = await fightAndWatch({ team: [veil(["arms"]), blue(), blue()], seed: 7 });
  const mine = veil(["arms"]);
  const owned = new Set(BODY_PARTS.map((part) => mine[part].skillId));
  // A wild creature has one of the same skills in its plain version, which was never a "?" for this player.
  const shared = wild.flatMap((creature) => BODY_PARTS.map((part) => creature.genes[part])).filter((gene) => owned.has(gene.skillId));
  expect(shared.length).toBeGreaterThan(0);
  for (const gene of shared) expect(hiddenAtFirst).not.toContain(keyOf(gene));
  // What the creature has was written into the saved list the first time anything was saved: here, the start.
  for (const part of BODY_PARTS) expect(list).toContainEqual(plain(mine[part].skillId));
  expect(list).toContainEqual(exOf(mine.arms.skillId));
  // Every card of every creature of the player's, at the end as at every step before, is a real one.
  const over = await fight.view();
  for (const creature of over.creatures.filter((one) => one.side === "player")) {
    for (const card of creature.skills) expect(card.hidden).toBeUndefined();
  }
});

test("a discovery is for good: it outlasts releasing the creature, and the saved list alone carries it", async () => {
  const fight = await inAFight({ seed: 7 });
  // A creature the player owned before any of this was built: nothing has ever been saved for it.
  const oldId = await give(fight.t, fight.name, veil());
  expect((await fight.player()).discovered).toEqual([]);
  await fight.person.mutation(api.battles.start, {});
  const owned = BODY_PARTS.map((part) => veil()[part].skillId);
  const sharedCards = async () =>
    (await fight.view()).creatures
      .filter((creature) => creature.side === "wild")
      .flatMap((creature) => creature.skills)
      .filter((card) => !card.hidden && owned.includes(card.skillId));
  const shown = (await sharedCards()).length;
  expect(shown).toBeGreaterThan(0);
  // Starting the battle wrote the creature's parts into the saved list.
  const saved = (await fight.player()).discovered;
  for (const skillId of owned) expect(saved).toContainEqual(plain(skillId));

  // The player lets the creature go. Nothing is forgotten.
  await fight.t.run((ctx) => ctx.db.patch(oldId, { releasedAt: Date.now() }));
  expect(await sharedCards()).toHaveLength(shown);
  await fight.person.mutation(api.battles.move, plainAttack(await fight.view()));
  expect((await fight.player()).discovered.slice(0, saved.length)).toEqual(saved);
  expect(await sharedCards()).toHaveLength(shown);

  // Even with the creature's row gone altogether, which the game never does, the saved list still shows them.
  await fight.t.run((ctx) => ctx.db.delete(oldId));
  expect(await sharedCards()).toHaveLength(shown);
});

test("a fight that was already going when this was built gives nothing away: a move not yet in the list stays a ? until the next move saves it", async () => {
  const fight = await inAFight({ seed: 7 });
  await fight.person.mutation(api.battles.start, {});
  // Play until a wild creature has used one of its skills.
  let used: Discovered[] = [];
  for (let moves = 0; moves < 50 && used.length === 0; moves += 1) {
    await fight.person.mutation(api.battles.move, plainAttack(await fight.view()));
    used = revealedByEvents((await fight.saved())!.events as BattleEvent[]).filter((entry) => VEIL_SKILLS.some((skill) => skill.id === entry.skillId));
  }
  expect(used.length).toBeGreaterThan(0);
  // As if those moves were played before discovery was saved: the list is empty again.
  const { _id } = await fight.player();
  await fight.t.run((ctx) => ctx.db.patch(_id, { discovered: [] }));

  // The events are still there, and still say what happened. They no longer name the skills.
  const view = await fight.view();
  const text = JSON.stringify([view, ...(await everythingABrowserCanAsk(fight, 0))]);
  for (const { skillId } of used) {
    expect(text).not.toContain(skillId);
    expect(text).not.toContain(SKILL_BY_ID.get(skillId)!.name);
  }
  const pointing = view.events.filter((event) => event.type === "skillUsed" && event.skillId.startsWith("hidden:"));
  expect(pointing.length).toBeGreaterThan(0);
  for (const event of pointing) expect(event).toMatchObject({ skillId: expect.stringMatching(/^hidden:wild-\d:(crown|eyes|arms|mantle|tail)$/), ex: false });
  expect(view.creatures.filter((creature) => creature.side === "wild").flatMap((creature) => creature.skills).every((card) => card.hidden)).toBe(true);

  // The next move saves every move the fight has had, the earlier ones included, and they read normally again.
  await fight.person.mutation(api.battles.move, plainAttack(view));
  for (const entry of used) expect((await fight.player()).discovered).toContainEqual(entry);
  const after = await fight.view();
  expect(after.events.some((event) => "skillId" in event && event.skillId?.startsWith("hidden:"))).toBe(false);
  for (const { skillId } of used) expect(JSON.stringify(after)).toContain(SKILL_BY_ID.get(skillId)!.name);
});

test("a creature released before anything was saved for it still counts: it was the player's", async () => {
  const fight = await inAFight({ seed: 7 });
  await give(fight.t, fight.name, veil(), { releasedAt: 5 });
  expect((await fight.player()).discovered).toEqual([]);
  await fight.person.mutation(api.battles.start, {});
  const owned = BODY_PARTS.map((part) => veil()[part].skillId);
  for (const skillId of owned) expect((await fight.player()).discovered).toContainEqual(plain(skillId));
  const wildCards = (await fight.view()).creatures.filter((creature) => creature.side === "wild").flatMap((creature) => creature.skills);
  expect(wildCards.some((card) => !card.hidden && owned.includes(card.skillId))).toBe(true);
  expect(wildCards.some((card) => card.hidden)).toBe(true);
});

test("one player's discoveries are their own: they show nothing to another player", async () => {
  const t = emptyGame();
  // Bayani fights the Test Veil creatures to the end and discovers what they use.
  const theirs = await inAFight({ name: "bayani", seed: 7 }, t);
  await theirs.person.mutation(api.battles.start, {});
  for (let moves = 0, result: string | null = null; moves < 300 && result === null; moves += 1) {
    ({ result } = await theirs.person.mutation(api.battles.move, plainAttack(await theirs.view())));
  }
  const veilIds = new Set(VEIL_SKILLS.map((skill) => skill.id));
  expect((await theirs.player()).discovered.some((entry) => veilIds.has(entry.skillId))).toBe(true);

  // Tala then meets the very same wild creatures, having discovered nothing.
  const mine = await inAFight({ name: "tala", seed: 7 }, t);
  const before = await everythingABrowserCanAsk(mine, 0);
  await mine.person.mutation(api.battles.start, {});
  const saved = (await mine.saved())!;
  expect(saved.wild).toEqual((await theirs.saved())!.wild);
  // Whatever the wild creatures used before Tala's first turn is hers now. Nothing of Bayani's is.
  const usedSoFar = revealedByEvents(saved.events as BattleEvent[]);
  expect((await mine.player()).discovered.filter((entry) => veilIds.has(entry.skillId))).toEqual(usedSoFar.filter((entry) => veilIds.has(entry.skillId)));
  const sent = [...before, ...(await everythingABrowserCanAsk(mine, 0))];
  const holders = [
    ...mine.team.flatMap((genes, index) => heldIn(mine.creatureIds[index], true, genes)),
    ...saved.wild.flatMap((creature) => heldIn(creature.id, false, creature.genes)),
  ];
  const { hiddenCards } = checkWhatWasSent(sent, knownNow(mine, [], saved.events as BattleEvent[]), holders, await mine.view());
  expect(hiddenCards).toBeGreaterThan(0);
  // And Tala's fight changed nothing of Bayani's.
  const bayani = await theirs.player();
  await mine.person.mutation(api.battles.move, plainAttack(await mine.view()));
  expect((await theirs.player()).discovered).toEqual(bayani.discovered);
});

test("the capture step and the collection send no skill of a wild creature: only its id and its class", async () => {
  const fight = await inAFight({ table: DISCOVERY_TABLE_IDS.one, seed: 3 });
  await fight.person.mutation(api.battles.start, {});
  let result: string | null = null;
  for (let moves = 0; moves < 300 && result === null; moves += 1) {
    const view = await fight.view();
    const chosen = view.turn!.moves.find((move) => move.skillId.endsWith("-arms-1")) ?? view.turn!.moves.find((move) => move.skillId === PLAIN_ATTACK_ID)!;
    ({ result } = await fight.person.mutation(api.battles.move, { skillId: chosen.skillId, targetId: chosen.targets![0] }));
  }
  expect(result).toBe("win");
  const saved = (await fight.saved())!;
  const capture = (await fight.person.query(api.capture.view, { encounterId: fight.encounterId }))!;
  expect(capture.creatures.map((creature) => Object.keys(creature).sort())).toEqual([["attempt", "choices", "classId", "className", "id", "price"]]);
  expect(capture.creatures[0]).toMatchObject({ id: "wild-1", classId: "test-veil", className: "Test Veil" });
  // Nothing of the wild creature's skills is in it, used or not, and nothing the player has not discovered is anywhere else.
  for (const skill of VEIL_SKILLS) {
    expect(JSON.stringify(capture)).not.toContain(skill.id);
    expect(JSON.stringify(capture)).not.toContain(skill.name);
  }
  const holders = [
    ...fight.team.flatMap((genes, index) => heldIn(fight.creatureIds[index], true, genes)),
    ...heldIn("wild-1", false, saved.wild[0].genes),
  ];
  const sent = await everythingABrowserCanAsk(fight, 0);
  const { hiddenCards } = checkWhatWasSent(sent, knownNow(fight, [], saved.events as BattleEvent[]), holders, await fight.view());
  expect(hiddenCards).toBeGreaterThan(0);
});

test("the collection is told what was discovered and how many there are, and nothing else of the rest (5.4)", async () => {
  const t = emptyGame();
  const person = await newPlayer(t, "tala");
  const book = async () => (await person.query(api.creatures.skillBook, {}))!;
  const counts = Object.fromEntries(
    DISCOVERY_TEST_CLASSES.map(({ id, skills }) => [id, Object.fromEntries(BODY_PARTS.map((part) => [part, skills.filter((skill) => skill.part === part).length]))]),
  );
  // A player who knows nothing gets the numbers, and no name, id, picture or rarity.
  expect(await book()).toEqual({ discovered: [], count: counts });

  const [seen, seenAsEx, ...unseen] = VEIL_SKILLS;
  await t.run(async (ctx) => {
    const player = (await ctx.db.query("players").first())!;
    await ctx.db.patch(player._id, { discovered: [plain(seen.id), exOf(seenAsEx.id)] });
  });
  await give(t, "tala", blue());
  const saved = await everythingSaved(t);
  const { discovered, count } = await book();
  const card = (id: string) => discovered.find(({ skillId }) => skillId === id)!;
  expect(discovered.map(({ skillId, ex }) => ({ skillId, ex }))).toEqual(
    expect.arrayContaining([plain(seen.id), exOf(seenAsEx.id), ...BODY_PARTS.map((part) => plain(blue()[part].skillId))]),
  );
  expect(discovered).toHaveLength(2 + BODY_PARTS.length);
  expect(card(seen.id).skill).toMatchObject({ name: seen.name, effects: seen.effects });
  // Only its EX version was seen, so it is that card. Of a plain one the EX words are not sent.
  expect(card(seenAsEx.id).skill.effects).toEqual(seenAsEx.exEffects);
  expect(card(seen.id).skill).not.toHaveProperty("exDescription");
  // The numbers do not move with what is known, and the rest is not named anywhere.
  expect(count).toEqual(counts);
  const sent = JSON.stringify({ discovered, count });
  expect(unseen.length).toBeGreaterThan(0);
  for (const { id, name } of unseen) for (const text of [id, name]) expect(sent).not.toContain(`"${text}"`);
  // Looking saves nothing, and nobody who is signed out is told anything.
  expect(await everythingSaved(t)).toEqual(saved);
  expect(await t.query(api.creatures.skillBook, {})).toBeNull();
});

test("discovery gives nothing: saving one writes the player's list, once, and nothing else", async () => {
  const fight = await inAFight();
  const { _id } = await fight.player();
  const before = await everythingSaved(fight.t);
  const found = [plain("umbral-crest"), exOf("umbral-crest"), plain("umbral-crest")];
  const writes = await fight.t.run(async (ctx) => {
    const patch = vi.spyOn(ctx.db, "patch");
    const insert = vi.spyOn(ctx.db, "insert");
    const replace = vi.spyOn(ctx.db, "replace");
    const remove = vi.spyOn(ctx.db, "delete");
    await discover(ctx, { _id }, found);
    return { patches: patch.mock.calls, others: insert.mock.calls.length + replace.mock.calls.length + remove.mock.calls.length };
  });
  // One write: the list, with the team's own parts and what was found, each once.
  const expected = [...fight.team.flatMap((genes) => BODY_PARTS.map((part) => plain(genes[part].skillId))), plain("umbral-crest"), exOf("umbral-crest")];
  const list = expected.filter((entry, index) => expected.findIndex((other) => keyOf(other) === keyOf(entry)) === index);
  expect(writes).toEqual({ patches: [[_id, { discovered: list }]], others: 0 });
  // No XP, no energy, no EX, no creature, no fight: every other saved thing is exactly as it was.
  const after = await everythingSaved(fight.t);
  expect((await fight.player()).discovered).toEqual(list);
  expect({ ...after, battles: null }).not.toEqual({ ...before, battles: null });
  expect(apartFromDiscovery(after)).toEqual(apartFromDiscovery(before));
  expect(after.battles).toEqual(before.battles);

  // With nothing new there is no write at all.
  const again = await fight.t.run(async (ctx) => {
    const patch = vi.spyOn(ctx.db, "patch");
    await discover(ctx, { _id }, [exOf("umbral-crest")]);
    await discover(ctx, { _id });
    return patch.mock.calls.length;
  });
  expect(again).toBe(0);
  expect(await everythingSaved(fight.t)).toEqual(after);
});

test("the saved list only grows, whatever order discoveries are saved in, and a copy of the player loaded earlier loses nothing", async () => {
  const fight = await inAFight();
  const stale = await fight.player();
  const lists: Discovered[][] = [];
  await fight.t.run(async (ctx) => {
    // The same copy of the player is passed every time, as one step of the game does: each call reads the row again.
    for (const found of [[plain("gloam-horn")], [exOf("gloam-horn"), plain("gloam-horn")], [], [plain("reed-snap")], [plain("gloam-horn")]]) {
      await discover(ctx, stale, found);
      lists.push((await ctx.db.get(stale._id))!.discovered);
    }
  });
  for (let index = 1; index < lists.length; index += 1) expect(lists[index].slice(0, lists[index - 1].length)).toEqual(lists[index - 1]);
  const last = lists.at(-1)!;
  expect(new Set(last.map(keyOf)).size).toBe(last.length);
  for (const entry of [plain("gloam-horn"), exOf("gloam-horn"), plain("reed-snap")]) expect(last).toContainEqual(entry);
  // What the answer says is known is the saved list, and nothing more.
  const known = await fight.t.run(async (ctx) => [...(await discover(ctx, stale))]);
  expect(known).toEqual([...whatIsKnown(last, [], STARTING_DISCOVERY_SETTINGS)]);
});

test("collecting a hatched egg discovers the offspring's parts, a mutated part included", async () => {
  const fight = await inAFight();
  const { _id: ownerId } = await fight.player();
  // An egg whose crown is a skill neither parent has, as a mutation gives, and which the player has never seen.
  const offspring = { crown: "gloam-horn", eyes: "placeholder-blue-eyes-1", arms: "placeholder-blue-arms-1", mantle: "placeholder-blue-mantle-1", tail: "placeholder-blue-tail-1" };
  const eggId = await fight.t.run((ctx) =>
    ctx.db.insert("eggs", { ownerId, nest: 1, parentIds: [fight.creatureIds[0], fight.creatureIds[1]], genes: offspring, seed: 1, hatchesAt: Date.now() - 1 }),
  );
  expect((await fight.player()).discovered).toEqual([]);
  const before = await everythingSaved(fight.t);
  await fight.person.mutation(api.breeding.collect, { eggId });
  const list = (await fight.player()).discovered;
  expect(list).toContainEqual(plain("gloam-horn"));
  for (const skillId of Object.values(offspring)) expect(list).toContainEqual(plain(skillId));
  expect(list.every((entry) => entry.ex === false)).toBe(true);
  // Nothing but the new creature, the egg that is gone and the list changed: no energy and no XP came of it.
  const after = await everythingSaved(fight.t);
  expect(apartFromDiscovery({ ...after, creatures: [], eggs: [] })).toEqual(apartFromDiscovery({ ...before, creatures: [], eggs: [] }));
});

test("a gene that becomes EX after a win is an EX version the player owns, so it is discovered then and not before", async () => {
  // Three blue creatures, each one win away from its arms becoming EX. Every other gene is EX already.
  const { pointsNeeded } = STARTING_EX_SETTINGS;
  const exValue = 5;
  const nearly = Object.fromEntries(
    BODY_PARTS.map((part) => [part, { skillId: `placeholder-blue-${part}-1`, ex: part !== "arms", exPoints: part === "arms" ? pointsNeeded - exValue : pointsNeeded }]),
  ) as Genes;
  const fight = await inAFight({ team: [nearly, nearly, nearly], table: DISCOVERY_TABLE_IDS.one, seed: 3 });
  await fight.person.mutation(api.battles.start, {});
  const arms = "placeholder-blue-arms-1";
  let result: string | null = null;
  for (let moves = 0; moves < 300 && result === null; moves += 1) {
    // Until the win, the plain version is in the list and the EX version is not, though it is used all fight long.
    const now = (await fight.player()).discovered;
    expect(now).toContainEqual(plain(arms));
    expect(now).not.toContainEqual(exOf(arms));
    const view = await fight.view();
    const chosen = view.turn!.moves.find((move) => move.skillId === arms) ?? view.turn!.moves.find((move) => move.skillId === PLAIN_ATTACK_ID)!;
    ({ result } = await fight.person.mutation(api.battles.move, { skillId: chosen.skillId, targetId: chosen.targets![0] }));
  }
  expect(result).toBe("win");
  expect((await fight.view()).exAwards.every((award) => award.becameEx && award.part === "arms")).toBe(true);
  expect((await fight.player()).discovered).toContainEqual(exOf(arms));
});

// ---------------------------------------------------------------------------------------------------------------
// The helpers by themselves: what the PvP match and the draft will call (not built in this branch)
// ---------------------------------------------------------------------------------------------------------------

const skillOf = (skillId: string) => SKILL_BY_ID.get(skillId)!;
const knowing = (...saved: Discovered[]) => whatIsKnown(saved, [], STARTING_DISCOVERY_SETTINGS);

test("a ? card carries the body part and a stand-in made of the creature and the part, how the part looks, and nothing of the skill", () => {
  const rake = skillOf("thorn-rake");
  const card = skillCard(knowing(), { creatureId: "wild-2", own: false }, rake, true);
  expect(card).toEqual({ hidden: true, key: "hidden:wild-2:arms", part: "arms", partVisual: { part: "arms", classId: "test-veil", rare: false } });
  expect(hiddenSkillKey("wild-2", "arms")).toBe("hidden:wild-2:arms");
  const text = JSON.stringify(card);
  for (const word of [rake.id, rake.name, rake.description, rake.exDescription, "words", "strength", "target", "effects", "oneEnemy", "strike", "ex", "strongerIf", "provoke"]) expect(text).not.toContain(word);
  // The same hidden skill on another creature, or on another part, has another stand-in.
  expect(skillCard(knowing(), { creatureId: "wild-3", own: false }, rake, true)).toMatchObject({ key: "hidden:wild-3:arms" });
  expect(skillCard(knowing(), { creatureId: "wild-2", own: false }, skillOf("reed-snap"), false)).toMatchObject({ key: "hidden:wild-2:tail" });
});

test("the real card is sent when the viewer has discovered that version, or the creature is their own", () => {
  const rake = skillOf("thorn-rake");
  const look = { classId: "test-veil", rare: false, artAssetKey: "thorn-rake" };
  const real = { skillId: "thorn-rake", name: "Thorn Rake", description: rake.description, part: "arms", ex: false, cost: 2, target: "oneEnemy", effects: rake.effects, ...look };
  // The EX card says what EX adds as well. The plain card does not.
  const realEx = { ...real, ex: true, exDescription: rake.exDescription, effects: rake.exEffects };
  const on = { creatureId: "wild-1", own: false };
  expect(skillCard(knowing(plain("thorn-rake")), on, rake, false)).toEqual(real);
  expect(skillCard(knowing(exOf("thorn-rake")), on, rake, true)).toEqual(realEx);
  // Each version by itself: knowing one does not show the other.
  expect(skillCard(knowing(plain("thorn-rake")), on, rake, true)).toMatchObject({ hidden: true });
  expect(skillCard(knowing(exOf("thorn-rake")), on, rake, false)).toMatchObject({ hidden: true });
  // A player's own creature never shows a "?" (5.2), whatever their list holds.
  expect(skillCard(knowing(), { creatureId: "mine", own: true }, rake, true)).toEqual(realEx);
});

test("a saved creature's cards are read from its genes, for a screen outside a battle such as the draft", () => {
  const genes = veil(["tail"]);
  const known = knowing(plain(genes.crown.skillId), plain(genes.tail.skillId));
  const cards = skillCardsFromGenes(known, { id: "theirs", genes }, false);
  expect(cards.map((card) => card.part)).toEqual([...BODY_PARTS]);
  expect(cards[0]).toEqual(shownSkillCard(skillOf(genes.crown.skillId), false));
  // The tail is EX on this creature, and only the plain version is known.
  expect(cards.slice(1)).toEqual((["eyes", "arms", "mantle", "tail"] as const).map((part) => hiddenCard("theirs", skillOf(genes[part].skillId))));
  // The owner sees all five, EX where the gene is EX.
  const own = skillCardsFromGenes(knowing(), { id: "theirs", genes }, true);
  expect(own).toEqual(BODY_PARTS.map((part) => shownSkillCard(skillOf(genes[part].skillId), genes[part].ex)));
  // A gene whose skill the game no longer knows has nothing to show, so it is a "?" for everyone.
  const lost = { ...genes, arms: { skillId: "a-skill-taken-out-of-the-game", ex: false, exPoints: 0 } };
  expect(skillCardsFromGenes(knowing(), { id: "theirs", genes: lost }, true)[2]).toEqual({ hidden: true, key: "hidden:theirs:arms", part: "arms" });
});

/** A creature as it enters a battle, from its genes. */
function battleCreature(id: string, side: string, genes: Genes): BattleCreature {
  const { classId, matchingParts, stats, teamHealingShare } = classAndStats(genes, DISCOVERY_TEST_CLASSES, STARTING_CREATURE_STAT_SETTINGS);
  return {
    id,
    side,
    stats,
    skills: BODY_PARTS.map((part) => skillOf(genes[part].skillId)),
    exSkillIds: BODY_PARTS.filter((part) => genes[part].ex).map((part) => genes[part].skillId),
    classId,
    matchingParts,
    teamHealingShare,
  };
}

test("an event that names a skill the viewer has not discovered points at its ? card and says nothing of the skill", () => {
  const creatures = [battleCreature("mine", "a", blue()), battleCreature("theirs", "b", veil(["arms"]))];
  const events: BattleEvent[] = [
    { type: "skillUsed", byId: "theirs", skillId: "thorn-rake", ex: true, targetId: "mine" },
    { type: "damage", byId: "theirs", skillId: "thorn-rake", targetId: "mine", amount: 9, lucky: false, absorbed: 0, healthLost: 9, healthLeft: 91, defeated: false },
    { type: "skillUsed", byId: "theirs", skillId: PLAIN_ATTACK_ID, ex: false, targetId: "mine" },
    { type: "skillUsed", byId: "mine", skillId: "placeholder-blue-arms-1", ex: false, targetId: "theirs" },
    { type: "builtInEffect", byId: "theirs", effectId: "standing-stones" },
    { type: "effectApplied", byId: "theirs", skillId: null, targetId: "theirs", effect: "shield", size: 12, turns: 3 },
    { type: "turnLost", creatureId: "mine", reason: "stun" },
  ];
  // The viewer on side "a" knows the plain version only. The EX version was the one used.
  const seen = eventsFor(knowing(plain("thorn-rake")), creatures, "a", events);
  expect(seen[0]).toEqual({ type: "skillUsed", byId: "theirs", skillId: "hidden:theirs:arms", ex: false, targetId: "mine" });
  expect(seen[1]).toEqual({ ...events[1], skillId: "hidden:theirs:arms" });
  // Everything else is as it happened: the plain attack, the viewer's own move, and events that name no skill.
  expect(seen.slice(2)).toEqual(events.slice(2));
  expect(JSON.stringify(seen)).not.toContain("thorn-rake");
  // Once the version that was used is known, nothing is changed.
  expect(eventsFor(knowing(exOf("thorn-rake")), creatures, "a", events)).toEqual(events);
  // The other side sees its own move, and the first side's blue skill is hidden from it in turn.
  const fromTheOtherSide = eventsFor(knowing(), creatures, "b", events);
  expect(fromTheOtherSide.slice(0, 3)).toEqual(events.slice(0, 3));
  expect(fromTheOtherSide[3]).toMatchObject({ skillId: "hidden:mine:arms" });
  // A skill nobody in the fight has can never be named.
  const stray: BattleEvent = { type: "skillUsed", byId: "nobody", skillId: "fog-cloak", ex: false, targetId: null };
  expect(eventsFor(knowing(), creatures, "a", [stray])).toEqual([{ ...stray, skillId: "hidden:nobody:unknown" }]);
});

test("in a match between two players, each side's undiscovered skills are hidden from the other, and both discover a move that is used", async () => {
  const t = emptyGame();
  await newPlayer(t, "tala");
  await newPlayer(t, "bayani");
  const talaCreature = await give(t, "tala", blue());
  const bayaniCreature = await give(t, "bayani", veil(["arms"]));
  const tala = await playerOf(t, "tala");
  const bayani = await playerOf(t, "bayani");

  // A battle between the two, worked out by the battle rules, with each player's creature under its own id.
  const rules = STARTING_BATTLE_RULES;
  const random = seededRandom(4);
  const started = startBattleWithEvents([battleCreature(talaCreature, "tala", blue()), battleCreature(bayaniCreature, "bayani", veil(["arms"]))], rules, random);
  // What the match will do for each viewer: one call for what they know, then one call for each creature.
  const cardsFor = (viewer: Doc<"players">, battle = started.battle) =>
    t.run(async (ctx) => {
      const known = await knownTo(ctx, viewer);
      return battle.fighters.map((fighter) => skillCards(known, fighter, fighter.side === viewer.displayName));
    });
  // Before anything is used: each sees their own five cards, and five "?" cards for the other's creature.
  for (const [viewer, own, other] of [[tala, 0, 1], [bayani, 1, 0]] as const) {
    const cards = await cardsFor(viewer);
    expect(cards[own].every((card) => !card.hidden)).toBe(true);
    expect(cards[other].every((card) => card.hidden)).toBe(true);
  }

  // The creature whose turn it is uses its arms skill. Both players are in the fight, so both discover it.
  const actor = started.battle.fighters.find((fighter) => fighter.id === started.battle.actorId)!;
  const arms = actor.skills.find((skill) => skill.part === "arms")!;
  const usedEx = actor.exSkillIds?.includes(arms.id) ?? false;
  const target = started.battle.fighters.find((fighter) => fighter.side !== actor.side)!;
  const played = playMove(started.battle, { skillId: arms.id, targetId: target.id }, rules, random);
  const events = [...started.events, ...played.events];
  await t.run(async (ctx) => {
    await discover(ctx, tala, revealedByEvents(events));
    await discover(ctx, bayani, revealedByEvents(events));
  });
  for (const viewer of [await playerOf(t, "tala"), await playerOf(t, "bayani")]) {
    expect(viewer.discovered).toContainEqual({ skillId: arms.id, ex: usedEx });
    const cards = await cardsFor(viewer, played.battle);
    const others = cards[played.battle.fighters.findIndex((fighter) => fighter.side !== viewer.displayName)];
    const ownSide = actor.side === viewer.displayName;
    // The one who watched it used now sees that one card of the other's creature, and still four "?".
    expect(others.filter((card) => !card.hidden)).toHaveLength(ownSide ? 0 : 1);
    const seen = await t.run(async (ctx) => eventsFor(await knownTo(ctx, viewer), played.battle.fighters, viewer.displayName, events));
    expect(seen).toEqual(events);
  }
  // Each saved what their own creature has, and the other's list holds nothing of it but the move that was used.
  const after = { tala: await playerOf(t, "tala"), bayani: await playerOf(t, "bayani") };
  expect(after.bayani.discovered).toContainEqual(exOf("thorn-rake"));
  expect(after.tala.discovered.filter((entry) => VEIL_SKILLS.some((skill) => skill.id === entry.skillId))).toEqual(
    actor.side === "bayani" ? [{ skillId: arms.id, ex: usedEx }] : [],
  );
});
