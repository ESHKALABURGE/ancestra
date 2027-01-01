import { resolve } from "node:path";
import { ALL_MAP_ATMOSPHERES } from "../../apps/web/src/screens/worldLandmarks/registry";
import { BODY_PARTS, type BodyPart, type CreatureClass, type CreatureSkill, type SkillEffect } from "../../packages/contracts/src/index.ts";
import type { BossEncounter } from "../../packages/game-rules/src/encounter/boss-encounter";
import { readPractice, REGION_FILES, type Candidate } from "./candidate";
import { LIMITS } from "./limits";
import { mostGrown } from "./skillRules";
import { waterHomes } from "./wildRules";

// FOR TESTS ONLY. NOT REAL GAME CONTENT, and nothing of any real season.
//
// A world that passes every rule that needs no fights, so that a test can break one thing in it at a time. Its maps are
// the practice ones with a few tiles moved. Its skills are put together by a loop that takes the next pair of effects
// nobody has yet, with numbers from the points in content/classes/README.md. Nothing here was designed.

const ROOT = resolve(import.meta.dirname, "../..");
export const PRACTICE = readPractice(ROOT);
const BOSS_IDS = { "region-2": "stand-in-boss", "locked-region": "stand-in-awakened-boss" } as Record<string, string>;

const hex = (number: number) => number.toString(16).padStart(8, "0");
let pictures = 0;
const picture = () => `p-${hex(0xa0000000 + (pictures += 1))}`;

// ---- The skills ----

/** Each kind of effect at full strength, what it is worth in points, and a word for it. */
const KINDS: Record<string, { effect: (size: number) => SkillEffect; points: number; says: string }> = {
  strike: { effect: (size) => ({ effect: "strike", strength: 30 * size }), points: 30, says: "hits" },
  sweep: { effect: (size) => ({ effect: "sweep", strength: 30 * size }), points: 30, says: "hits" },
  flurry: { effect: (size) => ({ effect: "flurry", strength: 30 * size, hits: 2 }), points: 30, says: "hits" },
  burn: { effect: (size) => ({ effect: "damageOverTime", kind: "burn", strength: 30 * size, turns: 3 }), points: 27, says: "burns" },
  poison: { effect: (size) => ({ effect: "damageOverTime", kind: "poison", strength: 30 * size, turns: 3 }), points: 27, says: "poisons" },
  damageOverTime: { effect: (size) => ({ effect: "damageOverTime", strength: 30 * size, turns: 3 }), points: 27, says: "hurts each round" },
  speedDown: { effect: (size) => ({ effect: "speed", direction: "down", strength: 40 * size, turns: 3 }), points: 22, says: "slows" },
  expose: { effect: (size) => ({ effect: "empowerExpose", kind: "expose", strength: 30 * size, turns: 3 }), points: 21, says: "exposes" },
  heal: { effect: (size) => ({ effect: "heal", strength: 30 * size }), points: 27, says: "heals" },
  shield: { effect: (size) => ({ effect: "shield", strength: 30 * size, turns: 3 }), points: 24, says: "shields" },
  recovery: { effect: (size) => ({ effect: "recovery", strength: 30 * size, turns: 3 }), points: 24, says: "heals over time" },
  speedUp: { effect: (size) => ({ effect: "speed", direction: "up", strength: 40 * size, turns: 3 }), points: 22, says: "makes faster" },
  empower: { effect: (size) => ({ effect: "empowerExpose", kind: "empower", strength: 40 * size, turns: 3 }), points: 20, says: "makes stronger" },
  cleanse: { effect: () => ({ effect: "cleanse" }), points: 6, says: "cleans" },
  mana: { effect: () => ({ effect: "mana", strength: 1 }), points: 5, says: "gives mana" },
};
const HARM = ["strike", "sweep", "flurry", "burn", "poison", "damageOverTime", "speedDown", "expose"];
const HELP = ["heal", "shield", "recovery", "speedUp", "empower", "cleanse"];
const HITS = ["strike", "sweep", "flurry"];
const LASTING = ["burn", "poison", "damageOverTime", "speedDown", "expose", "shield", "recovery", "speedUp", "empower"];
type Target = CreatureSkill["target"];
interface Plan {
  target: Target;
  kinds: string[];
}

