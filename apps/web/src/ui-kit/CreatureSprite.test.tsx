import type { ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";
import {
  CREATURE_ART_CANVAS_SIZE,
  CREATURE_CLASS_IDS,
  CREATURE_NATIVE_SIZE,
  CREATURE_PART_CANVAS_SIZE,
  CREATURE_SOCKETS,
  CREATURE_Z_ORDER,
  CreatureAvatar,
  CreatureLayers,
  CreatureSprite,
  buildCreatureLayers,
  getClassSockets,
  resolveCreatureArmLeftPath,
  resolveCreatureArmRightPath,
  resolveCreatureBodyPath,
  resolveCreatureFallbackLayers,
  resolveCreaturePartPath,
  type CreatureSpritePart,
} from "./index";

const html = (el: ReactElement) => renderToStaticMarkup(el);

const SAMPLE_PARTS: readonly CreatureSpritePart[] = [
  { skillId: "sunfire-halo", classId: "emberoth", part: "crown", ex: true },
  { skillId: "tide-gaze", classId: "thalune", part: "eyes" },
  { skillId: "granite-fists", classId: "gravorn", part: "arms" },
  { skillId: "shadow-cloak", classId: "noctharn", part: "mantle", hasBackLayer: true },
  { skillId: "vine-whip", classId: "briaroth", part: "tail" },
];

describe("creatureRegistry & cel-shaded sockets (#523)", () => {
  test("canonical z-order mounts mantle behind body (14 < 20) and split arms strictly above body and mantleFront", () => {
    expect(CREATURE_Z_ORDER).toEqual({
      shadow: 0,
      tail: 10,
      mantleBack: 14,
      body: 20,
      mantleFront: 30,
      arms: 31,
      armLeft: 31,
      armRight: 32,
      eyes: 40,
      crown: 41,
      ex: 50,
    });
    expect(CREATURE_Z_ORDER.mantleBack).toBeLessThan(CREATURE_Z_ORDER.body);
    expect(CREATURE_Z_ORDER.armLeft).toBeGreaterThan(CREATURE_Z_ORDER.mantleFront);
    expect(CREATURE_Z_ORDER.armRight).toBeGreaterThan(CREATURE_Z_ORDER.armLeft);
    expect(CREATURE_ART_CANVAS_SIZE).toBe(512);
    expect(CREATURE_PART_CANVAS_SIZE).toBe(256);
    expect(CREATURE_NATIVE_SIZE).toBe(96);
  });

  test("every class defines calibrated finite bounds including armLeft and armRight sockets", () => {
    const expectedSlots = [
      "shadow",
      "body",
      "tail",
      "mantleBack",
      "mantleFront",
      "arms",
      "armLeft",
      "armRight",
      "eyes",
      "crown",
    ] as const;

    for (const classId of CREATURE_CLASS_IDS) {
      const map = CREATURE_SOCKETS[classId];
      expect(map, classId).toBeDefined();
      for (const slot of expectedSlots) {
        const socket = map[slot];
        expect(socket, `${classId}.${slot}`).toBeDefined();
        expect(Number.isFinite(socket.x), `${classId}.${slot}.x`).toBe(true);
        expect(Number.isFinite(socket.y), `${classId}.${slot}.y`).toBe(true);
        expect(Number.isFinite(socket.anchorX), `${classId}.${slot}.anchorX`).toBe(true);
        expect(Number.isFinite(socket.anchorY), `${classId}.${slot}.anchorY`).toBe(true);
        expect(Number.isInteger(socket.zIndex), `${classId}.${slot}.zIndex`).toBe(true);
        expect(socket.width, `${classId}.${slot}.width`).toBeGreaterThan(0);
        expect(socket.height, `${classId}.${slot}.height`).toBeGreaterThan(0);
      }
      // Left hand strictly sits left of right hand in right-facing pose
      expect(map.armLeft.anchorX, `${classId} armLeft < armRight`).toBeLessThan(map.armRight.anchorX);
    }

    // Gravorn colossus has dramatically wider mantle and larger gauntlets than compact Zephyrn
    expect(CREATURE_SOCKETS.gravorn.mantleBack.width!).toBeGreaterThan(CREATURE_SOCKETS.zephyrn.mantleBack.width!);
    expect(CREATURE_SOCKETS.gravorn.armLeft.width!).toBeGreaterThan(CREATURE_SOCKETS.zephyrn.armLeft.width!);
  });

  test("converts visually verified 512px calibration cleanly via k = 96 / 512 = 0.1875", () => {
    const k = 96 / 512;
    const gravorn = CREATURE_SOCKETS.gravorn;
    expect(gravorn.crown.anchorX).toBeCloseTo(274 * k, 5);
    expect(gravorn.crown.anchorY).toBeCloseTo(38 * k, 5);
    expect(gravorn.crown.width).toBeCloseTo(152 * k, 5);
    expect(gravorn.crown.x).toBeCloseTo((274 - 152 / 2) * k, 5);
    expect(gravorn.crown.y).toBeCloseTo((38 - 152 / 2) * k, 5);
    expect(gravorn.mantleBack.anchorX).toBeCloseTo(256 * k, 5);
    expect(gravorn.mantleBack.anchorY).toBeCloseTo(144 * k, 5);
    expect(gravorn.mantleBack.width).toBeCloseTo(500 * k, 5);

    const briaroth = CREATURE_SOCKETS.briaroth;
    expect(briaroth.mantleBack.anchorX).toBeCloseTo(256 * k, 5);
    expect(briaroth.mantleBack.anchorY).toBeCloseTo(194 * k, 5);
    expect(briaroth.mantleBack.width).toBeCloseTo(455 * k, 5);

    const wanderyn = CREATURE_SOCKETS.wanderyn;
    expect(wanderyn.armLeft.anchorX).toBeCloseTo(176 * k, 5);
    expect(wanderyn.armRight.anchorX).toBeCloseTo(328 * k, 5);
    expect(wanderyn.tail.width).toBeCloseTo(175 * k, 5);
  });

  test("resolves canonical creature body, part, and split left/right arm paths", () => {
    expect(resolveCreatureBodyPath("emberoth")).toBe("/assets/creatures/emberoth/body.png");
    expect(resolveCreatureBodyPath("wanderyn")).toBe("/assets/creatures/wanderyn/body.png");
    expect(resolveCreaturePartPath("noctharn", "arms", "night-claw")).toBe(
      "/assets/creatures/noctharn/arms/night-claw.png",
    );
    expect(resolveCreatureArmLeftPath("noctharn", "night-claw")).toBe(
      "/assets/creatures/noctharn/arms/night-claw-left.png",
    );
    expect(resolveCreatureArmRightPath("noctharn", "night-claw")).toBe(
      "/assets/creatures/noctharn/arms/night-claw-right.png",
    );
  });

  test("buildCreatureLayers orders shadow -> tail -> mantleBack -> mantle -> body -> armLeft -> armRight -> eyes -> crown", () => {
    const layers = buildCreatureLayers("emberoth", SAMPLE_PARTS, { includeShadow: true, facing: "right" });
    expect(layers.map((l) => l.id)).toEqual([
      "shadow",
      "tail-vine-whip",
      "mantleBack-shadow-cloak",
      "mantle-shadow-cloak",
      "body",
      "armLeft-granite-fists",
      "armRight-granite-fists",
      "eyes-tide-gaze",
      "crown-sunfire-halo",
    ]);
    expect(layers.find((l) => l.id === "body")?.src).toBe("/assets/creatures/emberoth/body.png");
    expect(layers.find((l) => l.id === "mantle-shadow-cloak")?.zIndex).toBe(14);
    expect(layers.find((l) => l.id === "armLeft-granite-fists")?.src).toBe(
      "/assets/creatures/gravorn/arms/granite-fists-left.png",
    );
    expect(layers.find((l) => l.id === "armLeft-granite-fists")?.fallbackSrc).toBe(
      "/assets/creatures/gravorn/arms/granite-fists.png",
    );
    expect(layers.find((l) => l.id === "armRight-granite-fists")?.src).toBe(
      "/assets/creatures/gravorn/arms/granite-fists-right.png",
    );
    expect(layers.find((l) => l.id === "crown-sunfire-halo")?.ex).toBe(true);
    expect(layers.find((l) => l.id === "armLeft-granite-fists")?.ex).toBeUndefined();
  });

  test("facing left flips body and parts with exact horizontal mirror symmetry around 96-unit canvas center", () => {
    const rightLayers = buildCreatureLayers("zephyrn", SAMPLE_PARTS, { includeShadow: true, facing: "right" });
    const leftLayers = buildCreatureLayers("zephyrn", SAMPLE_PARTS, { includeShadow: true, facing: "left" });

    expect(leftLayers.find((l) => l.id === "shadow")?.flipX).toBeUndefined();
    expect(leftLayers.find((l) => l.id === "body")?.flipX).toBe(true);
    expect(leftLayers.find((l) => l.id === "armLeft-granite-fists")?.flipX).toBe(true);
    expect(leftLayers.find((l) => l.id === "armRight-granite-fists")?.flipX).toBe(true);

    for (const r of rightLayers) {
      if (r.id === "shadow") continue;
      const l = leftLayers.find((entry) => entry.id === r.id)!;
      const w = r.width ?? CREATURE_NATIVE_SIZE;
      expect(l.x, `${r.id} mirrored x`).toBeCloseTo(CREATURE_NATIVE_SIZE - r.x - w, 5);
    }
  });

  test("resolveCreatureFallbackLayers falls back cleanly to unsplit arm PNG once when split assets fail", () => {
    const sockets = getClassSockets("gravorn");
    const base = buildCreatureLayers("gravorn", SAMPLE_PARTS, { includeShadow: false, facing: "right" });

    // Simulate pre-#524 or rare unsplit asset where -left.png and -right.png both trigger onError
    const failedSplit = new Set([
      "/assets/creatures/gravorn/arms/granite-fists-left.png",
      "/assets/creatures/gravorn/arms/granite-fists-right.png",
    ]);
    const fallbackOnce = resolveCreatureFallbackLayers(base, failedSplit, sockets, "right");
    const leftFallback = fallbackOnce.layers.find((l) => l.id === "armLeft-granite-fists")!;
    expect(leftFallback.src).toBe("/assets/creatures/gravorn/arms/granite-fists.png");
    expect(fallbackOnce.hiddenLayerIds.has("armLeft-granite-fists")).toBe(false);
    // Second split hand stays hidden instead of drawing the unsplit pair twice
    expect(fallbackOnce.hiddenLayerIds.has("armRight-granite-fists")).toBe(true);

    // If the unsplit fallback also fails, both arm layers hide cleanly
    const failedAll = new Set([...failedSplit, "/assets/creatures/gravorn/arms/granite-fists.png"]);
    const allHidden = resolveCreatureFallbackLayers(base, failedAll, sockets, "right");
    expect(allHidden.hiddenLayerIds.has("armLeft-granite-fists")).toBe(true);
    expect(allHidden.hiddenLayerIds.has("armRight-granite-fists")).toBe(true);
  });
});

describe("CreatureLayers animations & EX gleam", () => {
  const layer = { id: "crown", src: "/assets/creatures/emberoth/crown/spark-tuft.png", x: 0, y: 0, zIndex: 41, ex: true };

  test("supports idle, hit, and attack animation classes with facing direction (#207)", () => {
    expect(html(<CreatureLayers layers={[layer]} label="c" animate="idle" />)).toContain("anc-creature--anim-idle");
    expect(html(<CreatureLayers layers={[layer]} label="c" animate="hit" />)).toContain('data-animate="hit"');
    const atkLeft = html(<CreatureLayers layers={[layer]} label="c" animate="attack" facing="left" />);
    expect(atkLeft).toContain("anc-creature--anim-attack");
    expect(atkLeft).toContain("anc-creature--facing-left");
  });

  test("renders EX sparkle overlay strictly on EX layers at z-index 50", () => {
    const out = html(
      <CreatureLayers
        layers={[
          { id: "body", src: "/assets/creatures/emberoth/body.png", x: 0, y: 0, zIndex: 20 },
          layer,
        ]}
        label="EX creature"
      />,
    );
    expect(out.match(/class="anc-creature__sparkle"/g)).toHaveLength(1);
    expect(out).toContain("z-index:50");
  });
});

describe("CreatureSprite", () => {
  test("renders layered cel-shaded PNG rig at 96×scale with split arms, mantle behind body, and SVG fallback while loading", () => {
    const out = html(<CreatureSprite classId="thalune" parts={SAMPLE_PARTS} scale={2} animate="idle" />);
    expect(out).toContain("width:192px;height:192px");
    expect(out).toContain('data-class-id="thalune"');
    expect(out).toContain('data-facing="right"');
    expect(out).toContain("anc-creature--anim-idle");
    expect(out).toContain('class="anc-creature-sprite__fallback"');
    expect(out).toContain('src="/assets/creatures/thalune/body.png"');
    expect(out).toContain('src="/assets/creatures/gravorn/arms/granite-fists-left.png"');
    expect(out).toContain('src="/assets/creatures/gravorn/arms/granite-fists-right.png"');
    expect(out).toContain('data-fallback-src="/assets/creatures/gravorn/arms/granite-fists.png"');
    expect(out).toContain('aria-label="Thalune creature with 5 parts (1 EX)"');

    // Confirm mantle renders behind body, and both split arms render after body in DOM order
    const mantleIdx = out.indexOf('data-layer="mantle-shadow-cloak"');
    const bodyIdx = out.indexOf('data-layer="body"');
    const armLeftIdx = out.indexOf('data-layer="armLeft-granite-fists"');
    const armRightIdx = out.indexOf('data-layer="armRight-granite-fists"');
    expect(mantleIdx).toBeGreaterThan(-1);
    expect(bodyIdx).toBeGreaterThan(mantleIdx);
    expect(armLeftIdx).toBeGreaterThan(bodyIdx);
    expect(armRightIdx).toBeGreaterThan(armLeftIdx);
  });

  test("renders distinct fallback silhouettes for all seven classes", () => {
    for (const classId of CREATURE_CLASS_IDS) {
      const out = html(<CreatureSprite classId={classId} parts={SAMPLE_PARTS} scale={1} />);
      expect(out, classId).toContain(`data-class-id="${classId}"`);
      expect(out, classId).toContain('data-fallback-slot="body"');
      expect(out, classId).toContain('data-fallback-slot="arms"');
    }
  });

  test("respects custom label and facing='left'", () => {
    const out = html(
      <CreatureSprite
        classId="noctharn"
        parts={SAMPLE_PARTS}
        facing="left"
        scale={3}
        animate="attack"
        label="Wild Noctharn Boss"
      />,
    );
    expect(out).toContain("width:288px;height:288px");
    expect(out).toContain('aria-label="Wild Noctharn Boss"');
    expect(out).toContain("anc-creature--facing-left");
    expect(out).toContain("anc-creature--anim-attack");
  });
});

describe("CreatureAvatar", () => {
  test("renders framed shrine portrait with size, active, defeated, and automatic EX badge", () => {
    const out = html(<CreatureAvatar classId="briaroth" parts={SAMPLE_PARTS} size="lg" active />);
    expect(out).toContain("anc-creature-avatar--lg");
    expect(out).toContain("anc-creature-avatar--briaroth");
    expect(out).toContain("anc-creature-avatar--active");
    expect(out).toContain("anc-creature-avatar__ex");

    const defeated = html(<CreatureAvatar classId="gravorn" size="sm" defeated />);
    expect(defeated).toContain("anc-creature-avatar--defeated");
    expect(defeated).not.toContain("anc-creature-avatar__ex");
  });
});
