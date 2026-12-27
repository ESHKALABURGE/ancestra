import type { ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";
import {
  CREATURE_CLASS_IDS,
  CREATURE_SOCKETS,
  CREATURE_Z_ORDER,
  CreatureAvatar,
  CreatureLayers,
  CreatureSprite,
  buildCreatureLayers,
  resolveCreatureBodyPath,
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

describe("creatureRegistry & sockets", () => {
  test("canonical z-order keeps arms strictly above mantleFront (#39)", () => {
    expect(CREATURE_Z_ORDER).toEqual({
      shadow: 0,
      tail: 10,
      mantleBack: 12,
      body: 20,
      mantleFront: 30,
      arms: 31,
      eyes: 40,
      crown: 41,
      ex: 50,
    });
    expect(CREATURE_Z_ORDER.arms).toBeGreaterThan(CREATURE_Z_ORDER.mantleFront);
  });

  test("every class socket uses whole-integer pixel coordinates (zero mixels)", () => {
    for (const classId of CREATURE_CLASS_IDS) {
      const map = CREATURE_SOCKETS[classId];
      expect(map, classId).toBeDefined();
      for (const [slot, socket] of Object.entries(map)) {
        expect(Number.isInteger(socket.x), `${classId}.${slot}.x`).toBe(true);
        expect(Number.isInteger(socket.y), `${classId}.${slot}.y`).toBe(true);
        expect(Number.isInteger(socket.anchorX), `${classId}.${slot}.anchorX`).toBe(true);
        expect(Number.isInteger(socket.anchorY), `${classId}.${slot}.anchorY`).toBe(true);
        expect(Number.isInteger(socket.zIndex), `${classId}.${slot}.zIndex`).toBe(true);
      }
    }
  });

  test("resolves canonical creature asset paths", () => {
    expect(resolveCreatureBodyPath("emberoth")).toBe("/assets/creatures/emberoth/body.png");
    expect(resolveCreatureBodyPath("wanderyn")).toBe("/assets/creatures/wanderyn/body.png");
    expect(resolveCreaturePartPath("noctharn", "arms", "night-claw")).toBe(
      "/assets/creatures/noctharn/arms/night-claw.png",
    );
  });

  test("buildCreatureLayers orders shadow -> tail -> mantleBack -> body -> mantleFront -> arms -> eyes -> crown", () => {
    const layers = buildCreatureLayers("emberoth", SAMPLE_PARTS, { includeShadow: true, facing: "right" });
    expect(layers.map((l) => l.id)).toEqual([
      "shadow",
      "tail-vine-whip",
      "mantleBack-shadow-cloak",
      "body",
      "mantle-shadow-cloak",
      "arms-granite-fists",
      "eyes-tide-gaze",
      "crown-sunfire-halo",
    ]);
    expect(layers.find((l) => l.id === "body")?.src).toBe("/assets/creatures/emberoth/body.png");
    expect(layers.find((l) => l.id === "arms-granite-fists")?.src).toBe(
      "/assets/creatures/gravorn/arms/granite-fists.png",
    );
    expect(layers.find((l) => l.id === "crown-sunfire-halo")?.ex).toBe(true);
    expect(layers.find((l) => l.id === "arms-granite-fists")?.ex).toBeUndefined();
  });

  test("facing left flips body and genetic parts while keeping shadow upright", () => {
    const layers = buildCreatureLayers("zephyrn", SAMPLE_PARTS, { includeShadow: true, facing: "left" });
    expect(layers.find((l) => l.id === "shadow")?.flipX).toBeUndefined();
    expect(layers.find((l) => l.id === "body")?.flipX).toBe(true);
    expect(layers.find((l) => l.id === "arms-granite-fists")?.flipX).toBe(true);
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
  test("renders layered PNG rig at 96×scale with pixel SVG fallback while loading", () => {
    const out = html(<CreatureSprite classId="thalune" parts={SAMPLE_PARTS} scale={2} animate="idle" />);
    expect(out).toContain("width:192px;height:192px");
    expect(out).toContain('data-class-id="thalune"');
    expect(out).toContain('data-facing="right"');
    expect(out).toContain("anc-creature--anim-idle");
    expect(out).toContain('class="anc-creature-sprite__fallback"');
    expect(out).toContain('src="/assets/creatures/thalune/body.png"');
    expect(out).toContain('src="/assets/creatures/gravorn/arms/granite-fists.png"');
    expect(out).toContain('aria-label="Thalune creature with 5 parts (1 EX)"');

    // Confirm arms layer appears after mantle front layer in DOM order
    const mantleIdx = out.indexOf('data-layer="mantle-shadow-cloak"');
    const armsIdx = out.indexOf('data-layer="arms-granite-fists"');
    expect(mantleIdx).toBeGreaterThan(-1);
    expect(armsIdx).toBeGreaterThan(mantleIdx);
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
