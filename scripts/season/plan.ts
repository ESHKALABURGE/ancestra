import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { BODY_PARTS, WORLD_SIZE, type CreatureSkill, type SkillEffect } from "../../packages/contracts/src/index.ts";
import type { EncounterTable, MapHome } from "../../packages/game-rules/src/encounter/wild-group";
import { allSkills, type Candidate } from "./candidate";
import { kindOf } from "./effectsHappen";
import { SafeMessage } from "./folder";
import { mostGrown } from "./skillRules";

// Turns the plain text a session writes in <secret folder>/plan/ into the files of a world. What each file looks like is
// in docs/process/season-session.md section 3. Every file may be missing: then that part of the world stays as it is.
//
// A line that cannot be read is told by its file and number only, because its words are secret.

type Row = { say: (what: string) => SafeMessage; cells: string[] };

/** The lines of one file, cut at each |. Empty lines and lines with # and a space are left out. */
function rowsOf(folder: string, name: string): Row[] {
  const path = join(folder, "plan", `${name}.txt`);
  if (!existsSync(path)) return [];
  return readFileSync(path, "utf8").split("\n").flatMap((line, i) =>
    !line.trim() || line.startsWith("# ") ? [] : [{ cells: line.split("|").map((cell) => cell.trim()), say: (what: string) => new SafeMessage(`plan/${name}.txt line ${i + 1}: ${what}.`) }],
  );
}

const idOf = (name: string) => name.toLowerCase().replaceAll("'", "").replace(/[^a-z]+/g, "-").replace(/^-|-$/g, "");
const PERCENTS: Record<string, object> = { speedUp: { effect: "speed", direction: "up" }, speedDown: { effect: "speed", direction: "down" }, empower: { effect: "empowerExpose", kind: "empower" }, expose: { effect: "empowerExpose", kind: "expose" } };
const LASTING: Record<string, object> = { ...PERCENTS, burn: { effect: "damageOverTime", kind: "burn" }, poison: { effect: "damageOverTime", kind: "poison" }, thorns: { effect: "damageOverTime" }, shield: { effect: "shield" }, recovery: { effect: "recovery" } };

/** "burn 18/2" is a strength of 18 over 2 rounds, "flurry 14x3" 14 over 3 hits, "provoke /2" 2 rounds, and "stun" has no number. */
function effectOf(text: string): SkillEffect | null {
  const [, kind, strength, hits, turns] = /^([a-zA-Z]+)(?: (\d+)?(?:x(\d+))?(?:\/(\d+))?)?$/.exec(text) ?? [];
  const numbers = Object.fromEntries(Object.entries({ strength, hits, turns }).flatMap(([name, value]) => (value ? [[name, Number(value)]] : [])));
  const shape = Object.keys(numbers).join();
  const wanted = LASTING[kind] ? "strength,turns" : ["strike", "sweep", "heal", "mana"].includes(kind) ? "strength" : { flurry: "strength,hits", provoke: "turns", stun: "", cleanse: "", invisible: "" }[kind];
  return shape === wanted ? ({ ...(LASTING[kind] ?? { effect: kind }), ...numbers } as unknown as SkillEffect) : null;
}
const listOf = (text: string) => text.split(",").map((one) => one.trim()).filter(Boolean);

/** A hit grows by less than the rules allow, because there a little is worth a lot. */
const grown = ({ effect, strength }: { effect: string; strength: number }) =>
  ["strike", "sweep", "flurry"].includes(effect) ? strength + Math.max(1, Math.round(strength * 0.06)) : mostGrown(strength);

/** EX is the normal skill, and then: "burn" makes its burn a little bigger, "longer shield" gives a round more, and "mana 2" adds that. */
function exOf(effects: SkillEffect[], text: string, say: Row["say"]): SkillEffect[] {
  const ex = effects.map((effect) => ({ ...effect })) as (SkillEffect & { strength: number; turns: number })[];
  for (const change of listOf(text)) {
    const [, longer, kind] = /^(longer )?(\w+)$/.exec(change) ?? [];
    const has = ex.find((effect) => kindOf(effect) === (kind === "thorns" ? "damageOverTime" : kind));
    const added = effectOf(change);
    if (has && longer && has.turns) has.turns += 1;
    else if (has && !longer && has.strength) has.strength = grown(has);
    else if (added && !has) ex.push(added as (typeof ex)[number]);
    else throw say("the EX part cannot be read");
  }
  return ex;
}

/**
 * Fills in one skill: part, and its tier or for a boss its body part | name | cost and target | effects | EX | combo | description | EX description | story | picture.
 * Costs and numbers that are there already stay, unless the skill does something else now or `numbers` asks for them,
 * so words can be changed after tuning.
 */
