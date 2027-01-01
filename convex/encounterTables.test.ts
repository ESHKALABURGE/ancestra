import { describe, expect, test } from "vitest";
import economy from "../content/economy.json";
import { BODY_PARTS } from "../packages/contracts/src/index.ts";
import { STARTING_BATTLE_RULES } from "../packages/game-rules/src/battle/battle.ts";
import { classAndStats, STARTING_CREATURE_STAT_SETTINGS } from "../packages/game-rules/src/creature/class-and-stats.ts";
import { makeWildGroup, STARTING_WILD_GROUP_SETTINGS, withRareSteps, type EncounterTable } from "../packages/game-rules/src/encounter/wild-group.ts";
import { seededRandom } from "../packages/game-rules/src/random.ts";
import { rulesForFight } from "./battles";
import { CLASSES } from "./classes";
import { ENCOUNTER_TABLES } from "./encounterTables";
import { rareStepsOf } from "./unlocks";
import { WORLD } from "./world";

// The real encounter tables (card #67), with Jason's real classes. Every number here is Justin's starting choice.

const REGIONS = ["region-1", "region-2", "locked-region"] as const;
const KINDS = ["land", "shallow-water"] as const;
const tableOf = (region: string, kind: string) => ENCOUNTER_TABLES.find((table) => table.id === `${region}-${kind}`)!;
const skillOf = new Map(CLASSES.flatMap((creatureClass) => creatureClass.skills).map((skill) => [skill.id, skill]));
const rares = [...skillOf.values()].filter((skill) => skill.rare);
/** Many groups from one table, each from its own seed. */
const groupsOf = (table: EncounterTable, count = 1500) =>
  Array.from({ length: count }, (_, seed) => makeWildGroup(table, CLASSES, STARTING_WILD_GROUP_SETTINGS, seededRandom(seed + 1)));
const genesIn = (table: EncounterTable, count?: number) => groupsOf(table, count).flat().map((wild) => wild.genes);
const share = <T,>(items: readonly T[], is: (item: T) => boolean) => items.filter(is).length / items.length;

test("there is one table for each kind of ground in each launch region, and each names a region of the world", () => {
  expect(ENCOUNTER_TABLES.map((table) => table.id).sort()).toEqual(REGIONS.flatMap((region) => KINDS.map((kind) => `${region}-${kind}`)).sort());
  for (const region of REGIONS) {
    expect(WORLD.some((one) => one.id === region)).toBe(true);
    for (const kind of KINDS) expect(tableOf(region, kind).regionId).toBe(region);
  }
});

test("the regions get harder in order, and only the first makes capturing easier", () => {
  const [first, second, third] = REGIONS.map((region) => tableOf(region, "land"));
  expect(first.sharpness).toBeLessThan(second.sharpness);
  expect(second.sharpness).toBeLessThan(third.sharpness);
  expect(first.exValue).toBeLessThan(second.exValue);
  expect(second.exValue).toBeLessThan(third.exValue);
  expect([first, second, third].map((table) => table.captureModifier)).toEqual([0.2, 0, 0]);
  // About 20 wins for each gene at the home region (docs/design/breeding-ex.md 2.2).
  expect(100 / first.exValue).toBe(20);
});

test("the region decides how many come: one in region 1, two or three in region 2, mostly three in the locked region", () => {
  const share3 = (region: string) => share(groupsOf(tableOf(region, "land")), (group) => group.length === 3);
  const fewest = (region: string) => Math.min(...groupsOf(tableOf(region, "land")).map((group) => group.length));
  expect(REGIONS.map(fewest)).toEqual([1, 2, 2]);
  expect(share3("region-1")).toBe(0);
  expect(share3("region-2")).toBeCloseTo(0.5, 1);
  expect(share3("locked-region")).toBeCloseTo(0.8, 1);
});

test("every class lives in every region: equally in region 1, fire most in the volcano, night most inside it", () => {
  const weights = (region: string) => Object.fromEntries(tableOf(region, "land").creatures.map(({ classId, weight }) => [classId, weight]));
  for (const region of REGIONS) expect(Object.keys(weights(region)).sort()).toEqual(CLASSES.map((creatureClass) => creatureClass.id).sort());
  expect(new Set(Object.values(weights("region-1"))).size).toBe(1);
  const most = (region: string) => Object.entries(weights(region)).sort((a, b) => b[1] - a[1])[0][0];
  expect([most("region-2"), most("locked-region")]).toEqual(["emberoth", "noctharn"]);
  // Shallow water is home to the water class alone (docs/design/world.md section 6).
  for (const region of REGIONS) expect(tableOf(region, "shallow-water").creatures.map((entry) => entry.classId)).toEqual(["thalune"]);
});

