import { getAuthUserId } from "@convex-dev/auth/server";
import { ConvexError, v } from "convex/values";
import { playerSchema } from "../packages/contracts/src/index.ts";
import { gameDay, nextReset } from "../packages/game-rules/src/day.ts";
import { mapKey } from "../packages/game-rules/src/worldMap.ts";
import { internalMutation, mutation, query } from "./_generated/server";
import { BLANK, HIDDEN_CHARACTERS, NOT_ALLOWED } from "./creatures";
import { knownTo } from "./discovery";
import { checkMayJoin, joining as howToJoin, type Joining } from "./invites";
import { pictureLinks, skillsOn } from "./pictures";
import { asOfToday, findPlayer, requireUserId } from "./session";
import { newStarter } from "./starter";
import { openWorld, starterClasses, startPosition } from "./theWorld";
import { totalLevelOf } from "./unlocks";

/** What the screens are told about the player who is asking. */
export interface Me {
  displayName: string;
  day: string;
  energy: number;
  /** How much of it is from the day before, and ends at `resetsAt`. */
  energyEndsToday: number;
  /** When their next day begins (#528). The screen only counts down to it. */
  resetsAt: number;
  totalLevel: number;
  /**
   * The server's time and the player's own time zone, for showing the time whatever the clock of the device says. Always
   * sent, and optional only so that older screens still fit.
   */
  now?: number;
  timeZone?: string;
}

/** The signed-in player, as the screens show them. */
export const me = query({
  args: {},
  handler: async (ctx): Promise<Me | null> => {
    const saved = await findPlayer(ctx);
    if (!saved) return null;
    const now = Date.now();
    const { displayName, day, energy, energyEndsToday = 0, timeZone, resetTime } = asOfToday(saved, now);
    const resetsAt = nextReset(now, timeZone, resetTime, day);
    return { displayName, day, energy, energyEndsToday, resetsAt, now, timeZone, totalLevel: await totalLevelOf(ctx, saved) };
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

/** The classes a new player can pick their first creature from (#48). */
export const starterChoices = query({
  args: {},
  handler: async () => {
    await openWorld();
    return starterClasses().map(({ id, name, theme }) => ({ id, name, theme }));
  },
});

/** Whether somebody who has no player yet needs the invite code (#529). It never says what the code is. */
export const joining = query({
  args: {},
  handler: async (ctx): Promise<Joining | null> => ((await getAuthUserId(ctx)) && !(await findPlayer(ctx)) ? howToJoin() : null),
});

/**
 * Makes the player for a new login. Each login has exactly one, and the server checks the invite code first. Its reset time is chosen here, once (D-78), and so is the
 * class of its first creature (#48). The browser sends only the class; the creature is drawn here and sent back to be shown.
 */
export const create = mutation({
  args: { displayName: v.string(), resetTime: v.string(), timeZone: v.string(), classId: v.string(), inviteCode: v.optional(v.string()) },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);
    if (await findPlayer(ctx)) throw new ConvexError("You already have a player.");
    checkMayJoin(args.inviteCode);
    const displayName = args.displayName.trim();
    // The same as for a creature's name: nothing that cannot be seen, and nothing that turns the words after it around.
    if (NOT_ALLOWED.test(displayName)) throw new ConvexError(HIDDEN_CHARACTERS);
    if (displayName.replace(BLANK, "").length < 1 || displayName.length > 24) throw new ConvexError("Use a name of 1 to 24 letters.");
    const day = dayFor(args.resetTime, args.timeZone);
    const starter = newStarter(args.classId, Math.random);
    if (!starter) throw new ConvexError("Pick a class for your first creature.");
    const { genes } = starter;
    const createdAt = Date.now();
    const playerId = await ctx.db.insert("players", {
      userId,
      displayName,
      resetTime: args.resetTime,
      timeZone: args.timeZone,
      day,
      energy: 0,
      quietMovesLeft: 0,
      position: startPosition(),
      visitedMaps: [mapKey(startPosition())],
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
      regionIds: [],
      breedCount: 0,
      createdAt,
    });
    await ctx.db.patch(playerId, { teamIds: [starterId] });
    const player = (await ctx.db.get(playerId))!;
    return starter.shownWith(await pictureLinks(player, skillsOn([{ genes }]), await knownTo(ctx, player)));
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
