import type { CreatureSkill } from "../../packages/contracts/src/index.ts";
import { allSkills, type Candidate, type Practice } from "./candidate";
import { RARE_SKILLS_OF_EACH_CLASS } from "./limits";
import type { Finding, RuleName } from "./rules";

const WATER_CLASS = "thalune";
const FAVOURING_REGION = "region-2";
const isWater = (id: string) => id.endsWith("-shallow-water");

/** The rules for wild creatures and for the pictures of the boss (docs/design/season-seed.md sections 2 and 5). */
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
    const { creatures: _c, rareSkillIds: _r, favouredClassId: _f, ...fixed } = table;
    const { creatures, rareSkillIds: _tr, favouredClassId: _tf, ...fixedToday } = today;
    const sorted = (value: object) => JSON.stringify(Object.entries(value).sort(([a], [b]) => a.localeCompare(b)));
    if (sorted(fixed) !== sorted(fixedToday)) say("wild-fixed", `${today.id}: something other than its creatures, rare skills and favoured class has changed`);
    const classesOf = (list: readonly { classId: string }[]) => list.map(({ classId }) => classId).sort().join();
    if (classesOf(table.creatures) !== classesOf(creatures)) say("wild-classes", `${today.id}: it needs exactly these classes, each once: ${classesOf(creatures)}`);
    if ((table.favouredClassId !== undefined) !== (table.regionId === FAVOURING_REGION)) say("favoured-class", `${today.id}: only region 2 favours a class`);
  }
  const favoured = new Set(world.encounterTables.map(({ favouredClassId }) => favouredClassId).filter(Boolean));
  if (favoured.size !== 1) say("favoured-class", "every list of region 2 favours the same class");

  const placed = new Set<string>();
  for (const [regionId, wanted] of Object.entries(RARE_SKILLS_OF_EACH_CLASS)) {
    const land = tables.get(`${regionId}-land`)?.rareSkillIds ?? [];
    const water = tables.get(`${regionId}-shallow-water`)?.rareSkillIds ?? [];
    for (const { id } of world.classes) {
      const here = land.filter((skillId) => rare.get(skillId)?.classId === id);
      if (here.length !== wanted) say("rare-places", `${regionId}: it has ${here.length} rare skills of ${id}, and needs ${wanted}`);
    }
    for (const id of land) {
      if (placed.has(id) || !rare.has(id)) say("rare-places", `${id} is not a rare skill, or is in two places`);
      placed.add(id);
    }
    const waterWanted = land.filter((skillId) => rare.get(skillId)?.classId === WATER_CLASS);
    if ([...water].sort().join() !== waterWanted.sort().join()) say("rare-places", `${regionId}: shallow water has exactly the rare skills of ${WATER_CLASS} that its land has`);
  }

  const pictures = new Map(allSkills(world).flatMap((skill) => (skill.artAssetKey ? [[skill.artAssetKey, skill] as const] : [])));
  const names = new Set(allSkills(world).map(({ name }) => name.toLowerCase()));
  for (const own of world.bosses.flatMap(({ ownSkills }) => ownSkills) as CreatureSkill[]) {
    const picture = pictures.get(own.artAssetKey ?? "");
    if (!picture || picture.part !== own.part || own.rarePictures) say("boss-pictures", `${own.id}: it needs the picture of an ordinary skill for the same body part`);
    if (names.has(own.name.toLowerCase())) say("boss-pictures", `${own.id}: a skill of the season has the same name`);
  }
  if ([...tables.keys()].filter(isWater).length === 0) say("wild-fixed", "the lists for shallow water are missing");
  return findings;
}
