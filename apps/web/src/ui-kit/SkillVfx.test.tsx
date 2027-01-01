import { Children, isValidElement, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, test, vi } from "vitest";
import {
  BATTLE_EFFECT_TYPES,
  BattleVfxCanvas,
  ELEMENT_VFX_CONFIG,
  ROOT_CLASS_IDS,
  SkillVfx,
  VFX_CANVAS_HEIGHT,
  VFX_CANVAS_WIDTH,
  VFX_DURATION_MS,
  VFX_PLAYBACK_PACE,
  createVfxParticles,
  resolveAaaSkillVfx,
  resolveBattleEffectFromEvents,
  resolveBattleEffectFromKind,
  resolvePrimaryBattleEffect,
  type BattleEffectType,
  type BattleVfxCanvasProps,
  type SkillVfxProps,
} from "./index";
import { kitCss, vfxChoreographyCss } from "./styles";

const hookRuntime = vi.hoisted(() => ({
  active: false,
  cursor: 0,
  slots: [] as unknown[],
  pendingEffects: [] as Array<() => (() => void) | void>,
  cleanups: [] as Array<() => void>,
}));

vi.mock("react", async (importOriginal) => {
  const actual = await importOriginal<typeof import("react")>();
  return {
    ...actual,
    useRef<T>(initial: T) {
      if (!hookRuntime.active) return actual.useRef(initial);
      const idx = hookRuntime.cursor++;
      if (!(idx in hookRuntime.slots)) {
        hookRuntime.slots[idx] = { current: initial };
      }
      return hookRuntime.slots[idx] as { current: T };
    },
    useEffect(effect: () => (() => void) | void, _deps?: readonly unknown[]) {
      if (!hookRuntime.active) return actual.useEffect(effect, _deps);
      hookRuntime.pendingEffects.push(effect);
    },
  };
});

function mountSkillVfx(props: SkillVfxProps) {
  hookRuntime.active = true;
  hookRuntime.cursor = 0;
  hookRuntime.slots = [];
  hookRuntime.pendingEffects = [];
  hookRuntime.cleanups = [];

  try {
    const outer = SkillVfx(props) as ReactElement<{ children?: unknown }>;
    let canvasProps: BattleVfxCanvasProps | null = null;
    Children.forEach(outer.props.children as ReactElement, (child) => {
      if (isValidElement(child) && child.type === BattleVfxCanvas) {
        canvasProps = child.props as BattleVfxCanvasProps;
      }
    });

    if (canvasProps) {
      const canvasCursorStart = hookRuntime.cursor;
      BattleVfxCanvas(canvasProps);
      // Supply a minimal canvas stub to the first ref (canvasRef) so BattleVfxCanvas schedules its completion timer.
      const firstRef = hookRuntime.slots[canvasCursorStart] as { current: unknown } | undefined;
      if (firstRef && firstRef.current === null) {
        firstRef.current = { getContext: () => null };
      }
    }

    for (const effect of hookRuntime.pendingEffects.splice(0)) {
      const cleanup = effect();
      if (typeof cleanup === "function") hookRuntime.cleanups.push(cleanup);
    }
  } finally {
    hookRuntime.active = false;
  }

  return {
    unmount() {
      for (const cleanup of hookRuntime.cleanups.splice(0)) {
        cleanup();
      }
    },
  };
}

afterEach(() => {
  hookRuntime.active = false;
  hookRuntime.pendingEffects = [];
  hookRuntime.cleanups = [];
  vi.useRealTimers();
});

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
    expect(VFX_DURATION_MS).toBe(1000);
    expect(VFX_PLAYBACK_PACE).toBe(1.65);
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
  test("maps all 14 battle effects and sub-kinds cleanly, defaulting to strike when empty or unknown", () => {
    expect(BATTLE_EFFECT_TYPES).toHaveLength(14);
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
      resolveBattleEffectFromEvents(
        [
          { type: "damage", targetId: "e1", skillId: "s1" },
          { type: "damage", targetId: "e1", skillId: "s1" },
          { type: "damage", targetId: "e1", skillId: "s1" },
        ],
        "s1",
      ),
    ).toEqual({ effectType: "flurry" });

    expect(
      resolveBattleEffectFromEvents(
        [
          { type: "damage", targetId: "e1", skillId: "s2" },
          { type: "damage", targetId: "e2", skillId: "s2" },
        ],
        "s2",
      ),
    ).toEqual({ effectType: "sweep" });

    expect(resolveBattleEffectFromEvents([{ type: "heal", targetId: "a1", skillId: "s3" }], "s3")).toEqual({
      effectType: "heal",
    });

    expect(
      resolveBattleEffectFromEvents([{ type: "effectRemoved", reason: "cleansed", targetId: "a1", skillId: "s4" }], "s4"),
    ).toEqual({ effectType: "cleanse" });

    expect(
      resolveBattleEffectFromEvents([{ type: "effectApplied", effect: "poison", targetId: "e1", skillId: "s5" }], "s5"),
    ).toEqual({ effectType: "dot", effectKind: "poison" });

    expect(resolveBattleEffectFromEvents([], "s6")).toEqual({ effectType: "strike" });
  });
});

