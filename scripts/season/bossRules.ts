import { BODY_PARTS, type CreatureClass, type CreatureSkill, type SkillEffect } from "../../packages/contracts/src/index.ts";
import { classAndStats, STARTING_CREATURE_STAT_SETTINGS, WANDERYN_CLASS_ID } from "../../packages/game-rules/src/creature/class-and-stats";
import { classesForBoss, type BossEncounter } from "../../packages/game-rules/src/encounter/boss-encounter";
import { allSkills, withUltras, type Candidate, type Practice } from "./candidate";
import { kindOf } from "./effectsHappen";
import { LIMITS, RARE_STEPS } from "./limits";
import { within } from "./mapRules";
import type { Finding, RuleName } from "./rules";
import { KIND_WORDS, PICTURE_NAME, saysNothing } from "./skillRules";

// The rules for the boss, its awakened version and their helpers: docs/design/battle.md sections 3.5 and 3.6, and
// docs/process/season-session.md section 2. What only fights can show is in fightRules.ts.

/** The ids of the rare skills of one step of a region, counted from 0. The land table lists them in the order in which they open. */
export function rareStep({ encounterTables }: Pick<Candidate, "encounterTables">, regionId: string, step: number): readonly string[] {
  const all = encounterTables.find(({ id }) => id === `${regionId}-land`)?.rareSkillIds ?? [];
  const size = all.length / RARE_STEPS[regionId];
  return all.slice(step * size, (step + 1) * size);
}

/** The rare skills each helper of a boss carries. */
export function helperRares(world: Pick<Candidate, "classes">, boss: BossEncounter): string[][] {
  const rare = new Set(allSkills(world).filter((skill) => skill.rare).map(({ id }) => id));
  return boss.creatures.filter(({ role }) => role === "escort").map(({ genes }) => BODY_PARTS.map((part) => genes[part].skillId).filter((id) => rare.has(id)));
}

/** What can be done against a boss with a skill of a player's own. Nothing in the game takes a good effect off an enemy. */
const ANSWERS = ["provoke", "stun", "cleanse", "shield", "invisible"];
/** What answers each kind of thing a boss can do, to a team or for itself. Stunning it in time answers everything. */
const ANSWERS_TO = (effect: SkillEffect): string[] => {
  const kind = kindOf(effect);
  if (["strike", "sweep", "flurry", "empower"].includes(kind)) return ["stun", "provoke", "shield", "invisible"];
  if (["burn", "poison", "damageOverTime", "speedDown", "expose"].includes(kind)) return ["stun", "cleanse"];
  if (kind === "speedUp") return ["stun", "speedDown"];
  // Healing and a shield are worn down by harder hits.
  if (["heal", "recovery", "shield"].includes(kind)) return ["stun", "expose", "empower"];
  return ["stun"];
};
const has = (skill: CreatureSkill, kinds: readonly string[]) => skill.effects.map(kindOf).filter((kind) => kinds.includes(kind));

