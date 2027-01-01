import { z } from "zod";
import { BODY_PARTS } from "./creatures.ts";
import { rewardSchema } from "./realLife.ts";

const price = z.number().int().positive();
/** An amount inside a price: it ends in 0 or 5, so what is added up does too. */
const part = z.number().int().min(0).multipleOf(5);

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
 * content/economy.json: every XP and energy amount in the game (D-47).
 * Only the part the server reads is checked here. The rest of the file is let through as it is.
 */
export const economySchema = z
  .looseObject({
    levelCurve: z.looseObject({ levels }),
    energyScale: z.looseObject({ typicalActiveDayBenchmark: price }),
    /** The step and running costs again, written as moves. Optional, because `energyCosts` is their home. */
    worldMovement: z.looseObject({ movesPerEnergy: z.number().positive(), runAwayMoves: z.number().positive() }).optional(),
    /** What each real-life task pays, by task id. The content check ties it to content/skills/. */
    taskRewards: z.record(z.string(), rewardSchema),
    /** The XP of each quest, by quest id. A quest never pays energy (D-52), so there is no place for it here. */
    questRewards: z.record(z.string(), price),
    energyCosts: z.looseObject({
      walkStep: price,
      runAway: price,
      fastTravelPerMap: price,
      /** One try at a creature, before any boost (docs/design/capture.md section 7). It always costs something. */
      captureTry: z.looseObject({
        start: part.min(5),
        /** What is added for 0 new skills, for 1, and so on up to all of a creature's parts. Never less for more. */
        byNewSkills: z
          .array(part)
          .length(BODY_PARTS.length + 1)
          .refine((added) => added.every((one, index) => index === 0 || one >= added[index - 1]), "more new skills can never cost less"),
        perRareSkill: part,
      }),
      /** The first boost, then the second, then the third. Each costs more than the last. */
      captureBoosts: z
        .array(price)
        .refine((prices) => prices.every((one, index) => index === 0 || one > prices[index - 1]), "each boost must cost more than the one before it"),
      breedingEgg: price,
      bossAttempt: price,
      pvpWagerCapPerMatch: price,
      pvpWagerCapPerDay: price,
    }),
    /** What the energy button of the test tools gives. It works only while the game is being tried out (convex/testTools.ts). */
    testTools: z.looseObject({ energyPerPress: price }),
    /** The total level that opens each thing (docs/decisions/2026-12-27-total-level-unlocks.md). */
    totalLevelUnlocks: z
      .looseObject({
        startingTotalLevel: price,
        maxTotalLevel: price,
        breeding: price,
        firstLockedRegion: price,
        /** The awakened boss, which stands in the locked region. */
        awakenedBoss: price,
        /** For each region with rare skills, the total level of each step in which they open there. */
        rareSkillSteps: z.record(z.string(), z.array(price).min(1)),
        /** The server always asks for the boss as well (D-32), so the file may not say anything else. */
        firstLockedRegionRequiresBossWin: z.literal(true),
      })
      .superRefine((unlocks, ctx) => {
        const { breeding, firstLockedRegion, awakenedBoss, rareSkillSteps } = unlocks;
        const levels: [path: (string | number)[], level: number][] = [
          [["breeding"], breeding],
          [["firstLockedRegion"], firstLockedRegion],
          [["awakenedBoss"], awakenedBoss],
          ...Object.entries(rareSkillSteps).flatMap(([region, steps]) => steps.map((level, step): [(string | number)[], number] => [["rareSkillSteps", region, step], level])),
        ];
        for (const [path, level] of levels) {
          if (level > unlocks.startingTotalLevel && level <= unlocks.maxTotalLevel) continue;
          const message = `must be above ${unlocks.startingTotalLevel}, where every player starts, and no more than ${unlocks.maxTotalLevel}`;
          ctx.addIssue({ code: "custom", path, message });
        }
        for (const [region, steps] of Object.entries(rareSkillSteps)) {
          if (steps.every((level, step) => step === 0 || level > steps[step - 1])) continue;
          ctx.addIssue({ code: "custom", path: ["rareSkillSteps", region], message: "each step must open at a higher total level than the one before it" });
        }
      }),
  })
  .superRefine(({ energyScale, worldMovement, energyCosts }, ctx) => {
    const day = energyScale.typicalActiveDayBenchmark;
    for (const [name, cost] of Object.entries(energyCosts)) {
      if (typeof cost === "number" && cost >= day) {
        ctx.addIssue({ code: "custom", path: ["energyCosts", name], message: `must be less than one day's energy, which is ${day} (D-10)` });
      }
    }
    const { captureTry, captureBoosts } = energyCosts;
    const dearestTry = captureTry.start + Math.max(...captureTry.byNewSkills) + BODY_PARTS.length * captureTry.perRareSkill + captureBoosts.reduce((sum, one) => sum + one, 0);
    if (dearestTry >= day) {
      ctx.addIssue({ code: "custom", path: ["energyCosts", "captureTry"], message: `with every boost must be less than one day's energy, which is ${day} (D-10)` });
    }
    if (!worldMovement) return;
    const { movesPerEnergy, runAwayMoves } = worldMovement;
    if (movesPerEnergy * energyCosts.walkStep !== 1 || runAwayMoves * energyCosts.walkStep !== energyCosts.runAway) {
      ctx.addIssue({ code: "custom", path: ["worldMovement"], message: "must say the same as energyCosts.walkStep and energyCosts.runAway" });
    }
  });
export type Economy = z.infer<typeof economySchema>;
