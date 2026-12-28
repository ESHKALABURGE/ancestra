import { expect, test } from "vitest";
import { hasLastLook } from "./lastLook";

const one = (side: string, defeated: boolean) => ({ side, defeated });

test("there is a last look when a whole team is down, not when somebody ran away or gave up", () => {
  expect(hasLastLook([one("player", false), one("wild", true), one("wild", true)])).toBe(true);
  expect(hasLastLook([one("player", true), one("wild", false)])).toBe(true);
  expect(hasLastLook([one("player", true), one("player", false), one("wild", false)])).toBe(false);
  expect(hasLastLook([])).toBe(false);
});
