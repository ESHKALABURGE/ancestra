import { ConvexError } from "convex/values";
import { LIFE_SKILL_IDS, type Region } from "../packages/contracts/src/index.ts";
import { totalLevel } from "../packages/game-rules/src/levels.ts";
import type { Doc } from "./_generated/dataModel";
import { query, type QueryCtx } from "./_generated/server";
import { findPlayer } from "./session";
import { UNLOCKS, type UnlockId } from "./standIns";

/** Worked out from XP every time and never saved, so losing XP locks things again by itself (D-14). */
export async function totalLevelOf(ctx: QueryCtx, player: Doc<"players">): Promise<number> {
  const rows = await ctx.db
    .query("playerLifeSkills")
    .withIndex("by_player_skill", (q) => q.eq("playerId", player._id))
    .collect();
  return totalLevel(rows.map((row) => row.xp), LIFE_SKILL_IDS.length);
}

/** Whether a player has the level for an unlock now. For what simply does not happen yet, like meeting rare creatures. */
export async function hasUnlock(ctx: QueryCtx, player: Doc<"players">, id: UnlockId): Promise<boolean> {
  return (await totalLevelOf(ctx, player)) >= UNLOCKS[id].level;
}

/** Call this first in anything a player does that is unlocked by total level, for example starting to breed. */
export async function requireUnlock(ctx: QueryCtx, player: Doc<"players">, id: UnlockId) {
  const { name, level } = UNLOCKS[id];
  if (!(await hasUnlock(ctx, player, id))) throw new ConvexError(`${name} opens at total level ${level}.`);
}

const levelFor = (unlockId: string): number => {
  if (!Object.hasOwn(UNLOCKS, unlockId)) throw new Error(`No unlock level is set for "${unlockId}"`);
  return UNLOCKS[unlockId as UnlockId].level;
};

/** Which regions this player may enter: the open ones, and gated ones once both the boss and the level are done (D-32). */
export async function regionsOpenTo(ctx: QueryCtx, player: Doc<"players">) {
  const level = await totalLevelOf(ctx, player);
  return ({ access }: Region) =>
    access.kind === "open" || (player.bossesBeaten.includes(access.bossRef) && level >= levelFor(access.unlockId));
}

/** What a player still sees before a gated region. Null for one that was never locked. */
export const gateOf = ({ access }: Region, player: Doc<"players">) =>
  access.kind === "open"
    ? null
    : { level: levelFor(access.unlockId), bossBeaten: player.bossesBeaten.includes(access.bossRef) };

/** Everything total level unlocks, and whether this player has the level for it. */
export const list = query({
  args: {},
  handler: async (ctx) => {
    const player = await findPlayer(ctx);
    if (!player) return null;
    const total = await totalLevelOf(ctx, player);
    return {
      total,
      unlocks: Object.entries(UNLOCKS).map(([id, unlock]) => ({ id, ...unlock, reached: total >= unlock.level })),
    };
  },
});
