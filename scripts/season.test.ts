import { spawnSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { crc32, deflateSync } from "node:zlib";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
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

test("the boss alone is tried only once the rest can be read, and before the combinations are chosen", () => {
  world.combinations = [];
  world.bosses[0].sharpness = 2;
  saveWorld();
  expect(season("boss", outside)).toEqual({ status: 1, said: "fail\n- file-boss" });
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
  for (const command of ["start", "read", "boss", "check", "tune", "suggest"]) {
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
