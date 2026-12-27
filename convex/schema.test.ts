import type { WithoutSystemFields } from "convex/server";
import { expect, test } from "vitest";
import type { ActivityLog, Creature, Encounter, Player, PlayerDay } from "../packages/contracts/src/index.ts";
import type { Doc, TableNames } from "./_generated/dataModel";

type Saved<T extends TableNames> = WithoutSystemFields<Doc<T>>;
// True only when a saved row fits the agreed shape and has exactly the same fields.
type Matches<Row, Contract> = Row extends Contract
  ? [Exclude<keyof Contract, keyof Row>, Exclude<keyof Row, keyof Contract>] extends [never, never]
    ? true
    : false
  : false;

// If a line here stops type checking, a table and its agreed shape have drifted apart.
const inStep: {
  players: Matches<Omit<Saved<"players">, "userId">, Player>;
  playerDays: Matches<Saved<"playerDays">, PlayerDay>;
  activityLogs: Matches<Saved<"activityLogs">, ActivityLog>;
  encounters: Matches<Saved<"encounters">, Encounter>;
  // A table cannot say "none or exactly two", so the parents are left out here.
  creatures: Matches<Omit<Saved<"creatures">, "parentIds">, Omit<Creature, "parentIds">>;
} = { players: true, playerDays: true, activityLogs: true, encounters: true, creatures: true };

test("every saved table matches its agreed shape", () => {
  expect(Object.values(inStep)).not.toContain(false);
});
