import fs from "node:fs";
import path from "node:path";
import { describe, expect, test } from "vitest";
import { CREATURE_PART_SLOTS, ROOT_CLASS_IDS, type CreaturePartSlot, type RootClassId } from "../creatureRegistry";
import { BATTLE_EFFECT_TYPES } from "../SkillVfx";
import { AAA_COMMON_VFX, AAA_RARE_VFX, PLAIN_ATTACK_VFX, resolveAaaSkillVfx } from "./aaaVfxCatalog";
import { VFX_DURATION_RANGE, VFX_PARTICLE_RANGE, VFX_SPRITE_IDS } from "./aaaVfxTypes";

interface ClassSkillJson {
  id: string;
  name: string;
  part: CreaturePartSlot;
  rare?: boolean;
}

interface ClassFileJson {
  id: RootClassId;
  skills: ClassSkillJson[];
}

const REPO_ROOT = path.resolve(import.meta.dirname, "../../../../..");
const CLASSES_DIR = path.join(REPO_ROOT, "content/classes");
const VFX_CODE_DIR = path.join(REPO_ROOT, "apps/web/src/ui-kit/vfx");
const VFX_ASSETS_DIR = path.join(REPO_ROOT, "apps/web/public/assets/vfx");

function loadAllClassFiles(): ClassFileJson[] {
  return ROOT_CLASS_IDS.map((classId) => {
    const raw = fs.readFileSync(path.join(CLASSES_DIR, `${classId}.json`), "utf8");
    return JSON.parse(raw) as ClassFileJson;
  });
}

