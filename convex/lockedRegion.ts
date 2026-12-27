import { closestOpenMap } from "../packages/game-rules/src/travel.ts";
import { findMap, findRegion, mapKey } from "../packages/game-rules/src/worldMap.ts";
import type { Id } from "./_generated/dataModel";
import type { MutationCtx } from "./_generated/server";
import { openFight } from "./fightEnd";
import { regionsOpenTo } from "./unlocks";
import { WORLD } from "./world";

/**
 * Moves a player out of a region that has locked, at no cost (D-68, docs/design/world.md section 3.2). A fight that is
 * going is finished first, so this is called when a player loses XP and again when a fight ends. It does nothing for
 * a player who may still be where they are.
 */
export async function leaveLockedRegion(ctx: MutationCtx, playerId: Id<"players">) {
  const player = (await ctx.db.get(playerId))!;
  const isOpen = await regionsOpenTo(ctx, player);
  if (isOpen(findRegion(WORLD, player.position.region)!) || (await openFight(ctx, playerId))) return;
  const to = closestOpenMap(player.position, WORLD, isOpen);
  const key = mapKey(to);
  await ctx.db.patch(playerId, {
    position: { ...to, tile: findMap(WORLD, to).entrance },
    visitedMaps: player.visitedMaps.includes(key) ? player.visitedMaps : [...player.visitedMaps, key],
  });
}
