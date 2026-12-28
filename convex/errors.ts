import { ConvexError, v } from "convex/values";
import { savedErrorSchema, type SavedError } from "../packages/contracts/src/index.ts";
import { findRegion } from "../packages/game-rules/src/worldMap.ts";
import { components } from "./_generated/api";
import type { Doc } from "./_generated/dataModel";
import { mutation, query, type QueryCtx } from "./_generated/server";
import { ERROR_SETTINGS, errorReaders, errorsMayName } from "./errorSettings";
import { openFight } from "./fightEnd";
import { latestMatchOf } from "./matches";
import { findPlayer } from "./session";
import { regionList } from "./theWorld";

// Errors that players ran into, saved so that we can fix them and get back to the player (card #511).
//
// - The browser says what broke. Which player it was, the fight, the place and the time all come from the server.
// - Anyone can call `save` by hand, so whatever does not look like what our own page sends is dropped, and one player
//   can never fill the table.
// - Only the players named in a private setting can read them. Everyone else is told nothing at all.

type Reported = Pick<SavedError, "part" | "page" | "serverFunction" | "kind" | "places" | "requestId" | "siteVersion">;

const LONGEST_WORDS = 400;
const MOST_PLACES = 6;
const fits = (text: string | undefined, shape: RegExp) => (text !== undefined && shape.test(text) ? text : undefined);

/** Keeps only what has the shape our own page sends. */
function tidy(sent: Reported): Reported {
  return {
    part: sent.part,
    page: fits(sent.page, /^[a-z][a-z -]{0,29}$/) ?? "unknown",
    serverFunction: fits(sent.serverFunction, /^[\w/]{1,60}:\w{1,60}$/),
    kind: fits(sent.kind, /^\w{1,40}$/) ?? "Error",
    places: sent.places.filter((place) => /^[\w$.<>() ]{1,80} [\w@./-]{1,80}:\d{1,7}:\d{1,7}$/.test(place)).slice(0, MOST_PLACES),
    requestId: fits(sent.requestId, /^[0-9a-f]{1,32}$/),
    siteVersion: fits(sent.siteVersion, /^[0-9a-f]{7}$/),
  };
}

/** The same thing breaking in the same place. A new version of the website moves the places, so it counts as new. */
const isSame = (a: Reported, b: Reported) =>
  a.part === b.part && a.page === b.page && a.serverFunction === b.serverFunction && a.kind === b.kind && a.places.join() === b.places.join();

/** What was going on: the open fight on the map, or a live match that is not over. */
async function fightIdOf(ctx: QueryCtx, player: Doc<"players">) {
  const fight = await openFight(ctx, player._id);
  if (fight) return fight._id;
  const match = await latestMatchOf(ctx, player._id);
  return match && !match.result ? match._id : undefined;
}

/** Everything that can name a skill or a map. */
async function namesOf(ctx: QueryCtx, { position, teamIds }: Doc<"players">, words: string | undefined): Promise<SavedError["names"]> {
  const { region, map, tile } = position;
  const team = await Promise.all(teamIds.map((id) => ctx.db.normalizeId("creatures", id)).map((id) => id && ctx.db.get(id)));
  return {
    ...(words ? { words: words.slice(0, LONGEST_WORDS) } : {}),
    map: `${findRegion(regionList(), region)?.label ?? "a region that is not there"}, map ${map.x},${map.y}, tile ${tile.x},${tile.y}`,
    skillIds: [...new Set(team.flatMap((creature) => (creature ? Object.values(creature.genes).map((gene) => gene.skillId) : [])))],
  };
}

/** Saves an error the signed-in player ran into. Called by the error page, never by anything a player presses. */
export const save = mutation({
  args: {
    part: v.union(v.literal("server"), v.literal("connection"), v.literal("page")),
    page: v.string(),
    serverFunction: v.optional(v.string()),
    kind: v.string(),
    places: v.array(v.string()),
    requestId: v.optional(v.string()),
    siteVersion: v.optional(v.string()),
    // What the error said. Dropped unless the setting for names is on.
    words: v.optional(v.string()),
  },
  handler: async (ctx, { words, ...sent }): Promise<null> => {
    const player = await findPlayer(ctx);
    if (!player) throw new ConvexError("Please sign in again.");
    const reported = tidy(sent);
    const now = Date.now();
    const mine = await ctx.db
      .query("errors")
      .withIndex("by_player", (q) => q.eq("playerId", player._id))
      .collect();

    const same = mine.find((one) => isSame(one, reported));
    if (same && now - same.lastAt < ERROR_SETTINGS.quietSeconds * 1000) return null;
    const saved = {
      ...reported,
      playerId: player._id,
      fightId: await fightIdOf(ctx, player),
      names: errorsMayName() ? await namesOf(ctx, player, words) : undefined,
      times: (same?.times ?? 0) + 1,
      firstAt: same?.firstAt ?? now,
      lastAt: now,
    };
    savedErrorSchema.parse(saved);
    if (same) {
      await ctx.db.replace(same._id, saved);
      return null;
    }
    const oldestFirst = mine.sort((a, b) => a.lastAt - b.lastAt);
    for (const old of oldestFirst.slice(0, Math.max(0, mine.length + 1 - ERROR_SETTINGS.mostPerPlayer))) await ctx.db.delete(old._id);
    await ctx.db.insert("errors", saved);
    return null;
  },
});

/** Whether whoever is asking is on the list. Names are compared as the login service does it, so "Ana" is "ana". */
async function mayRead(ctx: QueryCtx, player: Doc<"players">): Promise<boolean> {
  for (const username of errorReaders()) {
    if ((await ctx.runQuery(components.authUsername.public.getUserIdByUsername, { username })) === player.userId) return true;
  }
  return false;
}

/** One saved error as the private page shows it. */
export type ShownError = Omit<SavedError, "playerId"> & { id: string; who: string };

/** The latest errors, newest first, for the players on the list. Null for everyone else. */
export const latest = query({
  args: {},
  handler: async (ctx): Promise<ShownError[] | null> => {
    const reader = await findPlayer(ctx);
    if (!reader || !(await mayRead(ctx, reader))) return null;
    const rows = await ctx.db.query("errors").withIndex("by_last").order("desc").take(ERROR_SETTINGS.mostShown);
    return Promise.all(
      rows.map(async ({ _id, _creationTime, playerId, ...error }) => ({
        ...error,
        id: _id,
        who: (await ctx.db.get(playerId))?.displayName ?? "a player who is gone",
      })),
    );
  },
});
