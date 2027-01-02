import { expect, test } from "vitest";
import { resolveAaaSkillVfx } from "./aaaVfxCatalog";
import type { VfxAnchorPoint, VfxTargetMode } from "./aaaVfxTypes";
import { resolveStage } from "./BattleVfxCanvas";

const W = 390;
const H = 390;
const recipe = (targetMode: VfxTargetMode) => ({ ...resolveAaaSkillVfx({ skillId: "plain-attack" }), targetMode });
/** On a phone theirs stand in a row above yours, so both teams have somebody on the left, in the middle and on the right. */
const row = (y: number, foe: boolean): VfxAnchorPoint[] => [1 / 6, 1 / 2, 5 / 6].map((x) => ({ x, y, size: 0.33, foe }));
const [THEIRS, YOURS] = [0.31, 0.72];
const placesOf = (points: readonly { x: number; y: number }[]) => points.map(({ x, y }) => [Math.round((x / W) * 6), Math.round((y / H) * 100)]);

test("in rows a blow lands on the foe it is for, wherever in its row that one stands", () => {
  for (const [from, to, dir] of [[YOURS, THEIRS, 1], [THEIRS, YOURS, -1]] as const) {
    for (const origin of row(from, false)) {
      for (const target of row(to, true)) {
        expect(placesOf(resolveStage(W, H, recipe("single-enemy"), origin, [target], dir).T)).toEqual(placesOf([{ x: target.x * W, y: target.y * H }]));
      }
      expect(resolveStage(W, H, recipe("all-enemies"), origin, row(to, true), dir).T).toHaveLength(3);
      expect(resolveStage(W, H, recipe("all-allies"), origin, row(from, false), dir).T).toHaveLength(3);
    }
  }
});

test("without a word about who is a foe, whoever stands on the far half is, as on a laptop", () => {
  const origin = { x: 0.27, y: 0.5 };
  const stage = resolveStage(1440, 680, recipe("all-enemies"), origin, [{ x: 0.3, y: 0.4 }, { x: 0.74, y: 0.5 }], 1);
  expect(stage.foes.map(({ x }) => Math.round(x))).toEqual([1066]);
  expect(stage.friends.map(({ x }) => Math.round(x))).toEqual([432]);
});
