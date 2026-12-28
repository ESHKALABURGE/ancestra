import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import briarothClass from "../../../../content/classes/briaroth.json";
import emberothClass from "../../../../content/classes/emberoth.json";
import gravornClass from "../../../../content/classes/gravorn.json";
import noctharnClass from "../../../../content/classes/noctharn.json";
import thaluneClass from "../../../../content/classes/thalune.json";
import zephyrnClass from "../../../../content/classes/zephyrn.json";
import {
  CLASS_STORIES,
  lookupClassStory,
  readServerOriginStory,
  resolveSkillOriginStory,
  SKILL_ORIGIN_STANDIN_BY_ID,
  WANDERYN_CLASS_STORY,
} from "./classLore";

const CLASS_FILES = [
  emberothClass,
  gravornClass,
  thaluneClass,
  zephyrnClass,
  noctharnClass,
  briarothClass,
] as const;

describe("classLore canonical class stories and skill origins (#488, #501)", () => {
  test("loads all 6 class stories verbatim from content/classes/*.json and matches Wanderyn in docs/design/creatures.md 1.6", () => {
    for (const classFile of CLASS_FILES) {
      expect(CLASS_STORIES[classFile.id as keyof typeof CLASS_STORIES]).toBe(classFile.theme);
      expect(lookupClassStory(classFile.id)).toBe(classFile.theme);
      expect(lookupClassStory(classFile.id.toUpperCase())).toBe(classFile.theme);
      expect(classFile.theme).not.toContain("\u2014");
    }

    const creaturesDoc = readFileSync(new URL("../../../../docs/design/creatures.md", import.meta.url), "utf8");
    expect(creaturesDoc).toContain(`"${WANDERYN_CLASS_STORY}"`);
    expect(CLASS_STORIES.wanderyn).toBe(WANDERYN_CLASS_STORY);
    expect(lookupClassStory("wanderyn")).toBe(WANDERYN_CLASS_STORY);
    expect(WANDERYN_CLASS_STORY).not.toContain("\u2014");
    expect(lookupClassStory("unknown-class")).toBeNull();
  });

  test("indexes all 150 skill origin stories from content/classes/*.json with <= 157 chars and zero em dashes", () => {
    const entries = Object.entries(SKILL_ORIGIN_STANDIN_BY_ID);
    expect(entries).toHaveLength(150);
    for (const [skillId, origin] of entries) {
      expect(origin.length, skillId).toBeGreaterThan(0);
      expect(origin.length, skillId).toBeLessThanOrEqual(157);
      expect(origin, skillId).not.toContain("\u2014");
    }
  });

  test("resolveSkillOriginStory prefers server-provided originStory, falls back to #500 stand-in, and returns undefined for null or unknown skills", () => {
    const serverOrigin = "Custom server origin story.";
    expect(readServerOriginStory({ originStory: `  ${serverOrigin}  ` })).toBe(serverOrigin);
    expect(readServerOriginStory({ originStory: "   " })).toBeUndefined();
    expect(readServerOriginStory(null)).toBeUndefined();

    // Server always wins over local #500 stand-in
    expect(resolveSkillOriginStory({ name: "Spark Tuft", originStory: serverOrigin }, "spark-tuft")).toBe(serverOrigin);
    // Falls back to #500 stand-in when server has not sent originStory yet
    expect(resolveSkillOriginStory({ name: "Spark Tuft" }, "spark-tuft")).toBe(SKILL_ORIGIN_STANDIN_BY_ID["spark-tuft"]);
    // Missing/null skill never leaks an origin
    expect(resolveSkillOriginStory(null, "spark-tuft")).toBeUndefined();
    expect(resolveSkillOriginStory(undefined, "spark-tuft")).toBeUndefined();
    // Unknown/made-up skills without server origin stay undefined
    expect(resolveSkillOriginStory({ name: "Made-Up Move" }, "made-up-move")).toBeUndefined();
  });
});
