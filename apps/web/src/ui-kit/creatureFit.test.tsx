import { readFileSync, readdirSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";
import { BODY_FIT, CROWN_TOP, DEFAULT_PART_FIT, PART_FIT, crownReach, fitPart, partFit, type Piece, type Point } from "./creatureFit";
import { CreatureSprite, buildCreatureLayers, type CreatureLayer, type CreaturePartSlot, type CreatureSpritePart } from "./index";
import { BODY_EYES, CREATURE_CLASS_IDS, CREATURE_PART_SLOTS } from "./creatureRegistry";

const K = 96 / 512;
const CLASSES = new URL("../../../../content/classes/", import.meta.url);
const SKILLS = readdirSync(CLASSES)
  .filter((file) => file.endsWith(".json"))
  .flatMap((file) => (JSON.parse(readFileSync(new URL(file, CLASSES), "utf8")) as { skills: { id: string; part: CreaturePartSlot }[] }).skills);

/** Where a point of the 256 picture ends up on the 512 body picture. */
function landed({ x, y, width, height, rotate = 0, flip }: Piece, [px, py]: Point): Point {
  const angle = (rotate * Math.PI) / 180;
  const dx = (px / 256 - 0.5) * width * (flip ? -1 : 1);
  const dy = (py / 256 - 0.5) * height;
  return [x + width / 2 + dx * Math.cos(angle) - dy * Math.sin(angle), y + height / 2 + dx * Math.sin(angle) + dy * Math.cos(angle)];
}
const expectAt = (piece: Piece, from: Point, to: Point, what: string): void => {
  const [x, y] = landed(piece, from);
  expect(x, `${what}, across`).toBeCloseTo(to[0], 5);
  expect(y, `${what}, down`).toBeCloseTo(to[1], 5);
};
const half = (pieces: Piece[], name: Piece["half"]): Piece => pieces.find((piece) => piece.half === name)!;
const layersOf = (body: string, part: CreaturePartSlot, skillId: string, more?: Partial<CreatureSpritePart>, facing: "right" | "left" = "right"): CreatureLayer[] =>
  buildCreatureLayers(body, [{ classId: "emberoth", skillId, part, ...more }], { facing }).filter(({ id }) => id !== "body");

describe("the measurements", () => {
  test("every part picture of the game is measured, and nothing else is listed", () => {
    for (const slot of CREATURE_PART_SLOTS) {
      // The eyes are no skill: they are the picture that each body has of its own.
      const pictures = slot === "eyes" ? Object.values(BODY_EYES).map((eyes) => eyes!.skillId) : SKILLS.filter(({ part }) => part === slot).map(({ id }) => id);
      expect(pictures.length, slot).toBeGreaterThan(0);
      expect(Object.keys(PART_FIT[slot]).sort(), slot).toEqual(pictures.sort());
    }
  });

  test("a picture that is not listed gets the usual measurements of its slot", () => {
    for (const slot of CREATURE_PART_SLOTS) {
      expect(partFit(slot, "made-tomorrow")).toBe(DEFAULT_PART_FIT[slot]);
      // A name that every object has must not be taken for a line of the table.
      expect(partFit(slot, "constructor")).toBe(DEFAULT_PART_FIT[slot]);
    }
  });

  test("every picture, listed or not, lands on or near every body", () => {
    for (const id of CREATURE_CLASS_IDS) {
      for (const slot of CREATURE_PART_SLOTS) {
        for (const picture of ["made-tomorrow", ...Object.keys(PART_FIT[slot])]) {
          const pieces = fitPart(BODY_FIT[id], slot, picture);
          expect(pieces.length).toBeGreaterThan(0);
          for (const { x, y, width, height } of pieces) {
            for (const n of [x, y, width, height]) expect(Number.isFinite(n), `${picture} on ${id}`).toBe(true);
            expect(x + width / 2 > 0 && x + width / 2 < 512 && y + height / 2 > -60 && y + height / 2 < 512, `${picture} on ${id}`).toBe(true);
          }
        }
      }
    }
  });
});

describe("eyes", () => {
  test("each half lands on its own eye, and the far one is narrower but as tall", () => {
    for (const id of CREATURE_CLASS_IDS.filter((id) => id !== "emberoth")) {
      const { near, far } = BODY_FIT[id].eyes;
      const pieces = fitPart(BODY_FIT[id], "eyes", "river-stare");
      const { eye } = PART_FIT.eyes["river-stare"];
      expectAt(half(pieces, "near"), eye, near.at, `${id}, near eye`);
      expectAt(half(pieces, "far"), [256 - eye[0], eye[1]], far!.at, `${id}, far eye`);
      expect(half(pieces, "far").width, id).toBeLessThan(half(pieces, "near").width);
      expect(half(pieces, "far").height, id).toBeCloseTo(half(pieces, "near").height, 5);
      expect(half(pieces, "near").clip).not.toBe(half(pieces, "far").clip);
    }
  });

  test("Emberoth is seen from the side and has the near eye only, over plain skin for when it blinks", () => {
    expect(layersOf("emberoth", "eyes", "ember-gaze").map(({ id }) => id)).toEqual(["eyesSkin0-ember-gaze", "eyes-ember-gaze"]);
  });

  test("the painted eyes go under plain skin of the same body, but never before the eye part is there", () => {
    const layers = layersOf("wanderyn", "eyes", "ember-gaze");
    const skins = layers.filter(({ id }) => id.startsWith("eyesSkin"));
    const eyes = layers.find(({ id }) => id === "eyes-ember-gaze")!;
    expect(skins.length).toBeGreaterThan(0);
    for (const skin of skins) {
      expect(skin.src).toBe("/assets/creatures/wanderyn/body.png");
      expect(skin.after).toBe(eyes.src);
      expect(skin.zIndex).toBeLessThan(eyes.zIndex);
      expect(skin.ex).toBeUndefined();
    }
    const first = renderToStaticMarkup(<CreatureSprite classId="wanderyn" parts={[{ classId: "emberoth", skillId: "ember-gaze", part: "eyes" }]} />);
    const drawn = (id: string): string => new RegExp(`<img[^>]*data-layer="${id}"[^>]*>`).exec(first)?.[0] ?? "";
    expect(drawn("eyesSkin0-ember-gaze")).toContain("anc-creature__layer--hidden");
    expect(drawn("eyes-ember-gaze")).toContain("<img");
    expect(drawn("eyes-ember-gaze")).not.toContain("anc-creature__layer--hidden");
  });
});

describe("crowns", () => {
  test("every crown says how high it is painted, so that what stands above a creature starts over it", () => {
    expect(Object.keys(CROWN_TOP).sort()).toEqual(Object.keys(PART_FIT.crown).sort());
    // Two tall crowns on the body with the highest head go past its picture. A band of dew does not.
    for (const tall of ["storm-crown", "breath-plume"]) expect(crownReach(BODY_FIT.gravorn, tall), tall).toBeCloseTo(1.11, 1);
    expect(crownReach(BODY_FIT.thalune, "dew-drops")).toBeLessThan(0.95);
    // Never lower than the head itself, and a crown without a line counts too.
    for (const id of CREATURE_CLASS_IDS) {
      for (const crown of ["made-tomorrow", ...Object.keys(CROWN_TOP)]) {
        const reach = crownReach(BODY_FIT[id], crown);
        expect(reach, `${crown} on ${id}`).toBeGreaterThanOrEqual(1 - BODY_FIT[id].top.at[1] / 512);
        expect(reach, `${crown} on ${id}`).toBeLessThan(1.2);
      }
    }
  });

  test("a band rests on the brow, with its back behind the head", () => {
    for (const id of CREATURE_CLASS_IDS) {
      const pieces = fitPart(BODY_FIT[id], "crown", "ember-circlet");
      for (const piece of pieces) expectAt(piece, [128, 134], BODY_FIT[id].brow.at, id);
      const [back, front] = layersOf(id, "crown", "ember-circlet");
      expect([back.id, back.zIndex, front.id, front.zIndex]).toEqual(["crownBack-ember-circlet", 18, "crown-ember-circlet", 41]);
      expect(back.clip).toBeUndefined();
      expect(front.clip).toMatch(/^polygon\(/);
    }
  });

  test("each horn grows from its own root", () => {
    for (const id of CREATURE_CLASS_IDS) {
      const pieces = fitPart(BODY_FIT[id], "crown", "bramble-horns");
      expectAt(half(pieces, "front"), [92, 188], BODY_FIT[id].horns.near, id);
      expectAt(half(pieces, "behind"), [164, 188], BODY_FIT[id].horns.far, id);
    }
  });
});

describe("arms, mantles and tails", () => {
  test("a glove lies along the forearm with its hand on the hand, also when it is painted upside down", () => {
    for (const id of CREATURE_CLASS_IDS) {
      for (const picture of ["ember-claws", "boulder-fists", "made-tomorrow"]) {
        const { arm, hand } = partFit("arms", picture);
        const pieces = fitPart(BODY_FIT[id], "arms", picture);
        for (const side of ["left", "right"] as const) {
          const mirror = ([x, y]: Point): Point => (side === "right" ? [256 - x, y] : [x, y]);
          const place = BODY_FIT[id].hands[side];
          expectAt(half(pieces, side), mirror(hand), place.hand, `${picture}, ${side} hand of ${id}`);
          const [x, y] = landed(half(pieces, side), mirror(arm));
          const turned = Math.atan2(place.hand[1] - y, place.hand[0] - x);
          const forearm = Math.atan2(place.hand[1] - place.arm[1], place.hand[0] - place.arm[0]);
          expect(turned, `${picture}, ${side} forearm of ${id}`).toBeCloseTo(forearm, 5);
        }
      }
    }
  });

  test("only what is worn round the neck comes in front of the body", () => {
    expect(layersOf("thalune", "mantle", "breeze-scarf").map(({ id, zIndex }) => [id, zIndex])).toEqual([
      ["mantle-breeze-scarf", 14],
      ["mantleFront-breeze-scarf", 30],
    ]);
    expect(layersOf("thalune", "mantle", "flame-cape").map(({ zIndex }) => zIndex)).toEqual([14]);
  });

  test("the root of a tail is inside the body", () => {
    for (const id of CREATURE_CLASS_IDS) expectAt(fitPart(BODY_FIT[id], "tail", "ember-lash")[0], [224, 110], BODY_FIT[id].rump.at, id);
  });
});

describe("the layers", () => {
  test("a creature that looks to the left is the exact mirror image: the place, the turn and the picture", () => {
    for (const id of CREATURE_CLASS_IDS) {
      for (const slot of CREATURE_PART_SLOTS) {
        for (const skillId of Object.keys(PART_FIT[slot])) {
          const right = layersOf(id, slot, skillId);
          const left = layersOf(id, slot, skillId, {}, "left");
          expect(left.map((l) => l.id)).toEqual(right.map((l) => l.id));
          right.forEach((r, i) => {
            expect(left[i].x + left[i].width! + r.x, `${r.id} on ${id}`).toBeCloseTo(96, 5);
            expect(left[i].y).toBe(r.y);
            expect(left[i].flipX).toBe(!r.flipX);
            expect((left[i].rotate ?? 0) + (r.rotate ?? 0)).toBeCloseTo(0, 5);
            // The clip is part of the picture and is mirrored along with it.
            expect(left[i].clip).toBe(r.clip);
          });
        }
      }
    }
  });

  test("a picture is measured by its file, wherever its address came from", () => {
    const own = layersOf("gravorn", "crown", "tide-crown");
    const sent = layersOf("gravorn", "crown", "some-skill", { artUrl: "/assets/creatures/thalune/crown/tide-crown.png" });
    expect(sent.map(({ x, y, width }) => [x, y, width])).toEqual(own.map(({ x, y, width }) => [x, y, width]));
    const elsewhere = layersOf("gravorn", "crown", "some-skill", { artUrl: "https://example.test/api/storage/1234" });
    expect(elsewhere[0].width).toBeCloseTo(fitPart(BODY_FIT.gravorn, "crown", "")[0].width * K, 5);
  });

  test("an EX part gleams on every piece and sparkles once", () => {
    for (const [slot, skillId] of [["eyes", "river-stare"], ["crown", "ember-circlet"], ["crown", "bramble-horns"], ["mantle", "breeze-scarf"], ["crown", "sunfire-halo"]] as const) {
      const pieces = layersOf("thalune", slot, skillId, { ex: true }).filter(({ id }) => !id.startsWith("eyesSkin"));
      expect(pieces.every(({ ex }) => ex), skillId).toBe(true);
      expect(pieces.filter(({ sparkle }) => sparkle !== false), skillId).toHaveLength(1);
    }
  });
});
