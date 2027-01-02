import { expect, test } from "vitest";
import { aimed } from "../ui-kit/puppet/moves";
import { standInRows, wayTo } from "./FightStage";

const at = (x: number, y: number) => ({ x, y });

test("the stage knows a phone, where the teams stand in rows, from a laptop, where they face each other", () => {
  expect(standInRows([at(65, 334), at(195, 339), at(325, 347)], [at(65, 180), at(195, 175), at(325, 178)], 390)).toBe(true);
  expect(standInRows([at(195, 339)], [at(195, 175)], 390)).toBe(true);
  expect(standInRows([at(569, 444), at(373, 414), at(177, 370)], [at(871, 466), at(1067, 404), at(1263, 370)], 1440)).toBe(false);
  expect(standInRows([], [at(195, 175)], 390)).toBe(false);
});

test("a body goes to whoever it hits, and a mirrored one too", () => {
  expect(wayTo(at(195, 339), at(195, 175), false)).toMatchObject({ y: -1 });
  const left = wayTo(at(195, 339), at(65, 180), false);
  expect(left.x).toBeLessThan(0);
  expect(left.y).toBeLessThan(0);
  // One that looks to the left is drawn mirrored: what is on its left lies ahead of it.
  expect(wayTo(at(325, 175), at(65, 175), true)).toEqual({ x: 1, y: 0 });

  const lunge = { root: { x: 14, lean: 11, tall: 1.01 }, head: { turn: 6 } };
  const up = aimed(lunge, { x: 0, y: -1 });
  expect(up.root).toMatchObject({ x: 0, lean: 0, tall: 1.01 });
  expect(up.root!.y).toBe(-14);
  expect(up.head).toEqual({ turn: 6 });
  // Straight ahead, as on a laptop, nothing changes.
  expect(aimed(lunge, undefined)).toBe(lunge);
  expect(aimed(lunge, { x: 1, y: 0 }).root).toMatchObject({ x: 14, y: 0, lean: 11 });
});
