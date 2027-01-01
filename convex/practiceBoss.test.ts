// @vitest-environment edge-runtime
import { existsSync } from "node:fs";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import practiceBoss from "../content/encounters/region-2-practice-boss.json";
import awakenedBoss from "../content/encounters/locked-region-practice-boss.json";
import lockedRegion from "../content/regions/locked-region.json";
import region2 from "../content/regions/region-2.json";
import { BODY_PARTS, type BodyPart, type Creature } from "../packages/contracts/src/index.ts";
import { playMove, startBattleWithEvents } from "../packages/game-rules/src/battle/battle.ts";
import { pickWildMove, type WildStyle } from "../packages/game-rules/src/battle/wild-picker.ts";
import { classesForBoss, type BossEncounter } from "../packages/game-rules/src/encounter/boss-encounter.ts";
import { checkBossEncounter } from "../packages/game-rules/src/encounter/boss-limits.ts";
import { seededRandom } from "../packages/game-rules/src/random.ts";
import type { Direction } from "../packages/game-rules/src/walking.ts";
import { api } from "./_generated/api";
import { asBattleCreature, battleIn, eventsIn, rulesForFight } from "./battles";
import { BOSS_ENCOUNTERS } from "./bossEncounters";
import { bossEncounterFor } from "./bossFights";
import { CLASSES } from "./classes";
import { ENCOUNTER_TABLES } from "./encounterTables";
import { newKey, seal } from "./sealedFile.ts";
import { emptyGame, newPlayer, setTotalLevel } from "./test.setup";
import { openWorld } from "./theWorld";
import { ULTRAS } from "./ultras";
import { UNLOCKS } from "./unlocks";
import { WORLD } from "./world";

// The practice boss of region 2 (card #505, docs/design/battle.md section 3.5), with Jason's real classes and the
// real maps. Nothing is made up here but the sealed world at the end. Everyone may know this boss. The real one is
// sealed inside the Season 1 world, and is read by nobody.
const sealed = vi.hoisted(() => ({ world: null as unknown }));
vi.mock("./sealedWorldFile", () => ({
  get SEALED_WORLD() {
    return sealed.world;
  },
}));

const boss = practiceBoss as unknown as BossEncounter;
const bossMap = { region: region2.cell, map: { x: 0, y: 1 } };
/** The map of region 2 with the way into the locked region in the middle of its top edge. */
const gateMap = { region: region2.cell, map: { x: 1, y: 0 } };
/** With the dice here, no step starts a wild fight. */
const NO_WILD_FIGHT = 0.99;
const { level: LEVEL } = UNLOCKS["locked-region"];

beforeEach(() => void vi.spyOn(Math, "random").mockReturnValue(NO_WILD_FIGHT));
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

test("the practice world has it as its boss: it answers to the name on the map, and fits the public limits", async () => {
  expect(BOSS_ENCOUNTERS).toEqual([practiceBoss, awakenedBoss]);
  expect(await bossEncounterFor({ kind: "boss", encounterRef: "region-2-boss" })).toEqual(practiceBoss);
  const onTheMap = region2.maps.flatMap((map) => ("boss" in map && map.boss ? [map.boss.bossRef] : []));
  expect(onTheMap).toEqual([boss.id]);
  expect(lockedRegion.access.bossRef).toBe(boss.id);
  expect(checkBossEncounter(practiceBoss, CLASSES)).toEqual({ passes: true, problems: [] });
});

