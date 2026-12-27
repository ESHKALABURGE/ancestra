import { z } from "zod";

const price = z.number().int().positive();

/** Level by level: the XP to the next one, and all the XP it takes to get there from the start. */
const levels = z
  .array(z.object({ level: z.number().int(), xpToNext: price.nullable(), cumulativeXp: z.number().int().min(0) }))
  .min(1)
  .superRefine((rows, ctx) => {
    let total = 0;
    rows.forEach((row, index) => {
      const last = index === rows.length - 1;
      const problem =
        row.level !== index + 1
          ? `must be level ${index + 1}`
          : row.cumulativeXp !== total
            ? `cumulativeXp must be ${total}, the sum of the levels before it`
            : (row.xpToNext === null) !== last
              ? "only the last level has no next one"
              : null;
      if (problem) ctx.addIssue({ code: "custom", path: [index], message: problem });
      total += row.xpToNext ?? 0;
    });
  });

/**
 * content/economy.json: every XP and energy amount in the game (D-47). The amounts are Jasper's.
 * Only the part the server reads is checked here. The rest of the file is let through as it is.
 */
export const economySchema = z
  .looseObject({
    levelCurve: z.looseObject({ levels }),
    energyScale: z.looseObject({ typicalActiveDayBenchmark: price }),
    /** The step and running costs again, written as moves. Optional, because `energyCosts` is their home. */
    worldMovement: z.looseObject({ movesPerEnergy: z.number().positive(), runAwayMoves: z.number().positive() }).optional(),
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
