import { expect, test } from "vitest";
import { dayToTick } from "./ticking.ts";

test("same day only is one setting", () => {
  expect(dayToTick("2026-12-27", undefined, true)).toBe("2026-12-27");
  expect(dayToTick("2026-12-27", "2026-12-26", true)).toBeNull();
  expect(dayToTick("2026-12-27", "2026-12-26", false)).toBe("2026-12-26");
});

test("a day that has not come yet is always refused", () => {
  expect(dayToTick("2026-12-27", "2026-12-28", false)).toBeNull();
  expect(dayToTick("2026-12-27", "2026-12-28", true)).toBeNull();
});