test("its own skills are on the boss alone, with words and a picture, and its helpers are worth catching", () => {
  const everySkill = new Map(CLASSES.flatMap((creatureClass) => creatureClass.skills).map((skill) => [skill.id, skill]));
  expect(boss.ownSkills.map(({ part }) => part)).toEqual([...BODY_PARTS]);
  expect(existsSync(new URL(`../apps/web/public/assets/bosses/${boss.picture}.png`, import.meta.url))).toBe(true);
  for (const skill of boss.ownSkills) {
    expect(everySkill.has(skill.id)).toBe(false);
    expect(skill.description && skill.exDescription && skill.originStory).toBeTruthy();
    // It has a picture of its own, so that nobody takes it for a skill they could have.
    expect(skill.artAssetKey).toBe(`${boss.picture}-${skill.part}`);
    expect(existsSync(new URL(`../apps/web/public/assets/bosses/${skill.artAssetKey}.png`, import.meta.url))).toBe(true);
  }
  const helpers = boss.creatures.filter(({ role }) => role === "escort");
  expect(new Set(helpers.map(({ genes }) => everySkill.get(genes.crown.skillId)!.classId)).size).toBe(helpers.length);
  const rare = new Set(CLASSES.flatMap((creatureClass) => creatureClass.skills).filter((skill) => skill.rare).map((skill) => skill.id));
  const inRegion2 = ENCOUNTER_TABLES.find((table) => table.id === "region-2-land")!.rareSkillIds;
  for (const { genes } of helpers) {
    // They glow: every skill is EX. What is caught comes without it, like any wild creature.
    expect(BODY_PARTS.every((part) => genes[part].ex)).toBe(true);
    // Each has a rare skill, and only one that this region has anyway.
    const carried = BODY_PARTS.map((part) => genes[part].skillId).filter((skillId) => rare.has(skillId));
    expect(carried.length).toBeGreaterThan(0);
    for (const skillId of carried) expect(inRegion2).toContain(skillId);
  }
  // A win gives the EX of any wild win in the region (battle.md 3.3).
  expect(boss.exValue).toBe(ENCOUNTER_TABLES.find((table) => table.id === "region-2-land")!.exValue);
});

/** Four genes of one real class: on each part one of its skills up to this level, chosen by the dice. */
function genesOf(classId: string, most: number, random: () => number): Creature["genes"] {
  const { skills } = CLASSES.find((creatureClass) => creatureClass.id === classId)!;
  const gene = (part: BodyPart) => {
    const choices = skills.filter((skill) => skill.part === part && skill.tier <= most);
    return { skillId: choices[Math.floor(random() * choices.length)].id, ex: false, exPoints: 0 };
  };
  return Object.fromEntries(BODY_PARTS.map((part) => [part, gene(part)])) as Creature["genes"];
}

test("a team without rare skills can beat it, and is never sure to, however well it plays", () => {
  const rules = rulesForFight({ position: { ...bossMap, tile: { x: 7, y: 5 } } });
  const styles = new Map<string, WildStyle>(boss.creatures.map(({ style }, place) => [`wild-${place + 1}`, style]));
  const FIGHTS = 200;
  let wins = 0;
  for (let seed = 1; seed <= FIGHTS; seed += 1) {
    const random = seededRandom(seed);
    const from = seed % CLASSES.length;
    const team = [0, 1, 2].map((place) => CLASSES[(from + place * (1 + (seed % 2))) % CLASSES.length].id);
    let { battle, events } = startBattleWithEvents(
      [
        ...team.map((classId, place) => asBattleCreature(`mine-${place + 1}`, "player", genesOf(classId, 2, random))),
        ...boss.creatures.map(({ genes, role }, place) => ({
          ...asBattleCreature(`wild-${place + 1}`, "wild", genes, role === "boss" ? classesForBoss(CLASSES, boss) : undefined),
          ...(role === "boss" && { manaGain: boss.manaGain }),
        })),
      ],
      rules,
      random,
    );
    for (let turns = 0; battle.winner === null; turns += 1) {
      if (turns > 500) throw new Error("The fight did not end.");
      const style = styles.get(battle.actorId!);
      const move = pickWildMove(battle, rules, { style: style ?? "hunter", sharpness: style ? boss.sharpness : 1 }, random, { eventsSoFar: events });
      const played = playMove(battle, move, rules, random);
      battle = played.battle;
      events = [...events, ...played.events];
    }
    if (battle.winner === "player") wins += 1;
  }
  // Played as docs/design/battle.md 3.5 says, it is about 38 in 100.
  // The room is wide, so that tuning a skill does not break this, and a boss nobody or everybody beats does.
  expect(wins / FIGHTS).toBeGreaterThan(0.15);
  expect(wins / FIGHTS).toBeLessThan(0.65);
});