export function bossFindings(world: Candidate, practice: Practice): Finding[] {
  const findings: Finding[] = [];
  const say = (rule: RuleName, detail: string) => findings.push({ rule, detail });
  const [first, awakened, ...more] = world.bosses;
  const classOf = (boss: BossEncounter, role: string, classes: CreatureClass[]) =>
    boss.creatures.filter((one) => one.role === role).map(({ genes }) => classAndStats(genes, classes, STARTING_CREATURE_STAT_SETTINGS).classId);

  if (!awakened || more.length > 0 || first.awakened || !awakened.awakened) say("awakened-boss", "there should be two: the boss, and then its awakened version, which says so");
  else {
    const [one, other] = [first, awakened].map((boss) => classOf(boss, "boss", classesForBoss(world.classes, boss))[0]);
    if (one !== other) say("awakened-boss", "the two are of different classes, and they are the same creature");
    if (first.id === awakened.id) say("awakened-boss", "the two have the same id");
    const ids = world.bosses.flatMap(({ ownSkills }) => ownSkills.map(({ id }) => id));
    if (new Set(ids).size !== ids.length) say("awakened-boss", "the two share the id of a skill, and its numbers are not the same in both fights");
    if (awakened.ownSkills.length === 0) say("awakened-boss", "the awakened one has no skills of its own");
  }

  // The names. Whether one is good enough is for the session to judge: no rule can.
  const taken = new Set([...withUltras(world), ...withUltras(practice)].map(({ name }) => name.toLowerCase()));
  for (const { id, name, tileLine } of world.bosses) {
    if (!name || !tileLine) {
      say("boss-names", `${id}: it needs a name and a line for its tile`);
      continue;
    }
    if (/[\d—]/.test(name + tileLine)) say("boss-names", `${id}: its name or its line holds a number or a long dash`);
    if (taken.has(name.toLowerCase())) say("boss-names", `${id}: a skill has the same name`);
    for (const [kind, words] of Object.entries(KIND_WORDS)) if (words.test(name)) say("boss-names", `${id}: its name says what it does (${kind})`);
  }
  if (awakened?.name && first.name && !awakened.name.includes(first.name)) say("boss-names", "the awakened one is the same boss, so its name holds the name of the first");

  if (!first.picture || (awakened && awakened.picture !== first.picture)) say("boss-pictures", "both fights need the same picture of the boss");
  else if (!saysNothing(first.picture)) say("boss-pictures", PICTURE_NAME);
  const parts = new Map(allSkills(practice).filter(({ rare }) => !rare).map((skill) => [skill.id, skill]));
  for (const own of world.bosses.flatMap(({ ownSkills }) => ownSkills)) {
    const bodyPart = parts.get(own.artAssetKey ?? "");
    if (own.rare || own.tier === 3) say("boss-pictures", `${own.id}: it is marked as rare, and a skill of a boss's own is not`);
    if (bodyPart?.part !== own.part) say("boss-pictures", `${own.id}: it needs one of today's ordinary body parts for the same place on the body`);
    if (!own.rarePictures?.card || !saysNothing(own.rarePictures.card)) say("boss-pictures", `${own.id}: ${PICTURE_NAME}`);
    if (taken.has(own.name.toLowerCase())) say("boss-pictures", `${own.id}: a skill of the season or of today has the same name`);
    if (!own.description?.trim() || !own.exDescription?.trim() || !own.originStory?.trim()) say("words", `${own.id}: a description, EX description or story is missing`);
  }

  for (const [boss, { allowed, howMany, where }] of [
    [first, { allowed: rareStep(world, "region-2", 1), howMany: LIMITS.helperRares.first, where: "the second step of region 2" }],
    [awakened, { allowed: [0, 1].flatMap((step) => rareStep(world, "locked-region", step)), howMany: LIMITS.helperRares.awakened, where: "the locked region" }],
  ] as const) {
    if (!boss) continue;
    for (const rares of helperRares(world, boss)) {
      if (!within(rares.length, howMany)) say("boss-helpers", `${boss.id}: a helper has ${rares.length} rare skills, and should have ${howMany.join(" to ")}`);
      for (const id of rares) if (!allowed.includes(id)) say("boss-helpers", `${boss.id}: ${id} is on a helper, and is not a rare skill of ${where}`);
    }
    const classes = classOf(boss, "escort", world.classes);
    if (classes.includes(WANDERYN_CLASS_ID) || new Set(classes).size !== classes.length) say("boss-helpers", `${boss.id}: the two helpers need to be of two different classes`);
  }

  const { skills, kinds, classesForATrick } = LIMITS.answers;
  for (const one of world.classes) {
    const answers = one.skills.filter(({ tier }) => tier === 2).map((skill) => has(skill, ANSWERS)).filter((found) => found.length > 0);
    const different = new Set(answers.flat()).size;
    if (answers.length < skills || different < kinds) say("class-answers", `${one.id}: ${answers.length} of its uncommon skills answer a boss, in ${different} kinds. It needs ${skills} in ${kinds} kinds (${ANSWERS.join(", ")})`);
  }
  for (const boss of world.bosses) {
    for (const own of boss.ownSkills) {
      for (const effect of own.effects) {
        const wanted = ANSWERS_TO(effect);
        const able = world.classes.filter((one) => one.skills.some((skill) => !skill.rare && has(skill, wanted).length > 0)).length;
        if (able < classesForATrick) say("class-answers", `${own.id}: only ${able} classes have an ordinary skill against its ${kindOf(effect)} (${wanted.join(", ")})`);
      }
    }
  }
  return findings;
}
