import type { ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";
import {
  ELEMENT_VFX_CONFIG,
  ROOT_CLASS_IDS,
  SkillVfx,
  VFX_CANVAS_HEIGHT,
  VFX_CANVAS_WIDTH,
  createVfxParticles,
} from "./index";

const html = (el: ReactElement) => renderToStaticMarkup(el);

describe("SkillVfx config & particle engine", () => {
  test("every one of the 6 root classes has a unique elemental motif and hex palette", () => {
    const motifs = new Set<string>();
    for (const id of ROOT_CLASS_IDS) {
      const cfg = ELEMENT_VFX_CONFIG[id];
      expect(cfg.id).toBe(id);
      motifs.add(cfg.motif);
      for (const hex of [cfg.primary, cfg.secondary, cfg.highlight, cfg.deep, cfg.spark]) {
        expect(hex, `${id} palette`).toMatch(/^#[0-9A-F]{6}$/i);
      }
    }
    expect(motifs.size).toBe(6);
  });

  test("createVfxParticles respects direction, boosts density for rare, and adds star particles for EX", () => {
    const normalRight = createVfxParticles("noctharn", "to-right");
    const normalLeft = createVfxParticles("noctharn", "to-left");
    const rare = createVfxParticles("noctharn", "to-right", { rare: true });
    const ex = createVfxParticles("noctharn", "to-right", { ex: true });

    expect(normalRight.every((p) => p.vx > 0)).toBe(true);
    expect(normalLeft.every((p) => p.vx < 0)).toBe(true);
    expect(rare.length).toBeGreaterThan(normalRight.length);
    expect(normalRight.filter((p) => p.kind === "star")).toHaveLength(0);
    expect(ex.filter((p) => p.kind === "star").length).toBeGreaterThan(0);
  });
});

describe("SkillVfx component", () => {
  test("ties visual motif strictly to the skill's rootClassId for all 6 classes", () => {
    for (const rootClassId of ROOT_CLASS_IDS) {
      const out = html(<SkillVfx rootClassId={rootClassId} active skillName="Test Skill" />);
      expect(out).toContain(`data-vfx-class="${rootClassId}"`);
      expect(out).toContain(`data-vfx-motif="${ELEMENT_VFX_CONFIG[rootClassId].motif}"`);
      expect(out).toContain(`anc-vfx--${rootClassId}`);
      expect(out).toContain(`width="${VFX_CANVAS_WIDTH}" height="${VFX_CANVAS_HEIGHT}"`);
      expect(out).toContain('role="status"');
      expect(out).toContain("Test Skill");
    }
  });

  test("renders EX and rare modifiers with directional state", () => {
    const out = html(
      <SkillVfx
        rootClassId="noctharn"
        active
        direction="to-left"
        skillName="Venom Crescent"
        rare
        ex
      />,
    );
    expect(out).toContain("anc-vfx--to-left");
    expect(out).toContain("anc-vfx--rare");
    expect(out).toContain("anc-vfx--ex");
    expect(out).toContain('data-vfx-rare="true"');
    expect(out).toContain('data-vfx-ex="true"');
    expect(out).toContain('<span class="anc-vfx__banner-ex">EX</span>');
  });

  test("hides burst and skill banner when inactive", () => {
    const out = html(<SkillVfx rootClassId="emberoth" active={false} skillName="Sunfire Halo" />);
    expect(out).toContain('data-vfx-active="false"');
    expect(out).not.toContain("anc-vfx__burst");
    expect(out).not.toContain("Sunfire Halo");
  });
});
