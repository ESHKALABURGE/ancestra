import { ConvexError, v } from "convex/values";
import { LARGEST_TEAM, SMALLEST_TEAM } from "../packages/game-rules/src/battle/battle.ts";
import type { Doc, Id } from "./_generated/dataModel";
import { mutation, type QueryCtx } from "./_generated/server";
import { creatureLocks } from "./creatureLock";
import { playerForChange } from "./session";

/** "1 creature", "3 creatures". */
const creatures = (count: number) => `${count} ${count === 1 ? "creature" : "creatures"}`;

/** A creature can be in a player's team only while it is theirs and they have not released it. */
const canBeInTeam = (creature: Doc<"creatures">, player: Doc<"players">) =>
  creature.ownerId === player._id && creature.releasedAt === undefined;

/**
 * The player's team as saved creatures, in the order they chose.
 *
 * This is the one way to read a team: the battle and PvP cards read it through here and never from
 * `player.teamIds` themselves. A creature that has been released, is no longer theirs or no longer exists is
 * left out, so a team can come back shorter than it was saved, or empty. Nothing is changed in the database;
 * the saved list is put right the next time the player chooses a team.
 *
 * A creature that is locked is still in the list, because a fight that is going keeps it. `usableTeamOf` in
 * convex/creatureLock.ts leaves it out, and is what a new fight starts with.
 */
export async function teamOf(ctx: Pick<QueryCtx, "db">, player: Doc<"players">): Promise<Doc<"creatures">[]> {
  const rows = await Promise.all(
    player.teamIds.map((id) => {
      const creatureId = ctx.db.normalizeId("creatures", id);
      return creatureId ? ctx.db.get(creatureId) : null;
    }),
  );
  return rows.filter((row) => row !== null && canBeInTeam(row, player)) as Doc<"creatures">[];
}

/**
 * Sets the signed-in player's team: one to three of their own creatures, in order (D-45). The whole list is
 * sent each time and replaces the team saved before. The browser only says which creatures; everything is
 * checked here.
 */
export const choose = mutation({
  args: { creatureIds: v.array(v.string()) },
  handler: async (ctx, { creatureIds }) => {
    const player = await playerForChange(ctx);
    if (creatureIds.length < SMALLEST_TEAM) throw new ConvexError(`A team needs at least ${creatures(SMALLEST_TEAM)}.`);
    if (creatureIds.length > LARGEST_TEAM) throw new ConvexError(`A team can have at most ${creatures(LARGEST_TEAM)}.`);

    const lockOf = await creatureLocks(ctx, player);
    const teamIds: Id<"creatures">[] = [];
    for (const id of creatureIds) {
      const creatureId = ctx.db.normalizeId("creatures", id);
      const creature = creatureId && (await ctx.db.get(creatureId));
      if (!creature) throw new ConvexError("That creature does not exist.");
      if (creature.ownerId !== player._id) throw new ConvexError("You can only put your own creatures in your team.");
      if (creature.releasedAt !== undefined) {
        throw new ConvexError("You have released that creature, so it cannot be in your team.");
      }
      const locked = lockOf(creature);
      if (locked) throw new ConvexError(locked);
      if (teamIds.includes(creature._id)) throw new ConvexError("A creature can only be in your team once.");
      teamIds.push(creature._id);
    }
    await ctx.db.patch(player._id, { teamIds });
  },
});