function fillSkill(skill: CreatureSkill, { cells, say }: Row, prefix: string, numbers: boolean, pictures: Record<string, string>): CreatureSkill {
  if (cells.length !== 10) throw say(`it has ${cells.length} parts, and needs 10`);
  const [place, name, use, does, ex, combo, description, exDescription, originStory, picture] = cells;
  const effects = listOf(does).map(effectOf);
  const [cost, target] = use.split(" ");
  const [, extra = ""] = place.split(" ");
  if (/^\d/.test(extra) && Number(extra) !== skill.tier) throw say("another tier comes here. The tiers of a body part are in order");
  if (!/^\d+$/.test(cost) || !target) throw say("the cost and the target cannot be read");
  if (effects.length === 0 || effects.includes(null)) throw say("the effects cannot be read");
  const now = effects as SkillEffect[];
  const kinds = (list: readonly SkillEffect[]) => list.map(kindOf).sort().join();
  const id = prefix + idOf(name);
  const words = { id, name, description, exDescription, originStory, ...(/^[a-z]/.test(extra) ? { artAssetKey: extra } : {}) };
  pictures[id] = picture;
  if (!numbers && skill.id === id && skill.target === target && kinds(skill.effects) === kinds(now)) return { ...skill, ...words };
  const [who, has, makes, byPercent] = combo.split(" ");
  const { strongerIf: _old, ...rest } = skill;
  return { ...rest, ...words, cost: Number(cost), target, effects: now, exEffects: exOf(now, ex, say), ...(combo ? { strongerIf: { who, has, makes, byPercent: Number(byPercent) } } : {}) } as unknown as CreatureSkill;
}

/** Each line goes to the next open place for its body part. */
function fillSkills(skills: readonly CreatureSkill[], rows: Row[], prefix: string, numbers: boolean, pictures: Record<string, string>): CreatureSkill[] {
  const left = [...rows];
  const filled = skills.map((skill) => {
    const row = left.find(({ cells }) => cells[0].split(" ")[0] === skill.part);
    if (!row) return skill;
    left.splice(left.indexOf(row), 1);
    return fillSkill(skill, row, prefix, numbers, pictures);
  });
  if (left.length > 0) throw left[0].say("there is no open place for it");
  return filled;
}

function fillBoss(boss: Candidate["bosses"][number], rows: Row[], prefix: string, pictures: Record<string, string>): Candidate["bosses"][number] {
  if (rows.length === 0) return boss;
  const has = (row: Row) => (BODY_PARTS as readonly string[]).includes(row.cells[0].split(" ")[0]);
  const told = new Map(rows.filter((row) => !has(row)).map(({ cells }) => [cells[0], cells[1]]));
  const classId = told.get("class") ?? "";
  const ownSkills = fillSkills(boss.ownSkills, rows.filter(has), prefix, true, pictures).map((skill) => ({ ...skill, classId }));
  const genes = (ids: string[], ex: boolean) => Object.fromEntries(BODY_PARTS.map((part, i) => [part, { skillId: ids[i] ?? "", ex, exPoints: 0 }]));
  const helpers = rows.filter(({ cells }) => cells[0] === "helper").map(({ cells: [, style, ...names] }) => ({ role: "escort", style, genes: genes(names.map(idOf), true) }));
  const picture = told.get("picture");
  if (picture) pictures[boss.id] = picture;
  const mana = told.get("mana");
  return {
    ...boss,
    name: told.get("name") ?? "",
    tileLine: told.get("tile line") ?? "",
    sharpness: Number(told.get("sharpness")),
    ...(mana ? { manaGain: Number(mana) } : {}),
    ownSkills,
    creatures: [{ role: "boss", style: told.get("style"), genes: genes(BODY_PARTS.map((part) => ownSkills.find((skill) => skill.part === part)!.id), false) }, ...helpers],
  } as unknown as Candidate["bosses"][number];
}

/** A region is drawn as one picture of 45 by 45 tiles. Every other place in the file is counted over that whole picture. */
function fillRegion(region: Candidate["regions"][number], rows: Row[], bossRef: string): Candidate["regions"][number] {
  if (rows.length === 0) return region;
  const { tiles: size, maps: many } = WORLD_SIZE;
  const drawing = rows.slice(0, size * many);
  const wrong = drawing.find(({ cells }) => cells.length !== 1 || cells[0].length !== size * many);
  if (wrong || drawing.length !== size * many) throw (wrong ?? rows[rows.length - 1]).say(`a region begins with ${size * many} rows of ${size * many} tiles`);
  const placed = rows.slice(size * many).map(({ cells: [kind, at = "", label], say }) => {
    const [x, y] = at.split(",").map(Number);
    if (!Number.isInteger(x) || !Number.isInteger(y)) throw say("its place cannot be read");
    return { kind, label, x, y };
  });
  return {
    ...region,
    maps: region.maps.map(({ map }) => {
      const here = placed.filter(({ x, y }) => Math.floor(x / size) === map.x && Math.floor(y / size) === map.y).map((one) => ({ ...one, x: one.x % size, y: one.y % size }));
      const boss = here.find(({ kind }) => kind === "boss");
      const middle = Math.floor(size / 2);
      return {
        map,
        entrance: { x: middle, y: middle },
        ...(boss ? { boss: { tile: { x: boss.x, y: boss.y }, bossRef } } : {}),
        tiles: drawing.slice(map.y * size, (map.y + 1) * size).map(({ cells: [row] }) => row.slice(map.x * size, (map.x + 1) * size)),
        landmarks: here.filter(({ kind }) => kind !== "boss").map(({ kind, label, x, y }) => ({ x, y, kind, label })),
        // The side entrances are marked when the folder is read.
      };
    }) as unknown as Candidate["regions"][number]["maps"],
  };
}

