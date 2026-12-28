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

describe("classLore canonical class stories and server-only skill origins (#488, #501)", () => {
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

  test("imports only named class themes (never whole class JSON files or skill origin lookup tables) so secrets stay off the client (D-75)", () => {
    const source = readFileSync(new URL("./classLore.ts", import.meta.url), "utf8");
    const classImports = source.match(/^import .*content\/classes\/.*\.json";$/gm) ?? [];
    expect(classImports).toHaveLength(6);
    for (const line of classImports) {
      expect(line).toMatch(/^import \{ theme as [a-z]+ \} from "\.\.\/\.\.\/\.\.\/\.\.\/content\/classes\/[a-z]+\.json";$/);
    }
    expect(source).not.toContain("SKILL_ORIGIN_STANDIN_BY_ID");
    expect(source).not.toContain(".skills");
  });

  test("resolveSkillOriginStory strictly reads server-sent originStory and returns undefined whenever omitted or hidden (D-75)", () => {
    const serverOrigin = "Custom server origin story.";
    expect(readServerOriginStory({ originStory: `  ${serverOrigin}  ` })).toBe(serverOrigin);
    expect(readServerOriginStory({ originStory: "   " })).toBeUndefined();
    expect(readServerOriginStory({ originStory: 123 })).toBeUndefined();
    expect(readServerOriginStory(null)).toBeUndefined();
    expect(readServerOriginStory(undefined)).toBeUndefined();

    // Server-provided originStory on a discovered skill renders verbatim (trimmed)
    expect(resolveSkillOriginStory({ name: "Spark Tuft", originStory: `  ${serverOrigin}  ` })).toBe(serverOrigin);

    // Omitted server originStory returns undefined even for real canonical skills (zero client-side fallback)
    expect(resolveSkillOriginStory({ id: "spark-tuft", name: "Spark Tuft" })).toBeUndefined();
    expect(resolveSkillOriginStory({ id: "sunfire-halo", name: "Sunfire Halo" })).toBeUndefined();

    // Missing/null and hidden "?" skills never leak an origin
    expect(resolveSkillOriginStory(null)).toBeUndefined();
    expect(resolveSkillOriginStory(undefined)).toBeUndefined();
    expect(resolveSkillOriginStory({ hidden: true, key: "crown", part: "crown" })).toBeUndefined();
    expect(resolveSkillOriginStory({ hidden: true, key: "crown", part: "crown", originStory: serverOrigin })).toBeUndefined();
    expect(resolveSkillOriginStory({ discovered: false, name: "Spark Tuft", originStory: serverOrigin })).toBeUndefined();
  });
});