/** A team at the end of a long road: every skill is EX. Even simple play wins with it about 9 times in 10. */
const STRONG_TEAM = [
  ["ember-circlet", "ember-claws", "flame-cape", "comet-tail"],
  ["ember-circlet", "furnace-hammers", "sunrise-wings", "sunstreak"],
  ["elderwood-antlers", "bramble-grips", "elderwood-bark", "vine-tail"],
].map((ids) => Object.fromEntries(BODY_PARTS.map((part, place) => [part, { skillId: ids[place], ex: true, exPoints: 0 }])) as Creature["genes"]);

test("beating it on its tile, with total level 60, opens the locked region, and either one alone does not", async () => {
  expect(LEVEL).toBe(60);
  const t = emptyGame();
  const tala = await newPlayer(t, "tala");
  const player = () => t.run(async (ctx) => (await ctx.db.query("players").first())!);
  const { _id: ownerId } = await player();
  const teamIds = await t.run((ctx) =>
    Promise.all(
      STRONG_TEAM.map((genes) =>
        ctx.db.insert("creatures", { ownerId, genes, origin: "captured", parentIds: [], breedCount: 0, createdAt: 1 }),
      ),
    ),
  );
  await t.run((ctx) => ctx.db.patch(ownerId, { teamIds, visitedMaps: ["0,1/0,1", "0,1/1,0"] }));
  await setTotalLevel(t, "tala", LEVEL);
  const walk = async (direction: Direction, steps: number) => {
    for (let taken = 0; taken < steps; taken += 1) await tala.mutation(api.walk.move, { direction });
  };
  const gate = async () => (await tala.query(api.walk.worldMap, {}))!.regions.find(({ id }) => id === "locked-region")!;
  const placeAt = (map: typeof bossMap) => t.run((ctx) => ctx.db.patch(ownerId, { energy: 500, position: { ...map, tile: { x: 7, y: 7 } } }));

  // The level alone does not open it.
  await placeAt(gateMap);
  await walk("up", 7);
  await expect(walk("up", 1)).rejects.toThrow("after you beat the boss that guards it");
  expect(await gate()).toMatchObject({ open: false, gate: { bossBeaten: false } });

  // A boss that is not beaten yet can be tried again and again. Each try has its own dice.
  const position = { ...bossMap, tile: { x: 7, y: 5 } };
  const rules = rulesForFight({ position });
  const fightIt = async (seed: number) => {
    await placeAt(bossMap);
    await walk("up", 2);
    expect((await tala.query(api.walk.here, {}))!.bossOffer).toMatchObject({ canPay: true, name: boss.name, tileLine: boss.tileLine });
    vi.mocked(Math.random).mockReturnValue(seed / 2 ** 32);
    const { encounterId } = await tala.mutation(api.bossTile.fight, {});
    vi.mocked(Math.random).mockReturnValue(NO_WILD_FIGHT);
    const thinking = seededRandom(seed);
    for (let moves = 0; moves < 300; moves += 1) {
      const fight = await t.run(async (ctx) => (await ctx.db.get(encounterId))!);
      if (fight.outcome) return { encounterId, result: fight.outcome.result };
      const saved = await t.run(async (ctx) => (await ctx.db.query("battles").withIndex("by_encounter", (q) => q.eq("encounterId", encounterId)).unique())!);
      const move = pickWildMove(battleIn(saved), rules, { style: "hunter", sharpness: 1 }, thinking, { eventsSoFar: eventsIn(saved) });
      await tala.mutation(api.battles.move, move);
    }
    throw new Error("The fight did not end.");
  };
  let last = await fightIt(1);
  for (let seed = 2; last.result !== "win" && seed <= 20; seed += 1) {
    expect((await player()).bossesBeaten).toEqual([]);
    last = await fightIt(seed);
  }
  expect(last.result).toBe("win");
  expect((await player()).bossesBeaten).toEqual([boss.id]);
  // Its name is on it, and on nobody else of its side. After the win, its helpers can be caught and it cannot.
  const after = (await tala.query(api.battles.view, { encounterId: last.encounterId }))!;
  if (after.status === "notStarted") throw new Error("This fight has been fought.");
  expect(after.creatures.filter(({ side }) => side === "wild").map(({ name }) => name)).toEqual([boss.name, undefined, undefined]);
  const caught = (await tala.query(api.capture.view, { encounterId: last.encounterId }))!;
  expect(caught.creatures.map(({ id }) => id)).toEqual(["wild-2", "wild-3"]);
  for (const { choices } of caught.creatures) expect(choices).not.toBeNull();
  await tala.mutation(api.capture.leaveRest, { encounterId: last.encounterId });

  // With both, the way is open.
  expect(await gate()).toMatchObject({ open: true });
  await placeAt(gateMap);
  await walk("up", 8);
  expect((await tala.query(api.walk.here, {}))!).toMatchObject({ regionLabel: lockedRegion.label, position: { region: lockedRegion.cell } });

  // And it takes both: without the level it is shut again, whatever was beaten.
  await placeAt(gateMap);
  await setTotalLevel(t, "tala", LEVEL - 1);
  await walk("up", 7);
  await expect(walk("up", 1)).rejects.toThrow(`That region is locked. It opens at total level ${LEVEL}.`);
}, 60_000);

