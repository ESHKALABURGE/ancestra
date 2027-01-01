import { ConvexError } from "convex/values";
import type { CreatureClass } from "../packages/contracts/src/index.ts";
import { gameDay } from "../packages/game-rules/src/day.ts";
import {
  bossGroup,
  bossPlace,
  classesForBoss,
  type BossEncounter,
} from "../packages/game-rules/src/encounter/boss-encounter.ts";
import { checkBossEncounter, STARTING_BOSS_LIMITS } from "../packages/game-rules/src/encounter/boss-limits.ts";
import type { WildCreature } from "../packages/game-rules/src/encounter/wild-group.ts";
import type { Doc } from "./_generated/dataModel";
import type { MutationCtx, QueryCtx } from "./_generated/server";
import { BOSS_ENCOUNTERS } from "./bossEncounters";
import { DAILY_FIGHTS_WITH_A_BEATEN_BOSS, BOSS_ENTRY_ENERGY } from "./bossSettings";
import { openBoss } from "./bosses";
import { gameClasses, sealedBosses } from "./theWorld";
import { recordEnergy } from "./energy";
import { asOfToday } from "./session";

// What is different about a boss fight on the server (card #115). The design is docs/design/battle.md section 3
// (D-63, D-81); section numbers below point there.
//
// A boss fight is played by the normal battle rules, by the same code as a wild fight (convex/battles.ts).
// Only four things differ, and they are here:
// - where its wild side comes from: a boss entry, written out in full, in place of a group drawn from an
//   encounter table (3.1);
// - which wild creature is the boss, so it can never be captured (D-18, convex/capture.ts);
// - the entry cost: every attempt costs energy, win or lose, including the first (3.3);
// - the daily limit: a boss the player has beaten can be fought once in each day of their own (3.3).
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
  if (fight.kind !== "boss" || gameClasses().length === 0) return null;
  const listed = (sealedBosses() ?? BOSS_ENCOUNTERS).find(
    (entry) => typeof entry === "object" && entry !== null && (entry as { id?: unknown }).id === fight.encounterRef,
  );
  // A real boss is sealed, and is opened here on the server each time it is needed (#116).
  // The boss of a sealed world is inside that world's own file.
  const named = listed ?? (sealedBosses() ? undefined : await openBoss(fight.encounterRef).catch(() => undefined));
  if (named === undefined || !checkBossEncounter(named, gameClasses(), STARTING_BOSS_LIMITS).passes) return null;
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
    /** The mana the boss gains each turn, when its entry says one (battle.md 7.2). */
    manaGain?: number;
  };
}

export const bossSideOf = (boss: BossEncounter): BossSide => ({
  group: bossGroup(boss),
  sharpness: boss.sharpness,
  boss: { place: bossPlace(boss), classes: classesForBoss(gameClasses(), boss), ...(boss.manaGain !== undefined && { manaGain: boss.manaGain }) },
});

/** Whether this is the awakened boss: one try a day, and an echo for everybody who beats it. */
export const isAwakened = async (bossRef: string): Promise<boolean> => (await bossEncounterFor({ kind: "boss", encounterRef: bossRef }))?.awakened === true;

/** What entering a boss fight costs this player, as the battle screen is told before they press Fight. */
export interface BossEntryCost {
  /** The energy taken when the battle starts. It is not given back, whatever happens in the fight (3.3, 4.1). */
  energy: number;
  /** True when the player has that much energy right now. When false the server refuses to start the battle. */
  canPay: boolean;
  /**
   * The time the player's next day starts, as HH:MM, when they have beaten this boss and had their fight with it
   * today. The server then refuses to start the battle until that time. Left out when they may fight it now.
   */
  opensAgainAt?: string;
}

/**
 * True when the player has had today's fight with this boss: one they have beaten (3.3), or the awakened one.
 *
 * It is worked out from the battles already saved: a fight has a battle only once it was entered and paid for, so
 * turning back before pressing Fight does not count, and every way a battle can end does. A battle is dated by
 * when it was started.
 */
async function hadTodaysFight(ctx: QueryCtx, player: Doc<"players">, bossRef: string): Promise<boolean> {
  // The awakened boss gives one try a day from the start (docs/decisions/2027-01-01-the-awakened-boss.md).
  if (!player.bossesBeaten.includes(bossRef) && !(await isAwakened(bossRef))) return false;
  const dayOf = (moment: number) => gameDay(moment, player.timeZone, player.resetTime);
  const today = dayOf(Date.now());
  const newestFirst = ctx.db
    .query("battles")
    .withIndex("by_player", (q) => q.eq("playerId", player._id))
    .order("desc");
  let fights = 0;
  for await (const battle of newestFirst) {
    // Battles are read newest first, so everything from here on was started before today too.
    if (dayOf(battle._creationTime) < today) return false;
    if (battle.bossId === undefined) continue;
    // A boss fight and its battle start in one step. The fight's own time is what the test tools move back a day.
    const fight = await ctx.db.get(battle.encounterId);
    if (fight?.encounterRef === bossRef && dayOf(fight.startedAt) >= today) fights += 1;
    if (fights >= DAILY_FIGHTS_WITH_A_BEATEN_BOSS) return true;
  }
  return false;
}

/** What entering this boss fight costs this player now, and when it opens again if today's is used. A day that has just ended is counted as ended. */
export async function bossEntryCostFor(ctx: QueryCtx, player: Doc<"players">, bossRef: string): Promise<BossEntryCost> {
  const energy = BOSS_ENTRY_ENERGY;
  return {
    energy,
    canPay: asOfToday(player, Date.now()).energy >= energy,
    ...((await hadTodaysFight(ctx, player, bossRef)) ? { opensAgainAt: player.resetTime } : {}),
  };
}

/** Why a boss cannot be fought again yet. The boss's tile says it too (convex/bossTile.ts). */
export const foughtToday = (opensAgainAt: string) =>
  `You have already fought this boss today. You can fight it again from ${opensAgainAt}, when your next day starts.`;

const cannotPay = (cost: number, energy: number) =>
  `Fighting this boss costs ${cost} energy and you have ${Math.max(0, energy)}. Earn more energy, or run away.`;

/**
 * Takes the entry cost of a boss fight from a player and records it as spent. Refuses, in a plain sentence,
 * a player who has had today's fight with a boss they have beaten, or who cannot pay. Returns the player as they
 * are after paying: hand that on, and not the player from before, so nothing later in the same step writes the
 * energy back.
 *
 * Call it once for a fight, in the same step that starts its battle. `player` is the player as of today.
 */
export async function payBossEntry(ctx: MutationCtx, player: Doc<"players">, bossRef: string): Promise<Doc<"players">> {
  const { energy: cost, canPay, opensAgainAt } = await bossEntryCostFor(ctx, player, bossRef);
  if (opensAgainAt !== undefined) throw new ConvexError(foughtToday(opensAgainAt));
  if (!canPay) throw new ConvexError(cannotPay(cost, player.energy));
  const energy = player.energy - cost;
  await ctx.db.patch(player._id, { energy });
  await recordEnergy(ctx, player, { spent: cost });
  return { ...player, energy };
}
