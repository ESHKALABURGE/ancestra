import { spawnSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { crc32, deflateSync } from "node:zlib";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { newKey, seal } from "../convex/sealedFile.ts";
import { allSkills, type Candidate } from "./season/candidate";
import { RULES } from "./season/rules";
import { makeCandidate, PRACTICE } from "./season/test.candidate";

// The commands of the secret session (#518). Whatever happens, they may print nothing of the world.

// Every command starts a program of its own, which is slow on a busy computer.
vi.setConfig({ testTimeout: 60_000 });

const key = newKey();
let outside: string;
let world: Candidate;
beforeEach(() => {
  outside = mkdtempSync(join(tmpdir(), "season-"));
  world = makeCandidate();
});
afterEach(() => rmSync(outside, { recursive: true }));

const season = (...words: string[]) => {
  const run = spawnSync(process.execPath, ["scripts/season.ts", ...words], { env: { ...process.env, PICTURE_LIST_KEY: key, BOSS_FILE_KEY: newKey() }, encoding: "utf8" });
  // Every made-up word of the stand-in world begins with this one.
  expect(run.stdout + run.stderr).not.toMatch(/stand-in/i);
  return { status: run.status, said: (run.stdout + run.stderr).trim() };
};
/** A made-up card of this size: a bright round thing above dark ground. */
function cardPicture(width: number, height: number): Buffer {
  const number = (...values: number[]) => Buffer.concat(values.map((value) => Buffer.from(Uint32Array.of(value).buffer).swap32()));
  const chunk = (type: string, data: Buffer) => Buffer.concat([number(data.length), Buffer.from(type), data, number(crc32(Buffer.concat([Buffer.from(type), data])))]);
  const colour = (x: number, y: number) => {
    const far = Math.hypot(x - width / 2, y - height / 2) / height;
    return far < 0.22 ? [0xff, 0xe1, 0x7d] : far < 0.34 ? [0xe0, 0x6d, 0x44] : y > height * 0.72 ? [0x2e, 0x1e, 0x24] : [0x4a, 0x31, 0x33];
  };
  const rows = Array.from({ length: height }, (_, y) => [0, ...Array.from({ length: width }, (_, x) => colour(x, y)).flat()]);
  const head = Buffer.concat([number(width, height), Buffer.from([8, 2, 0, 0, 0])]);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", head), chunk("IDAT", deflateSync(Buffer.from(rows.flat()))), chunk("IEND", Buffer.alloc(0))]);
}
const save = (path: string, content: unknown) => writeFileSync(join(outside, path), JSON.stringify(content));
const saveWorld = () => {
  for (const folder of ["classes", "regions", "encounters"]) mkdirSync(join(outside, folder), { recursive: true });
  for (const one of world.classes) save(`classes/${one.id}.json`, one);
  for (const one of world.regions) save(`regions/${one.id}.json`, one);
  for (const one of world.encounterTables) save(`encounters/${one.id}.json`, one);
  save("ultras.json", world.ultras);
  save("boss.json", world.bosses[0]);
  save("awakened-boss.json", world.bosses[1]);
  save("combinations.json", world.combinations);
  save("pictures.json", world.pictureDescriptions);
};
const notes = () => readFileSync(join(outside, "notes.json"), "utf8");

test("a world that passes says pass, and one that does not says only the names of the rules", () => {
  saveWorld();
  expect(season("read", outside)).toEqual({ status: 0, said: "pass" });
  const [skill] = world.classes[0].skills;
  skill.description = "Stand-in, for 30 damage.";
  world.regions[0].maps[0].landmarks = [];
  saveWorld();
  expect(season("read", outside)).toEqual({ status: 1, said: "fail\n- words\n- landmarks" });
  // What to repair is only in the secret folder.
  expect(notes()).toContain(skill.id);
});

test("a side entrance that is left out is marked by itself", () => {
  for (const map of world.regions.flatMap(({ maps }) => maps)) delete (map as { sideEntrances?: unknown }).sideEntrances;
  saveWorld();
  expect(season("read", outside).said).toBe("pass");
});

test("who lives in the shallow water of a map follows from its land", () => {
  for (const table of world.encounterTables) if (table.id.endsWith("-shallow-water")) delete table.homes;
  saveWorld();
  expect(season("read", outside).said).toBe("pass");
});

test("a check without fights, and one that fails, keep the numbers of the last fights", () => {
  saveWorld();
  save("notes.json", { toRepair: [], numbers: { "class emberoth": { winsInAHundred: 50, fights: 100 } } });
  world.classes[0].skills[0].description = "Stand-in, for 30 damage.";
  saveWorld();
  expect(season("read", outside).status).toBe(1);
  expect(JSON.parse(notes())).toMatchObject({ toRepair: [{ rule: "words" }], numbers: { "class emberoth": { fights: 100 } } });
});

describe("a world from a plain text", () => {
  const plan = (name: string, lines: string[]) => {
    mkdirSync(join(outside, "plan"), { recursive: true });
    writeFileSync(join(outside, "plan", `${name}.txt`), lines.join("\n"));
  };
  const read = (path: string) => JSON.parse(readFileSync(join(outside, path), "utf8"));
  const line = (name: string, effects = "strike 30, burn 20/2", ex = "strike, longer burn") =>
    `crown 1 | ${name} | 3 oneEnemy | ${effects} | ${ex} | target burn hit 40 | Hits if it burns. | Burns longer. | A story. | A picture of it.`;

  test("a line becomes a skill, and keeps its tuned numbers until they are asked for again", () => {
    saveWorld();
    plan("emberoth", ["# the first one", line("Stand-in's Fire")]);
    expect(season("fill", outside)).toEqual({ status: 0, said: "Filled in the world from the plan." });
    const skillNow = () => read("classes/emberoth.json").skills.find(({ id }: { id: string }) => id === "stand-ins-fire");
    const burn = (strength: number, turns: number) => ({ effect: "damageOverTime", kind: "burn", strength, turns });
    expect(skillNow()).toMatchObject({ cost: 3, target: "oneEnemy", effects: [{ effect: "strike", strength: 30 }, burn(20, 2)], exEffects: [{ effect: "strike", strength: 32 }, burn(20, 3)], strongerIf: { who: "target", has: "burn", makes: "hit", byPercent: 40 } });
    expect(read("pictures.json")["stand-ins-fire"]).toBe("A picture of it.");
    plan("emberoth", [line("Stand-in's Fire", "strike 40, burn 20/2").replace("A story.", "Another story.")]);
    season("fill", outside);
    expect(skillNow()).toMatchObject({ originStory: "Another story.", effects: [{ strength: 30 }, {}] });
    season("fill", outside, "numbers");
    expect(skillNow().effects[0].strength).toBe(40);
  });

  test("a region is one drawing, with its landmarks and its boss counted over the whole of it", () => {
    saveWorld();
    const region = world.regions[1];
    const rows = Array.from({ length: 45 }, (_, y) => [0, 1, 2].map((x) => region.maps.find(({ map }) => map.x === x && map.y === Math.floor(y / 15))!.tiles[y % 15]).join(""));
    const placed = region.maps.flatMap(({ map, landmarks, boss }) => [
      ...landmarks!.map(({ x, y, kind, label }) => `${kind} | ${map.x * 15 + x},${map.y * 15 + y} | ${label}`),
      ...(boss ? [`boss | ${map.x * 15 + boss.tile.x},${map.y * 15 + boss.tile.y}`] : []),
    ]);
    plan(region.id, [...rows, ...placed]);
    season("fill", outside);
    const byPlace = (maps: typeof region.maps) => maps.map(({ map, tiles, landmarks, boss }) => ({ map, tiles, landmarks, boss }));
    expect(byPlace(read(`regions/${region.id}.json`).maps)).toEqual(byPlace(region.maps));
    expect(season("read", outside).said).toBe("pass");
    plan(region.id, rows.slice(1));
    expect(season("fill", outside).said).toBe("plan/region-2.txt line 44: a region begins with 45 rows of 45 tiles.");
  });

  test("the bosses and the wild creatures", () => {
    saveWorld();
    plan("boss", ["name | Stand-in Lord", "tile line | Stand-in place.", "class | gravorn", "style | hunter", "sharpness | 0.8", "mana | 2",
      ...["crown", "arms", "mantle", "tail"].map((part) => line(`Stand-in ${part}`).replace("crown 1", `${part} sun-${part}`)), "helper | guardian | One Crown | Two Arms | Three Mantle | Four Tail"]);
    const rares = world.encounterTables.find(({ id }) => id === "region-2-land")!.rareSkillIds!;
    const nameOf = (id: string) => allSkills(world).find((skill) => skill.id === id)!.name;
    const maps = ["emberoth gravorn", "gravorn zephyrn", "zephyrn thalune", "thalune noctharn", "noctharn briaroth", "briaroth emberoth", "emberoth thalune", "gravorn noctharn", "zephyrn briaroth"];
    plan("wild", [...maps.map((who, i) => `region-2 | ${i % 3},${Math.floor(i / 3)} | ${who}`), ...world.classes.map(({ id }) => `region-2 | ${id} | 2 hunter`), `region-2 | rare | ${rares.map(nameOf).join(", ")}`, "region-2 | favours | thalune"]);
    season("fill", outside);
    const boss = read("boss.json");
    expect(boss).toMatchObject({ name: "Stand-in Lord", manaGain: 2, ownSkills: [{ id: "boss-stand-in-crown", classId: "gravorn", artAssetKey: "sun-crown" }, {}, {}, {}] });
    expect(boss.creatures).toMatchObject([{ role: "boss", genes: { tail: { skillId: "boss-stand-in-tail", ex: false } } }, { role: "escort", style: "guardian", genes: { arms: { skillId: "two-arms", ex: true } } }]);
    const land = read("encounters/region-2-land.json");
    expect(land).toMatchObject({ favouredClassId: "thalune", rareSkillIds: rares });
    expect(land.creatures.every(({ weight, style }: { weight: number; style: string }) => weight === 2 && style === "hunter")).toBe(true);
    expect(land.homes.flatMap(({ rareSkillIds }: { rareSkillIds: string[] }) => rareSkillIds).sort()).toEqual([...rares].sort());
    // Every uncommon skill has one home, and no map has all of a class.
    expect(land.homes.flatMap(({ skillIds }: { skillIds: string[] }) => skillIds)).toHaveLength(24);
  });

  test("a line that cannot be read is told by its number only", () => {
    saveWorld();
    plan("gravorn", ["", line("Stand-in", "stand-in 3")]);
    expect(season("fill", outside)).toEqual({ status: 1, said: "plan/gravorn.txt line 2: the effects cannot be read." });
  });
});

test("the maps are drawn with the game's own pieces, each with its landmarks", () => {
  saveWorld();
  expect(season("look", outside).status).toBe(0);
  const page = readFileSync(join(outside, "maps.html"), "utf8");
  expect(page.match(/class="map"/g)).toHaveLength(27);
  expect(page.match(/class="landmark"/g)).toHaveLength(world.regions.flatMap(({ maps }) => maps.flatMap(({ landmarks }) => landmarks)).length);
  expect(page.match(/class="boss"/g)).toHaveLength(2);
});

test("a broken file is named, and nothing in it is shown", () => {
  saveWorld();
  writeFileSync(join(outside, "boss.json"), '{ "name": Stand-in');
  expect(season("read", outside)).toEqual({ status: 1, said: "boss.json is missing, or is not valid JSON." });
});

test("a file of quite another shape shows no reason, and keeps it in the secret folder", () => {
  saveWorld();
  save("classes/emberoth.json", { "Stand-in": "Stand-in" });
  const { status, said } = season("read", outside);
  expect(status).toBe(1);
  expect(said).toMatch(/^(fail\n- file-classes|Something went wrong\. The reason is not shown.*)$/);
});

test("an empty world has every place laid out, and never one of today's rare pictures", () => {
  const folder = join(outside, "new");
  expect(season("start", folder)).toEqual({ status: 0, said: "Laid out an empty world." });
  const classes = readdirSync(join(folder, "classes")).map((name) => JSON.parse(readFileSync(join(folder, "classes", name), "utf8")));
  const skills = allSkills({ classes });
  const ordinary = allSkills(PRACTICE).filter(({ rare }) => !rare).map(({ id }) => id);
  expect(skills).toHaveLength(96);
  expect(skills.flatMap(({ artAssetKey }) => artAssetKey ?? []).sort()).toEqual(ordinary.sort());
  const read = (file: string) => JSON.parse(readFileSync(join(folder, file), "utf8"));
  const bosses = [read("boss.json"), read("awakened-boss.json")];
  const secret = [...skills, ...read("ultras.json").skills, ...bosses.flatMap(({ ownSkills }) => ownSkills)];
  const names = [...secret.flatMap(({ rarePictures }) => Object.values(rarePictures)), bosses[0].picture];
  // 108 cards, 28 body parts of which seven come in three files, and the boss.
  expect([secret.length, names.length, new Set(names).size]).toEqual([108, 151, 151]);
  expect(bosses[1].picture).toBe(bosses[0].picture);
  expect(season("start", folder)).toEqual({ status: 1, said: "That folder is not empty." });
  // Nothing is made up yet, so it cannot pass.
  expect(season("read", folder).status).toBe(1);
});

test("maps that are not drawn yet do not hide what is wrong with the skills", () => {
  world.classes[0].skills[0].description = "Stand-in, for 30 damage.";
  world.regions[0].maps[0].tiles = Array(15).fill("?".repeat(15));
  saveWorld();
  expect(season("read", outside)).toEqual({ status: 1, said: "fail\n- file-regions\n- words\n- map-drawing" });
});

test("a folder that cannot be made is said plainly", () => {
  writeFileSync(join(outside, "a-file"), "");
  expect(season("start", join(outside, "a-file", "new"))).toEqual({ status: 1, said: "That folder cannot be made. Look at its path." });
});

test("the list of landmarks holds every kind today's maps have, and where it may stand", () => {
  const { said } = season("landmarks");
  expect(said).toContain("region-1: tidepool_ring on ~");
  expect(said.split("\n")).toHaveLength(30);
});

test("a sealed world goes to one place in this repository, or outside it for a throwaway world, never into the secret folder", () => {
  saveWorld();
  for (const name of ["content/elsewhere", "content/season/Big Letters", join(outside, "world"), join(outside, "no-such-folder", "world")]) {
    expect(season("seal", outside, name).said).toMatch(/^The second name has to be/);
  }
});

test("a secret folder inside this repository is refused, for every command that writes or reads one", () => {
  for (const command of ["start", "read", "check", "tune", "suggest"]) {
    expect(season(command, "scripts/season-secret").said).toContain("outside this repository");
  }
  expect(existsSync("scripts/season-secret")).toBe(false);
});

test("the picture session opens its list with its own key, and its pictures are checked by name", async () => {
  // One set of arms: a card, a body part, and a left and a right hand. The body part is one of today's own pictures.
  const today = allSkills(PRACTICE).find(({ rare, part }) => rare && part === "arms")!;
  const { card, ...hands } = { card: "p-00000001", part: "p-00000002", left: "p-00000003", right: "p-00000004" };
  const about = { classId: today.classId, part: "arms", description: "Stand-in" };
  const orders = [{ what: "card", files: { card }, ...about }, { what: "part", files: hands, ...about }];
  const list = join(outside, "list.sealed.json");
  save("list.sealed.json", await seal(orders, key));
  expect(season("open-pictures", list, outside).said).toBe("Opened the list of pictures into the secret folder.");
  expect(JSON.parse(readFileSync(join(outside, "pictures-to-make.json"), "utf8"))).toEqual(orders);

  expect(season("check-pictures", list, outside)).toEqual({ status: 1, said: "fail\n- missing" });
  const assets = "apps/web/public/assets";
  for (const [name, end] of [["p-00000002", ""], ["p-00000003", "-left"], ["p-00000004", "-right"]]) {
    copyFileSync(`${assets}/creatures/${today.classId}/arms/${today.id}${end}.png`, join(outside, `${name}.png`));
  }
  // A new card is at least twice as big as one of today's.
  writeFileSync(join(outside, "p-00000001.png"), cardPicture(280, 210));
  expect(season("check-pictures", list, outside)).toEqual({ status: 1, said: "fail\n- dimensions" });
  writeFileSync(join(outside, "p-00000001.png"), cardPicture(560, 420));
  expect(season("check-pictures", list, outside)).toEqual({ status: 0, said: "pass" });
});

test("the list of rules is safe to show, and says what each one asks", () => {
  const { said } = season("rules");
  for (const [name, says] of Object.entries(RULES)) expect(said).toContain(`${name}: ${says}`);
});
