import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { checkContent } from "./content-checker.ts";
import { withSideEntrances } from "./test.entrances.ts";

const tiles = Array(15).fill(".".repeat(15));
const maps = Array.from({ length: 9 }, (_, i) => ({ map: { x: i % 3, y: Math.floor(i / 3) }, entrance: { x: 7, y: 7 }, tiles }));
const region = (id: string, x: number, more: object = {}) => ({
  path: `regions/${id}.json`,
  text: JSON.stringify({ id, label: id, cell: { x, y: 1 }, access: { kind: "open" }, maps, ...more }),
});
const task = { id: "run-1", lifeSkillId: "running", activity: "Jog", label: "Jog", rhythm: "daily" };
const skill = (id: string, tasks: object[]) => ({ path: `skills/${id}.json`, text: JSON.stringify({ id, name: id, tasks }) });
const problems = (...files: { path: string; text: string }[]) => checkContent(withSideEntrances(files)).problems;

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
  expect(checkContent([{ path: "something-new.json", text: "{}" }])).toEqual({ problems: [], unchecked: ["something-new.json"] });
});

test("the economy file is checked, and a problem names the price", () => {
  const text = readFileSync("content/economy.json", "utf8");
  expect(checkContent([{ path: "economy.json", text }])).toEqual({ problems: [], unchecked: [] });
  const { problems } = checkContent([{ path: "economy.json", text: text.replace('"breedingEgg": 50', '"breedingEgg": 5000') }]);
  expect(problems).toEqual([expect.stringMatching(/^economy\.json: energyCosts\.breedingEgg: must be less than one day's energy/)]);
});

test("a class needs a common skill for every part, or no starter could be drawn from it", () => {
  const hit = [{ effect: "strike", strength: 1 }];
  const skills = ["crown", "eyes", "arms", "mantle", "tail"].map((part) => ({
    id: `red-${part}`, classId: "red", part, name: part, tier: 1, rare: false, cost: 2, target: "oneEnemy", effects: hit, exEffects: hit,
  }));
  const red = (all: object[]) => ({ path: "classes/red.json", text: JSON.stringify({ id: "red", name: "Red", theme: "A", bonus: {}, skills: all }) });
  expect(problems(red(skills))).toEqual([]);
  expect(problems(red(skills.map((s) => (s.part === "eyes" ? { ...s, tier: 2 } : s))))).toEqual([
    "classes/red.json: no common skill (tier 1) for the eyes, so a starter cannot be drawn",
  ]);
});

test("every skill says what it costs, and gives no more mana than Rest would", () => {
  const skills = ["crown", "eyes", "arms", "mantle", "tail"].map((part) => {
    const effects = [{ effect: "mana", strength: 2 }];
    return { id: `red-${part}`, classId: "red", part, name: part, tier: 1, rare: false, cost: 0, target: "self", effects, exEffects: effects };
  });
  const red = (change: object) => ({
    path: "classes/red.json",
    text: JSON.stringify({ id: "red", name: "Red", theme: "A", bonus: {}, skills: skills.map((s, i) => (i ? s : { ...s, ...change })) }),
  });
  expect(problems(red({}))).toEqual([]);
  expect(problems(red({ cost: undefined }))).toEqual(["classes/red.json: red-crown needs a cost, from 0 to 10 mana"]);
  expect(problems(red({ effects: [{ effect: "mana", strength: 3 }] }))).toEqual([
    "classes/red.json: red-crown gives 3 more mana than it costs, and 2 is the most",
  ]);
});

test("a quest has its own shape, and cannot share an id with a task", () => {
  const quest = { id: "r1", lifeSkillId: "running", label: "First run", whatCounts: "Any run.", opensAtLevel: 1 };
  const file = (change: object) => ({ path: "quests/running.json", text: JSON.stringify({ id: "running", quests: [{ ...quest, ...change }] }) });
  const task = { id: "r1", lifeSkillId: "running", activity: "Run", label: "Ran", rhythm: "daily" };
  expect(problems(file({}))).toEqual([]);
  expect(problems(file({ opensAtLevel: 0 }))[0]).toMatch(/^quests\/running\.json: quests\.0\.opensAtLevel: /);
  expect(problems(file({}), skill("running", [task])).join()).toContain("r1");
});