/** Every pair, or three, of effects that can stand on one skill of this class, whoever it is used on. */
function plansFor(classId: string, many: number): Plan[] {
  const own = { emberoth: ["burn"], noctharn: ["poison"] }[classId] ?? ["damageOverTime"];
  const harm = HARM.filter((kind) => !["burn", "poison", "damageOverTime"].includes(kind) || own.includes(kind));
  const choose = (kinds: string[], count: number): string[][] => (count === 0 ? [[]] : kinds.flatMap((kind, i) => choose(kinds.slice(i + 1), count - 1).map((rest) => [kind, ...rest])));
  return (["oneEnemy", "allEnemies", "oneAlly", "allAllies", "self"] as Target[]).flatMap((target) => {
    const onEnemies = target.endsWith("Enemy") || target.endsWith("Enemies");
    const can = (onEnemies ? [...harm, ...HELP] : HELP).filter((kind) => kind !== (target === "oneEnemy" ? "sweep" : "strike"));
    return choose(can, many)
      .filter((kinds) => kinds.filter((kind) => HITS.includes(kind)).length < 2 && (!onEnemies || harm.includes(kinds[0])) && kinds.some((kind) => kind !== "cleanse"))
      .map((kinds) => ({ target, kinds }));
  });
}

const onEnemies = ({ target }: Plan) => target === "oneEnemy" || target === "allEnemies";
const lasts = ({ kinds }: Plan) => kinds.some((kind) => LASTING.includes(kind));
/** What each place has to have, so that a class passes every rule about its skills. The common ones first. */
const PLACES: { part: BodyPart; tier: 1 | 2 | 3; fits: (plan: Plan) => boolean; extra?: string }[] = [
  { part: "crown", tier: 1, fits: (plan) => !onEnemies(plan) },
  { part: "crown", tier: 1, fits: onEnemies },
  { part: "crown", tier: 2, fits: (plan) => !onEnemies(plan) && plan.kinds.includes("shield") },
  { part: "crown", tier: 3, fits: ({ target }) => target === "allAllies", extra: "mana" },
  { part: "arms", tier: 1, fits: (plan) => onEnemies(plan) && plan.kinds.some((kind) => HITS.includes(kind)) },
  { part: "arms", tier: 1, fits: onEnemies },
  { part: "arms", tier: 2, fits: (plan) => onEnemies(plan) && lasts(plan) },
  { part: "arms", tier: 3, fits: ({ target, kinds }) => target === "allEnemies" && !kinds.includes("expose"), extra: "expose" },
  { part: "mantle", tier: 1, fits: (plan) => !onEnemies(plan) },
  { part: "mantle", tier: 1, fits: (plan) => !onEnemies(plan) },
  { part: "mantle", tier: 2, fits: (plan) => !onEnemies(plan) && plan.kinds.includes("cleanse") && lasts(plan) },
  { part: "mantle", tier: 3, fits: ({ target, kinds }) => target === "allAllies" && !kinds.includes("cleanse"), extra: "cleanse" },
  { part: "tail", tier: 1, fits: onEnemies },
  { part: "tail", tier: 1, fits: (plan) => !onEnemies(plan) },
  { part: "tail", tier: 2, fits: (plan) => onEnemies(plan) && lasts(plan) },
  { part: "tail", tier: 3, fits: ({ target, kinds }) => target === "allEnemies" && !kinds.includes("speedDown"), extra: "speedDown" },
];
const NUMBERS = ["first", "second", "third", "fourth"];
/** What a skill of each level is worth, in points, and what it costs (content/classes/README.md). */
const WORTH = { 1: { points: 22, cost: 2 }, 2: { points: 35, cost: 4 }, 3: { points: 62, cost: 6 } } as const;

/** One skill with these effects. Its EX follows the rule of its level. */
function skillFrom({ target, kinds }: Plan, { classId, part, tier, extra, place }: { classId: string; part: BodyPart; tier: 1 | 2 | 3; extra?: string; place: number }): CreatureSkill {
  const fixed = kinds.filter((kind) => kind === "cleanse").length * KINDS.cleanse.points;
  const many = target.startsWith("all") ? 2.2 : 1;
  const sized = kinds.filter((kind) => kind !== "cleanse");
  const size = (kind: string) => (WORTH[tier].points / many - fixed) / sized.length / KINDS[kind].points;
  const whole = (effect: SkillEffect): SkillEffect => ("strength" in effect ? { ...effect, strength: Math.max(3, Math.round(effect.strength)) } : effect);
  const effects = kinds.map((kind) => whole(KINDS[kind].effect(size(kind))));
  const bigger = effects.map((effect): SkillEffect => ("strength" in effect ? { ...effect, strength: mostGrown(effect.strength) } : effect));
  const longest = effects.findIndex((effect) => "turns" in effect);
  const exEffects =
    tier === 1 ? bigger
    : tier === 2 ? effects.map((effect, i) => (i === longest && "turns" in effect ? { ...effect, turns: effect.turns + LIMITS.exSmallExtra.rounds } : effect))
    : [...effects, extra === "mana" || extra === "cleanse" ? KINDS[extra].effect(1) : whole(KINDS[extra!].effect(0.25))];
  const called = `${classId} ${part} ${NUMBERS[place]}`;
  return {
    id: `stand-in-${called.replaceAll(" ", "-")}`,
    classId,
    part,
    name: `Stand-in ${called}`,
    description: `Stand-in ${called}: it ${kinds.map((kind) => KINDS[kind].says).join(" and ")}.`,
    exDescription: `Stand-in. ${tier === 1 ? "It does more." : tier === 2 ? "It lasts longer." : `It also ${KINDS[extra!].says}.`}`,
    originStory: `Stand-in story of ${called}.`,
    tier,
    rare: tier === 3,
    cost: WORTH[tier].cost,
    target,
    effects: effects as CreatureSkill["effects"],
    exEffects: exEffects as CreatureSkill["exEffects"],
    rarePictures: { card: picture(), ...(tier === 3 ? { part: picture(), ...(part === "arms" ? { left: picture(), right: picture() } : {}) } : {}) },
  };
}

