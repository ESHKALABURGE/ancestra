import type { CreatureSkill } from "../../packages/contracts/src/index.ts";
import type { EncounterTable, MapHome } from "../../packages/game-rules/src/encounter/wild-group";
import { rareStep } from "./bossRules";
import { allSkills, type Candidate, type Practice } from "./candidate";
import { CLASSES_AT_HOME, RARE_STEPS } from "./limits";
import type { Finding, RuleName } from "./rules";

export const WATER_CLASS = "thalune";
const FAVOURING_REGION = "region-2";
const isWater = (id: string) => id.endsWith("-shallow-water");

/** Who lives in the shallow water of each map: only the water class, with its skills that are at home on that map's land. */
export function waterHomes(land: Pick<EncounterTable, "homes">, skills: ReadonlyMap<string, CreatureSkill>): MapHome[] {
  const ofWater = (ids: readonly string[]) => ids.filter((id) => skills.get(id)?.classId === WATER_CLASS);
  return (land.homes ?? []).map(({ map, skillIds, rareSkillIds }) => ({ map, classIds: [WATER_CLASS], skillIds: ofWater(skillIds), rareSkillIds: ofWater(rareSkillIds) }));
}

/** The rules for wild creatures (docs/design/season-seed.md section 2, docs/design/world.md section 6.2). */
export function wildFindings(world: Candidate, practice: Practice): Finding[] {
  const findings: Finding[] = [];
  const say = (rule: RuleName, detail: string) => findings.push({ rule, detail });
  const tables = new Map(world.encounterTables.map((table) => [table.id, table]));
  const rare = new Map(allSkills(world).filter((skill) => skill.rare).map((skill) => [skill.id, skill]));

  if (tables.size !== world.encounterTables.length || tables.size !== practice.encounterTables.length) say("wild-fixed", "a list of wild creatures is missing, new or there twice");
  for (const today of practice.encounterTables) {
    const table = tables.get(today.id);
    if (!table) {
      say("wild-fixed", `${today.id} is missing`);
      continue;
    }
    const { creatures: _c, rareSkillIds: _r, favouredClassId: _f, homes: _h, ...fixed } = table;
    const { creatures, rareSkillIds: _tr, favouredClassId: _tf, homes: _th, ...fixedToday } = today;
    const sorted = (value: object) => JSON.stringify(Object.entries(value).sort(([a], [b]) => a.localeCompare(b)));
    if (sorted(fixed) !== sorted(fixedToday)) say("wild-fixed", `${today.id}: something other than its creatures, homes, rare skills and favoured class has changed`);
    const classesOf = (list: readonly { classId: string }[]) => list.map(({ classId }) => classId).sort().join();
    if (classesOf(table.creatures) !== classesOf(creatures)) say("wild-classes", `${today.id}: it needs exactly these classes, each once: ${classesOf(creatures)}`);
    if ((table.favouredClassId !== undefined) !== (table.regionId === FAVOURING_REGION)) say("favoured-class", `${today.id}: only region 2 favours a class`);
  }
  const favoured = new Set(world.encounterTables.map(({ favouredClassId }) => favouredClassId).filter(Boolean));
  if (favoured.size !== 1) say("favoured-class", "every list of region 2 favours the same class");

  const placed = new Set<string>();
  for (const [regionId, steps] of Object.entries(RARE_STEPS)) {
    const land = tables.get(`${regionId}-land`)?.rareSkillIds ?? [];
    const water = tables.get(`${regionId}-shallow-water`)?.rareSkillIds ?? [];
    if (land.length !== steps * world.classes.length) say("rare-places", `${regionId}: it has ${land.length} rare skills, and needs ${steps * world.classes.length}`);
    for (let step = 0; step < steps; step += 1) {
      const classes = new Set(rareStep(world, regionId, step).map((id) => rare.get(id)?.classId));
      if (classes.size !== world.classes.length) say("rare-places", `${regionId}: step ${step + 1} of its list needs one rare skill of each class`);
    }
    for (const id of land) {
      if (placed.has(id) || !rare.has(id)) say("rare-places", `${id} is not a rare skill, or is in two places`);
      placed.add(id);
    }
    const waterWanted = land.filter((skillId) => rare.get(skillId)?.classId === WATER_CLASS);
    if (water.join() !== waterWanted.join()) say("rare-places", `${regionId}: shallow water has exactly the rare skills of ${WATER_CLASS} that its land has, in the same order`);
  }
  for (const regionId of Object.keys(RARE_STEPS)) homeFindings(world, regionId, (detail) => say("homes", `${regionId}: ${detail}`));

  if ([...tables.keys()].filter(isWater).length === 0) say("wild-fixed", "the lists for shallow water are missing");
  return findings;
}

/** Who lives on each map, and which skills are at home there (docs/decisions/2027-01-01-every-map-has-its-own-creatures.md). */
function homeFindings(world: Candidate, regionId: string, say: (detail: string) => void): void {
  const [land, water] = ["land", "shallow-water"].map((kind) => world.encounterTables.find(({ id }) => id === `${regionId}-${kind}`));
  if (!land || !water) return;
  const skills = new Map(allSkills(world).map((skill) => [skill.id, skill]));
  const homes = land.homes ?? [];
  const maps = world.regions.find(({ id }) => id === regionId)!.maps;
  const placesOf = (list: readonly MapHome[]) => list.map(({ map }) => `${map.x},${map.y}`).sort().join(" ");
  if (placesOf(homes) !== maps.map(({ map }) => `${map.x},${map.y}`).sort().join(" ")) say("each of its nine maps needs one home");
  const seen = new Set<string>();
  for (const { map, classIds, skillIds, rareSkillIds } of homes) {
    const where = `map ${map.x},${map.y}`;
    if (classIds.length !== CLASSES_AT_HOME || new Set(classIds).size !== CLASSES_AT_HOME) say(`${where} is home to ${classIds.length} classes, and should be to ${CLASSES_AT_HOME} different ones`);
    for (const id of [...skillIds, ...rareSkillIds]) {
      if (!classIds.includes(skills.get(id)?.classId ?? "")) say(`${where}: ${id} is not a skill of a class that lives there`);
      if (seen.has(id)) say(`${id} is at home on two maps`);
      seen.add(id);
    }
  }
  if (JSON.stringify(water.homes) !== JSON.stringify(waterHomes(land, skills))) say(`the homes in shallow water are those of ${WATER_CLASS} on land. Leave them out, and they are filled in`);
}
