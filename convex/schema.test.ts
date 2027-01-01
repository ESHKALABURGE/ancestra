import type { WithoutSystemFields } from "convex/server";
import { expect, test } from "vitest";
import type { ActivityLog, Creature, DayCount, Encounter, Objection, Player, PlayerDay, SavedError } from "../packages/contracts/src/index.ts";
import type { Doc, TableNames } from "./_generated/dataModel";
import type { SavedBattle } from "./battleShape";
import type { SavedCaptureAttempt } from "./captureShape";
import type { Challenge } from "./challengeShape";
import type { Draft } from "./draftShape";
import type { Egg } from "./eggShape";
import type { Match } from "./matchShape";
import type { Heartbeat, Presence } from "./presenceShape";
import type { Tournament } from "./tournamentShape";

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
  dayCounts: Matches<Saved<"dayCounts">, DayCount>;
  objections: Matches<Saved<"objections">, Objection>;
  // The database cannot say "no parents or two", so the parents are compared one id at a time.
  creatures: Matches<Omit<Saved<"creatures">, "parentIds">, Omit<Creature, "parentIds">>;
  creatureParents: Matches<{ id: Saved<"creatures">["parentIds"][number] }, { id: Creature["parentIds"][number] }>;
  // The agreed shapes have no egg yet, so the table is compared with its stand-in in convex/eggShape.ts.
  eggs: Matches<Omit<Saved<"eggs">, "parentIds">, Omit<Egg, "parentIds">>;
  eggParents: Matches<{ id: Saved<"eggs">["parentIds"][number] }, { id: Egg["parentIds"][number] }>;
  // The agreed shapes have no echo yet, so the table is compared with what it has to hold.
  echoes: Matches<Saved<"echoes">, { ownerId: string; encounterId: string; eggsLeft: number }>;
  // The agreed shapes have no picture of a player, because only the page that shows it reads it.
  faces: Matches<Saved<"faces">, { playerId: string; picture: ArrayBuffer; addedAt: number }>;
  // The agreed shapes have nothing on what a player has been told, because only the server asks.
  toldEndings: Matches<Saved<"toldEndings">, { playerId: string; ids: string[] }>;
  // The agreed shapes have nothing on who is online yet, so both tables are compared with convex/presenceShape.ts.
  presence: Matches<Saved<"presence">, Presence>;
  heartbeats: Matches<Saved<"heartbeats">, Heartbeat>;
  // The agreed shapes have no challenge yet, so the table is compared with its stand-in in convex/challengeShape.ts.
  challenges: Matches<Saved<"challenges">, Challenge>;
  // The agreed shapes have no draft yet, so the table is compared with its stand-in in convex/draftShape.ts.
  drafts: Matches<Saved<"drafts">, Draft>;
  // The agreed shapes have no live match yet, so the table is compared with its stand-in in convex/matchShape.ts.
  matches: Matches<Saved<"matches">, Match>;
  // The agreed shapes have no tournament yet, so the table is compared with its stand-in in convex/tournamentShape.ts.
  tournaments: Matches<Saved<"tournaments">, Tournament>;
  encounters: Matches<Saved<"encounters">, Encounter>;
  // The agreed shapes have no battle in progress yet, so the table is compared with its stand-in in convex/battleShape.ts.
  battles: Matches<Saved<"battles">, SavedBattle>;
  // The agreed shapes have no capture try yet, so the table is compared with its stand-in in convex/captureShape.ts.
  captureAttempts: Matches<Saved<"captureAttempts">, SavedCaptureAttempt>;
  errors: Matches<Saved<"errors">, SavedError>;
} = {
  players: true,
  playerDays: true,
  activityLogs: true,
  dayCounts: true,
  objections: true,
  creatures: true,
  creatureParents: true,
  eggs: true,
  eggParents: true,
  toldEndings: true,
  echoes: true,
  faces: true,
  presence: true,
  heartbeats: true,
  challenges: true,
  drafts: true,
  matches: true,
  tournaments: true,
  encounters: true,
  battles: true,
  captureAttempts: true,
  errors: true,
};

test("every saved table matches its agreed shape", () => {
  expect(Object.values(inStep)).not.toContain(false);
});
