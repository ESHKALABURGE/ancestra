import { expect, test } from "vitest";
import { skillEffectSchema, type SkillEffect } from "../../../../packages/contracts/src/index.ts";
import { descriptionPhrase, effectPhrase, skillPhrase, withDescription } from "./effectPhrase";

const PHRASES: [SkillEffect, string][] = [
  [{ effect: "strike", strength: 30 }, "Strike, strength 30"],
  [{ effect: "sweep", strength: 15 }, "Sweep, strength 15"],
  [{ effect: "flurry", strength: 18, hits: 3 }, "Flurry, strength 18 shared over 3 hits"],
  [{ effect: "heal", strength: 20 }, "Heal 20"],
  [{ effect: "shield", strength: 25, turns: 2 }, "Shield 25 for 2 rounds"],
  [{ effect: "recovery", strength: 8, turns: 3 }, "Recovery 8 shared over 3 rounds"],
  [{ effect: "damageOverTime", strength: 6, turns: 2 }, "Damage over time, strength 6 shared over 2 rounds"],
  [{ effect: "stun" }, "Stun"],
  [{ effect: "provoke", turns: 2 }, "Provoke for 2 rounds"],
  [{ effect: "speed", direction: "up", strength: 20, turns: 2 }, "Speed up 20% for 2 rounds"],
  [{ effect: "invisible" }, "Invisible"],
  [{ effect: "cleanse" }, "Cleanse"],
  [{ effect: "mana", strength: 2 }, "Mana 2"],
  [{ effect: "empowerExpose", kind: "empower", strength: 20, turns: 2 }, "Empower 20% for 2 rounds"],
];

test.each(PHRASES)("%o reads as %s", (effect, phrase) => {
  expect(effectPhrase(effect)).toBe(phrase);
});

test("damage over time is called burn or poison when the skill says which", () => {
  expect(effectPhrase({ effect: "damageOverTime", kind: "burn", strength: 20, turns: 2 })).toBe("Burn, strength 20 shared over 2 rounds");
  expect(effectPhrase({ effect: "damageOverTime", kind: "poison", strength: 12, turns: 4 })).toBe("Poison, strength 12 shared over 4 rounds");
});

test("every effect on the menu has a phrase", () => {
  const menu = skillEffectSchema.options.map((option) => option.shape.effect.value);
  expect(menu).toHaveLength(14);
  expect(PHRASES.map(([effect]) => effect.effect).sort()).toEqual([...menu].sort());
});

test("the two-way effects say which way, and one turn is not written as turns", () => {
  expect(effectPhrase({ effect: "speed", direction: "down", strength: 10, turns: 1 })).toBe("Speed down 10% for 1 round");
  expect(effectPhrase({ effect: "empowerExpose", kind: "expose", strength: 15, turns: 2 })).toBe("Expose 15% for 2 rounds");
});

test("a skill with two effects reads as both", () => {
  expect(skillPhrase([{ effect: "cleanse" }, { effect: "heal", strength: 15 }])).toBe("Cleanse plus Heal 15");
  expect(skillPhrase([{ effect: "stun" }])).toBe("Stun");
});

test("a skill's own words come after what it does, with what EX adds when the server sent it", () => {
  expect(descriptionPhrase({ description: "It rains." })).toBe("It rains.");
  expect(descriptionPhrase({ description: "It rains.", exDescription: "It pours." })).toBe("It rains. EX: It pours.");
  expect(descriptionPhrase({})).toBe("");
  expect(withDescription("Heal 15.", { description: "It rains." })).toBe("Heal 15. It rains.");
  expect(withDescription("Heal 15.", {})).toBe("Heal 15.");
});
