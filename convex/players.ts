import { ConvexError, v } from "convex/values";
import { playerSchema } from "../packages/contracts/src/index.ts";
import { gameDay } from "../packages/game-rules/src/day.ts";
import { mapKey } from "../packages/game-rules/src/worldMap.ts";
import { internalMutation, mutation, query } from "./_generated/server";
import { asOfToday, findPlayer, requireUserId } from "./session";
import { starterGenes } from "./starter";
import { totalLevelOf } from "./unlocks";
import { START } from "./world";

/** The signed-in player, as the screens show them. */
export const me = query({
  args: {},
  handler: async (ctx) => {
    const saved = await findPlayer(ctx);
    if (!saved) return null;
    const { displayName, day, energy } = asOfToday(saved, Date.now());
    return { displayName, day, energy, totalLevel: await totalLevelOf(ctx, saved) };
  },
});

/** The player's own day right now, or a refusal if the time or the time zone makes no sense. */
function dayFor(resetTime: string, timeZone: string) {
  if (!playerSchema.shape.resetTime.safeParse(resetTime).success) {
    throw new ConvexError("Choose a reset time, for example 03:00.");
  }
  try {
    return gameDay(Date.now(), timeZone, resetTime);
  } catch {
    throw new ConvexError("That time zone is not known.");
  }
}

/** Makes the player for a new login. Each login has exactly one, and its reset time is chosen here, once (D-78). */
export const create = mutation({
  args: { displayName: v.string(), resetTime: v.string(), timeZone: v.string() },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);
    if (await findPlayer(ctx)) throw new ConvexError("You already have a player.");
    const displayName = args.displayName.trim();
    if (displayName.length < 1 || displayName.length > 24) throw new ConvexError("Use a name of 1 to 24 letters.");
    const day = dayFor(args.resetTime, args.timeZone);
    const genes = starterGenes();
    const createdAt = Date.now();
    const playerId = await ctx.db.insert("players", {
      userId,
      displayName,
      resetTime: args.resetTime,
      timeZone: args.timeZone,
      day,
      energy: 0,
      movesLeft: 0,
      quietMovesLeft: 0,
      position: START,
      visitedMaps: [mapKey(START)],
      bossesBeaten: [],
      // Owning a creature is one way to discover its skills (D-75).
      discovered: Object.values(genes).map(({ skillId }) => ({ skillId, ex: false })),
      teamIds: [],
      createdAt,
    });
    // One creature to begin with (D-30), already in the team.
    const starterId = await ctx.db.insert("creatures", {
      ownerId: playerId,
      genes,
      origin: "starter",
      parentIds: [],
      breedCount: 0,
      createdAt,
    });
    await ctx.db.patch(playerId, { teamIds: [starterId] });
  },
});

/**
 * Corrects a player's reset time by hand. Only Kristian can run it, from the Convex dashboard (docs/design/world.md
 * section 4). The player's current day never changes here, so a correction alone never clears or refills anything.
 */
export const correctResetTime = internalMutation({
  args: { playerId: v.id("players"), resetTime: v.string(), timeZone: v.string() },
  handler: async (ctx, { playerId, resetTime, timeZone }) => {
    const player = await ctx.db.get(playerId);
    if (!player) throw new ConvexError("There is no such player.");
    const day = dayFor(resetTime, timeZone);
    // A later day would give this player a second reset straight away.
    if (day > player.day && player.day === gameDay(Date.now(), player.timeZone, player.resetTime)) {
      throw new ConvexError("That would give a second reset today. Try again after their next reset.");
    }
    await ctx.db.patch(playerId, { resetTime, timeZone });
  },
});
