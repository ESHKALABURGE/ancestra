import type { WithoutSystemFields } from "convex/server";
import { expect, test } from "vitest";
import type { ActivityLog, Creature, Encounter, Player, PlayerDay } from "../packages/contracts/src/index.ts";
import type { Doc, TableNames } from "./_generated/dataModel";
import type { SavedBattle } from "./battleShape";
import type { SavedCaptureAttempt } from "./captureShape";
import type { Egg } from "./eggShape";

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
  // The database cannot say "no parents or two", so the parents are compared one id at a time.
  creatures: Matches<Omit<Saved<"creatures">, "parentIds">, Omit<Creature, "parentIds">>;
  creatureParents: Matches<{ id: Saved<"creatures">["parentIds"][number] }, { id: Creature["parentIds"][number] }>;
  // The agreed shapes have no egg yet, so the table is compared with its stand-in in convex/eggShape.ts.
  eggs: Matches<Omit<Saved<"eggs">, "parentIds">, Omit<Egg, "parentIds">>;
  eggParents: Matches<{ id: Saved<"eggs">["parentIds"][number] }, { id: Egg["parentIds"][number] }>;
  encounters: Matches<Saved<"encounters">, Encounter>;
  // The agreed shapes have no battle in progress yet, so the table is compared with its stand-in in convex/battleShape.ts.
  battles: Matches<Saved<"battles">, SavedBattle>;
  // The agreed shapes have no capture try yet, so the table is compared with its stand-in in convex/captureShape.ts.
  captureAttempts: Matches<Saved<"captureAttempts">, SavedCaptureAttempt>;
} = {
  players: true,
  playerDays: true,
  activityLogs: true,
  creatures: true,
  creatureParents: true,
  eggs: true,
  eggParents: true,
  encounters: true,
  battles: true,
  captureAttempts: true,
};

test("every saved table matches its agreed shape", () => {
  expect(Object.values(inStep)).not.toContain(false);
});
