import type { Creature } from "../packages/contracts/src/index.ts";
import type { Doc, Id } from "./_generated/dataModel";
import type { MutationCtx, QueryCtx } from "./_generated/server";
import { openFight } from "./fightEnd";
import { teamOf } from "./team";
import { levelFor, totalLevelOf } from "./unlocks";
import { regionList } from "./theWorld";

// Creatures that come from a region the player has lost (card #430, docs/design/world.md section 3.6). They stay in the
// collection but cannot fight or breed until the player has that region's total level again. It is worked out from the
// level each time and never saved, like every other unlock. Everything that needs to know asks here.

type FromRegions = Pick<Creature, "regionIds">;

/**
 * The total level it takes to use a creature that comes from these regions. 0 when it can never lock: a starter
 * creature, or one from regions that are always open.
 */
export const levelToUse = ({ regionIds = [] }: FromRegions): number =>
  Math.max(
    0,
    ...regionList().map(({ id, access }) => (access.kind === "gated" && regionIds.includes(id) ? levelFor(access.unlockId) : 0)),
  );

/** Says why this player may not use a creature now, in plain words. Null for one they may use. */
export async function creatureLocks(
  ctx: Pick<QueryCtx, "db">,
  player: Doc<"players">,
): Promise<(creature: FromRegions) => string | null> {
  const total = await totalLevelOf(ctx, player);
  return (creature) => {
    const level = levelToUse(creature);
    return total >= level ? null : `This creature is locked. You can use it again at total level ${level}.`;
  };
}

/** The player's team without any creature that is locked: the ones a new fight can start with. */
export async function usableTeamOf(ctx: QueryCtx, player: Doc<"players">): Promise<Doc<"creatures">[]> {
  const lockOf = await creatureLocks(ctx, player);
  return (await teamOf(ctx, player)).filter((creature) => lockOf(creature) === null);
}

export const CHOOSE_A_TEAM = "Your team is empty. Choose a creature that can fight before you walk on.";

/**
 * Whether the player has to choose a team before taking a step. Someone who owns no creature that can fight is let
 * through, so nobody can ever get stuck.
 */
export async function mustChooseTeam(ctx: QueryCtx, player: Doc<"players">): Promise<boolean> {
  if ((await usableTeamOf(ctx, player)).length > 0) return false;
  const lockOf = await creatureLocks(ctx, player);
  const owned = await ctx.db
    .query("creatures")
    .withIndex("by_owner", (q) => q.eq("ownerId", player._id))
    .collect();
  return owned.some((creature) => creature.releasedAt === undefined && lockOf(creature) === null);
}

/**
 * Takes creatures that have locked out of the player's saved team. The player puts them back once they work again.
 * A fight that is going keeps its team, so this is called when a player loses XP and again when a fight ends.
 */
export async function dropLockedFromTeam(ctx: MutationCtx, playerId: Id<"players">) {
  if (await openFight(ctx, playerId)) return;
  const player = (await ctx.db.get(playerId))!;
  const lockOf = await creatureLocks(ctx, player);
  const locked = (await teamOf(ctx, player)).filter((creature) => lockOf(creature) !== null).map((creature) => String(creature._id));
  if (locked.length === 0) return;
  await ctx.db.patch(playerId, { teamIds: player.teamIds.filter((id) => !locked.includes(id)) });
}

/**
 * The creatures that would lock if this player removed this entry, oldest first. Ask it before the entry is removed.
 * One that is locked already is left out.
 */
export async function creaturesLockedByRemoving(
  ctx: QueryCtx,
  player: Doc<"players">,
  entry: Doc<"activityLogs">,
): Promise<Doc<"creatures">[]> {
  const now = await totalLevelOf(ctx, player);
  const after = await totalLevelOf(ctx, player, entry);
  const owned = await ctx.db
    .query("creatures")
    .withIndex("by_owner", (q) => q.eq("ownerId", player._id))
    .collect();
  return owned.filter((creature) => creature.releasedAt === undefined && levelToUse(creature) > after && levelToUse(creature) <= now);
}
