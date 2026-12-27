import { expect, test } from "vitest";
import { checkContent } from "./content-checker.ts";

const tiles = Array(15).fill(".".repeat(15));
const maps = Array.from({ length: 9 }, (_, i) => ({ map: { x: i % 3, y: Math.floor(i / 3) }, entrance: { x: 7, y: 7 }, tiles }));
const region = (id: string, x: number, more: object = {}) => ({
  path: `regions/${id}.json`,
  text: JSON.stringify({ id, label: id, cell: { x, y: 1 }, access: { kind: "open" }, maps, ...more }),
});
const task = { id: "run-1", lifeSkillId: "running", activity: "Jog", label: "Jog", rhythm: "daily" };
const skill = (id: string, tasks: object[]) => ({ path: `skills/${id}.json`, text: JSON.stringify({ id, name: id, tasks }) });
const problems = (...files: { path: string; text: string }[]) => checkContent(files).problems;

test("good files pass", () => {
  expect(problems(region("a", 0), region("b", 1), skill("running", [task]))).toEqual([]);
});

test("a problem names the file and the place in it", () => {
  expect(problems({ path: "regions/a.json", text: "{ oops" })[0]).toMatch(/^regions\/a\.json: not valid JSON/);
  expect(problems(region("a", 9))[0]).toMatch(/^regions\/a\.json: cell\.x: /);
  expect(problems(skill("running", [{ ...task, rhythm: "yearly" }]))[0]).toMatch(/^skills\/running\.json: tasks\.0\.rhythm: /);
});

test("the file name must match the id", () => {
  expect(problems({ ...region("a", 0), path: "regions/b.json" })).toEqual([
    'regions/b.json: the file name must match its id, "a"',
  ]);
});

test("two files cannot claim the same place or the same task id", () => {
  expect(problems(region("a", 1), region("b", 1))).toEqual([
    'regions/b.json: place in the world "1,1" is already used in regions/a.json',
  ]);
  expect(problems(skill("running", [task, task]))[0]).toContain('task id "run-1" is already used');
});

test("a gated region must name a boss that stands on some map", () => {
  const gated = region("b", 1, { access: { kind: "gated", bossRef: "big", unlockId: "b" } });
  expect(problems(region("a", 0), gated)).toEqual(['regions/b.json: access.bossRef: no map has a boss called "big"']);
  const withBoss = region("a", 0, { maps: maps.map((m, i) => (i ? m : { ...m, boss: { tile: { x: 1, y: 1 }, bossRef: "big" } })) });
  expect(problems(withBoss, gated)).toEqual([]);
});

test("a file whose shape is not agreed yet is listed, not failed", () => {
  expect(checkContent([{ path: "economy.json", text: "{}" }])).toEqual({ problems: [], unchecked: ["economy.json"] });
});

test("the starter needs all five parts, each a real skill for that part", () => {
  const all = (skillId: string) => ({ crown: skillId, eyes: skillId, arms: skillId, mantle: skillId, tail: skillId });
  const starter = (genes: object) => ({ path: "starter.json", text: JSON.stringify({ genes }) });
  expect(problems(starter(all("placeholder-red-arms-1")))).toEqual([]);
  expect(problems(starter({ ...all("placeholder-red-arms-1"), tail: undefined }))[0]).toMatch(/^starter\.json: genes\.tail: /);

  const hit = [{ effect: "strike", strength: 1 }];
  const arms = { id: "red-arms", classId: "red", part: "arms", name: "A", tier: 1, rare: false, target: "oneEnemy", effects: hit, exEffects: hit };
  const red = { path: "classes/red.json", text: JSON.stringify({ id: "red", name: "Red", theme: "A", bonus: {}, skills: [arms] }) };
  const real = { ...all("placeholder-red-arms-1"), arms: "red-arms" };
  expect(problems(red, starter(real))).toEqual([]);
  expect(problems(starter(real))[0]).toContain('no class has a skill called "red-arms"');
  expect(problems(red, starter({ ...real, eyes: "red-arms" }))[0]).toContain("genes.eyes");
});