/** The 96 skills and the four ultra ones, no two with the same effects on the same target. */
function makeSkills(): Pick<Candidate, "classes" | "ultras"> {
  const taken = new Set<string>();
  const keyOf = ({ target, kinds }: Plan) => [target, ...[...kinds].sort()].join(" ");
  const next = (classId: string, tier: number, fits: (plan: Plan) => boolean, from: number): Plan => {
    const all = plansFor(classId, tier === 3 ? 3 : 2).filter(fits);
    const plan = all.map((_, i) => all[(i + from) % all.length]).find((one) => !taken.has(keyOf(one)))!;
    taken.add(keyOf(plan));
    return plan;
  };
  const made = PRACTICE.classes.map((one, which): CreatureClass => {
    const skills = PLACES.map((place, i) => {
      const earlier = PLACES.slice(0, i).filter(({ part }) => part === place.part).length;
      return skillFrom(next(one.id, place.tier, place.fits, which * 7), { classId: one.id, ...place, place: earlier });
    });
    // Each ordinary skill takes one of the practice world's body parts for its place.
    for (const part of BODY_PARTS) {
      const today = one.skills.filter((skill) => skill.part === part && !skill.rare).sort((a, b) => a.tier - b.tier);
      skills.filter((skill) => skill.part === part && !skill.rare).forEach((skill, i) => Object.assign(skill, { artAssetKey: today[i].id }));
    }
    // One combo for each class: its first arms hit harder behind the shield its crown gives.
    const payoff = skills.find(({ part, tier }) => part === "arms" && tier === 1)!;
    payoff.strongerIf = { who: "self", has: "shield", makes: "hit", byPercent: 40 };
    payoff.description = `${payoff.description} More so if it is shielded.`;
    return { ...one, skills };
  });
  const ultras = {
    ...PRACTICE.ultras,
    skills: PLACES.filter(({ tier }) => tier === 3).map(({ part, extra, fits }) => skillFrom(next("ultra", 3, fits, 3), { classId: "ultra", part, tier: 3, extra, place: 0 })),
  };
  return { classes: made, ultras };
}

// ---- The maps ----

const SWAP: Record<string, string> = { "=": "#", "#": "=", ".": "*", "*": "." };
/** Swaps some tiles for others that let a player through just as much, so a map is not the practice one. */
function moved(tiles: string[], kept: Set<string>): string[] {
  const grid = tiles.map((row) => [...row]);
  const all = grid.flatMap((row, y) => row.map((tile, x) => ({ x, y, tile }))).filter(({ x, y }) => !kept.has(`${x},${y}`));
  const [blocked, open, wild] = ["=#", ".", "*"].map((kinds) => all.filter(({ tile }) => kinds.includes(tile)));
  // As much wild growth comes as goes, so the number of fights stays the same.
  const pairs = open.slice(0, wild.length).flatMap((one, i) => [one, wild[i]]);
  for (const { x, y, tile } of [...blocked, ...pairs].slice(0, 40)) grid[y][x] = SWAP[tile];
  return grid.map((row) => row.join(""));
}

// ---- The whole world ----

