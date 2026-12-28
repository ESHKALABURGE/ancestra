import { describe, expect, test } from "vitest";
import type { CreatureSkill } from "../../../contracts/src/index.ts";
import { manaProblems } from "./mana-limits";

const giving = (target: CreatureSkill["target"], strength: number, cost?: number) =>
  manaProblems({ target, cost, effects: [{ effect: "mana", strength }], exEffects: [{ effect: "mana", strength }] });

describe("the mana a skill costs and gives (battle.md 7.2)", () => {
  test("every skill says what it costs", () => {
    expect(giving("self", 1)).toEqual(["needs a cost, from 0 to 10 mana"]);
  });

  test("a skill never gives more after its cost than Rest does", () => {
    expect(giving("self", 2, 0)).toEqual([]);
    expect(giving("self", 3, 0)).toEqual(["gives 3 more mana than it costs, and 2 is the most"]);
    expect(giving("oneEnemy", 3, 1)).toEqual([]);
  });

  test("one friend gets at most 3", () => {
    expect(giving("oneAlly", 3, 2)).toEqual([]);
    expect(giving("oneAlly", 4, 4)).toEqual(["gives one friend 4 mana, and 3 is the most"]);
  });

  test("a gift to the team counts both teammates", () => {
    expect(giving("allAllies", 4, 6)).toEqual([]);
    expect(giving("allAllies", 4, 5)).toEqual(["gives 3 more mana than it costs, and 2 is the most"]);
  });

  test("the EX version is held to the same limit", () => {
    const effects: CreatureSkill["effects"] = [{ effect: "mana", strength: 2 }];
    expect(manaProblems({ target: "self", cost: 0, effects, exEffects: [{ effect: "mana", strength: 3 }] })).toHaveLength(1);
  });
});
