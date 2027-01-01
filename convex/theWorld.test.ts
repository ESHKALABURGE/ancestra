// @vitest-environment edge-runtime
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import type { CreatureSkill } from "../packages/contracts/src/index.ts";
import { STARTING_WILD_GROUP_SETTINGS, makeWildGroup } from "../packages/game-rules/src/encounter/wild-group.ts";
import { START_MAP } from "../packages/game-rules/src/worldMap.ts";
import { api, internal } from "./_generated/api";
import type { Doc } from "./_generated/dataModel";
import { fightRandom, type BattleView } from "./battles";
import { BOSS_ENTRY_ENERGY } from "./bossSettings";
import { newKey, seal, type SealedFile } from "./sealedFile.ts";
import { readWorld } from "./sealedWorld";
import { MADE_UP_WORLD, SEALED_BOSS_MAP, SEALED_TABLE, SECRET, sealedGenes, sealedSkill } from "./test.sealedWorld";
import { emptyGame, setTotalLevel, signUp } from "./test.setup";
import { openWorld, regionList } from "./theWorld";

// One code, two worlds (#520). The sealed world here is made up (convex/test.sealedWorld.ts) and sealed with a key made
// in this file. Everything of it that has to be found first has one word in it that is nowhere else.

const slot = vi.hoisted(() => ({ file: null as unknown }));
vi.mock("./sealedWorldFile", () => ({
  get SEALED_WORLD() {
    return slot.file;
  },
}));

const key = newKey();
const allSkills = [...MADE_UP_WORLD.classes, MADE_UP_WORLD.ultras, { skills: MADE_UP_WORLD.bosses[0].ownSkills }].flatMap(({ skills }) => skills as CreatureSkill[]);
const allSights = MADE_UP_WORLD.regions.flatMap(({ maps }) => maps.map(({ landmarks }) => landmarks[0].label));
let file: SealedFile;

