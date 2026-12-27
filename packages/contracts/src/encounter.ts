import { z } from "zod";
import { positionSchema } from "./world.ts";

/** The hand-off between the map and the battle (D-67, docs/design/world.md section 2). */
export const encounterKind = z.enum(["wild", "boss"]);
export const encounterResult = z.enum(["win", "loss", "fled"]);
export type EncounterResult = z.infer<typeof encounterResult>;

export const encounterSchema = z.object({
  playerId: z.string(),
  kind: encounterKind,
  /** Which encounter table or boss to use, in content/encounters/. */
  encounterRef: z.string(),
  position: positionSchema,
  /** One to three creatures (D-45). A fight cannot start without any. */
  teamIds: z.array(z.string()).min(1).max(3),
  /** Fixes every dice roll, so an interrupted fight continues exactly as it was. */
  seed: z.number(),
  startedAt: z.number(),
  /** Missing while the fight is still open. */
  outcome: z
    .object({ result: encounterResult, endedBy: z.enum(["played", "reset"]), endedAt: z.number() })
    .optional(),
});
export type Encounter = z.infer<typeof encounterSchema>;
