import { closestOpenMap } from "../packages/game-rules/src/travel.ts";
import { findMap, findRegion, mapKey } from "../packages/game-rules/src/worldMap.ts";
import type { Doc, Id } from "./_generated/dataModel";
import type { MutationCtx, QueryCtx } from "./_generated/server";
import { openFight } from "./fightEnd";
import { REGION_CLOSURE_MS } from "./settings";
import { regionsOpenTo } from "./unlocks";
import { regionList } from "./theWorld";

/**
 * Moves a player out of a region that has locked, at no cost (D-68, docs/design/world.md section 3.2). A fight that is
 * going is finished first, so this is called when a player loses XP and again when a fight ends. It does nothing for
 * a player who may still be where they are.
 */
export async function leaveLockedRegion(ctx: MutationCtx, playerId: Id<"players">) {
  const player = (await ctx.db.get(playerId))!;
  const isOpen = await regionsOpenTo(ctx, player);
  if (isOpen(findRegion(regionList(), player.position.region)!) || (await openFight(ctx, playerId))) return;
  const to = closestOpenMap(player.position, regionList(), isOpen);
  const key = mapKey(to);
  await ctx.db.patch(playerId, {
    position: { ...to, tile: findMap(regionList(), to).entrance },
    visitedMaps: player.visitedMaps.includes(key) ? player.visitedMaps : [...player.visitedMaps, key],
  });
}

/**
 * The region that closes for a day if this player removes this entry, and the map they are moved to: the one they
 * stand in, when removing the entry is what locks it (docs/design/world.md section 3.4). Null when none does.
 * Ask it before the entry is removed. The screen's warning and the removal itself both do, so they always agree.
 */
export async function closureByRemoving(ctx: QueryCtx, player: Doc<"players">, entry: Doc<"activityLogs">) {
  const region = findRegion(regionList(), player.position.region)!;
  const isOpenNow = await regionsOpenTo(ctx, player);
  const staysOpen = await regionsOpenTo(ctx, player, entry);
  if (!isOpenNow(region) || staysOpen(region)) return null;
  return { region, movesTo: closestOpenMap(player.position, regionList(), staysOpen) };
}

/** Closes a region to a player from now on. It does not matter what they do meanwhile: it opens when the time is up. */
export async function closeRegion(ctx: MutationCtx, player: Doc<"players">, regionId: string) {
  const now = Date.now();
  const others = (player.closedRegions ?? []).filter((closed) => closed.until > now && closed.regionId !== regionId);
  await ctx.db.patch(player._id, { closedRegions: [...others, { regionId, until: now + REGION_CLOSURE_MS }] });
}