beforeEach(async () => {
  file ??= await seal(MADE_UP_WORLD, key);
  slot.file = file;
  vi.stubEnv("BOSS_FILE_KEY", key);
  vi.stubEnv("SEALED_WORLD", "on");
  vi.stubEnv("CONVEX_SITE_URL", "https://pictures.invalid");
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

type Game = ReturnType<typeof emptyGame>;
type Person = Awaited<ReturnType<typeof signUp>>;
type Going = Extract<BattleView, { status: "going" | "over" }>;

/** A new player of the sealed world, with the starter it gave them. */
async function aPlayer(t: Game = emptyGame()) {
  const person = await signUp(t, "tala");
  const starter = await person.mutation(api.players.create, { displayName: "tala", resetTime: "03:00", timeZone: "Asia/Manila", classId: "season-red" });
  const player = () => t.run(async (ctx) => (await ctx.db.query("players").first())!);
  const set = async (change: Partial<Doc<"players">>) => {
    const { _id } = await player();
    await t.run((ctx) => ctx.db.patch(_id, change));
  };
  return { t, person, starter, player, set };
}

/** Every question about the world, the collection and a fight, as a browser can ask it. */
const everythingSent = async (person: Person) => [
  await person.query(api.walk.here, {}),
  await person.query(api.walk.worldMap, {}),
  await person.query(api.creatures.list, {}),
  await person.query(api.battles.view, {}),
  await person.query(api.capture.waiting, {}),
  await person.query(api.breeding.nests, {}),
  await person.query(api.tasks.list, {}),
  await person.query(api.feed.latest, {}),
  await person.query(api.unlocks.list, {}),
  await person.query(api.players.starterChoices, {}),
];

/**
 * Reads everything that was sent, and checks that the only secrets in it are the ones this player has found: these
 * skills, and what there is to see on the map they stand on.
 */
function expectOnlyFound(sent: unknown, found: string[], sight: string) {
  let text = JSON.stringify(sent);
  const known = allSkills.filter(({ id }) => found.includes(id));
  // The longest words first, so that no part of one is left behind.
  const words = [sight, ...known.flatMap(({ id, name, description, originStory }) => [id, name, description ?? "", originStory ?? ""])].filter((word) => word !== "");
  for (const word of words.sort((a, b) => b.length - a.length)) text = text.replaceAll(word, "");
  expect(text).not.toMatch(SECRET);
  for (const other of allSights.filter((one) => one !== sight)) expect(text).not.toContain(other);
}
const sightAt = (region: string, map: { x: number; y: number }) => allSights.find((one) => one.includes(`${region} ${map.x} ${map.y}`))!;

describe("which world runs", () => {
  test("the practice world runs when nothing is set, even with a sealed file and its key there", async () => {
    vi.stubEnv("SEALED_WORLD", undefined);
    const t = emptyGame();
    expect((await t.query(api.players.starterChoices, {})).map(({ id }) => id)).toContain("emberoth");
    expect(await t.query(internal.theWorld.check, {})).toBe("practice world");
    vi.stubEnv("SEALED_WORLD", "off");
    expect(await t.query(internal.theWorld.check, {})).toBe("practice world");
  });

  test("the sealed world runs when it is switched on, and nothing of the practice world is left", async () => {
    const t = emptyGame();
    expect(await t.query(internal.theWorld.check, {})).toBe("sealed world, opens");
    expect((await t.query(api.players.starterChoices, {})).map(({ id }) => id)).toEqual(["season-red", "season-blue", "season-green"]);
    const person = await signUp(t, "tala");
    const asPractice = { displayName: "tala", resetTime: "03:00", timeZone: "Asia/Manila", classId: "emberoth" };
    await expect(person.mutation(api.players.create, asPractice)).rejects.toThrow("Pick a class");
  });

  test.each([
    ["a setting that is not on or off", () => vi.stubEnv("SEALED_WORLD", "yes"), /must be "on" or "off"/],
    ["no sealed file", () => void (slot.file = null), /there is no sealed world/],
    ["no key", () => vi.stubEnv("BOSS_FILE_KEY", ""), /BOSS_FILE_KEY is not set/],
    ["another key", () => vi.stubEnv("BOSS_FILE_KEY", newKey()), /cannot be opened/],
  ])("with %s nothing works, and the practice world never takes its place", async (_what, breakIt, message) => {
    breakIt();
    await expect(emptyGame().query(api.players.starterChoices, {})).rejects.toThrow(message);
  });

  test("a world that fails its check says only which part, never what is in it", async () => {
    const [first, ...others] = MADE_UP_WORLD.classes;
    const change = (skills: unknown[]) => ({ ...MADE_UP_WORLD, classes: [{ ...first, skills }, ...others] });
    const [skill, ...rest] = first.skills;
    const rare = allSkills.find((one) => one.rare)!;
    const bad: [string, unknown][] = [
      ["classes", null],
      ["classes", change([{ ...skill, target: "hushed" }, ...rest])],
      ["classes", change([...first.skills, skill])],
      ["pictures", change([{ ...skill, artAssetKey: undefined }, ...rest])],
      // Every skill has a card of its own, and only a rare one a body part.
      ["pictures", change([{ ...skill, rarePictures: undefined }, ...rest])],
      ["pictures", change([{ ...skill, rarePictures: { ...skill.rarePictures, part: "p0-part" } }, ...rest])],
      ["pictures", { ...MADE_UP_WORLD, bosses: [{ ...MADE_UP_WORLD.bosses[0], picture: undefined }] }],
      ["pictures", { ...MADE_UP_WORLD, bosses: [{ ...MADE_UP_WORLD.bosses[0], picture: rare.rarePictures!.card }] }],
      // Its own id as the name of its picture would give the skill away before it is discovered.
      ["pictures", change([{ ...skill, artAssetKey: skill.id }, ...rest])],
      ["pictures", { ...MADE_UP_WORLD, classes: MADE_UP_WORLD.classes.map((one) => ({ ...one, skills: one.skills.map((each) => (each.id === rare.id ? { ...each, rarePictures: undefined } : each)) })) }],
      ["ultras", { ...MADE_UP_WORLD, ultras: undefined }],
      // One for each part, no more and no fewer.
      ["ultras", { ...MADE_UP_WORLD, ultras: { ...MADE_UP_WORLD.ultras, skills: MADE_UP_WORLD.ultras.skills.slice(1) } }],
      ["regions", { ...MADE_UP_WORLD, regions: [] }],
      ["encounterTables", { ...MADE_UP_WORLD, encounterTables: [{ ...SEALED_TABLE, creatures: [{ classId: "hushed-nobody", style: "hunter", weight: 1 }] }] }],
      ["bosses", { ...MADE_UP_WORLD, bosses: [] }],
      ["bosses", { ...MADE_UP_WORLD, bosses: [{ ...MADE_UP_WORLD.bosses[0], sharpness: 0.1 }] }],
    ];
    for (const [part, content] of bad) {
      expect(() => readWorld(content), part).toThrow(new Error(`The sealed world does not pass its check: ${part}.`));
      slot.file = await seal(content, key);
      expect(await emptyGame().query(internal.theWorld.check, {})).toBe("sealed world, does not open");
      await expect(emptyGame().query(api.players.starterChoices, {})).rejects.toThrow(`does not pass its check: ${part}.`);
    }
  });

  test("whatever asks for a map before the world is open gets an error that names nothing", async () => {
    vi.resetModules();
    const fresh = await import("./theWorld");
    expect(() => fresh.regionList()).toThrow("The sealed world is not open yet.");
    await fresh.openWorld();
    expect(fresh.regionList()).toHaveLength(3);
  });
});

describe("what a player of the sealed world is sent", () => {
  test("the starter reveal and the Team screen tell all about their own skills, the origin story included", async () => {
    const { person, starter } = await aPlayer();
    expect(starter.skills).toHaveLength(4);
    // The card is secret, so it comes as a link. The body part is one of the practice world's.
    const rareArtUrl = expect.stringMatching(/^https:\/\/pictures\.invalid\/picture\/[\w-]+$/);
    for (const shown of starter.skills) {
      const { id, name, description, originStory, classId, rare, target, cost, effects, part, artAssetKey } = allSkills.find((one) => one.id === shown.skillId)!;
      const details = { name, description, originStory, classId, rare, target, cost, effects, artAssetKey, rareArtUrl };
      expect(shown).toEqual({ skillId: id, part, ...details });
      const [creature] = (await person.query(api.creatures.list, {}))!;
      expect(creature.parts.find((one) => one.part === part)!.skill).toEqual(details);
    }
  });

  test("a new player is sent their own map, and nothing else they have not found", async () => {
    const { person, starter } = await aPlayer();
    const own = starter.skills.map(({ skillId }) => skillId!);
    expectOnlyFound(await everythingSent(person), own, sightAt("region-1", START_MAP.map));
    const here = (await person.query(api.walk.here, {}))!;
    expect(here.landmarks).toEqual([{ x: START_MAP.map.x, y: START_MAP.map.y, kind: "sun_shrine_arch", label: sightAt("region-1", START_MAP.map) }]);
  });

  test("the world map does not say where the boss is until the player has been to that map", async () => {
    const { person, set, player } = await aPlayer();
    const bosses = async () =>
      (await person.query(api.walk.worldMap, {}))!.regions.flatMap(({ id, maps }) => maps.filter(({ boss }) => boss).map(({ map }) => ({ id, map })));
    expect(await bosses()).toEqual([]);
    const { cell } = regionList().find(({ id }) => id === "region-2")!;
    await set({ visitedMaps: [...(await player()).visitedMaps, `${cell.x},${cell.y}/${SEALED_BOSS_MAP.x},${SEALED_BOSS_MAP.y}`] });
    expect(await bosses()).toEqual([{ id: "region-2", map: SEALED_BOSS_MAP }]);
  });

  /** A player with a team of red creatures, in a fight with one wild creature that has the rare mantle. */
  async function facingTheRareMantle() {
    const game = await aPlayer();
    const { t, person, player, set } = game;
    const { _id: ownerId, position } = await player();
    await setTotalLevel(t, "tala", 60);
    const teamIds = await t.run((ctx) =>
      Promise.all([1, 2, 3].map(() => ctx.db.insert("creatures", { ownerId, genes: sealedGenes("red"), origin: "captured", parentIds: [], breedCount: 0, createdAt: 1 }))),
    );
    await openWorld();
    const mantle = sealedSkill("blue-mantle-5");
    const { classes, encounterTables } = readWorld(MADE_UP_WORLD);
    const seed = Array.from({ length: 500 }, (_, one) => one).find(
      (one) => makeWildGroup(encounterTables[0], classes, STARTING_WILD_GROUP_SETTINGS, fightRandom(one).next)[0].genes.mantle.skillId === mantle.id,
    )!;
    await t.run((ctx) =>
      ctx.db.insert("encounters", { playerId: ownerId, kind: "wild", encounterRef: SEALED_TABLE.id, position, teamIds, seed, startedAt: Date.now() }),
    );
    await set({ teamIds });
    const met = (await person.query(api.battles.view, {})) as Extract<BattleView, { status: "notStarted" }>;
    const sentBefore = await everythingSent(person);
    await person.mutation(api.battles.start, {});
    const view = async () => (await person.query(api.battles.view, {})) as Going;
    return { ...game, mantle, view, met, sentBefore };
  }

  test("a wild creature shows how its undiscovered parts look, the rare one too, and nothing that names them", async () => {
    const { person, player, view, mantle } = await facingTheRareMantle();
    const used = new Set((await player()).discovered.map(({ skillId }) => skillId));
    const wild = (await view()).creatures.find(({ side }) => side === "wild")!;
    const hidden = wild.skills.flatMap((card) => (card.hidden ? [card] : []));
    expect(hidden.length).toBeGreaterThan(0);
    for (const card of hidden) {
      expect(card).not.toHaveProperty("originStory");
      expect(Object.keys(card).sort()).toEqual(["hidden", "key", "part", "partVisual"]);
      if (card.part === "mantle") continue;
      const real = allSkills.find(({ artAssetKey }) => artAssetKey === card.partVisual!.artAssetKey)!;
      expect(card.partVisual).toEqual({ part: card.part, classId: real.classId, rare: false, artAssetKey: real.artAssetKey });
    }
    const look = hidden.find(({ part }) => part === "mantle")!.partVisual!;
    expect(look).toEqual({ part: "mantle", classId: "season-blue", rare: true, rarePartArtUrl: expect.stringMatching(/^https:\/\/pictures\.invalid\/picture\/[\w-]+$/) });
    expect(used).not.toContain(mantle.id);
    expectOnlyFound(await everythingSent(person), [...used], sightAt("region-1", START_MAP.map));
  });

  test("before the fight the same creature stands there: its rare part shows, and nothing names it", async () => {
    const { met, sentBefore, player, view } = await facingTheRareMantle();
    const wild = (await view()).creatures.filter(({ side }) => side === "wild");
    expect(met.wild!.map(({ id, classId, className }) => ({ id, classId, className }))).toEqual(wild.map(({ id, classId, className }) => ({ id, classId, className })));
    wild.forEach(({ skills }, place) =>
      skills.forEach((card, part) => {
        if (card.hidden) expect(met.wild![place].parts[part]).toEqual(card.partVisual);
      }),
    );
    expect(met.wild![0].parts[2]).toMatchObject({ part: "mantle", rare: true, rarePartArtUrl: expect.stringMatching(/^https:\/\/pictures\.invalid\/picture\/[\w-]+$/) });
    const before = (await player()).discovered.map(({ skillId }) => skillId);
    expectOnlyFound(sentBefore, before, sightAt("region-1", START_MAP.map));
  });

  test("a fight never sends an origin story, not even of the player's own skills", async () => {
    const { view } = await facingTheRareMantle();
    expect(JSON.stringify(await view())).not.toMatch(/story/i);
  });

  test("a refused move names nothing, whatever a player types", async () => {
    const { person, view, mantle } = await facingTheRareMantle();
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const targetId = (await view()).creatures.find(({ side }) => side === "wild")!.id;
    const refused = await person.mutation(api.battles.move, { skillId: mantle.id, targetId }).then(String, String);
    const unknown = await person.mutation(api.battles.move, { skillId: "nothing-like-it", targetId }).then(String, String);
    expect(refused).toBe(unknown);
    expect(refused).not.toMatch(SECRET);
    expect(JSON.stringify(log.mock.calls)).not.toMatch(SECRET);
  });

  test("the boss inside the sealed world is fought on its tile, and its name is never sent", async () => {
    const { t, person, player, set } = await aPlayer();
    const { _id: ownerId } = await player();
    const teamIds = await t.run((ctx) =>
      Promise.all([1, 2, 3].map(() => ctx.db.insert("creatures", { ownerId, genes: sealedGenes("red"), origin: "captured", parentIds: [], breedCount: 0, createdAt: 1 }))),
    );
    const region = regionList().find(({ id }) => id === "region-2")!;
    const { boss } = region.maps.find(({ map }) => map.x === SEALED_BOSS_MAP.x && map.y === SEALED_BOSS_MAP.y)!;
    await set({ teamIds, energy: BOSS_ENTRY_ENERGY, position: { region: region.cell, map: SEALED_BOSS_MAP, tile: boss!.tile } });
    const here = (await person.query(api.walk.here, {}))!;
    expect(here).toMatchObject({ boss: boss!.tile, bossOffer: { energy: BOSS_ENTRY_ENERGY, canPay: true } });
    await person.mutation(api.bossTile.fight, {});
    const sent = await everythingSent(person);
    expect(sent[3]).toMatchObject({ kind: "boss", bossId: expect.any(String), bossPicture: expect.stringMatching(/^https:\/\/pictures\.invalid\/picture\/[\w-]+$/) });
    expect(JSON.stringify(sent)).not.toContain(boss!.bossRef);
    expectOnlyFound(sent, (await player()).discovered.map(({ skillId }) => skillId), sightAt("region-2", SEALED_BOSS_MAP));
  });

  test("the timer that ends a day opens the world by itself", async () => {
    const { t, set, player } = await aPlayer();
    const { _id: playerId, position } = await player();
    // An open fight is lost when the day ends, and that needs the map.
    await t.run((ctx) => ctx.db.insert("encounters", { playerId, kind: "wild", encounterRef: SEALED_TABLE.id, position, teamIds: [], seed: 1, startedAt: 1 }));
    await set({ day: "2000-01-01" });
    vi.resetModules();
    // A server that has just started: nothing has opened the world for it yet.
    await t.mutation(internal.reset.endFinishedDays, {});
    expect(await t.run((ctx) => ctx.db.query("encounters").first())).toMatchObject({ outcome: { result: "loss", endedBy: "reset" } });
  });
});

describe("the practice world", () => {
  test("works as before: it sends no landmarks, and a skill's own id names its picture", async () => {
    vi.stubEnv("SEALED_WORLD", undefined);
    const t = emptyGame();
    const person = await signUp(t, "tala");
    const starter = await person.mutation(api.players.create, { displayName: "tala", resetTime: "03:00", timeZone: "Asia/Manila", classId: "emberoth" });
    expect(await person.query(api.walk.here, {})).not.toHaveProperty("landmarks");
    for (const skill of starter.skills) expect(skill).toMatchObject({ classId: "emberoth", rare: false, artAssetKey: skill.skillId, originStory: expect.any(String) });
    const [creature] = (await person.query(api.creatures.list, {}))!;
    for (const { skill } of creature.parts) expect(skill).toHaveProperty("originStory");
  });
});

describe("nothing sealed is in this repo or in the browser", () => {
  test("a sealed file shows nothing, and everything kept for a season is sealed", () => {
    expect(JSON.stringify(file)).not.toMatch(SECRET);
    expect(atob(file.data)).not.toMatch(SECRET);
    const files = import.meta.glob<{ default: object }>(["../content/season/**/*.json", "../content/**/*.sealed.json"], { eager: true });
    for (const [path, { default: content }] of Object.entries(files)) {
      expect(path).toMatch(/\.sealed\.json$/);
      expect(Object.keys(content).sort(), path).toEqual(["data", "iv", "sealed"]);
    }
  });

  test("the screens take only types, the class stories and one setting from the server and the content files", () => {
    const code = import.meta.glob<string>(["../apps/web/src/**/*.{ts,tsx}", "!../apps/web/src/**/*.test.{ts,tsx}"], { eager: true, query: "?raw", import: "default" });
    expect(Object.keys(code).length).toBeGreaterThan(20);
    const allowed = [/convex\/_generated\//, /convex\/presenceSettings\.ts/, /content\/classes\/\w+\.json/];
    for (const [path, text] of Object.entries(code)) {
      for (const [statement, from] of text.matchAll(/import\s[^;]*?from\s+"((?:\.\.\/)+(?:convex|content)\/[^"]+)"/g)) {
        expect(allowed.some((one) => one.test(from)) || statement.startsWith("import type"), `${path}: ${from}`).toBe(true);
        if (from.includes("content/")) expect(statement, path).toMatch(/^import \{ theme as \w+ \}/);
      }
    }
  });
});
