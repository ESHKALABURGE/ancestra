import { expect, test } from "vitest";
import { gameDay } from "./day.ts";

const manila = (time: string) => Date.parse(`2026-12-27T${time}:00+08:00`);

test("a player's day turns over at their own reset time, not at midnight", () => {
  expect(gameDay(manila("02:59"), "Asia/Manila", "03:00")).toBe("2026-12-26");
  expect(gameDay(manila("03:00"), "Asia/Manila", "03:00")).toBe("2026-12-27");
  expect(gameDay(manila("00:00"), "Asia/Manila", "00:00")).toBe("2026-12-27");
});

test("the same moment can be a different day for players in different places", () => {
  expect(gameDay(manila("03:00"), "America/Los_Angeles", "03:00")).toBe("2026-12-26");
});
