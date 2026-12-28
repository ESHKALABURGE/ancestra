import type { ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";
import {
  BATTLE_EFFECT_TYPES,
  ELEMENT_VFX_CONFIG,
  ROOT_CLASS_IDS,
  SkillVfx,
  VFX_CANVAS_HEIGHT,
  VFX_CANVAS_WIDTH,
  VFX_DURATION_MS,
  createVfxParticles,
  resolveBattleEffectFromEvents,
  resolveBattleEffectFromKind,
  resolvePrimaryBattleEffect,
  type BattleEffectType,
} from "./index";
import { kitCss } from "./styles";

const html = (el: ReactElement) => renderToStaticMarkup(el);

describe("SkillVfx config & backward-compatible particle engine", () => {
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
    expect(VFX_CANVAS_WIDTH).toBe(160);
    expect(VFX_CANVAS_HEIGHT).toBe(96);
    expect(VFX_DURATION_MS).toBe(520);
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

describe("resolvePrimaryBattleEffect & event inference helpers", () => {
  test("maps all 13 battle effects and sub-kinds cleanly, defaulting to strike when empty or unknown", () => {
    expect(BATTLE_EFFECT_TYPES).toHaveLength(13);
    expect(resolvePrimaryBattleEffect(undefined)).toEqual({ effectType: "strike" });
    expect(resolvePrimaryBattleEffect(null)).toEqual({ effectType: "strike" });
    expect(resolvePrimaryBattleEffect([])).toEqual({ effectType: "strike" });
    expect(resolvePrimaryBattleEffect([{ effect: "unknownFutureEffect" }])).toEqual({ effectType: "strike" });

    expect(resolvePrimaryBattleEffect([{ effect: "strike" }])).toEqual({ effectType: "strike" });
    expect(resolvePrimaryBattleEffect([{ effect: "sweep" }])).toEqual({ effectType: "sweep" });
    expect(resolvePrimaryBattleEffect([{ effect: "flurry" }])).toEqual({ effectType: "flurry" });
    expect(resolvePrimaryBattleEffect([{ effect: "heal" }])).toEqual({ effectType: "heal" });
    expect(resolvePrimaryBattleEffect([{ effect: "shield" }])).toEqual({ effectType: "shield" });
    expect(resolvePrimaryBattleEffect([{ effect: "recovery" }])).toEqual({ effectType: "recovery" });
    expect(resolvePrimaryBattleEffect([{ effect: "damageOverTime" }])).toEqual({ effectType: "dot", effectKind: "dot" });
    expect(resolvePrimaryBattleEffect([{ effect: "damageOverTime", kind: "burn" }])).toEqual({ effectType: "dot", effectKind: "burn" });
    expect(resolvePrimaryBattleEffect([{ effect: "damageOverTime", kind: "poison" }])).toEqual({ effectType: "dot", effectKind: "poison" });
    expect(resolvePrimaryBattleEffect([{ effect: "stun" }])).toEqual({ effectType: "stun" });
    expect(resolvePrimaryBattleEffect([{ effect: "provoke" }])).toEqual({ effectType: "provoke" });
    expect(resolvePrimaryBattleEffect([{ effect: "speed", direction: "up" }])).toEqual({ effectType: "speed", effectKind: "speedUp" });
    expect(resolvePrimaryBattleEffect([{ effect: "speed", direction: "down" }])).toEqual({ effectType: "speed", effectKind: "speedDown" });
    expect(resolvePrimaryBattleEffect([{ effect: "invisible" }])).toEqual({ effectType: "invisible" });
    expect(resolvePrimaryBattleEffect([{ effect: "cleanse" }])).toEqual({ effectType: "cleanse" });
    expect(resolvePrimaryBattleEffect([{ effect: "empowerExpose", kind: "empower" }])).toEqual({
      effectType: "empowerExpose",
      effectKind: "empower",
    });
    expect(resolvePrimaryBattleEffect([{ effect: "empowerExpose", kind: "expose" }])).toEqual({
      effectType: "empowerExpose",
      effectKind: "expose",
    });
    // Multi-effect skill returns its primary effect in server order.
    expect(resolvePrimaryBattleEffect([{ effect: "cleanse" }, { effect: "heal" }])).toEqual({ effectType: "cleanse" });
  });

  test("resolveBattleEffectFromKind and resolveBattleEffectFromEvents cover hidden-skill battle beats", () => {
    expect(resolveBattleEffectFromKind("burn")).toEqual({ effectType: "dot", effectKind: "burn" });
    expect(resolveBattleEffectFromKind("poison")).toEqual({ effectType: "dot", effectKind: "poison" });
    expect(resolveBattleEffectFromKind("speedUp")).toEqual({ effectType: "speed", effectKind: "speedUp" });
    expect(resolveBattleEffectFromKind("speedDown")).toEqual({ effectType: "speed", effectKind: "speedDown" });
    expect(resolveBattleEffectFromKind("empower")).toEqual({ effectType: "empowerExpose", effectKind: "empower" });
    expect(resolveBattleEffectFromKind("expose")).toEqual({ effectType: "empowerExpose", effectKind: "expose" });
    expect(resolveBattleEffectFromKind(null)).toEqual({ effectType: "strike" });

    expect(
      resolveBattleEffectFromEvents([
        { type: "damage", targetId: "e1", skillId: "s1" },
        { type: "damage", targetId: "e1", skillId: "s1" },
        { type: "damage", targetId: "e1", skillId: "s1" },
      ], "s1"),
    ).toEqual({ effectType: "flurry" });

    expect(
      resolveBattleEffectFromEvents([
        { type: "damage", targetId: "e1", skillId: "s2" },
        { type: "damage", targetId: "e2", skillId: "s2" },
      ], "s2"),
    ).toEqual({ effectType: "sweep" });

    expect(
      resolveBattleEffectFromEvents([{ type: "heal", targetId: "a1", skillId: "s3" }], "s3"),
    ).toEqual({ effectType: "heal" });

    expect(
      resolveBattleEffectFromEvents([{ type: "effectRemoved", reason: "cleansed", targetId: "a1", skillId: "s4" }], "s4"),
    ).toEqual({ effectType: "cleanse" });

    expect(
      resolveBattleEffectFromEvents([{ type: "effectApplied", effect: "poison", targetId: "e1", skillId: "s5" }], "s5"),
    ).toEqual({ effectType: "dot", effectKind: "poison" });

    expect(resolveBattleEffectFromEvents([], "s6")).toEqual({ effectType: "strike" });
  });
});

describe("SkillVfx component", () => {
  test("stays backward-compatible when effectType is omitted, defaulting to smooth strike SVG for all 6 classes", () => {
    for (const rootClassId of ROOT_CLASS_IDS) {
      const out = html(<SkillVfx rootClassId={rootClassId} active skillName="Test Skill" />);
      expect(out).toContain(`data-vfx-class="${rootClassId}"`);
      expect(out).toContain(`data-vfx-motif="${ELEMENT_VFX_CONFIG[rootClassId].motif}"`);
      expect(out).toContain(`anc-vfx--${rootClassId}`);
      expect(out).toContain('data-effect-type="strike"');
      expect(out).toContain('data-effect-shape="strike"');
      expect(out).toContain("<svg");
      expect(out).toContain('shape-rendering="geometricPrecision"');
      expect(out).toContain('stroke="#1E172E"');
      expect(out).not.toContain("<canvas");
      expect(out).toContain('role="status"');
      expect(out).toContain("Test Skill");
      expect(out).not.toContain("\u2014");
    }
  });

  test("renders distinct clean cartoon cel-shaded SVG impact geometry for all 13 effect types and sub-kinds", () => {
    const cases: ReadonlyArray<{ effectType: BattleEffectType; effectKind?: string; expectedShape: string }> = [
      { effectType: "strike", expectedShape: "strike" },
      { effectType: "sweep", expectedShape: "sweep" },
      { effectType: "flurry", expectedShape: "flurry" },
      { effectType: "heal", expectedShape: "heal" },
      { effectType: "shield", expectedShape: "shield" },
      { effectType: "recovery", expectedShape: "recovery" },
      { effectType: "dot", effectKind: "burn", expectedShape: "burn" },
      { effectType: "dot", effectKind: "poison", expectedShape: "poison" },
      { effectType: "dot", expectedShape: "dot" },
      { effectType: "stun", expectedShape: "stun" },
      { effectType: "provoke", expectedShape: "provoke" },
      { effectType: "speed", effectKind: "speedUp", expectedShape: "speedUp" },
      { effectType: "speed", effectKind: "speedDown", expectedShape: "speedDown" },
      { effectType: "invisible", expectedShape: "invisible" },
      { effectType: "cleanse", expectedShape: "cleanse" },
      { effectType: "empowerExpose", effectKind: "empower", expectedShape: "empower" },
      { effectType: "empowerExpose", effectKind: "expose", expectedShape: "expose" },
    ];

    const seenSvgs = new Set<string>();
    for (const c of cases) {
      const out = html(
        <SkillVfx
          rootClassId="emberoth"
          active
          effectType={c.effectType}
          effectKind={c.effectKind}
          skillName="Effect Test"
        />,
      );
      expect(out).toContain(`data-effect-type="${c.effectType}"`);
      expect(out).toContain(`data-effect-shape="${c.expectedShape}"`);
      expect(out).toContain('stroke="#1E172E"');
      expect(out).not.toContain("<canvas");

      const svgMatch = out.match(/<svg[\s\S]*<\/svg>/);
      expect(svgMatch, `missing svg for ${c.effectType}/${c.effectKind ?? ""}`).not.toBeNull();
      seenSvgs.add(svgMatch![0]);
    }
    // Every single one of the 17 effect + sub-kind variants renders distinct SVG impact artwork.
    expect(seenSvgs.size).toBe(cases.length);
  });

  test("renders EX and rare modifiers with directional mirroring cleanly", () => {
    const out = html(
      <SkillVfx
        rootClassId="noctharn"
        active
        direction="to-left"
        effectType="sweep"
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
    expect(out).toContain('data-vfx-rare-ring="true"');
    expect(out).toContain('data-vfx-ex-sparkles="true"');
    expect(out).toContain('transform="translate(240 0) scale(-1 1)"');
    expect(out).toContain('<span class="anc-vfx__banner-ex">EX</span>');
  });

  test("hides burst, SVG, and skill banner when inactive", () => {
    const out = html(<SkillVfx rootClassId="emberoth" active={false} effectType="heal" skillName="Sunfire Halo" />);
    expect(out).toContain('data-vfx-active="false"');
    expect(out).toContain('data-effect-type="heal"');
    expect(out).not.toContain("anc-vfx__burst");
    expect(out).not.toContain("<svg");
    expect(out).not.toContain("Sunfire Halo");
  });

  test("kitCss uses smooth anti-aliased rendering for .anc-vfx with no pixelated canvas rule", () => {
    expect(kitCss).toContain(".anc-vfx__svg");
    expect(kitCss).toMatch(/\.anc-vfx\s*\{[^}]*image-rendering:\s*auto/);
    expect(kitCss).not.toContain(".anc-vfx__canvas");
  });
});