describe("AAA 150-skill battle VFX catalog (#565)", () => {
  test("covers all 120 common skills from content/classes/*.json with valid recipes and matching body parts", () => {
    const classFiles = loadAllClassFiles();
    const commonSkills: Array<{ classId: RootClassId; skill: ClassSkillJson }> = [];
    for (const cls of classFiles) {
      for (const skill of cls.skills) {
        if (!skill.rare) {
          commonSkills.push({ classId: cls.id, skill });
        }
      }
    }

    expect(commonSkills).toHaveLength(120);
    expect(Object.keys(AAA_COMMON_VFX)).toHaveLength(120);

    for (const { classId, skill } of commonSkills) {
      const entry = AAA_COMMON_VFX[skill.id];
      expect(entry, `Missing AAA_COMMON_VFX entry for ${classId}/${skill.id}`).toBeDefined();
      expect(entry.id).toBe(skill.id);
      expect(entry.originPart).toBe(skill.part);
      expect(entry.durationMs).toBeGreaterThanOrEqual(VFX_DURATION_RANGE.min);
      expect(entry.durationMs).toBeLessThanOrEqual(VFX_DURATION_RANGE.max);
      expect(entry.particleCount).toBeGreaterThanOrEqual(VFX_PARTICLE_RANGE.min);
      expect(entry.particleCount).toBeLessThanOrEqual(VFX_PARTICLE_RANGE.max);

      const resolved = resolveAaaSkillVfx({ skillId: skill.id });
      expect(resolved.id).toBe(skill.id);
    }
  });

  test("covers all 30 rare slots (rare:<class>:<part>) and resolves without any rare skillId", () => {
    const classFiles = loadAllClassFiles();
    const rareCount = classFiles.reduce((sum, cls) => sum + cls.skills.filter((s) => s.rare).length, 0);
    expect(rareCount).toBe(30);
    expect(Object.keys(AAA_RARE_VFX)).toHaveLength(30);

    for (const classId of ROOT_CLASS_IDS) {
      for (const part of CREATURE_PART_SLOTS) {
        const expectedKey = `rare:${classId}:${part}`;
        const entry = AAA_RARE_VFX[expectedKey];
        expect(entry, `Missing AAA_RARE_VFX entry for ${expectedKey}`).toBeDefined();
        expect(entry.rare).toBe(true);
        expect(entry.originPart).toBe(part);
        expect(entry.scale).toBeGreaterThanOrEqual(1.3);

        // Sealed Season 1 world: no skillId provided, only rootClassId + partSlot + rare flag.
        const resolved = resolveAaaSkillVfx({
          rootClassId: classId,
          partSlot: part,
          rare: true,
        });
        expect(resolved.id).toBe(expectedKey);
        expect(resolved.rare).toBe(true);
      }
    }
  });

  test("contains ZERO rare skill IDs or rare skill names anywhere inside apps/web/src/ui-kit/vfx/", () => {
    const classFiles = loadAllClassFiles();
    const rareSkills = classFiles.flatMap((cls) => cls.skills.filter((s) => s.rare));
    expect(rareSkills).toHaveLength(30);

    const vfxFiles = fs
      .readdirSync(VFX_CODE_DIR)
      .filter((name) => (name.endsWith(".ts") || name.endsWith(".tsx")) && !name.endsWith(".test.ts") && !name.endsWith(".test.tsx"));

    expect(vfxFiles.length).toBeGreaterThanOrEqual(3);

    for (const fileName of vfxFiles) {
      const content = fs.readFileSync(path.join(VFX_CODE_DIR, fileName), "utf8").toLowerCase();
      for (const rareSkill of rareSkills) {
        expect(content, `${fileName} must not contain rare skill id "${rareSkill.id}"`).not.toContain(
          rareSkill.id.toLowerCase(),
        );
        expect(content, `${fileName} must not contain rare skill name "${rareSkill.name}"`).not.toContain(
          rareSkill.name.toLowerCase(),
        );
      }
    }
  });

  test("all 24 referenced painted FX PNGs exist on disk under apps/web/public/assets/vfx/ and stay under 5 MB", () => {
    expect(VFX_SPRITE_IDS).toHaveLength(24);
    const pngSignature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

    const referencedIds = new Set<string>(VFX_SPRITE_IDS);
    for (const recipe of [PLAIN_ATTACK_VFX, ...Object.values(AAA_COMMON_VFX), ...Object.values(AAA_RARE_VFX)]) {
      referencedIds.add(recipe.spritePrimary);
      if (recipe.spriteSecondary) referencedIds.add(recipe.spriteSecondary);
    }

    expect(referencedIds.size).toBe(24);

    for (const spriteId of referencedIds) {
      const filePath = path.join(VFX_ASSETS_DIR, `${spriteId}.png`);
      expect(fs.existsSync(filePath), `Missing VFX sprite asset: ${filePath}`).toBe(true);
      const stat = fs.statSync(filePath);
      expect(stat.size, `${spriteId}.png must be non-empty`).toBeGreaterThan(1024);
      expect(stat.size, `${spriteId}.png must be under 5 MB`).toBeLessThan(5 * 1024 * 1024);
      const header = fs.readFileSync(filePath).subarray(0, 8);
      expect(header.equals(pngSignature), `${spriteId}.png must have valid PNG magic bytes`).toBe(true);
    }
  });

  test("contains ZERO em dashes anywhere under apps/web/src/ui-kit/vfx/", () => {
    const allFiles = fs.readdirSync(VFX_CODE_DIR).filter((name) => name.endsWith(".ts") || name.endsWith(".tsx"));
    expect(allFiles.length).toBeGreaterThanOrEqual(4);

    for (const fileName of allFiles) {
      const content = fs.readFileSync(path.join(VFX_CODE_DIR, fileName), "utf8");
      expect(content, `${fileName} must not contain em dashes`).not.toContain("\u2014");
    }
  });

  test("resolves plain-attack and every generic fallback battle effect cleanly", () => {
    expect(resolveAaaSkillVfx({ skillId: "plain-attack" }).id).toBe("plain-attack");
    for (const effectType of BATTLE_EFFECT_TYPES) {
      const fallback = resolveAaaSkillVfx({ effectType });
      expect(fallback.spritePrimary).toBeTruthy();
      expect(VFX_SPRITE_IDS).toContain(fallback.spritePrimary);
    }
  });
});