export function makeCandidate(): Candidate {
  const { classes, ultras } = makeSkills();
  const skills = classes.flatMap((one) => one.skills);
  const sameSlot = (a: CreatureSkill, b: CreatureSkill) => a.classId === b.classId && a.part === b.part && a.tier === b.tier;
  const oldSkills = PRACTICE.classes.flatMap((one) => one.skills);
  /** The made-up skill in the place of a practice one. */
  const inPlaceOf = (id: string) => {
    const old = oldSkills.find((skill) => skill.id === id)!;
    return skills.filter((skill) => sameSlot(skill, old))[oldSkills.filter((skill) => sameSlot(skill, old)).indexOf(old)].id;
  };
  const regions = PRACTICE.regions.map((region) => ({
    ...region,
    ...(region.access.kind === "gated" ? { access: { ...region.access, bossRef: BOSS_IDS["region-2"] } } : {}),
    maps: region.maps.map((map) => {
      const landmarks = ALL_MAP_ATMOSPHERES.find(({ regionId, mapX, mapY }) => regionId === region.id && mapX === map.map.x && mapY === map.map.y)!.landmarks.map(({ x, y, kind }) => ({ x, y, kind, label: "A stand-in sight" }));
      return {
        ...map,
        ...(map.boss ? { boss: { ...map.boss, bossRef: BOSS_IDS[region.id] } } : {}),
        landmarks,
        tiles: moved(map.tiles, new Set([...landmarks, ...(map.boss ? [map.boss.tile] : [])].map(({ x, y }) => `${x},${y}`))),
      };
    }),
  }));

  const land = PRACTICE.encounterTables.filter(({ id }) => id.endsWith("-land")).map((table) => ({
    ...table,
    rareSkillIds: table.rareSkillIds.map(inPlaceOf),
    homes: table.homes!.map((home) => ({ ...home, skillIds: home.skillIds.map(inPlaceOf), rareSkillIds: home.rareSkillIds.map(inPlaceOf) })),
  }));
  const byId = new Map(skills.map((skill) => [skill.id, skill]));
  const water = PRACTICE.encounterTables.filter(({ id }) => !id.endsWith("-land")).map((table) => ({
    ...table,
    rareSkillIds: table.rareSkillIds.map(inPlaceOf),
    homes: waterHomes(land.find(({ regionId }) => regionId === table.regionId)!, byId),
  }));

  /** A boss's own skill never has a bigger number than a player's. */
  const capped = (effect: SkillEffect): SkillEffect => {
    if (!("strength" in effect)) return effect;
    const all = [...skills, ...skills.map(({ exEffects }) => ({ effects: exEffects }))].flatMap(({ effects }) => effects).filter((one) => one.effect === effect.effect);
    return { ...effect, strength: Math.min(effect.strength, Math.max(...all.map((one) => ("strength" in one ? one.strength : 0)))) };
  };
  // The practice bosses, with other names, and helpers whose one rare skill is one the rules allow.
  const [bossPicture, step] = [picture(), 6];
  const helper = (classId: string, rares: readonly string[], style: string) => {
    const rare = byId.get(rares.find((id) => byId.get(id)!.classId === classId)!)!;
    const on = (part: BodyPart) => (rare.part === part ? rare : skills.find((skill) => skill.classId === classId && skill.part === part && skill.tier === 2)!);
    return { role: "escort", style, genes: Object.fromEntries(BODY_PARTS.map((part) => [part, { skillId: on(part).id, ex: true, exPoints: 0 }])) };
  };
  const bosses = REGION_FILES.slice(1).map((regionId) => {
    const today = PRACTICE.bosses.find(({ id }) => id === PRACTICE.regions.find(({ id: of }) => of === regionId)!.maps.find(({ boss }) => boss)!.boss!.bossRef)!;
    const rares = land.find((table) => table.regionId === regionId)!.rareSkillIds;
    return {
      ...today,
      id: BOSS_IDS[regionId],
      name: `Stand-in Boss${today.awakened ? " Awake" : ""}`,
      tileLine: "A stand-in line.",
      picture: bossPicture,
      creatures: [
        ...today.creatures.filter(({ role }) => role === "boss").map((one) => ({ ...one, genes: Object.fromEntries(Object.entries(one.genes).map(([part, gene]) => [part, { ...gene, skillId: `stand-in-${gene.skillId}` }])) })),
        helper("gravorn", rares.slice(step), "guardian"),
        helper("emberoth", rares.slice(step), "hunter"),
      ],
      ownSkills: today.ownSkills.map((skill) => ({
        ...skill,
        id: `stand-in-${skill.id}`,
        name: `Stand-in ${skill.name}`,
        originStory: "A stand-in story.",
        effects: skill.effects.map(capped),
        exEffects: skill.exEffects.map(capped),
        artAssetKey: oldSkills.find((old) => old.classId === skill.classId && old.part === skill.part && !old.rare)!.id,
        rarePictures: { card: picture() },
      })),
    } as unknown as BossEncounter;
  });
  const described = [...skills, ...ultras.skills, ...bosses.flatMap(({ ownSkills }) => ownSkills), bosses[0]];
  return {
    classes,
    ultras,
    regions,
    encounterTables: PRACTICE.encounterTables.map(({ id }) => [...land, ...water].find((table) => table.id === id)!),
    bosses,
    combinations: classes.slice(0, 3).map((one) => {
      const [crown, arms] = [one.skills.find(({ part, tier }) => part === "crown" && tier === 2)!, one.skills.find(({ strongerIf }) => strongerIf)!];
      return [[arms.id, crown.id]];
    }),
    pictureDescriptions: Object.fromEntries(described.map(({ id }) => [id, "A stand-in description of a picture that nobody is going to draw."])),
  };
}