/** The wild creatures of one region: who lives where, how common each class is, which rare skills there are, and who is favoured. */
function fillTable(table: EncounterTable, all: Row[], classes: Candidate["classes"]): EncounterTable {
  const rows = all.filter(({ cells }) => cells[0] === table.regionId);
  if (rows.length === 0) return table;
  const onLand = table.id.endsWith("-land");
  const skills = allSkills({ classes });
  const told = new Map(rows.map(({ cells: [, what, value] }) => [what, value]));
  const rares = listOf(told.get("rare") ?? "").map(idOf);
  const mine = (id: string) => onLand || table.creatures.some(({ classId }) => classId === skills.find((skill) => skill.id === id)?.classId);
  const homes = rows.flatMap(({ cells: [, at, who = ""] }): MapHome[] => {
    const [x, y] = at.split(",").map(Number);
    return Number.isInteger(x) && Number.isInteger(y) ? [{ map: { x, y }, classIds: who.split(" "), skillIds: [], rareSkillIds: [] }] : [];
  });
  // Every skill gets one of the maps of its class, and each map about as many. Which one follows from the random name of
  // its card, so it stays the same each time and nobody can work it out.
  // In region 1 that is every common skill, and further on every uncommon one.
  const wanted = skills.filter(({ id, tier }) => (tier === 3 ? rares.includes(id) : tier === (table.regionId === "region-1" ? 1 : 2)));
  for (const { id, classId, rare, rarePictures } of wanted) {
    const list = rare ? "rareSkillIds" : "skillIds";
    const luck = ({ map }: MapHome) => createHash("sha256").update(`${rarePictures?.card} ${map.x},${map.y}`).digest("hex");
    const [home] = homes.filter(({ classIds }) => classIds.includes(classId)).sort((a, b) => a[list].length - b[list].length || luck(a).localeCompare(luck(b)));
    if (home) (home[list] as string[]).push(id);
  }
  const { homes: _old, ...rest } = table;
  return {
    ...rest,
    creatures: table.creatures.map((one) => {
      const [weight, style] = (told.get(one.classId) ?? "").split(" ");
      return { ...one, weight: Number(weight), style } as typeof one;
    }),
    rareSkillIds: rares.filter(mine),
    ...(told.has("favours") ? { favouredClassId: told.get("favours") } : {}),
    // Who lives in the water follows from the land when the folder is read.
    ...(onLand ? { homes } : {}),
  };
}

/** Only the classes are ever tuned, so everything else always gets the numbers of the plan. */
export function fillFromPlan(folder: string, world: Candidate, numbers: boolean): Candidate {
  const pictures: Record<string, string> = { ...world.pictureDescriptions };
  const classes = world.classes.map((one) => ({ ...one, skills: fillSkills(one.skills, rowsOf(folder, one.id), "", numbers, pictures) }));
  const ofUltras = rowsOf(folder, "ultras");
  const theme = ofUltras.find(({ cells }) => cells[0] === "theme")?.cells[1] ?? world.ultras.theme;
  const ultras = { ...world.ultras, theme, skills: fillSkills(world.ultras.skills, ofUltras.filter(({ cells }) => cells[0] !== "theme"), "", true, pictures) };
  const [boss, awakened] = world.bosses;
  const bosses = [fillBoss(boss, rowsOf(folder, "boss"), "boss-", pictures), fillBoss(awakened, rowsOf(folder, "awakened-boss"), "awakened-", pictures)];
  const wild = rowsOf(folder, "wild");
  // A skill that got another name leaves no picture behind.
  const known = new Set([...allSkills({ classes }), ...ultras.skills, ...bosses.flatMap(({ ownSkills }) => ownSkills), boss].map(({ id }) => id));
  return {
    ...world,
    classes,
    ultras,
    bosses,
    regions: world.regions.map((region) => fillRegion(region, rowsOf(folder, region.id), (region.id === "region-2" ? boss : awakened).id)),
    encounterTables: world.encounterTables.map((table) => fillTable(table, wild, classes)),
    pictureDescriptions: Object.fromEntries(Object.entries(pictures).filter(([id]) => known.has(id))),
  };
}
