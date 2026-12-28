import { z } from "zod";
import { rewardSchema } from "./realLife.ts";

const price = z.number().int().positive();

/**
 * content/economy.json: every XP and energy amount in the game (D-47). The amounts are Jasper's.
 * Only the part the server reads is checked here. The rest of the file is let through as it is.
 */
export const economySchema = z
  .looseObject({
    energyScale: z.looseObject({ typicalActiveDayBenchmark: price }),
    /** The step and running costs again, written as moves. Optional, because `energyCosts` is their home. */
    worldMovement: z.looseObject({ movesPerEnergy: z.number().positive(), runAwayMoves: z.number().positive() }).optional(),
    /** What each real-life task pays, by task id. The content check ties it to content/skills/. Optional until the server reads it (#502). */
    taskRewards: z.record(z.string(), rewardSchema).optional(),
    energyCosts: z.looseObject({
      walkStep: price,
      runAway: price,
      fastTravelPerMap: price,
      /** The first boost, then the second, then the third. Each costs more than the last. */
      captureBoosts: z
        .array(price)
        .refine((prices) => prices.every((one, index) => index === 0 || one > prices[index - 1]), "each boost must cost more than the one before it"),
      breedingEgg: price,
      bossAttempt: price,
      pvpWagerCapPerMatch: price,
      pvpWagerCapPerDay: price,
    }),
  })
  .superRefine(({ energyScale, worldMovement, energyCosts }, ctx) => {
    const day = energyScale.typicalActiveDayBenchmark;
    for (const [name, cost] of Object.entries(energyCosts)) {
      if (typeof cost === "number" && cost >= day) {
        ctx.addIssue({ code: "custom", path: ["energyCosts", name], message: `must be less than one day's energy, which is ${day} (D-10)` });
      }
    }
    if (!worldMovement) return;
    const { movesPerEnergy, runAwayMoves } = worldMovement;
    if (movesPerEnergy * energyCosts.walkStep !== 1 || runAwayMoves * energyCosts.walkStep !== energyCosts.runAway) {
      ctx.addIssue({ code: "custom", path: ["worldMovement"], message: "must say the same as energyCosts.walkStep and energyCosts.runAway" });
    }
  });
export type Economy = z.infer<typeof economySchema>;
