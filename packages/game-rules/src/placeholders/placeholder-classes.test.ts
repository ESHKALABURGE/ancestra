import { describe, expect, test } from "vitest";
import { BODY_PARTS, creatureClassSchema, TARGETS } from "../../../contracts/src/index.ts";
import { EFFECT_GROUPS, effectGroups, type EffectName } from "../skills";
import { PLACEHOLDER_CLASSES, PLACEHOLDER_SKILLS } from "./placeholder-classes";

const effectsUsed = PLACEHOLDER_SKILLS.flatMap((skill) => skill.effects);

describe("the menu of skill effects (battle.md 7.1)", () => {
  test("has 14 effects, each in a group", () => {
    expect(Object.keys(EFFECT_GROUPS)).toHaveLength(14);
  });

  test("a skill's groups are read from its effects, without repeats", () => {
    const twoGroups = PLACEHOLDER_SKILLS.find((skill) => skill.id === "placeholder-blue-mantle-4")!;
    expect(effectGroups(twoGroups)).toEqual(["cleanup", "survival"]);
    const oneGroup = PLACEHOLDER_SKILLS.find((skill) => skill.id === "placeholder-green-mantle-2")!;
    expect(effectGroups(oneGroup)).toEqual(["survival"]);
  });
});

describe("the placeholder classes and skills", () => {
  test("between them use every effect on the menu", () => {
    const used = new Set(effectsUsed.map((effect) => effect.effect));
    for (const name of Object.keys(EFFECT_GROUPS) as EffectName[]) {
      expect(used, `no placeholder skill uses ${name}`).toContain(name);
    }
  });

  test("use both forms of the two-way effects", () => {
    const speed = effectsUsed.flatMap((effect) => (effect.effect === "speed" ? [effect.direction] : []));
    expect(new Set(speed)).toEqual(new Set(["up", "down"]));
    const support = effectsUsed.flatMap((effect) => (effect.effect === "empowerExpose" ? [effect.kind] : []));
    expect(new Set(support)).toEqual(new Set(["empower", "expose"]));
  });

  test("use every kind of target", () => {
    expect(new Set(PLACEHOLDER_SKILLS.map((skill) => skill.target))).toEqual(new Set(TARGETS));
  });

  test("have one or two effects each, and at least one skill has two", () => {
    for (const skill of PLACEHOLDER_SKILLS) {
      expect(skill.effects.length === 1 || skill.effects.length === 2, skill.id).toBe(true);
    }
    expect(PLACEHOLDER_SKILLS.some((skill) => skill.effects.length === 2)).toBe(true);
  });

  test("give every class at least one skill for every body part", () => {
    expect(PLACEHOLDER_CLASSES.length).toBeGreaterThanOrEqual(3);
    for (const creatureClass of PLACEHOLDER_CLASSES) {
      for (const part of BODY_PARTS) {
        expect(
          creatureClass.skills.some((skill) => skill.part === part),
          `${creatureClass.id} has no ${part} skill`,
        ).toBe(true);
      }
    }
  });

  test("keep every skill inside its own class", () => {
    for (const creatureClass of PLACEHOLDER_CLASSES) {
      for (const skill of creatureClass.skills) expect(skill.classId).toBe(creatureClass.id);
    }
  });

  test("have ids that are all different", () => {
    const ids = PLACEHOLDER_SKILLS.map((skill) => skill.id);
    expect(new Set(ids).size).toBe(ids.length);
    const classIds = PLACEHOLDER_CLASSES.map((creatureClass) => creatureClass.id);
    expect(new Set(classIds).size).toBe(classIds.length);
  });

  test("cannot be mistaken for real content: every name and id says placeholder", () => {
    for (const creatureClass of PLACEHOLDER_CLASSES) {
      expect(creatureClass.name.startsWith("Placeholder ")).toBe(true);
      expect(creatureClass.id.startsWith("placeholder-")).toBe(true);
    }
    for (const skill of PLACEHOLDER_SKILLS) {
      expect(skill.name.startsWith("Placeholder ")).toBe(true);
      expect(skill.id.startsWith("placeholder-")).toBe(true);
    }
  });

  test("have whole-number tiers from 1, several tiers, and some rare skills", () => {
    for (const skill of PLACEHOLDER_SKILLS) {
      expect(Number.isInteger(skill.tier) && skill.tier >= 1, skill.id).toBe(true);
    }
    expect(new Set(PLACEHOLDER_SKILLS.map((skill) => skill.tier)).size).toBeGreaterThanOrEqual(3);
    expect(PLACEHOLDER_SKILLS.some((skill) => skill.rare)).toBe(true);
    expect(PLACEHOLDER_SKILLS.some((skill) => !skill.rare)).toBe(true);
  });

  test("cover what the mutation rule needs: a part with choices, and a part with none", () => {
    const perPart = (classId: string, part: string) =>
      PLACEHOLDER_SKILLS.filter((skill) => skill.classId === classId && skill.part === part);
    expect(perPart("placeholder-red", "arms").filter((skill) => skill.tier === 1)).toHaveLength(2);
    expect(perPart("placeholder-green", "crown")).toHaveLength(1);
  });

  test("have strengths, lengths and hit counts above zero", () => {
    for (const effect of effectsUsed) {
      if ("strength" in effect) expect(effect.strength).toBeGreaterThan(0);
      if ("turns" in effect) expect(effect.turns).toBeGreaterThan(0);
      if ("hits" in effect) expect(effect.hits).toBeGreaterThan(1);
    }
  });

  test("are plain data, the same shape a content file would hold", () => {
    expect(JSON.parse(JSON.stringify(PLACEHOLDER_CLASSES))).toEqual(PLACEHOLDER_CLASSES);
  });

  test("fit the shared class shape, the one the content checker holds real class files to", () => {
    for (const creatureClass of PLACEHOLDER_CLASSES) {
      const checked = creatureClassSchema.safeParse(creatureClass);
      expect(checked.success, `${creatureClass.id}: ${checked.error?.message}`).toBe(true);
    }
  });

  test("have an EX version of every skill, with the same effects in the same order", () => {
    for (const skill of PLACEHOLDER_SKILLS) {
      expect(skill.exEffects.map((effect) => effect.effect)).toEqual(skill.effects.map((effect) => effect.effect));
    }
  });
});
