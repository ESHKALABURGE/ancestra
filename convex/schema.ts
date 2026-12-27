import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

// The saved half of packages/contracts. convex/schema.test.ts fails to type check if the two drift apart.
const cell = v.object({ x: v.number(), y: v.number() });
const position = v.object({ region: cell, map: cell, tile: cell });
const lifeSkillId = v.union(
  v.literal("running"),
  v.literal("tennis"),
  v.literal("golf"),
  v.literal("survival"),
  v.literal("cooking"),
);
// One gene: which skill it is, and how far it is towards EX (D-65).
const gene = v.object({ skillId: v.string(), ex: v.boolean(), exPoints: v.number() });

export default defineSchema({
  // One row per login. Everything about the login itself is kept by the login service.
  users: defineTable({}),

  players: defineTable({
    userId: v.id("users"),
    displayName: v.string(),
    resetTime: v.string(),
    timeZone: v.string(),
    day: v.string(),
    energy: v.number(),
    movesLeft: v.number(),
    quietMovesLeft: v.number(),
    position,
    visitedMaps: v.array(v.string()),
    bossesBeaten: v.array(v.string()),
    discovered: v.array(v.object({ skillId: v.string(), ex: v.boolean() })),
    teamIds: v.array(v.string()),
    createdAt: v.number(),
  }).index("by_user", ["userId"]),

  playerDays: defineTable({
    playerId: v.id("players"),
    day: v.string(),
    energyEarned: v.number(),
    energySpent: v.number(),
  }).index("by_player_day", ["playerId", "day"]),

  // XP per life skill. Levels are worked out from XP and never saved.
  playerLifeSkills: defineTable({
    playerId: v.id("players"),
    lifeSkillId,
    xp: v.number(),
  }).index("by_player_skill", ["playerId", "lifeSkillId"]),

  activityLogs: defineTable({
    playerId: v.id("players"),
    taskId: v.string(),
    lifeSkillId,
    rhythm: v.union(v.literal("daily"), v.literal("weekly"), v.literal("monthly")),
    day: v.string(),
    period: v.string(),
    xp: v.number(),
    energy: v.number(),
    loggedAt: v.number(),
    removedAt: v.optional(v.number()),
  }).index("by_player_task_period", ["playerId", "taskId", "period"]),

  // One creature a player owns. Its class, purity and stats are worked out from its genes and never saved (D-22).
  creatures: defineTable({
    ownerId: v.id("players"),
    genes: v.object({ crown: gene, eyes: gene, arms: gene, mantle: gene, tail: gene }),
    origin: v.union(v.literal("starter"), v.literal("captured"), v.literal("bred")),
    // Both parents of a bred creature, and empty for any other. The database cannot say "none or two",
    // so whatever saves a creature checks it against creatureSchema first.
    parentIds: v.array(v.id("creatures")),
    breedCount: v.number(),
    createdAt: v.number(),
    // Set when the player lets it go. The row is kept, so its offspring still know their parent.
    releasedAt: v.optional(v.number()),
  }).index("by_owner", ["ownerId"]),

  // One egg in one of a player's nests (docs/design/breeding-ex.md section 3.3). The row is removed when the
  // player collects the creature that hatched from it. Its shape is the stand-in in convex/eggShape.ts.
  eggs: defineTable({
    ownerId: v.id("players"),
    nest: v.number(),
    // Always both parents. The database cannot say "exactly two", so whatever saves an egg checks it against
    // eggSchema first.
    parentIds: v.array(v.id("creatures")),
    // The skill the offspring will carry on each part, worked out when breeding starts and never changed.
    genes: v.object({ crown: v.string(), eyes: v.string(), arms: v.string(), mantle: v.string(), tail: v.string() }),
    seed: v.number(),
    hatchesAt: v.number(),
  }).index("by_owner", ["ownerId"]),

  // One battle the server holds for one fight (card #103). It is kept after the fight ends, for the capture and
  // EX steps. How the fight ended is on the fight's own row in `encounters`, never here. Its shape is the
  // stand-in in convex/battleShape.ts.
  battles: defineTable({
    encounterId: v.id("encounters"),
    playerId: v.id("players"),
    wild: v.array(
      v.object({
        id: v.string(),
        genes: v.object({ crown: gene, eyes: gene, arms: gene, mantle: gene, tail: gene }),
        style: v.union(v.literal("hunter"), v.literal("guardian"), v.literal("disruptor"), v.literal("erratic")),
      }),
    ),
    sharpness: v.number(),
    // In a boss fight (card #115), the id of the one creature in `wild` that is the boss. Left out for a wild fight.
    bossId: v.optional(v.string()),
    // The battle and what has happened in it, as the battle rules hand them back. Their shapes have one home,
    // packages/game-rules/src/battle/state.ts, so the database keeps them whole.
    battle: v.any(),
    events: v.array(v.any()),
    randomDraws: v.number(),
    // What a won fight gave the team's genes toward EX (card #59). Left out until the fight is won.
    exAwards: v.optional(
      v.array(
        v.object({
          creatureId: v.id("creatures"),
          part: v.union(v.literal("crown"), v.literal("eyes"), v.literal("arms"), v.literal("mantle"), v.literal("tail")),
          skillId: v.string(),
          points: v.number(),
          exPoints: v.number(),
          exPointsNeeded: v.number(),
          becameEx: v.boolean(),
        }),
      ),
    ),
  })
    .index("by_encounter", ["encounterId"])
    .index("by_player", ["playerId"]),

  // One try at capturing one wild creature of a won fight (card #54). A wild creature with a row here has had
  // its one roll. Its shape is the stand-in in convex/captureShape.ts.
  captureAttempts: defineTable({
    encounterId: v.id("encounters"),
    playerId: v.id("players"),
    // The wild creature's id inside the battle, as `wild` on the saved battle names it.
    wildId: v.string(),
    boosts: v.number(),
    energySpent: v.number(),
    caught: v.boolean(),
    // The creature it became. Set when the capture succeeded, and only then.
    creatureId: v.optional(v.id("creatures")),
    triedAt: v.number(),
  }).index("by_encounter_wild", ["encounterId", "wildId"]),

  encounters: defineTable({
    playerId: v.id("players"),
    kind: v.union(v.literal("wild"), v.literal("boss")),
    encounterRef: v.string(),
    position,
    teamIds: v.array(v.string()),
    seed: v.number(),
    startedAt: v.number(),
    outcome: v.optional(
      v.object({
        result: v.union(v.literal("win"), v.literal("loss"), v.literal("fled")),
        endedBy: v.union(v.literal("played"), v.literal("reset")),
        endedAt: v.number(),
      }),
    ),
  }).index("by_player_outcome", ["playerId", "outcome"]),
});
