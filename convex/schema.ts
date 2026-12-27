import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

// The saved half of packages/contracts. convex/schema.test.ts fails to type check if the two drift apart.
const cell = v.object({ x: v.number(), y: v.number() });
const position = v.object({ region: cell, map: cell, tile: cell });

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
});
