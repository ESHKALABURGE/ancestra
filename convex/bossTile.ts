import { ConvexError } from "convex/values";
import type { BossEncounter } from "../packages/game-rules/src/encounter/boss-encounter.ts";
import { findMap, sameCell } from "../packages/game-rules/src/worldMap.ts";
import type { Doc, Id } from "./_generated/dataModel";
import { mutation, type QueryCtx } from "./_generated/server";
import { realBattleCanBeMade, startBattleOf } from "./battles";
import { bossEncounterFor, bossEntryCostFor, foughtToday, isAwakened, type BossEntryCost } from "./bossFights";
import { captureWaiting } from "./capture";
import { contestOf } from "./contest";
import { usableTeamOf } from "./creatureLock";
import { openFight } from "./fightEnd";
import { playerForChange } from "./session";
import { regionList } from "./theWorld";
import { lockedReason } from "./unlocks";

// The boss's tile on the map (card #381, docs/design/world.md section 2.2). Standing on it only offers the fight,
// with its price. Nothing is saved or charged until the player chooses to fight, so they can always walk on.
// While its boss is not ready, the tile is a tile like any other.

/** The name of the boss that can be fought on the tile this player stands on. Null when there is none. */
async function bossHere({ position }: Doc<"players">): Promise<string | null> {
  const { boss } = findMap(regionList(), position);
  if (!boss || !sameCell(boss.tile, position.tile)) return null;
  return (await realBattleCanBeMade({ kind: "boss", encounterRef: boss.bossRef })) ? boss.bossRef : null;
}

/** What the tile tells a player before they pay: the price, and what the boss is called with a line about the place, if its entry says them. */
export type BossOffer = BossEntryCost & Pick<BossEncounter, "name" | "tileLine" | "awakened"> & { /** Why this player cannot fight it yet, with the total level it needs. Left out when they can. */ lockedReason?: string };

/** The awakened boss opens at a total level of its own. Null for every other boss, and once the player has the level. */
const notYet = async (ctx: QueryCtx, player: Doc<"players">, bossRef: string): Promise<string | null> =>
  (await isAwakened(bossRef)) ? lockedReason(ctx, player, "awakened-boss") : null;

/**
 * The boss fight on offer where this player stands: what it costs, whether they can pay it now, and when it opens
 * again if they have beaten this boss and had their fight with it today.
 */
export async function bossOfferFor(ctx: QueryCtx, player: Doc<"players">): Promise<BossOffer | null> {
  const bossRef = await bossHere(player);
  if (bossRef === null) return null;
  const locked = await notYet(ctx, player, bossRef);
  const { name, tileLine, awakened } = (await bossEncounterFor({ kind: "boss", encounterRef: bossRef })) ?? {};
  return { ...(await bossEntryCostFor(ctx, player, bossRef)), ...(name !== undefined && { name }), ...(tileLine !== undefined && { tileLine }), ...(awakened && { awakened }), ...(locked !== null && { lockedReason: locked }) };
}

/** Takes the offer: opens the fight, charges its price and starts the battle, all at once or not at all. */
export const fight = mutation({
  args: {},
  handler: async (ctx): Promise<{ encounterId: Id<"encounters"> }> => {
    const player = await playerForChange(ctx);
    if (await openFight(ctx, player._id)) throw new ConvexError("Finish your fight first.");
    const contest = await contestOf(ctx, player._id, Date.now());
    if (contest) throw new ConvexError(contest.reason);
    if (await captureWaiting(ctx, player)) throw new ConvexError("Try or leave the wild creatures you beat first.");
    const bossRef = await bossHere(player);
    if (!bossRef) throw new ConvexError("There is no boss to fight here.");
    const locked = await notYet(ctx, player, bossRef);
    if (locked !== null) throw new ConvexError(locked);
    const team = await usableTeamOf(ctx, player);
    if (team.length === 0) throw new ConvexError("You need a creature in your team to fight this boss.");
    const { energy, canPay, opensAgainAt } = await bossEntryCostFor(ctx, player, bossRef);
    if (opensAgainAt !== undefined) throw new ConvexError(foughtToday(opensAgainAt));
    if (!canPay) {
      throw new ConvexError(`Fighting this boss costs ${energy} energy and you have ${Math.max(0, player.energy)}. Earn more energy first.`);
    }
    const encounterId = await ctx.db.insert("encounters", {
      playerId: player._id,
      kind: "boss",
      encounterRef: bossRef,
      position: player.position,
      teamIds: team.map((creature) => creature._id),
      seed: Math.floor(Math.random() * 2 ** 32),
      startedAt: Date.now(),
    });
    return startBattleOf(ctx, player, (await ctx.db.get(encounterId))!);
  },
});
