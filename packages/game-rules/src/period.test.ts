import { expect, test } from "vitest";
import { periodOf } from "./period.ts";

const monday = { weekStartsOn: 1, monthStartsOn: 1 };

test("a daily task reopens every day", () => {
  expect(periodOf("2026-12-27", "daily", monday)).toBe("2026-12-27");
});

test("a weekly task reopens on the day the week starts", () => {
  expect(periodOf("2026-12-27", "weekly", monday)).toBe("2026-12-21"); // a Sunday, still last Monday's week
  expect(periodOf("2026-12-28", "weekly", monday)).toBe("2026-12-28");
  expect(periodOf("2026-12-27", "weekly", { ...monday, weekStartsOn: 0 })).toBe("2026-12-27");
  expect(periodOf("2027-01-02", "weekly", monday)).toBe("2026-12-28"); // a week across New Year is one week
});

test("a monthly task reopens on the day the month starts", () => {
  expect(periodOf("2026-12-31", "monthly", monday)).toBe("2026-12-01");
  expect(periodOf("2027-01-01", "monthly", monday)).toBe("2027-01-01");
  expect(periodOf("2027-01-14", "monthly", { ...monday, monthStartsOn: 15 })).toBe("2026-12-15");
});

test("a quest never reopens", () => {
  expect(periodOf("2026-12-31", "once", monday)).toBe(periodOf("2027-06-01", "once", monday));
});
