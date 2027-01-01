import { expect, test } from "vitest";
import { conditionIn } from "./skillFacts";

test("a skill's own words are shown only when they hold a condition", () => {
  expect(conditionIn("Hits an enemy, twice as hard if it is burning.")).toContain("if it is burning");
  expect(conditionIn("Hits harder from hiding.")).toBeDefined();
  expect(conditionIn("Sets all enemies on fire.")).toBeUndefined();
  expect(conditionIn(undefined)).toBeUndefined();
});