describe("SkillVfx AAA canvas component (#565)", () => {
  test("renders <canvas class=\"anc-vfx-canvas\"> cleanly for bespoke common skills, rare body-part slots, plain-attack, and class fallbacks", () => {
    const bespoke = html(
      <SkillVfx
        rootClassId="emberoth"
        active
        skillId="ember-lash"
        partSlot="tail"
        effectType="sweep"
        skillName="Ember Lash"
      />,
    );
    expect(bespoke).toContain('<canvas class="anc-vfx-canvas"');
    expect(bespoke).toContain('data-vfx-recipe="ember-lash"');
    expect(bespoke).toContain('data-vfx-archetype="whip-lash"');
    expect(bespoke).toContain('data-vfx-class="emberoth"');
    expect(bespoke).toContain('role="status"');
    expect(bespoke).toContain("Ember Lash");
    expect(bespoke).not.toContain("\u2014");

    // Rare slot resolves strictly via rootClassId + partSlot + rare (zero rare skillId needed).
    const rareCast = html(
      <SkillVfx
        rootClassId="noctharn"
        active
        direction="to-left"
        partSlot="arms"
        effectType="flurry"
        skillName="Rare Cast"
        rare
        ex
      />,
    );
    expect(rareCast).toContain('<canvas class="anc-vfx-canvas"');
    expect(rareCast).toContain('data-vfx-recipe="rare:noctharn:arms"');
    expect(rareCast).toContain("anc-vfx--to-left");
    expect(rareCast).toContain("anc-vfx--rare");
    expect(rareCast).toContain("anc-vfx--ex");
    expect(rareCast).toContain('data-vfx-rare="true"');
    expect(rareCast).toContain('data-vfx-ex="true"');
    expect(rareCast).toContain('<span class="anc-vfx__banner-ex">EX</span>');

    const plain = html(
      <SkillVfx rootClassId="gravorn" active skillId="plain-attack" effectType="strike" skillName="Plain attack" />,
    );
    expect(plain).toContain('<canvas class="anc-vfx-canvas"');
    expect(plain).toContain('data-vfx-recipe="plain-attack"');

    // Backward-compatible fallback for all 6 root classes and all 14 effect types without a skillId.
    for (const rootClassId of ROOT_CLASS_IDS) {
      const out = html(<SkillVfx rootClassId={rootClassId} active skillName="Test Skill" />);
      expect(out).toContain('<canvas class="anc-vfx-canvas"');
      expect(out).toContain(`data-vfx-class="${rootClassId}"`);
      expect(out).toContain('data-effect-type="strike"');
    }

    const effects: ReadonlyArray<{ effectType: BattleEffectType; effectKind?: string }> = [
      { effectType: "strike" },
      { effectType: "sweep" },
      { effectType: "flurry" },
      { effectType: "heal" },
      { effectType: "shield" },
      { effectType: "recovery" },
      { effectType: "dot", effectKind: "burn" },
      { effectType: "dot", effectKind: "poison" },
      { effectType: "stun" },
      { effectType: "provoke" },
      { effectType: "speed", effectKind: "speedUp" },
      { effectType: "speed", effectKind: "speedDown" },
      { effectType: "invisible" },
      { effectType: "cleanse" },
      { effectType: "empowerExpose", effectKind: "empower" },
      { effectType: "empowerExpose", effectKind: "expose" },
    ];
    for (const entry of effects) {
      const out = html(
        <SkillVfx rootClassId="thalune" active effectType={entry.effectType} effectKind={entry.effectKind} />,
      );
      expect(out).toContain('<canvas class="anc-vfx-canvas"');
      expect(out).toContain(`data-effect-type="${entry.effectType}"`);
    }
  });

  test("renders celestial mythic ultra styling and ultra:<part> recipe when ultra is true", () => {
    const ultraCast = html(
      <SkillVfx
        rootClassId="emberoth"
        active
        partSlot="crown"
        effectType="sweep"
        skillName="Mythic Cast"
        ultra
        ex
      />,
    );
    expect(ultraCast).toContain('<canvas class="anc-vfx-canvas"');
    expect(ultraCast).toContain('data-vfx-recipe="ultra:crown"');
    expect(ultraCast).toContain('data-vfx-archetype="halo-bloom"');
    expect(ultraCast).toContain('data-vfx-class="ultra"');
    expect(ultraCast).toContain('data-vfx-ultra="true"');
    expect(ultraCast).toContain('data-vfx-rare="true"');
    expect(ultraCast).toContain("anc-vfx--ultra");
    expect(ultraCast).toContain("anc-vfx--rare");
    expect(ultraCast).toContain("Mythic Cast");
    expect(ultraCast).toContain('<span class="anc-vfx__banner-ex">EX</span>');
    expect(kitCss).toContain(".anc-vfx--ultra .anc-vfx__banner");

    for (const [part, expectedArchetype] of [
      ["crown", "halo-bloom"],
      ["arms", "twin-cross-slash"],
      ["mantle", "wing-unfurl"],
      ["tail", "cyclone-vortex"],
    ] as const) {
      const rendered = html(<SkillVfx rootClassId="gravorn" active partSlot={part} ultra />);
      expect(rendered).toContain(`data-vfx-recipe="ultra:${part}"`);
      expect(rendered).toContain(`data-vfx-archetype="${expectedArchetype}"`);
    }
  });

  test("hides canvas and skill banner when inactive", () => {
    const out = html(<SkillVfx rootClassId="emberoth" active={false} skillId="ember-lash" skillName="Ember Lash" />);
    expect(out).toContain('data-vfx-active="false"');
    expect(out).not.toContain("<canvas");
    expect(out).not.toContain("Ember Lash");
  });

  test("kitCss includes full-arena VFX overlay, the shaking stage, floating popups, and reduced-motion guards", () => {
    expect(kitCss).toContain(vfxChoreographyCss.trim());
    expect(kitCss).toContain(".anc-vfx-canvas");
    expect(kitCss).toContain(".anc-b-arena__vfx");
    expect(kitCss).toContain(".anc-pm-arena__vfx");
    expect(kitCss).toContain(".anc-b-arena--shake-heavy");
    expect(kitCss).toContain(".anc-pm-arena--shake-heavy");
    expect(kitCss).toContain(".anc-float-pop--damage");
    expect(kitCss).toContain(".anc-float-pop--heal");
    expect(kitCss).toContain(".anc-float-pop--shield");
    expect(kitCss).toContain(".anc-float-pop--status");
    expect(kitCss).toMatch(/prefers-reduced-motion: reduce[\s\S]*\.anc-float-pop/);
    expect(vfxChoreographyCss).not.toContain("\u2014");
  });

  test("onComplete fires after paced recipe duration (durationMs * VFX_PLAYBACK_PACE), cancels on unmount, and completes at 260ms under reduced motion", () => {
    vi.useFakeTimers();
    const prevWindow = (globalThis as { window?: unknown }).window;
    const setFakeWindow = (reducedMotion: boolean) => {
      (globalThis as { window?: unknown }).window = {
        setTimeout: globalThis.setTimeout.bind(globalThis),
        clearTimeout: globalThis.clearTimeout.bind(globalThis),
        matchMedia: () => ({ matches: reducedMotion }),
      };
    };

    try {
      setFakeWindow(false);
      const recipe = resolveAaaSkillVfx({ skillId: "ember-lash" });
      const expectedMs = Math.round(recipe.durationMs * VFX_PLAYBACK_PACE);

      const onComplete = vi.fn();
      const mounted = mountSkillVfx({
        rootClassId: "emberoth",
        active: true,
        skillId: "ember-lash",
        effectType: "sweep",
        skillName: "Ember Lash",
        onComplete,
      });

      vi.advanceTimersByTime(expectedMs - 1);
      expect(onComplete).not.toHaveBeenCalled();

      vi.advanceTimersByTime(1);
      expect(onComplete).toHaveBeenCalledTimes(1);
      mounted.unmount();

      // Unmounting before completion cancels the pending timer cleanly.
      const cancelled = vi.fn();
      const shortLived = mountSkillVfx({
        rootClassId: "thalune",
        active: true,
        skillId: "tide-crushers",
        effectType: "sweep",
        onComplete: cancelled,
      });
      vi.advanceTimersByTime(500);
      shortLived.unmount();
      vi.advanceTimersByTime(5000);
      expect(cancelled).not.toHaveBeenCalled();

      // Reduced motion still completes rapidly at 260ms.
      setFakeWindow(true);
      const onReduced = vi.fn();
      const reducedMount = mountSkillVfx({
        rootClassId: "zephyrn",
        active: true,
        skillId: "gale-scythes",
        effectType: "sweep",
        onComplete: onReduced,
      });
      vi.advanceTimersByTime(259);
      expect(onReduced).not.toHaveBeenCalled();
      vi.advanceTimersByTime(1);
      expect(onReduced).toHaveBeenCalledTimes(1);
      reducedMount.unmount();
    } finally {
      if (prevWindow === undefined) {
        delete (globalThis as { window?: unknown }).window;
      } else {
        (globalThis as { window?: unknown }).window = prevWindow;
      }
    }
  });
});
