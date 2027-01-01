import { ConvexError } from "convex/values";
import type { EncounterResult } from "../packages/contracts/src/index.ts";
import { afterFight } from "../packages/game-rules/src/walking.ts";
import type { Doc, Id } from "./_generated/dataModel";
import type { MutationCtx, QueryCtx } from "./_generated/server";
import { dropLockedFromTeam } from "./creatureLock";
import { echoForWin } from "./echoes";
import { recordEnergy } from "./energy";
import { leaveLockedRegion } from "./lockedRegion";
import { WALKING } from "./walkSettings";
import { regionList } from "./theWorld";

/** The fight this player still has to finish, if any. */
export const openFight = (ctx: QueryCtx, playerId: Id<"players">) =>
  ctx.db
    .query("encounters")
    .withIndex("by_player_outcome", (q) => q.eq("playerId", playerId).eq("outcome", undefined))
    .first();

/**
 * Applies a battle's result to the map (docs/design/world.md section 2.3). Justin's battle code calls this once a
 * battle is over. Only the server can: the browser never reports a result.
 */
export async function finishFight(
  ctx: MutationCtx,
  player: Doc<"players">,
  fight: Doc<"encounters">,
  result: EncounterResult,
  endedBy: "played" | "reset",
) {
  if (fight.outcome || fight.playerId !== player._id) throw new Error("This fight cannot be finished.");
  const after = afterFight(player, result, { world: regionList(), settings: WALKING }, Math.random);
  if (!after) throw new ConvexError("You do not have enough energy to run away.");
  const { position, energy, quietMovesLeft } = after.walker;
  const beatBoss = fight.kind === "boss" && result === "win" && !player.bossesBeaten.includes(fight.encounterRef);
  const bossesBeaten = beatBoss ? [...player.bossesBeaten, fight.encounterRef] : player.bossesBeaten;
  await ctx.db.patch(player._id, { position, energy, quietMovesLeft, bossesBeaten });
  if (result === "win") await echoForWin(ctx, player, fight);
  await recordEnergy(ctx, player, { spent: after.energySpent });
  await ctx.db.patch(fight._id, { outcome: { result, endedBy, endedAt: Date.now() } });
  // A region that locked during the fight lets the player finish it first, with the same team.
  await leaveLockedRegion(ctx, player._id);
  await dropLockedFromTeam(ctx, player._id);
}
