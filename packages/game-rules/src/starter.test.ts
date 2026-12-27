import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import { BODY_PARTS, creatureClassSchema } from "../../contracts/src/index.ts";
import { drawStarter, starterSkills } from "./starter.ts";

const classes = readdirSync("content/classes")
  .filter((name) => name.endsWith(".json"))
  .map((name) => creatureClassSchema.parse(JSON.parse(readFileSync(`content/classes/${name}`, "utf8"))));

test("there are six classes to pick from", () => {
  expect(classes.map((c) => c.id).sort()).toEqual(["briaroth", "emberoth", "gravorn", "noctharn", "thalune", "zephyrn"]);
});

describe.each(classes)("a $name starter", (creatureClass) => {
  test("has two common skills to draw from on every part", () => {
    for (const part of BODY_PARTS) expect(starterSkills(creatureClass, part)).toHaveLength(2);
  });

  test("can be any of 32 creatures, all of the class, with common skills only", () => {
    const seen = new Set<string>();
    for (let bits = 0; bits < 32; bits++) {
      let at = 0;
      const starter = drawStarter(creatureClass, () => ((bits >> at++) & 1 ? 0.999 : 0));
      expect(Object.keys(starter)).toEqual([...BODY_PARTS]);
      for (const part of BODY_PARTS) expect(starter[part]).toMatchObject({ part, classId: creatureClass.id, tier: 1, rare: false });
      seen.add(Object.values(starter).map((skill) => skill.id).join());
    }
    expect(seen.size).toBe(32);
  });
});

test("both skills of a part are equally likely", () => {
  const [creatureClass] = classes;
  const [first, second] = starterSkills(creatureClass, "crown");
  expect(drawStarter(creatureClass, () => 0.4999).crown).toBe(first);
  expect(drawStarter(creatureClass, () => 0.5).crown).toBe(second);
});

test("a class with no common skill for a part is refused by name", () => {
  const broken = { ...classes[0], skills: classes[0].skills.filter((s) => s.part !== "tail" || s.tier > 1) };
  expect(() => drawStarter(broken, () => 0)).toThrow(/no common skill for the tail/);
});