test("a sealed world never uses it, even when its own boss has the same name and the practice boss would fit", async () => {
  // The practice world's own classes, maps and wild creatures, sealed, with another boss. So the only thing that keeps
  // the practice boss out is that it is not the sealed one.
  const [classes, [ultras]] = [CLASSES, [ULTRAS]].map((list) => list.map((creatureClass) => ({
    ...creatureClass,
    skills: creatureClass.skills.map((skill) =>
      skill.rare
        ? { ...skill, artAssetKey: undefined, rarePictures: { card: `${skill.id}-a`, part: `${skill.id}-b`, left: `${skill.id}-c`, right: `${skill.id}-d` } }
        : { ...skill, artAssetKey: `picture-of-${skill.id}`, rarePictures: { card: `${skill.id}-a` } },
    ),
  })));
  expect(checkBossEncounter(practiceBoss, classes)).toMatchObject({ passes: true });
  const [first, ...helpers] = boss.creatures;
  const withCards = <B extends Pick<BossEncounter, "ownSkills">>(one: B): B => ({ ...one, ownSkills: one.ownSkills.map((skill) => ({ ...skill, rarePictures: { card: `${skill.id}-a` } })) });
  const awake = withCards(awakenedBoss as unknown as BossEncounter);
  const own = { ...withCards(boss), sharpness: 0.7, creatures: [{ ...first, style: "erratic" as const }, ...helpers] };
  const key = newKey();
  vi.stubEnv("BOSS_FILE_KEY", key);
  vi.stubEnv("SEALED_WORLD", "on");
  const bossOf = async (bossRef: string) => bossEncounterFor({ kind: "boss", encounterRef: bossRef });

  sealed.world = await seal({ classes, ultras, regions: WORLD, encounterTables: ENCOUNTER_TABLES, bosses: [own, awake] }, key);
  await openWorld();
  expect(await bossOf(boss.id)).toEqual(own);

  // Nor does it step in for a name the sealed world does not have.
  const renamed = JSON.parse(JSON.stringify(WORLD).replaceAll(boss.id, "another-boss"));
  sealed.world = await seal({ classes, ultras, regions: renamed, encounterTables: ENCOUNTER_TABLES, bosses: [{ ...own, id: "another-boss" }, awake] }, key);
  await openWorld();
  expect(await bossOf("another-boss")).not.toBeNull();
  expect(await bossOf(boss.id)).toBeNull();

  // Switched off again, the practice world has it back.
  vi.stubEnv("SEALED_WORLD", "off");
  expect(await bossOf(boss.id)).toEqual(practiceBoss);
});
