import { renderToStaticMarkup as html } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { VFX_PLAYBACK_PACE } from "../vfx/BattleVfxCanvas";
import { AAA_COMMON_VFX, AAA_RARE_VFX, PLAIN_ATTACK_VFX } from "../vfx/aaaVfxCatalog";
import { VFX_DURATION_RANGE } from "../vfx/aaaVfxTypes";
import { CreatureSprite } from "../CreatureSprite";
import { buildCreatureLayers, CREATURE_CLASS_IDS, CREATURE_PART_SLOTS, type CreaturePartSpec } from "../creatureRegistry";
import { ThemeStyles } from "../ThemeStyles";
import { BODY_JOINTS, NATURES, type Joint } from "./bodyJoints";
import { limbsOf, pinsOf, type Bone } from "./bones";
import { movement, tryMovement } from "./movement";
import { idlesOf } from "./idle";
import { behindMask, keyframesOf, playOf, STANCES, standing, transformOf, within, type Act, type MoveKind, type Pose } from "./moves";

// The rule is a creature in one piece. All but the last tests here are about the limbs.
const rule = movement.kind;
beforeEach(() => void (movement.kind = "limbs"));

const PARTS: CreaturePartSpec[] = [
  { part: "crown", classId: "gravorn", skillId: "pebble-ring", ex: true },
  { part: "eyes", classId: "thalune", skillId: "dew-eyes" },
  { part: "arms", classId: "emberoth", skillId: "fiery-fists" },
  { part: "mantle", classId: "noctharn", skillId: "dusk-cloak" },
  { part: "tail", classId: "briaroth", skillId: "seed-rattle" },
];
const limbs = (classId: string, parts = PARTS) => limbsOf(classId, buildCreatureLayers(classId, parts), 96);
const KINDS: MoveKind[] = ["strike", "sweep", "flurry", "hex", "mend", "guard", "rouse", "hide", "taunt"];
const HELPS = KINDS.slice(4);
const move = (kind: MoveKind, part: CreaturePartSpec["part"] | null, at = 800): Act => ({ key: "a", name: "move", kind, part, at });

describe("cutting a body into a puppet", () => {
  const inside = ([x, y]: readonly [number, number], points: Joint["cut"]) => {
    let is = false;
    points.forEach(([ax, ay], at) => {
      const [bx, by] = points[(at + 1) % points.length];
      if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) is = !is;
    });
    return is;
  };

  test("every class has a head and two arms that are cut out, and the hands are on the arms", async () => {
    const { getBodyFit } = await import("../creatureRegistry");
    for (const id of CREATURE_CLASS_IDS) {
      const { head, armLeft, armRight } = BODY_JOINTS[id];
      const fit = getBodyFit(id);
      expect(inside(fit.hands.left.hand, armLeft.cut), id).toBe(true);
      expect(inside(fit.hands.right.hand, armRight.cut), id).toBe(true);
      expect(inside(fit.eyes.near.at, head.cut), id).toBe(true);
      expect(inside(fit.neck.at, armLeft.cut) || inside(fit.rump.at, armLeft.cut), id).toBe(false);
    }
  });

  test("a glove goes with its painted arm, and everything on the face with the head", () => {
    for (const id of CREATURE_CLASS_IDS) {
      const all = limbs(id);
      const boneOf = (layer: string) => all.find((limb) => limb.layers.some((one) => one.id === layer));
      expect(boneOf("bodyArmLeft"), id).toBe(boneOf("armLeft-fiery-fists"));
      expect(boneOf("bodyArmRight"), id).toBe(boneOf("armRight-fiery-fists"));
      for (const layer of ["bodyHead", "eyesSkin0-dew-eyes", "eyes-dew-eyes", "crown-pebble-ring", "crownBack-pebble-ring"]) expect(boneOf(layer)?.bone, `${id} ${layer}`).toBe("head");
      expect(boneOf("body")?.bone, id).toBeNull();
      expect(boneOf("tail-seed-rattle")?.bone).toBe("tail");
      expect(boneOf("mantle-dusk-cloak")?.bone).toBe("mantle");
      // From the back to the front, as they are painted.
      const order = all.flatMap(({ layers }) => layers.map((layer) => layer.id));
      for (const [behind, before] of [["crownBack-pebble-ring", "body"], ["body", "bodyArmLeft"], ["bodyArmLeft", "armLeft-fiery-fists"], ["bodyHead", "eyes-dew-eyes"], ["eyes-dew-eyes", "crown-pebble-ring"]]) {
        expect(order.indexOf(behind), `${id} ${behind}`).toBeLessThan(order.indexOf(before));
      }
    }
  });

  test("the front of a scarf stays over the painted arms and under the gloves", () => {
    const parts = PARTS.map((part) => (part.part === "mantle" ? { ...part, classId: "zephyrn", skillId: "breeze-scarf" } : part));
    const order = limbs("gravorn", parts).flatMap(({ layers }) => layers.map(({ id }) => id));
    expect(order.indexOf("bodyArmRight")).toBeLessThan(order.indexOf("mantleFront-breeze-scarf"));
    expect(order.indexOf("mantleFront-breeze-scarf")).toBeLessThan(order.indexOf("armLeft-fiery-fists"));
  });

  test("one picture for both arms lies flat, so the painted arms are not cut off under it", () => {
    const layers = buildCreatureLayers("thalune", [{ part: "arms", classId: "emberoth", skillId: "x", artUrl: "https://a.test/x.png" }]);
    const flat = limbsOf("thalune", layers, 96);
    expect(flat.flatMap((limb) => limb.layers.map(({ id }) => id))).toEqual(["body", "arms-x", "bodyHead"]);
    expect(flat.find((limb) => limb.layers.some(({ id }) => id === "arms-x"))?.bone).toBeNull();
  });

  test("the sparkle of an EX part goes along with the part", () => {
    expect(limbs("wanderyn").filter(({ sparkles }) => sparkles.length > 0).map(({ bone, inner }) => [bone, inner])).toEqual([["head", "crown"]]);
  });

  test("wings hang on the back, a cloak on the neck, and a part nobody measured still has a place", () => {
    expect(pinsOf("gravorn", "gust-wings").mantle).not.toEqual(pinsOf("gravorn", "dusk-cloak").mantle);
    expect(pinsOf("gravorn", "brand-new").mantle).toEqual(pinsOf("gravorn", "dusk-cloak").mantle);
    expect(limbs("gravorn", CREATURE_PART_SLOTS.map((part) => ({ part, classId: "emberoth", skillId: "brand-new" }))).map(({ bone }) => bone)).toEqual(expect.arrayContaining(["tail", "mantle", "armLeft", "armRight", "head"]));
  });
});