describe("rare skills", () => {
  const listed = (region: string) => tableOf(region, "land").rareSkillIds;

  test("region 1 has none, and every rare skill in the game is in exactly one of the other two", () => {
    for (const kind of KINDS) expect(tableOf("region-1", kind).rareSkillIds).toEqual([]);
    expect([...listed("region-2"), ...listed("locked-region")].sort()).toEqual(rares.map((skill) => skill.id).sort());
  });

  test("they are split the same way for every class: 2 of its 4 in region 2 and 2 in the locked region", () => {
    for (const { id } of CLASSES) {
      expect(listed("region-2").filter((skillId) => skillOf.get(skillId)!.classId === id)).toHaveLength(2);
      expect(listed("locked-region").filter((skillId) => skillOf.get(skillId)!.classId === id)).toHaveLength(2);
    }
    // And no body part is left out of either region.
    for (const region of ["region-2", "locked-region"]) {
      expect(new Set(listed(region).map((skillId) => skillOf.get(skillId)!.part))).toEqual(new Set(BODY_PARTS));
    }
  });

  test("every step opens one rare skill of each class, the same in both tables of a region", () => {
    for (const region of ["region-2", "locked-region"] as const) {
      const steps = economy.totalLevelUnlocks.rareSkillSteps[region].length;
      const openedBy = (kind: (typeof KINDS)[number], step: number) => {
        const upTo = (open: number) => withRareSteps(tableOf(region, kind), open, steps).rareSkillIds;
        return upTo(step).slice(upTo(step - 1).length);
      };
      for (let step = 1; step <= steps; step += 1) {
        const onLand = openedBy("land", step);
        expect(onLand.map((skillId) => skillOf.get(skillId)!.classId).sort()).toEqual(CLASSES.map(({ id }) => id).sort());
        expect(openedBy("shallow-water", step)).toEqual(onLand.filter((skillId) => skillOf.get(skillId)!.classId === "thalune"));
      }
    }
  });

  test("shallow water has the rare Thalune skills of its region", () => {
    for (const region of REGIONS) {
      const thalune = listed(region).filter((skillId) => skillOf.get(skillId)!.classId === "thalune");
      expect(tableOf(region, "shallow-water").rareSkillIds).toEqual(thalune);
    }
  });
});

test.each(ENCOUNTER_TABLES.map((table) => [table.id, table] as const))("%s only ever gives skills it is meant to", (_id, table) => {
  const skills = genesIn(table).flatMap((genes) => BODY_PARTS.map((part) => skillOf.get(genes[part].skillId)!));
  const levels = table.regionId === "region-1" ? [1] : [1, 2, 3];
  expect([...new Set(skills.map((skill) => skill.tier))].sort()).toEqual(levels);
  for (const skill of skills) if (skill.rare) expect(table.rareSkillIds).toContain(skill.id);
  // Every rare skill it allows does turn up.
  expect(new Set(skills.filter((skill) => skill.rare).map((skill) => skill.id)).size).toBe(table.rareSkillIds.length);
});

test("wild creatures are purest in region 1, where more than 8 in 10 have all 4 parts of one class", () => {
  const pure = REGIONS.map((region) =>
    share(genesIn(tableOf(region, "land")), (genes) => classAndStats(genes, CLASSES, STARTING_CREATURE_STAT_SETTINGS).matchingParts === 4),
  );
  expect(pure[0]).toBeGreaterThan(0.8);
  expect(pure[0]).toBeGreaterThan(pure[1]);
  expect(pure[1]).toBeGreaterThan(pure[2]);
});

test("fire creatures hit harder in the volcano, in every fight there, and nobody does in the other two regions", () => {
  const fightIn = (region: string) => {
    const { cell } = WORLD.find((one) => one.id === region)!;
    return rulesForFight({ position: { region: cell, map: { x: 1, y: 1 }, tile: { x: 7, y: 7 } } });
  };
  for (const kind of KINDS) expect(tableOf("region-2", kind).favouredClassId).toBe("emberoth");
  expect(fightIn("region-2").damageAdjustments).toHaveLength(STARTING_BATTLE_RULES.damageAdjustments.length + 1);
  const favour = fightIn("region-2").damageAdjustments.at(-1)!;
  const hitBy = (classId: string) => favour({ attacker: { classId } } as Parameters<typeof favour>[0]);
  expect(hitBy("emberoth")).toBeCloseTo(0.1);
  expect(hitBy("thalune")).toBe(0);
  for (const region of ["region-1", "locked-region"]) expect(fightIn(region)).toBe(STARTING_BATTLE_RULES);
});

describe("who lives on each map (docs/decisions/2027-01-01-every-map-has-its-own-creatures.md)", () => {
  const land = ENCOUNTER_TABLES.filter(({ id }) => id.endsWith("-land"));

  test.each(land.map((table) => [table.id, table] as const))("%s: every map is home to two classes, and every class has three maps", (_, table) => {
    const homes = table.homes!;
    expect(homes).toHaveLength(9);
    for (const { classIds } of homes) expect(new Set(classIds).size).toBe(2);
    for (const { id } of CLASSES) expect(homes.filter(({ classIds }) => classIds.includes(id))).toHaveLength(3);
    // A skill is at home with its own class.
    const classOf = new Map(CLASSES.flatMap(({ skills }) => skills).map(({ id, classId }) => [id, classId]));
    for (const { classIds, skillIds, rareSkillIds } of homes) for (const id of [...skillIds, ...rareSkillIds]) expect(classIds).toContain(classOf.get(id));
  });

  test("each rare skill hides on one map only", () => {
    for (const table of land) {
      const hidden = table.homes!.flatMap(({ rareSkillIds }) => rareSkillIds);
      expect([...hidden].sort()).toEqual([...table.rareSkillIds].sort());
    }
  });
});

test("a wild group can be drawn on every map, however many steps of rare skills are open", () => {
  for (const table of ENCOUNTER_TABLES) {
    const steps = Math.max(1, rareStepsOf(table.regionId).length);
    for (let open = 0; open <= steps; open += 1) {
      for (const home of table.homes!) {
        const allowed = withRareSteps(table, open, steps).rareSkillIds;
        const group = makeWildGroup(withRareSteps(table, open, steps), CLASSES, { ...STARTING_WILD_GROUP_SETTINGS, homeRareChance: 1, strayRareChance: 1 }, seededRandom(open + 1), home);
        for (const id of group.flatMap(({ genes }) => Object.values(genes).map(({ skillId }) => skillId))) {
          if (CLASSES.some(({ skills }) => skills.some((skill) => skill.id === id && skill.rare))) expect(allowed).toContain(id);
        }
      }
    }
  }
});
