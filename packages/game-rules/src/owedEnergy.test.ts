import { expect, test } from "vitest";
import { owedByRemoving } from "./owedEnergy.ts";

test("only the part that was spent is owed", () => {
  expect(owedByRemoving(20, { owed: 0, earned: 20, spent: 20 })).toBe(20);
  expect(owedByRemoving(20, { owed: 0, earned: 20, spent: 5 })).toBe(5);
  expect(owedByRemoving(20, { owed: 0, earned: 20, spent: 0 })).toBe(0);
  expect(owedByRemoving(20, { owed: 0, earned: 60, spent: 30 })).toBe(0); // the other tasks still cover it
});

test("removing a second task from the same day never charges twice", () => {
  expect(owedByRemoving(20, { owed: 0, earned: 40, spent: 30 })).toBe(10);
  expect(owedByRemoving(20, { owed: 0, earned: 20, spent: 30 })).toBe(20); // 30 in all, exactly what was spent
});

test("removing the task that paid off a debt brings the debt back", () => {
  expect(owedByRemoving(20, { owed: 20, earned: 20, spent: 0 })).toBe(20);
});