describe("standing still", () => {
  const sprite = (props: Partial<Parameters<typeof CreatureSprite>[0]>) => html(<CreatureSprite classId="gravorn" parts={PARTS} {...props} />);

  test("a creature on a page is a puppet, a small round portrait is one picture", () => {
    expect(sprite({ animate: "idle" })).toContain("anc-puppet__root");
    expect(sprite({ animate: "none" })).not.toContain("anc-puppet");
  });

  test("a creature that looks to the left is the same puppet, mirrored as a whole", () => {
    const [right, left] = (["right", "left"] as const).map((facing) => sprite({ animate: "idle", facing }));
    expect(left).toContain('data-mirrored="true"');
    expect(right).not.toContain("data-mirrored");
    const places = (out: string) => [...out.matchAll(/<img[^>]*style="([^"]*)"/g)].map(([, style]) => style);
    expect(places(left)).toEqual(places(right));
  });

  test("two creatures of the same kind do not breathe in step, and the two sides of one crown do", () => {
    const at = (step: number, bone: Bone = "root") => idlesOf(bone, NATURES.gravorn, "calm", step, true).map(({ ahead }) => ahead);
    expect(at(0.2)).not.toEqual(at(0.7));
    expect(at(0.2, "mantle")).toEqual(at(0.2, "mantle"));
  });

  test("heavy bodies breathe slowly, and only what floats goes up and down", () => {
    const breath = (id: (typeof CREATURE_CLASS_IDS)[number]) => idlesOf("root", NATURES[id], "calm", 0, true)[0].time;
    for (const heavy of ["gravorn", "briaroth"] as const) for (const other of ["emberoth", "zephyrn", "wanderyn"] as const) expect(breath(heavy)).toBeGreaterThan(breath(other));
    expect(CREATURE_CLASS_IDS.filter((id) => idlesOf("root", NATURES[id], "calm", 0, true).length > 1).sort()).toEqual(["noctharn", "zephyrn"]);
  });

  test("a tired creature breathes faster, a dizzy one rolls its head and does not blink, a beaten one is quiet", () => {
    const { thalune } = NATURES;
    expect(idlesOf("root", thalune, "weary", 0, true)[0].time).toBeLessThan(idlesOf("root", thalune, "calm", 0, true)[0].time);
    expect(idlesOf("head", thalune, "stunned", 0, true)[0].frames).toEqual([{ rotate: "-4.5deg" }, { rotate: "4.5deg" }]);
    expect(idlesOf("eyes", thalune, "stunned", 0, true)).toEqual([]);
    for (const bone of ["root", "head", "tail", "eyes"] as const) expect(idlesOf(bone, thalune, "down", 0, true)).toEqual([]);
  });

  test("a mask over the face does not blink, bare eyes do", () => {
    expect(sprite({ animate: "idle" })).toContain("data-blinks");
    expect(sprite({ animate: "idle", parts: [{ part: "eyes", classId: "gravorn", skillId: "boulder-stare" }] })).not.toContain("data-blinks");
    expect(sprite({ animate: "idle", parts: [] })).not.toContain("data-blinks");
    expect(behindMask(STANCES.down).eyes!.tall).toBeGreaterThan(0.8);
  });

  test("only transforms and opacity move, and nothing at all for somebody who wants no motion", () => {
    const css = html(<ThemeStyles />);
    expect(css).not.toContain("@keyframes anc-puppet");
    expect(css).toMatch(/prefers-reduced-motion: reduce\) \{\s*\.anc-puppet [^}]*transition: none;/);
    for (const id of CREATURE_CLASS_IDS) {
      for (const bone of ["root", "head", "eyes", "mantle", "tail", "armLeft"] as const) {
        for (const { frames } of idlesOf(bone, NATURES[id], "calm", 0.3, true)) {
          for (const frame of frames) expect(Object.keys(frame).filter((name) => name !== "offset").every((name) => ["scale", "rotate", "translate"].includes(name))).toBe(true);
        }
      }
    }
  });
});

