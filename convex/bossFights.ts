import { ConvexError } from "convex/values";
import type { CreatureClass } from "../packages/contracts/src/index.ts";
import {
  bossGroup,
  bossPlace,
  classesForBoss,
  type BossEncounter,
} from "../packages/game-rules/src/encounter/boss-encounter.ts";
import { checkBossEncounter, STARTING_BOSS_LIMITS } from "../packages/game-rules/src/encounter/boss-limits.ts";
import type { WildCreature } from "../packages/game-rules/src/encounter/wild-group.ts";
import type { Doc } from "./_generated/dataModel";
import type { MutationCtx } from "./_generated/server";
import { BOSS_ENCOUNTERS } from "./bossEncounters";
import { STAND_IN_BOSS_ENTRY_ENERGY } from "./bossSettings";
import { openBoss } from "./bosses";
import { CLASSES } from "./classes";
import { recordEnergy } from "./energy";
import { asOfToday } from "./session";

// What is different about a boss fight on the server (card #115). The design is docs/design/battle.md section 3
// (D-63, D-81); section numbers below point there.
//
// A boss fight is played by the normal battle rules, by the same code as a wild fight (convex/battles.ts).
// Only three things differ, and they are here:
// - where its wild side comes from: a boss entry, written out in full, in place of a group drawn from an
//   encounter table (3.1);
// - which wild creature is the boss, so it can never be captured (D-18, convex/capture.ts);
// - the entry cost: every attempt costs energy, win or lose, including the first (3.3).
//
// When "entry" is. The boss's tile offers the fight with its cost (convex/bossTile.ts), and pressing Fight opens
// the fight, takes the cost and starts the battle in one step. docs/design/world.md section 2.2 says the player
// sees the cost and confirms first, and that the server charges it once, before the fight starts. Pressing Fight
// is that confirmation. A fight never has two battles, so it is taken once for a fight. Coming back to a fight
// that was interrupted starts nothing and so costs nothing. A player who walks on without pressing Fight has not
// entered, and pays nothing. Once it is paid it is never given back: not for running away (4.1), not for a loss,
// and not for a fight ended by the daily reset.

type Fight = Doc<"encounters">;

/**
 * The boss entry a fight is fought from. Null when a boss battle cannot be made for it: it is not a boss fight,
 * there are no classes, no boss has the name on the fight, its sealed file does not open with this server's key,
 * or the boss with that name does not pass its check.
 *
 * The check is the automatic one of 3.5: the entry can be used with the classes, and it fits the public limits.
 * Why an entry fails is never written to the server's log, because a real boss is meant to be read by nobody.
 */
export async function bossEncounterFor(fight: Pick<Fight, "kind" | "encounterRef">): Promise<BossEncounter | null> {
  if (fight.kind !== "boss" || CLASSES.length === 0) return null;
  const listed = BOSS_ENCOUNTERS.find(
    (entry) => typeof entry === "object" && entry !== null && (entry as { id?: unknown }).id === fight.encounterRef,
  );
  // A real boss is sealed, and is opened here on the server each time it is needed (#116).
  const named = listed ?? (await openBoss(fight.encounterRef).catch(() => undefined));
  if (named === undefined || !checkBossEncounter(named, CLASSES, STARTING_BOSS_LIMITS).passes) return null;
  return named as BossEncounter;
}

/** The wild side of a boss fight, as `beginBattle` in convex/battles.ts takes it. */
export interface BossSide {
  /** The group in the order it stands in the battle. It is written out in the entry: nothing about it is drawn. */
  group: WildCreature[];
  sharpness: number;
  boss: {
    /** The place of the boss in the group, counted from 0. */
    place: number;
    /** The class list the boss itself is read with: the real one, with the boss's own skills added (3.1). */
    classes: readonly CreatureClass[];
  };
}

export const bossSideOf = (boss: BossEncounter): BossSide => ({
  group: bossGroup(boss),
  sharpness: boss.sharpness,
  boss: { place: bossPlace(boss), classes: classesForBoss(CLASSES, boss) },
});

/** What entering a boss fight costs this player, as the battle screen is told before they press Fight. */
export interface BossEntryCost {
  /** The energy taken when the battle starts. It is not given back, whatever happens in the fight (3.3, 4.1). */
  energy: number;
  /** True when the player has that much energy right now. When false the server refuses to start the battle. */
  canPay: boolean;
}

/** What entering a boss fight costs this player now. A day that has just ended is counted as ended. */
export function bossEntryCostFor(player: Doc<"players">): BossEntryCost {
  const energy = STAND_IN_BOSS_ENTRY_ENERGY;
  return { energy, canPay: asOfToday(player, Date.now()).energy >= energy };
}

const cannotPay = (cost: number, energy: number) =>
  `Fighting this boss costs ${cost} energy and you have ${Math.max(0, energy)}. Earn more energy, or run away.`;

/**
 * Takes the entry cost of a boss fight from a player and records it as spent. Refuses, in a plain sentence,
 * a player who cannot pay. Returns the player as they are after paying: hand that on, and not the player from
 * before, so nothing later in the same step writes the energy back.
 *
 * Call it once for a fight, in the same step that starts its battle. `player` is the player as of today.
 */
export async function payBossEntry(ctx: MutationCtx, player: Doc<"players">): Promise<Doc<"players">> {
  const { energy: cost, canPay } = bossEntryCostFor(player);
  if (!canPay) throw new ConvexError(cannotPay(cost, player.energy));
  const energy = player.energy - cost;
  await ctx.db.patch(player._id, { energy });
  await recordEnergy(ctx, player, { spent: cost });
  return { ...player, energy };
}