describe("acting", () => {
  const poseAt = (act: Act, at: number, id: (typeof CREATURE_CLASS_IDS)[number] = "thalune"): Pose => playOf(act, NATURES[id], "calm").moments.find((moment) => moment.at === at)!.pose;

  test("the body hits at the very moment the effect lands, for every body, part and kind of move", () => {
    for (const id of CREATURE_CLASS_IDS) {
      for (const kind of KINDS) {
        for (const part of [...CREATURE_PART_SLOTS, null]) {
          const { moments, delay, length } = playOf(move(kind, part, 731), NATURES[id], "calm");
          expect(delay).toBe(0);
          expect(moments.map(({ at }) => at), `${id} ${kind} ${part}`).toContain(731);
          expect(moments.map(({ at }) => at)).toEqual([...moments.map(({ at }) => at)].sort((a, b) => a - b));
          expect(moments[0].pose).toEqual({});
          expect(moments.at(-1)!.pose).toEqual({});
          expect(length).toBeGreaterThan(731);
        }
      }
    }
  });

  test("no move goes on after its turn, so a fight takes as long as before", () => {
    const recipes = [PLAIN_ATTACK_VFX, ...Object.values(AAA_COMMON_VFX), ...Object.values(AAA_RARE_VFX).flatMap((one) => ("id" in one ? [one] : Object.values(one)))] as { durationMs: number; impactMs: number }[];
    expect(recipes.length).toBeGreaterThan(100);
    for (const id of CREATURE_CLASS_IDS) {
      for (const { durationMs, impactMs } of recipes) {
        const at = Math.round(impactMs * VFX_PLAYBACK_PACE);
        for (const kind of KINDS) for (const part of CREATURE_PART_SLOTS) expect(playOf(move(kind, part, at), NATURES[id], "calm").length).toBeLessThanOrEqual(durationMs * VFX_PLAYBACK_PACE + 300);
      }
    }
    expect(VFX_DURATION_RANGE.max).toBe(1450);
  });

  test("the part of a skill leads: its bone goes furthest", () => {
    const most = (part: CreaturePartSpec["part"], bone: Bone) => Math.max(...playOf(move("strike", part), NATURES.thalune, "calm").moments.map(({ pose }) => Math.abs(pose[bone]?.turn ?? 0)));
    for (const other of ["crown", "eyes", "mantle"] as const) {
      expect(most("arms", "armLeft")).toBeGreaterThan(most(other, "armLeft"));
      expect(most("tail", "tail")).toBeGreaterThan(most(other, "tail"));
    }
    for (const other of ["arms", "eyes", "mantle", "tail"] as const) expect(most("crown", "head")).toBeGreaterThanOrEqual(most(other, "head"));
    expect(poseAt(move("strike", "eyes"), 800).eyes!.tall).toBeGreaterThan(1.2);
    expect(poseAt(move("strike", "mantle"), 800).mantle!.wide).toBeGreaterThan(1.2);
  });

  test("an attack goes at the foe, help stays where it is", () => {
    for (const part of [...CREATURE_PART_SLOTS, null]) {
      expect(poseAt(move("strike", part), 800).root!.x!).toBeGreaterThan(3);
      for (const kind of HELPS.filter((one) => one !== "taunt")) expect(poseAt(move(kind, part), 800).root?.x ?? 0, `${kind} ${part}`).toBe(0);
    }
  });

  test("no arm and no head turns further than its joint allows", () => {
    for (const id of CREATURE_CLASS_IDS) {
      const acts: (Act | "fall")[] = ["fall", { key: "h", name: "hurt", at: 0, force: 1.3, hits: 3 }, { key: "c", name: "cheer", at: 0 }, ...KINDS.flatMap((kind) => [...CREATURE_PART_SLOTS, null].map((part) => move(kind, part)))];
      for (const act of acts) {
        for (const { pose } of playOf(act, NATURES[id], "calm").moments) {
          expect(Math.abs(pose.head?.turn ?? 0)).toBeLessThanOrEqual(17);
          expect(pose.armRight?.turn ?? 0).toBeLessThanOrEqual(22);
          expect(Math.abs(pose.armLeft?.turn ?? 0)).toBeLessThanOrEqual(125);
        }
      }
    }
    expect(within({ head: { turn: 90 } }, { reach: 1 }).head!.turn).toBe(17);
  });

  test("whatever happens to it, it ends as it stands then: dizzy, or down", () => {
    const { delay, moments } = playOf({ key: "x", name: "hexed", at: 640 }, NATURES.thalune, "stunned");
    expect(delay).toBe(640);
    expect(moments.at(-1)!.pose).toBe(STANCES.stunned);
    expect(playOf("fall", NATURES.gravorn, "down").moments.at(-1)!.pose).toBe(STANCES.down);
    // What floats comes down to the ground.
    expect(standing("down", NATURES.zephyrn).root!.y).toBeGreaterThan(0);
  });

  test("keyframes run from nothing to one in order, a bone that rests has none, and the tail comes a little later", () => {
    const play = playOf(move("strike", "arms"), NATURES.thalune, "calm");
    expect(keyframesOf(play, "eyes", false)).toBeNull();
    for (const bone of ["root", "armLeft", "tail"] as const) {
      const offsets = keyframesOf(play, bone, false)!.map(({ offset }) => offset as number);
      expect([offsets[0], offsets.at(-1)]).toEqual([0, 1]);
      expect(offsets).toEqual([...offsets].sort((a, b) => a - b));
    }
    const hit = play.moments.findIndex(({ at }) => at === 800);
    expect(keyframesOf(play, "tail", false)![hit].offset).toBeGreaterThan(keyframesOf(play, "root", false)![hit].offset!);
    expect(keyframesOf(play, "tail", true)![hit].offset).toBe(keyframesOf(play, "root", false)![hit].offset);
    expect(transformOf(undefined)).toBe("translate(0%, 0%) rotate(0deg) skewX(0deg) scale(1, 1)");
  });
});

describe("the rule: a creature moves in one piece", () => {
  afterEach(() => vi.unstubAllGlobals());

  test("that is how it is unless a device chose to try the limbs, also when storage is blocked", async () => {
    expect(rule).toBe("whole");
    const saved = new Map<string, string>();
    vi.stubGlobal("localStorage", { getItem: (key: string) => saved.get(key) ?? null, setItem: (key: string, value: string) => void saved.set(key, value) });
    tryMovement("limbs");
    expect([movement.kind, ...saved.values()]).toEqual(["limbs", "limbs"]);
    vi.resetModules();
    expect((await import("./movement")).movement.kind).toBe("limbs");
    vi.stubGlobal("localStorage", { getItem: () => { throw new Error("blocked"); }, setItem: () => { throw new Error("blocked"); } });
    vi.resetModules();
    const fresh = await import("./movement");
    expect(fresh.movement.kind).toBe("whole");
    fresh.tryMovement("limbs");
    expect(fresh.movement.kind).toBe("limbs");
  });

  test("it has the small bob, and still strikes, is hit and falls", () => {
    movement.kind = "whole";
    const nature = NATURES.zephyrn;
    const limbBones: Bone[] = ["head", "crown", "eyes", "armLeft", "armRight", "mantle", "tail"];
    for (const stance of Object.keys(STANCES) as (keyof typeof STANCES)[]) {
      expect(Object.keys(standing(stance, nature))).toEqual(["root"]);
      for (const bone of limbBones) expect(idlesOf(bone, nature, stance, 0.5, true), `${stance} ${bone}`).toEqual([]);
    }
    const [bob, ...others] = idlesOf("root", nature, "calm", 0.5, true);
    expect(others).toEqual([]);
    expect(bob.frames.map(({ translate }) => translate)).toEqual(["0% 0%", "0% -1.042%", "0% 0%"]);
    expect(bob.time).toBeGreaterThanOrEqual(600);
    expect(bob.time).toBeLessThanOrEqual(800);
    for (const act of [move("strike", "arms"), "fall"] as const) {
      const play = playOf(act, nature, "calm");
      expect(keyframesOf(play, "root", false)).not.toBeNull();
      for (const bone of limbBones) expect(keyframesOf(play, bone, true)).toBeNull();
    }
  });
});
